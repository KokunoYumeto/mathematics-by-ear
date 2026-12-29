// Serve this checkout on loopback. Simulated voices exercise the controls without audio hardware.
const pw = require("playwright-core"),fs=require("fs"),http=require("http"),path=require('path'),assert=require('assert/strict');
const root=path.resolve(__dirname, '..'),dir=path.join(root,'docs');
const requests=[],errors=[];
const local=http.createServer((req,res)=>{
 let f=decodeURIComponent(req.url.split('?')[0]).replace(/^\/mathematics-by-ear\//,'')||'index.html';
 const q=path.resolve(dir,f);
 requests.push(f);
 if(!q.startsWith(dir+path.sep)||!fs.existsSync(q)||!fs.statSync(q).isFile()){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':({html:'text/html;charset=utf-8',js:'application/javascript',webmanifest:'application/manifest+json',png:'image/png'})[q.split('.').at(-1)]||'application/octet-stream'});res.end(fs.readFileSync(q));
});
(async()=>{
 const browser=await pw.chromium.launch({headless:true,args:['--disable-background-networking']});
 await new Promise(resolve=>local.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+local.address().port+'/mathematics-by-ear/';
 try{
  const c=await browser.newContext({viewport:{width:375,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await c.addInitScript(()=>{
    window.seen=[];
    const speech=new EventTarget();
    speech.list=[{lang:'en-US',name:'Network',localService:false,voiceURI:'remote'},{name:'Local one',localService:true,voiceURI:'one',lang:'en-GB'},{name:'Local two',localService:true,voiceURI:'two',lang:'en-US'}];
    speech.getVoices=()=>speech.list; speech.speak=u=>{if(u.voice.localService!==true)throw Error('Network requested');window.seen.push([u.voice.name,u.text,u.rate]);window.talking=u;};
    speech.cancel=()=>{};
    Object.defineProperty(window,'speechSynthesis',{value:speech});
    Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(t){this.text=t}}});
  });
  const p=await c.newPage();p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e.message);console.log('Error',e.message.slice(0,200))});
  p.on("console",a=>{if(a.type()==="error")console.log('Console',a.text().slice(0,130))});
  p.on('request',req=>{if(!req.url().startsWith(url)&&!req.url().startsWith('data:'))errors.push('external request')});
  await p.goto(url);await p.waitForFunction(()=>document.querySelector('#cached').textContent==='Saved offline');

  await p.click("#saveAudio");
  await p.waitForFunction(()=>document.querySelector("#audioStatus").textContent.startsWith("Saved both"));
  await c.setOffline(true);await p.reload();await p.waitForFunction(()=>document.querySelector('#cached').textContent==='Saved offline');
  await p.evaluate(()=>SRE.engineReady());
  const label=()=>p.locator('#words').textContent();
  assert.equal(await p.locator('#voices option').count(),2);
  assert(!/Network/.test(await p.locator('#voices').textContent()));
  for(let i=0;i<6;i++){
   await p.selectOption('#chapter',{index:i});
   const s=await label();assert(s.length>72,'index '+i+': '+s);assert.equal(await p.locator('#source math').count(),await p.locator('#passage math').count());
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  assert.match(await label(),/with index nu/);await p.check('#detailed');assert.match(await label(),/superscript parenthesized nu/);await p.uncheck('#detailed');
  await p.selectOption('#voices',{index:1});await p.selectOption('#rate','1.3');await p.click('#play');
  const heard=await p.evaluate(()=>seen.at(-1));assert.equal(heard[0],'Local two');assert.equal(heard[2],1.3);
  await p.evaluate(()=>talking.onend());await p.click('#again');await p.click('#play');assert.equal(await p.locator('#play').innerText(),'Listen');
  async function file(name,s,match){
    await p.setInputFiles('#file',!path.isAbsolute(s)?{name,mimeType:'text/plain',buffer:Buffer.from(s)}:s);
    await p.waitForFunction(m=>document.querySelector('#booktitle').textContent.includes(m)||document.querySelector('#alert').textContent.includes("Could not"),match);
    let status=await p.locator('#alert').innerText();assert.equal(status,'');
  }
  const mml='<math xmlns="http://www.w3.org/1998/Math/MathML"><msup><mi>f</mi><mrow><mo>(</mo><mi>ν</mi><mo>)</mo></mrow></msup><mo>+</mo><mfrac><mi>n</mi><mn>2</mn></mfrac><mo>+</mo><mi>b</mi></math>';
  await file("example.html",'<p>Read '+mml+' now.</p><script>window.injected=1</script><img src="https://example.invalid/a.png" onerror="window.injected=1">','example.html');
  const said=await label();console.log('New HTML:',said);assert.match(said,/superscript parenthesized nu plus/);assert.match(said,/end fraction plus b/);assert(!await p.evaluate(()=>window.injected));
  await file("other.txt","Value 1.53 is between 1 and 2. Next phrase.","other.txt");assert.match(await label(),/1\.53/);
  await file('script.json',path.join(root,'tool/selections.json'),'selections.json');
  assert.equal(await p.locator('#chapter option').count(),6);
  await p.selectOption('#chapter',{index:4});assert.match(await label(),/to the power of r/);
  await file('cantor.epub',path.join(dir,"Cantor-listen.epub"),"Georg Cantor");console.log('EPUB sections',await p.locator('#chapter option').count());
  await p.selectOption('#chapter',{label:'English AI translation with narration'});console.log('Cantor reflowed blocks',await p.locator('#block option').count());
  await p.selectOption('#block',{index:2});console.log('Cantor', (await label()).slice(0,119));
  await p.evaluate(()=>{speechSynthesis.list=speechSynthesis.list.slice(0,1);speechSynthesis.dispatchEvent(new Event('voiceschanged'))});
  assert(await p.locator('#play').isDisabled());assert.deepEqual(errors,[]);
  await p.click("#showSetup");
  assert(await p.locator("#reloadVoices").isVisible());
  assert.equal(await p.locator('#phone-setup a[href^="https://"]').count(),6);
  await p.click("#reloadVoices");
  assert.match(await p.locator("#voiceResult").textContent(),/no local English voice/);
  await p.evaluate(()=>speechSynthesis.list.push({lang:'en-US',name:'Downloaded',localService:true,voiceURI:'downloaded'}));
  await p.click("#reloadVoices");
  assert.match(await p.locator("#voiceResult").textContent(),/One local English voice/);
  assert(await p.locator("#voiceNotice").isHidden());
  assert(await p.locator("#play").isEnabled());
  assert.equal(await p.locator("#voices option").count(),1);
  console.log("Offline phone setup and voice refresh passed.");
  console.log("PASS. Installed offline, simulated voices, 6 local samples, unprepared text, HTML, new speech script, EPUB, no network voice.");
  const audio=await c.newPage();
  audio.on('pageerror',e=>errors.push(e.message));
  await audio.goto(url+"player.html");
  await audio.waitForFunction(()=>document.querySelector("#short").duration>140);
  await audio.locator("#select").selectOption({index:4});
  await audio.click("#mode1");
  await audio.waitForFunction(()=>document.querySelector("#full").currentTime>50);
  await audio.close();
  assert.match(await p.locator("#saveAudio").innerText(),/Remove/);await p.click("#saveAudio");
  await p.waitForFunction(()=>document.querySelector("#saveAudio").textContent.startsWith("Save six"));
  console.log("Recorded player loads and seeks with network disabled. Removed offline audio.");
  await c.setOffline(false);
  for(const [file,count] of [['player.html',5],['comparison.html',38]]){
    await p.goto(url+file);assert.equal(await p.locator('audio').count(),count);
    await p.evaluate(()=>{let a=document.querySelector('audio');a.preload='metadata';a.load()});
    await p.waitForFunction(()=>document.querySelector('audio').duration>0);
    if(count==5){await p.selectOption('#select',{index:5});await p.locator('#mode1').click();await p.waitForFunction(()=>document.querySelector('#full').currentTime>100)}
    else {await p.locator('#next').click();assert.equal(await p.locator('#pick').inputValue(),'prime')}
    console.log(file,await p.locator('audio').first().evaluate(x=>x.duration));
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();local.close()}
})().catch(err=>{console.error(err.message.slice(0,720),err.stack.split('\n').filter(t=>t.includes('test-reader.cjs')).slice(-2));process.exitCode=1});
