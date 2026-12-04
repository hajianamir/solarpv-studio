import os
# R16 references - confirm each exists
refs = ['services/pvlib_research/gsa.py','services/pvlib_research/portfolio.py','src/components/ResearchEditor.tsx','scripts/test_numerical_primitives.py','scripts/test_gsa_wiring.py']
for p in refs: print(('OK  ' if os.path.exists(p) else 'MISS'), p)
# path regex: ^(src|services|scripts)\/[\w./-]+$ and no '..'
import re
pat = re.compile(r'^(src|services|scripts)\/[\w./-]+$')
bad = [p for p in refs if not pat.match(p) or '..' in p]
print('paths failing regex/no-dotdot:', bad)
