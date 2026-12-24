// Do the menus scroll under a real finger? (Page-wide touchmove is blocked except where input.ts says.)
// Build first: npx vite build -c vite.solo.config.ts. Then: node scripts/swipe-check.cjs
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const out = {};
  for (const [size, viewport] of [['upright', { width: 393, height: 780 }], ['sideways', { width: 844, height: 390 }]]) {
    const p = await (await b.newContext({ viewport, hasTouch: true, isMobile: true })).newPage();
    const c = await p.context().newCDPSession(p);
    const swipe = async (sel, dx, dy) => {
      const r = await p.evaluate((s) => { const q = document.querySelector(s).getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }, sel);
      const pt = (k) => [{ x: r.x - dx / 2 + dx * k, y: r.y - dy / 2 + dy * k, id: 1 }];
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(0) });
      for (let i = 1; i <= 12; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(i / 12) }); await p.waitForTimeout(25); }
      await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await p.waitForTimeout(800);
      return p.evaluate((s) => Math.round(document.querySelector(s).scrollLeft + document.querySelector(s).scrollTop), sel);
    };
    await p.goto('file://' + path.resolve('dist-solo/index.html') + '?lowfx&norender');
    await p.waitForFunction(() => document.querySelector('canvas')?.dataset.ready === '1', null, { timeout: 60000 });
    await p.tap('#home [data-v="dog"]');
    await p.waitForTimeout(700);
    out[`${size} breeds`] = size === 'upright' ? await swipe('.rack', -240, 0) : await swipe('.rack', 0, -120);
    await p.tap('.foot .big');
    await p.tap('#home [data-v="play"]');
    await p.waitForTimeout(700);
    out[`${size} trials`] = await swipe('#lobby', 0, -160);
    await p.tap('#lobby .x');
    await p.tap('#home [data-act="help"]');
    await p.waitForTimeout(700);
    out[`${size} how to herd`] = await swipe('#modal .sheet', 0, -160);
  }
  console.log(out);
  await b.close();
  process.exit(Object.values(out).every((v) => v > 20) ? 0 : 1);
})();
