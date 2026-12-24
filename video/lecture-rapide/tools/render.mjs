// Rendu MP4 1080 × 1920 de la vidéo, sans filmer l’écran.
//   node build.mjs && node tools/render.mjs [sortie.mp4]     → dist/ltns-lecture-rapide.mp4 par défaut
// Images : chaque image est calculée à l’instant du milieu de son intervalle (window.__lecture.seekFrame,
// qui attend aussi l’image exacte des vidéos du site),
// ce qui centre l’écart entre un mot et son tic (± 17 ms à 30 i/s).
// Son : la bande son de la page, rendue hors ligne (OfflineAudioContext), passée en stéréo, puis amenée
// à −14 LUFS par un gain fixe (mesuré) et un limiteur à −1,5 dB, sans compression supplémentaire.
// Avec KEEP=1, .frames/ (images et son brut) est conservé pour les contrôles.
// Prérequis : Playwright (celui du projet ou celui de la machine) et ffmpeg.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = await import('playwright').catch(() => import('/opt/node-tools/node_modules/playwright/index.mjs'));

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = pathToFileURL(join(ROOT, 'dist', 'lecture.html')).href;
const OUT = resolve(process.argv[2] || join(ROOT, 'dist', 'ltns-lecture-rapide.mp4'));
const TMP = join(ROOT, '.frames');
const FPS = 30;
const TAIL = 0.4; // le logo reste un instant de plus, le temps que l’accord s’éteigne
const WORKERS = Math.max(1, Math.min(3, cpus().length - 1));

rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });

const browser = await chromium.launch();
async function open() {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => {
    console.error('Erreur page :', e.message);
    process.exit(1);
  });
  await page.goto(PAGE);
  await page.waitForFunction(() => window.__lecture?.ready);
  const cdp = await page.context().newCDPSession(page);
  return { page, cdp };
}

const first = await open();
const duration = await first.page.evaluate(() => window.__lecture.duration);
const total = Math.ceil((duration + TAIL) * FPS);
const seconds = total / FPS;

// 1. Le son
const raw = join(TMP, 'audio.f32');
writeFileSync(raw, Buffer.from(await first.page.evaluate(() => window.__lecture.samples()), 'base64'));

// 2. Les images, en tranches continues sur plusieurs onglets
console.log(`Rendu de ${total} images (${seconds.toFixed(2)} s) sur ${WORKERS} onglets…`);
const started = Date.now();
let done = 0;
async function worker({ page, cdp }, from, to) {
  for (let i = from; i < to; i++) {
    await page.evaluate((t) => window.__lecture.seekFrame(t), (i + 0.5) / FPS);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94, optimizeForSpeed: true });
    writeFileSync(join(TMP, `${String(i).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64'));
    if (++done % 150 === 0) console.log(`  ${done}/${total} (${((Date.now() - started) / 1000).toFixed(0)} s)`);
  }
}
const pages = [first, ...(await Promise.all(Array.from({ length: WORKERS - 1 }, open)))];
const slice = Math.ceil(total / WORKERS);
await Promise.all(pages.map((pg, k) => worker(pg, k * slice, Math.min(total, (k + 1) * slice))));
await browser.close();
console.log(`Images rendues en ${((Date.now() - started) / 1000).toFixed(0)} s`);

// 3. Volume : mesure en stéréo (la mesure compte les deux canaux), puis gain fixe + limiteur
const AIN = ['-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', raw];
const shape = `pan=stereo|c0=c0|c1=c0,atrim=0:${seconds},afade=t=out:st=${(seconds - 0.3).toFixed(3)}:d=0.3`;
const probe = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...AIN, '-af',
  `${shape},loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' });
const m = JSON.parse(probe.stderr.slice(probe.stderr.lastIndexOf('{')));
const gain = -14 - Number(m.input_i);
const norm = `volume=${gain.toFixed(2)}dB,alimiter=limit=0.84:attack=2:release=60:level=disabled`;

// 4. Assemblage
execFileSync('ffmpeg', ['-v', 'error', '-y',
  '-framerate', String(FPS), '-i', join(TMP, '%05d.jpg'), ...AIN,
  '-filter_complex', `[1:a]${shape},${norm},aresample=44100[a]`,
  '-map', '0:v', '-map', '[a]',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', OUT], { stdio: 'inherit' });
if (!process.env.KEEP) rmSync(TMP, { recursive: true, force: true });
console.log(`Son mesuré : ${m.input_i} LUFS, gain ${gain.toFixed(1)} dB → −14 LUFS`);
console.log(`OK : ${OUT}`);
