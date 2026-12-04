p = 'src/server/researchApi.ts'
src = open(p, encoding='utf-8').read()
# 1. add physicalOperations import next to the existing study imports
if "physicalOperations" not in src:
    src = src.replace(
        "import {intervalCalibrationOperations} from '../studies/intervalCalibration';",
        "import {intervalCalibrationOperations} from '../studies/intervalCalibration';\nimport {physicalOperations} from '../studies/physicalModels';",
    )
# 2. define allResearchOperations before createResearchRouter
const_block = (
    "// All research operations, always available (env-flag gating removed per owner decision).\n"
    "export const allResearchOperations=[...physicalOperations,...portfolioOperations,...advancedOperations,...survivalOperations,...scienceBOperations,...scienceCOperations,...scienceDOperations,...referenceOperations,...appliedOperations,...spatialOperations,...incoherentOperations,...materialInventoryOperations,...couplingOperations,...intervalCalibrationOperations,...batteryProtocolOperations];\n\n"
)
if "allResearchOperations=[" not in src:
    src = src.replace("export function createResearchRouter(", const_block + "export function createResearchRouter(")
open(p, 'w', encoding='utf-8').write(src)
print('done; physicalOperations imported:', 'physicalOperations' in src)
