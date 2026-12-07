// Ánh sáng khí quyển, đèn pin volumetric, hạt bụi, mưa xiên, phản chiếu sàn ướt và hậu kỳ 35mm dịu
import { S, W, H, K, c, TAU, clamp, hash, rng, T, rgba } from '../core/ctx.js';

const MAX_GRAIN_ALPHA = 0.045;
const MAX_VIGNETTE_ALPHA = 0.52;

let grainTile = null;
function getGrainTile() {
  if (grainTile) return grainTile;
  const size = 256;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const gc = off.getContext('2d');
  const img = gc.createImageData(size, size);
  const d = img.data;
  const next = rng(hash('aav-35mm-grain-tile-v1'));
  for (let i = 0; i < d.length; i += 4) {
    // Nhiễu hạt 35mm tự nhiên quanh mức trung tính 128
    const n = ((next() + next()) * 0.5) * 255;
    d[i] = n;
    d[i + 1] = n;
    d[i + 2] = Math.min(255, n * 1.03);
    d[i + 3] = 255;
  }
  gc.putImageData(img, 0, 0);
  grainTile = off;
  return grainTile;
}

export function drawFlashlightBeam(x0, y0, angle = 0, len = 720 * K, spread = 0.34, t = 0, alpha = 0.32, color = null) {
  if (len <= 0) return;
  const col = color || T.beam || '#FFE88A';
  const flicker = 0.96 + 0.04 * Math.sin(t * 17.3) * Math.cos(t * 7.1 + 0.8);
  const a = clamp(alpha * flicker, 0, 0.85);
  const half = spread * 0.5;

  c.save();
  c.translate(x0, y0);
  c.rotate(angle);
  c.globalCompositeOperation = 'screen';

  // Lớp 1: Quầng tán xạ mềm rộng
  const outerHalf = half * 1.38;
  const gOuter = c.createRadialGradient(0, 0, Math.min(8 * K, len * 0.25), 0, 0, len);
  gOuter.addColorStop(0, rgba(col, a * 0.62));
  gOuter.addColorStop(0.32, rgba(col, a * 0.28));
  gOuter.addColorStop(0.75, rgba(col, a * 0.08));
  gOuter.addColorStop(1, rgba(col, 0));
  c.fillStyle = gOuter;
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, len, -outerHalf, outerHalf);
  c.closePath();
  c.fill();

  // Lớp 2: Lõi tia sáng tập trung
  const gCore = c.createRadialGradient(0, 0, Math.min(4 * K, len * 0.25), 0, 0, len * 0.92);
  gCore.addColorStop(0, rgba('#FFFDF2', a * 0.88));
  gCore.addColorStop(0.22, rgba(col, a * 0.52));
  gCore.addColorStop(0.65, rgba(col, a * 0.16));
  gCore.addColorStop(1, rgba(col, 0));
  c.fillStyle = gCore;
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, len * 0.92, -half * 0.82, half * 0.82);
  c.closePath();
  c.fill();

  // Lớp 3: Điểm chói đầu thấu kính
  const flareR = Math.max(18 * K, len * 0.075);
  const gLens = c.createRadialGradient(0, 0, 0, 0, 0, flareR);
  gLens.addColorStop(0, rgba('#FFFFFF', clamp(a * 1.4, 0, 0.9)));
  gLens.addColorStop(0.45, rgba(col, a * 0.55));
  gLens.addColorStop(1, rgba(col, 0));
  c.fillStyle = gLens;
  c.beginPath();
  c.arc(0, 0, flareR, 0, TAU);
  c.fill();

  c.restore();
}

