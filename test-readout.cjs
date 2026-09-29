const assert=require('node:assert/strict');
const {readoutYears,readoutDecimal}=require('./readout-format.js');
for(const value of [0,9.9,99.9,999.9,9999.9,20671,33313.6,999999.96,1e6,1e8,1e12,1e15]){
 const display=readoutYears(value);assert(display.number.length<=9,`Reserved numeric slot overflow: ${value}`);
 assert(['年','万年','亿年','万亿年'].includes(display.unit));
}
assert.deepEqual(readoutYears(33313.6),{number:'33313.6',unit:'年'});
assert.deepEqual(readoutYears(1e6),{number:'100.0',unit:'万年'});
assert.equal(readoutDecimal(-.001),'0.0');
for(const value of [-273.15,-1e9,1e9,7.4,43.9])assert(readoutDecimal(value).length<=10);
console.log('PASS: stable readout widths at digit/unit boundaries, signed temperatures and negative zero.');
