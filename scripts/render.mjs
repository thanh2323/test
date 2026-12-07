// node scripts/render.mjs scene.json out.mp4 [--audio mix.wav] [--music bed.mp3] [--srt subs.srt] [--workers N] [--gpu auto|off] [--draft]
// node scripts/render.mjs scene.json x.mp4 --stills 1,2.5,7 [--dir stills/]
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { loadScene, prepareMedia, checkScene, launchBrowser, openEngine, lintScene, printReport, run, mediaDuration, gpuRenderer, isSoftware, nvencOK } from './lib/scene.mjs';

const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, has = k => a.includes(k);
if (!a[0] || !a[1]) { console.log('Cách dùng: node scripts/render.mjs scene.json out.mp4 [--audio mix.wav] [--srt subs.srt] [--draft] [--stills 1,2 --dir stills]'); process.exit(2); }
const scenePath = a[0], out = a[1], scene = loadScene(scenePath);
if (has('--draft')) {
  scene.width = Math.round((scene.width || 1080) / 4) * 2;
  scene.height = Math.round((scene.height || 1920) / 4) * 2;
  scene.fps = Math.min(30, scene.fps || 30);
  console.log(`Bản nháp: ${scene.width}×${scene.height}, ${scene.fps} khung/giây`);
}
const fail = msg => { console.error('\n' + msg); process.exit(1); };

const report = checkScene(scene, scenePath);
if (report.errors.length || report.warnings.length) { console.log('Kiểm tra scene:'); printReport(report); }
if (report.errors.length && !has('--force')) fail('Dừng render vì scene có LỖI (sửa lại, hoặc thêm --force).');
prepareMedia(scene, scenePath);
const W = scene.width || 1080, H = scene.height || 1920, FPS = scene.fps || 30, DUR = scene.shots.at(-1).end, N = Math.round(DUR * FPS);

const snap = page => page.screenshot({ type: 'jpeg', quality: 92, clip: { x: 0, y: 0, width: W, height: H } });
const shot = (page, t) => page.evaluate(async t => {
  await window.render(t);
  try { return document.getElementById('c').toDataURL('image/jpeg', .92).slice(23); } catch { return null; }
}, t).then(b64 => b64 ? Buffer.from(b64, 'base64') : snap(page));

async function openSceneBrowser() {
  const wantsGpu = (scene.mode === '3d' || (Array.isArray(scene.shots) && scene.shots.some(s => s && s.mode === '3d'))) && (opt('--gpu') || 'auto') !== 'off';
  if (wantsGpu) {
    let browser = null;
    try {
      browser = await launchBrowser(true);
      const page = await openEngine(browser, scene);
      const rendererName = await gpuRenderer(page);
      if (rendererName !== 'none') return { browser, page };
      await browser.close();
    } catch {
      if (browser) await browser.close().catch(() => {});
    }
  }
  const browser = await launchBrowser(false);
  const page = await openEngine(browser, scene);
  return { browser, page };
}

if (opt('--stills')) {
  const dir = opt('--dir') || 'stills';
  fs.mkdirSync(dir, { recursive: true });
  const { browser, page } = await openSceneBrowser();
  try {
    for (const t of opt('--stills').split(',').map(Number)) fs.writeFileSync(path.join(dir, `t_${t}.jpg`), await shot(page, t));
    page.checkError();
    if (!has('--no-lint')) { const l = await lintScene(page, scene); if (l.length) { console.log('Vấn đề hình ảnh:'); printReport({ errors: [], warnings: [] }, l); } }
  } finally { await browser.close(); }
  console.log('Đã xuất ảnh tĩnh ->', dir);
  process.exit(0);
}

const audio = opt('--audio'), music = opt('--music'), srt = opt('--srt');
for (const f of [audio, music, srt]) if (f && !fs.existsSync(f)) fail('Không tìm thấy file: ' + f);
if (audio) {
  const d = mediaDuration(audio);
  if (d && d > DUR + .3) console.log(`CHÚ Ý: giọng dài ${d.toFixed(2)}s nhưng scene chỉ dài ${DUR}s.`);
  if (d && d < DUR - 2) console.log(`CHÚ Ý: giọng chỉ dài ${d.toFixed(2)}s, ${(DUR - d).toFixed(1)}s cuối không có tiếng.`);
}

const ROOTDIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sha = x => crypto.createHash('sha1').update(x).digest('hex');
const filesUnder = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? filesUnder(path.join(d, e.name)) : [path.join(d, e.name)]).sort();
const ENGINE_HASH = sha(filesUnder(path.join(ROOTDIR, 'engine')).concat([path.join(ROOTDIR, 'scripts/render.mjs'), path.join(ROOTDIR, 'scripts/lib/scene.mjs')]).map(f => f + fs.readFileSync(f, 'utf8')).join('\n'));
const sceneDir = path.dirname(path.resolve(scenePath));
const cacheDir = path.join(sceneDir, '.render-cache', path.basename(scenePath, '.json'), has('--draft') ? 'draft' : 'full');
fs.mkdirSync(cacheDir, { recursive: true });
const propsFile = path.join(sceneDir, 'props.js'), PROPS = fs.existsSync(propsFile) ? fs.readFileSync(propsFile, 'utf8') : '';
const { shots: _s, ...GLOBAL } = scene;
const mediaSig = sh => sh.els.filter(e => e.src).map(e => {
  const f = e.src.startsWith('/') ? path.join(ROOTDIR, decodeURIComponent(e.src)) : e.src;
  try { const st = fs.statSync(f); return f + st.size + st.mtimeMs; } catch { return e.src; }
});
const CHUNK = Math.round(FPS * 3);
const segOf = mode => scene.shots.map((sh, i) => {
  const a0 = Math.ceil(sh.start * FPS - 1e-6), b0 = i === scene.shots.length - 1 ? N : Math.ceil(scene.shots[i + 1].start * FPS - 1e-6);
  const prev = scene.shots[i - 1], next = scene.shots[i + 1];
  const dep = { prev: prev && ['fade', 'whip', 'flash_light'].includes(sh.trans) ? prev : null, nextDip: next && next.trans === 'dip' ? [next.trans, next.dip] : null, end: sh.end > DUR - .7 ? DUR : null };
  const base = JSON.stringify([ENGINE_HASH, mode.gpu, mode.nvenc, GLOBAL, PROPS, sh, dep, mediaSig(sh)]), outSeg = [];
  for (let k = a0; k < b0; k += CHUNK) { const kb = Math.min(b0, k + CHUNK); outSeg.push({ i, a: k, b: kb, file: path.join(cacheDir, sha(base + `|${k}|${kb}`).slice(0, 20) + '.mp4') }); }
  return outSeg;
}).flat().filter(sg => sg.b > sg.a);

const tmp = fs.mkdtempSync(path.join(path.dirname(path.resolve(out)), '.aav-render-'));
let done = 0, todo = 0; const t0 = Date.now();
const progress = () => process.stdout.write(`\rĐang render ${done}/${todo} khung hình mới (${((Date.now() - t0) / 1000).toFixed(0)}s)`);

const X264 = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-maxrate', '12M', '-bufsize', '24M'];
const NVENC = ['-c:v', 'h264_nvenc', '-preset', 'p5', '-rc', 'vbr', '-cq', '23', '-b:v', '0', '-maxrate', '20M', '-bufsize', '40M'];

async function renderSeg(page, sg, mode) {
  const part = sg.file + '.part.mp4';
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', ...(mode.nvenc ? NVENC : X264), '-pix_fmt', 'yuv420p', '-r', String(FPS), part], { stdio: ['pipe', 'inherit', 'inherit'] });
  const ffDone = new Promise((res, rej) => {
    ff.on('error', e => rej(new Error(e.code === 'ENOENT' ? 'Không tìm thấy ffmpeg.' : e.message)));
    ff.on('close', c => c === 0 ? res() : rej(new Error(`ffmpeg (shot ${sg.i + 1}) thoát với mã ${c}`)));
  });
  ff.stdin.on('error', () => {});
  try {
    for (let f = sg.a; f < sg.b; f++) {
      const buf = await shot(page, f / FPS);
      if (!ff.stdin.write(buf)) await Promise.race([new Promise(r => ff.stdin.once('drain', r)), ffDone]);
      if (++done % 30 === 0) progress();
    }
    page.checkError();
  } finally { ff.stdin.end(); }
  return { done: ffDone.then(() => fs.renameSync(part, sg.file)) };
}

