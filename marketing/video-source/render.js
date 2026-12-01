const { chromium } = require('playwright');
const fs = require('fs');
const mode = process.argv[2] || 'preview';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await p.goto('file:///tmp/claude-0/video/comp.html');
  await p.evaluate(() => window.ready);
  await p.evaluate(async () => { for (const u of ['shots/pdf-editor.png','shots/qr.png','shots/screenshot-editor.png','shots/text-to-image.png']) { const i = new Image(); i.src = u; await i.decode(); } });
  await p.waitForTimeout(500);
  if (mode === 'preview') {
    const ts = [0.9, 3.4, 5.0, 7.0, 9.0, 11.0, 13.5, 17.2, 19.2];
    for (const t of ts) { await p.evaluate((t) => window.render(t), t); await p.screenshot({ path: `/tmp/claude-0/video/key_${String(t).replace('.', '_')}.jpg`, type: 'jpeg', quality: 85 }); }
    // contact sheet
  } else {
    fs.mkdirSync('/tmp/claude-0/video/frames', { recursive: true });
    const FPS = 30, N = 20 * FPS;
    for (let f = 0; f < N; f++) {
      await p.evaluate((t) => window.render(t), f / FPS);
      await p.screenshot({ path: `/tmp/claude-0/video/frames/${String(f).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 95 });
    }
  }
  await b.close();
})();
