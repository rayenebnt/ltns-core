// Assemble src/ en UN seul fichier autonome : dist/lecture.html
// (JS + CSS + polices en base64, aucun accès réseau à l’exécution).
// OUT=nom.html node build.mjs -> écrit dist/nom.html à la place.
import { build, context } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { fontFaces } from './tools/fonts.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const src = (p) => path.join(root, 'src', p);
const out = path.join(root, 'dist', process.env.OUT || 'lecture.html');

const esbuildOptions = {
  entryPoints: [src('main.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['chrome100', 'edge100', 'safari15.4', 'firefox110'],
  write: false,
  logLevel: 'warning',
};

async function assemble(jsText) {
  const fonts = await fontFaces(src('fonts'));
  const css = (await readFile(src('style.css'), 'utf8')).replace('/*@FONTS@*/', () => fonts);
  const js = jsText.replace(/<\/script/gi, '<\\/script');
  let html = await readFile(src('index.html'), 'utf8');
  html = html.replace('<!--@STYLE@-->', () => `<style>${css}</style>`).replace('<!--@SCRIPT@-->', () => `<script>${js}</script>`);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, html);
  return html.length;
}

const label = path.relative(root, out);
if (process.argv.includes('--watch')) {
  const ctx = await context({
    ...esbuildOptions,
    plugins: [{
      name: 'assemble',
      setup(b) {
        b.onEnd(async (r) => {
          if (r.errors.length) return;
          const size = await assemble(r.outputFiles[0].text);
          console.log(`${label} : ${(size / 1024).toFixed(0)} Ko`);
        });
      },
    }],
  });
  await ctx.watch();
} else {
  const r = await build(esbuildOptions);
  const size = await assemble(r.outputFiles[0].text);
  console.log(`${label} : ${(size / 1024).toFixed(0)} Ko`);
}
