"""Actual compiled SAM/SSC comparison;explicitly not SAM desktop/PVsyst execution.
Run with core pinned Python: --sam-python .cache/sam-reference-env/bin/python.
The separate interpreter requires NREL-PySAM==7.1.0(SSC303). Source reference:
ssc/ssc/cmod_pvwattsv5.cpp at586c88cd7ccbc189097dc8db00e4351358223238.
V5 standard gamma=-.0047,eta_ref=.9637,ACnameplate=DCnameplate/DCACratio.
Matching uses synthetic diffuse-only horizontal forcing and identical SSC tcell
as an explicit electrical-boundary input,not validation of thermal models.
Native app SAPM and SSC Fuentes/V8 results are reported separately,not equated.
"""
import argparse,datetime,hashlib,json,math,pathlib,subprocess,sys
ROOT=pathlib.Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT))
p=argparse.ArgumentParser();p.add_argument('--sam-python');p.add_argument('--ssc-case',type=int);p.add_argument('--output');args=p.parse_args()
CASES=[dict(irradiance=100.,capacityKw=10.,ratio=1.2),dict(irradiance=800.,capacityKw=10.,ratio=1.2),dict(irradiance=1200.,capacityKw=20.,ratio=1.8)]
def digest(x):return hashlib.sha256(json.dumps(x,sort_keys=True,separators=(',',':'),allow_nan=False).encode()).hexdigest()
def dates():return [datetime.datetime(2025,1,1,tzinfo=datetime.timezone.utc)+datetime.timedelta(hours=i,minutes=30) for i in range(8760)]
if args.ssc_case is not None:
 import PySAM,PySAM.PySSC,PySAM.Pvwattsv5,PySAM.Pvwattsv8
 from importlib.metadata import version
 assert version('NREL-PySAM')=='7.1.0';assert PySAM.PySSC.PySSC().version()==303
 c=CASES[args.ssc_case];d=dates();g=[c['irradiance'] if 9<=t.hour<=15 else 0. for t in d]
 resource=dict(lat=0,lon=0,tz=0,elev=0,year=[t.year for t in d],month=[t.month for t in d],day=[t.day for t in d],hour=[t.hour for t in d],minute=[t.minute for t in d],dn=[0.]*8760,df=g,gh=g,tdry=[25.]*8760,wspd=[2.]*8760)
 design=dict(system_capacity=c['capacityKw'],module_type=0,dc_ac_ratio=c['ratio'],inv_eff=96,losses=0,array_type=0,tilt=0,azimuth=180,gcr=.4)
 outputs={};effectiveInputs={}
 for name,module in [('v5',PySAM.Pvwattsv5),('v8',PySAM.Pvwattsv8)]:
  m=module.new() if name=='v5' else module.default('PVWattsNone')
  m.SolarResource.solar_resource_data=resource;m.SystemDesign.assign(design);m.AdjustmentFactors.adjust_constant=0;m.execute()
  o=m.Outputs.export();outputs[name]={k:o[k] for k in ['ac','dc','poa','tcell','ac_annual']}
  effectiveInputs[name]={k:v for k,v in m.export().items() if k!='Outputs'}
 lib=pathlib.Path(PySAM.PySSC.PySSC().pdll._name)
 json.dump(dict(case=c,design=design,resource=resource,effectiveInputs=effectiveInputs,outputs=outputs,engine=dict(pysam=PySAM.__version__,ssc=303,librarySha256=hashlib.sha256(lib.read_bytes()).hexdigest())),sys.stdout,allow_nan=False);sys.exit(0)
