(()=>{
"use strict";
const $=id=>document.getElementById(id),B=ByEarBook,S=EarShelf,examples=JSON.parse($("data").textContent);
const demo={title:"Six historical excerpts",parts:examples.map(e=>({name:e.author+" · "+e.title,lang:"en"})),load:i=>[examples[i].block],prepared:true};
const syn=window.speechSynthesis;
let doc=demo,key=null,chapter=0,rows=[],block=0,units=[],pos=0,active=false,run=0,loading=0,live=null;
let historyStack=[],side="",sections=[],queue=Promise.resolve(),prefs={},voicePrefs={},stopAt=0,timerId=null;
const voiceKey=v=>JSON.stringify([v.name,v.lang,v.voiceURI]);
const local=()=>syn&&window.SpeechSynthesisUtterance?syn.getVoices().filter(v=>v.localService===true):[];
const code=s=>String(s||'').toLowerCase().split(/[-_]/)[0];
const language=()=>code(rows[block]?.lang||doc.parts[chapter]?.lang||'en');
function languageName(s){
 try{return new Intl.DisplayNames(['en'],{type:'language'}).of(s)||s}catch{return s}
}
function voices(){
 const lang=language(),prior=voicePrefs[lang],matches=v=>code(v.lang)===lang;
 const list=local().sort((a,b)=>Number(matches(b))-Number(matches(a))||a.lang.localeCompare(b.lang)||a.name.localeCompare(b.name));
 $('voiceTitle').textContent=lang==='en'?'Voice on this device':'Voice · '+languageName(lang);
 $('voices').replaceChildren(...list.map(v=>new Option(v.name+" · "+v.lang,voiceKey(v))));
 if(list.some(v=>voiceKey(v)===prior))$('voices').value=prior;
 else if(!list.some(matches)&&lang!=="en"&&list.length){
   $('voices').prepend(new Option("Choose a voice",""));$('voices').value="";
 }
 if(!list.length)$('voices').append(new Option("No local voices found",""));
 $('voices').disabled=!list.length;
 $('voiceNotice').hidden=list.some(matches);
 if($('voiceResult').textContent){
   const english=list.filter(v=>code(v.lang)==='en').length;
   $('voiceResult').textContent=english
    ?(english===1?"One local English voice is available.":english+" local English voices are available.")+" Choose a voice below and tap Listen."
    :"This browser reports no local English voice. Check the voice download or try reopening the reader.";
 }
 if(active&&!$('voices').value)stop("Select an installed voice for "+languageName(lang)+".");
 state();
}
function point(){return {chapter,block,pos,side,id:rows[block]?.id||''}}
// Keep an in-progress bookmark if the page closes before IndexedDB commits.
const bookmark=k=>"mathematics-by-ear:bookmark:"+k;
function pending(k){try{return JSON.parse(localStorage.getItem(bookmark(k)))}catch{return null}}
function forget(k){try{localStorage.removeItem(bookmark(k))}catch{}}
function remember(){
 if(!key||!rows.length)return;
 const which=key;
 prefs={...point(),voices:{...voicePrefs},rate:$("rate").value,continuous:$("continuous").checked,
   detailed:$("detailed").checked,large:document.body.classList.contains('large')};
 const saved=prefs,serialized=JSON.stringify(saved);
 if(!S.temporary)try{localStorage.setItem(bookmark(which),serialized)}catch{}
 queue=queue.then(async()=>{
   await S.putState(which,saved);
   try{if(localStorage.getItem(bookmark(which))===serialized)forget(which)}catch{}
 }).catch(()=>{$('saveNotice').textContent="Your place could not be saved in this browser."});
}
function state(){
 $('play').disabled=!$('voices').value||!units.length||!!rows[block]?.blocked;
 $('play').textContent=active?"Pause":"Listen";
 $('back').disabled=!pos&&!block&&adjacent(-1)<0;
 $('forward').disabled=pos>=units.length-1&&block===rows.length-1&&adjacent(1)<0;
 $('previousPage').disabled=adjacent(-1)<0;
 $('nextPage').disabled=adjacent(1)<0;
 $('again').disabled=$('play').disabled;
 $('position').textContent=units.length?'Phrase '+(pos+1)+' of '+units.length:'No speech';
 $('return').hidden=!historyStack.length;
 const target=rows[block]?.pair;
 $('pair').hidden=!target;
 if(target)$("pair").textContent=doc.parts[target.section]?.side==='or'?"See original":"See English";
 $('current').textContent='Passage '+(block+1)+' of '+rows.length;
 Array.from($('words').children).forEach((el,i)=>el.setAttribute('aria-current',String(i===pos)));
}
function stop(message=""){
 const wasPlaying=active;run++;active=false;live=null;
 if(wasPlaying&&syn)syn.cancel();
 $('progress').textContent=message;
 state();
}
function timer(){
 clearTimeout(timerId);
 if(!stopAt){$('clock').textContent="";return}
 if(Date.now()>=stopAt){
   stopAt=0;$('timer').value="0";$('clock').textContent="";
   stop("Sleep timer finished.");remember();return;
 }
 $('clock').textContent="Stops at "+new Date(stopAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
 timerId=setTimeout(timer,Math.max(1,stopAt-Date.now()));
}
$('timer').onchange=()=>{stopAt=+$('timer').value?Date.now()+60000*Number($("timer").value):0;timer()};
document.addEventListener("visibilitychange",()=>{timer();if(document.hidden)remember()});
function focusRow(force=false){
 const el=$('passage').children[block];
 if(!el||doc===demo)return;
 const r=el.getBoundingClientRect(),dock=document.querySelector(".desk");
 const top=getComputedStyle(dock).position==="sticky"?dock.offsetHeight+18:14;
 if(force||r.top<top-4||r.bottom>innerHeight-30){
   window.scrollBy({top:r.top-top,behavior:"instant"});
 }
}
function speak(){
 if(stopAt&&Date.now()>=stopAt){timer();return}
 const voice=local().find(v=>voiceKey(v)===$("voices").value);
 if(!voice||$('play').disabled){stop("Choose an available voice or another passage.");return}
 const request=new SpeechSynthesisUtterance(units[pos]);
 request.lang=voice.lang;request.voice=voice;request.rate=Number($('rate').value);
 const token=++run;live=request;active=true;state();remember();$('progress').textContent="";
 if(pos===0)focusRow();
 request.onend=()=>{
   if(token!==run)return;
   live=null;
   if(pos+1<units.length){pos++;speak();return}
   if(block+1<rows.length){
     selectRow(block+1);
     if(rows[block].blocked||!units.length){stop("This passage needs a separate reading.");return}
     if(active)speak();return;
   }
   const next=adjacent(1);
   if(next>=0&&$('continuous').checked&&doc!==demo){
     if(!choose(next)){stop("Could not read the next section.");return}
     if(active)speak();return;
   }
   stop(next>=0?"End of section.":"End of reading.");
 };
 request.onerror=()=>{if(token===run)stop("This voice could not speak. Check the installed language pack or select another voice.")};
 try{syn.speak(request)}catch{stop("Voice unavailable on this device.")}
}
function split(s){
 const result=[];
 // Short utterances allow replay without relying on device-specific word timings.
 const sentences=typeof Intl.Segmenter==="function"?Array.from(new Intl.Segmenter("en",{granularity:"sentence"}).segment(s),t=>t.segment):s.split(/(?<=[.!?])\s+(?=[A-Z])/u);
 for(let part of sentences){
  part=part.trim();
  while(Array.from(part).length>165){
    let cut=Math.max(part.lastIndexOf("; ",150),part.lastIndexOf(", ",150));
    if(cut<58)cut=part.lastIndexOf(" ",150);
    if(cut<1)cut=Array.from(part).slice(0,148).join("").length-1;
    result.push(part.slice(0,cut+1).trim());part=part.slice(cut+1).trim();
  }
  if(part)result.push(part);
 }
 return result;
}
function selectRow(i,start=0){
 const previous=language();
 $('passage').children[block]?.removeAttribute('aria-current');
 block=i;
 const el=$('passage').children[i];
 if(el)el.setAttribute('aria-current','true');
 const row=rows[i],item=doc===demo?examples[chapter]:null;
 const {text,notes}=B.render(row,$('detailed').checked,doc.prepared||row.matched);
 units=split(text);pos=start===-1?Math.max(0,units.length-1):Math.min(start,Math.max(0,units.length-1));
 $('note').textContent=notes||(item?"English AI translation. Spoken notation follows the use in this passage.":"");
 $('block').selectedIndex=i;
 $('words').replaceChildren(...units.map((s,j)=>{
   const b=document.createElement("button");b.type="button";b.textContent=s;
   b.onclick=()=>{stop();pos=j;state();remember();speak()};return b;
 }));
 if(previous!==language())voices();
 state();remember();
}
function filterSections(){
 sections=doc.parts.map((_,i)=>i).filter(i=>!side||doc.parts[i].side===side);
 $('side').value=side;
 $('chapter').replaceChildren(...sections.map(i=>new Option(doc.parts[i].name||'Section '+(i+1),String(i))));
 $('chapter').value=String(chapter);
}
function adjacent(direction){
 const k=sections.indexOf(chapter);
 return k<0?-1:sections[k+direction]??-1;
}
function choose(n,where={}){
 $('alert').textContent="";
 try{
   const next=doc.load(n);
   if(!next.length)throw Error("No paragraphs in this section.");
   const part=doc.parts[n],item=doc===demo?examples[n]:null;
   const fragment=document.createDocumentFragment(),options=document.createDocumentFragment();
   let index=where.last?next.length-1:Math.min(Math.max(0,where.block||0),next.length-1);
   if(where.id){
     const idx=next.findIndex(r=>r.id===where.id||r.ids?.includes(where.id));
     if(idx!==-1)index=idx;
     else $('alert').textContent="The linked anchor was not found. Showing the section.";
   }
   next.forEach((r,i)=>{
     const {view}=B.render(r,false,doc.prepared||r.matched,true);
     const line=document.createElement('div');
     line.dataset.row=i;line.className="passage "+(r.kind||"p");
     if(/^h[1-6]$/.test(r.kind)){line.setAttribute('role','heading');line.setAttribute('aria-level',r.kind[1])}
     if(r.lang||part.lang)line.lang=r.lang||part.lang;
     line.append(view);fragment.append(line);
     options.append(new Option(String(i+1),String(i)));
   });
   const previous=language();
   chapter=n;rows=next;
   if(where.side!==undefined)side=where.side;
   if(side&&part.side!==side)side=part.side||"";
   if($('side').value!==side||!sections.includes(n))filterSections();
   $('chapter').value=String(n);
   $('block').replaceChildren(options);
   $('blockLabel').hidden=rows.length<2;
   $('passage').replaceChildren(fragment);
   $('kind').textContent=item?item.author:(doc.prepared?"Prepared reading":languageName(part.lang||"en")+" · "+(sections.indexOf(n)+1)+" of "+sections.length);
   $('title').textContent=item?item.title:part.name;
   $('context').textContent=item?item.context:"";
   $('original').open=false;$('original').hidden=!item;$('source').replaceChildren();
   if(item){
     $('originalName').textContent="AI-transcribed "+(item.lang==="la"?"Latin":"German")+" original";
     $('source').lang=item.lang;
     for(const r of B.readBlocks(item.source))$('source').append(B.render(r,false,false,true).view);
   }
   selectRow(index,where.last?-1:where.pos||0);
   if(previous!==language()||where.init)voices();
   return true;
 }catch(e){
   $('alert').textContent=e.message||"Try another section.";
   $('chapter').value=String(chapter);$('side').value=side;
   return false;
 }
}
function go(n,where={},push=false){
 const from=point();
 stop();
 if(choose(n,where)){
   if(push){historyStack.push(from);if(historyStack.length>40)historyStack.shift();state()}
   focusRow(true);
 }
}
function move(step){
 const resume=active;stop();
 if(pos+step>=0&&pos+step<units.length)pos+=step;
 else if(block+step>=0&&block+step<rows.length)selectRow(block+step,step<0?-1:0);
 else if(adjacent(step)>=0){if(!choose(adjacent(step),{last:step<0}))return}
 state();remember();focusRow();if(resume)speak();
}
function install(book,k,saved={}){
 stop();doc=book;key=k;chapter=0;rows=[];units=[];pos=0;block=0;historyStack=[];
 voicePrefs=saved.voices||{};
 $("rate").value=saved.rate||"1";if(!$("rate").value)$("rate").value="1";
 $("continuous").checked=saved.continuous!==false;
 $("detailed").checked=!!saved.detailed;
 document.body.classList.toggle("large",!!saved.large);$("font").setAttribute("aria-pressed",String(!!saved.large));
 const first=book.parts[saved.chapter]?saved.chapter:book.start||0;
 const parallel=book.parts.some(p=>p.side==='en')&&book.parts.some(p=>p.side==='or');
 side=parallel?(saved.side??book.parts[first].side??""):"";
 $('langs').hidden=!parallel;
 $('settings').open=doc===demo;
 $('booktitle').textContent=String(book.title).slice(0,210);
 $('welcome').hidden=doc!==demo;
 $('samples').hidden=doc===demo;
 $('location').hidden=doc===demo;
 $('spoken').open=false;
 $('passage').replaceChildren();$('source').replaceChildren();$('original').hidden=true;$('words').replaceChildren();$('blockLabel').hidden=true;
 $('context').textContent="";$('kind').textContent="";$('title').textContent="Select a section";$('note').textContent="";
 filterSections();
 if(!choose(first,{...saved,init:true})){
   for(const i of sections.slice(0,8))if(i!==first&&choose(i,{init:true}))return;
   state();
 }
}
$('play').onclick=()=>{if(active)stop("Paused. Listen replays this phrase.");else{focusRow(true);speak()}};
$('again').onclick=()=>{stop();speak()};
$('back').onclick=()=>move(-1);$('forward').onclick=()=>move(1);
$('previousPage').onclick=()=>go(adjacent(-1));$('nextPage').onclick=()=>go(adjacent(1));
$('block').onchange=()=>{stop();selectRow($('block').selectedIndex);focusRow(true)};
$('chapter').onchange=()=>go(Number($('chapter').value));
$('side').onchange=()=>{
 const to=$('side').value,target=rows[block]?.pair;
 if(!to||doc.parts[chapter].side===to){side=to;filterSections();state();remember();return}
 if(target&&doc.parts[target.section]?.side===to){go(target.section,{...target,side:to},true);return}
 const part=doc.parts[chapter];
 const n=doc.parts.findIndex(p=>p.side===to&&p.path?.replace(/\/(en|or)-/,'/')===part.path?.replace(/\/(en|or)-/,'/'));
 go(n>=0?n:doc.parts.findIndex(p=>p.side===to),{side:to},true);
};
$('pair').onclick=()=>{const t=rows[block]?.pair;if(t)go(t.section,t,true)};
$('return').onclick=()=>{const t=historyStack.pop();if(t)go(t.chapter,t)};
$('current').onclick=()=>focusRow(true);
$('jump').onclick=()=>{$('chapter').scrollIntoView({block:'center'});$('chapter').focus({preventScroll:true})};
$('passage').onclick=event=>{
 const link=event.target.closest('a[data-section]');
 if(link){event.preventDefault();go(Number(link.dataset.section),{id:link.dataset.id},true);return}
 if(event.target.closest('a,button')||!window.getSelection()?.isCollapsed)return;
 const line=event.target.closest('[data-row]');if(!line)return;
 stop();selectRow(Number(line.dataset.row));if(!$('play').disabled)speak();else $('settings').open=true;
};
$('font').onclick=()=>{$('font').setAttribute("aria-pressed",String(document.body.classList.toggle("large")));remember()};
$('continuous').onchange=remember;
for(const control of ['detailed','voices','rate'])$(control).onchange=()=>{
 const resume=active;stop();
 if(control==='voices')voicePrefs[language()]=$('voices').value;
 if(control==='detailed'&&rows.length)selectRow(block,0);
 state();remember();if(resume&&units.length)speak();
};
$('reloadVoices').onclick=()=>{$('voiceResult').textContent="Checking voices…";voices()};
function openSetup(){
 const panel=$("phone-setup");
 panel.open=true;
 panel.querySelector("summary").focus({preventScroll:true});
 panel.scrollIntoView({block:"start"});
}
for(const link of document.querySelectorAll('a[href="#phone-setup"]'))link.addEventListener("click",openSetup);
if(location.hash==="#phone-setup")openSetup();
window.addEventListener("hashchange",()=>{if(location.hash==="#phone-setup")openSetup()});
let libraryData=[],stored=[],shelfPass=0;
const dialog=$("shelf");
function elem(tag,cls,text=""){const el=document.createElement(tag);if(cls)el.className=cls;el.textContent=text;return el}
function status(s){$('shelfMessage').textContent=s}
function showLocal(){
 $('saveNotice').textContent=S.temporary?"Storage is unavailable. Books and places last only in this tab.":"";
}
function cleanURL(k){
 if(location.protocol==="file:")return;
 const u=new URL(location.href);
 if(k&&!k.startsWith('local:'))u.searchParams.set('book',k);else u.searchParams.delete('book');
 u.hash="";
 history.replaceState(null,"",u);
}
function displayShelf(){
 const known=new Map(libraryData.map(b=>[b.key,b]));
 const have=new Set(stored.map(b=>b.key));
 function card(info,saved){
   const b=known.get(info.key)||info;
   const box=elem('div','book');box.dataset.key=info.key;
   const pic=info.coverURL||b.coverURL;
   if(pic){
     const img=elem('img');img.src=pic;img.alt="";img.width=54;img.height=76;box.append(img);
   }
   const middle=elem('div','description');
   if(b.author)middle.append(elem("div","tag",b.author));
   middle.append(elem("div","bookname",b.title));
   const bytes=saved?info.bytes:b.read.bytes;
   const meta=[(bytes>=1000000?(bytes/1000000).toFixed(1)+" MB":Math.ceil(bytes/1000)+" KB")];
   if(b.listen?.hours)meta.push("≈ "+b.listen.hours+" h");
   if(b.languages?.length)meta.push(b.languages.join(" / "));
   middle.append(elem("div","small",meta.join(" · ")));
   const buttons=elem("div","actions"),open=elem("button","accent",saved?"Open":"Save & open");
   open.setAttribute("aria-label",open.textContent+" "+b.title);
   open.onclick=async()=>{open.disabled=true;await openBook(info.key,null,true);open.disabled=false};
   buttons.append(open);
   if(saved){
     const del=elem("button",null,"Remove");del.setAttribute("aria-label","Remove "+b.title);
     del.onclick=async()=>{
       if(!confirm("Remove this copy and its saved place from this browser?\n\n"+b.title))return;
       try{
         loading++;
         if(info.key===key){stop();install(demo,null);cleanURL(null)}
         await queue;await S.remove(info.key);forget(info.key);
         stored=await S.stored();displayShelf();status("Removed the saved copy.");
       }catch(e){status(e.message)}
     };buttons.append(del);
   }
   middle.append(buttons);box.append(middle);return box;
 }
 $('savedBooks').replaceChildren(elem("h3",null,"On this device"),...(stored.length?stored.map(x=>card(x,true)):[elem("p","small","Open a file or choose Save & open below.")]));
 $('catalog').replaceChildren(...libraryData.filter(x=>!have.has(x.key)).map(x=>card(x,false)));
 if(libraryData.length&&!$('catalog').childElementCount)$('catalog').append(elem('p','small','All catalogue books are saved.'));
}
async function library(refresh=false){
 const serial=++shelfPass;
 if(!dialog.open){stop();dialog.showModal()}
 status("Loading library…");
 try{
   stored=await S.stored();displayShelf();showLocal();
   const list=await S.catalog(refresh);
   if(serial!==shelfPass)return;
   libraryData=list;displayShelf();
   status(S.temporary?"Storage unavailable. Copies last only in this tab.":refresh?"Catalogue refreshed. Saved copies are unchanged.":"");
 }catch(e){if(serial===shelfPass)status("Catalogue unavailable. Saved books still open here. "+e.message)}
}
$('library').onclick=()=>library();
$('refreshShelf').onclick=()=>library(true);
$('closeShelf').onclick=()=>dialog.close();
dialog.onclose=()=>{shelfPass++;loading++};
function openFailure(e){
 const s="Could not open this book. "+e.message;
 if(dialog.open)status(s);else $('alert').textContent=s;
}
async function openBook(k,source=null,explicit=false){
 const ticket=++loading;
 stop();$('alert').textContent="";$('saveNotice').textContent="";
 const message=s=>{if(dialog.open)status(s);else $('alert').textContent=s};
 message("Opening on this device…");
 try{
   let file=source||await S.file(k),warning="";
   if(!file){
     if(!k||k.startsWith('local:'))throw Error("Choose the file again.");
     message("Downloading and verifying the book…");
     let list=await S.catalog();
     if(!list.some(b=>b.key===k))list=await S.catalog(true);
     if(!list.some(b=>b.key===k))throw Error("Unknown catalogue title. Choose a book from the library.");
     file=await S.download(k);
   }
   if(ticket!==loading)return;
   await SRE.engineReady();
   const book=await B.openFile(file,examples);
   if(source){
     try{k=await S.save(file,book.title)}
     catch(e){k=null;warning="File open for this visit only. "+e.message}
   }
   await queue;
   const saved=k?pending(k)||await S.getState(k):{};
   if(ticket!==loading)return;
   if(dialog.open)dialog.close();
   install(book,k,saved);
   if(k){S.setLast(k).catch(()=>{});showLocal()}
   if(warning)$('saveNotice').textContent=warning;
   if(explicit)cleanURL(k);
   if(location.hash!=="#phone-setup"){
     if(saved.block||saved.pos)focusRow(true);
     else window.scrollTo(0,0);
   }
 }catch(e){if(ticket===loading)openFailure(e)}
}
$('file').onchange=()=>{
 const file=$('file').files[0];$('file').value="";
 if(file)openBook(null,file,true);
};
$('samples').onclick=()=>{
 loading++;stop();install(demo,null);cleanURL(null);S.setLast(null).catch(()=>{});$('saveNotice').textContent="";window.scrollTo(0,0);
};
document.addEventListener("keydown",ev=>{if(ev.key==="Escape")stop("Stopped.")});
window.addEventListener('pagehide',()=>{remember();stop()});
install(demo,null);voices();
if(syn)syn.addEventListener("voiceschanged",voices);
SRE.engineReady().catch(()=>{$('alert').textContent="The math rules could not load. The prepared examples still work."});
(async()=>{
 const n=loading,query=new URLSearchParams(location.search).get("book");
 if(query){
   if(!/^[a-z0-9][a-z0-9_-]{0,80}$/i.test(query))return openFailure(Error("Invalid catalogue key."));
   return openBook(query);
 }
 if(location.hash==="#phone-setup")return;
 const prev=await S.last();
 if(n===loading&&prev&&!dialog.open)await openBook(prev);
})().catch(showLocal);
async function optionalAudio(){
 const url=new URL("./player.html",location.href).href,cache=await caches.open("mathematics-by-ear-recordings");
 const btn=$("saveAudio"),status=$("audioStatus");
 let saved=Boolean(await cache.match(url));
 function show(){
   btn.textContent=saved?"Remove offline recordings":"Save six passages offline · 6.2 MB";
   status.textContent=saved?"Saved both readings. Open Six passages below, even without a voice installed.":"Includes both recorded readings. No local voice is needed for these.";
   btn.disabled=false;
 }
 btn.onclick=async()=>{
   btn.disabled=true;
   try{
     if(saved){await cache.delete(url);saved=false}
     else{
       status.textContent="Saving both readings…";
       const response=await fetch(url,{cache:"reload"});
       if(!response.ok)throw Error("Download failed");
       const digest=await crypto.subtle.digest("SHA-256",await response.clone().arrayBuffer());
       const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
       if(hex!==btn.dataset.digest)throw Error("Mismatched copy");
       await cache.put(url,response);saved=true;
     }
     show();
   }catch{
     status.textContent=saved?"Could not remove the offline recordings.":"Could not save this copy. Check your connection and free space, then reload the reader and try again.";
     btn.disabled=false;
   }
 };
 show();$("audioOption").hidden=false;
}
if("serviceWorker"in navigator && /^https?:$/.test(location.protocol)){
 navigator.serviceWorker.register("./sw.js").then(()=>navigator.serviceWorker.ready).then(async reg=>{
   const cached=await caches.match(new URL("./index.html",location.href).href);
   if(!cached)throw Error("Incomplete cache");
   optionalAudio().catch(()=>{$('audioOption').hidden=true});
   $('cached').textContent="Saved offline";$('storage').textContent="The reader, English rules and six excerpts are saved in this browser. You can reopen this page offline.";
 }).catch(()=>{$('storage').textContent="This browser could not confirm an offline copy. Save the standalone HTML and open it in a browser that runs local scripts."});
}else{
 $('storage').textContent=location.protocol==="file:"?"You have the standalone copy. All the reading rules are inside it.":"This browser does not support offline caching here. Save the standalone HTML.";
}
})();
