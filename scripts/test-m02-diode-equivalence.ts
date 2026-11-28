import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {calculateSingleDiodeCurve} from '../src/engine/singleDiodeModel';
type Args=Parameters<typeof calculateSingleDiodeCurve>;
const source=fs.readFileSync('docs/audit/m02-rebuild-evidence/diode-before.txt','utf8');
const file=path.resolve(`src/engine/diode-baseline-${randomUUID()}.ts`);fs.writeFileSync(file,source);
try{
 const baseline=(await import(pathToFileURL(file).href)).calculateSingleDiodeCurve as typeof calculateSingleDiodeCurve;
 const cases:Args[]=[];
 for(const g of [0,50,200,1000,1400])for(const t of [-20,25,65,85])for(const count of [1,2,10]){
  cases.push([51.2,14.37,42.65,13.6,580,-.8,.045,-.3,g,t,count]);
  cases.push([50,10,40,9,400,-.26,.045,-.3,g,t,count,{iph:10,i0:1e-9,rs:.2,rsh:500,n:1.05,cellsPerModule:60,moduleAreaM2:2}]);
 }
 for(const custom of [{iph:0},{i0:-1},{rs:-1},{rsh:-1},{n:-1}])cases.push([50,10,40,9,400,-.26,.045,-.3,1000,25,1,custom]);
 cases.push([50,1000,40,9,400,-.26,.045,-.3,1000,25,1,{iph:1000,i0:1e-9,rs:.2,rsh:500,n:1.05,cellsPerModule:60,moduleAreaM2:2}]);
 const run=(fn:typeof baseline,args:Args)=>{try{return {output:fn(...args)};}catch(e){if(!(e instanceof Error))throw e;return {error:{name:e.name,message:e.message}};}};
 const rows=cases.map((args,index)=>{const before=run(baseline,args);assert.deepEqual(run(calculateSingleDiodeCurve,args),before,`Exact output/error drift case${index}`);return {args,result:before};});
 if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({baselineSha256:createHash('sha256').update(source).digest('hex'),cases:rows},null,2)+'\n');
 console.log(`PASS${cases.length} exact pre/post full-output/error comparisons. Implementation equivalence is not independent numerical validation.`);
}finally{fs.rmSync(file,{force:true});}
