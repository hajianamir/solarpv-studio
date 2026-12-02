import {spawnSync,execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const py=process.env.PVLIB_PYTHON??(process.platform==='win32'?'python':'python3');
const steps:[string,string[]][]=[
 [process.execPath,['scripts/ci-command.mjs','npm','run','verify:science-d']],
 [process.execPath,['node_modules/tsx/dist/cli.mjs','scripts/test-science-c.ts']],
 // Exercise later bounded C3 integrations explicitly; the original C kernels
 // cannot establish coverage of the standalone solver or one-way composition.
 [py,['-m','unittest','scripts.test_stefan_spatial','scripts.test_pvt_pem_coupling','-v']],
 [process.execPath,['node_modules/tsx/dist/cli.mjs','scripts/test-spatial.ts']],
 [process.execPath,['node_modules/tsx/dist/cli.mjs','scripts/test-coupling.ts']],
 [process.execPath,['scripts/ci-command.mjs','npx','eslint','--max-warnings=0','src/studies/scienceC.ts','src/studies/spatialResearch.ts','src/studies/pvtPemCoupling.ts','src/studies/researchApi.ts','src/server/researchApi.ts','src/components/ResearchEditor.tsx']],
 [process.execPath,['node_modules/tsx/dist/cli.mjs','scripts/test-science-c-browser.ts']],
 [process.execPath,['node_modules/tsx/dist/cli.mjs','scripts/test-spatial-browser.ts']],
 [process.execPath,['node_modules/tsx/dist/cli.mjs','scripts/test-coupling-browser.ts']],
 [process.execPath,['scripts/ci-command.mjs','git','diff','--check']],
];
const files=['vite.config.ts','package-lock.json','services/pvlib_study/requirements.txt','services/pvlib_research/requirements.txt','services/pvlib_research/requirements-science-b.txt','services/pvlib_research/stefan_spatial.py','services/pvlib_research/pvt_pem_coupling.py','src/studies/spatialResearch.ts','src/studies/pvtPemCoupling.ts','scripts/test_stefan_spatial.py','scripts/test_pvt_pem_coupling.py','scripts/test-spatial.ts','scripts/test-coupling.ts','scripts/test-spatial-browser.ts','scripts/test-coupling-browser.ts','docs/examples/stefan/request.json','docs/examples/stefan/paraffin.json','docs/examples/stefan/neumann-reference.json','docs/examples/science-c/coupled.request.json','scripts/test-financial-uq-e2e.ts','services/pvlib_research/science_c.py','services/pvlib_research/api_worker.py','src/studies/scienceC.ts','src/studies/researchApi.ts','src/server/researchApi.ts','src/components/ResearchEditor.tsx','src/capabilities/manifest.json','sdk/solarpv_sdk/__init__.py','scripts/test_science_c.py','scripts/test-science-c.ts','scripts/test-science-c-browser.ts','scripts/verify_science_c_kernels.py','scripts/verify-remaining.ts','docs/features/C1-C3-INTEGRATION.fa.md','docs/features/C1-C3-IMPLEMENTATION.fa.md','docs/features/C1-C3-SPEC.fa.md','docs/features/A1-D3-REMAINING.fa.md','docs/audit/D1-D3-GATE.json','docs/audit/C1-C3-KERNEL-GATE.json','docs/audit/B1-B3-GATE.json','package.json','.github/workflows/foundation-acceptance.yml',...['grid','agri','fpv','pem','pcm'].flatMap(n=>[`docs/examples/science-c/${n}.request.json`,`docs/examples/science-c/${n}.synthetic.json`])];
// Preserve selected source identity across the complete batch; nested generated receipts
// are expected to change and are separately hashed in the final receipt.
const hashFile=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
const sourceFiles=files.filter(p=>!p.startsWith('docs/audit/'));
const before=Object.fromEntries(sourceFiles.map(p=>[p,hashFile(p)]));
const verificationIdentity={
 head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
 worktreeStatus:execFileSync('git',['status','--porcelain'],{encoding:'utf8'}),
 node:process.version,platform:process.platform,
 python:execFileSync(py,['--version'],{encoding:'utf8'}).trim(),
 pythonPackages:JSON.parse(execFileSync(py,['-m','pip','list','--format=json'],{encoding:'utf8',maxBuffer:1024*1024})),
 qualification:'Executed working-source batch, not necessarily a clean committed HEAD; inspect worktreeStatus and fileSha256. No external engineering acceptance.',
};
const checks=[];
for(const [command,args] of steps){const r=spawnSync(command,args,{env:{...process.env,PVLIB_PYTHON:py,PYBAMM_DISABLE_TELEMETRY:'true',REAL_INTERNET:'false',VITE_REAL_INTERNET:'false'},encoding:'utf8',timeout:2000000,maxBuffer:32*1024*1024});const passed=r.status===0&&!r.error&&!r.signal;checks.push({command:[command,...args].join(' '),passed,exitCode:r.status,signal:r.signal});console.log(`${passed?'PASS':'FAIL'} ${args.join(' ')}`);if(!passed)console.error(r.stdout,r.stderr);}

const sourceStable=sourceFiles.every(p=>before[p]===hashFile(p));
const passed=checks.every(c=>c.passed)&&sourceStable,fileSha256=Object.fromEntries(files.map(p=>[p,hashFile(p)]));
console.log(`${sourceStable?'PASS':'FAIL'} aggregate source stability`);
const remainingSoftware={A1:'general nonlinear PV/LCOE UQ evaluator and legacy harmonization',A2:'full lifecycle/equipment sizing and operational product qualification',A3:'operational ingestion/event and calibrated individual RUL pipelines',B1:'general geometry/MC/spatial thermal and Radiance comparison',B2:'extended protocols/temporal refinement and mechanics; no runaway without data',B3:'broader incoherent/rough optics and independent technology EQE benchmark; coherent adapter separately gated',C1:'official rulepack registry and separate GFM dynamics',C2:'microclimate models and crop/reservoir holdout runner',C3:'two-way thermal feedback/preheating, instantaneous electrical feasibility, spatial Stefan coupling into PV-T/PEM, multidimensional convection and experimental device qualification; bounded standalone 1D solver integration and one-way interval-average composition are implemented and tested separately',D1:'broader degradation mechanisms and calibrated RUL intervals; selected Arrhenius adapter separately gated',D2:'site/versioned inventory reconciliation beyond separately gated selected PV ICE glass adapter',D3:'local calendar/DST and explicitly opt-in model/provider workflow'};
writeFileSync('docs/audit/A1-D3-REMAINING-GATE.json',JSON.stringify({schemaVersion:'remaining-software-gate-v1',verificationIdentity,sourceStable,runtimeTimestamp:new Date().toISOString(),softwareStatus:passed?'ready-for-review':'blocked',acceptedScope:'C1-C3 authenticated API/SDK/editor integration with independent witnesses and PCM monotonicity guard; bounded standalone 1D conduction-only Stefan integration and one-way interval-average PV-T/PCM-to-PEM composition; previous bounded regressions, not full A1-D3 completion',fullRoadmapStatus:'incomplete_software_and_external_evidence',allRemainingItemsCompleted:false,remainingSoftware,externalEvidenceRequired:['licensed independent SCADA and failure/censoring labels','equipment-specific thermal/electrochemical and optical reference benchmarks','official utility rulepacks and interconnection tests','crop/reservoir control holdouts','licensed technology-specific inventory and factors','model/provider licensing and data-egress policy before LLM'],flags:{deploymentDefault:'off',research:'PVLIB_RESEARCH_ENABLED',scienceC:'SCIENCE_C_ENABLED',spatial:'SPATIAL_RESEARCH_ENABLED',coupling:'PVT_PEM_COUPLING_ENABLED'},boundary:{automaticEnergyAdoption:false,financeMutation:false,projectApproval:'blocked',safetyApproval:'not_assessed'},checks,fileSha256},null,2)+'\n');process.exitCode=passed?0:1;
