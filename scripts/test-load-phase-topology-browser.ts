import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
const script=await build({stdin:{contents:`import React from 'react';import {createRoot} from 'react-dom/client';import {LoadProfilingTab} from './src/components/LoadProfilingTab';import {analyzeLoadProfile} from './src/engine/loadProfiles';import {evaluateInverterClustering} from './src/engine/inverterClustering';
const lang=new URLSearchParams(location.search).get('lang')||'fa';
const one={id:'a',name:'A',category:'other',ratedWatts:1000,surgeMultiplier:1,quantity:1,dayHours:2,nightHours:1,isDc:false,phaseAssignment:'L3'};
function Fixture(){const [loads,setLoads]=React.useState([one,{...one,id:'b',name:'B',ratedWatts:2000,phaseAssignment:'auto'}]);const result=analyzeLoadProfile(loads);const cluster=evaluateInverterClustering(result.acGoverningContinuousWatts,result.acGoverningSurgeWatts,5,500,result.hasThreePhaseAcLoad?'three':'single',false,result.maxPhaseLoadWatts);return <><LoadProfilingTab loads={loads} onLoadsChange={setLoads} analysisResult={result} lang={lang}/><pre data-testid="phase-downstream">{JSON.stringify({phase:cluster.acPhaseType,energy:result.totalDailyEnergyWh,maxLeg:result.maxPhaseLoadWatts,watts:result.phaseLegWatts})}</pre></>;}createRoot(document.getElementById('root')).render(<Fixture/>);`,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',format:'esm'});
const server=createServer((req,res)=>{if(req.url==='/fixture.js'){res.setHeader('Content-Type','text/javascript');res.end(script.outputFiles[0].contents);}else{res.setHeader('Content-Type','text/html');res.end('<div id="root"></div><script type="module" src="/fixture.js"></script>');}});
await new Promise<void>(r=>server.listen(0,'0.0.0.0',r));const address=server.address();assert.ok(address&&typeof address!=='string');
let browser:Awaited<ReturnType<typeof chromium.launch>>|undefined;
try{
 process.env.AWS_EXECUTION_ENV??='AWS_Lambda_nodejs20.x';
 browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE_PATH??await(await import('@sparticuz/chromium')).default.executablePath(),args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage();const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 for(const lang of ['fa','en']){
  await page.goto(`http://127.0.0.1:${address.port}/?lang=${lang}`);
  const summary=page.getByTestId('load-phase-summary');await summary.waitFor();
  assert.ok((await page.getByTestId('load-supply-phase').innerText()).includes(lang==='fa'?'تک‌فاز':'Single-phase'));
  assert.equal(await page.getByTestId('load-phase-summary-L2').count(),0);assert.equal(await page.getByTestId('load-phase-summary-L3').count(),0);
  assert.equal(await page.getByTestId('load-leg-a').isDisabled(),true);assert.equal(await page.getByTestId('load-leg-a').inputValue(),'L1');
  assert.ok((await summary.innerText()).includes(lang==='fa'?'موضوعیت ندارد':'Not applicable'));
  const read=async()=>JSON.parse(await page.getByTestId('phase-downstream').innerText());assert.deepEqual((await read()).watts,{L1:3000,L2:0,L3:0});
  await page.getByTestId('load-phase-a').selectOption('three');
  await page.getByTestId('load-phase-summary-L3').waitFor();
  assert.equal((await read()).phase,'three');assert.equal((await read()).energy,9000);
  assert.equal(await page.getByTestId('load-leg-b').isEnabled(),true);
  await page.getByTestId('load-leg-b').selectOption('L2');
  assert.ok((await read()).watts.L2>2000);
  await page.getByTestId('load-phase-a').selectOption('single');
  await page.getByTestId('load-phase-summary-L2').waitFor({state:'detached'});
  const result=await read();assert.equal(result.phase,'single');assert.equal(result.energy,9000);assert.equal(result.maxLeg,3000);assert.deepEqual(result.watts,{L1:3000,L2:0,L3:0});
 }
 assert.deepEqual(errors,[]);console.log('PASS actual React/Chromium fa/en: single -> mixed three-phase -> single, effective leg controls, unchanged energy and downstream inverter phase');
}finally{await browser?.close();await new Promise<void>(r=>server.close(()=>r()));}
