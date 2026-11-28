import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {changedFormulaUnits,extractFormulaUnits,validateEvidenceRecords,type PhysicsReferenceRecord} from './verify-physics-reference-gate';
export const historicalBases=['53d382174fe660313d8a2bae9d1cec2e30705b64','935b01acfb119ebbd0cc9f62fbb0e8a7278cf83b'];
const git=(args:string[])=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
export function inReferenceGateScope(file:string){return /\.tsx?$/.test(file)&&!['src/engine/dataGateway/','src/engine/provenance/','src/engine/core/benchmarks/','src/engine/types/'].some(p=>file.startsWith(p))&&!/\.(?:test|spec)\.[tj]sx?$/.test(file);}
export function reportM02(bases=historicalBases){
 const manifestFile='scripts/physics-reference-evidence.json';
 const records=JSON.parse(fs.readFileSync(manifestFile,'utf8')).fixtures as PhysicsReferenceRecord[];
 const sources=new Map<string,string>();
 const read=(file:string)=>{if(!sources.has(file))sources.set(file,fs.readFileSync(file,'utf8'));return sources.get(file)!;};
 const counts=new Map<string,number>();for(const r of records)counts.set(r.formulaId,(counts.get(r.formulaId)??0)+1);
 const reports=bases.map(base=>{
  git(['cat-file','-e',`${base}^{commit}`]);
  const files=git(['diff','--name-only','--diff-filter=ACMR',base,'--','src/engine']).split('\n').filter(inReferenceGateScope);
  const changed=files.flatMap(file=>changedFormulaUnits(file,git(['ls-tree','--name-only',base,'--',file])?execFileSync('git',['show',`${base}:${file}`],{encoding:'utf8'}):'',read(file)));
  const missing=changed.filter(u=>counts.get(u.formulaId)!==1).map(u=>({...u,line:read(u.sourceFile).slice(0,u.nodeStart).split('\n').length,registrationCount:counts.get(u.formulaId)??0,blocker:u.ownerPath.includes('.')?'NESTED_OWNER_BINDING':u.expression==='literal:newArrayBuffer(8)'?'OUTPUT_INSENSITIVE_ALLOCATION_DRAFT':'INDEPENDENT_EXECUTED_FIXTURE_REQUIRED'}));
  return {base,changedCount:changed.length,missingCount:missing.filter(u=>u.registrationCount===0).length,ambiguousCount:missing.filter(u=>u.registrationCount>1).length,missing};
 });
 const stale=records.filter(r=>!fs.existsSync(r.formulaId.split('#')[0])||!extractFormulaUnits(r.formulaId.split('#')[0],read(r.formulaId.split('#')[0])).some(u=>u.formulaId===r.formulaId));
 return {sourceHead:git(['rev-parse','HEAD']),scope:'Registration/source inventory only; exact-node baselines and mutation checks remain separately required',release:'BLOCKED',registered:records.length,stale,manifestValidationErrors:validateEvidenceRecords([...new Set([...reports.flatMap(r=>r.missing.map(u=>u.formulaId)),...records.map(r=>r.formulaId)])],records),manifestSha256:createHash('sha256').update(fs.readFileSync(manifestFile)).digest('hex'),sources:Object.fromEntries([...sources].sort(([a],[b])=>a.localeCompare(b)).map(([p,s])=>[p,createHash('sha256').update(s).digest('hex')])),bases:reports};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){const text=JSON.stringify(reportM02(),null,2)+'\n';if(process.argv[2])fs.writeFileSync(process.argv[2],text);else console.log(text);}
