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

export function drawFlashlightBeam(x0, y0, angle = 0, len = 720 * K, spread = 0.34, t = 0, alpha = 0.32, color = null, opts = {}) {
  if (len <= 0) return;
  const col = color || T.beam || '#FFE88A';
  const flicker = 0.96 + 0.04 * Math.sin(t * 17.3) * Math.cos(t * 7.1 + 0.8);
  const a = clamp(alpha * flicker, 0, 0.85);
  const half = spread * 0.5;
  const splash = opts.splash !== false;
  const lensStreak = opts.lensStreak !== false;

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

  // Lớp 1b: Tia thể tích nội bộ mảnh bên trong nón sáng
  const rayCount = 4;
  for (let i = 0; i < rayCount; i++) {
    const u = (i / (rayCount - 1)) - 0.5;
    const rAng = u * spread * 0.72 + Math.sin(t * 1.4 + i * 2.1) * 0.015;
    const rHalf = spread * 0.085;
    const rLen = len * (0.84 + 0.1 * Math.cos(t * 1.1 + i * 1.7));
    const rAlpha = a * (0.16 + 0.06 * Math.sin(t * 2.3 + i * 1.9));
    const gRay = c.createRadialGradient(0, 0, Math.min(6 * K, rLen * 0.2), 0, 0, rLen);
    gRay.addColorStop(0, rgba('#FFFDF2', rAlpha * 1.1));
    gRay.addColorStop(0.45, rgba(col, rAlpha * 0.55));
    gRay.addColorStop(1, rgba(col, 0));
    c.fillStyle = gRay;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, rLen, rAng - rHalf, rAng + rHalf);
    c.closePath();
    c.fill();
  }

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

  // Lớp 2b: Vệt dội sáng elip ở cuối chùm tia (bề mặt/tường)
  if (splash) {
    const sx = len * 0.95;
    const rx = Math.max(24 * K, len * 0.14);
    const ry = Math.max(24 * K, Math.tan(half) * len * 0.92);
    c.save();
    c.translate(sx, 0);
    c.scale(1, ry / Math.max(1, rx));
    const gSplash = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    gSplash.addColorStop(0, rgba('#FFFDF2', clamp(a * 0.62, 0, 0.72)));
    gSplash.addColorStop(0.42, rgba(col, clamp(a * 0.34, 0, 0.5)));
    gSplash.addColorStop(1, rgba(col, 0));
    c.fillStyle = gSplash;
    c.beginPath();
    c.arc(0, 0, rx, 0, TAU);
    c.fill();
    c.restore();
  }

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

  // Lớp 3b: Vệt flare anamorphic ngang tinh tế tại nguồn phát
  if (lensStreak) {
    const streakW = Math.max(60 * K, len * 0.18);
    const streakH = Math.max(2.5 * K, flareR * 0.16);
    c.save();
    c.rotate(-angle);
    const gStreak = c.createLinearGradient(-streakW, 0, streakW, 0);
    gStreak.addColorStop(0, rgba(col, 0));
    gStreak.addColorStop(0.32, rgba(col, a * 0.32));
    gStreak.addColorStop(0.5, rgba('#FFFFFF', clamp(a * 0.68, 0, 0.75)));
    gStreak.addColorStop(0.68, rgba(col, a * 0.32));
    gStreak.addColorStop(1, rgba(col, 0));
    c.fillStyle = gStreak;
    c.beginPath();
    c.ellipse(0, 0, streakW, streakH, 0, 0, TAU);
    c.fill();
    c.restore();
  }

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

  // Vệt nước bắn chữ V và gợn sóng tại mặt sàn/lan can nếu có opts.splashes
  if (opts.splashes) {
    const sp = typeof opts.splashes === 'object' ? opts.splashes : {};
    const sy = sp.y ?? (y + h * 0.88);
    const spCount = sp.count ?? Math.max(12, Math.round(count * 0.25));
    const spCol = sp.color || baseCol;
    const spAlpha = clamp((sp.alpha ?? 0.48) * alphaMul, 0, 1);
    const spNext = rng(hash(`rain-splash:${opts.seed || 'default'}:${spCount}:${Math.round(sy)}`));

    for (let i = 0; i < spCount; i++) {
      const sx = x + spNext() * w;
      const freq = 1.4 + spNext() * 1.6;
      const phase = spNext();
      const spreadScale = 0.75 + spNext() * 0.55;
      const life = (((t * freq + phase) % 1) + 1) % 1;
      const fade = (1 - life) * spAlpha;
      if (fade <= 0.01) continue;

      const ripR = (2.5 + life * 12) * K * spreadScale;
      c.strokeStyle = rgba(spCol, fade * 0.65);
      c.lineWidth = Math.max(0.8, 1.1 * K);
      c.beginPath();
      c.ellipse(sx, sy, ripR, ripR * 0.32, 0, 0, TAU);
      c.stroke();

      const sprayX = (3.5 + life * 9.5) * K * spreadScale;
      const sprayY = Math.sin(life * Math.PI) * (7 + spreadScale * 6) * K;
      c.strokeStyle = rgba(spCol, fade * 0.9);
      c.lineWidth = Math.max(0.9, 1.3 * K);
      c.beginPath();
      c.moveTo(sx - sprayX * 0.25, sy - sprayY * 0.35);
      c.lineTo(sx - sprayX, sy - sprayY);
      c.moveTo(sx + sprayX * 0.25, sy - sprayY * 0.35);
      c.lineTo(sx + sprayX, sy - sprayY);
      c.stroke();
    }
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

const SPLIT_TONE_PRESETS = {
  day: { hi: '#FFD691', lo: '#234B6E', hiAlpha: 0.075, loAlpha: 0.065 },
  storm: { hi: '#7DD3FC', lo: '#071220', hiAlpha: 0.075, loAlpha: 0.085 },
  freeze: { hi: '#BAE6FD', lo: '#0C1E2E', hiAlpha: 0.075, loAlpha: 0.08 },
  dusk: { hi: '#FFB870', lo: '#162436', hiAlpha: 0.08, loAlpha: 0.075 },
  night: { hi: '#7DD3FC', lo: '#08141E', hiAlpha: 0.065, loAlpha: 0.085 },
};

/**
 * Vẽ tia nắng/ánh trăng xuyên góc (God Rays) tất định bằng mode screen.
 */
export function drawGodRays(opts = {}) {
  const x0 = opts.x0 ?? W * 0.22;
  const y0 = opts.y0 ?? -H * 0.08;
  const angle = opts.angle ?? 0.52;
  const spread = opts.spread ?? 0.55;
  const len = opts.len ?? Math.max(W, H) * 1.15;
  const count = opts.count ?? 6;
  const col = opts.color || T.rim || '#7DD3FC';
  const alpha = clamp(opts.alpha ?? 0.16, 0, 0.55);
  const t = opts.t ?? 0;
  const seed = opts.seed ?? 'godrays';
  if (len <= 0 || count <= 0 || alpha <= 0) return;

  const next = rng(hash(`godrays:${seed}:${count}`));

  c.save();
  c.translate(x0, y0);
  c.rotate(angle);
  c.globalCompositeOperation = 'screen';

  // Quầng nguồn sáng dịu tại gốc tia
  const srcR = len * 0.3;
  const gSrc = c.createRadialGradient(0, 0, 0, 0, 0, srcR);
  gSrc.addColorStop(0, rgba(col, alpha * 0.45));
  gSrc.addColorStop(1, rgba(col, 0));
  c.fillStyle = gSrc;
  c.beginPath();
  c.arc(0, 0, srcR, 0, TAU);
  c.fill();

  for (let i = 0; i < count; i++) {
    const u = count > 1 ? (i / (count - 1)) - 0.5 : 0;
    const jitter = (next() - 0.5) * (spread / Math.max(2, count));
    const rayAngle = u * spread + jitter;
    const rayHalfW = (0.06 + next() * 0.08) * Math.max(0.3, spread);
    const rayLen = len * (0.78 + next() * 0.28);
    const phase = next() * TAU;
    const freq = 0.35 + next() * 0.45;
    const weight = 0.7 + next() * 0.5;
    const shimmer = 0.72 + 0.28 * Math.sin(t * freq + phase);
    const rayAlpha = clamp(alpha * shimmer * weight, 0, 0.55);

    const gRay = c.createRadialGradient(0, 0, Math.min(12 * K, rayLen * 0.15), 0, 0, rayLen);
    gRay.addColorStop(0, rgba(col, rayAlpha));
    gRay.addColorStop(0.35, rgba(col, rayAlpha * 0.52));
    gRay.addColorStop(0.78, rgba(col, rayAlpha * 0.14));
    gRay.addColorStop(1, rgba(col, 0));

    c.fillStyle = gRay;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, rayLen, rayAngle - rayHalfW, rayAngle + rayHalfW);
    c.closePath();
    c.fill();
  }

  c.restore();
}

