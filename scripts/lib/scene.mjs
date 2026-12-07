// Phần dùng chung cho render.mjs và validate.mjs: nạp scene, kiểm tra tĩnh, lint chữ trong trình duyệt, chạy ffmpeg an toàn.
import fs from 'fs';
import path from 'path';
import http from 'http';
import { spawn, spawnSync, execFileSync } from 'child_process';
import { fileURLToPath, pathToFileURL } from 'url';
import { createRequire } from 'module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../..');
process.env.PATH = path.join(ROOT, 'bin') + path.delimiter + process.env.PATH;
const ENGINE_DIR = path.join(ROOT, 'engine');

const engineSource = (extra = []) => {
  const out = extra.filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, 'utf8'));
  const walk = d => {
    for (const f of fs.readdirSync(d).sort()) {
      const p = path.join(d, f);
      if (fs.statSync(p).isDirectory()) walk(p);
      else if (f.endsWith('.js')) out.push(fs.readFileSync(p, 'utf8'));
    }
  };
  if (fs.existsSync(ENGINE_DIR)) walk(ENGINE_DIR);
  return out.join('\n');
};

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.webm': 'video/webm', '.mp4': 'video/mp4', '.mov': 'video/quicktime'
};

let SERVER = null;
export function serverURL() {
  if (SERVER) return SERVER;
  SERVER = new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      let rel;
      try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
      const file = path.resolve(ROOT, '.' + rel);
      if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end(); return; }
      const size = fs.statSync(file).size, type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
      const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
      if (m) {
        const a = m[1] ? +m[1] : 0, b = m[2] ? +m[2] : size - 1;
        res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${a}-${b}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': b - a + 1 });
        fs.createReadStream(file, { start: a, end: b }).pipe(res);
      } else {
        res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes' });
        fs.createReadStream(file).pipe(res);
      }
    });
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => { srv.unref(); resolve(`http://127.0.0.1:${srv.address().port}`); });
  });
  return SERVER;
}

const toWeb = f => {
  const r = path.relative(ROOT, f);
  return r.startsWith('..') ? pathToFileURL(f).href : '/' + r.split(path.sep).map(encodeURIComponent).join('/');
};

export function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: 'inherit', ...opts });
    p.on('error', e => reject(new Error(e.code === 'ENOENT' ? `Không tìm thấy ${cmd}.` : e.message)));
    p.on('close', code => code === 0 ? resolve() : reject(new Error(`${cmd} kết thúc với mã lỗi ${code}`)));
  });
}

export function mediaDuration(file) {
  let err = '';
  try { execFileSync('ffmpeg', ['-hide_banner', '-i', file], { stdio: ['ignore', 'ignore', 'pipe'] }); }
  catch (e) { err = String(e.stderr || ''); }
  const m = /Duration:\s*(\d+):(\d+):([\d.]+)/.exec(err);
  return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : null;
}

export function loadScene(scenePath) { return JSON.parse(fs.readFileSync(scenePath, 'utf8')); }

