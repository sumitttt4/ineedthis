const { chromium } = require('playwright');
const B = 'http://localhost:3200';
const OUT = '/tmp/claude-0/video/shots/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
  const p = await ctx.newPage();
  // Collapse the sidebar so the tool gets the stage, and keep it collapsed.
  await ctx.addCookies([{ name: 'sidebar_state', value: 'false', url: B }]);
  const tool = (n) => p.getByRole('radio', { name: n, exact: true }).click();
  const drag = async (loc, x1, y1, x2, y2, steps = 8) => { const bb = await loc.boundingBox(); await p.mouse.move(bb.x+bb.width*x1, bb.y+bb.height*y1); await p.mouse.down(); await p.mouse.move(bb.x+bb.width*x2, bb.y+bb.height*y2, { steps }); await p.mouse.up(); };
  const clickAt = async (loc, x, y) => { const bb = await loc.boundingBox(); await p.mouse.click(bb.x+bb.width*x, bb.y+bb.height*y); };
  const focusTool = async () => {
    await p.evaluate(() => { const s = document.querySelector('#main section, #main [class*="rounded-2xl"]'); const m = document.querySelector('#main'); const el = [...document.querySelectorAll('#main section')].find(e => e.querySelector('canvas, input, textarea')) || s; m.scrollTo({ top: el.getBoundingClientRect().top + m.scrollTop - 72 }); });
    await p.waitForTimeout(400);
  };

  // Home hero
  await p.goto(B + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
  await p.screenshot({ path: OUT + 'home.png' });

  // PDF editor: highlight a clause, sign, date, a note
  await p.goto(B + '/pdf-editor', { waitUntil: 'networkidle' });
  await p.setInputFiles('input[type=file]', '/tmp/claude-0/video/agreement.pdf');
  const pg = p.locator('canvas[role=img]'); await pg.waitFor(); await p.waitForTimeout(800);
  await tool('Highlight'); await p.getByRole('radio', { name: 'Colour #f59e0b' }).click(); await drag(pg, 0.095, 0.205, 0.83, 0.235);
  await tool('Text'); await p.getByRole('radio', { name: 'Colour #111827' }).click(); await p.fill('[data-annotate-text]', 'Asha Verma'); await clickAt(pg, 0.27, 0.418);
  await tool('Pen'); await p.getByRole('radio', { name: 'Colour #2563eb' }).click();
  { const bb = await pg.boundingBox(); const pts = [[0.27,0.49],[0.3,0.47],[0.32,0.5],[0.34,0.465],[0.37,0.495],[0.4,0.47],[0.43,0.49],[0.47,0.48],[0.52,0.485]];
    await p.mouse.move(bb.x+bb.width*pts[0][0], bb.y+bb.height*pts[0][1]); await p.mouse.down(); for (const [x,y] of pts.slice(1)) await p.mouse.move(bb.x+bb.width*x, bb.y+bb.height*y, { steps: 4 }); await p.mouse.up(); }
  await tool('Text'); await p.getByRole('radio', { name: 'Colour #111827' }).click(); await p.fill('[data-annotate-text]', '01 / 12 / 2026'); await clickAt(pg, 0.27, 0.536);
  await tool('Arrow'); await p.getByRole('radio', { name: 'Colour #e11d48' }).click(); await drag(pg, 0.9, 0.33, 0.84, 0.235);
  await tool('Select'); await clickAt(pg, 0.02, 0.98);
  await focusTool(); await p.screenshot({ path: OUT + 'pdf-editor.png' });

  // QR code: Wi-Fi
  await p.goto(B + '/qr-code-generator', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Wi‑Fi', exact: true }).click();
  await p.getByLabel('Network name (SSID)').fill('Cafe Guest'); await p.getByLabel('Password').fill('flatwhite2026');
  await p.waitForTimeout(600); await focusTool(); await p.screenshot({ path: OUT + 'qr.png' });

  // Screenshot editor: annotate a screenshot of the home page
  await p.goto(B + '/screenshot-editor', { waitUntil: 'networkidle' });
  await p.setInputFiles('input[type=file]', OUT + 'home.png');
  const st = p.locator('canvas[role=img]'); await st.waitFor(); await p.waitForTimeout(600);
  await tool('Box'); await drag(st, 0.6, 0.33, 0.97, 0.66);
  await tool('Arrow'); await drag(st, 0.42, 0.78, 0.58, 0.6);
  await tool('Text'); await p.getByRole('radio', { name: 'Colour #e11d48' }).click(); await p.getByRole('radio', { name: 'L', exact: true }).click(); await p.fill('[data-annotate-text]', 'Drop any file here'); await clickAt(st, 0.2, 0.8);
  await tool('Select'); await clickAt(st, 0.01, 0.01);
  await focusTool(); await p.screenshot({ path: OUT + 'screenshot-editor.png' });

  // Text to image: shader card
  await p.goto(B + '/text-to-image', { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
  await p.fill('textarea', 'Every file tool you need. None of the uploads.'); await p.waitForTimeout(1500);
  await focusTool(); await p.waitForTimeout(800); await p.screenshot({ path: OUT + 'text-to-image.png' });

  await b.close();
})();
