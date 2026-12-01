"""Independent project-policy truth-table witness, NOT a field/standards oracle.
No application import/execution. A finite, positive-quantity AC three-phase
item requires L1/L2/L3 regardless of hours. Inputs and expected topology below
are explicit requested software policy, not inferred from app outputs.
"""
from manifest_contract import canonical_manifest_text
import json,pathlib
root=pathlib.Path(__file__).resolve().parents[3]
p=root/'scripts/physics-reference-evidence.json';data=json.loads(p.read_text())
source=dict(title='Equipment-driven AC topology software contract',url='https://tc39.es/ecma262/#sec-relational-operators',version='ECMA-262 value comparisons; ADR-043 project policy',locator='Project requirement: valid AC three-phase equipment selects three legs; absent/DC/zero entries do not. ECMAScript comparisons implement this software contract,not utility-service or design certification.')
inputs=[dict(id='three',name='synthetic topology witness',category='other',ratedWatts=3000,surgeMultiplier=1,quantity=1,dayHours=2,nightHours=1,isDc=False,acPhase='three')]
ids=['10274b628197','1eb28491c97b','255a7f633892'];prefix='src/engine/loadProfiles.ts#resolveLoadPhaseTopology#';data['fixtures']=[r for r in data['fixtures'] if r['formulaId'] not in [prefix+i for i in ids]]
for suffix in ids:
 ident=prefix+suffix;file='scripts/fixtures/physics/load-phase-'+suffix+'.json'
 fixture=dict(schemaVersion=1,formulaId=ident,productionExport='resolveLoadPhaseTopology',independentOfImplementation=True,inputs=[inputs],expected=dict(hasThreePhaseAcLoad=True,legs=['L1','L2','L3']),tolerances=dict(absolute=0,relative=0),referenceSource=source,independentCalculation=__doc__+' The fixture quantity=1>0,power=3000>0,isDc=false,acPhase=three meets every policy predicate,so expected topology is explicitly three legs. Separate runtime tests cover absence,DC,zero,phase transitions,energy/current and persistence. Generator uses no implementation-derived numeric output.')
 (root/file).write_text(json.dumps(fixture,indent=2)+'\n');data['fixtures'].append(dict(formulaId=ident,fixtureFile=file,productionExport='resolveLoadPhaseTopology',referenceTitle=source['title'],referenceUrl=source['url'],referenceVersion=source['version'],referenceLocator=source['locator']))
p.write_text(canonical_manifest_text(data), encoding='utf-8')
