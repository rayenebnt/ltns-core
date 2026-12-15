// Bundles src/ into ONE self-contained file: dist/vigie.html
// (JS + CSS + base64 fonts inline, no network access at runtime, opens from file://).
//
// OUT=name.html node build.mjs   -> writes dist/name.html instead of dist/vigie.html.
// ONLY=equipe node build.mjs     -> every page module imported by src/pages/index.js, except
//                                   src/pages/equipe.js, is replaced by src/pages/_stub.js
//                                   (a page can be built alone while another one is half-written).
// node build.mjs --watch         -> rebuilds on every change in src/.
// LAB=1 node build.mjs           -> the UI test bench instead: src/lab/lab.js + src/lab/lab.html -> dist/lab.html
//                                   (every chart, odometer and avatar on glass cards, light and dark).
import { build, context } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { watch } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { fontFaces, FONT_NOTICE } from './tools/fonts.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const src = (p) => path.join(root, 'src', p);
const LAB = !!process.env.LAB;
const out = path.join(root, 'dist', process.env.OUT || (LAB ? 'lab.html' : 'vigie.html'));
const ONLY = process.env.ONLY || '';
const page = LAB ? src('lab/lab.html') : src('index.html');

const onlyPage = {
  name: 'only-page',
  setup(b) {
    if (!ONLY) return;
    const registry = src('pages/index.js');
    b.onResolve({ filter: /^\.\/[a-z0-9-]+\.js$/ }, (args) => {
      if (args.importer !== registry) return undefined;
      const name = path.basename(args.path, '.js');
      if (name === ONLY || name.startsWith('_')) return undefined;
      return { path: src('pages/_stub.js') };
    });
  },
};

const esbuildOptions = {
  entryPoints: { app: LAB ? src('lab/lab.js') : src('main.js') },
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['chrome111', 'edge111', 'safari16.4', 'firefox128'],
  legalComments: 'eof', // lucide's ISC notice stays in the file (the fonts' notice: FONT_NOTICE)
  outdir: path.join(root, 'dist', '.esbuild'), // never written (write: false): names the JS and CSS outputs
  write: false,
  logLevel: 'warning',
  loader: { '.svg': 'text' },
  plugins: [onlyPage],
};

async function assemble(result) {
  const pick = (ext) => result.outputFiles.filter((f) => f.path.endsWith(ext)).map((f) => f.text).join('\n');
  const css = FONT_NOTICE + (await fontFaces(src('fonts'))) + pick('.css');
  const js = pick('.js').replace(/<\/script/gi, '<\\/script');
  let html = await readFile(page, 'utf8');
  html = html
    .replace('<!--@STYLE@-->', () => `<style>${css.replace(/<\/style/gi, '<\\/style')}</style>`)
    .replace('<!--@SCRIPT@-->', () => `<script>${js}</script>`);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, html);
  return html.length;
}

const label = path.relative(root, out) + (ONLY ? `  (ONLY=${ONLY})` : '') + (LAB ? '  (LAB)' : '');
if (process.argv.includes('--watch')) {
  const ctx = await context({
    ...esbuildOptions,
    plugins: [...esbuildOptions.plugins, {
      name: 'assemble',
      setup(b) {
        b.onEnd(async (r) => {
          if (r.errors.length) return;
          const size = await assemble(r);
          console.log(`${label}  ${(size / 1024).toFixed(0)} KB`);
        });
      },
    }],
  });
  await ctx.watch();
  // index.html and the fonts are read outside the JS graph: watch them as well
  let timer = 0;
  for (const f of [LAB ? 'lab/lab.html' : 'index.html', 'fonts']) {
    watch(src(f), () => {
      clearTimeout(timer);
      timer = setTimeout(() => ctx.rebuild().catch((e) => console.error(e.message)), 100);
    });
  }
} else {
  const r = await build(esbuildOptions);
  const size = await assemble(r);
  console.log(`${label}  ${(size / 1024).toFixed(0)} KB`);
}
