"""Fresh bounded independent component corpus,pvlib0.13.1;no app imports.
Solar: geometric SPA,not refracted/apparent;sea level,delta_t67s. Diode:
explicit synthetic circuit,DeSoto translation and pvlib LambertW solution.
Not manufacturer fitting,commercial-tool execution,field or standards validation.
"""
import json,itertools,sys
import pandas as pd,pvlib
assert pvlib.__version__=='0.13.1'
dates=pd.DatetimeIndex([f'{y}-{md}T{h}:00:00Z' for y in [2000,2026,2050] for md in ['03-20','06-21','09-22','12-21'] for h in ['00','06','12','18']])
solar=[]
for lat,lon in itertools.product([-90,-89.999,-66.5,-35,0,35,66.5,89.999,90],[-180,-73.99,0,51.39,180]):
 frame=pvlib.solarposition.spa_python(dates,lat,lon,altitude=0,pressure=101325,temperature=12,delta_t=67)
 for stamp,(_,row) in zip(dates,frame.iterrows()):solar.append(dict(inputs=[lat,lon,stamp.timestamp()],zenithDeg=row.zenith,azimuthDeg=row.azimuth))
diode=[]
for g,t,n,rs in itertools.product([50,200,1000,1400],[-20,25,60,85],[1,20,100],[0,.3]):
 r=dict(basis='per_module_stc',photocurrentA=10.,saturationCurrentA=1e-9,seriesResistanceOhm=rs,shuntResistanceOhm=500.,diodeFactorV=1.7,alphaScAperC=.0045,referenceCellTempC=25,referenceIrradianceWm2=1000,bandgapEv=1.121,bandgapTemperatureCoefficientPerK=-.0002677,provenance=dict(source='Explicit synthetic circuit for independent numerical comparison,not manufacturer data',recordId='full-review-component-oracle'))
 pars=pvlib.pvsystem.calcparams_desoto(g,t,r['alphaScAperC'],r['diodeFactorV'],r['photocurrentA'],r['saturationCurrentA'],r['shuntResistanceOhm'],rs,EgRef=1.121,dEgdT=-.0002677)
 il,io,s,sh,a=map(float,pars);result=pvlib.pvsystem.singlediode(il,io,s*n,sh*n,a*n,method='lambertw')
 diode.append(dict(inputs=dict(modelPolicy='desoto_reference_bounded_v1',reference=r,conditions=dict(effectiveIrradianceWm2=g,cellTempC=t,seriesModules=n),iterationLimit=128),expected={k:float(result[j]) for k,j in [('voc','v_oc'),('isc','i_sc'),('vmp','v_mp'),('imp','i_mp'),('pmp','p_mp')]}))
json.dump(dict(referenceVersion=pvlib.__version__,scope=__doc__,solar=solar,diode=diode),sys.stdout,indent=2,allow_nan=False)
