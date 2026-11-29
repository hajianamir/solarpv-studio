import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
const bundle = await build({ stdin: { contents: `import React from 'react'; import {createRoot} from 'react-dom/client'; import {FinancialEnergyQuantiles} from './src/components/FinancialEnergyQuantiles'; import {FinancialMetricQuantiles} from './src/components/FinancialMetricQuantiles'; import {FinancialTab} from './src/components/FinancialTab'; import {StructuralFoundationTab} from './src/components/StructuralFoundationTab'; import {performFinancialAnalysis,DEFAULT_FINANCIAL_PRICING} from './src/engine/financialEngine';
const params=new URLSearchParams(location.search); const energy={p10:params.has('invalid')?-1:70,p50:100,p90:130,nominal:100,mean:105,stdDev:20,relativeSpreadPercent:60,unit:'MWh'};
const root=createRoot(document.getElementById('root'));
function Full(){const [pricing,setPricing]=React.useState(DEFAULT_FINANCIAL_PRICING);return React.createElement(FinancialTab,{financial:{...performFinancialAnalysis(1000,0,1000,params.has('tiny')?1e-9:1800000,pricing),...(params.has('unrounded')?{annualEnergyYieldKwh:1e-9}:{})},pricing,onPricingChange:setPricing,lang:params.get('lang')||'en'});}
function renderFixture(traceId='SYNTHETIC-browser'){
const metric=params.get('metric');root.render(params.has('structural')?React.createElement(StructuralFoundationTab,{siteOverrides:{distanceToCoastKm:.5,...(params.has('groundwater')?{groundwaterDepthM:Number(params.get('groundwater'))}:{})},lang:params.get('lang')||'en'}):params.has('full')?React.createElement(Full):metric?React.createElement(FinancialMetricQuantiles,{metric,value:metric==='lcoe'?{...energy,p10:130,p90:70,unit:'$/MWh'}:{...energy,unit:'USD'},traceId,lang:'en',children:'LEGACY'}):React.createElement(FinancialEnergyQuantiles,{energy:{...energy},traceId,lang:params.get('lang')||'en'}));}
window.replaceFixture=()=>renderFixture('NEW-RESULT');renderFixture();`, resolveDir: process.cwd(), loader: 'tsx' }, bundle: true, write: false, format: 'esm', platform: 'browser' });
const workerBundle = await build({entryPoints:['src/studies/financialUq.worker.ts'],bundle:true,write:false,format:'esm',platform:'browser'});
const server = createServer(async (req, res) => {
  if (req.url === '/financialUq.worker.ts') { res.setHeader('Content-Type','text/javascript'); res.end(workerBundle.outputFiles[0].contents); return; }
  if (req.url === '/fixture.js') { res.setHeader('Content-Type', 'text/javascript'); res.end(bundle.outputFiles[0].contents); }
  else if (req.url?.endsWith('DejaVuSans.ttf')) { res.end(await readFile('src/assets/fonts/DejaVuSans.ttf')); }
  else { res.setHeader('Content-Type', 'text/html'); res.end('<div id="root"></div><script type="module" src="/fixture.js"></script>'); }
});
await new Promise<void>(resolve => server.listen(0, '0.0.0.0', resolve));
const address = server.address(); assert.ok(address && typeof address !== 'string');
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  process.env.AWS_EXECUTION_ENV ??= 'AWS_Lambda_nodejs20.x';
  const executablePath = process.env.BROWSER_EXECUTABLE_PATH ?? (process.platform==='linux'?await (await import('@sparticuz/chromium')).default.executablePath():undefined);
  browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ acceptDownloads: true });
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  const base = `http://127.0.0.1:${address.port}`;
  for (const lang of ['en', 'fa']) {
    await page.goto(`${base}/?lang=${lang}`);
    const flag = page.getByTestId('uq-explicit-flag'); await flag.waitFor();
    assert.equal(await flag.isChecked(), true); await flag.uncheck();
    assert.ok((await page.getByTestId('financial-energy-quantiles').innerText()).includes('P10: 70 | P90: 130'));
    await flag.check();
    assert.ok((await page.getByTestId('uq-explicit-result').innerText()).includes('P10: 130 | P50: 100 | P90: 70 MWh'));
    const waiting = page.waitForEvent('download');
    await page.getByRole('button').click();
    const download = await waiting;
    assert.equal(download.suggestedFilename(), 'financial-energy-quantiles.pdf');
    const path = await download.path(); assert.ok(path);
    assert.equal((await readFile(path)).subarray(0, 5).toString(), '%PDF-');
    await flag.uncheck(); assert.equal(await page.getByTestId('uq-explicit-result').count(), 0);
  }
  await page.goto(`${base}/?invalid=1`); await page.getByTestId('uq-explicit-flag').check();
  assert.ok((await page.getByRole('alert').innerText()).includes('Invalid quantiles'));
  assert.equal(await page.getByRole('button').count(), 0);
  // Bundled font failure must be visible and retryable, not a success download.
  await page.goto(base); await page.getByTestId('uq-explicit-flag').check();
  await page.route('**/DejaVuSans.ttf', route => route.fulfill({ status: 503, body: 'unavailable' }));
  await page.getByRole('button').click(); await page.getByRole('alert').waitFor();
  assert.ok((await page.getByRole('alert').innerText()).includes('PDF export failed'));
  assert.equal(await page.getByRole('button').isEnabled(), true);
  await page.unroute('**/DejaVuSans.ttf');
  // In-flight export belongs to its result: replacing props on the SAME component must cancel it.
  for(const metric of ['energy','lcoe','npv']){
    await page.goto(metric==='energy'?base:`${base}/?metric=${metric}`);
    await page.getByTestId(metric==='energy'?'uq-explicit-flag':`uq-${metric}-flag`).check();
    let release!:()=>void;let requested!:()=>void;
    const blocked=new Promise<void>(resolve=>release=resolve),seen=new Promise<void>(resolve=>requested=resolve);
    await page.route('**/DejaVuSans.ttf',async route=>{requested();await blocked;await route.continue();});
    await page.getByRole('button').click();await seen;
    await page.evaluate(()=>{(window as any).replaceFixture();});
    await page.getByText(/NEW-RESULT/).waitFor();
    const staleDownload=page.waitForEvent('download',{timeout:1500}).then(()=>true,()=>false);
    release();assert.equal(await staleDownload,false,'stale PDF downloaded after result replacement');
    await page.unroute('**/DejaVuSans.ttf');
    const fresh=page.waitForEvent('download');await page.getByRole('button').click();await fresh;
  }
  // Real FinancialTab and actual legacy engine, not a hand-made unit fixture.
  await page.goto(`${base}/?full=1`);
  await page.getByRole('button', {name:'Run LHS UQ Simulation',exact:true}).click();
  await page.getByTestId('uq-explicit-flag').check();
  assert.ok((await page.getByTestId('uq-explicit-result').innerText()).includes('MWh/year'));
  for (const metric of ['lcoe','npv']) {
    const flag=page.getByTestId(`uq-${metric}-flag`);
    assert.equal(await flag.isChecked(),true); await flag.uncheck(); await flag.check();
    const panel=page.getByTestId(`financial-${metric}-quantiles`);
    assert.ok((await panel.innerText()).includes(metric==='lcoe'?'Adverse: higher cost, q90':'Adverse: lower NPV, q10'));
    const waiting=page.waitForEvent('download');await panel.getByRole('button').click();
    assert.equal((await waiting).suggestedFilename(),`financial-${metric}-quantiles.pdf`);
    await flag.uncheck();assert.equal(await page.getByTestId(`uq-${metric}-result`).count(),0);
  }
  const pricingInput = page.locator('input[type="number"]').first();
  await pricingInput.fill('0.31'); await pricingInput.blur();
  await page.getByTestId('financial-energy-quantiles').waitFor({state:'hidden'});
  // Actual React -> real browser Worker -> runner -> UI. The canonical
  // financial display rounds tiny energy to zero and disables this button.
  // Also exercise an explicitly supplied unrounded positive prop: the worker
  // API permits it, and it must not become a successful zero distribution.
  // A positive but unresolved generation denominator is an explicit failure,
  // never a successful $0/MWh distribution or exportable partial result.
  for (const lang of ['en','fa']) {
    await page.goto(`${base}/?full=1&tiny=1&lang=${lang}`);
    assert.equal(await page.getByTestId('uq-run').isDisabled(),true);
    await page.goto(`${base}/?full=1&tiny=1&unrounded=1&lang=${lang}`);
    await page.getByTestId('uq-run').click();
    const alert=page.getByTestId('uq-worker-error'); await alert.waitFor();
    assert.ok((await alert.innerText()).includes(lang==='en'?'LCOE is undefined':'تعریف نشده'));
    assert.equal(await page.getByTestId('financial-uq-result').count(),0);
    assert.equal(await page.getByTestId('financial-lcoe-quantiles').count(),0);
    assert.equal(await page.getByTestId('uq-run').isEnabled(),true);
  }
  // Actual structural screen: both automatic distance and every manual band
  // must withhold protective specifications in both supported languages.
  for (const lang of ['en','fa']) {
    await page.goto(`${base}/?structural=1&lang=${lang}`);
    const withheld=page.getByTestId('corrosion-design-withheld'); await withheld.waitFor();
    assert.ok((await withheld.innerText()).includes(lang==='en'?'Not assessed':'ارزیابی نشده'));
    const drainage=page.getByTestId('drainage-screen');
    await drainage.waitFor();
    assert.ok((await page.getByTestId('drainage-provenance').innerText()).includes('default_assumption'));
    assert.ok(!(await drainage.innerText()).includes('no heavy civil ditching required'));
    const groundwater=page.locator('#struct-groundwater-depth');
    const guidance=page.getByTestId('groundwater-input-guidance');
    assert.equal(await groundwater.inputValue(),'');
    assert.equal(await groundwater.getAttribute('placeholder'),lang==='en'?'Unknown':'نامشخص');
    assert.ok((await guidance.innerText()).includes(lang==='en'?'Unknown groundwater depth':'عمق آب زیرزمینی نامشخص'));
    // Inspect the adjacent helper, not only the separate scenario container.
    for(const depth of ['1','5','']) {
      await groundwater.fill(depth);
      const text=await guidance.innerText();
      assert.ok(text.includes(depth===''?(lang==='en'?'Unknown groundwater depth':'عمق آب زیرزمینی نامشخص'):(lang==='en'?'Supplied groundwater depth is unverified':'عمق آب زیرزمینی ارائه‌شده تأیید نشده')));
      assert.ok(!text.includes('safe for driven piles'));assert.ok(!text.includes('ایمن برای کوبش شمع'));
      assert.ok(text.includes(lang==='en'?'Pile suitability and safety':'مناسب بودن و ایمنی شمع'));
    }
    await groundwater.fill('1');
    assert.ok(!(await drainage.innerText()).includes('15-20%'));
    await page.waitForFunction(()=>document.querySelector('[data-testid="drainage-provenance"]')?.textContent?.includes('supplied_unverified'));
    await page.locator('#struct-distance-coastline').fill('-1');
    await page.getByTestId('coastline-input-error').waitFor();
    assert.equal(await page.getByTestId('drainage-screen').count(),0);
    await page.locator('#struct-distance-coastline').fill('0.5');
    await withheld.waitFor();
    for (const band of ['C1','C2','C3','C4','C5','auto']) {
      await page.locator('#struct-corrosion-category').selectOption(band);
      await withheld.waitFor();
      assert.ok((await withheld.innerText()).includes('ISO 1461'));
      const text=await page.locator('body').innerText();
      assert.ok(!text.includes('mandatory'));
      assert.ok(!text.includes('C5-M'));
      assert.ok(!text.includes('Protective Coating & Fasteners Specification:'));
      assert.ok(!text.includes('µm'));
    }
  }
  for(const lang of ['en','fa']) {
    await page.goto(`${base}/?structural=1&groundwater=5&lang=${lang}`);
    const field=page.locator('#struct-groundwater-depth'),helper=page.getByTestId('groundwater-input-guidance');
    assert.equal(await field.inputValue(),'5');
    assert.ok((await helper.innerText()).includes(lang==='en'?'Supplied groundwater depth is unverified':'عمق آب زیرزمینی ارائه‌شده تأیید نشده'));
    await field.fill('');
    assert.ok((await helper.innerText()).includes(lang==='en'?'Unknown groundwater depth':'عمق آب زیرزمینی نامشخص'));
    assert.ok(!(await page.locator('body').innerText()).includes('safe for driven piles'));
    assert.ok(!(await page.locator('body').innerText()).includes('ایمن برای کوبش شمع'));
  }
  assert.deepEqual(errors, []);
  console.log('PASS Chromium: adjacent groundwater helper missing/supplied/shallow/deep/cleared states fa/en with no pile-safety assertions; UQ quantiles/PDF regression, canonical tiny-energy disabled, unrounded positive worker failure/no distribution fa/en, structural protective design withheld in automatic/all manual bands fa/en');
} finally { await browser?.close(); await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
