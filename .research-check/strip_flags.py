import re
p = 'src/server/researchApi.ts'
src = open(p, encoding='utf-8').read()
lines = src.split('\n')
# find the flag block: lines starting with '  if(' that reference _ENABLED and return 503
start = None; end = None
for i, l in enumerate(lines):
    if l.startswith("  if((batteryProtocolOperations") and '_ENABLED' in l:
        start = i
    if start is not None and l.startswith("  if(([") and 'PORTFOLIO_ANALYTICS_ENABLED' in l:
        end = i
        break
assert start is not None and end is not None, (start, end)
print('flag block lines %d..%d (%d lines)' % (start+1, end+1, end-start+1))
repl = ["  // Per-operation enable flags REMOVED per owner decision: all research operations run",
        "  // without env-flag gating. The per-op imports above are retained (referenced by the",
        "  // reference-runtime check in ResearchExecutor)."]
lines[start:end+1] = repl
open(p, 'w', encoding='utf-8').write('\n'.join(lines))
print('done, new line count', len(lines))
