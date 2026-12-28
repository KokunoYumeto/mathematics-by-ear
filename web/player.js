(()=>{
const $=q=>document.querySelector(q), many=q=>Array.from(document.querySelectorAll(q));
const players=[$('#short'),$('#full')],times=JSON.parse($('#cues').textContent),menu=$('#select'),rows=many('.passage');
let mode=0,index=0,current=0;
function paint(i){
  const ds=times[mode];index=Math.max(0,Math.min(ds.length-1,i));
  const section=ds[index][0];menu.selectedIndex=section;
  if(current!==section){many('.passage details').forEach(x=>x.open=false);}
  current=section;rows.forEach((v,n)=>v.hidden=n!==current);
  const a=ds.findIndex(t=>t[0]===current),k=ds.filter(t=>t[0]===current).length-1;
  $('#state').textContent='Passage '+(current+1)+' of '+rows.length+'   ·   '+(index===a?'Introduction':'Phrase '+(index-a)+' of '+k);
  $('#prev').disabled=index===0;$('#next').disabled=index===ds.length-1;
  players.forEach((p,n)=>{p.hidden=n!==mode;$('#mode'+n).setAttribute('aria-pressed',String(n===mode))});
}
const play=p=>{ $('#notice').textContent='';p.play().catch(()=>{$('#notice').textContent='Use the play button to continue.'}); };
function jump(i,autoplay=true){
 paint(i);const p=players[mode];
 p.currentTime=times[mode][index][1];
 p.playbackRate=Number($('#speed').value);
 if(autoplay)play(p);
}
function change(n){
 if(mode==n)return;
 const active=!players[mode].paused;
 players[mode].pause();mode=n;jump(index,active);
}
$('#mode0').onclick=()=>change(0);$('#mode1').onclick=()=>change(1);
$('#prev').onclick=()=>jump(index-1);$('#again').onclick=()=>jump(index);$('#next').onclick=()=>jump(index+1);
menu.onchange=()=>jump(times[mode].findIndex(x=>x[0]===menu.selectedIndex));
$('#speed').onchange=()=>players.forEach(p=>p.playbackRate=Number($('#speed').value));
players.forEach((p,n)=>{
 p.ontimeupdate=()=>{
   if(mode!==n)return;
   let i=times[n].findIndex(t=>t[2]>p.currentTime);
   if(i<0)i=times[n].length-1;
   if(i!==index)paint(i);
 };
 p.onended=()=>{$('#notice').textContent='End of the six readings.'};
 p.onplay=()=>{$('#notice').textContent=''};
});
many('audio').forEach(a=>a.addEventListener('play',()=>many('audio').forEach(p=>{if(p!==a&&!p.paused)p.pause()})));
document.addEventListener('keydown',e=>{if(e.key==='Escape')many('audio').forEach(p=>p.pause())});
paint(0);$('#tools').hidden=false;$('#choose').hidden=false;
})();