async function renderAll(mode) {
  const segs = segOf(mode), miss = segs.filter(sg => has('--no-cache') || !fs.existsSync(sg.file)).sort((x, y) => (y.b - y.a) - (x.b - x.a));
  todo = miss.reduce((s, sg) => s + sg.b - sg.a, 0); done = 0;
  console.log(`Đoạn: ${segs.length} (${scene.shots.length} shot) · dùng lại ${segs.length - miss.length} · render mới ${miss.length} (${todo} khung)`);
  const maxW = mode.nvenc ? 3 : 6;
  const workers = Math.max(1, Math.min(+opt('--workers') || Math.min(maxW, Math.max(1, os.cpus().length - 2)), miss.length));
  const queue = [...miss]; let failed = false;
  await Promise.all([...Array(miss.length ? workers : 0)].map(async () => {
    const browser = await launchBrowser(mode.gpu);
    try {
      const page = await openEngine(browser, scene);
      if (mode.gpu && isSoftware(await gpuRenderer(page))) throw new Error('GPU_FALLBACK: một luồng không nhận được GPU');
      const enc = [];
      for (let sg; !failed && (sg = queue.shift());) enc.push((await renderSeg(page, sg, mode)).done.catch(e => { failed = true; throw e; }));
      await Promise.all(enc);
    } finally { await browser.close(); }
  }));
  return segs;
}

async function pickMode() {
  if ((opt('--gpu') || 'auto') === 'off') return { gpu: false, nvenc: false, label: 'CPU (--gpu off)' };
  let r = 'none';
  try { const b = await launchBrowser(true); try { r = await gpuRenderer(await openEngine(b, scene)); } finally { await b.close(); } } catch {}
  const gpu = !isSoftware(r), nvenc = gpu && nvencOK();
  if (gpu && nvenc) return { gpu, nvenc, label: `GPU (${r.replace(/^ANGLE \(|\)$/g, '').split(',').slice(0, 2).join(',').trim()}) + NVENC` };
  return { gpu: false, nvenc: false, label: `CPU (${gpu ? 'NVENC không dùng được' : 'Chromium không nhận GPU'})` };
}

const silent = path.join(tmp, 'silent.mp4');
try {
  if (!has('--no-lint')) {
    const { browser, page } = await openSceneBrowser();
    try {
      const l = await lintScene(page, scene);
      if (l.length) { console.log('Vấn đề hình ảnh:'); printReport({ errors: [], warnings: [] }, l); }
    } finally { await browser.close(); }
  }
  let mode = await pickMode();
  console.log('Chế độ render:', mode.label);
  let segs;
  try { segs = await renderAll(mode); }
  catch (e) {
    if (!mode.gpu) throw e;
    console.log(`\nRender GPU lỗi (${e.message.split('\n')[0]}), chuyển về CPU...`);
    mode = { gpu: false, nvenc: false, label: 'CPU' };
    segs = await renderAll(mode);
  }
  if (todo) progress();
  fs.writeFileSync(path.join(tmp, 'list.txt'), segs.map(s => `file '${s.file.replace(/'/g, "'\\''")}'`).join('\n'));
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-c', 'copy', silent]);
  const keep = new Set(segs.map(s => path.basename(s.file)));
  for (const f of fs.readdirSync(cacheDir)) if (!keep.has(f) && fs.statSync(path.join(cacheDir, f)).isFile()) fs.rmSync(path.join(cacheDir, f), { force: true });
} catch (e) { fs.rmSync(tmp, { recursive: true, force: true }); fail('Render thất bại: ' + e.message); }

if (!audio && !music && !srt) { fs.renameSync(silent, out); fs.rmSync(tmp, { recursive: true, force: true }); console.log('\nHoàn tất:', out); process.exit(0); }
const args = ['-y', '-loglevel', 'error', '-i', silent]; let idx = 1;
const ai = audio ? (args.push('-i', audio), idx++) : null;
const mi = music ? (args.push('-stream_loop', '-1', '-i', music), idx++) : null;
const si = srt ? (args.push('-i', srt), idx++) : null;
if (ai != null || mi != null) {
  const fc = ai != null && mi != null ? `[${mi}:a]volume=0.16[m];[${ai}:a][m]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5[a]`
    : mi != null ? `[${mi}:a]volume=0.35,loudnorm=I=-14:TP=-1.5[a]` : `[${ai}:a]anull[a]`;
  args.push('-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:a', 'aac', '-b:a', '192k');
} else args.push('-map', '0:v');
if (si != null) args.push('-map', `${si}:s`, '-c:s', 'mov_text', '-metadata:s:s:0', `language=${(scene.lang || 'vi').startsWith('vi') ? 'vie' : 'eng'}`);
args.push('-t', String(DUR), '-c:v', 'copy', '-movflags', '+faststart', out);
try { await run('ffmpeg', args); }
catch (e) {
  const keep = out.replace(/\.mp4$/i, '') + '_silent.mp4';
  fs.renameSync(silent, keep); fs.rmSync(tmp, { recursive: true, force: true });
  fail(`Ghép âm thanh thất bại (${e.message}). Giữ lại: ${keep}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log('\nHoàn tất:', out);
