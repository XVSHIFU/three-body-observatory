function readoutYears(value){
 if(!Number.isFinite(value))return {number:'—',unit:'年'};
 const n=Math.max(0,value);
 const scale=n>=1e12?1e12:n>=1e8?1e8:n>=1e6?1e4:1;
 return {number:(n/scale).toFixed(1),unit:scale===1e12?'万亿年':scale===1e8?'亿年':scale===1e4?'万年':'年'};
}
function readoutDecimal(value,digits=1){
 if(!Number.isFinite(value))return '—';
 const rounded=Number(value.toFixed(digits));
 return Math.abs(rounded)>=1e6?rounded.toExponential(2):rounded.toFixed(digits);
}
if(typeof module!=='undefined')module.exports={readoutYears,readoutDecimal};
