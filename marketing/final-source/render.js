const { chromium } = require('playwright');
const fs = require('fs');
const mode = process.argv[2] || 'preview';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !/GPU stall|GL Driver/.test(m.text()) && console.log('console', m.text().slice(0, 160)));
  await p.goto('file:///tmp/claude-0/v4/index.html');
  await p.evaluate(() => window.ready);
  const raf = () => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  let lastShot = null;
  const draw = async (t) => {
    const shot = await p.evaluate((t) => window.shotIndex(t), t);
    await p.evaluate((t) => window.setT(t), t);
    await raf();
    if (shot !== lastShot) { await p.waitForTimeout(350); await raf(); lastShot = shot; }
  };
  if (mode === 'preview') {
    const ts = (process.argv[3] || '0.6,1.6,2.6,3.5,4.0,4.5,5.0,5.5,6.0,6.5,7.0,7.5,8.0,8.5,8.9,9.2,10.6,12.1,13.6,13.9,16.7,18.9').split(',').map(Number);
    for (const t of ts) { await draw(t); await p.screenshot({ path: `/tmp/claude-0/v4/k_${String(Math.round(t * 100)).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 85 }); }
  } else {
    fs.mkdirSync('/tmp/claude-0/v4/frames', { recursive: true });
    const t0 = Date.now();
    for (let f = 0; f < 600; f++) {
      await draw(f / 30);
      await p.screenshot({ path: `/tmp/claude-0/v4/frames/${String(f).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 94 });
      if (f % 100 === 0) console.log('frame', f, Math.round((Date.now() - t0) / 1000) + 's');
    }
  }
  await b.close();
})();
