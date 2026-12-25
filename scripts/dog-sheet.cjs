// Every breed in its usual coat, on one sheet: BREEDS=collie,pug ANGLE=0.7 OUT=x.png node scripts/dog-sheet.cjs (solo build first)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 })).newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 400)));
  await p.goto('file://' + path.resolve('dist-solo/index.html') + '?lowfx&norender');
  await p.waitForFunction(() => window.__dogsheet, null, { timeout: 60000 });
  const url = await p.evaluate(([list, angle, pose, coats, wears]) => window.__dogsheet(list, angle, pose, coats, wears), [process.env.BREEDS ? process.env.BREEDS.split(',') : null, Number(process.env.ANGLE ?? 0.75), process.env.POSE || 'walk', process.env.COATS ? process.env.COATS.split(',') : null,
    // WEAR='hat:straw+face:specs,neck:scarf': one dog for each.
    process.env.WEAR ? process.env.WEAR.split(',').map((w) => Object.fromEntries(w.split('+').map((x) => x.split(':')))) : null]);
  require('fs').writeFileSync(process.env.OUT || 'shots/dogs.png', Buffer.from(url.split(',')[1], 'base64'));
  await b.close();
})();
