const assert=require('node:assert/strict');
const {BODY_SCALE,bodyRadius}=require('./body-scale.js');
const masses=[.6,1,1.5];
const earth=bodyRadius(3,masses),sun=bodyRadius(1,masses);
assert(Math.abs(sun/earth-109.2)<.01,'Solar/Earth radius ratio should be approximately 109.2');
assert(Math.abs(earth*BODY_SCALE.kmPerUnit-6371)<1e-8);
assert(Math.abs(sun*BODY_SCALE.kmPerUnit-695700)<1e-8);
assert(bodyRadius(0,masses)<sun&&sun<bodyRadius(2,masses),'More massive main-sequence proxies must be larger');
for(let i=0;i<3;i++){
 assert(bodyRadius(i,masses)>earth*50,'Earth-sized observer must remain substantially smaller than every star');
 assert(Math.abs(bodyRadius(i,masses,12)/bodyRadius(3,masses,12)-bodyRadius(i,masses)/earth)<1e-10,'Uniform magnification must preserve body proportions');
}
console.log('PASS: Solar/Earth scale, consistent distance unit, stellar ordering, uniform magnification.');
const displayPlanet=bodyRadius(3,masses,0);
for(let i=0;i<3;i++)assert(bodyRadius(i,masses,0)>displayPlanet,'Presentation stars remain larger than the planet');
for(const [width,height,minDiameter] of [[1280,720,24],[390,844,13]]){
 const diameter=2*displayPlanet*Math.min(width,height)*1.22/5.3;
 assert(diameter>minDiameter,'Planet should resolve as a disc at the default overview distance');
}
assert(bodyRadius(3,masses,1)<displayPlanet/1000,'Scientific mode keeps its original physical reference');
console.log('PASS: readable desktop/mobile presentation discs and separate scientific scale.');
