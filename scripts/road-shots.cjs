// Pictures of the generated roads. ROADS='harvest:11:0@farm+road+green,drove:7:4@river+fox' SIZE=phone|wide|desk node scripts/road-shots.cjs
// (needs a build in dist/). A place is farm, green, road, river, wood, fox, stray, bramble, sky, gate, run, bell, open, card, or a z.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const OUT = process.env.OUT || 'shots/roads';
fs.mkdirSync(OUT, { recursive: true });
const size = process.env.SIZE || 'phone';
const roads = (process.env.ROADS || 'harvest:11:0@farm+road+green,moor:11:0@river+fox,snow:11:0@road+green').split(',');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join('dist', q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => (e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }), r.end(d)))); });
srv.listen(0, async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext(size === 'desk' ? { viewport: { width: 1200, height: 750 } } : { viewport: size === 'wide' ? { width: 844, height: 390 } : { width: 393, height: 780 }, deviceScaleFactor: Number(process.env.DPR || 1.5), hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.addInitScript(() => { window.__steady = true; try { localStorage.setItem('tac-coach', 'done'); localStorage.setItem('tac-route', 'drove'); } catch {} });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.stack.slice(0, 500)));
  p.on('console', (m) => { if ((m.type() === 'error' && !/proxy|net::/i.test(m.text())) || /THREE|shader/i.test(m.text())) console.log('CONSOLE', m.text().slice(0, 700)); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/?solo&name=Kyle`);
  await p.waitForFunction(() => window.__stage && document.querySelector('canvas')?.dataset.ready === '1', null, { timeout: 90000 });
  const phase = (n) => p.waitForFunction((q) => window.__GAME_STATE__.pub.phase === q, n, { timeout: 90000 });
  const snap = async (n) => { await p.screenshot({ path: `${OUT}/${size}-${n}.png`, timeout: 120000 }); console.log(n, await p.evaluate(() => { const i = window.__stage.renderer.info.render; return `${i.calls} calls ${i.triangles} tris`; })); };
  await p.evaluate(() => document.querySelector('[data-act="drive"]').click());
  await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-act="go"]').click());
  await phase('playing');
  for (const road of roads) {
    const [id, at] = road.split('@');
    const [course, seed, n] = id.split(':');
    await p.evaluate(([c, s, n]) => {
      const r = window.__solo_room; window.__pause(false); window.__day = undefined;
      r.course = c; r.seed = Number(s); r.fieldIdx = Number(n) - 1; r.fieldCount = c === 'drove' ? 0 : 1; r.phase = 'fieldEnd'; r.timeLeft = 0;
      while (r.sheep.length < 25) r.sheep.push({ ...r.sheep[0], id: 40 + r.sheep.length });
      r.sheep.forEach((q, i) => Object.assign(q, { lost: false, x: Math.cos(i * 2.4) * 2.5, z: -92 + Math.sin(i * 2.4) * 2.5 }));
    }, [course, seed, n]);
    const t = Date.now();
    await phase('intro');
    if (at.includes('intro')) { await p.waitForTimeout(1200); await snap(`${course}${n}-intro`); }
    await phase('playing');
    console.log(id, await p.evaluate(() => { const f = window.__solo_room.field; return `${f.name}: ${f.drive.land}, ${window.__solo_room.sheep.length} sheep, roads ${f.drive.roads.map((q) => `${q.kind}@${q.z.toFixed(0)}`)}, foxes ${f.drive.foxes.length}, sky ${f.drive.skies?.[0]?.kind ?? 'clear'}${f.drive.gate ? ', gate' : ''}${f.streams?.[0]?.current ? `, current ${f.streams[0].current.toFixed(1)}` : ''}`; }), Date.now() - t, 'ms');
    for (const place of at.split('+')) {
      if (place === 'intro') continue;
      if (place === 'card') {
        await p.evaluate(() => { window.__pause(false); window.__day = undefined; const r = window.__solo_room; r.sheep.forEach((s, i) => i && Object.assign(s, { mood: 0, x: Math.cos(i * 2.4) * 2.8, z: -92 + Math.sin(i * 2.4) * 2.8 })); r.timeLeft = 0.6; });
        await phase('fieldEnd'); await p.waitForTimeout(1800); await snap(`${course}${n}-card`);
        await p.waitForTimeout(3000); // the next road gets built behind the card
        continue;
      }
      const ok = await p.evaluate(([place, day]) => {
        const r = window.__solo_room; const f = r.field; const d = f.drive; window.__pause(false); window.__day = day;
        const track = (z) => { const w = d.way; for (let i = 1; i < w.length; i++) if (z >= w[i][1]) { const k = (w[i - 1][1] - z) / (w[i - 1][1] - w[i][1] || 1); return w[i - 1][0] + (w[i][0] - w[i - 1][0]) * k; } return w[w.length - 1][0]; };
        const br = f.obstacles.find((o) => o.kind === 'bramble');
        const st = f.flocks.find((q) => q.stray);
        const z = { farm: 92, green: -76, road: d.roads[0]?.z, river: f.streams?.[0]?.bridges[0]?.z, wood: d.woods[0] && (d.woods[0][0] + d.woods[0][1]) / 2, fox: d.foxes[0]?.z, stray: st?.z, bramble: br?.z, gate: d.gate && d.gate.z + 5, bell: d.gate && d.gate.z + 5, run: d.gate && d.gate.z + 5, open: d.gate && d.gate.z + 5, sky: d.skies?.[0] && (d.skies[0].hi + d.skies[0].lo) / 2 }[place] ?? Number(place);
        if (!Number.isFinite(z)) return false;
        const x = place === 'stray' ? st.x * 0.75 : place === 'river' ? f.streams[0].bridges[0].x : track(z);
        const [dx, dz] = [track(z + 9), Math.min(102, z + 9)];
        [...r.dogs.values()].forEach((q, i) => { q.bot = null; Object.assign(q, { x: dx + [0, -2.6, 2.6][i % 3], z: dz + (i ? 1 : 0), dx: 0, dz: 0, rot: Math.PI }); });
        let k = 0;
        r.sheep.forEach((s, i) => { if (s.mood === 6 || s.lost) return; const j = k++; Object.assign(s, { x: x + Math.cos(j * 2.4) * Math.sqrt(j) * 0.95, z: z + Math.sin(j * 2.4) * Math.sqrt(j) * 0.95, vx: 0, vz: 0, wx: x, wz: z, fear: 0, rot: Math.PI + Math.sin(i) }); });
        // At the gate: behind them, at the start of the jumps, or beside the bell.
        const me = [...r.dogs.values()][0];
        if (place === 'run') Object.assign(me, { x: d.gate.run.x, z: d.gate.run.from + 3.5 });
        if (place === 'bell') Object.assign(me, { x: d.gate.bell.x, z: d.gate.bell.z - 5 });
        if (place === 'open') Object.assign(me, { x: d.gate.bell.x, z: d.gate.bell.z - 1.4 });
        if (place === 'road') r.traffic.forEach((t) => Object.assign(t, { x: -9, dir: 1, rest: 0 }));
        if (place === 'fox') Object.assign(r.foxes[0], { x: x - 5, z: z - 1 });
        return true;
      }, [place, process.env.DAY ? Number(process.env.DAY) : undefined]);
      if (!ok) { console.log('no', place, 'on', id); continue; }
      await p.waitForTimeout(Number(process.env.MS || 1900));
      await p.evaluate(() => window.__pause(true));
      await p.waitForTimeout(600);
      await snap(`${course}${n}-${place}`);
    }
  }
  await b.close(); srv.close();
});
