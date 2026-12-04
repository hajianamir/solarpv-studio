p = 'src/server/researchApi.ts'
src = open(p, encoding='utf-8').read()
broken = 'operations:[...allResearchOperations]})'
fixed = 'operations:[...allResearchOperations]});'
assert broken in src
src = src.replace(broken, fixed)
open(p, 'w', encoding='utf-8').write(src)
print('fixed capabilities route to end with );')
