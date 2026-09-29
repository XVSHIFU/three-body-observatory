const assert=require('node:assert/strict');
const {WorldLibrary}=require('./world-library');
const {ChronicleStore}=require('./chronicle-store');
(async()=>{
 // Explicitly unavailable storage: history must still work, warning once.
 let warnings=0;const lib=new WorldLibrary(()=>warnings++),logs=new ChronicleStore();
 const envelope=(id,seed,t)=>({worldId:id,initial:{seed,model:'science-fiction/v3',name:'测试世界'},savedAt:'2026-09-28T00:00:00Z',checkpoint:{physics:{t},civilization:{status:'地表建设'}}});
 await lib.save(envelope('a',42,10));await lib.save(envelope('b',42,0));assert.equal((await lib.list()).length,2,'same seed can have multiple runs');
 await lib.save(envelope('a',42,11));assert.equal((await lib.get('a')).year,11000);
 await lib.put({id:'a',seed:42,year:12000,logsOnly:true,version:'日志版本',status:'仅日志',archive:{format:'civilization-archive/v2'}});
 const merged=await lib.get('a');assert(merged.envelope);assert.equal(merged.year,11000);assert.equal(merged.status,'地表建设');assert.equal(merged.logsOnly,false);
 await logs.append('unknown',[{id:1,t:3,year:3000,kind:'era',text:'旧历史'}]);await logs.append('unknown',[{id:1,t:3,year:3000,kind:'era',text:'旧历史'}]);
 await lib.recoverLogs(await logs.worlds());const orphan=await lib.get('unknown');assert.equal(orphan.seed,null);assert.equal(orphan.eventCount,1);assert(!orphan.envelope);assert.equal(warnings,1);
 console.log('PASS: same-seed independent runs, latest checkpoint, log imports preserve resumable metadata, orphan recovery, in-memory fallback.');
})();
