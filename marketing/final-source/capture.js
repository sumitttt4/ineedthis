const { chromium } = require('playwright');
const B = 'http://localhost:3200', OUT = '/tmp/claude-0/v4/ui/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 2400 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  const W = (ms = 250) => p.waitForTimeout(ms);
  const panel = () => p.locator('#main section.rounded-2xl').first();
  const snap = async (name, loc) => { const l = loc || panel(); await l.scrollIntoViewIfNeeded(); await W(300); await l.screenshot({ path: OUT + name + '.png' }); console.log('ok', name); };
  const tool = async (n) => { await p.getByRole('radio', { name: n, exact: true }).click(); await W(); };
  const color = async (c) => { await p.getByRole('radio', { name: 'Colour ' + c }).click(); await W(120); };
  const drag = async (loc, x1, y1, x2, y2) => { const bb = await loc.boundingBox(); await p.mouse.move(bb.x+bb.width*x1, bb.y+bb.height*y1); await p.mouse.down(); await p.mouse.move(bb.x+bb.width*x2, bb.y+bb.height*y2, { steps: 10 }); await p.mouse.up(); await W(); };
  const clickAt = async (loc, x, y) => { const bb = await loc.boundingBox(); await p.mouse.click(bb.x+bb.width*x, bb.y+bb.height*y); await W(); };
  const go = async (path) => { await p.goto(B + path, { waitUntil: 'networkidle' }); await W(500); };

  // 1. PDF editor with edits
  await go('/pdf-editor'); await p.setInputFiles('input[type=file]', '/tmp/claude-0/video/agreement.pdf');
  { const pg = p.locator('canvas[role=img]'); await pg.waitFor(); await W(900);
    await tool('Highlight'); await color('#f59e0b'); await drag(pg, 0.095, 0.205, 0.83, 0.235);
    await tool('Text'); await color('#111827'); await p.fill('[data-annotate-text]', 'Asha Verma'); await clickAt(pg, 0.27, 0.418);
    await tool('Pen'); await color('#2563eb');
    const bb = await pg.boundingBox(); const pts = [[0.27,0.49],[0.29,0.465],[0.31,0.5],[0.33,0.46],[0.355,0.497],[0.38,0.468],[0.41,0.49],[0.45,0.478],[0.5,0.483]];
    await p.mouse.move(bb.x+bb.width*pts[0][0], bb.y+bb.height*pts[0][1]); await p.mouse.down(); for (const [x,y] of pts.slice(1)) await p.mouse.move(bb.x+bb.width*x, bb.y+bb.height*y, { steps: 5 }); await p.mouse.up(); await W();
    await tool('Text'); await color('#111827'); await p.fill('[data-annotate-text]', '01 / 12 / 2026'); await clickAt(pg, 0.27, 0.535);
    await tool('Arrow'); await color('#e11d48'); await drag(pg, 0.93, 0.36, 0.85, 0.235);
    await tool('Select'); await clickAt(pg, 0.02, 0.98); }
  await snap('pdf-editor');

  // 2. QR code (Wi-Fi)
  await go('/qr-code-generator'); await p.getByRole('button', { name: 'Wi‑Fi', exact: true }).click();
  await p.getByLabel('Network name (SSID)').fill('Cafe Guest'); await p.getByLabel('Password').fill('flatwhite2026'); await W(600);
  await snap('qr');

  // 3. Screenshot editor
  await go('/screenshot-editor'); await p.setInputFiles('input[type=file]', '/tmp/claude-0/video/shots/home.png');
  { const st = p.locator('canvas[role=img]'); await st.waitFor(); await W(800);
    await tool('Box'); await drag(st, 0.6, 0.33, 0.97, 0.66);
    await tool('Arrow'); await drag(st, 0.36, 0.86, 0.57, 0.62);
    await tool('Text'); await color('#e11d48'); await p.getByRole('radio', { name: 'L', exact: true }).click(); await W(120);
    await p.fill('[data-annotate-text]', 'Drop any file here'); await clickAt(st, 0.09, 0.86);
    await tool('Select'); await clickAt(st, 0.005, 0.005); }
  await snap('screenshot-editor');

  // 4. Text to image
  await go('/text-to-image'); await W(2000); await p.fill('textarea', 'Every file tool you need. None of the uploads.'); await W(1500);
  await snap('text-to-image');

  // 5. Compress image to 50 KB, with a result
  await go('/compress-image-to-50kb'); await p.setInputFiles('input[type=file]', '/tmp/claude-0/video/shots/text-to-image.png');
  await p.getByRole('button', { name: /1-Tap Process/ }).click(); await p.getByRole('button', { name: /^Download$/ }).waitFor({ timeout: 60000 }); await W(800);
  await snap('compress-50kb');

  // 6. Photo editor, Vivid
  await go('/photo-editor'); await p.setInputFiles('input[type=file]', '/tmp/claude-0/video/shots/text-to-image.png'); await W(800);
  await p.getByRole('radio', { name: 'Warm' }).click(); await W(600);
  await snap('photo-editor');

  // 7. Merge PDF, with preview
  await go('/merge-pdf'); await p.setInputFiles('input[type=file]', ['/tmp/claude-0/video/agreement.pdf', '/home/user/ineedthis/app/fixtures/test-sample.pdf']);
  await p.getByRole('button', { name: /^Download$/ }).waitFor({ timeout: 60000 }); await W(2500);
  await snap('merge-pdf');

  // 8. Password generator
  await go('/password-generator'); await W(400); await snap('password');

  // 9. JSON formatter
  await go('/json-formatter'); await W(400);
  { const ta = p.locator('textarea').first(); await ta.fill(require('fs').readFileSync('/tmp/claude-0/v4/sample.json', 'utf8')); await W(500); }
  await snap('json');

  // 10. Regex tester
  await go('/regex-tester'); await W(500); await snap('regex');

  // 11. Blur & redact image
  await go('/blur-image'); await p.setInputFiles('input[type=file]', '/tmp/claude-0/video/shots/pdf-editor.png');
  { const cv = p.locator('canvas[role=img]'); await cv.waitFor(); await W(600);
    await drag(cv, 0.43, 0.5, 0.58, 0.56); await drag(cv, 0.43, 0.58, 0.62, 0.65); }
  await snap('blur');

  // 12. Contrast checker
  await go('/color-contrast-checker'); await W(400); await snap('contrast');

  // 13. Home hero (viewport crop)
  await p.setViewportSize({ width: 1280, height: 800 }); await go('/'); await W(2500);
  await p.screenshot({ path: OUT + 'home.png' }); console.log('ok home');
  await b.close();
})();
