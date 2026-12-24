// Pictures of the menus, from the preview build. SIZE=phone|wide|desk SHOTS=title,dog,friends,play node scripts/menu-shots.cjs
const { chromium } = require('playwright');
const path = require('path');
const size = process.env.SIZE || 'phone';
const V = { phone: { width: 393, height: 780 }, wide: { width: 844, height: 390 }, desk: { width: 1200, height: 750 } }[size];
const list = (process.env.SHOTS || 'title,dog,friends,play').split(',');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: V, deviceScaleFactor: size === 'desk' ? 1 : 1.5, hasTouch: size !== 'desk', isMobile: size !== 'desk' })).newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
  await p.addInitScript(() => (window.__steady = true));
  await p.goto('file://' + path.resolve(process.env.PAGE || 'dist-solo/index.html') + (process.env.Q || ''));
  await p.waitForFunction(() => document.querySelector('canvas')?.dataset.ready === '1', null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  for (const s of list) {
    const [name, ...clicks] = s.split('>');
    for (const c of clicks) { await p.evaluate((q) => { const el = document.querySelector(q); if (!el) throw new Error('no ' + q); el.click(); }, c); await p.waitForTimeout(300); }
    await p.waitForTimeout(Number(process.env.MS || 2200));
    await p.screenshot({ path: `shots/menu/${size}-${name}.png`, timeout: 90000 });
  }
  await b.close();
})();
