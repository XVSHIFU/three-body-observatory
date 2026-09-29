const assert=require('node:assert/strict');
const {generateWorld}=require('./worlds'),{ScientificSimulation:S}=require('./science-physics'),{ScientificCivilization:C}=require('./science-civilization');
function world(seed=3){const w=generateWorld(seed,'v3'),s=new S(w);return {w,s,c:new C(s,w)};}
const calm={temperature:15,radiationTemperature:15,era:'恒纪元',bodyState:'浸泡',cause:'',terminal:false,planetDistances:[1,5,10],starDistances:[5,5,10],flux:1361};
const disrupted={...calm,era:'乱纪元',radiationTemperature:90};
function stepClimate(c,climate,years){for(let i=0;i<years;i++)c.updateLife(climate,c.t+.001,.001);}
const a=world().c;a.updateLife(calm,.075,.075);stepClimate(a,disrupted,100);assert(a.alive);assert.equal(a.number,1);assert(a.eco.continuity.value<100);
stepClimate(a,calm,100000);assert.equal(a.number,1,'stable civilizations are not killed by an age timer');assert.equal(a.eco.continuity.value,100);
// Event-dependent shelter and engineering change endurance. Even maximum
// protection cannot sustain this controlled disruption for 20,000 story years.
stepClimate(a,disrupted,20000);assert(!a.alive&&!a.eco.extinct);assert.equal(a.number,2);assert(a.eco.health>35,'social collapse must leave viable survivors');
const ended=a.records[0];stepClimate(a,disrupted,3000);assert.equal(a.number,2);assert.equal(a.records[0].end,ended.end,'one long crisis cannot manufacture repeated civilizations');
stepClimate(a,calm,50);assert(!a.alive);stepClimate(a,disrupted,1);assert.equal(a.suitable,0,'rebuilding requires consecutive suitable years');stepClimate(a,calm,76);assert(a.alive);assert.equal(a.number,2);assert.equal(a.eco.continuity.value,100);assert(a.logs.some(e=>e.eventId==='survivor_rebuild'));
const protectedC=world().c,exposed=world().c;
for(const c of [protectedC,exposed])c.updateLife(calm,.075,.075);
protectedC.narrative.stats.shelter=100;exposed.narrative.stats.shelter=0;
stepClimate(protectedC,disrupted,300);stepClimate(exposed,disrupted,300);assert(protectedC.eco.continuity.value>exposed.eco.continuity.value);
const {s,c}=world();for(let i=0;i<50000;i++){assert(s.step());c.advance(null,s);c.drainEvents();}
const cp=JSON.parse(JSON.stringify({s:s.checkpoint(),c:c.snapshot()}));const s2=S.restore(cp.s),c2=C.restore(cp.c,s2);
for(let i=0;i<15000;i++){assert(s.step());c.advance(null,s);assert(s2.step());c2.advance(null,s2);}
assert.deepEqual(c.snapshot(),c2.snapshot());assert.deepEqual(s.checkpoint(),s2.checkpoint());
const legacy=structuredClone(cp.c);delete legacy.eco.continuity;const migrated=C.restore(legacy,S.restore(cp.s));assert.equal(migrated.eco.continuity.value,100);assert.equal(migrated.number,legacy.number);assert.deepEqual(migrated.records,legacy.records);assert.deepEqual(migrated.logs.slice(1),legacy.logs.slice(0,119));
for(const invalid of [null,{version:2,value:80,warned:false},{version:1,value:-1,warned:false},{version:1,value:50,warned:'false'}]){const bad=structuredClone(cp.c);bad.eco.continuity=invalid;assert.throws(()=>C.restore(bad,S.restore(cp.s)));}
console.log('PASS: brief chaos survives, no age timer, sustained disruption ends society once, uninterrupted calm rebuilds, shelter helps, exact crisis resume, legacy migration, malformed-state rejection.');
