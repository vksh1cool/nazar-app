// QA screenshots for the MapLibre map at 375 px. Usage: node shots.cjs <outDir> [step...]
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const path = require('path');

const out = process.argv[2];
const steps = process.argv.slice(3);
const URL = 'http://localhost:5317/';
const VNS = { latitude: 25.3176, longitude: 82.9739, accuracy: 15 };

async function page(browser, { night = false, height = 812, blockStyles = false } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 375, height },
    deviceScaleFactor: 2,
    geolocation: VNS,
    permissions: ['geolocation'],
    serviceWorkers: 'block',
  });
  await ctx.addInitScript((n) => {
    try { localStorage.setItem('nazar.mapTheme', n ? 'night' : 'day'); } catch (e) {}
    window.__watch = 0;
    const orig = navigator.geolocation.watchPosition.bind(navigator.geolocation);
    navigator.geolocation.watchPosition = (...a) => { window.__watch++; return orig(...a); };
  }, night);
  if (blockStyles) await ctx.route(/tiles\.openfreemap\.org\/styles\//, (r) => r.abort());
  const p = await ctx.newPage();
  const logs = [];
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.text().slice(0, 200)); });
  p.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message.slice(0, 200)));
  p.on('request', (r) => { if (/googleapis\.com\/maps|mapbox/.test(r.url())) logs.push('BAD REQUEST ' + r.url()); });
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  return { ctx, p, logs };
}

const shot = (p, name) => p.screenshot({ path: path.join(out, name) });

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const report = {};
  for (const step of steps) {
    if (step === 'day' || step === 'night') {
      const { ctx, p, logs } = await page(browser, { night: step === 'night' });
      await p.waitForSelector('canvas.maplibregl-canvas', { timeout: 20000 });
      await p.waitForTimeout(6000);
      await shot(p, step === 'day' ? '10-map-street-day.png' : '11-map-street-night.png');
      if (step === 'day') {
        // zoom out to 5 km to show clusters
        const out5 = p.getByRole('button', { name: 'Zoom out' });
        await out5.click();
        await p.waitForTimeout(2500);
        await shot(p, '12-map-clusters-5km.png');
        const zin = p.getByRole('button', { name: 'Zoom in' });
        for (let i = 0; i < 3; i++) { await zin.click(); await p.waitForTimeout(400); }
        await p.waitForTimeout(2500);
        // tap the first pin we can find via the map's rendered features
        const hit = await p.evaluate(() => {
          const c = document.querySelector('canvas.maplibregl-canvas');
          return c ? { w: c.clientWidth, h: c.clientHeight } : null;
        });
        report.canvas = hit;
        report.radiusText = await p.locator('text=/within/').first().textContent().catch(() => null);
      }
      report[step] = { logs, watch: await p.evaluate(() => window.__watch) };
      await ctx.close();
    }
    if (step === 'select') {
      const { ctx, p, logs } = await page(browser, {});
      await p.waitForSelector('canvas.maplibregl-canvas', { timeout: 20000 });
      await p.waitForTimeout(4000);
      const zin = p.getByRole('button', { name: 'Zoom in' });
      await zin.click(); await p.waitForTimeout(600); await zin.click(); await p.waitForTimeout(1500);
      await p.locator('[aria-expanded]').first().click();
      await p.waitForTimeout(800);
      await p.locator('[aria-label="Nearby reports"] li button').first().click();
      await p.waitForTimeout(2500);
      await shot(p, '15-map-pin-selected.png');
      report.select = { logs: logs.filter((l) => !/could not be loaded|GL Driver|Expected value/.test(l)) };
      await ctx.close();
    }
    if (step === 'fallback') {
      const { ctx, p, logs } = await page(browser, { blockStyles: true });
      await p.waitForTimeout(4000);
      await shot(p, '13-map-fallback-radar.png');
      report.fallback = { logs, notice: await p.locator('text=Street map unavailable').count() };
      await ctx.close();
    }
    if (step === 'drive') {
      const { ctx, p, logs } = await page(browser, { height: 667 });
      await p.waitForSelector('canvas.maplibregl-canvas', { timeout: 20000 });
      await p.getByRole('radio', { name: /drive/i }).first().click();
      await p.waitForTimeout(7000);
      await shot(p, '14-drive-map.png');
      const card = await p.locator('[aria-label="Road map, follows you"]').boundingBox();
      report.drive = { logs, card, watch: await p.evaluate(() => window.__watch) };
      await ctx.close();
    }
  }
  console.log(JSON.stringify(report, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
