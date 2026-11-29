import fs from 'node:fs';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';
import {runFinancialUncertaintyPropagation as current} from '../src/engine/core/uncertaintyPropagation';
import {DEFAULT_FINANCIAL_PRICING} from '../src/engine/financialEngine';
const tmp='src/engine/core/uncertaintyPropagation.pre-continuation.ts';
try{
 fs.writeFileSync(tmp,execFileSync('git',['show','1dd5568bcba287d9d7ecb1a0c5cddfa73d56aaad:src/engine/core/uncertaintyPropagation.ts']));
 const {runFinancialUncertaintyPropagation:old}=await import('../'+tmp);
 let compared=0;
 for(const systemMode of ['powerplant','ongrid','offgrid'] as const)for(const seed of [7,42,1337])for(const baseAnnualYieldKwh of [1800,1e-9,.51]){
  const input={plantCapacityKwp:1,inverterCapacityKw:1,baseAnnualYieldKwh,basePricing:DEFAULT_FINANCIAL_PRICING,sampleSize:20,seed,systemMode};
  function observe(fn:typeof current){try{const {traceId,...rest}=fn(input);return rest;}catch(e){return {error:(e as Error).message};}}
  assert.deepEqual(observe(current),observe(old));compared++;
 }
 console.log('PASS',compared,'pre/post full-output/error comparisons,excluding dynamic trace ID only. Implementation equivalence,not independent physics.');
}finally{fs.rmSync(tmp,{force:true});}
