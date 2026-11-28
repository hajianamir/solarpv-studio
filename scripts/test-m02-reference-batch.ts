import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {executeReferenceFixture,type PhysicsReferenceRecord} from './verify-physics-reference-gate';
const prefix=process.argv[2]??'m02-extracted-';
assert.ok(['m02-rebuild-','m02-extracted-'].includes(prefix));
const names=fs.readdirSync('scripts/fixtures/physics').filter(n=>n.startsWith(prefix)&&/[0-9a-f]{12}\.json$/.test(n)).sort();assert.equal(names.length,prefix==='m02-extracted-'?22:28);
let isolated:string|undefined;
try{
 // Reproduce the initial28 checks without restoring obsolete closures in live
 // production. Five initial fixtures are historical after accepted extraction.
 if(prefix==='m02-rebuild-'){
  fs.mkdirSync('.cache',{recursive:true});isolated=fs.mkdtempSync(path.resolve('.cache/m02-initial-'));
  fs.cpSync('src',path.join(isolated,'src'),{recursive:true});fs.writeFileSync(path.join(isolated,'src/engine/singleDiodeModel.ts'),fs.readFileSync('docs/audit/m02-rebuild-evidence/diode-before.txt'));
  fs.mkdirSync(path.join(isolated,'scripts/fixtures/physics'),{recursive:true});
 }
 for(const name of names){
  const fixtureFile=`scripts/fixtures/physics/${name}`,f=JSON.parse(fs.readFileSync(fixtureFile,'utf8')),s=f.referenceSource;
  if(isolated)fs.copyFileSync(fixtureFile,path.join(isolated,fixtureFile));
  const r:PhysicsReferenceRecord={formulaId:f.formulaId,fixtureFile,productionExport:f.productionExport,referenceTitle:s.title,referenceUrl:s.url,referenceVersion:s.version,referenceLocator:s.locator};await executeReferenceFixture(r,isolated??process.cwd());
 }
 console.log(`PASS${names.length} independent baselines/exact-node visits/output-sensitive mutations for${prefix}${isolated?' (isolated pre-extraction source)':''}. Historical/stale drafts are not current registrations.`);
}finally{if(isolated)fs.rmSync(isolated,{recursive:true,force:true});}
