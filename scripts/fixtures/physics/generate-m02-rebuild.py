"""Independent M02 rebuild oracles; no application numeric outputs or imports.
Pinned pvlib0.13.1/SciPy1.17.1; Python math/Decimal binary-input arithmetic.
Source extractor metadata supplies occurrence identities only. Synthetic solver,
voltage and angular components are NOT field/product/conformity validation.
Expected policy strings/object shape are API contract assertions, not physics.
Run from repository root. --check byte-replays files; --helpers adds extraction
references after detector metadata is saved. Registration is separate.
"""
import argparse,json,math
from pathlib import Path
from decimal import Decimal as D,ROUND_HALF_UP,localcontext
import pvlib,pandas as pd,scipy
from scipy.optimize import brentq
assert pvlib.__version__=='0.13.1' and scipy.__version__=='1.17.1'
p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');p.add_argument('--helpers',action='store_true');args=p.parse_args()
DIR=Path('scripts/fixtures/physics');EVIDENCE=Path('docs/audit/m02-rebuild-evidence')
SOURCES={
 'iam':dict(title='pvlib ASHRAE IAM',url='https://pvlib-python.readthedocs.io/en/v0.13.1/reference/generated/pvlib.iam.ashrae.html',version='pvlib0.13.1',locator='ashrae(60,b=.05); fraction from degrees; six-decimal API rounding'),
 'solar':dict(title='pvlib NREL SPA geometric position',url='https://pvlib-python.readthedocs.io/en/v0.13.1/reference/generated/pvlib.solarposition.spa_python.html',version='pvlib0.13.1',locator='spa_python geometric coordinates, altitude0,pressure101325,temperature12,delta_t67; UTC'),
 'mppt':dict(title='Independent Decimal voltage inequalities and quantization',url='https://docs.python.org/3/library/decimal.html',version='Python Decimal.from_float',locator='Synthetic voltage/current/power inputs,25C explicit cold/cell temperatures and negative measured coefficient; no product claim'),
 'diode':dict(title='Independent SciPy Brent circuit solving',url='https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.brentq.html',version='SciPy1.17.1',locator='Explicit Iph/I0/Rs/Rsh/n and81point sampled trace; no parameter-extraction validation'),
 'budget':dict(title='Independent Decimal monotone circuit budget proof',url='https://docs.python.org/3/library/decimal.html',version='Decimal precision300',locator='expm1(v)>=v for v>=0;128bisection lower bound; synthetic solver error contract')}
def store(name,data):
 path=DIR/name;text=json.dumps(data,indent=2)+'\n'
 if args.check:assert path.read_text()==text,f'Independent oracle drift: {path}'
 else:path.write_text(text)
def rnd(v,d=2):return float(D(str(v)).quantize(D(10)**-d,rounding=ROUND_HALF_UP))
def dec(v):return D.from_float(v) if isinstance(v,float) else D(v)
def js(v):return str(int(v)) if v==int(v) else str(v)
def mppt_input():
 return dict(mpptRatingEvidence=dict(basis='factored_array_isc',scope='per_mppt',source='SYNTHETIC component fixture, not manufacturer evidence',sourceDate='2026-01-01',conditions='Synthetic voltage/one-channel evaluation only',requiredMultiplier=1.25,operatingCurrentAmps=20,shortCircuitCurrentAmps=25),moduleVoc=500.,moduleVmp=400.,moduleIsc=10,moduleImp=9,modulePmp=400,tempCoeffVocPct=-.25,tempCoeffVmpPct=-.25,tempCoeffPmpPct=-.25,modulesPerString=1,parallelStrings=1,inverterVdcMax=1000,inverterVmpptMin=300,inverterVmpptMax=900,inverterImppMaxPerMppt=20,inverterIscMaxPerMppt=25,inverterMpptChannels=1,inverterCount=1,inverterPnomAcKw=5,ambientTempMinC=25,ambientTempMaxC=25,cellTempHotC=25,stringsPerMpptAllocation=[1])
def mppt_expected(i):
 voc,hot,cold=map(dec,[i['moduleVoc'],i['moduleVmp'],i['moduleVmp']])
 ok=voc<=dec(i['inverterVdcMax']) and hot>=dec(i['inverterVmpptMin']) and cold<=dec(i['inverterVmpptMax']) and voc>=hot
 a,b,c=[float(v.quantize(D('.01'),rounding=ROUND_HALF_UP)) for v in [voc,hot,cold]]
 errors=[] if ok else [f"String voltage out of bounds (display rounded; unrounded comparison governs): Voc_cold={js(a)}V (max {js(i['inverterVdcMax'])}V), Vmp_hot={js(b)}V (min {js(i['inverterVmpptMin'])}V), Vmp_cold={js(c)}V (max {js(i['inverterVmpptMax'])}V)"]
 return dict(electricalReadiness=dict(status='screening_evidence_complete',conformity=None,legacyShortCircuitMultiplier=1.25,reasons=[]),isVoltageFeasible=bool(ok),isCurrentFeasible=True,isCompliant=bool(ok),stringVocMaxColdV=a,stringVmpMinHotV=b,stringVmpMaxColdV=c,effectiveMpptChannels=1,stringsPerMppt=1,stringsPerMpptAllocation=[1],isMpptAllocationAssumed=False,operatingCurrentAmps=9,shortCircuitCurrentAmps=12.5,currentSafetyMarginPct=55,dcAcRatio=.08,singleInverterDcAcRatio=.08,blockingErrors=errors,warnings=[])
