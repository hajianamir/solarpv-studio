p = 'src/server/researchApi.ts'
src = open(p, encoding='utf-8').read()
# router.get( is still open: the route ends with });// but needs }));//
src = src.replace('operations:[...allResearchOperations]});', 'operations:[...allResearchOperations]}));')
open(p, 'w', encoding='utf-8').write(src)
print('closing paren added -> }));')
