import { chromium } from 'playwright-core';
const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e.message)));
await page.goto('file:///C:/Users/IGISCO/Documents/GitHub/solarpv-studio/guidebook.html');
await page.waitForTimeout(400);
const navCount = await page.locator('#nav button').count();
const title = await page.locator('#pageTitle').textContent();
const cards = await page.locator('#content .card').count();
const formulas = await page.locator('#content .formula').count();
// switch tab
await page.locator('#nav button').nth(4).click();
await page.waitForTimeout(200);
const title2 = await page.locator('#pageTitle').textContent();
const cards2 = await page.locator('#content .card').count();
// switch language
await page.selectOption('#langSel','fa');
await page.waitForTimeout(200);
const title2fa = await page.locator('#pageTitle').textContent();
const dir = await page.getAttribute('body','dir');
// expand all
await page.locator('#expandBtn').click();
await page.waitForTimeout(300);
const sections = await page.locator('#content .tab-section').count();
console.log(JSON.stringify({ navCount, title, cards, formulas, title2, cards2, title2fa, dir, sections, errors }, null, 1));
await browser.close();