assert args.sam_python,'Explicit isolated --sam-python interpreter required'
from services.pvlib_study.worker import run_study
rows=[]
for index,c in enumerate(CASES):
 raw=subprocess.check_output([args.sam_python,str(pathlib.Path(__file__).resolve()),'--ssc-case',str(index)],text=True,timeout=120);ssc=json.loads(raw);o=ssc['outputs']['v5'];d=dates();ends=[(t+datetime.timedelta(minutes=30)).isoformat() for t in d]
 req=json.loads((ROOT/'services/pvlib_study/tests/synthetic-study.json').read_text());req['label']='SYNTHETIC actual SSC electrical-boundary comparison;not field weather';req['site']=dict(latitude=0,longitude=0,altitudeM=0,timezone='UTC')
 req['parameterProvenance']=dict(quality='assumed',source='SSC V5 standard module and inverter constants,synthetic array,not manufacturer data')
 s=req['system'];s.update(surfaceTiltDeg=0,surfaceAzimuthDeg=180,albedo=.2,arrayPdc0W=c['capacityKw']*1000,gammaPdcPerC=-.0047,inverterPdc0W=c['capacityKw']*1000/c['ratio']/.96,inverterEtaNom=.96,inverterEtaRef=.9637,iamB=0,additionalDcLossPct=0)
 r=ssc['resource'];req['weather'].update(source='SYNTHETIC diffuse-only,horizontal,UTC midpoint-aligned8760hour weather,also passed unchanged to compiled SSC',quality='assumed',records=[dict(timestamp=t,ghiWm2=r['gh'][i],dniWm2=0,dhiWm2=r['df'][i],tempAirC=25,windSpeedMs=2) for i,t in enumerate(ends)])
 native=run_study(req)
 s['cellTemperatureSchedule']=dict(source='Actual SSC V5 Fuentes output;externally supplied electrical-boundary condition,not measured cell temperature',quality='assumed',records=[dict(timestamp=t,cellTemperatureC=o['tcell'][i]) for i,t in enumerate(ends)])
 matched=run_study(req);assert len(matched['samples'])==8760
 maxima=dict(dcW=0.,acW=0.,poaGlobalWm2=0.);failures=[]
 # Comparator declared in advance:1e-5W absolute+1e-9relative per power
 # value;numerical compiled-vs-Python agreement only,not field accuracy.
 for i,sample in enumerate(matched['samples']):
  for quantity,key in [('dcW','dc'),('acW','ac'),('poaGlobalWm2','poa')]:
   expected=o[key][i];actual=sample[quantity];delta=abs(actual-expected);maxima[quantity]=max(maxima[quantity],delta)
   if not math.isfinite(delta) or delta>1e-5+1e-9*abs(expected):failures.append(dict(index=i,quantity=quantity,expected=expected,actual=actual))
 clipped=sum(a>=c['capacityKw']*1000/c['ratio']-1e-6 for a in o['ac']);assert any(a==0 for a in o['ac']);assert any(a>0 for a in o['ac'])
 rows.append(dict(case=c,engine=ssc['engine'],sscInputsSha256=digest(ssc['effectiveInputs']),sscEffectiveSettings={model:{k:v for k,v in settings.items() if k!='SolarResource'} for model,settings in ssc['effectiveInputs'].items()},appRequestSha256=digest(req),sscOutputsSha256=digest(ssc['outputs']),appOutputsSha256=digest(matched),sampleCount=8760,clippedSamples=clipped,maxAbsoluteDifferences=maxima,failures=failures,sscV5AnnualAcWh=o['ac_annual']*1000,matchedAppAnnualAcWh=matched['summary']['acWh'],nativeAppSAPMAnnualAcWh=native['summary']['acWh'],sscV8AnnualAcWh=ssc['outputs']['v8']['ac_annual']*1000,nativeDifferenceQualification='Different module/temperature models;diagnostic differences NOT automatic defects or v8 equivalence'))
result=dict(scope=__doc__,source='https://github.com/NatLabRockies/ssc/blob/586c88cd7ccbc189097dc8db00e4351358223238/ssc/cmod_pvwattsv5.cpp',caseCount=len(rows),rows=rows,commercialDesktopExecution=False,fieldValidation=False,automaticAdoption=False)
if args.output:pathlib.Path(args.output).write_text(json.dumps(result,indent=2)+'\n')
assert all(not r['failures'] for r in rows),'Matched electrical-boundary comparison failed;inspect report,do not tune tolerances'
assert rows[-1]['clippedSamples']>0,'High-loading case must exercise clipping'
print('PASS actual compiled SSC303/PySAM7.1.0:3x8760electrical-boundary samples,night/part-load/clipping,matched V5power;V8/native thermal differences separately reported. Not desktop/field validation.')
