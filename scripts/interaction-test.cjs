// Exercise continuous playback and native touch events on the offline build.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-webgl','--disable-accelerated-2d-canvas','--disable-gpu-compositing']});
 try{
  const c=await b.newContext({hasTouch:true,isMobile:true,offline:true,viewport:{width:390,height:844}});
  const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  const tap=s=>p.locator(s).tap();
  const year=()=>p.locator('#yearNumber').innerText();
  await p.waitForFunction(()=>Number(document.getElementById('yearNumber').textContent)>5220);
  await tap('#pause');await p.waitForFunction(()=>document.querySelector('#runStatus').textContent==='演算已暂停');
  await p.waitForFunction(()=>!busy);
  const t=await year();
  const ball=await p.evaluate(()=>{
   const {x,y}=pointProject(state.civilization.planet.p,basis(),target);return {x,y};
  });
  await p.touchscreen.tap(ball.x,ball.y);await tap('#observeSelection');
  await p.waitForFunction(()=>document.querySelector('#followNow').getAttribute('aria-pressed')==='true');
  await p.waitForFunction(()=>distance<.7);
  const touch=await c.newCDPSession(p);
  const spread=(type,a)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:a?[-1,1].map((k,i)=>({id:i+1,x:195+a*k,y:430})):[]});
  const dist=await p.evaluate(()=>distance);
  await spread('touchStart',40);
  for(const a of [43,56,70,96])await spread('touchMove',a);
  await spread('touchEnd');
  await p.waitForFunction(d=>distance<.85*d,dist);
  await tap('#archiveNow');await p.waitForFunction(()=>document.querySelector('#allEvents li'));
  assert.ok(await p.locator('#allEvents li').count()>5);await tap('#closePanel');await tap('#orbitNow');
  await tap('[data-mode=film]');await tap('[data-mode=quiet]');
  assert.equal(await year(),t);
  await tap('#caseStudy');await p.waitForFunction(()=>Number(document.querySelector('#yearNumber').textContent)>7150);
  await tap('#backLive');await p.waitForFunction(t=>document.querySelector('#yearNumber').textContent===t,t);
  await tap('#speedButton');await tap('#rates button:nth-child(6)');
  await tap('#pause');await p.waitForFunction(()=>Number(document.getElementById('yearNumber').textContent)>7800);
  await tap('#pause');await p.waitForFunction(()=>!busy);
  const t2=await year();
  await tap('#archiveNow');await p.locator('#kindFilter').selectOption('major');
  await p.waitForFunction(()=>document.querySelector('#allEvents li.death .jump'));
  await tap('#allEvents li.death .jump');await p.waitForFunction(()=>document.body.classList.contains('reviewing'));
  await tap('#backLive');assert.equal(await year(),t2);
  assert.deepEqual(errors,[]);
  console.log('Touch selection, pinch, motion, speed, camera, archive replay and live return passed.',t,t2);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
