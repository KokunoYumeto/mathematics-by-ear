(()=>{
const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
const cases=all('.case'),sel=$('#pick'),info=$('#ann'),flow=$('#long');
let playing=null,run=0,next=null;
function stop(){
  run+=1;
  if(next)clearTimeout(next);
  all('audio').forEach(t=>{if(t!==flow)t.onended=null;if(!t.paused)t.pause()});
  all('.playing').forEach(t=>t.classList.remove('playing'));
  playing=null;info.textContent='';
}
function change(i) {
  stop();let idx=(i+cases.length)%cases.length;sel.selectedIndex=idx;
  cases.forEach((s,j)=>s.hidden=idx!==j);
  $('#counter').textContent=(idx+1)+' of '+cases.length;
}
sel.onchange=()=>change(sel.selectedIndex);
$('#prev').onclick=()=>change(sel.selectedIndex-1);$('#next').onclick=()=>change(sel.selectedIndex+1);
$('#all').onclick=()=>{
  stop();const n=run,queue=[...cases[sel.selectedIndex].querySelectorAll('audio')];
  async function play(i){
    if(n!==run)return;
    const t=queue[i];if(!t){stop();info.textContent='Finished all three readings.';return;}
    playing=t;t.currentTime=0;
    t.onended=()=>{next=setTimeout(()=>play(i+1),400)};
    try {await t.play()} catch(e){info.textContent='Press play on the next reading to continue.'}
  }
  play(0);
};
$('#stop').onclick=stop;
document.addEventListener('keydown',e=>{if(e.key==='Escape')stop()});
all('audio').forEach(t=>{
  t.addEventListener('play',()=>{
    if(playing!==t){run+=1;clearTimeout(next);playing=null;all('audio').forEach(a=>{if(a!==t){if(a!==flow)a.onended=null;if(!a.paused)a.pause()}});}
    all('.playing').forEach(n=>n.classList.remove('playing'));
    t.closest('.example')?.classList.add('playing');
    info.textContent=t.getAttribute('aria-label');
  });
  t.addEventListener('pause',()=>{t.closest('.example')?.classList.remove('playing');if(!t.ended && (!playing || t===playing)){if(t===playing){run+=1;playing=null;}info.textContent='Paused.'}});
});
all('[data-go]').forEach(a=>a.onclick=()=>{change(cases.findIndex(c=>c.id===a.dataset.go));sel.focus();});
const marker=all('[data-when]');
function follow(){
  const time=flow.currentTime;
  marker.forEach(a=>{const el=document.getElementById(a.dataset.p);el.classList.toggle('now',time>=+a.dataset.when&&time<+a.dataset.until&&!flow.ended);});
}
marker.forEach(a=>a.onclick=()=>{stop();$('#english').open=true;flow.currentTime=+a.dataset.when;flow.play().catch(()=>{info.textContent='Start the English recording to hear this passage.'});follow()});
flow.ontimeupdate=follow;flow.onended=follow;
all('.script a.lg').forEach(a=>a.addEventListener('click',()=>{
  const dest=document.getElementById(a.hash.slice(1));
  if(!dest)return;
  dest.closest('details').open=true;dest.setAttribute('tabindex','-1');dest.focus({preventScroll:true});
}));
change(0);$('#tools').hidden=false;$('#seek').hidden=false;
})();
