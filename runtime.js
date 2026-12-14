// Wall time controls the count of accepted fixed physics steps, never their size.
const YEARS_PER_UNIT=1000;
function playbackCredit(credit,elapsed,yearsPerSecond,h){
 return Math.min(3000,credit+Math.max(0,Math.min(elapsed,.1))*yearsPerSecond/(YEARS_PER_UNIT*h));
}
const QUALITY={eco:{dpr:1,stars:1600,sphere:40},balanced:{dpr:1.5,stars:4400,sphere:160},high:{dpr:2,stars:4700,sphere:240}};
if(typeof module!=='undefined')module.exports={YEARS_PER_UNIT,playbackCredit,QUALITY};
