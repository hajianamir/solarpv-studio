"""Independent SciPy ppf samples; no application imports/outputs as targets.
Run with scipy==1.17.1; regeneration is deliberate, not part of test execution.
"""
import json,pathlib,scipy,numpy as np
from scipy.stats import norm
assert scipy.__version__=='1.17.1'
tails=np.geomspace(1e-15,.02425,1000)
runtime=np.linspace(1e-5,1-1e-5,1001)
ps=sorted(set(map(float,np.concatenate([tails,1-tails,np.linspace(.02425,.97575,1001),runtime,[2.7958207475799766e-14,.02425-1e-12,.02425,.02425+1e-12,.97575-1e-12,.97575,.97575+1e-12]]))))
result=dict(source='scipy.stats.norm.ppf',scipy=scipy.__version__,numpy=np.__version__,domain=[min(ps),max(ps)],absoluteTestBudget=1e-8,qualification='Sampled implementation comparison,not a global error proof or field/finance validation',rows=[[p,float(norm.ppf(p))] for p in ps])
pathlib.Path(__file__).with_name('inverse-normal-scipy.json').write_text(json.dumps(result,indent=2)+'\n')
print('Generated',len(ps),'independent ppf targets')
