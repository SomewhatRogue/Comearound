// Pictures of the Long Drive. SHOTS=title,farm,lane,... SIZE=phone|desk OUT=dir node scripts/drive-shots.cjs (needs a build in dist/)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const OUT = process.env.OUT || 'shots/drive';
const phone = process.env.SIZE === 'phone';
const list = (process.env.SHOTS || 'title,farm,lane,meadow,wood,green').split(',');
// name: [dog x, z, flock x, z, day, ms to run]
const AT = { farm: [0, 99, 0, 91, 0.06], lane: [-7, 66, -6, 58, 0.2], turnips: [-4, 56, 2, 50, 0.25], meadow: [0, 22, 3, 13, 0.42], bridge: [7, 7, 8, -1, 0.5], goat: [-8, 14, -10, 6, 0.45], wood: [3, -30, 4, -39, 0.62], road: [4, -38, 4, -46, 0.68], green: [0, -66, 0, -76, 0.82], dusk: [0, -74, 0, -83, 1] };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join('dist', q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => (e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }), r.end(d)))); });
srv.listen(0, async () => {
  const url = `http://127.0.0.1:${srv.address().port}/?solo&drive&name=Kyle`;
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const wide = process.env.SIZE === 'wide';
  const ctx = await b.newContext(wide ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : phone ? { viewport: { width: 393, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1200, height: 750 } });
  const p = await ctx.newPage();
  await p.addInitScript(() => (window.__steady = true));
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 400)));
  p.on('console', (m) => { if (m.type() === 'error' || /THREE|shader/i.test(m.text())) console.log('CONSOLE', m.text().slice(0, 900)); });
  const t0 = Date.now();
  await p.goto(url);
  await p.waitForFunction(() => window.__stage && document.querySelector('canvas')?.dataset.ready === '1', null, { timeout: 90000 });
  console.log('ready', Date.now() - t0, 'ms');
  const snap = async (n) => { await p.screenshot({ path: `${OUT}/${phone ? 'p-' : process.env.SIZE === 'wide' ? 'w-' : ''}${n}.png`, timeout: 120000 }); console.log(n, await p.evaluate(() => { const i = window.__stage.renderer.info.render; return `${i.calls} calls ${i.triangles} tris`; })); };
  if (list.includes('title')) { await p.waitForTimeout(2500); await snap('title'); }
  await p.evaluate(() => document.querySelector('[data-act="drive"]').click());
  if (list.includes('intro')) { await p.waitForTimeout(1500); await snap('intro'); }
  await p.waitForFunction(() => window.__GAME_STATE__.pub.phase === 'playing', null, { timeout: 60000 });
  for (const n of list) {
    const a = AT[n];
    if (!a) continue;
    await p.evaluate(([dx, dz, fx, fz, day]) => {
      const r = window.__solo_room; window.__day = day; window.__pause(false);
      const dogs = [...r.dogs.values()];
      dogs.forEach((d, i) => { d.bot = null; Object.assign(d, { x: dx + [0, -3.5, 3.5][i % 3], z: dz + (i ? 1 : 0), dx: 0, dz: 0, rot: Math.PI }); });
      r.sheep.forEach((s, i) => Object.assign(s, { x: fx + Math.cos(i * 2.4) * Math.sqrt(i) * 0.95, z: fz + Math.sin(i * 2.4) * Math.sqrt(i) * 0.95, vx: 0, vz: 0, wx: fx, wz: fz, fear: 0, rot: Math.PI + Math.sin(i) }));
      if (dz < -30 && dz > -60) r.tractor.x = 13, r.tractor.rest = 0, r.tractor.dir = -1;
    }, a);
    await p.waitForTimeout(Number(process.env.MS || 2600));
    await p.evaluate(() => window.__pause(true));
    await p.waitForTimeout(700);
    await snap(n);
  }
  if (list.includes('results')) {
    await p.evaluate(() => { window.__pause(false); window.__day = undefined; const r = window.__solo_room; r.sheep.forEach((s, i) => i !== 3 && Object.assign(s, { x: Math.cos(i) * 3, z: -92 + Math.sin(i) * 2.5 })); r.timeLeft = 1.2; });
    await p.waitForTimeout(3500); await snap('card');
    await p.waitForFunction(() => window.__GAME_STATE__.pub.phase === 'results', null, { timeout: 30000 });
    await p.waitForTimeout(2500); await snap('results');
  }
  await b.close(); srv.close();
});
