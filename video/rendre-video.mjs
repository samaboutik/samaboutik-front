// Fabrique le MP4 de presentation-gerants.html, image par image, avec Chrome sans fenêtre et ffmpeg.
//   node video/rendre-video.mjs                 → video/presentation-gerants.mp4 (30 images/s, toute la durée de la page)
//   node video/rendre-video.mjs 3 28 40 57      → captures PNG à ces secondes (pour vérifier une scène)
//   PAGE=presentation-courte node video/rendre-video.mjs   → une autre page du dossier (ici la version de 40 s)
import { spawn } from 'node:child_process';
import { mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dossier = dirname(fileURLToPath(import.meta.url));
const nom = process.env.PAGE || 'presentation-gerants';
const page = pathToFileURL(join(dossier, `${nom}.html`)).href + '?rendu=1';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
// Port pris au hasard : plusieurs rendus peuvent tourner en même temps
const PORT = 9411 + Math.floor(Math.random() * 500);
const IPS = 30;
const instants = process.argv.slice(2).map(Number);
const attendre = (ms) => new Promise((f) => setTimeout(f, ms));

const profil = mkdtempSync(join(tmpdir(), 'samaboutik-video-'));
const chrome = spawn(CHROME, ['--headless=new', `--user-data-dir=${profil}`, `--remote-debugging-port=${PORT}`, '--window-size=1920,1080', '--hide-scrollbars', '--allow-file-access-from-files', 'about:blank']);

let cible;
for (let i = 0; i < 50 && !cible; i++) {
  try { cible = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === 'page'); } catch { await attendre(200); }
}
const ws = new WebSocket(cible.webSocketDebuggerUrl);
await new Promise((f) => (ws.onopen = f));
let n = 0;
const attente = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && attente.has(d.id)) { attente.get(d.id)(d.result); attente.delete(d.id); } };
const envoie = (method, params = {}) => new Promise((f) => { const i = ++n; attente.set(i, f); ws.send(JSON.stringify({ id: i, method, params })); });
const evalue = (expression) => envoie('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });

await envoie('Page.enable');
await envoie('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await envoie('Page.navigate', { url: page });
await attendre(1500);
await evalue('document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode()))).then(() => 1)');
// La durée est celle écrite dans la page
const DUREE = (await evalue('DUREE')).result.value;
// Le format aussi (1920 × 1080 par défaut, 1080 × 1920 pour une vidéo verticale)
const [LARGEUR, HAUTEUR] = (await evalue("typeof LARGEUR === 'undefined' ? [1920, 1080] : [LARGEUR, HAUTEUR]")).result.value;
if (LARGEUR !== 1920 || HAUTEUR !== 1080) {
  await envoie('Emulation.setDeviceMetricsOverride', { width: LARGEUR, height: HAUTEUR, deviceScaleFactor: 1, mobile: false });
  await envoie('Page.navigate', { url: page });
  await attendre(1500);
  await evalue('document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode()))).then(() => 1)');
}
const capture = async (t, format) => {
  await evalue(`allerA(${t}); new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))`);
  const r = await envoie('Page.captureScreenshot', format === 'png' ? { format: 'png' } : { format: 'jpeg', quality: 92 });
  return Buffer.from(r.data, 'base64');
};

if (instants.length) {
  for (const t of instants) writeFileSync(join(dossier, `apercu-${t}s.png`), await capture(t, 'png'));
  console.log(`${instants.length} aperçu(s) dans ${dossier}`);
} else {
  const sortie = join(dossier, `${nom}.mp4`);
  // On écrit d'abord dans un fichier à part : l'ancienne vidéo reste lisible pendant le rendu
  const enCours = join(dossier, `${nom}.en-cours.mp4`);
  const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(IPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', enCours], { stdio: ['pipe', 'inherit', 'inherit'] });
  const total = DUREE * IPS;
  for (let i = 0; i < total; i++) {
    const image = await capture(i / IPS);
    if (!ffmpeg.stdin.write(image)) await new Promise((f) => ffmpeg.stdin.once('drain', f));
    if (i % (IPS * 5) === 0) console.log(`${Math.round(i / IPS)} s / ${DUREE} s`);
  }
  ffmpeg.stdin.end();
  await new Promise((f) => ffmpeg.on('close', f));
  renameSync(enCours, sortie);
  console.log(`Vidéo prête : ${sortie}`);
}

ws.close();
chrome.kill();
await attendre(500);
rmSync(profil, { recursive: true, force: true });
process.exit(0);
