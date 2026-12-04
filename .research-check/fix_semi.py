p = 'src/server/researchApi.ts'
src = open(p, encoding='utf-8').read()
broken = 'operations:[...allResearchOperations]})' + chr(10) + " router.post('/run'"
fixed = 'operations:[...allResearchOperations]});' + chr(10) + " router.post('/run'"
assert broken in src, 'pattern not found'
src = src.replace(broken, fixed)
open(p, 'w', encoding='utf-8').write(src)
print('semicolon added')
