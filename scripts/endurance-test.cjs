// Stress a bounded history on the local page. These measurements describe a browser
// process, not the performance of the phone corresponding to the smaller viewport.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const entry=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox','--disable-webgl','--enable-precise-memory-info','--disable-dev-shm-usage']});
 let reference;
 try{
  for(const [width,height,level] of [[1280,800,'balanced'],[390,844,'eco']]){
   const p=await b.newPage({offline:true,viewport:{width,height},reducedMotion:'reduce',hasTouch:width<500});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(entry);await p.waitForFunction(()=>ready&&state.t===5.2&&paused);
   await p.evaluate(level=>{
    for(const [id,value] of [['quality',level],['bufferLimit','900']]){
      const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('change'));
    }
   },level);
   const advance=()=>p.evaluate(()=>new Promise((resolve,reject)=>{
     worker.addEventListener('message',({data})=>data.type==='state'?resolve():reject(new Error(data.message)),{once:true});
     busy=true;worker.postMessage({type:'advance',steps:3000});
   }));
   const stats=()=>p.evaluate(()=>({year:state.t*1000,samples:liveFrames.length,quality,
      heapMiB:Math.round(performance.memory.usedJSHeapSize/1048576),
      frameBytes:new Blob([JSON.stringify(liveFrames)]).size,saveBytes:new Blob([JSON.stringify(saveEnvelope())]).size}));
   for(let step=0;step<75;step++){
    await advance();
    if(step%25===24){
     const m=await stats();
     console.log(width,m);
     assert.equal(m.samples,900);assert.equal(m.quality,level);
     assert.ok(Math.abs(m.year-(5200+600*(step+1)))<1e-5);
    }
   }
   await p.evaluate(()=>document.getElementById('saveWorld').click());
   const saved=await p.evaluate(()=>storageRead(storageKeys.manual).checkpoint);
   if(reference)assert.deepEqual(saved,reference);else reference=saved;
   await advance();
   const expected=await p.evaluate(()=>structuredClone(latestCheckpoint));
   await p.evaluate(()=>document.getElementById('loadWorld').click());
   await p.waitForFunction(()=>!loading&&!busy&&Math.abs(state.t-50.2)<1e-8);
   await advance();
   assert.deepEqual(await p.evaluate(()=>latestCheckpoint),expected);
   await p.evaluate(()=>{window.wallpaperPropertyListener.setPaused(true);paused=false;});
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
   assert.deepEqual(await p.evaluate(()=>latestCheckpoint),expected);
   await p.evaluate(()=>{paused=true;window.wallpaperPropertyListener.setPaused(false);});
   await p.locator('#landNow').click();
   assert.equal(await p.locator('#stationView').isVisible(),true);
   assert.deepEqual(errors,[]);await p.close();
  }
  console.log('Bounded history, quality invariance, pause and save/restore passed.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