mppt_cases=[]
for kind in ['voc_max','vmp_min','vmp_max','voc_vs_hot']:
 for delta in [-1/256,0,1/256]:
  i=mppt_input()
  if kind=='voc_max':i.update(moduleVoc=1000+delta)
  elif kind=='vmp_min':i.update(moduleVmp=300+delta)
  elif kind=='vmp_max':i.update(moduleVmp=900+delta,moduleVoc=950)
  else:i.update(moduleVoc=400+delta)
  mppt_cases.append(dict(name=f'{kind}:{delta}',inputs=[i],expected=mppt_expected(i)))
i=mppt_input();i.update(moduleVoc=500.123046875,moduleVmp=400.123046875)
mppt_cases.append(dict(name='display',inputs=[i],expected=mppt_expected(i)))
mppt_witness={'8b050308b880':2,'22704cab3105':3,'c81396ae7ee5':8,'e828f903d8eb':9,'55f3b3f5c80e':12,'a4a9a13c5b66':12,'d111fb09b4e3':12}
def solar(lat,lon,time):
 date=pd.Timestamp(time);r=pvlib.solarposition.spa_python(pd.DatetimeIndex([date]),lat,lon,altitude=0,pressure=101325,temperature=12,delta_t=67).iloc[0];az=float(r.azimuth)
 return dict(inputs=[lat,lon,date.timestamp()],expected=dict(zenithDeg=float(r.zenith),azimuthDeg=az,elevationDeg=float(r.elevation),azimuthSouthDeg=(az%360)-180))
solar_cases=[solar(lat,0,f'2025-06-21T{h:02}:00:00Z') for lat in [89.999999,-89.999999,35.69,-35,0] for h in [0,6,12,18]]+[solar(35.69,lon,t) for lon in [-170,170] for t in ['2025-06-20T23:59:59Z','2025-06-21T00:00:01Z']]
solar_witness=solar(35.69,0,'2025-06-21T12:00:00Z')
def diode(iph):
 i0=1e-9;rs=.2;rsh=500.;n=1.05;vt=60*1.380649e-23*298.15/1.60217663e-19;a=n*vt
 def f(v,i):return iph-i0*math.expm1((v+i*rs)/a)-(v+i*rs)/rsh-i
 voc=brentq(lambda v:f(v,0),0,a*math.log1p(iph/i0),xtol=1e-13,rtol=1e-14)
 raw=[]
 for step in range(81):
  v=voc*step/80;current=0 if step==80 else brentq(lambda i:f(v,i),0,iph,xtol=1e-13,rtol=1e-14);raw.append((v,current,v*current))
 vmp,imp,pmp=max(raw,key=lambda row:row[2])
 inputs=[50,iph,40,9,400,-.26,.045,-.3,1000,25,1,dict(iph=iph,i0=i0,rs=rs,rsh=rsh,n=n,cellsPerModule=60,moduleAreaM2=2)]
 expected=dict(points=[dict(v=rnd(v,2),i=rnd(i,2),p=rnd(power,1)) for v,i,power in raw],voc=rnd(voc,2),isc=iph,vmp=rnd(vmp,2),imp=rnd(imp,2),pmp=rnd(pmp,1),fillFactor=rnd(pmp/(voc*iph),3),efficiencyPct=rnd(pmp/2000*100,2),irradianceWm2=1000,cellTempC=25,solverDiagnostics=dict(policy='legacy_extraction_bounded_roots_v1',unroundedVocV=voc,openCircuitResidualA=0,maxTraceResidualA=0),extractedParameters=dict(iph=iph,i0=i0,rs=rs,rsh=rsh,n=n,vt=vt,cellsPerModule=60,moduleAreaM2=2))
 return dict(inputs=inputs,expected=expected,oracleMaximumResidualA=max(abs(f(v,i)) for v,i,_ in raw))
diodes=[diode(10.),diode(1000.)]
store('m02-rebuild-cases.json',dict(independentCalculation=__doc__,mppt=mppt_cases,solar=solar_cases,diode=diodes))
def fixture(unit,case,source,tolerance,why):
 return dict(schemaVersion=1,formulaId=unit['formulaId'],productionExport=unit['ownerPath'],independentOfImplementation=True,inputs=case['inputs'],expected=case['expected'],tolerances=dict(absolute=tolerance,relative=0),referenceSource=SOURCES[source],independentCalculation=__doc__+' '+why)
