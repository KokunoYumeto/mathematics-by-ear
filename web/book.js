/* Rebuild the reading view from local text, safe markup and isolated images.
   No book URL is fetched. Never mount nodes from a book in the live document. */
const ByEarBook = (()=>{
"use strict";
const M="http://www.w3.org/1998/Math/MathML",clean=s=>s.replace(/\s+/g," ").trim();
const tag=e=>e.localName?.toLowerCase(),kids=e=>[...e.children],xml=e=>new XMLSerializer().serializeToString(e);
const allowed=new Set(("math mi mo mn mtext mspace ms mrow mfrac msqrt mroot mstyle mpadded mphantom msub msup msubsup munder mover munderover mmultiscripts mprescripts none mtable mtr mtd mlabeledtr mfenced menclose").split(" "));
const mathAttrs=new Set("display mathvariant stretchy fence separator accent accentunder linethickness displaystyle open close separators notation rowspan columnspan columnalign movablelimits scriptlevel largeop lspace rspace width height depth minsize maxsize symmetric frame".split(" "));
const styles=new Set("nb eq fm no mk sc sm sf it hl r l z br bl bt bb b nr o pg lg fx go yr ar ln gt ft".split(" "));
const classes=n=>[...n.classList].filter(c=>styles.has(c)).join(" ");
const cap=2000000;
function mathCopy(source){
 let budget=4000;
 function copy(n,d){
   if(--budget<0||d>42)throw Error("Oversized formula");
   const kind=tag(n);
   if(kind==="semantics"&&n.firstElementChild)return copy(n.firstElementChild,d+1);
   if(!allowed.has(kind))throw Error("Unsupported math");
   const el=document.createElementNS(M,kind);
   for(const {name,value} of n.attributes){
     if(name==="class"&&classes(n))el.setAttribute(name,classes(n));
     if(mathAttrs.has(name)&&value.length<=36 && !/[<>"'\\]/.test(value))el.setAttribute(name,value);
   }
   for(const c of n.childNodes){
     if(c.nodeType===3)el.append(document.createTextNode(c.data));
     else if(c.nodeType===1)el.append(copy(c,d+1));
   }
   return el;
 }
 return copy(source,0);
}
function inert(s){
 if(s.length>16000000 || /<!ENTITY\b/i.test(s))throw Error("Use a smaller file without XML entity declarations.");
 const t=document.createElement("template");
 // Detached template contents are inert. No source elements are mounted into the reader.
 t.innerHTML=s;return t.content;
}
function xmlFile(s){
 if(/<!ENTITY\b/i.test(s))throw Error("Unsupported XML declarations.");
 const d=new DOMParser().parseFromString(s,"application/xml");
 if(d.getElementsByTagName("parsererror").length)throw Error("Invalid EPUB metadata.");
 return d;
}
// Older MathJax output attaches the script to the closing delimiter only.
// Group matching siblings on the speech copy before SRE discards the base.
function bindFences(root){
 const pairs={"(":")","[":"]","{":"}","⟨":"⟩","⌊":"⌋","⌈":"⌉"};
 const delimiter=n=>{
   while(n&&["mrow","mstyle"].includes(tag(n))&&n.children.length===1)n=n.firstElementChild;
   return tag(n||{})==="mo"?clean(n.textContent):"";
 };
 for(const row of [root,...root.querySelectorAll("mrow,mstyle,mtd,msqrt,mpadded")]){
   const stack=[];
   for(const el of kids(row)){
     const script=["msup","msubsup","msub"].includes(tag(el));
     const symbol=delimiter(script?el.firstElementChild:el);
     if(!script&&Object.hasOwn(pairs,symbol))stack.push([el,pairs[symbol]]);
     else if(stack.length&&symbol===stack.at(-1)[1]){
       const [opening]=stack.pop();
       if(!script)continue;
       const group=document.createElementNS(M,"mrow");
       for(let n=opening;n&&n!==el;){
         const next=n.nextElementSibling;group.append(n);n=next;
       }
       group.append(el.firstElementChild);el.prepend(group);
     }
   }
 }
}
function mathWord(m,detail){
 const say=t=>{
   const s=clean(SRE.toSpeech(xml(t)));
   if(!s||s.length>10000)throw Error("No reliable reading");
   return s;
 };
 const wrapper=nodes=>{const el=document.createElementNS(M,"math");for(const n of nodes)el.append(n.cloneNode(true));return el};
 const root=m.cloneNode(true);
 bindFences(root);
 for(const id of root.querySelectorAll("mi")){
    const symbol=clean(id.textContent);
    if(/^[A-Z]$/.test(symbol))id.setAttribute("ext-speech","capital "+symbol.toLowerCase());
 }
 let neutral=false;
 if(root.querySelector("mmultiscripts,menclose,merror"))throw Error("Unsupported scripts");
 // Handle innermost marks before the enclosing expression. Never guess a power in a new book.
 for(const el of [...root.querySelectorAll("msup,msubsup,mover,munderover")].reverse()){
   const ns=kids(el),kind=tag(el);
   if(!ns[0])throw Error("Malformed mark");
   const bounds=["∑","∏","∫","⋃","⋂","lim"].includes(clean(ns[0].textContent));
   if(kind==="mover"||kind==="munderover"){if(!bounds)throw Error("Check accent");continue}
   if(kind==="msubsup"&&bounds)continue;
   if(ns.length!==(kind==="msup"?2:3))throw Error("Malformed superscript");
   const prime={"′":"prime","″":"double prime","‴":"triple prime","⁗":"quadruple prime"};
   let top=ns.at(-1),payload=[top];
   while(tag(top)==="mrow"&&top.children.length===1)top=top.firstElementChild;
   const letters=clean(top.textContent);
   const p=tag(top)==="mo"&&Object.hasOwn(prime,letters)?prime[letters]:null;
   const parens=tag(top)==="mrow"&&top.children.length===3&&
      tag(top.children[0])==="mo"&&top.children[0].textContent==="("&&
      tag(top.children[2])==="mo"&&top.children[2].textContent===")"&&
      ["mn","mi"].includes(tag(top.children[1]));
   if(parens)payload=[top.children[1]];
   let left=say(wrapper([ns[0]]));
   if(kind==="msubsup")left+=" subscript "+say(wrapper([ns[1]]))+" end subscript";
   const upper=p||(parens?"parenthesized ":"")+say(wrapper(payload));
   if(!p)neutral=true;
   const end=!p&&!parens&&(top.children.length>1||detail)?" end superscript":"";
   el.setAttribute("ext-speech",left+((p&&kind==="msup")?" ":" superscript ")+upper+end);
 }
 let text=say(root).replace(/\b(open|close) paren\b/g,"$1 parenthesis");
 if(neutral&&/\b(squared|cubed|power)\b/i.test(text))throw Error("Check ambiguous superscript");
 if(!detail)text=text.replace(/\bis equal to\b/g,"equals");
 return {text,neutral};
}
const marked=new WeakSet(),formulaNodes=new WeakMap();
const language=s=>/^[a-z]{2,3}(?:[-_][a-z0-9]{1,8})*$/i.test(s||"")?s.split(/[-_]/)[0].toLowerCase():"";
const boundaries=new Set("p li section div article blockquote pre dt dd h1 h2 h3 h4 h5 h6 aside figure figcaption table header footer nav".split(" "));
const inline=new Set("em i b strong q cite code sup sub u s small mark abbr ruby rt rp bdi bdo wbr br a span caption thead tbody tfoot tr td th table".split(" "));
const ignored=new Set("style script noscript object iframe embed template button audio video link meta title textarea form input select".split(" "));
function header(s){
 const html=s.slice(0,16384).match(/<html\b[^>]*>/i)?.[0]||"";
 return language(html.match(/\s(?:xml:)?lang\s*=\s*["']?([\w-]+)/i)?.[1]);
}
function resolve(ref,base){
 // Treat paths as ZIP keys. Disallow schemes, authorities, controls and backslashes.
 if(!ref||/^[a-z][a-z0-9+.-]*:|^\/\/|[\x00-\x1f\\]/i.test(ref.trim()))return;
 try{
   const url=new URL(ref,"https://epub.invalid/"+base.split("/").map(encodeURIComponent).join("/"));
   if(url.origin!=="https://epub.invalid")return;
   return {path:decodeURIComponent(url.pathname.slice(1)),id:decodeURIComponent(url.hash.slice(1))};
 }catch{return}
}
function base64(bytes){
 let data="";
 for(let i=0;i<bytes.length;i+=16384)data+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(data);
}
function raster(src){
 return src?.length<=8000000&&/^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(src)?src:"";
}
// SVG is displayed only as a self-contained image. Drop executable content,
// external resources and styling, including when saved outside this viewer.
function svgImage(node){
 if(tag(node)!=="svg"||node.namespaceURI!=="http://www.w3.org/2000/svg")return "";
 const tags=new Set("defs path g rect circle ellipse line polyline polygon text tspan use image title desc clipPath".split(" "));
 const attrs=new Set("xmlns xmlns:xlink viewBox preserveAspectRatio width height id d x y x1 y1 x2 y2 r rx ry cx cy points transform fill fill-rule stroke stroke-width stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray opacity text-anchor font-size".split(" "));
 const nodes=[node,...node.querySelectorAll("*")];
 if(nodes.length>30000)return "";
 for(const el of nodes){
   if(el!==node&&(!tags.has(el.localName)||el.namespaceURI!==node.namespaceURI)){el.remove();continue}
   for(const a of [...el.attributes]){
     if(attrs.has(a.name)&&!/[\\]|url\s*\(/i.test(a.value))continue;
     if(a.name==="clip-path"&&/^url\(#[\w.-]+\)$/.test(a.value))continue;
     if(["href","xlink:href"].includes(a.name)&&
       (el.localName==="use"&&/^#[\w.-]+$/.test(a.value)||el.localName==="image"&&raster(a.value)))continue;
     el.removeAttributeNode(a);
   }
 }
 return "data:image/svg+xml;base64,"+base64(new TextEncoder().encode(xml(node)));
}
function readBlocks(source,verified=null,context={}){
 const blocks=[],lang=context.lang||header(source),path=context.path||"index.html";
 let pieces=[],flags=[],ids=[],id="",kind="p",rowLang=lang,pair,total=0,visible=false;
 const account=n=>{total+=n;if(total>cap)throw Error("Select a shorter section.")};
 function add(s){
    if(!s)return;
    account(s.length);if(s.trim())visible=true;
    const prev=pieces.at(-1);
    if(prev&&"prose" in prev)prev.prose+=s;
    else pieces.push({prose:s});
 }
 // Only tokens constructed here may introduce markup, even for an imported JSON script.
 function token(t){account(4);marked.add(t);pieces.push(t)}
 function flag(s){flags.push(s);add(" ["+s+"] ")}
 function flush(){
   if(visible){
     const row={id:id||ids[0]||"",ids,kind,lang:rowLang,pieces,flags};
     if(pair)row.pair=pair;
     if(verified&&id&&id===verified.id){
       const prepared=verified.pieces.filter(p=>p.mathml),math=pieces.filter(p=>formulaNodes.has(p));
       if(prepared.length===math.length){
         math.forEach((p,i)=>{p.listen=prepared[i].listen;p.detail=prepared[i].detail});
         row.matched=true;flags.push(...verified.flags||[]);
       }
     }
     blocks.push(row);ids=[];pair=undefined;
     if(blocks.length>9000)throw Error("Select fewer passages.");
   }
   pieces=[];flags=[];visible=false;id="";kind="p";rowLang=lang;
 }
 function visit(n,depth=0,group=null,inTable=false){
   if(depth>70)throw Error("Unsupported nesting.");
   if(n.nodeType===3){add(n.data);return}
   if(n.nodeType!==1)return;
   const k=tag(n);
   if(ignored.has(k)||n.hidden||n.getAttribute("aria-hidden")==="true")return;
   const boundary=!inTable&&boundaries.has(k);
   if(boundary){
     flush();id=n.id;kind=n.closest('aside[role="doc-footnote"],aside[role="doc-endnote"]')?"note":k;
     rowLang=language(n.closest("[lang]")?.getAttribute("lang")||n.getAttribute("xml:lang"))||lang;
   }
   if(n.id)ids.push(n.id);
   else if(k==="a"&&n.getAttribute("name"))ids.push(n.getAttribute("name"));
   if(k==="math"){
     try{
       const formula=mathCopy(n);
       if(n.textContent.length>64000)throw Error("Very long math");
       const words=group?group.words:clean(n.getAttribute("alttext")||"");
       const p={alt:words,grouped:!!group,skipShort:!!group?.seen,get mathml(){return xml(formula)}};
       if(group)group.seen=true;
       account(32+n.textContent.length+words.length);visible=true;
       formulaNodes.set(p,formula);pieces.push(p);
     }catch{flag("Check formula in source")}
     return;
   }
   if(k==="img"||k==="svg"||k==="canvas"){
     const alt=n.getAttribute("alt")??n.getAttribute("aria-label")??n.querySelector("title")?.textContent;
     const ref=n.getAttribute("src");
     let src;
     try{src=k==="svg"?svgImage(n):raster(ref)||context.picture?.(ref)}catch{}
     if(src){token({src,alt:alt??"Image in source"});visible=true;if(!inTable&&kind==="div")kind="figure"}
     else if(alt!=="")flag(alt?"Image description. "+alt:"Image in source");
     return;
   }
   const words=k==="span"&&clean(n.getAttribute("data-alttext")||"");
   if(words&&!group)group={words,seen:false};
   let opening;
   if(inline.has(k)){
     opening={open:k,css:classes(n),lang:language(n.getAttribute("lang"))};
     if(words)opening.words=words;
     if(k==="a"){
       const dest=resolve(n.getAttribute("href"),path);
       const section=dest&&(context.sections?.get(dest.path)??(dest.path===path?0:undefined));
       const other=n.classList.contains("lg");
       const note=n.getAttribute("role")==="doc-noteref"||n.classList.contains("nr")||n.getAttribute("epub:type")==="noteref";
       if(section!==undefined){
         opening.to={section,id:dest.id};
         if(other)pair=opening.to;
         if(other||note)opening.label=(other?"Parallel text, ":"Note ")+clean(n.textContent);
       }else opening.open="span";
       if(note){opening.css="nr";if(opening.to)opening.role="doc-noteref"}
       opening.silent=other||note;
     }
     if(k==="span"&&(n.classList.contains("pg")||n.getAttribute("role")==="doc-pagebreak")){
       opening.css="pg";opening.silent=true;opening.role="doc-pagebreak";
       opening.label="Page "+(n.getAttribute("aria-label")||clean(n.textContent));
     }
     if(k==="td"||k==="th"){
       for(const attr of ["rowspan","colspan"])if(/^[1-9]\d{0,2}$/.test(n.getAttribute(attr)))opening[attr]=n.getAttribute(attr);
     }
     if(k!=="span"||opening.css||opening.lang||opening.words||opening.silent)token(opening);else opening=null;
   }
   for(const c of n.childNodes)visit(c,depth+1,group,inTable||k==="table");
   if(opening&&k!=="br"&&k!=="wbr")token({close:k,silent:opening.silent});
   if(boundary)flush();
 }
 const frag=inert(source);
 for(const el of frag.childNodes)visit(el);flush();
 if(!blocks.length)throw Error("No readable text in this section. Choose another.");
 if(ids.length)blocks.at(-1).ids.push(...ids);
 return blocks;
}
function render(row,detail,prepared,viewOnly=false){
 const view=document.createDocumentFragment(),notes=new Set(row.flags||[]);
 let text="",neutral=0,parent=view,silent=0;
 const add=(t,separate=false)=>{
   if(viewOnly||silent)return;
   if(separate&&/[\p{L}\d]$/u.test(text)&&/^[\p{L}\d]/u.test(t))text+=" ";
   text+=t;
 };
 if(row.blocked)notes.add("Incomplete passage. Check the original file.");
 let afterMath=false;
 for(const p of row.pieces){
   if(marked.has(p)){
     if(p.src){
       const el=document.createElement("img");el.alt=p.alt;el.src=p.src;parent.append(el);
       if(p.alt)add(" "+p.alt+" ");
     }else if(p.open){
       const el=document.createElement(p.open);
       if(p.css)el.className=p.css;
       if(p.lang)el.lang=p.lang;
       if(p.to){el.href="#";el.dataset.section=p.to.section;el.dataset.id=p.to.id}
       if(p.label)el.setAttribute("aria-label",p.label);
       if(p.role)el.setAttribute("role",p.role);
       if(p.words)el.dataset.alttext=p.words;
       if(p.colspan)el.colSpan=p.colspan;
       if(p.rowspan)el.rowSpan=p.rowspan;
       parent.append(el);
       if(p.silent)silent++;
       if(p.open!=="br"&&p.open!=="wbr")parent=el;
       if(p.open==="br")add(" ");
       if(p.open==="sup"||p.open==="sub")add(p.open==="sup"?" superscript ":" subscript ");
     }else{
       if(p.close==="sup"||p.close==="sub")add(p.close==="sup"?" end superscript ":" end subscript ");
       if(p.close==="td"||p.close==="th")add(", ");
       if(p.close==="tr"&&!silent&&!viewOnly)text=text.replace(/, $/,". ");
       if(p.silent)silent--;
       parent=parent.parentNode||view;
     }
     continue;
   }
   if(typeof p.prose==="string"){
     parent.append(document.createTextNode(p.prose.replace(/[\t\r\n ]+/g," ")));
     add(p.prose,afterMath);afterMath=false;continue;
   }
   try{
     let m=formulaNodes.get(p)?.cloneNode(true);
     if(!m){
       if(typeof p.mathml!=="string"||p.mathml.length>80000)throw Error("Bad formula");
       m=mathCopy(inert(p.mathml).querySelector('math'));
     }
     const span=document.createElement('span');span.className="math"+(m.getAttribute('display')==="block"?" block":"");span.append(m);parent.append(span);
     if(!detail&&!p.grouped&&p.alt&&formulaNodes.has(p))m.setAttribute("alttext",p.alt);
     if(viewOnly||silent||(!detail&&p.skipShort))continue;
     afterMath=true;
     const given=detail?(prepared?p.detail:null):p.alt||(prepared?p.listen:null);
     if(typeof given==="string"&&given.trim()){add(given,true);continue}
     const voiced=mathWord(m,detail);neutral+=Number(voiced.neutral);add(voiced.text,true);
   }catch{add(" [Check formula in source] ");notes.add("A formula needs a separate reading.")}
 }
 if(neutral)notes.add("Raised marks without a definition are read as superscripts.");
 return {view,text:clean(text),notes:[...notes].join(" ")};
}
function archive(bytes,match){
 const decoder=new TextDecoder('utf-8',{fatal:true});
 const gather=(doc,key)=>[...doc.getElementsByTagNameNS('*',key)];
 const sizes=new Map();
 // Check the central directory first. Bound both expanded sizes and the
 // number of records, and never inflate the whole book into one object.
 fflate.unzipSync(bytes,{filter:o=>{
   if(sizes.size>=10000||sizes.has(o.name)||o.name==="__proto__")throw Error("Invalid or oversized EPUB directory.");
   sizes.set(o.name,o);return false;
 }});
 function size(name){
   const o=sizes.get(name);
   if(!o)throw Error("Missing EPUB entry.");
   if(o.originalSize>12000000||o.size>12000000||o.originalSize>Math.max(102400,o.size*350)||
      o.compression===0&&o.size!==o.originalSize)throw Error("Unsupported or oversized EPUB entry.");
   return o.originalSize;
 }
 function entries(names){
   return fflate.unzipSync(bytes,{filter:o=>names.has(o.name)});
 }
 function entry(name){
   size(name);return decoder.decode(entries(new Set([name]))[name]);
 }
 const container=xmlFile(entry('META-INF/container.xml'));
 const packagePath=gather(container,"rootfile")[0]?.getAttribute('full-path');
 if(!packagePath)throw Error("Missing EPUB package.");
 const pkg=xmlFile(entry(packagePath)),manifest=new Map(),parts=[],sections=new Map();
 const languages=gather(pkg,"language").map(n=>language(clean(n.textContent))).filter(Boolean);
 const fallback=languages.length===1?languages[0]:"";
 let nav;
 for(const item of gather(pkg,"item")){
   const dest=resolve(item.getAttribute("href"),packagePath);
   if(!dest||!["application/xhtml+xml","text/html"].includes(item.getAttribute("media-type")))continue;
   manifest.set(item.getAttribute('id'),dest.path);
   if(/\bnav\b/.test(item.getAttribute("properties")||"")||!nav&&/(^|\/)nav\.xhtml$/i.test(dest.path))nav=dest.path;
 }
 for(const ref of gather(pkg,"itemref")){
   const path=manifest.get(ref.getAttribute('idref'));
   if(!path)continue;
   if(parts.length>=4000)throw Error("Too many EPUB sections.");
   if(!sections.has(path))sections.set(path,parts.length);
   const name=path.split('/').pop().replace(/\.x?html?$/i,"");
   const side=name.match(/^(en|or)-/)?.[1]||"";
   parts.push({name,path,lang:fallback,side});
 }
 if(!parts.length)throw Error("No readable EPUB chapters. Encrypted editions need a compatible reader.");
 const titles=new Map();
 if(nav&&sizes.has(nav)){
   const frag=inert(entry(nav));
   const toc=Array.from(frag.querySelectorAll("nav")).find(n=>n.getAttribute("role")==="doc-toc"||
     /\btoc\b/.test(n.getAttribute("epub:type")||""))||frag.querySelector("nav")||frag;
   for(const a of toc.querySelectorAll("a[href]")){
     // Options are plain text. Keep the distinction between x² and x2
     // even for titles containing multi-character raised labels.
     for(const mark of a.querySelectorAll("sup,sub"))mark.replaceWith((tag(mark)==="sup"?"^":"_")+"("+mark.textContent+")");
     const dest=resolve(a.getAttribute("href"),nav),name=clean(a.textContent);
     // A top-level language link and its first chapter can share a path.
     // Prefer the specific chapter, or the first subsection in a split file.
     if(dest&&name&&(!dest.id||!titles.has(dest.path)))titles.set(dest.path,name);
   }
 }
 // Language belongs to the individual XHTML document, not the OPF as
 // a whole. Read the headers in small batches, discarding the expanded
 // data immediately. No chapter DOM is created until load().
 let batch=new Set(),total=0,pending=0;
 function headers(){
   const data=entries(batch);
   for(const path of batch){
     const s=new TextDecoder().decode(data[path].subarray(0,16384));
     const part=parts[sections.get(path)];
     const title=s.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1];
     part.lang=header(s)||part.lang;
     part.name=titles.get(path)||(title&&clean(inert(title).textContent))||part.name;
   }
   batch.clear();pending=0;
 }
 for(const path of sections.keys()){
   const len=size(path);
   if((total+=len)>192000000)throw Error("Select a smaller EPUB.");
   if(pending&&pending+len>8000000)headers();
   batch.add(path);pending+=len;
 }
 if(batch.size)headers();
 for(const part of parts){
   const first=parts[sections.get(part.path)];
   part.lang=first.lang;part.name=first.name;
 }
 const title=clean(gather(pkg,"title")[0]?.textContent||'EPUB');
 function load(i){
   const {path,lang}=parts[i],images=new Map();
   let imageBytes=0;
   function picture(ref){
     const target=resolve(ref,path)?.path;
     if(!target||!sizes.has(target))return;
     if(images.has(target))return images.get(target);
     if((imageBytes+=size(target))>18000000||size(target)>6000000)return;
     const data=entries(new Set([target]))[target];
     const type=({"png":"png","jpg":"jpeg","jpeg":"jpeg","webp":"webp","gif":"gif"})[target.split(".").pop().toLowerCase()];
     const src=/\.svg$/i.test(target)?svgImage(xmlFile(decoder.decode(data)).documentElement):
       typeof type==="string"?"data:image/"+type+";base64,"+base64(data):"";
     images.set(target,src);return src;
   }
   return readBlocks(entry(path),match?.chapterPath===path?match.block:null,{path,lang,sections,picture});
 }
 return {title,parts,load,start:Math.max(0,parts.findIndex(p=>p.side==="en"))};
}
async function openFile(file,examples=[]){
 if(!file||file.size>64000000)throw Error("Choose an unencrypted file below 64 MB.");
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(/\.epub$/i.test(file.name)||bytes[0]===80&&bytes[1]===75){
    let verified=null;
    if(examples.length&&globalThis.crypto?.subtle){
      const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),n=>n.toString(16).padStart(2,"0")).join("");
      verified=examples.find(r=>r.bookHash===fingerprint);
    }
    return archive(bytes,verified);
 }
 const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 if(/\.json$/i.test(file.name)){
   let docs=JSON.parse(text);if(!Array.isArray(docs))docs=[docs];
   if(!docs.length||!docs.every(d=>d?.format===1&&Array.isArray(d.paragraphs)&&d.paragraphs.length&&d.paragraphs.every(x=>Array.isArray(x.pieces)&&Array.isArray(x.flags))))throw Error("Choose a speech script from the converter.");
   const parts=docs.map(v=>({name:v.title||v.member||'Script',path:v.member||file.name,lang:language(v.lang),side:""}));
   return {title:file.name,start:0,prepared:true,parts,load:i=>docs[i].paragraphs.map(p=>({id:"",ids:[],kind:"p",lang:parts[i].lang,...p}))};
 }
 const plain=/\.txt$/i.test(file.name),lang=plain?"":header(text);
 const blocks=plain?text.split(/\n\s*\n/).filter(s=>s.trim()).map(s=>({id:"",ids:[],lang,kind:"p",flags:[],pieces:[{prose:s}]})):readBlocks(text,null,{path:file.name,lang});
 if(!blocks.length)throw Error("Empty text file.");
 return {title:file.name,start:0,parts:[{name:file.name,path:file.name,lang,side:""}],load:()=>blocks};
}
return {render,readBlocks,openFile,mathWord,inert,mathCopy};
})();
