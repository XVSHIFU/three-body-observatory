let sim,twin=null,civilization=null,trailEvery=50,tick=0;
const simulationType=scene=>scene.confinement||scene.energyConvention||scene.generator==='narrative-world/v5'?ConfinedSimulation:scene.historyPolicy==='persistent-world/v4'?PersistentSimulation:scene.model==='science-fiction/v3'?ScientificSimulation:Simulation;
const civilizationType=scene=>scene.historyPolicy==='persistent-world/v4'?PersistentCivilization:scene.model==='science-fiction/v3'?ScientificCivilization:Civilization;
function packet(type,samples=[]){return {type,newEvents:civilization.drainEvents(),state:{...sim.snapshot(),civilization:civilization.snapshot()},compare:twin?.snapshot(),samples,checkpoint:{format:'three-body-checkpoint/v2',physics:sim.checkpoint(),civilization:civilization.snapshot(),twin:twin?.checkpoint()||null,tick}};}
onmessage=async({data:d})=>{
 try{
  if(d.type==='init'){
   const cp=d.scene.checkpoint;let recoveryNotice='';
   if(cp){
    if(cp.format!=='three-body-checkpoint/v2'||!Number.isSafeInteger(cp.tick)||cp.tick<0)throw Error('检查点格式无效或版本不兼容。');
    validateScene(cp.physics);sim=simulationType(cp.physics).restore(cp.physics);civilization=civilizationType(cp.physics).restore(cp.civilization,sim);twin=cp.twin?simulationType(cp.twin).restore(cp.twin):null;tick=cp.tick;
    if(twin&&![sim.h,sim.h/2].includes(twin.h))throw Error('对照步长与主实验不匹配。');
    if(cp.civilization.observationVersion!==2&&cp.civilization.terminal&&cp.civilization.climate.cause==='天体逃逸'){
     const at=cp.civilization.t;
     if(sim.t!==at){
      const source=d.scene.initial;if(!source)throw Error('旧逃逸存档缺少原始初值，无法对齐时间；请使用完整世界存档。');
      validateScene(source);
      const mass=source.m.reduce((a,b)=>a+b,0),com=(values)=>[0,1,2].map(k=>source.m.reduce((sum,m,i)=>sum+m*values[i*3+k],0)/mass);
      const currentCenter=com(sim.p),initialCenter=com(source.p),initialVelocity=com(source.v),elapsed=sim.t-sim.t0;
      const centered=Math.hypot(...currentCenter)<1e-6;
      if(!centered&&Math.hypot(...currentCenter.map((x,k)=>x-initialCenter[k]-elapsed*initialVelocity[k]))>1e-6)throw Error('旧存档参考系无法确认，原存档未修改。');
      let replay=new Simulation(source,sim.h,centered);
      if(Math.abs(replay.e0-sim.e0)>1e-8*Math.max(1,Math.abs(sim.e0))||replay.t0!==sim.t0)throw Error('原始初值与检查点不匹配，未执行时间恢复。');
      const count=Math.round((at-replay.t0)/replay.h);if(count<0||count>20000000)throw Error('旧检查点恢复跨度超出本次恢复上限，原存档未修改。');
      for(let i=0;i<count;i++){if(!replay.step())throw Error('时间恢复遇到积分保护，未修改原存档。');if(i%25000===0){postMessage({type:'progress',message:'正在对齐旧世界时间 '+Math.round(i/count*100)+'%'});await new Promise(resolve=>setTimeout(resolve,0));}}
      if(Math.abs(replay.t-at)>sim.h*.1)throw Error('旧世界时间无法对齐。');sim=replay;
     }
     civilization=Civilization.restore(cp.civilization,sim,{recoverEscape:true});twin=null;tick=sim.steps;
     recoveryNotice='已纠正旧版逃逸误判，从第 '+(at*1000).toFixed(1)+' 年接续。历史误判已标注，原存档另作备份。';
    }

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
    const oldStars=sim.p,wasTerminal=civilization.terminal;if(!sim.step()){if(sim.model==='science-fiction/v3')civilization.observe(sim);break;}civilization.advance(oldStars,sim);
    if(twin)for(let q=0;q<Math.round(sim.h/twin.h);q++)if(!twin.step())break;
    if(++tick%trailEvery===0||(!wasTerminal&&civilization.terminal))samples.push({p:[...sim.p],planet:!wasTerminal?[...civilization.p]:null,t:sim.t});
   }
   postMessage(packet('state',samples));
  }
 }catch(e){postMessage({type:'error',message:e.message});}
};