/**
 * Chớp sét khí quyển tất định, trả về cường độ 0..1 để bối cảnh đồng bộ sáng.
 */
export function drawLightningFlash(t = 0, opts = {}) {
  const period = opts.period ?? 9.5;
  const phase = opts.phase ?? 1.4;
  const intensity = clamp(opts.intensity ?? 0.38, 0, 0.9);
  const col = opts.color || '#D8F3FF';
  const region = opts.region || null;

  if (period <= 0) return 0;
  const localT = (((t - phase) % period) + period) % period;

  let strength = 0;
  if (localT < 0.02) {
    strength = localT / 0.02;
  } else if (localT < 0.14) {
    strength = Math.pow(1 - (localT - 0.02) / 0.12, 1.6);
  } else if (localT >= 0.18 && localT < 0.21) {
    strength = ((localT - 0.18) / 0.03) * 0.62;
  } else if (localT >= 0.21 && localT < 0.36) {
    strength = Math.pow(1 - (localT - 0.21) / 0.15, 1.5) * 0.62;
  }

  strength = clamp(strength, 0, 1);
  if (strength <= 0.001) return 0;

  const rx = region ? (region.x ?? 0) : 0;
  const ry = region ? (region.y ?? 0) : 0;
  const rw = region ? (region.w ?? W) : W;
  const rh = region ? (region.h ?? H) : H;
  const a = clamp(strength * intensity, 0, 0.85);

  c.save();
  c.globalCompositeOperation = 'screen';
  const gFlash = c.createLinearGradient(rx, ry, rx, ry + rh);
  gFlash.addColorStop(0, rgba(col, a));
  gFlash.addColorStop(0.45, rgba(col, a * 0.48));
  gFlash.addColorStop(1, rgba(col, a * 0.14));
  c.fillStyle = gFlash;
  c.fillRect(rx, ry, rw, rh);
  c.restore();

  return strength;
}

