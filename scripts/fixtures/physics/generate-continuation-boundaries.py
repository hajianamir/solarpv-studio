"""Independent scalar boundary witnesses: no TS execution/imports/outputs.
SI arithmetic and explicit API contracts, not whole-finance or site validation.
Manifest output uses the shared identity-based canonical serialization contract.
"""
from manifest_contract import canonical_manifest_text
from pathlib import Path
import json
manifest=Path('scripts/physics-reference-evidence.json');m=json.loads(manifest.read_text())
units=[dict(ownerPath=owner,formulaId=file+'#'+owner+'#'+suffix) for file,owner,suffix in [
 ('src/engine/core/uncertaintyPropagation.ts','requireFinancialTrialLcoeMwh','07e42755a51c'),
 ('src/engine/core/uncertaintyPropagation.ts','requireFinancialTrialLcoeMwh','86b8dde541f6'),
 ('src/engine/corrosion/saltCorrosionEngine.ts','requireCoastlineDistance','970a7d6eb6a9'),
 ('src/engine/corrosion/saltCorrosionEngine.ts','screeningInputProvenance','173d70eea366')]]
ids={u['formulaId'] for u in units};m['fixtures']=[r for r in m['fixtures'] if r['formulaId'] not in ids]
for u in units:
 owner=u['ownerPath'];ident=u['formulaId'];file='scripts/fixtures/physics/continuation-'+ident.rsplit('#',1)[1]+'.json'
 source=dict(title='SI prefix conversion and ECMAScript boundary contracts',url='https://www.bipm.org/en/publications/si-brochure',version='SI Brochure ninth edition; application boundary contract ADR-042',locator='kilo=10^3, mega=10^6; 1 MWh=1000 kWh. Unknown values are not finite measurements; supplied values are not authenticated evidence.')
 if owner!='requireFinancialTrialLcoeMwh':
  source=dict(title='ECMAScript finite-value semantics and explicit screening-input contract',url='https://tc39.es/ecma262/#sec-number.isfinite',version='ECMA-262; ADR-042 application contract',locator='Number.isFinite and nonnegative observed distances; undefined denotes absent input. Supplied-unverified is an application provenance label,not a physical measurement claim.')
 expected=2000;inputs=[2];extra={}
 if owner=='requireCoastlineDistance':inputs=[1];expected={'$undefined':True};extra={'expectedEncoding':'js-undefined-v1'}
 if owner=='screeningInputProvenance':inputs=[5];expected='supplied_unverified'
 f=dict(schemaVersion=1,formulaId=ident,productionExport=owner,independentOfImplementation=True,inputs=inputs,expected=expected,tolerances=dict(absolute=0,relative=0),referenceSource=source,independentCalculation='Independent boundary contract, not a financial/geotechnical model oracle. SI prefix arithmetic: 2 USD/kWh * (1000 kWh/MWh) = 2000 USD/MWh, exactly representable. Positive finite distance 1 km passes a nonnegative finite-observation boundary and returns undefined. A supplied value 5 is explicitly unverified, not absent. These scalar expectations derive from units and declared API contracts, never application outputs. Null/overflow/invalid inputs are separately regressed. Exact owner, visit and standard mutation requirements are unchanged.',**extra)
 Path(file).write_text(json.dumps(f,indent=2)+'\n');m['fixtures'].append(dict(formulaId=ident,fixtureFile=file,productionExport=owner,referenceTitle=source['title'],referenceUrl=source['url'],referenceVersion=source['version'],referenceLocator=source['locator']))
manifest.write_text(canonical_manifest_text(m), encoding='utf-8')