export function drawDustCone(x0, y0, angle = 0, len = 720 * K, spread = 0.34, t = 0, count = 36, seed = 'dust') {
  const next = rng(hash(`dust:${seed}:${count}`));
  const half = spread * 0.48;
  const col = T.beam || '#FFE88A';

  c.save();
  c.translate(x0, y0);
  c.rotate(angle);
  c.globalCompositeOperation = 'screen';

  for (let i = 0; i < count; i++) {
    const baseDist = (0.08 + Math.sqrt(next()) * 0.88) * len;
    const baseRatio = (next() * 2 - 1) * 0.92;
    const speedX = (next() - 0.5) * 14 * K;
    const speedY = (next() - 0.5) * 18 * K;
    const phase = next() * TAU;
    const freq = 0.6 + next() * 1.4;
    const radius = (1.2 + next() * 2.5) * K;

    const px = baseDist + Math.sin(t * freq + phase) * 16 * K + speedX * Math.sin(t * 0.45 + phase);
    const maxY = Math.tan(half) * Math.max(20 * K, px);
    const py = baseRatio * maxY + Math.cos(t * (freq * 0.85) + phase) * 12 * K + speedY * 0.25;

    if (px < 12 * K || px > len || Math.abs(py) > maxY * 1.05) continue;

    const distFade = Math.sin(clamp(px / len, 0, 1) * Math.PI);
    const edgeFade = clamp(1 - Math.abs(py) / Math.max(1, maxY * 1.05), 0, 1);
    const twinkle = 0.55 + 0.45 * Math.sin(t * (2.2 + freq) + phase * 1.9);
    const alpha = clamp(distFade * edgeFade * twinkle * 0.65, 0, 0.72);

    c.fillStyle = rgba(col, alpha * 0.38);
    c.beginPath();
    c.arc(px, py, radius * 2.2, 0, TAU);
    c.fill();

    c.fillStyle = rgba('#FFFDF2', alpha);
    c.beginPath();
    c.arc(px, py, radius, 0, TAU);
    c.fill();
  }

  c.restore();
}

export function drawRain(x = 0, y = 0, w = W, h = H, t = 0, count = 110, slant = -0.22, opts = {}) {
  const next = rng(hash(`rain:${opts.seed || 'default'}:${count}`));
  const baseCol = opts.color || (T.time === 'day' ? '#E2F1FA' : '#BAE6FD');
  const alphaMul = clamp(opts.alpha ?? 1, 0, 1.5);

  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.lineCap = 'round';

  for (let i = 0; i < count; i++) {
    const depth = next(); // 0 = xa, 1 = gần
    const sx0 = next() * (w + Math.abs(slant) * h * 1.5);
    const sy0 = next() * h;
    const speed = (680 + depth * 920) * K;
    const len = (18 + depth * 34) * K;
    const lw = (0.8 + depth * 1.35) * K;
    const alpha = (0.14 + depth * 0.28) * alphaMul;

    const travel = t * speed;
    const spanX = w + Math.abs(slant) * h * 1.5;
    const cy = y + (((sy0 + travel) % (h + len)) + (h + len)) % (h + len) - len;
    const cx = x + (((sx0 + travel * slant) % spanX) + spanX) % spanX - Math.max(0, -slant) * h * 0.5;
    const dx = slant * len;
    const dy = len;

    c.strokeStyle = rgba(baseCol, alpha);
    c.lineWidth = lw;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + dx, cy + dy);
    c.stroke();
  }

  c.restore();
}

export function drawFloorSpill(poly, col = null, alpha = 0.28) {
  if (!Array.isArray(poly) || poly.length < 3) return;
  const color = col || T.rim || '#7DD3FC';
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [px, py] of poly) {
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }

  c.save();
  c.beginPath();
  c.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) c.lineTo(poly[i][0], poly[i][1]);
  c.closePath();

  const grad = c.createLinearGradient(0, minY, 0, maxY);
  grad.addColorStop(0, rgba(color, clamp(alpha * 1.1, 0, 0.75)));
  grad.addColorStop(0.55, rgba(color, clamp(alpha * 0.55, 0, 0.5)));
  grad.addColorStop(1, rgba(color, 0));

  c.globalCompositeOperation = 'screen';
  c.fillStyle = grad;
  c.fill();

  // Gợn phản chiếu ngang tinh tế trên sàn ướt (tất định theo tọa độ)
  c.clip();
  const next = rng(hash(`spill:${Math.round(minX)}:${Math.round(minY)}:${Math.round(maxX)}`));
  const rows = 8;
  for (let i = 0; i < rows; i++) {
    const ry = minY + ((i + 0.5) / rows) * (maxY - minY);
    const rw = (0.3 + next() * 0.55) * (maxX - minX);
    const rx = minX + next() * Math.max(1, (maxX - minX) - rw);
    c.fillStyle = rgba('#FFFFFF', clamp(alpha * (0.22 - (i / rows) * 0.16), 0, 0.18));
    c.fillRect(rx, ry, rw, Math.max(1.2, 2.2 * K));
  }

  c.restore();
}

