// Functional paths on the actual offline bundle; no external service is required.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const entry=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-accelerated-2d-canvas','--disable-gpu-compositing',...(process.env.NOGL?['--disable-webgl']:[])]});
 try{
  const context=await b.newContext({offline:true,viewport:{width:1440,height:900},reducedMotion:'reduce',timezoneId:'Asia/Shanghai'});
  const p=await context.newPage(),errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,160))});
  if(!process.env.NOGL)p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,280));});
  p.setDefaultTimeout(18000);
  const paint=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ok)))));
  const shot=async id=>{await paint();if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,id+'.png')});console.log(id,await p.innerText('#yearNumber'));};
  const click=async selector=>{await p.locator(selector).click();await paint()};
  const at=async t=>assert.equal(await p.evaluate(()=>review.view.t),t);
  await p.goto(entry);await p.waitForFunction(()=>ready&&state?.t===5.2);
  await p.evaluate(()=>document.fonts.ready.then(()=>true));
  assert.match(await p.innerText('#yearNumber'),/5200/);
  assert.match(await p.innerText('#temperatureNumber'),/\d/);
  const kept=await p.evaluate(()=>structuredClone(latestCheckpoint));
  if(!process.env.NOGL){
   const samples=await p.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=240;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const scene=structuredClone(state);
    const basis={back:[0,0,1],up:[0,1,0]};
    // Hold the sun, position, spin, camera and geography fixed. Only change temperature.
    return [-125,20,475,1400,20].map(t=>{
     scene.civilization.climate.temperature=t;
     ctx.clearRect(0,0,240,240);
     bodyRenderer.render({state:scene,basis,origin:[0,0,0],distance:.32,width:240,height:240,dpr:1,
       positions:[[.4,.2,1],[1,.1,1.2],[-1,0,2],[0,0,0]],radii:[.001,.001,.001,.1],showPlanet:true,quality:'balanced',ctx,presentation:true});
     const pixels=ctx.getImageData(66,66,108,108).data;
     let red=0,blue=0,hash=0;
     for(let i=0;i<pixels.length;i+=4){
      red+=pixels[i];blue+=pixels[i+2];hash=Math.imul(hash^pixels[i]^pixels[i+1]<<8^pixels[i+2]<<16,16777619);
     }
     return {red:red/11664,blue:blue/11664,hash};
    });
   });
   console.log('Fixed view materials',samples);
   assert.deepEqual(samples[1],samples[4]);assert.equal(new Set(samples.map(x=>x.hash)).size,4);
   assert.ok(samples[0].blue>samples[2].blue&&samples[3].red>samples[2].red);
   assert.deepEqual(await p.evaluate(()=>latestCheckpoint),kept);
  }
  await click('#caseStudy');await click('#skyView');await at(7.6388);
  assert.equal(await p.locator('#sunList button:enabled').count(),3);await shot('triple');
  assert.equal(await p.getAttribute('#skyView','aria-current'),'step');
  if(!process.env.NOGL){
   const test=await p.evaluate(()=>{
    if(!terrainView||terrainFailed)return null;
    const {u,basin,target,depthBasin}=terrainView;
    const power=u.contribution.value;
    return {triangles:basin.geometry.index.count/3,reduced:depthBasin.index.count/3,depth:target.depthTexture.isDepthTexture,
      visible:u.skySun.value.every(s=>s.z>0&&s.x>0&&s.x<1&&s.y>0&&s.y<1),
      fraction:power[1]/power.reduce((a,b)=>a+b,0),warm:u.heat.value};
   });
   assert.ok(test&&test.triangles>50000&&test.reduced>0&&test.reduced<test.triangles&&test.depth&&test.visible,JSON.stringify(test));
   assert.equal((test.fraction*100).toFixed(1),'99.5');assert.equal(test.warm,1);
  }
  const scrub=async n=>{
   await p.locator('#scrub').evaluate((el,value)=>{
    el.value=value;el.dispatchEvent(new Event('input'));
   },n);
   await paint();
  };
  await click('#sequence');await scrub(580);
  assert.deepEqual(await p.evaluate(()=>[review.segment.start,review.segment.end,review.playing]),[7.558,7.7886,false]);
  assert.match(await p.innerText('#siteRecord'),/街区受损/);
  await click('#speedButton');await click('#rates button:first-child');
  assert.equal(await p.evaluate(()=>reviewSpeed(review)),5);
  if(!process.env.NOGL){
   assert.equal(await p.inputValue('#scrub'),'580');
   const progress=await p.evaluate(()=>[terrainView.u.damage.value,terrainView.plumes.visible,terrainView.town.visible,terrainView.town.geometry.hasAttribute('foundation')]);
   assert.ok(progress[0]>.5&&progress[0]<.7);
   assert.deepEqual(progress.slice(1),[true,true,true]);
   const fragments=()=>p.evaluate(()=>[terrainView.debris.count,...terrainView.debris.instanceMatrix.array.slice(0,16)]);
   const fallen=await fragments();assert.ok(fallen[0]>0);
   assert.ok(await p.evaluate(()=>!terrainView.people.visible&&!terrainView.cart.visible));
   await scrub(680);assert.ok(await p.evaluate(()=>terrainView.u.damage.value)>progress[0]);
   await scrub(580);assert.equal(await p.evaluate(()=>terrainView.u.damage.value),progress[0]);
   assert.deepEqual(await fragments(),fallen);
   const moving=await p.evaluate(()=>{
    // Exercise the reduced-cost moving pass and the full detail pause.
    const r=terrainView,scale=r.resolution;
    r.resolution=.75;review.playing=true;
    try{
     paintLand(ctx,review.view,w,h,siteLatitude,stationAz,stationTilt,stationZoom,siteLongitude,true);
     const size=r.preview?.width;
     return [size===r.host.canvas.width,r.renderer.getRenderTarget()===null,!terrainFailed];
    }finally{r.resolution=scale;review.playing=false;canvasDirty=true;}
   });
   assert.deepEqual(moving,[true,true,true]);await paint();
   assert.ok(await p.evaluate(()=>terrainView.preview.width<terrainView.host.canvas.width));
  }
  await scrub(1000);await at(7.7886);
  await click('#skyView');assert.equal(await p.evaluate(()=>!!review.segment),false);
  await click('#reviewScience');assert.match(await p.innerText('#researchDetails'),/12.8/);
  await click('#peakLight');await at(7.626);
  await click('#peakTemp');await at(7.6388);await shot('peaks');
  await click('#caseChart');await click('#oldTown');await at(7.7886);
  assert.match(await p.innerText('#siteRecord'),/遗迹/);await shot('ruin');
  await click('#newTown');await at(9.6518);await shot('rebuilt');
  assert.equal(await p.locator('#destination option').count(),3);
  assert.match(await p.innerText('#siteRecord'),/桥城/);
  assert.equal(await p.locator('#aerial').isVisible(),!process.env.NOGL);
  if(!process.env.NOGL){
   await click('#aerial');
   assert.equal(await p.getAttribute('#aerial','aria-pressed'),'true');
   assert.deepEqual(await p.evaluate(()=>[stationAerial,terrainView.u.overhead.value]),[2,1]);
   const eye=()=>p.evaluate(()=>terrainView.u.eye.value.toArray());
   const from=await eye();
   await p.mouse.move(640,360);await p.mouse.down();await p.mouse.move(780,415);await p.mouse.up();await paint();
   assert.notDeepEqual(await eye(),from);
   await shot('bridgeAbove');
  }
  assert.equal(await p.innerText('#sequence'),'重建过程');
  await click('#sequence');await scrub(0);await at(9.6518);
  assert.ok(!await p.isVisible('#street'));
  assert.match(await p.innerText('#siteRecord'),/奠基施工/);
  await scrub(325);assert.match(await p.innerText('#siteRecord'),/架设桥面/);
  assert.match(await p.innerText('#reviewText'),/有效建设/);
  if(!process.env.NOGL){
   assert.deepEqual(await p.evaluate(()=>[stationAerial,terrainView.town.geometry.hasAttribute('assembly'),terrainView.fleet.visible]),[2,true,false]);
   const progress=await p.evaluate(()=>terrainView.u.work.value);
   assert.ok(progress>47&&progress<49);
   await scrub(522);assert.ok(await p.evaluate(()=>terrainView.fleet.visible));
   const matrix=()=>p.evaluate(()=>Array.from(terrainView.fleet.instanceMatrix.array));
   const placement=await matrix();
   await scrub(655);assert.notDeepEqual(await matrix(),placement);
   await scrub(522);assert.deepEqual(await matrix(),placement);
   await scrub(325);assert.equal(await p.evaluate(()=>terrainView.u.work.value),progress);
  }
  await scrub(1000);await at(9.8);await shot('completedBridge');
  assert.match(await p.innerText('#siteRecord'),/聚落在运转/);
  if(!process.env.NOGL)assert.deepEqual(await p.evaluate(()=>[terrainView.town.geometry.hasAttribute('assembly'),terrainView.fleet.visible]),[false,true]);
  await click('#sequence');
  await p.selectOption('#destination','city1');assert.match(await p.innerText('#siteRecord'),/遗迹/);
  assert.match(await p.innerText('#siteRecord'),/环城/);
  assert.equal(await p.evaluate(()=>stationAerial),0);
  await click('#backLive');await click('#archiveNow');await click('#playWinter');
  let sameCity;
  for(const [id,time,phase] of [['dormant',4.6132,'休眠守望'],['awaken',32.3846,'地表建设'],['sleepAgain',32.8972,'休眠守望']]){
   await click('#'+id);await at(time);assert.match(await p.innerText('#reviewText'),new RegExp(phase));
   assert.equal(await p.evaluate(()=>review.view.civilization.number),1);
   assert.match(await p.innerText('#siteRecord'),/穹顶城/);
   assert.equal(await p.evaluate(()=>settlementLight(review.view.civilization)>0),id==='awaken');await shot(id);
   if(!process.env.NOGL){
    const site=await p.evaluate(()=>[terrainFailed,terrainView.town.geometry.uuid,terrainView.u.lit.value>0]);
    assert.equal(await p.evaluate(()=>terrainView.fleet.visible),id==='awaken');
    sameCity??=site[1];assert.deepEqual(site,[false,sameCity,id==='awaken']);
   }
  }
  await click('#dormant');await click('#sequence');await scrub(500);
  assert.match(await p.innerText('#siteRecord'),/防护闸闭合/);
  if(!process.env.NOGL){
   const train=()=>p.evaluate(()=>terrainView.service.position.x);
   const offset=await train();
   await scrub(575);assert.notEqual(await train(),offset);
   await scrub(500);assert.equal(await train(),offset);
   assert.ok(await p.evaluate(()=>terrainView.service.visible&&terrainView.u.shutters.value>.4&&terrainView.u.shutters.value<.7));
  }
  await scrub(1000);
  if(!process.env.NOGL)assert.ok(await p.evaluate(()=>!terrainView.service.visible&&!terrainView.plumes.visible));
  await click('#sequence');assert.equal(await p.evaluate(()=>!!review.segment),false);
  await p.evaluate(()=>jumpReview(winterFrames.reduce((a,b)=>a.temperature<b.temperature?a:b).t));await shot('cold');
  await click('#backLive');assert.deepEqual(await p.evaluate(()=>latestCheckpoint),kept);
  await click('#landNow');
  if(!process.env.NOGL){
   // Enter directly from the panorama and leave the current world paused.
   await click('#street');await shot('concourse');
   const walking=()=>p.evaluate(()=>[stationVisit,walkDistance,stationAerial,stationAz,stationTilt,stationZoom]);
   assert.equal(await p.evaluate(()=>stationVisit),'street');
   assert.equal(await p.inputValue('#destination'),'city1');
   assert.ok(await p.evaluate(()=>terrainView.people.visible&&terrainView.cart.visible));
   const eye=()=>p.evaluate(()=>terrainView.u.eye.value.toArray());
   const plaza=await eye();
   const slide=async n=>{await p.locator('#walkDistance').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'));},n);await paint();};
   await slide(18);assert.notDeepEqual(await eye(),plaza);
   await slide(0);assert.deepEqual(await eye(),plaza);
   await slide(5);const held=await walking();
   await click('#openSurvey');await click('#backLive');assert.deepEqual(await walking(),held);
   await click('#fly');const bearing=await p.evaluate(()=>stationAz);
   await p.waitForFunction(n=>Math.abs(stationAz-n)>.002,bearing);
   await click('#fly');assert.equal(await p.evaluate(()=>stationVisit),'hover');
   const locked=await walking();await paint();assert.deepEqual(await walking(),locked);
   await click('#panorama');assert.equal(await p.evaluate(()=>stationVisit),'');
   assert.deepEqual(await p.evaluate(()=>latestCheckpoint),kept);
  }else{
   assert.ok(!await p.isVisible('#street')&&!await p.isVisible('#fly'));
  }
  await p.selectOption('#destination','city1');
  if(!process.env.NOGL)await click('#aerial');
  for(const site of ['1','2','3']){
   await p.selectOption('#regionSite',site);await paint();
   assert.equal(await p.inputValue('#destination'),'city1');
   if(!process.env.NOGL){
    assert.equal(await p.evaluate(()=>terrainView.u.terrain.value),+site);
    assert.deepEqual(await p.evaluate(()=>[stationAerial,terrainView.u.overhead.value]),[1,1]);
    if(site==='1')assert.ok(await p.evaluate(()=>terrainView.u.reflection.value?.isRenderTargetTexture));
   }
  }
  const location=()=>p.evaluate(()=>[station,stationAerial,stationAz,stationTilt,stationZoom,siteLatitude,siteLongitude,paused]);
  const initialSite=await location();
  await click('#openSurvey');await at(.22);
  assert.equal(await p.locator('#surveySteps button').count(),9);
  assert.equal(await p.isVisible('#chapters'),false);
  const stop=async n=>{await click('#surveySteps button:nth-child('+n+')');assert.equal(await p.getAttribute('#surveySteps button:nth-child('+n+')','aria-current'),'step');};
  const topic=async index=>{await p.selectOption('#surveyList',{index});await paint();};
  await click('#surveyNext');await at(1.95);await click('#surveyPrev');await at(.22);
  await stop(9);await at(38.45);assert.equal(await p.innerText('#surveyName'),'远望时代');
  await shot('lateSurvey');await scrub(0);await at(.22);
  await click('#speedButton');await click('#rates button:first-child');
  assert.equal(await p.evaluate(()=>reviewSpeed(review)),5);
  await topic(1);await stop(3);await at(7.35);await shot('baySurvey');
  if(!process.env.NOGL)assert.ok(await p.evaluate(()=>terrainView.u.weather.value.z>.87));
  await stop(5);await at(7.48);
  if(!process.env.NOGL)assert.equal(await p.evaluate(()=>terrainView.u.weather.value.w),1);
  await topic(2);await stop(4);await at(27.4);
  if(!process.env.NOGL){
   await click('#street');assert.ok(await p.evaluate(()=>!terrainView.people.visible&&!terrainView.cart.visible));
   await stop(6);assert.ok(await p.evaluate(()=>terrainView.people.visible&&terrainView.cart.visible));
   const crew=()=>p.evaluate(()=>[...terrainView.people.instanceMatrix.array,terrainView.cart.position.x,terrainView.cart.position.z]);
   const positions=await crew();await stop(1);assert.notDeepEqual(await crew(),positions);
   await stop(6);assert.deepEqual(await crew(),positions);await stop(4);
  }
  if(!process.env.NOGL)assert.equal(await p.evaluate(()=>terrainView.u.weather.value.y),1);
  await topic(3);await stop(8);await at(9.64);
  assert.match(await p.innerText('#siteRecord'),/1851/);
  if(!process.env.NOGL)assert.equal(await p.evaluate(()=>terrainView.u.deposits.value[0].z),1);
  await stop(4);await at(7.6388);
  if(!process.env.NOGL)assert.deepEqual(await p.evaluate(()=>[terrainView.u.deposits.value[0].z,terrainView.u.scorch.value]),[0,1]);
  await topic(4);await stop(4);await at(7.48);
  if(!process.env.NOGL)assert.equal(await p.evaluate(()=>terrainView.u.glacier.value),0);
  await click('#backLive');assert.deepEqual(await location(),initialSite);
  assert.deepEqual(await p.evaluate(()=>latestCheckpoint),kept);
  await click('#archiveNow');await click('#playCase');await click('#skyView');
  assert.equal(await p.inputValue('#regionSite'),'0');
  assert.equal(await p.evaluate(()=>stationAerial),0);
  await click('#backLive');assert.equal(await p.inputValue('#regionSite'),'3');
  if(!process.env.NOGL){
   assert.deepEqual(await p.evaluate(()=>[stationAerial,terrainView.u.overhead.value]),[1,1]);
   await click('#aerial');assert.equal(await p.evaluate(()=>stationAerial),0);
  }
  assert.equal(await p.inputValue('#destination'),'city1');
  assert.deepEqual(await p.evaluate(()=>latestCheckpoint),kept);
  await p.selectOption('#regionSite','0');await click('#orbitNow');
  await click('[data-mode=science]');await click('#caseChart');await at(7.6388);
  await shot('peakOrbit');await click('#peakLight');await at(7.626);
  await click('#backLive');await click('[data-mode=quiet]');
  await click('[data-mode=twins]');await p.waitForFunction(()=>dual.nodes.every(n=>n.data?.t>=.12));
  await click('#dualLogs');await p.waitForFunction(()=>dual.nodes.every(n=>!n.busy));
  assert.equal(await p.evaluate(()=>dual.nodes[0].data.t===dual.nodes[1].data.t),true);
  assert.ok(await p.locator('#pair article:first-child ol li').count()>=2);
  await shot('timelinePair');await click('#quitCompare');assert.deepEqual(await p.evaluate(()=>latestCheckpoint),kept);
  for(const [width,height] of [[390,844],[360,640],[844,390]]){
   await p.setViewportSize({width,height});
   if(width>height){await click('#archiveNow');await click('#playCase');}else await click('#caseStudy');
   await click('#skyView');await shot('triple'+width);
   if(!process.env.NOGL){
    const blocked=await p.evaluate(()=>{
     const sun=terrainView.u.skySun.value[1],x=sun.x*innerWidth,y=(1-sun.y)*innerHeight,r=sun.z*innerHeight;
     const controls=document.querySelectorAll('#stationView button,#stationView select');
     return [...controls].filter(el=>{
      const b=el.getBoundingClientRect();
      return Math.hypot(Math.max(0,b.left-x,x-b.right),Math.max(0,b.top-y,y-b.bottom))<r;
     }).map(el=>el.textContent);
    });
    assert.deepEqual(blocked,[],'Giant sun overlaps a control at '+width);
   }
   if(width<height){await click('#orbitNow');await shot('orbit'+width);}
   await click('#newTown');
   if(!process.env.NOGL){
    await click('#aerial');
    if(width===360){await p.setViewportSize({width:320,height:568});await paint();}
    const fits=await p.evaluate(()=>{
     const u=terrainView.u,card=document.getElementById('review').getBoundingClientRect();
     const focus=u.aperture.value*innerHeight;
     // The front bank extends about 0.39 focal lengths below the target.
     const y=innerHeight*(1-u.lens.value.w)+focus*.39;
     const x=innerWidth*u.principalX.value+focus*.45;
     return stationAerial===2&&u.overhead.value===1&&(y<card.top||x<card.left);
    });
    assert.ok(fits,'Bridge overlaps the review at '+p.viewportSize().width);
    if(width===360)await p.setViewportSize({width,height});
   }
   await click('#backLive');await click('#archiveNow');
   if(width===360){
    await click('#playSurvey');await click('#surveyNext');await at(1.95);
    await stop(9);await shot('lateSurvey360');
    assert.ok(await p.evaluate(()=>document.querySelector('#review').getBoundingClientRect().bottom<document.querySelector('#scrub').getBoundingClientRect().top));
    await click('#backLive');await click('#archiveNow');
   }
   await p.waitForFunction(()=>document.querySelector('#allEvents li'));
   const dimensions=await p.evaluate(()=>[...document.querySelectorAll('#panel,.panel-content,#allEvents li span')].map(el=>[el.scrollWidth,el.clientWidth]));
   assert.ok(dimensions.every(([sw,cw])=>!cw||sw<=cw+2),JSON.stringify(dimensions));
   await click('#closePanel');
  }
  await p.setViewportSize({width:1200,height:800});
  await p.emulateMedia({reducedMotion:'no-preference'});await p.reload();
  await p.waitForFunction(()=>ready&&state?.t>5.22);
  await click('#pause');await p.waitForFunction(()=>!busy);
  await click('[data-mode=film]');await click('#caseStudy');
  for(const [time,expect] of [[7.32,'planet'],[7.53,'1'],[7.65,'land'],[7.81,'land'],[9.68,'land']]){
    await p.evaluate(t=>{review.rate=5;seekReview(t);},time);
    await p.waitForFunction(id=>(station?'land':cameraMode)===id,expect);
  }
  await p.mouse.move(590,380);await p.mouse.down();await p.mouse.move(640,400);await p.mouse.up();
  await p.waitForFunction(()=>!document.getElementById('resumeFilm').hidden);
  await click('#resumeFilm');await click('#backLive');await click('[data-mode=quiet]');
  await p.evaluate(()=>{document.getElementById('autoSlow').checked=true;worker.postMessage({type:'advance',steps:3000,watch:true});busy=true;});
  await p.waitForFunction(()=>!busy);await p.evaluate(()=>{worker.postMessage({type:'advance',steps:3000,watch:true});busy=true;});
  await p.waitForFunction(()=>!busy);
  assert.ok(await p.evaluate(()=>!review&&!dual&&state.t>=6));
  await p.evaluate(()=>{busy=true;worker.postMessage({type:'advance',steps:3000,watch:true});});await p.waitForFunction(()=>!busy);
  await p.evaluate(()=>{busy=true;worker.postMessage({type:'advance',steps:3000,watch:true});});await p.waitForFunction(()=>!busy);
  assert.equal(await p.evaluate(()=>effectiveSpeed()),15);
  await p.evaluate(()=>{document.getElementById('autoSlow').click();});
  assert.equal(await p.evaluate(()=>effectiveSpeed()===speed),true);
  await click('#unread');await p.waitForFunction(()=>document.querySelector('#highlights li'));
  console.log('Unread',await p.innerText('#digest'));
  await click('#closePanel');await click('#archiveNow');await paint();assert.equal(await p.locator('#catchUp').isVisible(),false);
  await click('#closePanel');
  assert.deepEqual(errors,[]);
  console.log('Observation controls, cinematic camera, timeline, parallel views and reading position passed.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
