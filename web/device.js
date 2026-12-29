(()=>{
"use strict";
const $=id=>document.getElementById(id),B=ByEarBook,examples=JSON.parse($("data").textContent);
const demo={title:"Six historical excerpts",parts:examples.map(e=>({name:e.author+" · "+e.title})),load:i=>[examples[i].block],prepared:true};
const syn=window.speechSynthesis;
let doc=demo,chapter=0,rows=[],block=0,units=[],pos=0,active=false,run=0,loading=0,engine=false,live=null;
const voiceKey=v=>JSON.stringify([v.name,v.lang,v.voiceURI]);
const local=()=>syn&&window.SpeechSynthesisUtterance?syn.getVoices().filter(v=>v.localService===true):[];
function voices(){
 const prior=$('voices').value;
 const list=local().sort((a,b)=>Number(/^en/i.test(b.lang))-Number(/^en/i.test(a.lang))||a.lang.localeCompare(b.lang)||a.name.localeCompare(b.name));
 $('voices').replaceChildren(...list.map(v=>new Option(v.name+" · "+v.lang,voiceKey(v))));
 if(list.some(v=>voiceKey(v)===prior))$('voices').value=prior;
 else if(active)stop();
 if(!list.length)$('voices').append(new Option("No local voices found",""));
 $('voices').disabled=!list.length;
 const english=list.filter(v=>/^en(?:[-_]|$)/i.test(v.lang)).length;
 $('voiceNotice').hidden=english>0;
 if($('voiceResult').textContent){
   $('voiceResult').textContent=english
    ?(english===1?"One local English voice is available.":english+" local English voices are available.")+" Choose a voice below and tap Listen."
    :"This browser reports no local English voice. Check the voice download or try reopening the reader.";
 }
 state();
}
function state(){
 $('play').disabled=!$('voices').value||!units.length||rows[block]?.blocked;
 $('play').textContent=active?"Pause":"Listen";
 $('back').disabled=!pos&&!block&&!chapter;
 $('forward').disabled=pos>=units.length-1&&block===rows.length-1&&chapter===doc.parts.length-1;
 $('previousPage').disabled=chapter===0;
 $('nextPage').disabled=chapter>=doc.parts.length-1;
 $('again').disabled=$('play').disabled;
 $('position').textContent=units.length?'Phrase '+(pos+1)+' of '+units.length:'No speech';
 Array.from($('words').children).forEach((el,i)=>el.setAttribute('aria-current',String(i===pos)));
}
function stop(message=""){
 const wasPlaying=active;run++;active=false;live=null;
 if(wasPlaying&&syn)syn.cancel();
 $('progress').textContent=message;
 state();
}
function speak(){
 const voice=local().find(v=>voiceKey(v)===$("voices").value);
 if(!voice||$('play').disabled){stop("Choose an available local voice.");return}
 const request=new SpeechSynthesisUtterance(units[pos]);
 request.lang=voice.lang;request.voice=voice;request.rate=Number($('rate').value);
 const token=++run;live=request;active=true;state();$('progress').textContent="";
 request.onend=()=>{
   if(token!==run)return;
   live=null;
   if(pos+1<units.length){pos++;speak();return}
   if(block+1<rows.length){render(block+1);if(rows[block].blocked){stop("This passage needs a separate reading.");return}speak();return}
   stop(chapter+1<doc.parts.length?"End of section. Choose Next to continue.":"End of reading.");
 };
 request.onerror=()=>{if(token===run)stop("The chosen voice could not speak. Try another local voice, or check the installed language pack.")};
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
function render(i,start=0){
 block=i;
 const row=rows[i],item=doc===demo?examples[chapter]:null;
 const {view,text,notes}=B.render(row,$('detailed').checked,doc.prepared||row.matched);
 units=split(text);pos=start===-1?Math.max(0,units.length-1):Math.min(start,Math.max(0,units.length-1));
 $('kind').textContent=item?item.author:(doc.prepared||row.matched?"Prepared reading":"Local file · Automatic reading");
 $('title').textContent=item?item.title:(doc.parts[chapter].name+" · "+(i+1)+" of "+rows.length);
 $('context').textContent=item?item.context:"";
 $('passage').replaceChildren(view);
 $('original').hidden=!item;$('source').replaceChildren();
 if(item){
   $('originalName').textContent="AI-transcribed "+(item.lang==="la"?"Latin":"German")+" original";
   $('source').lang=item.lang;
   const content=B.readBlocks(item.source);
   for(const e of content){
      // Only display the original. Its language can differ from the English speech rules.
      for(const q of e.pieces){
        if("prose" in q)$('source').append(document.createTextNode(q.prose));
        else {const wrap=document.createElement("span");wrap.className="math";wrap.append(B.mathCopy(B.inert(q.mathml).querySelector('math')));$('source').append(wrap)}
      }
   }
 }
 $('note').textContent=notes||(item?"English AI translation. Spoken notation follows the use in this passage.":"Check the reading against the notation, especially for complex formulas.");
 $('block').selectedIndex=i;
 $('words').replaceChildren(...units.map((s,j)=>{
   const b=document.createElement("button");b.type="button";b.textContent=s;
   b.onclick=()=>{stop();pos=j;state();speak()};return b;
 }));
 state();
}
function choose(n,last=false){
 stop();$('alert').textContent="";
 try{
   const next=doc.load(n);
   if(!next.length)throw Error("No paragraphs in this section.");
   chapter=n;rows=next;$('chapter').selectedIndex=n;
   $('block').replaceChildren(...rows.map((p,i)=>new Option(String(i+1),String(i))));
   $('blockLabel').hidden=rows.length<2;
   $('original').open=false;
   render(last?rows.length-1:0,last?-1:0);
   return true;
 }catch(e){
   $('alert').textContent=e.message||"Try another section.";
   $('chapter').selectedIndex=chapter;return false;
 }
}
function install(book){
 stop();doc=book;chapter=0;rows=[];units=[];pos=0;block=0;
 $('booktitle').textContent=book.title.slice(0,125);
 $('chapter').replaceChildren(...book.parts.map((s,i)=>new Option(String(s.name).slice(0,120),String(i))));
 $('samples').hidden=doc===demo;
 $('passage').replaceChildren();$('source').replaceChildren();$('original').hidden=true;$('words').replaceChildren();$('blockLabel').hidden=true;
 $('context').textContent="";$('kind').textContent="";$('title').textContent="Select a section";$('note').textContent="";
 const first=book.start||0;
 if(!choose(first)){
   for(let i=0;i<Math.min(book.parts.length,8);i++)if(i!==first&&choose(i))return;
   state();
 }
}
function move(step){
 const resume=active;stop();
 if(pos+step>=0&&pos+step<units.length)pos+=step;
 else if(block+step>=0&&block+step<rows.length)render(block+step,step<0?-1:0);
 else if(chapter+step>=0&&chapter+step<doc.parts.length){if(!choose(chapter+step,step<0))return}
 state();if(resume)speak();
}
$('play').onclick=()=>active?stop("Paused. Listen replays this phrase."):speak();
$('again').onclick=()=>{stop();speak()};
$('back').onclick=()=>move(-1);$('forward').onclick=()=>move(1);
$('previousPage').onclick=()=>choose(chapter-1);$('nextPage').onclick=()=>choose(chapter+1);
$('block').onchange=()=>{stop();render($('block').selectedIndex)};
$('chapter').onchange=()=>choose($('chapter').selectedIndex);
$('font').onclick=()=>{$('font').setAttribute("aria-pressed",String(document.body.classList.toggle("large")))};
$('samples').onclick=()=>{loading++;install(demo)};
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
for(const control of ['detailed','voices','rate'])$(control).onchange=()=>{
 const resume=active;stop();if(control==='detailed'&&rows.length)render(block,0);if(resume&&units.length)speak();
};
$('file').onchange=async()=>{
 const file=$('file').files[0];if(!file)return;
 const ticket=++loading;stop();$('alert').textContent="Opening on this device…";$('file').value="";
 try{
  const fresh=await B.openFile(file,examples);
  if(ticket!==loading)return;
  if(!engine&&!fresh.prepared)throw Error("The English speech rules are still loading. Try the file again.");
  install(fresh);
 }catch(e){if(ticket===loading)$('alert').textContent="Could not open this file. "+e.message}
};
document.addEventListener("keydown",ev=>{if(ev.key==="Escape")stop("Stopped.")});
window.addEventListener('pagehide',()=>stop());
install(demo);voices();
if(syn)syn.addEventListener("voiceschanged",voices);
SRE.engineReady().then(()=>{engine=true}).catch(()=>{$('alert').textContent="The math rules could not load. The prepared examples still work."});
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
