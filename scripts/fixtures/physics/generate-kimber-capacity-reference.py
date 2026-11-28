"""Independent full-output and resource-boundary evidence for Kimber allocation.
No application imports, execution or numeric outputs. Reexecute the independent
Fraction oracle and use commit-pinned ECMAScript byte-access requirements.
The default oversized probe remains an unregistered rejected negative control.
"""
import argparse,json,runpy
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');args=p.parse_args()
# Same --check switch is understood by the independent standard-library oracle.
oracle=runpy.run_path('scripts/fixtures/physics/generate-kimber-helper-exact.py',run_name='fraction_oracle')
source=dict(title='ECMAScript fixed DataView bounds and independent Fraction Kimber policy',url='https://github.com/tc39/ecma262/blob/84b38ad852ff426795fa29cebc06949027336c64/spec.html',version='ECMAScript es2025 commit84b38ad852ff426795fa29cebc06949027336c64; Python3.11 Fraction',locator='SetViewValue/GetViewValue;Float64 and BigUint64 element size8;offset0/full fixed view;Fraction.from_float right-closed rain windows and strict threshold')
f=dict(schemaVersion=1,formulaId='src/engine/reference/kimberSeries.ts#calculateKimberSeries#44ed4a00b6dc',productionExport='calculateKimberSeries',independentOfImplementation=True,inputs=[oracle['request']],expected=oracle['expected'],tolerances=dict(absolute=1e-12,relative=2e-12),referenceSource=source,
 independentCalculation=__doc__+' Full numeric losses,events and weighting are freshly computed by Fraction in generate-kimber-helper-exact.py without application outputs. Expected metadata is an explicit API contract. Floating loss budget1e-12+2e-12relative,integer/event decisions exact. No field/whole-model/conformity claim.',
 sensitivityStrategy='arraybuffer-byte-shortfall-v1',independentSensitivityJustification='Primary ECMAScript source defines Float64 and BigUint64 element size8. At offset0, SetViewValue/GetViewValue reject index+size>viewSize. The single-argument fixed ArrayBuffer8 gives full DataView length8. Shortening only this exact allocation literal to7 preserves node execution but the subsequent offset0 Float64 write must throw RangeError.8is independently checked against Fraction full-output reference;7crosses the required access boundary. Default8to12is intentionally still rejected as unchanged.')
path=Path(__file__).with_name('kimber-allocation-capacity-reference.json');text=json.dumps(f,indent=2)+'\n'
if args.check:assert path.read_text()==text,'Capacity reference drift'
else:path.write_text(text)
print('PASS independent Fraction full-output baseline and commit-pinned8byte resource-boundary fixture generated/replayed; registration separate.')