units=json.load(open(EVIDENCE/'before-inventory.json'))['bases'][1]['missing']
count=0
for u in units:
 owner=u['ownerPath'];suffix=u['formulaId'].split('#')[-1]
 if owner=='calculateAshraeIam':f=fixture(u,dict(inputs=[60,.05],expected=float(pvlib.iam.ashrae(60,b=.05))),'iam',5.01e-7,'Half of six-decimal API quantum plus binary noise. AOI60 reaches both false guards and mutation returns0 instead of.95.')
 elif owner=='evaluateMpptCompatibility':f=fixture(u,mppt_cases[mppt_witness[suffix]],'mppt',1e-10,'Decimal.from_float inequalities are exact;1/256V offsets exceed tolerance by seven orders. Display inputs avoid ties; zero temperature deltas isolate voltages. Boolean/string contracts compare exactly;2vs3digits is visible.')
 elif owner=='calculateSolarPosition':f=fixture(u,solar_witness,'solar',.1,'Predeclared NOAA-vs-SPA model-difference budget0.1degree, not uncertainty/accuracy guarantee. Geometric coordinates and raw-angle checks away from discontinuities/singularities; near-pole direction uses local meridian. API rounding negligible here.')
 elif owner=='calculateSingleDiodeCurve':f=fixture(u,diodes[1 if suffix=='3b7b23ee13e3' else 0],'diode',2e-9,'Explicit parameters bypass heuristic extraction. Budget2e-9 covers current stopping tolerance at most1.1e-9A for these two cases, associated small root differences and binary noise. Zero mathematical residual targets, not copied stopping artifacts.81point sampled MPP, not continuous MPP.1000A stress is nonphysical and makes signed-tolerance mutation observable.')
 else:continue
 store(f'm02-rebuild-{suffix}.json',f);count+=1
assert count==28
if args.helpers:
 units=json.load(open(EVIDENCE/'extraction-units.json'))['added']
 q=dict(iph=10,i0=1e-9,rs=.2,rsh=500,aActual=1.7)
 def f(v,i):return q['iph']-q['i0']*math.expm1((v+i*q['rs'])/q['aActual'])-(v+i*q['rs'])/q['rsh']-i
 upper=1.7*math.log1p(10/1e-9)
 linear=dict(iph=1,i0=1e-300,rs=0,rsh=1,aActual=1e300)
 assert 1e-300*math.expm1(float(2**128)/1e300)==0
 assert 1e-300*math.expm1(1/1e300)==0
 assert float(2**128)/(2**127)==2 and float(2**128)/(2**128)==1
 for u in units:
  owner=u['ownerPath'];suffix=u['formulaId'].split('#')[-1]
  if owner=='calculateSingleDiodeCurve':case=diodes[0]
  elif owner=='evaluateLegacyDiodeResidual':case=dict(inputs=[q,20,4],expected=f(20,4))
  elif owner=='evaluateLegacyDiodeAxis':case=dict(inputs=[q,'voltage',2,20],expected=f(20,2))
  elif owner=='solveLegacyDiodeAxis':case=dict(inputs=[q,'voltage',0,0,upper,1.1e-10],expected=brentq(lambda v:f(v,0),0,upper,xtol=1e-13,rtol=1e-14))
  else:raise AssertionError(owner)
  ref=fixture(u,case,'diode',2e-9,'Fresh SciPy/math scalar or full-output reference. Synthetic linear limit F(v)=1-v has underflowed diode term, not product significance. Initialization bracket[0,2**128] reaches1V on exactly128thmidpoint;0to1 initializer exhausts127. Lower bracket[1,2],tolerance.1 returns1; flo0to1 forces interior1.0625. Exact root expectations use zero tolerance.')
  if suffix=='e95883140c65':ref.update(inputs=[linear,'voltage',0,0,float(2**128),1e-10],expected=1,tolerances=dict(absolute=0,relative=0))
  if suffix=='d1b7be7834d8':ref.update(inputs=[linear,'voltage',0,1,2,.1],expected=1,tolerances=dict(absolute=0,relative=0))
  if suffix=='d6f10d2dc8e5':
   with localcontext() as ctx:
    ctx.prec=300;iph=D.from_float(1e-100);tol=D.from_float(1e-130);minimum_mid=D(650)/(D(2)**128)
    assert iph>tol and minimum_mid-iph>tol
   del ref['expected'];ref.update(inputs=[dict(iph=1e-100,i0=1,rs=0,rsh=1e100,aActual=1),'voltage',0,0,650,1e-130],expectedError=dict(name='RangeError',message='Legacy diode root did not converge'),tolerances=dict(absolute=0,relative=0),referenceSource=SOURCES['budget'],independentErrorJustification='Independent Decimal precision300: root of1e-100-expm1(v)-v/1e100 lies between0andIph. After128bisections,midpoint>=650/2**128; expm1(v)>=v implies residual magnitude>=minimumMid-Iph>1e-130. Endpoints cannot pass either. Thus128steps must exhaust. Error type/message are the declared API budget contract, not a physical target.')
  store(f'm02-extracted-{suffix}.json',ref)
 assert len(units)==22
print('PASS independent generation/replay:28direct witnesses,13MPPT/24SPA/two81point diode cases'+(';22extracted witnesses' if args.helpers else ''))
