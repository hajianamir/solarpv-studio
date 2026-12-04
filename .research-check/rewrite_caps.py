import re
p = 'src/server/researchApi.ts'
src = open(p, encoding='utf-8').read()
# The /capabilities route is one long line starting with ' router.get(\'/capabilities\''
lines = src.split('\n')
start = next(i for i, l in enumerate(lines) if l.startswith(" router.get('/capabilities'"))
print('capabilities route at line', start+1, 'length', len(lines[start]))
new = (" router.get('/capabilities',(_req,res)=>res.json({authenticationConfigured:true,enabled:true,"
       "runtimeStatus:'not_probed',batteryProtocolEnabled:true,intervalCalibrationEnabled:true,"
       "pvtPemCouplingEnabled:true,materialInventoryEnabled:true,incoherentOpticsEnabled:true,"
       "spatialResearchEnabled:true,appliedResearchEnabled:true,referenceModelsEnabled:true,"
       "scienceCEnabled:true,scienceDEnabled:true,scienceBEnabled:true,"
       "operations:[...allResearchOperations]})",)
lines[start] = new[0]
open(p, 'w', encoding='utf-8').write('\n'.join(lines))
print('done')
