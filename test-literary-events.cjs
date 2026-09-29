const assert=require('node:assert/strict');
const {NarrativeEngine}=require('./narrative-engine.js');
const {NARRATIVE_EVENTS:cards}=require('./narrative-events.js');
const {LateEngineering}=require('./late-engineering.js');
const card=id=>cards.find(e=>e.id===id);
function world(seed=19){
 const c={number:2,alive:true,terminal:false,story:{stage:3,growth:0},climate:{era:'恒纪元',sky:'',temperature:15,bodyState:'浸泡'},logs:[],engineering:new LateEngineering(seed,0),emit(t,text,kind,meta){this.logs.push({t,text,kind,...meta});}};
 c.narrative=new NarrativeEngine(seed,c.number,0,3);c.narrative.stats={knowledge:90,resources:70,cohesion:70,shelter:60};c.narrative.projects=['observatory'];return c;
}
function eligible(c,id){return c.narrative.eligible(card(id),c,100000);}
const c=world();
assert(eligible(c,'great_pendulum_plan'));c.story.stage=7;assert(!eligible(c,'great_pendulum_plan'));assert(!eligible(c,'human_computer_plan'));
assert(!eligible(c,'chaotic_rollcall'));c.climate.era='乱纪元';assert(eligible(c,'chaotic_rollcall'));
assert(!eligible(c,'three_flying_watch'));c.climate.sky='三飞星';assert(eligible(c,'three_flying_watch'));assert(!eligible(c,'triple_sun_shade'));
c.climate.sky='三日凌空';assert(!eligible(c,'triple_sun_shade'),'three visible suns alone do not imply heat');c.climate.temperature=45;assert(eligible(c,'triple_sun_shade'));assert(!eligible(c,'three_flying_watch'));
c.climate.bodyState='脱水';assert(!eligible(c,'triple_sun_shade'));assert(eligible(c,'sealed_names'));
c.climate.bodyState='浸泡';assert(!eligible(c,'sealed_names'));
// Old climate snapshots stored sky names in era; no inferred celestial events.
delete c.climate.sky;c.climate.era='三飞星';assert(eligible(c,'three_flying_watch'));c.climate.era='恒纪元';assert(!eligible(c,'three_flying_watch'));
c.story.stage=8;
for(const [id,facility] of [['deep_space_listener','watch'],['voyage_manifest','voyage'],['sophon_conjecture','orbit']]){
 assert(!eligible(c,id));c.engineering.facilities[facility]={condition:34};assert(!eligible(c,id));c.engineering.facilities[facility].condition=35;assert(eligible(c,id));
}
c.narrative.stats.resources=20;assert(!eligible(c,'sophon_conjecture'));c.narrative.stats.resources=70;
// A new multi-part episode must survive export/import and sleep, then resolve once.
const a=world(),b=world();a.narrative.execute(card('human_computer_plan'),a,0);
assert(!eligible(a,'human_computer_plan'));
b.narrative=NarrativeEngine.restore(JSON.parse(JSON.stringify(a.narrative.snapshot())),0);b.logs=structuredClone(a.logs);
for(const w of [a,b]){w.climate.bodyState='脱水';for(let tick=1;tick<=40;tick++)w.narrative.advance(w,tick*.05);assert(w.narrative.jobs.some(j=>j.id==='human_computer_result'));}
for(const w of [a,b]){w.climate.bodyState='浸泡';for(let tick=41;tick<=100;tick++)w.narrative.advance(w,tick*.05);assert.equal(w.logs.filter(e=>e.eventId==='human_computer_result').length,1);}
assert.deepEqual(a.logs,b.logs);assert.deepEqual(a.narrative.snapshot(),b.narrative.snapshot());
// Naturally scheduled late events remain gated, with independent reproducible branches.
const branches=new Set();let scheduled=0;
for(let seed=1;seed<=24;seed++){
 const w=world(seed);w.story.stage=8;w.narrative.stats.knowledge=95;
 for(const facility of ['watch','orbit','voyage'])w.engineering.facilities[facility]={condition:100};
 for(let tick=1;tick<=3000;tick++)w.narrative.advance(w,tick*.05);
 const events=w.logs.filter(e=>['sophon_conjecture','deep_space_listener','voyage_manifest','broadcast_council'].includes(e.eventId));scheduled+=events.length;
 for(const e of w.logs.filter(e=>e.eventId==='broadcast_council_result'))branches.add(e.outcome);
 assert(!w.logs.some(e=>['great_pendulum_plan','human_computer_plan','three_flying_watch','triple_sun_shade'].includes(e.eventId)));
 assert(w.logs.filter(e=>e.eventId==='sophon_conjecture').length<=1);
}
assert(scheduled>30);assert.equal(branches.size,3);
console.log(`PASS: literary gates, real facility health, sky/era separation, sleep/resume, exact pending-chain restore; ${scheduled} naturally scheduled late episodes; all 3 council outcomes.`);
