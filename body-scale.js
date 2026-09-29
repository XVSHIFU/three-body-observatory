// The visual length reference follows the inherited climate distance conversion.
// This does not assign astronomical years to the dimensionless gravity solver.
const BODY_SCALE={kmPerUnit:1e9/7,sunKm:695700,earthKm:6371};
function bodyRadius(index,masses,scale=1){
 // Presentation scale compresses the star/planet size range without touching dynamics.
 if(scale===0)return index===3?.08:.125*Math.pow(masses[index],.45);
 return (index===3?BODY_SCALE.earthKm:BODY_SCALE.sunKm*Math.pow(masses[index],.8))/BODY_SCALE.kmPerUnit*scale;
}
if(typeof module!=='undefined')module.exports={BODY_SCALE,bodyRadius};