/**
 * Quầng sáng halation 2 lớp (lõi trắng gắt + hào quang phim màu) ở mode screen.
 */
export function drawHalation(x, y, r, color = '#2DD4BF', alpha = 0.36) {
  if (!r || r <= 0 || alpha <= 0) return;
  const a = clamp(alpha, 0, 1);

  c.save();
  c.globalCompositeOperation = 'screen';

  const outerR = r * 2.1;
  const gOuter = c.createRadialGradient(x, y, 0, x, y, outerR);
  gOuter.addColorStop(0, rgba(color, a * 0.65));
  gOuter.addColorStop(0.38, rgba(color, a * 0.28));
  gOuter.addColorStop(0.75, rgba(color, a * 0.08));
  gOuter.addColorStop(1, rgba(color, 0));
  c.fillStyle = gOuter;
  c.beginPath();
  c.arc(x, y, outerR, 0, TAU);
  c.fill();

  const coreR = r * 0.78;
  const gCore = c.createRadialGradient(x, y, 0, x, y, coreR);
  gCore.addColorStop(0, rgba('#FFFFFF', clamp(a * 0.95, 0, 1)));
  gCore.addColorStop(0.45, rgba(color, clamp(a * 0.55, 0, 1)));
  gCore.addColorStop(1, rgba(color, 0));
  c.fillStyle = gCore;
  c.beginPath();
  c.arc(x, y, coreR, 0, TAU);
  c.fill();

  c.restore();
}

/**
 * Dải bóng tiếp xúc mềm (Ambient Occlusion) cho chân tường, góc trần và đáy vật thể.
 */
