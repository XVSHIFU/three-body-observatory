const {spawnSync}=require('node:child_process');
const path=require('node:path');
process.chdir(path.join(__dirname,'..'));
const suites=['confined-world','persistent-world','science','narrative','late-engineering',
 'civilization','civilization-cycles','physics','worlds','worlds-v2','v1',
 'body-scale','camera','cursor-zoom','readout','trails','world-framing','world-library'];
for(const name of suites){
 console.log(`\nChecking ${name}`);
 const r=spawnSync(process.execPath,[`test-${name}.cjs`],{stdio:'inherit'});
 if(r.error){console.error(r.error);process.exit(1);}
 if(r.status!==0)process.exit(r.status||1);
}
console.log(`\nPASS: ${suites.length} portable test suites`);
