const { chromium } = require('playwright');
const B = 'http://localhost:3200';
const OUT = '/tmp/claude-0/video/shots/';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
  const p = await ctx.newPage();
  const W = (ms = 250) => p.waitForTimeout(ms);
  const tool = async (n) => { await p.getByRole('radio', { name: n, exact: true }).click(); await W(); };
  const color = async (c) => { await p.getByRole('radio', { name: 'Colour ' + c }).click(); await W(150); };
  const drag = async (loc, x1, y1, x2, y2) => { const bb = await loc.boundingBox(); await p.mouse.move(bb.x+bb.width*x1, bb.y+bb.height*y1); await p.mouse.down(); await W(80); await p.mouse.move(bb.x+bb.width*x2, bb.y+bb.height*y2, { steps: 10 }); await W(80); await p.mouse.up(); await W(); };
  const clickAt = async (loc, x, y) => { const bb = await loc.boundingBox(); await p.mouse.click(bb.x+bb.width*x, bb.y+bb.height*y); await W(); };
  const marks = async () => p.evaluate(() => document.body.innerText.match(/(\d+) (marks?|edits?)/)?.[0]);

  // PDF editor
  await p.setViewportSize({ width: 1280, height: 2400 });
  await p.goto(B + '/pdf-editor', { waitUntil: 'networkidle' });
  await p.setInputFiles('input[type=file]', '/tmp/claude-0/video/agreement.pdf');
  const pg = p.locator('canvas[role=img]'); await pg.waitFor(); await W(900);
  await tool('Highlight'); await color('#f59e0b'); await drag(pg, 0.095, 0.205, 0.83, 0.235);
  await tool('Text'); await color('#111827'); await p.fill('[data-annotate-text]', 'Asha Verma'); await clickAt(pg, 0.27, 0.418);
  await tool('Pen'); await color('#2563eb');
  { const bb = await pg.boundingBox(); const pts = [[0.27,0.49],[0.29,0.465],[0.31,0.5],[0.33,0.46],[0.355,0.497],[0.38,0.468],[0.41,0.49],[0.45,0.478],[0.5,0.483]];
    await p.mouse.move(bb.x+bb.width*pts[0][0], bb.y+bb.height*pts[0][1]); await p.mouse.down(); for (const [x,y] of pts.slice(1)) await p.mouse.move(bb.x+bb.width*x, bb.y+bb.height*y, { steps: 5 }); await p.mouse.up(); await W(); }
  await tool('Text'); await color('#111827'); await p.fill('[data-annotate-text]', '01 / 12 / 2026'); await clickAt(pg, 0.27, 0.535);
  await tool('Arrow'); await color('#e11d48'); await drag(pg, 0.93, 0.36, 0.85, 0.235);
  await tool('Select'); await clickAt(pg, 0.02, 0.98);
  console.log('pdf', await marks());
  await p.setViewportSize({ width: 1280, height: 800 }); await W(400);
  await p.evaluate(() => { const m = document.querySelector('#main'); const c = document.querySelector('canvas[role=img]'); m.scrollTo({ top: c.getBoundingClientRect().top + m.scrollTop + c.getBoundingClientRect().height * 0.12 - 70 }); }); await W(400);
  await p.screenshot({ path: OUT + 'pdf-editor.png' });

  // Screenshot editor
  await p.setViewportSize({ width: 1280, height: 2400 });
  await p.goto(B + '/screenshot-editor', { waitUntil: 'networkidle' });
  await p.setInputFiles('input[type=file]', OUT + 'home.png');
  const st = p.locator('canvas[role=img]'); await st.waitFor(); await W(900);
  await tool('Box'); await drag(st, 0.6, 0.33, 0.97, 0.66);
  await tool('Arrow'); await drag(st, 0.36, 0.86, 0.57, 0.62);
  await tool('Text'); await color('#e11d48'); await p.getByRole('radio', { name: 'L', exact: true }).click(); await W(150);
  await p.fill('[data-annotate-text]', 'Drop any file here'); await clickAt(st, 0.09, 0.86);
  await tool('Pixelate'); await drag(st, 0.135, 0.94, 0.24, 0.985);
  await tool('Select'); await clickAt(st, 0.005, 0.005);
  console.log('shot', await marks());
  await p.setViewportSize({ width: 1280, height: 800 }); await W(400);
  await p.evaluate(() => { const m = document.querySelector('#main'); const c = document.querySelector('canvas[role=img]'); m.scrollTo({ top: c.getBoundingClientRect().top + m.scrollTop - 230 }); }); await W(400);
  await p.screenshot({ path: OUT + 'screenshot-editor.png' });
  await b.close();
})();