export function prepareMedia(scene, scenePath) {
  const props = path.join(path.dirname(path.resolve(scenePath)), 'props.js');
  if (fs.existsSync(props)) scene.props = toWeb(props);
  for (const sh of scene.shots) for (const e of sh.els) if (e.src && !/^(file|https?):|^\//.test(e.src)) e.src = toWeb(path.resolve(path.dirname(scenePath), e.src));
  for (const sh of scene.shots) for (const e of sh.els) if (e.type === 'clip' && /\.(mp4|mov|m4v|ogv|ogg)$/i.test(e.src)) {
    const src = e.src.startsWith('file:') ? fileURLToPath(e.src) : e.src.startsWith('/') ? path.join(ROOT, decodeURIComponent(e.src)) : e.src;
    const cache = path.join(path.dirname(src), '.aav-cache');
    fs.mkdirSync(cache, { recursive: true });
    const dst = path.join(cache, path.basename(src).replace(/\.\w+$/, '.webm'));
    if (!fs.existsSync(dst)) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-an', '-vf', "scale='min(1920,iw)':-2", '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-crf', '24', '-b:v', '0', '-g', '15', dst]);
    e.src = toWeb(dst);
  }
  return scene;
}

function engineInfo(sceneDir) {
  const src = engineSource(sceneDir ? [path.join(sceneDir, 'props.js')] : []);
  const types = {};
  const re = /^(E|O)\.(\w+)\s*=([\s\S]*?)(?=^(?:E|O)\.\w+\s*=|^\/\/ ─|^const |^function |^export |^import |(?![\s\S]))/gm;
  let m;
  while ((m = re.exec(src))) types[m[2]] = { world: m[1] === 'E', needX: /\be\.x \*/.test(m[3]), needY: /\be\.y \*/.test(m[3]) };
  const block = name => {
    const out = [];
    const blkRe = new RegExp(`(?:^|\\n)(?:export\\s+)?const\\s+${name}\\s*=\\s*\\{\\r?\\n`, 'g');
    let hit;
    while ((hit = blkRe.exec(src))) {
      const start = hit.index + hit[0].length;
      const end = src.indexOf('\n};', start);
      if (end > start) out.push(src.slice(start, end));
    }
    return out.join('\n');
  };
  const added = name => [...src.matchAll(new RegExp(`Object\\.assign\\(${name},\\s*\\{([\\s\\S]*?)\\n\\}\\);`, 'g'))].map(x => x[1]).join('\n');
  const keys = b => [...b.matchAll(/^\s*(\w+)\s*:/gm)].map(x => x[1]);
  const collectRegistry = name => [...new Set([
    ...keys(block(name)),
    ...keys(added(name)),
    ...[...src.matchAll(new RegExp(`^\\s*${name}\\.(\\w+)\\s*=`, 'gm'))].map(x => x[1]),
    ...[...src.matchAll(new RegExp(`^\\s*${name}\\[['"](\\w+)['"]\\]\\s*=`, 'gm'))].map(x => x[1]),
  ])];
  return {
    types,
    props: collectRegistry('PROP'),
    props3d: collectRegistry('PROP_3D'),
    sets3d: collectRegistry('SET_3D'),
  };
}

const REQUIRED = {
  hud_panel: [],
  choice_ab: ['a', 'b'],
  callout: ['text'],
  sfx_text: ['text'],
  subtitle_cinema: ['text'],
  day_card: ['day'],
  inventory_popup: ['items'],
  prop: ['kind']
};
const TONES = ['amber', 'cyan', 'red', 'green', 'slate', 'light', 'dark'];
const TRANSITIONS = ['cut', 'fade', 'dip', 'whip', 'flash_light'];
const CAM_MODES_ALL = new Set([
  'still', 'breathe', 'push_stop', 'handheld_tense', 'shake', 'cuts', 'keys',
  'over_shoulder_push', 'dolly', 'orbit', 'low_angle_hero',
]);
const near = (name, list) => list.map(n => [n, lev(name, n)]).sort((a, b) => a[1] - b[1]).filter(x => x[1] <= 3).map(x => x[0])[0];
function lev(a, b) {
  const d = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    let p = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; }
  }
  return d[b.length];
}

