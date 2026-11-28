// Adapted from the supplied independent audit witness; assert the corrected result.
import assert from 'node:assert/strict';
import {preview} from 'vite';
import {chromium} from 'playwright-core';
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}});
let browser:Awaited<ReturnType<typeof chromium.launch>>|undefined;
try {
 let executablePath:string|undefined;
 if(process.platform==='linux'){
  process.env.AWS_EXECUTION_ENV??='AWS_Lambda_nodejs20.x';
  executablePath=await(await import('@sparticuz/chromium')).default.executablePath();
 }
 browser=await chromium.launch({headless:true,executablePath,args:['--no-sandbox','--disable-dev-shm-usage']});
 const addr=server.httpServer.address();assert.ok(addr&&typeof addr==='object');
 const page=await browser.newPage({viewport:{width:1536,height:1024},serviceWorkers:'block'});
 await page.route('https://**/*',r=>r.abort());
 await page.goto(`http://127.0.0.1:${addr.port}`);
 await page.getByRole('button',{name:'EN',exact:true}).click();
 await page.getByTestId('workflow-tab-climate').locator(':visible').first().click();
 await page.getByRole('button',{name:'Edit Climate Parameters'}).click();
 await page.locator('#climate-latitude-input').fill('35');
 await page.locator('#climate-longitude-input').fill('51');
 await page.getByRole('button',{name:'Apply Custom Parameters'}).click();
 const energy=[],steps=[];
 for(let i=0;i<8760;i++){
  const timestamp=new Date(Date.UTC(2025,0,1)+(i+1)*3600000).toISOString();
  energy.push({timestamp,cleanDcEnergyWh:100});
  steps.push({timestamp,rainfallMm:i===0?.3:i===1?.5:0});
 }
 const data={schemaVersion:1,year:2025,site:{latitude:35,longitude:51},energyQuality:'assumed',
  energySource:'Synthetic hourly annual test; no actual site measurements',energy,
  soiling:{timezone:'UTC',weatherQuality:'assumed',parameterQuality:'assumed',
   parameters:{cleaningThresholdMm:0,lossRatePerDay:.024,gracePeriodDays:.04,maxLossFraction:.9,initialLossFraction:.1,rainAccumulationHours:1},manualWashTimestamps:[],steps}};
 await page.getByLabel('Import reference annual JSON',{exact:true}).setInputFiles({name:'annual-synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 const status=page.getByRole('region',{name:'Reference loss status'});
 await status.filter({hasText:'computed'}).waitFor({timeout:30000});
 const result=await status.innerText();
 const match=result.match(/Soiling \/ Snow loss \(%\): ([\d.]+) \/ screening/);assert.ok(match,result);
 // Independent pvlib/hand sequence target; percentage-point budget for annual summation.
 assert.ok(Math.abs(Number(match[1])-85.36130136986304)<1e-9,result);
 assert.match(await status.getByTestId('kimber-policy-disclosure').innerText(),/not historical output replay/);
 await status.locator('summary').click();
 const metadata=JSON.parse(await status.locator('pre').innerText());
 assert.equal(metadata.soiling.modelVersion,'2.0.0');
 assert.equal(metadata.soiling.algorithmPolicy,'exact-binary64-rain-window-v1');
 assert.match(metadata.soiling.replayPolicy,/not historical-output replay/);
 await page.getByRole('button',{name:'فا',exact:true}).click();
 assert.match(await status.getByTestId('kimber-policy-disclosure').innerText(),/نه بازپخش خروجی تاریخی/);
 console.log(JSON.stringify({language:'en/fa',annualIntervals:8760,site:data.site,uiStatus:result,metadataPolicy:metadata.soiling.algorithmPolicy,
  independentPvlibSoilingPct:85.36130136986304,scope:'Synthetic extreme input, not field validation; production Chromium UI import.'}));
} finally {
 await browser?.close();
 await new Promise<void>((r,j)=>server.httpServer.close(e=>e?j(e):r()));
}
