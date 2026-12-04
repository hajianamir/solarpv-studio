import sys, json
sys.path.insert(0, '.')
from services.pvlib_research.portfolio import project_uq
p = json.load(open('docs/examples/portfolio/uq.synthetic.json'))['plan']
o = project_uq(p)
out = o['output']
print('operation:', o['operation'])
print('status:', o['status'], 'approval:', o['projectApproval'])
print('gsa S1:', [round(v,3) for v in out['ishigami']['s1']])
print('gsa ST:', [round(v,3) for v in out['ishigami']['st']])
print('s1ci[0]:', [round(v,3) for v in out['ishigami']['S1ci'][0]])
print('variance recon ok:', abs(out['nested']['totalKwh2']-out['nested']['withinKwh2']-out['nested']['betweenKwh2']) < 1e-6)
