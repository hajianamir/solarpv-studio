"""Independent exact-rational Kimber encoding/parent witnesses.
Fraction.from_float(value)*2**1074 gives an integer without bit-decoding the
application algorithm. No application imports/execution or numeric outputs.
Source metadata supplies IDs only; descriptive metadata is explicit API contract.
Synthetic binary-input semantics, not universal pvlib/field equivalence.
"""
import argparse,json,math,random
from pathlib import Path
from fractions import Fraction as F
from datetime import datetime,timedelta,timezone
p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');args=p.parse_args()
DIR=Path('scripts/fixtures/physics');ROOT=Path('docs/audit/m02-kimber-helper-evidence')
source=dict(title='Python Fraction exact binary64 rain units',url='https://docs.python.org/3/library/fractions.html',version='Python3.11 Fraction.from_float',locator='Exact represented value scaled by2**1074; independent O(n²) right-closed rain windows and strict thresholds; no bit-decoding')
def units(value):
 exact=F.from_float(value)*(2**1074);assert exact.denominator==1;return exact.numerator
def store(name,data):
 path=DIR/name;text=json.dumps(data,indent=2)+'\n'
 if args.check:assert path.read_text()==text,f'Exact oracle drift: {path}'
 else:path.write_text(text)
values=[0.,-0.,math.ulp(0.),math.nextafter(math.ldexp(1.,-1022),0),math.ldexp(1.,-1022),.1,.3,.4,.5,1.,math.nextafter(1.,math.inf),1e-300,1e100,float.fromhex('0x1.fffffffffffffp+1023')]
for exponent in [-1074,-1073,-1022,-500,-1,0,52,1023]:
 for mantissa in [.5,.75,1.,1.5,math.nextafter(2.,0)]:
  try:value=math.ldexp(mantissa,exponent)
  except OverflowError:continue
  if math.isfinite(value):values.append(value)
rng=random.Random(62017)
for _ in range(128):values.append(math.ldexp(rng.uniform(1,2),rng.randint(-1074,1022)))
helper_cases=[dict(input=v,expected={'$bigint':str(units(v))}) for v in values]
p=dict(cleaningThresholdMm=0,lossRatePerDay=.024,gracePeriodDays=.04,maxLossFraction=.9,initialLossFraction=.1,rainAccumulationHours=1)
steps=[dict(timestamp=(datetime(2025,1,1,tzinfo=timezone.utc)+timedelta(hours=i+1)).isoformat(timespec='milliseconds').replace('+00:00','Z'),rainfallMm=r,unsoiledEnergyWh=100) for i,r in enumerate([math.ulp(0.),0,math.ulp(0.),0])]
request=dict(timezone='UTC',weatherQuality='assumed',parameterQuality='user_configured',parameters=p,steps=steps,manualWashTimestamps=[])
raw=F.from_float(p['initialLossFraction']);last=None;losses=[]
for i,step in enumerate(steps):
 rain=sum((F.from_float(t['rainfallMm']) for j,t in enumerate(steps[:i+1]) if i-j<p['rainAccumulationHours']),F())
 if i:raw+=F.from_float(p['lossRatePerDay'])/24
 if rain>F.from_float(p['cleaningThresholdMm']):last=i
 if last is not None and F(i-last)<F.from_float(p['gracePeriodDays'])*24:raw=F()
 losses.append(min(raw,F.from_float(p['maxLossFraction'])))
expected=dict(modelId='soiling_kimber_pvlib_0131',modelVersion='2.0.0',algorithmPolicy='exact-binary64-rain-window-v1',replayPolicy='recompute-raw-inputs-with-current-policy; not historical-output replay',referenceSoftware='pvlib-python 0.13.1',validationStatus='not_field_validated',units=dict(loss='fraction',rainfall='mm/interval',energy='Wh'),limitations='Site parameters required; positive grace; regular intervals; no missing-rain inference; no annual claim without a full-year energy series; strict threshold uses exact binary64 input sums, not decimal or guaranteed pandas rounding; restored raw inputs recompute under current policy',status='computed',quality='assumed',parameterQuality='user_configured',timezone='UTC',period=dict(start=steps[0]['timestamp'],end=steps[-1]['timestamp']),appliedParameters=p,samples=[dict(timestamp=s['timestamp'],lossFraction=float(loss)) for s,loss in zip(steps,losses)],energyWeightedLossFraction=float(sum(losses)/len(losses)),energyQuality='provided_complete')
store('kimber-helper-cases.json',dict(independentCalculation=__doc__,referenceSource=source,helper=helper_cases,parent=dict(inputs=[request],expected=expected)))
metadata=json.load(open(ROOT/'units.json'))['added']
for u in metadata:
 helper=u['ownerPath']=='calculateKimberRainUnits'
 fixture=dict(schemaVersion=1,formulaId=u['formulaId'],productionExport=u['ownerPath'],independentOfImplementation=True,inputs=[.3,{'$dataView':dict(bytes=[0]*8,byteOffset=0,byteLength=8)}] if helper else [request],expected={'$bigint':str(units(.3))} if helper else expected,tolerances=dict(absolute=0 if helper else 1e-12,relative=0 if helper else 2e-12),referenceSource=source,independentCalculation=__doc__+' Helper exact integer target uses Fraction only, including subnormal and maximal finite binary64 vectors. Parent uses smallest positive rainfall to distinguish threshold0 from perturbation1unit; exact reconstructed windows distinguish add/remove errors. Numeric loss budget1e-12+2e-12relative permits floating accumulation only; event and integer comparisons exact. Metadata is API contract, not physical evidence.')
 if helper:fixture.update(inputsEncoding='js-exact-values-v1',expectedEncoding='js-exact-values-v1')
 store('kimber-helper-'+u['formulaId'].split('#')[-1]+'.json',fixture)
allocation=next(u for u in json.load(open(ROOT/'units.json'))['units'] if u['expression']=='literal:newArrayBuffer(8)')
store('kimber-allocation-rejected-draft.json',dict(schemaVersion=1,formulaId=allocation['formulaId'],productionExport='calculateKimberSeries',independentOfImplementation=True,inputs=[request],expected=expected,tolerances=dict(absolute=1e-12,relative=2e-12),referenceSource=source,independentCalculation=__doc__+' INTENTIONALLY UNREGISTERED negative control: independently correct full-output baseline does not imply allocation sensitivity. Current numeric-literal perturbation8to12bytes leaves all fixed8byte accesses valid. Must be rejected, not credited.'))
assert len(metadata)==11
print(f'PASS11independent expression fixtures and{len(helper_cases)}exact binary64 Fraction encoding vectors; no production numeric outputs.')
