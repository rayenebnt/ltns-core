// Assemble src/ en UN seul fichier autonome : dist/lecture.html
// (JS + CSS + polices et images du vrai site en base64, aucun accès réseau à l’exécution).
// OUT=nom.html node build.mjs -> écrit dist/nom.html à la place.
// src/media/ (captures du site de PMSB) n’est pas versionné : il est refait par tools/media.sh s’il manque.
import { build, context } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { fontFaces } from './tools/fonts.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const src = (p) => path.join(root, 'src', p);
const out = path.join(root, 'dist', process.env.OUT || 'lecture.html');

const MEDIA = ['accueil', 'pluie', 'compare'].flatMap((n) => [`${n}.mp4`, `${n}.webm`, `${n}-0.jpg`]).concat('pied.jpg');
if (MEDIA.some((f) => !existsSync(src(path.join('media', f))))) {
  console.log('src/media/ incomplet : préparation des images du site (tools/media.sh, ffmpeg + ImageMagick)…');
  execFileSync('bash', [path.join(root, 'tools', 'media.sh')], { stdio: 'inherit' });
}

const esbuildOptions = {
  entryPoints: [src('main.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['chrome100', 'edge100', 'safari15.4', 'firefox110'],
  write: false,
  logLevel: 'warning',
  // Les images du vrai site (src/media/) voyagent dans le fichier : vidéos en base64, photo en data URI
  loader: { '.webm': 'base64', '.mp4': 'base64', '.jpg': 'dataurl' },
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
