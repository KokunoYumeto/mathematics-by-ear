/* Read local data as text and allowlisted Presentation MathML only. No book URL is fetched. */
const ByEarBook = (()=>{
"use strict";
const M="http://www.w3.org/1998/Math/MathML",clean=s=>s.replace(/\s+/g," ").trim();
const tag=e=>e.localName?.toLowerCase(),kids=e=>[...e.children],xml=e=>new XMLSerializer().serializeToString(e);
const allowed=new Set(("math mi mo mn mtext mspace ms mrow mfrac msqrt mroot mstyle mpadded msub msup msubsup munder mover munderover mmultiscripts mprescripts none mtable mtr mtd mlabeledtr mfenced menclose").split(" "));
const cap=2000000;
function mathCopy(source){
 let budget=2200;
 function copy(n,d){
   if(--budget<0||d>42)throw Error("Oversized formula");
   const kind=tag(n);
   if(kind==="semantics")return copy(n.firstElementChild,d+1);
   if(!allowed.has(kind))throw Error("Unsupported math");
   const el=document.createElementNS(M,kind);
   for(const a of ["display","mathvariant","stretchy","fence","separator","accent","accentunder","linethickness","displaystyle","open","close","separators","notation","rowspan","columnspan","columnalign","movablelimits","scriptlevel","largeop"]){
     const value=n.getAttribute(a);
     if(value&&value.length<=36 && !/[<>"'\\]/.test(value))el.setAttribute(a,value);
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
function mathWord(m,detail){
 const say=t=>{
   const s=clean(SRE.toSpeech(xml(t)));
   if(!s||s.length>10000)throw Error("No reliable reading");
   return s;
 };
 const wrapper=nodes=>{const el=document.createElementNS(M,"math");for(const n of nodes)el.append(n.cloneNode(true));return el};
 const root=m.cloneNode(true);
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
function readBlocks(source,verified=null){
 let blocks=[],pieces=[],flags=[],total=0;
 function add(s){
    if(!s)return;
    total+=s.length;if(total>cap)throw Error("Select a shorter section.");
    const prev=pieces.at(-1);
    if(prev&&"prose" in prev)prev.prose+=s;
    else pieces.push({prose:s});
 }
 function flag(s){flags.push(s);add(" ["+s+"] ")}
 function flush(){
   if(pieces.some(q=>q.mathml||q.prose?.trim()))blocks.push({pieces,flags});
   if(blocks.length>9000)throw Error("Select fewer passages.");
   pieces=[];flags=[];
 }
 function visit(n,depth=0){
   if(depth>70)throw Error("Unsupported nesting.");
   if(n.nodeType===3){add(n.data);return}
   if(n.nodeType!==1)return;
   const k=tag(n);
   if(["style","script","noscript","object","iframe","embed","nav","template","button","audio","video","link","meta","title","textarea","form"].includes(k)||n.hidden||n.getAttribute("aria-hidden")==="true")return;
   if(k==="a"&&n.classList.contains("lg")&&/^[a-z]{2,3}$/i.test(clean(n.textContent)))return;
   if(k==="span"&&n.classList.contains("pg")&&/^\[[^\]]+\]$/.test(clean(n.textContent)))return;
   if(verified&&k==="p"&&n.id===verified.id){
     flush();blocks.push({...verified,matched:true});return;
   }
   if(k==="math"){
     try{
       const mime=xml(mathCopy(n));
       if(mime.length>40000||pieces.length>1800)throw Error("Very long math");
       pieces.push({mathml:mime});total+=mime.length;
     }catch{flag("Check formula in source")}
     return;
   }
   if(k==="img"||k==="svg"||k==="canvas"){const a=n.getAttribute("alt");flag(a?"Image description. "+a:"Image in source");return}
   if(["sup","sub"].includes(k)){add(k==="sup"?" superscript ":" subscript ");add(n.textContent);add(k==="sup"?" end superscript ":" end subscript ");return}
   if(k==="br"){add(" ");return}
   if(k==="table"){flush();flag("Table in source. Check cell positions");flush()}
   if(k==="td"||k==="th")add(" | ");
   const boundary=["p","li","section","div","article","blockquote","pre","tr","dt","dd","h1","h2","h3","h4","h5","h6"].includes(k);
   if(boundary)flush();
   for(const c of n.childNodes)visit(c,depth+1);
   if(boundary)flush();
 }
 let frag=inert(source);
 for(const el of frag.childNodes)visit(el);flush();
 if(!blocks.length)throw Error("No readable text in this section. Choose another.");
 return blocks;
}
function render(row,detail,prepared){
 const view=document.createDocumentFragment(),notes=new Set(row.flags||[]);let text="",neutral=0;
 const add=t=>{if(/[\p{L}\d]$/u.test(text)&&/^[\p{L}\d]/u.test(t))text+=" ";text+=t};
 if(row.blocked){notes.add("Incomplete passage. Check the original file.")}
 for(const piece of row.pieces){
   if(typeof piece.prose==="string"){view.append(document.createTextNode(piece.prose.replace(/\s+/g," ")));add(piece.prose);continue}
   try{
     if(typeof piece.mathml!=="string"||piece.mathml.length>40000)throw Error("Bad formula");
     const src=inert(piece.mathml).querySelector('math'), m=mathCopy(src);
     const span=document.createElement('span');span.className="math"+(m.getAttribute('display')==="block"?" block":"");span.append(m);view.append(span);
     const given=piece[detail?"detail":"listen"];
     if(prepared&&typeof given==="string"&&given.trim()){add(given);continue}
     const voiced=mathWord(m,detail);neutral+=Number(voiced.neutral);add(voiced.text);
   }catch{add(" [Check formula in source] ");notes.add("A formula needs a separate reading.")}
 }
 if(neutral)notes.add("Raised marks without a definition are read as superscripts.");
 return {view,text:clean(text),notes:[...notes].join(" ")};
}
function archive(bytes,match){
 const decoder=new TextDecoder('utf-8',{fatal:true});
 function entry(name){
   let count=0;
   const found=fflate.unzipSync(bytes,{filter:o=>{
     if(o.name!==name)return false;
     if(++count>1||o.originalSize>12000000||o.size>12000000||o.originalSize>Math.max(102400,o.size*350))throw Error("Unsupported or oversized EPUB entry.");
     return true;
   }});
   if(!Object.hasOwn(found,name))throw Error("Missing EPUB entry.");
   return decoder.decode(found[name]);
 }
 const gather=(doc,key)=>[...doc.getElementsByTagNameNS('*',key)];
 const container=xmlFile(entry('META-INF/container.xml'));
 const packagePath=gather(container,"rootfile")[0]?.getAttribute('full-path');
 if(!packagePath)throw Error("Missing EPUB package.");
 const pkg=xmlFile(entry(packagePath)),manifest=new Map(),parts=[];
 for(const item of gather(pkg,"item")){
   const ref=item.getAttribute("href");
   if(!ref||!["application/xhtml+xml","text/html"].includes(item.getAttribute("media-type")))continue;
   const url=new URL(ref,new URL(packagePath,"https://epub.invalid/"));
   if(url.origin!=="https://epub.invalid")continue;
   manifest.set(item.getAttribute('id'),decodeURIComponent(url.pathname.slice(1)));
 }
 for(const ref of gather(pkg,"itemref")){
   const id=ref.getAttribute("idref"),path=manifest.get(id);
   if(path)parts.push({name:path.split('/').pop().replace(/\.x?html?$/i,""),path});
 }
 if(!parts.length)throw Error("No readable EPUB chapters. Encrypted editions need a compatible reader.");
 const title=gather(pkg,"title")[0]?.textContent||'EPUB';
 return {title,parts,load:i=>readBlocks(entry(parts[i].path),match&&match.chapterPath===parts[i].path?match.block:null),start:Math.max(0,parts.findIndex(p=>/^en-/.test(p.name)))};
}
async function openFile(file,examples=[]){
 if(!file||file.size>64000000)throw Error("Choose an unencrypted file below 64 MB.");
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(/\.epub$/i.test(file.name)||bytes[0]===80&&bytes[1]===75){
    let verified=null;
    if(globalThis.crypto?.subtle){
      const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),n=>n.toString(16).padStart(2,"0")).join("");
      verified=examples.find(r=>r.bookHash===fingerprint);
    }
    return archive(bytes,verified);
 }
 const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 if(/\.json$/i.test(file.name)){
   let docs=JSON.parse(text);if(!Array.isArray(docs))docs=[docs];
   if(!docs.length||!docs.every(d=>d?.format===1&&Array.isArray(d.paragraphs)&&d.paragraphs.length&&d.paragraphs.every(x=>Array.isArray(x.pieces)&&Array.isArray(x.flags))))throw Error("Choose a speech script from the converter.");
   return {title:file.name,prepared:true,parts:docs.map(v=>({name:v.title||v.member||'Script'})),load:i=>docs[i].paragraphs};
 }
 const blocks=/\.txt$/i.test(file.name)?text.split(/\n\s*\n/).filter(s=>s.trim()).map(s=>({pieces:[{prose:s}]})):readBlocks(text);
 if(!blocks.length)throw Error("Empty text file.");
 return {title:file.name,parts:[{name:file.name}],load:()=>blocks};
}
return {render,readBlocks,openFile,mathWord,inert,mathCopy};
})();