export function checkScene(scene, scenePath, words = null) {
  const errors = [], warnings = [], info = engineInfo(path.dirname(scenePath)), dir = path.dirname(scenePath);
  const W = scene.width ?? 1080, H = scene.height ?? 1920;
  if (W % 2 || H % 2) errors.push(`width/height phải là số chẵn (đang là ${W}×${H})`);
  if (scene.mode != null && !['2d', '3d'].includes(scene.mode)) warnings.push(`mode "${scene.mode}" không hợp lệ (chọn '2d' hoặc '3d')`);
  if (!Array.isArray(scene.shots) || !scene.shots.length) { errors.push('scene không có shot nào'); return { errors, warnings }; }
  const sceneIs3D = scene.mode === '3d';
  scene.shots.forEach((sh, i) => {
    const at = `shot ${i + 1} (${sh.start}–${sh.end}s)`, dur = sh.end - sh.start;
    const is3D = sceneIs3D || sh.mode === '3d';
    if (typeof sh.start !== 'number' || typeof sh.end !== 'number' || !(dur > 0)) { errors.push(`${at}: start/end không hợp lệ`); return; }
    if (i === 0 && sh.start > .05) warnings.push(`${at}: shot đầu nên bắt đầu ở 0`);
    if (i > 0) {
      const gap = sh.start - scene.shots[i - 1].end;
      if (gap > .05) errors.push(`${at}: hở ${gap.toFixed(2)}s so với shot trước`);
      if (gap < -.05) warnings.push(`${at}: chồng ${(-gap).toFixed(2)}s lên shot trước`);
    }
    if (sh.trans && !TRANSITIONS.includes(sh.trans)) warnings.push(`${at}: trans "${sh.trans}" không hợp lệ`);
    const rawCam = sh.cam3d ?? sh.cam;
    if (rawCam != null) {
      const camMode = typeof rawCam === 'string' ? rawCam : rawCam?.mode;
      if (camMode && !CAM_MODES_ALL.has(String(camMode).trim().toLowerCase())) {
        warnings.push(`${at}: cam mode "${camMode}" không xác định`);
      }
    }
    if (is3D) {
      const bgSet = sh.bg?.set;
      if (bgSet && info.sets3d.length > 0 && !info.sets3d.includes(bgSet) && !String(bgSet).startsWith('__') && !String(bgSet).startsWith('fallback_') && !scene.props) {
        errors.push(`${at}: bg.set "${bgSet}" không có trong SET_3D, chọn: ${info.sets3d.join(', ')}`);
      }
      if (sh.hero3d !== undefined && typeof sh.hero3d !== 'boolean' && (typeof sh.hero3d !== 'object' || sh.hero3d === null || Array.isArray(sh.hero3d))) {
        errors.push(`${at}: hero3d phải là object hoặc boolean`);
      }
      if (sh.props3d !== undefined) {
        if (!Array.isArray(sh.props3d)) {
          errors.push(`${at}: props3d phải là mảng`);
        } else {
          sh.props3d.forEach((p, pi) => {
            if (!p || typeof p !== 'object' || !p.kind) errors.push(`${at}, props3d[${pi}]: thiếu trường "kind"`);
            else if (!info.props3d.includes(p.kind)) errors.push(`${at}, props3d[${pi}]: kind "${p.kind}" không có trong PROP_3D, chọn: ${info.props3d.join(', ')}`);
          });
        }
      }
    }
    if (!Array.isArray(sh.els)) { errors.push(`${at}: thiếu mảng els`); return; }
    sh.els.forEach((e, k) => {
      const el = `${at}, element ${k + 1} (${e.type})`, ty = info.types[e.type];
      if (!ty) { const s = near(String(e.type), Object.keys(info.types)); errors.push(`${el}: type không tồn tại${s ? `, có phải "${s}"?` : ''}`); return; }
      for (const f of REQUIRED[e.type] || []) if (e[f] == null) errors.push(`${el}: thiếu trường "${f}"`);
      if (e.type === 'prop' && e.kind && !info.props.includes(e.kind)) errors.push(`${el}: kind "${e.kind}" không có, chọn: ${info.props.join(', ')}`);
      if (e.type === 'callout' && e.pin3d != null && (!Array.isArray(e.pin3d) || e.pin3d.length !== 3 || e.pin3d.some(v => typeof v !== 'number'))) {
        errors.push(`${el}: pin3d phải là mảng [x, y, z]`);
      }
      if (e.type === 'callout' && e.pinName != null && (typeof e.pinName !== 'string' || !e.pinName.trim())) {
        errors.push(`${el}: pinName phải là chuỗi không rỗng`);
      }
      if (e.t0 != null && typeof e.t0 !== 'number') errors.push(`${el}: t0 phải là số`);
      else if ((e.t0 || 0) >= dur + (sh.base != null ? sh.start - sh.base : 0)) warnings.push(`${el}: t0=${e.t0} nằm ngoài shot dài ${dur.toFixed(2)}s`);
      if (e.tone && !TONES.includes(e.tone) && !/^#[0-9a-f]{6}$/i.test(e.tone)) warnings.push(`${el}: tone "${e.tone}" không hợp lệ`);
      if (e.src && !/^(https?):/.test(e.src)) { const f = e.src.startsWith('file:') ? fileURLToPath(e.src) : path.resolve(dir, e.src); if (!fs.existsSync(f)) errors.push(`${el}: không tìm thấy file ${e.src}`); }
    });
  });
  if (words && words.length) {
    const end = scene.shots.at(-1).end, last = words.at(-1)[1];
    if (end < last + .35) warnings.push(`shot cuối kết thúc ở ${end}s, chỉ ${(end - last).toFixed(2)}s sau từ cuối (${last}s)`);
    for (const sh of scene.shots.slice(1)) {
      const w = words.find(([s, e]) => sh.start > s + .08 && sh.start < e - .08);
      if (w) warnings.push(`cắt cảnh ở ${sh.start}s rơi vào giữa từ "${w[2]}" (${w[0]}–${w[1]}s)`);
    }
  }
  return { errors, warnings };
}

export const GPU_ARGS = ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan', '--enable-gpu-rasterization'];
export async function gpuRenderer(page) {
  return page.evaluate(() => {
    const g = document.createElement('canvas').getContext('webgl');
    if (!g) return 'none';
    const d = g.getExtension('WEBGL_debug_renderer_info');
    return String(d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER));
  });
}
export const isSoftware = r => /swiftshader|llvmpipe|software|none/i.test(r);
export function nvencOK() {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=256x256:d=0.1', '-c:v', 'h264_nvenc', '-f', 'null', '-'], { encoding: 'utf8' });
  return r.status === 0;
}
export async function launchBrowser(gpu = false) {
  const require = createRequire(import.meta.url);
  let pw;
  try { pw = require(require.resolve('playwright', { paths: [ROOT] })); } catch { pw = require('playwright'); }
  const exe = process.env.CHROME_PATH || undefined;
  const args = ['--allow-file-access-from-files'].concat(gpu ? GPU_ARGS : []);
  for (const o of [{ executablePath: exe }, { channel: 'chrome' }, { channel: 'msedge' }]) {
    try { return await pw.chromium.launch({ ...o, args }); }
    catch (e) { if (o.channel === 'msedge') throw new Error('Không tìm thấy trình duyệt Chromium/Chrome/Edge.\n' + e.message); }
  }
}