export function drawAmbientOcclusion(x, y, w, h, side = 'bottom', alpha = 0.42, color = '#04090F') {
  if (w <= 0 || h <= 0 || alpha <= 0) return;
  const a = clamp(alpha, 0, 0.95);
  const dirs = {
    bottom: [x, y + h, x, y],
    top: [x, y, x, y + h],
    left: [x, y, x + w, y],
    right: [x + w, y, x, y],
  };
  const [x0, y0, x1, y1] = dirs[side] || dirs.bottom;

  c.save();
  const grad = c.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, rgba(color, a));
  grad.addColorStop(0.28, rgba(color, a * 0.52));
  grad.addColorStop(0.68, rgba(color, a * 0.14));
  grad.addColorStop(1, rgba(color, 0));
  c.fillStyle = grad;
  c.fillRect(x, y, w, h);
  c.restore();
}

/**
 * Hạt tàn lửa bay lên hoặc bào tử lạnh trôi tất định trong vùng (x, y, w, h).
 */
export function drawEmbers(x, y, w, h, t = 0, opts = {}) {
  const count = opts.count ?? 28;
  const color = opts.color || '#FF9B42';
  const coreColor = opts.coreColor || '#FFF3C4';
  const speed = opts.speed ?? 42;
  const drift = opts.drift ?? 18;
  const alpha = clamp(opts.alpha ?? 0.8, 0, 1);
  const seed = opts.seed || 'embers';
  if (w <= 0 || h <= 0 || count <= 0 || alpha <= 0) return;

  const next = rng(hash(`embers:${seed}:${count}`));

  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.globalCompositeOperation = 'screen';

  for (let i = 0; i < count; i++) {
    const x0 = next() * w;
    const y0 = next() * h;
    const size = (1.6 + next() * 2.8) * K;
    const spMul = 0.65 + next() * 0.85;
    const phase = next() * TAU;
    const freq = 1.2 + next() * 2.4;

    const travelY = t * speed * K * spMul;
    const cy = y + (((y0 - travelY) % h) + h) % h;
    const progress = clamp(1 - (cy - y) / Math.max(1, h), 0, 1);
    const sway = Math.sin(t * freq + phase) * drift * K + Math.cos(t * (freq * 0.5) + phase * 1.3) * drift * 0.4 * K;
    const cx = x + (((x0 + sway) % w) + w) % w;

    const twinkle = 0.55 + 0.45 * Math.sin(t * (3.0 + freq) + phase * 2.1);
    const edgeFade = Math.sin(progress * Math.PI);
    const a = clamp(alpha * twinkle * (0.35 + 0.65 * edgeFade), 0, 1);

    const haloR = size * 4.8;
    const gHalo = c.createRadialGradient(cx, cy, 0, cx, cy, haloR);
    gHalo.addColorStop(0, rgba(color, clamp(a * 0.72, 0, 1)));
    gHalo.addColorStop(0.45, rgba(color, clamp(a * 0.28, 0, 1)));
    gHalo.addColorStop(1, rgba(color, 0));
    c.fillStyle = gHalo;
    c.beginPath();
    c.arc(cx, cy, haloR, 0, TAU);
    c.fill();

    if (speed > 0) {
      c.strokeStyle = rgba(color, clamp(a * 0.55, 0, 1));
      c.lineWidth = Math.max(1, size * 0.75);
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx, cy + Math.min(18 * K, size * 3.2));
      c.stroke();
    }

    c.fillStyle = rgba(coreColor, a);
    c.beginPath();
    c.arc(cx, cy, size, 0, TAU);
    c.fill();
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

  // 1b. Film split-toning dịu theo tâm trạng cảnh (soft-light 0.06–0.09)
  if (opts.grade !== false) {
    const mood = T.name || T.time || 'night';
    const preset = SPLIT_TONE_PRESETS[mood] || SPLIT_TONE_PRESETS.night;
    const hiA = clamp(opts.gradeAlpha ?? preset.hiAlpha, 0.06, 0.09);
    const loA = clamp(opts.gradeAlpha ?? preset.loAlpha, 0.06, 0.09);
    const gGrade = c.createLinearGradient(0, 0, 0, H);
    gGrade.addColorStop(0, rgba(preset.hi, hiA));
    gGrade.addColorStop(0.52, 'rgba(128,128,128,0)');
    gGrade.addColorStop(1, rgba(preset.lo, loA));
    c.globalCompositeOperation = 'soft-light';
    c.fillStyle = gGrade;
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
  c.globalCompositeOperation = 'source-over';
  c.filter = 'none';
}
