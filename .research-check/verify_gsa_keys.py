import sys, json
sys.path.insert(0, '.')
from services.pvlib_research.portfolio import project_uq
p = json.load(open('docs/examples/portfolio/uq.synthetic.json'))['plan']
o = project_uq(p)
out = o['output']
print('top-level keys:', sorted(out.keys()))
# find the ishigami block
for k in sorted(out.keys()):
    v = out[k]
    if isinstance(v, dict) and ('s1' in v or 'S1' in v or 'S1CI95' in v):
        print('GSA block key:', k, '-> sub-keys:', sorted(v.keys()))
        print('  s1:', [round(x,3) for x in v.get('s1', v.get('S1',[]))])
        print('  st:', [round(x,3) for x in v.get('st', v.get('ST',[]))])
        break
