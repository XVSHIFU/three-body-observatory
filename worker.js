let sim,twin=null,civilization=null,trailEvery=50,tick=0;
const simulationType=()=>Simulation;
const civilizationType=()=>Civilization;
function packet(type,samples=[]){return {type,newEvents:civilization.drainEvents(),state:{...sim.snapshot(),civilization:civilization.snapshot()},compare:twin?.snapshot(),samples,checkpoint:{format:'observatory-checkpoint/v1',physics:sim.checkpoint(),civilization:civilization.snapshot(),twin:twin?.checkpoint()||null,tick}};}
onmessage=async({data:d})=>{
 try{
  if(d.type==='init'){
   const cp=d.scene.checkpoint;let recoveryNotice='';
   if(cp){
    if(cp.format!=='observatory-checkpoint/v1'||!Number.isSafeInteger(cp.tick)||cp.tick<0)throw Error('检查点格式无效或版本不兼容。');
    validateScene(cp.physics);sim=simulationType(cp.physics).restore(cp.physics);civilization=civilizationType(cp.physics).restore(cp.civilization,sim);twin=cp.twin?simulationType(cp.twin).restore(cp.twin):null;tick=cp.tick;
    if(twin&&![sim.h,sim.h/2].includes(twin.h))throw Error('对照步长与主实验不匹配。');
   }else{
    const Type=simulationType(d.scene);sim=new Type(d.scene,d.scene.h||.0002,d.center!==false);tick=0;
    civilization=new (civilizationType(d.scene))(sim,d.scene,d.center!==false);twin=null;
    if(d.compare){const other=structuredClone(d.scene);if(d.compare==='perturb')other.p[0]+=1e-5;twin=new Type(other,d.compare==='half'?sim.h/2:sim.h,d.center!==false);}
   }
   trailEvery=Math.max(1,Math.round(.004/sim.h));postMessage({...packet('ready'),recoveryNotice});
  }
  if(d.type==='advance'&&sim){
   const samples=[],count=Math.min(3000,Math.max(0,Math.floor(d.steps)));
   for(let n=0;n<count;n++){
    const oldStars=sim.p,wasTerminal=civilization.terminal;if(!sim.step()){if(sim.model==='observatory-physics/v1')civilization.observe(sim);break;}civilization.advance(oldStars,sim);
    if(twin)for(let q=0;q<Math.round(sim.h/twin.h);q++)if(!twin.step())break;
    if(++tick%trailEvery===0||(!wasTerminal&&civilization.terminal))samples.push({p:[...sim.p],planet:!wasTerminal?[...civilization.p]:null,t:sim.t});
   }
   postMessage(packet('state',samples));
  }
 }catch(e){postMessage({type:'error',message:e.message});}
};