export function drawMist(y0, y1, col = null, alpha = 0.25, t = 0) {
  const color = col || T.bg2 || '#223B4D';
  const a = clamp(alpha, 0, 0.65);

  c.save();
  const grad = c.createLinearGradient(0, y0, 0, y1);
  grad.addColorStop(0, rgba(color, 0));
  grad.addColorStop(0.42, rgba(color, a * 0.62));
  grad.addColorStop(1, rgba(color, a));
  c.fillStyle = grad;
  c.fillRect(0, y0, W, Math.max(0, y1 - y0));

  // Dải sương trôi ngang nhẹ tất định
  const next = rng(hash(`mist:${Math.round(y0)}:${Math.round(y1)}`));
  const bandH = Math.max(20, y1 - y0);
  for (let i = 0; i < 5; i++) {
    const rx = (0.22 + next() * 0.28) * W;
    const ry = (0.18 + next() * 0.24) * bandH;
    const speed = (14 + next() * 22) * K * (i % 2 === 0 ? 1 : -1);
    const xBase = next() * W;
    const cx = (((xBase + t * speed) % (W + rx * 2)) + (W + rx * 2)) % (W + rx * 2) - rx;
    const cy = y0 + (0.35 + next() * 0.55) * bandH;

    const wg = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    wg.addColorStop(0, rgba(color, a * 0.35));
    wg.addColorStop(1, rgba(color, 0));
    c.fillStyle = wg;
    c.save();
    c.translate(cx, cy);
    c.scale(1, ry / Math.max(1, rx));
    c.beginPath();
    c.arc(0, 0, rx, 0, TAU);
    c.fill();
    c.restore();
  }

  c.restore();
}

export function applyAtmospherePostFX(opts = {}) {
  const t = opts.t ?? 0;
  // Khóa trần tuyệt đối chuẩn Hybrid 1+3: grain <= 0.045, vignette <= 0.52 (không bít đen)
  const grain = clamp(opts.grain ?? T.grain ?? 0.032, 0, MAX_GRAIN_ALPHA);
  const vig = clamp(opts.vig ?? T.vig ?? 0.36, 0, MAX_VIGNETTE_ALPHA);
  const bloom = clamp(opts.bloom ?? T.bloom ?? 0.12, 0, 0.24);

  c.save();

  // 1. Soft rim / atmospheric light bloom nhẹ
  if (bloom > 0.002) {
    const bx = opts.bloomX ?? (T.time === 'day' ? W * 0.68 : W * 0.22);
    const by = opts.bloomY ?? (T.time === 'day' ? H * 0.22 : H * 0.32);
    const br = Math.max(W, H) * 0.62;
    const bCol = opts.bloomColor || T.rim || '#7DD3FC';
    const bg = c.createRadialGradient(bx, by, 0, bx, by, br);
    bg.addColorStop(0, rgba(bCol, bloom));
    bg.addColorStop(0.55, rgba(bCol, bloom * 0.35));
    bg.addColorStop(1, rgba(bCol, 0));
    c.globalCompositeOperation = 'screen';
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
  }

  // 2. Vignette dịu (tối đa 0.52, tông xanh đá phiến sâu thay vì bít đen tuyệt đối)
  if (vig > 0.002) {
    const cx = W * 0.5;
    const cy = H * 0.48;
    const r0 = Math.min(W, H) * 0.38;
    const r1 = Math.hypot(W, H) * 0.60;
    const vg = c.createRadialGradient(cx, cy, r0, cx, cy, r1);
    vg.addColorStop(0, 'rgba(6,12,18,0)');
    vg.addColorStop(0.65, rgba('#060C12', vig * 0.38));
    vg.addColorStop(1, rgba('#060C12', vig));
    c.fillStyle = vg;
    c.fillRect(0, 0, W, H);
  }

  // 3. Hạt phim 35mm tất định theo frame index (alpha <= 0.045)
  if (grain > 0.002) {
    const tile = getGrainTile();
    const frameIdx = Math.round(t * (S.fps || 30));
    const next = rng(hash(`grain-frame:${frameIdx}`));
    const ox = -Math.floor(next() * tile.width);
    const oy = -Math.floor(next() * tile.height);

    c.globalAlpha = grain;
    c.globalCompositeOperation = 'soft-light';
    for (let y = oy; y < H; y += tile.height) {
      for (let x = ox; x < W; x += tile.width) {
        c.drawImage(tile, x, y);
      }
    }
  }

  c.restore();
}