export async function openEngine(browser, scene) {
  const W = scene.width || 1080, H = scene.height || 1920;
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  let pageErr = null;
  page.on('pageerror', e => { pageErr = e; });
  await page.addInitScript(s => { window.SCENE = s; }, scene);
  await page.goto((await serverURL()) + '/engine/index.html');
  if (pageErr) throw new Error('Lỗi trang engine: ' + pageErr.message);
  await page.evaluate(() => window.READY);
  page.checkError = () => { if (pageErr) throw new Error('Lỗi trang engine: ' + pageErr.message); };
  return page;
}

export async function lintScene(page, scene) {
  const times = new Set();
  for (const sh of scene.shots) for (const e of sh.els) {
    const t0 = e.t0 || 0, show = Math.min(t0 + .7, t0 + (e.dur ?? 99) - .3, sh.end - sh.start - .05);
    if (show >= t0 && show > .15) times.add(Math.round((sh.start + show) * 10) / 10);
  }
  const seen = new Map();
  for (const t of [...times].sort((a, b) => a - b)) for (const p of await page.evaluate(t => window.lint(t), t)) {
    const key = p.kind + '|' + p.text + '|' + (p.other || '');
    if (!seen.has(key)) seen.set(key, { ...p, t });
  }
  return [...seen.values()].map(p =>
    p.kind === 'contrast' ? `${p.t}s: chữ "${p.text}" khó đọc trên nền (tương phản ${p.ratio}:1, nên ≥ 2:1)` :
    p.kind === 'overflow' ? `${p.t}s: chữ "${p.text}" tràn ra ngoài khung hình` :
    p.kind === 'safezone' ? `${p.t}s: chữ "${p.text}" chạm vùng che Shorts (${p.zone})` :
    `${p.t}s: chữ "${p.text}" đè lên "${p.other}"`
  );
}

export function printReport({ errors, warnings }, lint = []) {
  for (const e of errors) console.log('  LỖI   ' + e);
  for (const w of warnings) console.log('  CHÚ Ý ' + w);
  for (const w of lint) console.log('  HÌNH  ' + w);
  if (!errors.length && !warnings.length && !lint.length) console.log('  Không phát hiện vấn đề nào.');
}
