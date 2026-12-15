// Run with Playwright installed. Test the built single-file release, with network disabled.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const release=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:[...(process.env.NOGL?['--disable-webgl']:[]),'--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-accelerated-2d-canvas','--disable-gpu-compositing']});
 try{
 const context=await browser.newContext({timezoneId:'Asia/Shanghai',offline:true,viewport:{width:1440,height:900},reducedMotion:'reduce',acceptDownloads:true});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>{console.error('pageerror',e);errors.push(e.message)});
 page.on('console',m=>{if(['error','warning'].includes(m.type())){console.log(m.text().slice(0,1500));if(m.type()==='error'&&!(process.env.NOGL&&m.text().includes('WebGL')))errors.push(m.text())}});
 page.setDefaultTimeout(30000);
 const shot=async name=>{if(process.env.SHOTS){await page.screenshot({path:path.join(process.env.SHOTS,name+'.png')});}console.log('view',name,await page.locator('#yearNumber').textContent())};
 const frame=async()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok())))));
 const click=async s=>{await page.locator(s).click();await frame()};
 await page.goto(release);
 try{await page.waitForFunction(()=>document.querySelector('#yearNumber').textContent!=='0.0')}catch(e){console.log((await page.locator('body').innerText()).slice(0,500));throw e;}
 await frame();await shot('overview');
 const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('observatory.auto.v1')));
 await click('#speedButton');await click('#rates button:nth-child(3)');
 assert.match(await page.innerText('#speedText'),/50 年/);
 await click('#hide');await page.keyboard.press('Escape');await frame();
 assert.equal(await page.locator('#hud').isVisible(),true);

 console.log('Renderer',await page.locator('#performanceInfo').textContent());
 assert.equal(await page.locator('#yearNumber').textContent(),'5200.0');
 assert.doesNotMatch(await page.locator('#recentEvents').innerText(),/9,65/);
 await click('#followNow');await shot('planet');
 await click('[data-body="1"]');await shot('star');
 await click('#orbitNow');await click('#caseStudy');await shot('review');
 await click('#reviewDetails');
 async function scrub(value){
  await page.locator('#scrub').evaluate((el,p)=>{el.value=p;el.dispatchEvent(new Event('input',{bubbles:true}));},value);
  await frame();
 }
 await scrub(785);await shot('hot');
 await scrub(793);
 assert.match(await page.locator('#reviewText').textContent(),/地表仍/);
 assert.match(await page.locator('#analysisText').textContent(),/269.6/);
 await scrub(980);console.log('Rebuild',await page.locator('#civilizationStatus').innerText());
 assert.match(await page.locator('#reasonNow').textContent(),/23.2/);
 await click('#backLive');assert.equal(await page.locator('#yearNumber').textContent(),'5200.0');
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('observatory.auto.v1')).checkpoint),before.checkpoint);
 await click('#landNow');await shot('ground');await click('#orbitNow');
 await click('[data-mode="science"]');await shot('chart');await click('#openArchive');await shot('archives');
 await page.locator('#kindFilter').selectOption('major');assert.ok(await page.locator('#allEvents li').count());
 await click('#allEvents .jump >> nth=0');await click('#backLive');
 await click('[data-mode="twins"]');await page.waitForFunction(()=>document.querySelector('#deltaInfo').textContent.includes('AU'));await shot('twins');
 await page.locator('#delta').selectOption('same');
 await page.waitForFunction(()=>document.querySelector('#deltaInfo').textContent.includes('0.000e+0'));await click('#quitCompare');
 await click('[data-mode="quiet"]');await click('#settings');await shot('settings');await click('[data-pane="world"]');
 // The preview is a dry run of generation. No initialized world is replaced.
 const liveId=await page.evaluate(()=>worldId);
 const map=()=>page.evaluate(()=>document.getElementById('seedSky').toDataURL());
 const initial=await map();
 await page.fill('#worldSeed','8');await frame();
 assert.match(await page.innerText('#seedDescription'),/穹顶城/);
 assert.notEqual(await map(),initial);await shot('seed-preview');
 await page.fill('#worldSeed','4294967296');assert.ok(await page.isDisabled('#applySeed'));
 await page.fill('#worldSeed','4294967295');assert.ok(await page.isEnabled('#applySeed'));
 await click('#drawSeed');assert.match(await page.inputValue('#worldSeed'),/^\d+$/);
 await page.fill('#worldSeed','2');assert.equal(await map(),initial);
 assert.equal(await page.evaluate(()=>worldId),liveId);
 assert.deepEqual(await page.evaluate(()=>latestCheckpoint),before.checkpoint);
 const download=page.waitForEvent('download');await click('#export');const saved=JSON.parse(fs.readFileSync(await (await download).path(),'utf8'));
 assert.equal(saved.checkpoint.physics.t,5.2);assert.equal(saved.checkpoint.civilization.number,1);
 assert.equal(saved.chronicle.length,11);assert.deepEqual(saved.checkpoint,before.checkpoint);
 await click('#saveWorld');await click('#closePanel');
 if(await page.locator('#notice').isVisible())await click('#notice');
 await page.setViewportSize({width:390,height:844});await frame();await shot('mobile');
 const lens=await page.locator('.lens').boundingBox(),pa=await page.locator('#pause').boundingBox();
 assert.ok(lens.y>=pa.y+pa.height-1,'touch controls must not overlap');
 await page.setViewportSize({width:360,height:640});await frame();await shot('compact');
 await page.setViewportSize({width:390,height:844});
 await click('#followNow');await shot('mobilePlanet');await click('#caseStudy');await shot('mobileReview');await click('#backLive');
 await click('#orbitNow');await page.setViewportSize({width:844,height:390});await frame();await shot('narrow');
 await page.setViewportSize({width:1440,height:900});await click('#settings');await click('[data-pane="world"]');
 await page.locator('#fileInput').setInputFiles({name:'world.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(saved))});
 await page.waitForFunction(()=>document.getElementById('notice').textContent.includes('恢复'));
 assert.equal(await page.innerText('#yearNumber'),'5200.0');
 await click('#closePanel');await click('#pause');await page.waitForFunction(()=>Number(document.getElementById('yearNumber').textContent)>5210);
 await click('#pause');await frame();await shot('advanced');
 await click('#settings');await click('[data-pane="world"]');await click('#loadWorld');
 await page.waitForFunction(()=>document.getElementById('yearNumber').textContent==='5200.0');
 await click('#closePanel');await page.reload();
 await page.waitForFunction(()=>document.getElementById('yearNumber').textContent==='5200.0');
 if(process.env.LEGACY){
  await page.locator('#fileInput').setInputFiles(process.env.LEGACY);
  await page.waitForFunction(()=>document.querySelector('#yearNumber').textContent==='9600.0');
  assert.match(await page.innerText('#reasonNow'),/23.2/);
  await shot('old-save');
  await click('#pause');await page.waitForFunction(()=>Number(document.getElementById('yearNumber').textContent)>9653);await click('#pause');
  assert.match(await page.innerText('#civIdentity'),/第 2 号文明/);
  console.log('Legacy import and rebuild verified.');
 }
 await click('#settings');await click('[data-pane="world"]');
 await page.fill('#worldSeed','8');await click('#applySeed');
 await page.waitForFunction(()=>!loading&&scene.seed===8&&state.t===0);
 assert.equal(await page.evaluate(()=>scene.familyName),await page.innerText('#seedFamily'));
 const start=await page.evaluate(()=>structuredClone(latestCheckpoint));
 const world8=await page.evaluate(()=>worldId);
 await click('#replayWorld');await page.waitForFunction(id=>!loading&&worldId!==id,world8);
 assert.deepEqual(await page.evaluate(()=>latestCheckpoint),start);
 assert.deepEqual(errors,[]);console.log('offline smoke tests passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
