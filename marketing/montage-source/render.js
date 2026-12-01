const { chromium } = require('playwright');
const fs = require('fs');
const mode = process.argv[2] || 'preview';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('file:///tmp/claude-0/v2/montage.html');
  await p.evaluate(() => window.ready);
  if (mode === 'preview') {
    const ts = (process.argv[3] || '0.6,1.5,2.6,3.5,5.0,7.0,9.2,10.6,12.1,13.0,14.1,15.6,16.7,18.0,19.3').split(',').map(Number);
    for (const t of ts) { await p.evaluate((t) => window.render(t), t); await p.screenshot({ path: `/tmp/claude-0/v2/k_${String(t).replace('.', '_').padStart(5, '0')}.jpg`, type: 'jpeg', quality: 85 }); }
  } else {
    fs.mkdirSync('/tmp/claude-0/v2/frames', { recursive: true });
    for (let f = 0; f < 600; f++) { await p.evaluate((t) => window.render(t), f / 30); await p.screenshot({ path: `/tmp/claude-0/v2/frames/${String(f).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 94 }); }
  }
  await b.close();
})();
