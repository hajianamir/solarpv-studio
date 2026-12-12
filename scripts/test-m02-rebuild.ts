import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {calculateSolarPosition} from '../src/engine/solarPvEngine';
import {evaluateMpptCompatibility,type MpptCheckInput} from '../src/engine/core/electricalSizingContract';
import {calculateSingleDiodeCurve} from '../src/engine/singleDiodeModel';
import {reportM02,inReferenceGateScope} from './report-m02-expression-inventory';
import {assertReferenceValue,executeReferenceFixture,validateEvidenceRecords,type PhysicsReferenceRecord,extractFormulaUnits} from './verify-physics-reference-gate';
const report=reportM02();
// Make the missing evidence actionable in the bounded CI annotation. A formula
// changed since both historical revisions is still just one missing fixture.
const missing = new Map(report.bases.flatMap(base => base.missing
  .filter(unit => unit.registrationCount === 0).map(unit => [unit.formulaId, unit.sourceFile] as const)));
if (missing.size) {
  const byFile = new Map<string, number>();
  for (const file of missing.values()) byFile.set(file, (byFile.get(file) ?? 0) + 1);
  console.error(`M02: ${missing.size} expressions need independent reference fixtures. ` +
    'For exact formula IDs and source lines, run node --import tsx scripts/report-m02-expression-inventory.ts');
  for (const [file, count] of byFile) console.error(`${file}: ${count} missing`);
}
assert.deepEqual(report.bases.map(b=>b.missingCount),[0,0]);assert.equal(report.stale.length,0);assert.equal(report.registered,354);assert.equal(report.manifestValidationErrors.length,0);
for(const b of report.bases){assert.equal(b.ambiguousCount,0);assert.ok(b.missing.every(u=>u.sourceFile==='src/engine/reference/kimberSeries.ts'));assert.equal(b.missing.filter(u=>u.blocker==='NESTED_OWNER_BINDING').length,0);}
const repeats=extractFormulaUnits('src/engine/reference/kimberSeries.ts',fs.readFileSync('src/engine/reference/kimberSeries.ts','utf8')).filter(u=>u.ownerPath==='calculateKimberRainUnits'&&u.expression==='1n<<52n');assert.equal(repeats.length,2);assert.notEqual(repeats[0].formulaId,repeats[1].formulaId);assert.notEqual(repeats[0].nodeStart,repeats[1].nodeStart);
assert.ok(inReferenceGateScope('src/engine/solarPvEngine.ts'));
for(const f of ['src/engine/types/a.ts','src/engine/dataGateway/a.ts','src/engine/provenance/a.ts','src/engine/core/benchmarks/a.ts','src/engine/foo.test.ts','src/engine/foo.spec.tsx','src/engine/a.json'])assert.equal(inReferenceGateScope(f),false);
assert.throws(()=>reportM02(['not-a-real-history-base']),/Command failed/);
const records=JSON.parse(fs.readFileSync('scripts/physics-reference-evidence.json','utf8')).fixtures as PhysicsReferenceRecord[];
assert.ok(validateEvidenceRecords([records[0].formulaId],[records[0],records[0]]).some(e=>e.includes('duplicate')));
for(const record of records)await executeReferenceFixture(record);
const cases=JSON.parse(fs.readFileSync('scripts/fixtures/physics/m02-rebuild-cases.json','utf8')) as {
 mppt:{name:string;inputs:[MpptCheckInput];expected:unknown}[];
 solar:{inputs:Parameters<typeof calculateSolarPosition>;expected:ReturnType<typeof calculateSolarPosition>}[];
 diode:{inputs:Parameters<typeof calculateSingleDiodeCurve>;expected:ReturnType<typeof calculateSingleDiodeCurve>;oracleMaximumResidualA:number}[];
};
assert.equal(cases.mppt.length,13);
for(const c of cases.mppt)assertReferenceValue(evaluateMpptCompatibility(...c.inputs),c.expected,1e-10,0,c.name);
for(const family of ['voc_max','vmp_min','vmp_max','voc_vs_hot'])assert.deepEqual(cases.mppt.filter(c=>c.name.startsWith(family+':')).map(c=>evaluateMpptCompatibility(...c.inputs).isVoltageFeasible),family==='vmp_min'||family==='voc_vs_hot'?[false,true,true]:[true,true,false]);
assert.equal(cases.solar.length,24);let maxSolar=0;
for(const c of cases.solar){const actual=calculateSolarPosition(...c.inputs);assert.ok(actual.azimuthDeg>=0&&actual.azimuthDeg<360);assert.ok(actual.azimuthSouthDeg!>=-180&&actual.azimuthSouthDeg!<180);assertReferenceValue(actual,c.expected,.1,0);for(const k of ['zenithDeg','azimuthDeg','elevationDeg','azimuthSouthDeg'] as const)maxSolar=Math.max(maxSolar,Math.abs(actual[k]!-c.expected[k]!));}
assert.equal(cases.diode.length,2);
for(const c of cases.diode){
 const actual=calculateSingleDiodeCurve(...c.inputs);assertReferenceValue(actual,c.expected,2e-9,0);assert.equal(actual.points.length,81);assert.ok(c.oracleMaximumResidualA<1e-10);
 const diag=actual.solverDiagnostics!;assert.ok(Math.abs(diag.openCircuitResidualA)<=1e-10+1e-12*c.inputs[1]);assert.ok(diag.maxTraceResidualA<=1e-10+1e-12*c.inputs[1]);
 const independent=JSON.parse(execFileSync('python',['-c',`import sys,json,math
x=json.load(sys.stdin);v=x['solverDiagnostics']['unroundedVocV'];p=x['extractedParameters'];a=p['n']*60*1.380649e-23*298.15/1.60217663e-19
r=p['iph']-p['i0']*math.expm1(v/a)-v/p['rsh']
print(json.dumps({'residual':r,'difference':r-x['solverDiagnostics']['openCircuitResidualA']}))`],{input:JSON.stringify(actual),encoding:'utf8'})) as {residual:number;difference:number};
 assert.ok(Math.abs(independent.residual)<2e-9);assert.ok(Math.abs(independent.difference)<1e-10);console.log(`Independent Python Voc residual Iph${c.inputs[1]}A: ${JSON.stringify(independent)}`);
}
console.log(`PASS all354registered exact-node baseline/mutation checks,13MPPT cases,24SPA cases(max coordinate difference${maxSolar}deg),two81point diode traces, independent Voc residual reevaluation and inventory fail-closed controls.0/0historical expression gaps; no field/whole-engine validation.`);
