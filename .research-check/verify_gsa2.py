import sys, json
sys.path.insert(0, '.')
from services.pvlib_research.portfolio import project_uq
p = json.load(open('docs/examples/portfolio/uq.synthetic.json'))['plan']
o = project_uq(p)
ish = o['output']['ishigami']
print('ishigami keys:', sorted(ish.keys()))
print('S1:', [round(x,3) for x in ish.get('S1',[])] or [round(x,3) for x in ish.get('s1',[])])
print('ST:', [round(x,3) for x in ish.get('ST',[])] or [round(x,3) for x in ish.get('st',[])])
print('samples:', ish.get('samples'), 'replicates:', ish.get('bootstrapReplicates'))
print('ciMethod:', str(ish.get('ciMethod',''))[:60])
print('variance recon ok:', abs(o['output']['nested']['totalKwh2']-o['output']['nested']['withinKwh2']-o['output']['nested']['betweenKwh2']) < 1e-6)
print('approval:', o['projectApproval'], 'status:', o['status'])
