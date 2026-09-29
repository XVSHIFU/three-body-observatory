// Full chronicle lives outside frequent physics checkpoints. Writes are queued.
class ChronicleStore{
 constructor(onWarning=()=>{}){this.onWarning=onWarning;this.warned=false;this.pending=new Map();this.queue=Promise.resolve();this.db=new Promise(resolve=>{try{const req=indexedDB.open('observatory.chronicles.v1',1);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('events')){const s=db.createObjectStore('events',{keyPath:'key'});s.createIndex('world','world');}};req.onsuccess=()=>resolve(req.result);req.onerror=()=>{this.warn();resolve(null);};req.onblocked=()=>{this.warn();resolve(null);};}catch{this.warn();resolve(null);}});}
 warn(){if(!this.warned){this.warned=true;this.onWarning('完整档案暂时只能保留在本次会话中，请及时导出文明日志。');}}
 key(world,e){return world+'|'+(Number.isSafeInteger(e.id)?'id:'+e.id:'legacy:'+e.t+'|'+e.kind+'|'+e.text);}
 append(world,events){
  for(const event of events){if(!event||!Number.isFinite(event.t)||!Number.isFinite(event.year)||typeof event.text!=='string'||event.text.length>500)continue;const key=this.key(world,event);this.pending.set(key,{key,world,event:structuredClone(event)});}
  this.queue=this.queue.then(async()=>{const db=await this.db;if(!db)return;const batch=[...this.pending.values()];if(!batch.length)return;try{await new Promise((resolve,reject)=>{const tx=db.transaction('events','readwrite');for(const record of batch)tx.objectStore('events').put(record);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});for(const record of batch)if(this.pending.get(record.key)===record)this.pending.delete(record.key);}catch{this.warn();}});
  return this.queue;
 }
 async all(world){await this.queue;const db=await this.db;let rows=[];if(db)try{rows=await new Promise((resolve,reject)=>{const req=db.transaction('events').objectStore('events').index('world').getAll(world);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}catch{this.warn();}
  const merged=new Map(rows.map(r=>[r.key,r]));for(const r of this.pending.values())if(r.world===world)merged.set(r.key,r);
  return [...merged.values()].map(r=>r.event).sort((a,b)=>b.t-a.t||(b.id||0)-(a.id||0));
 }
 async worlds(){await this.queue;const summaries=new Map(),seen=new Set();const add=r=>{if(seen.has(r.key))return;seen.add(r.key);const s=summaries.get(r.world)||{id:r.world,year:0,eventCount:0};s.year=Math.max(s.year,r.event.year);s.eventCount++;summaries.set(r.world,s);};const db=await this.db;if(db)try{await new Promise((resolve,reject)=>{const req=db.transaction('events').objectStore('events').openCursor();req.onsuccess=()=>{const cursor=req.result;if(!cursor){resolve();return;}add(cursor.value);cursor.continue();};req.onerror=()=>reject(req.error);});}catch{this.warn();}for(const r of this.pending.values())add(r);return [...summaries.values()];}
}
if(typeof module!=='undefined')module.exports={ChronicleStore};
