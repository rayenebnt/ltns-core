// Screenshots of the built page with Playwright, plus every console error/warning and page error.
//
//   node tools/shoot.mjs dist/vigie.html [options]
//
//   --page <id>        open that page directly (#/<id>); default: the dashboard
//   --intro            keep the opening reveal (default: ?intro=0, the page builds in at once)
//   --theme dark       start in the dark theme (?theme=dark)
//   --size 1440x900    viewport (default 1440x900)
//   --dpr 1            device scale factor (default 1)
//   --at 2600          ms after load for the screenshot; several: --at 300,700,1200,2600
//   --eval "<js>"      runs in the page right after load (e.g. a click), before the waits
//   --query "a=1&b=2"  extra URL parameters
//   --out <prefix>     file prefix (default: ./shots/<page>); writes <prefix>-<ms>.png
//
// Exit code 2 when the console logged an error or the page threw.
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = await import('/opt/node-tools/node_modules/playwright/index.mjs')); }

const argv = process.argv.slice(2);
const file = argv.find((a, i) => !a.startsWith('--') && !(argv[i - 1] || '').startsWith('--'));
const opt = (name, dflt) => {
  const i = argv.indexOf('--' + name);
  if (i < 0) return dflt;
  const v = argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};
if (!file) { console.error('usage: node tools/shoot.mjs dist/vigie.html [--page id] [--at ms,...] [--out prefix]'); process.exit(1); }

const page = opt('page', '');
const [w, h] = String(opt('size', '1440x900')).split('x').map(Number);
const ats = String(opt('at', '2600')).split(',').map(Number).sort((a, b) => a - b);
const out = opt('out', path.join('shots', page || 'dashboard'));
const params = new URLSearchParams(opt('query', '') === true ? '' : opt('query', ''));
if (!opt('intro', false)) params.set('intro', '0');
if (opt('theme', '') === 'dark') params.set('theme', 'dark');
const url = pathToFileURL(path.resolve(file)).href + '?' + params.toString() + (page ? '#/' + page : '');

await mkdir(path.dirname(path.resolve(out)), { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: Number(opt('dpr', 1)) });
const p = await ctx.newPage();
let bad = 0;
p.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') {
    if (m.type() === 'error') bad++;
    console.log(`[console.${m.type()}] ${m.text()}`);
  }
});
p.on('pageerror', (e) => { bad++; console.log(`[pageerror] ${e.message}`); });
p.on('requestfailed', (r) => { if (!r.url().startsWith('data:')) console.log(`[requestfailed] ${r.url()}`); });

const t0 = Date.now();
await p.goto(url, { waitUntil: 'load' });
const ev = opt('eval', '');
if (ev && ev !== true) await p.evaluate(ev).catch((e) => { bad++; console.log(`[eval] ${e.message}`); });
const files = [];
for (const at of ats) {
  const wait = at - (Date.now() - t0);
  if (wait > 0) await p.waitForTimeout(wait);
  const f = ats.length === 1 && !argv.includes('--at') ? `${out}.png` : `${out}-${at}.png`;
  await p.screenshot({ path: f });
  files.push(f);
}
await browser.close();
console.log(files.join('\n'));
console.log(bad ? `${bad} error(s)` : 'console clean');
process.exit(bad ? 2 : 0);
