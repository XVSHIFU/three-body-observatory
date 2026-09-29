const assert=require('node:assert/strict');
const {Simulation,PRESETS}=require('./physics.js');
const {Civilization}=require('./civilization.js');
const {NarrativeEngine}=require('./narrative-engine.js');
const {NARRATIVE_EVENTS:cards}=require('./narrative-events.js');
const good={temperature:10,era:'恒纪元',bodyState:'浸泡',cause:'',terminal:false};
assert.equal(cards.length,new Set(cards.map(e=>e.id)).size);
for(const card of cards){if(card.follow)assert(cards.some(e=>e.id===card.follow&&e.followOnly&&e.group===card.group));for(const result of card.outcomes||[card]){assert(result.texts.length);for(const key of Object.keys(result.effects))assert(['knowledge','resources','cohesion','shelter'].includes(key));}}
function history(seed){const c=new Civilization(new Simulation(PRESETS.spatial),{...PRESETS.spatial,seed});c.updateLife(good,.05,.05);return c;}
function advance(c,start,end,climate=good){for(let i=start;i<=end;i++)c.updateLife(climate,i*.05,.05);}
const a=history(42),b=history(42);advance(a,2,8000);advance(b,2,8000);
assert.deepEqual(a.snapshot(),b.snapshot(),'same seed and observations reproduce the same history');
const all=a.drainEvents();assert(all.length>120);assert.equal(a.logs.length,120);assert(all.some(e=>e.year>300000&&e.kind==='civilization'),'mature civilizations continue writing');
const variants=[];const outcomes=new Set();
for(let seed=1;seed<=32;seed++){const c=history(seed);advance(c,2,4000);const events=c.drainEvents();variants.push(JSON.stringify(events.map(e=>[e.year,e.eventId,e.outcome])));events.filter(e=>e.eventId?.endsWith('_result')).forEach(e=>outcomes.add(e.outcome));}
assert.equal(new Set(variants).size,32);assert(outcomes.has(0)&&outcomes.has(1)&&outcomes.has(2));
const c=history(12);c.narrative.execute(cards.find(e=>e.id==='reservoir_plan'),c,.05);
const save=JSON.parse(JSON.stringify(c.narrative.snapshot()));const twin=history(12);twin.narrative=NarrativeEngine.restore(save,.05);twin.logs=structuredClone(c.logs);twin.outbox=structuredClone(c.outbox);twin.eventSerial=c.eventSerial;
const cold={...good,temperature:-80,era:'乱纪元',bodyState:'脱水'};
advance(c,2,100,cold);advance(twin,2,100,cold);assert(c.narrative.jobs.length);assert.equal(c.story.growth,0);
assert(c.drainEvents().filter(e=>e.kind==='civilization'&&e.t>.05).every(e=>cards.find(card=>card.id===e.eventId)?.sleepOnly));twin.drainEvents();
advance(c,101,2000);advance(twin,101,2000);assert.deepEqual(c.snapshot(),twin.snapshot());assert(c.logs.some(e=>e.kind==='civilization'));
const before=c.number;c.updateLife({...good,temperature:250,cause:'高温'},100.05,.05);assert.equal(c.narrative.jobs.length,0);assert.equal(c.alive,false);c.updateLife(good,100.1,.05);assert.equal(c.number,before+1);assert.equal(c.story.stage,0);
const sim=new Simulation(PRESETS.spatial),original=new Civilization(sim,PRESETS.spatial),legacy=structuredClone(original.snapshot());
for(const k of ['story','stageName','narrative','narrativeSeed','eventSerial','observationVersion'])delete legacy[k];
const restored=Civilization.restore(legacy,sim);assert.deepEqual(restored.logs.slice(1),legacy.logs);assert.equal(restored.logs[0].eventId,'narrative_upgrade');
for(const corrupt of [{...save,rng:-1},{...save,stats:{...save.stats,knowledge:101}},{...save,jobs:[{id:'fake',group:'water',due:5}]},{...save,projects:['fake']}])assert.throws(()=>NarrativeEngine.restore(corrupt,.05));
console.log(`PASS: ${cards.length} event types; 32 distinct histories; all project outcome classes; late-life events; exact mid-project resume; dormant gating; catastrophe cleanup; migration and validation.`);
