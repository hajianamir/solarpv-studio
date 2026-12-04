p = 'src/server/researchApi.ts'
src = open(p, encoding='utf-8').read()
src = src.replace('operations:[...allResearchOperations]});;', 'operations:[...allResearchOperations]});')
open(p, 'w', encoding='utf-8').write(src)
print('double semicolon fixed')
