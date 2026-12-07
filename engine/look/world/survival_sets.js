// Kho 6+1 bối cảnh sinh tồn bản địa Việt Nam — Nâng cấp 3 lớp Parallax Điện ảnh (far / mid / fg)
import {
  W, H, PORTRAIT, K, c, TAU, clamp, lerp, hash, rng,
  T, BG_SET, BG_LAYERS, rrect, rgba,
} from '../../core/ctx.js';
import {
  drawRain, drawFloorSpill, drawMist,
  drawGodRays, drawLightningFlash, drawHalation, drawAmbientOcclusion, drawEmbers,
} from '../atmosphere.js';
import {
  getConcretePattern, getWetFloorPattern, getRainGlassOverlay,
  getOrganicFogTile, fillTexturedRect,
} from '../textures.js';

const OVX = W * 0.25;
const OVY = H * 0.18;

// Nét nền hòa màu (color-held lineart) giúp chủ thể Anh Áo Vàng bật nổi rõ rệt
const ARCHITECTURAL_INKS = {
  corridor: { day: '#203747', dusk: '#162736', night: '#122230' },
  basement: { day: '#1C2E3C', dusk: '#13222E', night: '#101D28' },
  market:   { day: '#22394A', dusk: '#162736', night: '#11212F' },
  rooftop:  { day: '#283D4D', dusk: '#1D3040', night: '#132330' },
  street:   { day: '#243A4A', dusk: '#1A2B3A', night: '#12212E' },
  forest:   { day: '#1B3438', dusk: '#14262B', night: '#0E1C22' },
  plan:     { day: '#1C3C52', dusk: '#132A3D', night: '#102536' },
};

function inkHold(setKey, time) {
  const pal = ARCHITECTURAL_INKS[setKey] || ARCHITECTURAL_INKS.corridor;
  return pal[time] || pal.night;
}

function resolveTime(bg) {
  const raw = (bg && bg.time) || T.time || 'night';
  if (raw === 'day' || raw === 'dusk' || raw === 'night') return raw;
  if (raw === 'freeze') return 'dusk';
  return 'night';
}

function makeCompatSet(layer) {
  return (bg = {}, t = 0, tl = 0, sh = null) => {
    for (const key of ['far', 'mid']) {
      if (typeof layer[key] === 'function') {
        c.save();
        layer[key](bg, t, tl, sh);
        c.restore();
      }
    }
    const useFg = typeof layer.fg === 'function' && ((bg && bg.fg) ?? layer.defaultFg ?? true);
    if (useFg) {
      c.save();
      layer.fg(bg, t, tl, sh);
      c.restore();
    }
  };
}

function drawSkyGradient(time) {
  const pal =
    time === 'day'
      ? ['#234B6E', '#4B869E', '#F7D294']
      : time === 'dusk'
        ? ['#162436', '#3A4F6B', '#D98E54']
        : ['#0C1926', '#162C3E', '#264257'];
  const g = c.createLinearGradient(0, -OVY, 0, H + OVY);
  g.addColorStop(0, pal[0]);
  g.addColorStop(0.52, pal[1]);
  g.addColorStop(1, pal[2]);
  c.fillStyle = g;
  c.fillRect(-OVX, -OVY, W + OVX * 2, H + OVY * 2);
  return pal;
}

function drawTiledOverlay(tile, x, y, w, h, alpha = 0.25, composite = 'source-over', scrollX = 0, scrollY = 0) {
  if (!tile || w <= 0 || h <= 0 || alpha <= 0) return;
  const tw = tile.width || 256;
  const th = tile.height || 256;
  const ox = ((scrollX % tw) + tw) % tw;
  const oy = ((scrollY % th) + th) % th;
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.globalAlpha = clamp(alpha, 0, 1);
  c.globalCompositeOperation = composite;
  for (let py = y - oy; py < y + h; py += th) {
    for (let px = x - ox; px < x + w; px += tw) {
      c.drawImage(tile, px, py);
    }
  }
  c.restore();
}

// Khung cột/bậu cửa kiến trúc tiền cảnh tự nhiên ở rìa ngoài (không có viền sáng giả tạo, an toàn 100% tâm & 9:16)
function drawArchitecturalEdgeJambs(leftW, rightW, colDark, colStep, feather = 14 * K) {
  c.save();
  if (leftW > 0) {
    const stepW = Math.max(4 * K, leftW * 0.24);
    c.fillStyle = colDark;
    c.fillRect(-OVX, -OVY, OVX + leftW - stepW, H + OVY * 2);
    c.fillStyle = colStep;
    c.fillRect(leftW - stepW, -OVY, stepW, H + OVY * 2);
    const lg = c.createLinearGradient(leftW, 0, leftW + feather, 0);
    lg.addColorStop(0, rgba(colDark, 0.58));
    lg.addColorStop(1, rgba(colDark, 0));
    c.fillStyle = lg;
    c.fillRect(leftW, -OVY, feather, H + OVY * 2);
  }
  if (rightW > 0) {
    const rx0 = W - rightW;
    const stepW = Math.max(4 * K, rightW * 0.24);
    c.fillStyle = colDark;
    c.fillRect(rx0 + stepW, -OVY, rightW - stepW + OVX, H + OVY * 2);
    c.fillStyle = colStep;
    c.fillRect(rx0, -OVY, stepW, H + OVY * 2);
    const rg = c.createLinearGradient(rx0, 0, rx0 - feather, 0);
    rg.addColorStop(0, rgba(colDark, 0.58));
    rg.addColorStop(1, rgba(colDark, 0));
    c.fillStyle = rg;
    c.fillRect(rx0 - feather, -OVY, feather, H + OVY * 2);
  }
  c.restore();
}

// Vẽ chữ kiến trúc EXIT bằng đường vector gọn (0 fillText để lint.js sạch 100%)
function drawVectorEXIT(cx, cy, w, h, col) {
  const lh = h * 0.52;
  const lw = w * 0.13;
  const gap = w * 0.065;
  const total = lw * 4 + gap * 3;
  let x = cx - total * 0.5;
  const y0 = cy - lh * 0.5;
  const y1 = cy + lh * 0.5;

  c.save();
  c.strokeStyle = col;
  c.lineWidth = Math.max(2, h * 0.085);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  c.beginPath();
  c.moveTo(x + lw, y0); c.lineTo(x, y0); c.lineTo(x, y1); c.lineTo(x + lw, y1);
  c.moveTo(x, cy); c.lineTo(x + lw * 0.85, cy);
  c.stroke();
  x += lw + gap;

  c.beginPath();
  c.moveTo(x, y0); c.lineTo(x + lw, y1);
  c.moveTo(x + lw, y0); c.lineTo(x, y1);
  c.stroke();
  x += lw + gap;

  c.beginPath();
  c.moveTo(x + lw * 0.5, y0); c.lineTo(x + lw * 0.5, y1);
  c.moveTo(x + lw * 0.15, y0); c.lineTo(x + lw * 0.85, y0);
  c.moveTo(x + lw * 0.15, y1); c.lineTo(x + lw * 0.85, y1);
  c.stroke();
  x += lw + gap;

  c.beginPath();
  c.moveTo(x, y0); c.lineTo(x + lw, y0);
  c.moveTo(x + lw * 0.5, y0); c.lineTo(x + lw * 0.5, y1);
  c.stroke();

  c.restore();
}

// Vẽ số tầng kiến trúc dạng vector stencil ("14" hoặc "B2")
function drawWallStencil(kind, x, y, sz, col) {
  c.save();
  c.strokeStyle = col;
  c.lineWidth = Math.max(2.6, sz * 0.13);
  c.lineCap = 'square';
  c.lineJoin = 'miter';
  const w = sz * 0.52;
  const h = sz;

  if (kind === '14') {
    c.beginPath();
    c.moveTo(x, y + h * 0.2);
    c.lineTo(x + w * 0.38, y);
    c.lineTo(x + w * 0.38, y + h);
    c.stroke();
    const x4 = x + w * 0.9;
    c.beginPath();
    c.moveTo(x4 + w * 0.72, y + h);
    c.lineTo(x4 + w * 0.72, y);
    c.lineTo(x4, y + h * 0.64);
    c.lineTo(x4 + w * 0.92, y + h * 0.64);
    c.stroke();
  } else if (kind === 'B2') {
    c.beginPath();
    c.moveTo(x, y); c.lineTo(x, y + h);
    c.moveTo(x, y); c.lineTo(x + w * 0.65, y); c.quadraticCurveTo(x + w, y + h * 0.24, x + w * 0.6, y + h * 0.48);
    c.lineTo(x, y + h * 0.48);
    c.moveTo(x + w * 0.62, y + h * 0.48); c.quadraticCurveTo(x + w * 1.05, y + h * 0.74, x + w * 0.65, y + h);
    c.lineTo(x, y + h);
    c.stroke();
    const x2 = x + w * 1.2;
    c.beginPath();
    c.moveTo(x2, y + h * 0.24);
    c.quadraticCurveTo(x2 + w * 0.45, y - h * 0.08, x2 + w * 0.85, y + h * 0.22);
    c.quadraticCurveTo(x2 + w * 0.95, y + h * 0.46, x2, y + h);
    c.lineTo(x2 + w * 0.92, y + h);
    c.stroke();
  }
  c.restore();
}

// Lưới cửa sổ thưa trên các tòa cao ốc VN ở hậu cảnh (không dùng fillText)
function drawDistantWindows(bx, by, bw, bh, time, next, litChance = 0.20, warmCol = '#F4B41A') {
  const cols = Math.max(2, Math.floor(bw / (18 * K)));
  const rows = Math.max(2, Math.floor(bh / (24 * K)));
  const padX = bw * 0.16;
  const padY = bh * 0.10;
  const cw = (bw - padX * 2) / cols;
  const rh = (bh - padY * 2) / rows;
  const winW = Math.max(2.2 * K, cw * 0.48);
  const winH = Math.max(3.2 * K, rh * 0.50);

  for (let r = 0; r < rows; r++) {
    for (let cl = 0; cl < cols; cl++) {
      const p = next();
      if (p > litChance) continue;
      const wx = bx + padX + cl * cw + (cw - winW) * 0.5;
      const wy = by + padY + r * rh + (rh - winH) * 0.5;
      const isWarm = next() < 0.72;
      c.fillStyle = time === 'day'
        ? rgba('#CBE8F8', 0.26)
        : isWarm
          ? rgba(warmCol, time === 'dusk' ? 0.62 : 0.48)
          : rgba('#7DD3FC', 0.26);
      c.fillRect(wx, wy, winW, winH);
    }
  }
}

// Vẽ bồn nước Inox nằm ngang đặc trưng sân thượng Việt Nam (có đường ống cấp thoát & bóng đổ)
function drawRooftopInoxTank(x, y, w, h, time, ink, showPipes = true) {
  const r = h * 0.48;
  const isDay = time === 'day';
  c.save();

  const footY = y + h * 1.62;
  c.fillStyle = rgba('#04090F', isDay ? 0.24 : 0.36);
  c.beginPath();
  c.ellipse(x + w * 0.52, footY + 3 * K, w * 0.52, 8 * K, 0, 0, TAU);
  c.fill();

  if (showPipes) {
    c.strokeStyle = ink;
    c.lineWidth = Math.max(2.0, 2.5 * K);
    c.fillStyle = isDay ? '#6B8296' : '#283B4A';
    rrect(x + w * 0.72, y + h * 0.85, 8 * K, footY - (y + h * 0.85), 2 * K);
    c.fill();
    c.stroke();
    rrect(x + w * 0.72, footY - 8 * K, w * 0.34, 7 * K, 2 * K);
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(x + w * 0.76, footY - 22 * K, 6.5 * K, 0, TAU);
    c.fillStyle = '#C83E37';
    c.fill();
    c.stroke();
  }

  c.strokeStyle = ink;
  c.lineWidth = Math.max(2.6, 3.6 * K);
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x + w * 0.20, y + h * 0.88);
  c.lineTo(x + w * 0.14, footY);
  c.moveTo(x + w * 0.80, y + h * 0.88);
  c.lineTo(x + w * 0.86, footY);
  c.moveTo(x + w * 0.16, y + h * 1.32);
  c.lineTo(x + w * 0.84, y + h * 1.32);
  c.moveTo(x + w * 0.20, y + h * 1.02);
  c.lineTo(x + w * 0.80, y + h * 1.48);
  c.stroke();

  const g = c.createLinearGradient(0, y, 0, y + h);
  if (isDay) {
    g.addColorStop(0, '#E2ECF3');
    g.addColorStop(0.24, '#B9CCD9');
    g.addColorStop(0.56, '#849BAE');
    g.addColorStop(0.84, '#5D7385');
    g.addColorStop(1, '#445869');
  } else if (time === 'dusk') {
    g.addColorStop(0, '#7892A6');
    g.addColorStop(0.35, '#4A6174');
    g.addColorStop(1, '#223342');
  } else {
    g.addColorStop(0, '#5A768C');
    g.addColorStop(0.35, '#334B5E');
    g.addColorStop(1, '#1A2B3A');
  }
  rrect(x, y, w, h, r);
  c.fillStyle = g;
  c.fill();

  c.save();
  c.clip();
  c.fillStyle = rgba('#FFFFFF', isDay ? 0.38 : 0.18);
  c.fillRect(x + r * 0.35, y + h * 0.13, w - r * 0.7, h * 0.15);
  c.fillStyle = rgba(isDay ? '#FFE6A3' : '#7DD3FC', isDay ? 0.20 : 0.14);
  c.fillRect(x + r * 0.2, y + h * 0.74, w - r * 0.4, h * 0.12);
  c.strokeStyle = rgba(ink, 0.34);
  c.lineWidth = 1.8 * K;
  for (const frac of [0.28, 0.5, 0.72]) {
    c.beginPath();
    c.moveTo(x + w * frac, y);
    c.lineTo(x + w * frac, y + h);
    c.stroke();
  }
  c.restore();

  rrect(x, y, w, h, r);
  c.strokeStyle = ink;
  c.lineWidth = Math.max(2.2, 2.7 * K);
  c.stroke();

  rrect(x + w * 0.43, y - h * 0.11, w * 0.14, h * 0.13, 3 * K);
  c.fillStyle = isDay ? '#9FB1C0' : '#334657';
  c.fill();
  c.stroke();
  c.restore();
}

function corridorMetrics() {
  const bx0 = PORTRAIT ? W * 0.16 : W * 0.34;
  const bx1 = PORTRAIT ? W * 0.84 : W * 0.71;
  const by0 = PORTRAIT ? H * 0.24 : H * 0.21;
  const by1 = PORTRAIT ? H * 0.72 : H * 0.69;
  const winPoly = [
    [W * 0.055, by0 + H * 0.03],
    [bx0 * 0.68, by0 + H * 0.08],
    [bx0 * 0.68, by1 - H * 0.02],
    [W * 0.055, H * 0.77],
  ];
  return { bx0, bx1, by0, by1, winPoly };
}

// ── 1. Hành lang chung cư mất điện (corridor_blackout) ───────────────────────
const CORRIDOR_LAYER = {
  defaultFg: true,
  far: (bg = {}, _t = 0, tl = 0) => {
    const time = resolveTime(bg);
    const isDay = time === 'day';
    const isDusk = time === 'dusk';

    const skyG = c.createLinearGradient(0, -OVY, 0, H + OVY);
    if (isDay) {
      skyG.addColorStop(0, '#5D96B2');
      skyG.addColorStop(0.55, '#9EC7D9');
      skyG.addColorStop(1, '#DCEAF0');
    } else if (isDusk) {
      skyG.addColorStop(0, '#1D3348');
      skyG.addColorStop(0.55, '#3D566D');
      skyG.addColorStop(1, '#825B4B');
    } else {
      skyG.addColorStop(0, '#1B3447');
      skyG.addColorStop(0.55, '#2C5069');
      skyG.addColorStop(1, '#132736');
    }
    c.fillStyle = skyG;
    c.fillRect(-OVX, -OVY, W + OVX * 2, H + OVY * 2);

    const flash = !isDay
      ? drawLightningFlash(tl, {
          period: 8.4,
          phase: 0.9,
          intensity: 0.36,
          color: '#D8F3FF',
          region: { x: -OVX, y: -OVY, w: W * 0.75 + OVX, h: H + OVY * 2 },
        })
      : 0;

    const { bx0, by1 } = corridorMetrics();
    const wx0 = -OVX * 0.4;
    const wSpan = Math.max(W * 0.38, bx0) + OVX * 0.4;
    const baseLine = Math.max(by1, H * 0.78);
    const next = rng(hash('corridor-far-city-v2'));
    const blocks = 6;
    const step = wSpan / blocks;
    for (let i = 0; i < blocks; i++) {
      const bw = step * (0.72 + next() * 0.36);
      const bh = (0.24 + next() * 0.24) * H;
      const bx = wx0 + i * step;
      const by = baseLine - bh;
      c.fillStyle = isDay
        ? '#45657A'
        : flash > 0.1
          ? '#244157'
          : '#112230';
      c.fillRect(bx, by, bw, bh + H * 0.2);
      drawDistantWindows(bx, by, bw, bh, time, next, isDay ? 0.10 : 0.26, '#F4B41A');
      if (flash > 0.12) {
        c.strokeStyle = rgba('#CBE8F8', clamp(flash * 0.55, 0, 0.5));
        c.lineWidth = 2 * K;
        c.beginPath();
        c.moveTo(bx, by);
        c.lineTo(bx + bw, by);
        c.stroke();
      }
    }
    c.fillStyle = isDay ? '#365264' : '#0E1C28';
    c.fillRect(wx0 + wSpan * 0.28, baseLine - H * 0.44, wSpan * 0.26, H * 0.52);
    c.fillRect(wx0 + wSpan * 0.62, baseLine - H * 0.36, wSpan * 0.28, H * 0.44);
  },

  mid: (bg = {}, _t = 0, tl = 0) => {
    const time = resolveTime(bg);
    const isDay = time === 'day';
    const isDusk = time === 'dusk';
    const ink = inkHold('corridor', time);
    const { bx0, bx1, by0, by1, winPoly } = corridorMetrics();

    const wallBack = isDay ? '#446378' : isDusk ? '#283D50' : '#1E3242';
    const wallSide = isDay ? '#344F63' : isDusk ? '#1E3040' : '#172736';
    const ceilCol = isDay ? '#2A4050' : isDusk ? '#182634' : '#11202D';
    const floorTop = isDay ? '#2F4759' : isDusk ? '#1A2938' : '#142331';
    const floorBot = isDay ? '#1D2D3B' : isDusk ? '#101B26' : '#0C1620';

    const texVariant = isDay ? 'day' : isDusk ? 'dusk' : 'night';
    const concPat = getConcretePattern(texVariant);
    const wetPat = getWetFloorPattern(texVariant);

    c.fillStyle = ceilCol;
    c.fillRect(-OVX, -OVY, W + OVX * 2, by0 + OVY + 8);
    fillTexturedRect(-OVX, -OVY, W + OVX * 2, by0 + OVY + 8, concPat, 0.13, 'overlay');

    // Tường trái khoét cửa sổ (evenodd) để lớp far hiện ra phía sau kính mưa
    const traceLeftWallWithWindow = () => {
      c.beginPath();
      c.moveTo(-OVX, -OVY);
      c.lineTo(bx0, by0);
      c.lineTo(bx0, by1);
      c.lineTo(-OVX, H * 0.89);
      c.closePath();
      c.moveTo(winPoly[0][0], winPoly[0][1]);
      c.lineTo(winPoly[3][0], winPoly[3][1]);
      c.lineTo(winPoly[2][0], winPoly[2][1]);
      c.lineTo(winPoly[1][0], winPoly[1][1]);
      c.closePath();
    };
    traceLeftWallWithWindow();
    c.fillStyle = wallSide;
    c.fill('evenodd');
    c.save();
    traceLeftWallWithWindow();
    c.clip('evenodd');
    fillTexturedRect(-OVX, -OVY, bx0 + OVX + 4, H + OVY, concPat, 0.16, 'overlay');
    c.restore();

    c.fillStyle = wallSide;
    c.beginPath();
    c.moveTo(W + OVX, -OVY);
    c.lineTo(bx1, by0);
    c.lineTo(bx1, by1);
    c.lineTo(W + OVX, H * 0.90);
    c.closePath();
    c.fill();
    c.save();
    c.clip();
    fillTexturedRect(bx1, -OVY, W + OVX - bx1, H + OVY, concPat, 0.16, 'overlay');
    c.restore();

    c.fillStyle = wallBack;
    c.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
    fillTexturedRect(bx0, by0, bx1 - bx0, by1 - by0, concPat, 0.16, 'overlay');

    const fg = c.createLinearGradient(0, by1, 0, H + OVY);
    fg.addColorStop(0, floorTop);
    fg.addColorStop(1, floorBot);
    c.fillStyle = fg;
    c.beginPath();
    c.moveTo(-OVX, H * 0.89);
    c.lineTo(bx0, by1);
    c.lineTo(bx1, by1);
    c.lineTo(W + OVX, H * 0.90);
    c.lineTo(W + OVX, H + OVY);
    c.lineTo(-OVX, H + OVY);
    c.closePath();
    c.fill();
    c.save();
    c.clip();
    fillTexturedRect(-OVX, by1, W + OVX * 2, H + OVY - by1, wetPat, isDay ? 0.18 : 0.24, 'overlay');
    c.strokeStyle = rgba(ink, 0.42);
    c.lineWidth = 1.8 * K;
    for (let i = 1; i <= 5; i++) {
      const f = i / 6;
      const tx = lerp(bx0, bx1, f);
      const botX = lerp(W * -0.1, W * 1.1, f);
      c.beginPath();
      c.moveTo(tx, by1);
      c.lineTo(botX, H + OVY);
      c.stroke();
    }
    for (let j = 1; j <= 4; j++) {
      const fy = lerp(by1, H, Math.pow(j / 5, 1.35));
      c.beginPath();
      c.moveTo(-OVX, fy);
      c.lineTo(W + OVX, fy);
      c.stroke();
    }
    c.restore();

    drawAmbientOcclusion(bx0, by0, bx1 - bx0, 26 * K, 'top', 0.42);
    drawAmbientOcclusion(bx0, by1 - 28 * K, bx1 - bx0, 28 * K, 'bottom', 0.44);
    drawAmbientOcclusion(bx0, by0, 22 * K, by1 - by0, 'left', 0.34);
    drawAmbientOcclusion(bx1 - 22 * K, by0, 22 * K, by1 - by0, 'right', 0.34);
    drawAmbientOcclusion(-OVX, by1, W + OVX * 2, 34 * K, 'top', 0.30);

    c.strokeStyle = ink;
    c.lineWidth = 2.4 * K;
    c.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
    c.beginPath();
    c.moveTo(-OVX, -OVY); c.lineTo(bx0, by0);
    c.moveTo(W + OVX, -OVY); c.lineTo(bx1, by0);
    c.moveTo(-OVX, H * 0.89); c.lineTo(bx0, by1);
    c.moveTo(W + OVX, H * 0.90); c.lineTo(bx1, by1);
    c.stroke();

    for (const fy of [0.06, 0.13]) {
      const ly = by0 * fy + (PORTRAIT ? H * 0.04 : H * 0.02);
      const lw = (bx1 - bx0) * (1.28 - fy * 1.4);
      const lx = (bx0 + bx1) * 0.5 - lw * 0.5;
      const lh = 9 * K;
      rrect(lx, ly, lw, lh, 3 * K);
      c.fillStyle = isDay ? '#4B677B' : '#182A38';
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 1.8 * K;
      c.stroke();
      c.fillStyle = rgba('#7DD3FC', isDay ? 0.18 : 0.08);
      c.fillRect(lx + 4 * K, ly + 2 * K, lw - 8 * K, 3 * K);
    }
    c.strokeStyle = ink;
    c.lineWidth = 2.2 * K;
    for (const side of [-1, 1]) {
      const xEdge = side < 0 ? 0 : W;
      const sx = side < 0 ? -OVX : W + OVX;
      const ex = side < 0 ? bx0 : bx1;
      const uOut = (sx - xEdge) / (side < 0 ? Math.max(1, ex - xEdge) : Math.min(-1, ex - xEdge));
      const syTop = lerp(H * 0.07, by0 + 16 * K, uOut);
      const syBot = lerp(H * 0.095, by0 + 24 * K, uOut);
      c.fillStyle = isDay ? '#563936' : '#311E1D';
      c.beginPath();
      c.moveTo(sx, syTop);
      c.lineTo(ex, by0 + 16 * K);
      c.lineTo(ex, by0 + 24 * K);
      c.lineTo(sx, syBot);
      c.closePath();
      c.fill();
      c.stroke();
    }

    const wx0 = winPoly[0][0];
    const ww = winPoly[1][0] - wx0;
    const wyTop = Math.min(winPoly[0][1], winPoly[1][1]);
    const wyBot = winPoly[3][1];
    c.save();
    c.beginPath();
    c.moveTo(winPoly[0][0], winPoly[0][1]);
    for (let i = 1; i < 4; i++) c.lineTo(winPoly[i][0], winPoly[i][1]);
    c.closePath();
    c.clip();

    const wg = c.createLinearGradient(wx0, wyTop, winPoly[2][0], wyBot);
    wg.addColorStop(0, rgba('#BAE6FD', isDay ? 0.22 : 0.16));
    wg.addColorStop(1, rgba('#0C1824', isDay ? 0.08 : 0.22));
    c.fillStyle = wg;
    c.fillRect(wx0, wyTop, ww, wyBot - wyTop);

    drawTiledOverlay(getRainGlassOverlay('corr-win'), wx0, wyTop, ww, wyBot - wyTop, isDay ? 0.55 : 0.72, 'screen');
    if (bg.rain !== false) {
      drawRain(wx0, wyTop, ww, wyBot - wyTop, tl, 44, -0.25, { seed: 'corr-win', alpha: 0.9 });
    }

    c.strokeStyle = rgba('#DCF2FD', 0.65);
    c.lineWidth = 1.9 * K;
    const cxCrk = wx0 + ww * 0.72;
    const cyCrk = winPoly[0][1] + (wyBot - winPoly[0][1]) * 0.34;
    c.beginPath();
    c.moveTo(cxCrk, cyCrk); c.lineTo(cxCrk - ww * 0.17, cyCrk - H * 0.05);
    c.moveTo(cxCrk, cyCrk); c.lineTo(cxCrk + ww * 0.15, cyCrk - H * 0.02);
    c.moveTo(cxCrk, cyCrk); c.lineTo(cxCrk - ww * 0.07, cyCrk + H * 0.09);
    c.stroke();
    c.restore();

    c.save();
    c.beginPath();
    c.moveTo(winPoly[0][0], winPoly[0][1]);
    for (let i = 1; i < 4; i++) c.lineTo(winPoly[i][0], winPoly[i][1]);
    c.closePath();
    c.strokeStyle = ink;
    c.lineWidth = 2.8 * K;
    c.stroke();
    c.beginPath();
    c.moveTo((winPoly[0][0] + winPoly[1][0]) * 0.5, (winPoly[0][1] + winPoly[1][1]) * 0.5);
    c.lineTo((winPoly[3][0] + winPoly[2][0]) * 0.5, (winPoly[3][1] + winPoly[2][1]) * 0.5);
    c.moveTo(winPoly[0][0], (winPoly[0][1] + winPoly[3][1]) * 0.5);
    c.lineTo(winPoly[1][0], (winPoly[1][1] + winPoly[2][1]) * 0.5);
    c.stroke();
    c.restore();

    drawFloorSpill(
      [
        [W * 0.055, H * 0.77],
        [bx0 * 0.72, by1 + H * 0.01],
        [bx0 * 0.88, H * 0.85],
        [W * 0.09, H * 0.85],
      ],
      isDay ? '#A5D8F3' : '#7DD3FC',
      isDay ? 0.24 : 0.24
    );

    const bw = bx1 - bx0;
    const bh = by1 - by0;
    drawWallStencil('14', bx0 + bw * 0.09, by0 + bh * 0.14, bh * 0.13, rgba('#5A7E96', 0.62));

    const cabX = bx0 + bw * 0.08;
    const cabY = by0 + bh * 0.42;
    const cabW = bw * 0.16;
    const cabH = bh * 0.28;
    drawAmbientOcclusion(cabX - 4 * K, cabY + cabH, cabW + 8 * K, 12 * K, 'top', 0.35);
    rrect(cabX, cabY, cabW, cabH, 4 * K);
    c.fillStyle = isDay ? '#9E312B' : '#66201D';
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 2.0 * K;
    c.stroke();
    rrect(cabX + cabW * 0.16, cabY + cabH * 0.14, cabW * 0.68, cabH * 0.42, 3 * K);
    c.fillStyle = isDay ? '#2B3F4E' : '#13202B';
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(cabX + cabW * 0.5, cabY + cabH * 0.35, cabW * 0.16, 0, TAU);
    c.strokeStyle = rgba('#F87171', 0.45);
    c.lineWidth = 2 * K;
    c.stroke();

    const dw = bw * (PORTRAIT ? 0.38 : 0.29);
    const dh = bh * 0.72;
    const dx = bx0 + bw * (PORTRAIT ? 0.44 : 0.52);
    const dy = by1 - dh;

    c.fillStyle = '#0D0B0E';
    c.fillRect(dx, dy, dw, dh);
    const crackG = c.createLinearGradient(dx + dw * 0.62, dy, dx + dw, dy);
    crackG.addColorStop(0, 'rgba(92,38,24,0.0)');
    crackG.addColorStop(0.6, 'rgba(145,58,34,0.56)');
    crackG.addColorStop(1, 'rgba(48,18,14,0.82)');
    c.fillStyle = crackG;
    c.fillRect(dx + dw * 0.62, dy, dw * 0.38, dh);

    c.beginPath();
    c.moveTo(dx + 4 * K, dy + 4 * K);
    c.lineTo(dx + dw * 0.73, dy + 14 * K);
    c.lineTo(dx + dw * 0.73, by1 - 8 * K);
    c.lineTo(dx + 4 * K, by1);
    c.closePath();
    c.fillStyle = isDay ? '#4E6F85' : '#2D4859';
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 2.4 * K;
    c.stroke();

    c.fillStyle = '#15232E';
    c.fillRect(dx + dw * 0.16, dy + dh * 0.16, dw * 0.40, dh * 0.30);
    c.strokeStyle = ink;
    c.lineWidth = 1.9 * K;
    c.strokeRect(dx + dw * 0.16, dy + dh * 0.16, dw * 0.40, dh * 0.30);

    c.fillStyle = '#CBD5E1';
    c.fillRect(dx + dw * 0.12, dy + dh * 0.55, dw * 0.52, dh * 0.035);
    c.strokeRect(dx + dw * 0.12, dy + dh * 0.55, dw * 0.52, dh * 0.035);

    c.strokeStyle = ink;
    c.lineWidth = 2.6 * K;
    c.strokeRect(dx, dy, dw, dh);

    const exW = dw * 0.62;
    const exH = dh * 0.135;
    const exX = dx + (dw - exW) * 0.5;
    const exY = dy - exH * 1.48;
    const exitPulse = 0.92 + 0.08 * Math.sin(tl * 3.1);

    drawHalation(
      exX + exW * 0.5,
      exY + exH * 0.5,
      Math.max(exW, exH) * 0.92,
      '#2DD4BF',
      (isDay ? 0.22 : 0.42) * exitPulse
    );

    rrect(exX, exY, exW, exH, 6 * K);
    c.fillStyle = '#0F594E';
    c.fill();
    c.strokeStyle = '#2DD4BF';
    c.lineWidth = 2.2 * K;
    c.stroke();
    drawVectorEXIT(exX + exW * 0.5, exY + exH * 0.5, exW * 0.74, exH, '#ECFDF5');

    drawFloorSpill(
      [
        [dx + dw * 0.12, by1 + 2],
        [dx + dw * 0.88, by1 + 2],
        [dx + dw * 1.04, H * 0.92],
        [dx - dw * 0.04, H * 0.92],
      ],
      '#2DD4BF',
      (isDay ? 0.12 : 0.22) * exitPulse
    );

    const elX0 = bx1 + (W - bx1) * 0.16;
    const elX1 = W - (W - bx1) * 0.14;
    const elPoly = [
      [elX0, by0 + H * 0.06],
      [elX1, by0 + H * 0.01],
      [elX1, H * 0.83],
      [elX0, by1 + H * 0.04],
    ];
    c.beginPath();
    c.moveTo(elPoly[0][0], elPoly[0][1]);
    for (let i = 1; i < 4; i++) c.lineTo(elPoly[i][0], elPoly[i][1]);
    c.closePath();
    c.fillStyle = isDay ? '#3B566B' : '#1B2D3C';
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 2.4 * K;
    c.stroke();
    c.beginPath();
    c.moveTo((elPoly[0][0] + elPoly[1][0]) * 0.5, (elPoly[0][1] + elPoly[1][1]) * 0.5);
    c.lineTo((elPoly[3][0] + elPoly[2][0]) * 0.5, (elPoly[3][1] + elPoly[2][1]) * 0.5);
    c.stroke();
    const btnX = elX0 - (elX0 - bx1) * 0.55;
    const btnY = lerp(by0, by1, 0.56);
    c.fillStyle = isDay ? '#64748B' : '#263848';
    c.fillRect(btnX, btnY, 10 * K, 24 * K);
    c.strokeRect(btnX, btnY, 10 * K, 24 * K);

    if (bg.rain === 'heavy') {
      drawRain(-OVX, -OVY, W + OVX * 2, H + OVY * 2, tl, 90, -0.22, { seed: 'corr-heavy', alpha: 0.45 });
    }
  },

  fg: (bg = {}) => {
    const time = resolveTime(bg);
    const colDark = time === 'day' ? '#12202B' : '#060C12';
    const colStep = time === 'day' ? '#1A2D3B' : '#0B151F';
    // Khuôn cửa hành lang tối mờ ở mép ngoài 5.5% (không có nét phát sáng gắt)
    drawArchitecturalEdgeJambs(W * 0.052, W * 0.052, colDark, colStep, 16 * K);
  },
};

BG_LAYERS.corridor_blackout = CORRIDOR_LAYER;
BG_SET.corridor_blackout = makeCompatSet(CORRIDOR_LAYER);

// ── 2. Hầm giữ xe chung cư B2 tối om (basement_b2) ───────────────────────────
const BASEMENT_LAYER = {
  defaultFg: true,
  far: (bg = {}, _t = 0, tl = 0) => {
    const time = resolveTime(bg);
    const isDay = time === 'day';
    const ink = inkHold('basement', time);
    const horizonY = PORTRAIT ? H * 0.56 : H * 0.58;

    const bgG = c.createLinearGradient(0, -OVY, 0, H + OVY);
    bgG.addColorStop(0, isDay ? '#223342' : '#0D1722');
    bgG.addColorStop(0.55, isDay ? '#32485B' : '#162635');
    bgG.addColorStop(1, isDay ? '#1C2A36' : '#091119');
    c.fillStyle = bgG;
    c.fillRect(-OVX, -OVY, W + OVX * 2, H + OVY * 2);

    c.fillStyle = isDay ? '#26394A' : '#111F2C';
    c.fillRect(-OVX, H * 0.22, W + OVX * 2, horizonY - H * 0.22);
    drawTiledOverlay(getOrganicFogTile('b2-fog'), -OVX, H * 0.24, W + OVX * 2, horizonY - H * 0.20, isDay ? 0.22 : 0.34, 'screen', tl * 6 * K, 0);

    const carY = horizonY;
    const carPositions = PORTRAIT ? [0.24, 0.72] : [0.22, 0.50, 0.80];
    for (let idx = 0; idx < carPositions.length; idx++) {
      const fx = carPositions[idx];
      const cx = W * fx;
      const cw = (PORTRAIT ? 240 : 285) * K;
      const ch = 102 * K;
      c.save();
      c.translate(cx, carY);
      c.fillStyle = 'rgba(4,8,14,0.55)';
      c.beginPath();
      c.ellipse(0, 2 * K, cw * 0.48, 8 * K, 0, 0, TAU);
      c.fill();

      c.beginPath();
      c.moveTo(-cw * 0.5, 0);
      c.lineTo(-cw * 0.48, -ch * 0.52);
      c.lineTo(-cw * 0.28, -ch * 0.96);
      c.lineTo(cw * 0.24, -ch * 0.96);
      c.lineTo(cw * 0.44, -ch * 0.50);
      c.lineTo(cw * 0.5, 0);
      c.closePath();
      c.fillStyle = isDay ? '#2A3F50' : '#142330';
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 2.2 * K;
      c.stroke();

      c.beginPath();
      c.moveTo(-cw * 0.25, -ch * 0.88);
      c.lineTo(cw * 0.20, -ch * 0.88);
      c.lineTo(cw * 0.35, -ch * 0.54);
      c.lineTo(-cw * 0.36, -ch * 0.54);
      c.closePath();
      c.fillStyle = rgba('#7DD3FC', isDay ? 0.22 : 0.16);
      c.fill();

      const tailBlink = idx === 1 ? 0.55 + 0.35 * Math.sin(tl * 4.2) : 0.45;
      c.fillStyle = rgba('#EF4444', tailBlink);
      c.fillRect(-cw * 0.44, -ch * 0.44, cw * 0.10, ch * 0.14);
      c.fillRect(cw * 0.34, -ch * 0.44, cw * 0.10, ch * 0.14);
      c.restore();
    }
  },

  mid: (bg = {}, _t = 0, tl = 0) => {
    const time = resolveTime(bg);
    const isDay = time === 'day';
    const ink = inkHold('basement', time);
    const horizonY = PORTRAIT ? H * 0.56 : H * 0.58;
    const concB2 = getConcretePattern('b2');
    const wetPat = getWetFloorPattern(isDay ? 'day' : 'night');

    c.fillStyle = isDay ? '#1D2C3A' : '#0E1924';
    c.fillRect(-OVX, -OVY, W + OVX * 2, H * 0.22 + OVY);
    fillTexturedRect(-OVX, -OVY, W + OVX * 2, H * 0.22 + OVY, concB2, 0.20, 'overlay');
    drawAmbientOcclusion(-OVX, H * 0.20, W + OVX * 2, 26 * K, 'top', 0.44);

    for (let i = 0; i < 4; i++) {
      const py = H * (0.055 + i * 0.036);
      c.beginPath();
      c.moveTo(-OVX, py);
      c.lineTo(W + OVX, py);
      c.strokeStyle = i === 1 ? '#7B2C26' : i === 2 ? '#34495A' : '#263847';
      c.lineWidth = (7 - i) * K;
      c.stroke();
      c.strokeStyle = ink;
      c.lineWidth = 1.4 * K;
      c.stroke();
    }
    for (let sx = -OVX * 0.5; sx < W + OVX * 0.5; sx += W * 0.22) {
      c.fillStyle = '#99372E';
      c.fillRect(sx - 3 * K, H * 0.091, 6 * K, 11 * K);
    }

    // Đặt đèn trần vào giữa các khoảng cột để không bị che mất
    const lampXs = PORTRAIT ? [W * 0.34, W * 0.66] : [W * 0.28, W * 0.50, W * 0.78];
    const beaconPulse = 0.55 + 0.45 * Math.sin(tl * 5.2);
    for (let i = 0; i < lampXs.length; i++) {
      const lx = lampXs[i];
      const ly = H * 0.19;
      const isEmergency = i === 0;
      const flick = isEmergency
        ? beaconPulse
        : (Math.sin(tl * 19) * Math.sin(tl * 7.3) > 0.25 ? 0.85 : 0.22);
      drawHalation(
        lx,
        ly,
        (isEmergency ? 95 : 70) * K,
        isEmergency ? '#EF4444' : '#7DD3FC',
        flick * (isEmergency ? 0.46 : 0.26)
      );

      rrect(lx - 44 * K, ly - 5 * K, 88 * K, 10 * K, 4 * K);
      c.fillStyle = isEmergency ? rgba('#EF4444', 0.55 + 0.4 * flick) : rgba('#BAE6FD', flick);
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 2.0 * K;
      c.stroke();
    }

    const fg = c.createLinearGradient(0, horizonY, 0, H + OVY);
    fg.addColorStop(0, isDay ? '#2B3E4D' : '#13212E');
    fg.addColorStop(1, isDay ? '#1A2732' : '#09111A');
    c.fillStyle = fg;
    c.fillRect(-OVX, horizonY, W + OVX * 2, H - horizonY + OVY);
    fillTexturedRect(-OVX, horizonY, W + OVX * 2, H - horizonY + OVY, wetPat, 0.24, 'overlay');
    drawAmbientOcclusion(-OVX, horizonY, W + OVX * 2, 30 * K, 'top', 0.36);

    c.strokeStyle = rgba('#F4B41A', 0.34);
    c.lineWidth = 4 * K;
    for (const fx of [0.25, 0.75]) {
      c.beginPath();
      c.moveTo(W * fx, horizonY);
      c.lineTo(W * (fx < 0.5 ? 0.08 : 0.92), H + OVY);
      c.stroke();
    }

    const pillars = PORTRAIT
      ? [{ x: W * 0.055, w: W * 0.14 }, { x: W * 0.805, w: W * 0.14 }]
      : [{ x: W * 0.08, w: W * 0.095 }, { x: W * 0.62, w: W * 0.085 }, { x: W * 0.86, w: W * 0.095 }];

    for (let idx = 0; idx < pillars.length; idx++) {
      const p = pillars[idx];
      const py0 = H * 0.14;
      const py1 = H * 0.80;
      const ph = py1 - py0;

      drawAmbientOcclusion(p.x - 10 * K, py1 - 14 * K, p.w + 20 * K, 28 * K, 'top', 0.44);

      c.fillStyle = isDay ? '#3D5468' : '#1E3040';
      c.fillRect(p.x, py0, p.w, ph);
      c.fillStyle = isDay ? '#2E4254' : '#142330';
      c.fillRect(p.x + p.w * 0.68, py0, p.w * 0.32, ph);
      fillTexturedRect(p.x, py0, p.w, ph, concB2, 0.24, 'overlay');

      drawAmbientOcclusion(p.x, py0, p.w, 26 * K, 'top', 0.38);
      drawAmbientOcclusion(p.x, py1 - 24 * K, p.w, 24 * K, 'bottom', 0.36);

      const bandY = py1 - ph * 0.24;
      const bandH = ph * 0.15;
      c.save();
      c.beginPath();
      c.rect(p.x, bandY, p.w, bandH);
      c.clip();
      c.fillStyle = '#D99B16';
      c.fillRect(p.x, bandY, p.w, bandH);
      c.fillStyle = ink;
      for (let sx = -bandH; sx < p.w + bandH; sx += 26 * K) {
        c.beginPath();
        c.moveTo(p.x + sx, bandY + bandH);
        c.lineTo(p.x + sx + 12 * K, bandY + bandH);
        c.lineTo(p.x + sx + 26 * K, bandY);
        c.lineTo(p.x + sx + 14 * K, bandY);
        c.closePath();
        c.fill();
      }
      c.restore();

      c.strokeStyle = ink;
      c.lineWidth = 2.4 * K;
      c.strokeRect(p.x, py0, p.w, ph);

      if (idx === 0) {
        drawWallStencil('B2', p.x + p.w * 0.18, py0 + ph * 0.28, p.w * 0.42, rgba('#F4B41A', 0.78));
      }
    }

    // Vũng nước hữu cơ trên sàn phản chiếu đèn đỏ & ánh lạnh (không còn viền chữ nhật thô)
    c.save();
    c.globalCompositeOperation = 'screen';
    const gPuddleRed = c.createRadialGradient(W * 0.32, H * 0.80, 10, W * 0.32, H * 0.80, W * 0.24);
    gPuddleRed.addColorStop(0, rgba('#EF4444', 0.22 * beaconPulse));
    gPuddleRed.addColorStop(0.55, rgba('#EF4444', 0.10 * beaconPulse));
    gPuddleRed.addColorStop(1, 'rgba(239,68,68,0)');
    c.fillStyle = gPuddleRed;
    c.beginPath();
    c.ellipse(W * 0.32, H * 0.80, W * 0.24, H * 0.08, 0, 0, TAU);
    c.fill();

    const gPuddleCyan = c.createRadialGradient(W * 0.56, H * 0.83, 12, W * 0.56, H * 0.83, W * 0.30);
    gPuddleCyan.addColorStop(0, rgba('#7DD3FC', 0.20));
    gPuddleCyan.addColorStop(0.6, rgba('#7DD3FC', 0.08));
    gPuddleCyan.addColorStop(1, 'rgba(125,211,252,0)');
    c.fillStyle = gPuddleCyan;
    c.beginPath();
    c.ellipse(W * 0.56, H * 0.83, W * 0.30, H * 0.09, 0, 0, TAU);
    c.fill();
    c.restore();

    drawMist(H * 0.72, H + OVY, '#1B3447', 0.26, tl);
    if (bg.rain) {
      drawRain(-OVX, -OVY, W + OVX * 2, H + OVY * 2, tl, 80, -0.15, {
        seed: 'b2-leak',
        alpha: 0.4,
        splashes: { y: H * 0.82, count: 18, alpha: 0.42 },
      });
    }
  },

  fg: (bg = {}) => {
    const time = resolveTime(bg);
    const colDark = time === 'day' ? '#13202B' : '#060C12';
    const colStep = time === 'day' ? '#1C2C3A' : '#0B141D';
    // Cạnh cột bê tông tiền cảnh tối mờ ở rìa trái/phải 5.4%
    drawArchitecturalEdgeJambs(W * 0.052, W * 0.052, colDark, colStep, 16 * K);
  },
};

BG_LAYERS.basement_b2 = BASEMENT_LAYER;
BG_SET.basement_b2 = makeCompatSet(BASEMENT_LAYER);

// ── 3. Siêu thị / cửa hàng tiện lợi tối đèn (supermarket_dark) ────────────────
const SUPERMARKET_LAYER = {
  defaultFg: true,
  far: (bg = {}, _t = 0, tl = 0) => {
    const time = resolveTime(bg);
    const isDay = time === 'day';
    const ink = inkHold('market', time);

    const wallG = c.createLinearGradient(0, -OVY, 0, H + OVY);
    wallG.addColorStop(0, isDay ? '#2B4457' : '#0B1520');
    wallG.addColorStop(0.55, isDay ? '#3D5D74' : '#162838');
    wallG.addColorStop(1, isDay ? '#1D2E3D' : '#0C1722');
    c.fillStyle = wallG;
    c.fillRect(-OVX, -OVY, W + OVX * 2, H + OVY * 2);

    c.strokeStyle = rgba(ink, 0.65);
    c.lineWidth = 3 * K;
    for (let x = W * 0.12; x <= W * 0.88; x += W * 0.25) {
      c.beginPath();
      c.moveTo(x - 60 * K, -OVY);
      c.lineTo(x, H * 0.14);
      c.lineTo(x + 60 * K, -OVY);
      c.stroke();
    }

    const clY = H * 0.06;
    const clH = H * 0.075;
    for (const fx of [0.22, 0.50, 0.78]) {
      const cw = W * 0.16;
      const cx = W * fx - cw * 0.5;
      c.fillStyle = isDay ? '#89BFD6' : '#355B73';
      c.fillRect(cx, clY, cw, clH);
      c.strokeStyle = ink;
      c.lineWidth = 2 * K;
      c.strokeRect(cx, clY, cw, clH);
    }

    // Nguồn tia sáng đặt trên trần ngoài khung trên để tia đổ rộng qua ô cửa sổ không bị chụm đỉnh nhọn
    drawGodRays({
      x0: W * 0.16,
      y0: -H * 0.18,
      angle: 0.78,
      spread: 0.44,
      len: Math.max(W, H) * 1.15,
      count: 5,
      color: isDay ? '#DDF3FF' : '#7DD3FC',
      alpha: isDay ? 0.16 : 0.12,
      t: tl,
      seed: 'mart-clerestory',
    });
  },

  mid: (bg = {}, _t = 0, tl = 0) => {
    const time = resolveTime(bg);
    const isDay = time === 'day';
    const ink = inkHold('market', time);
    const floorY = PORTRAIT ? H * 0.68 : H * 0.66;
    const vpX = W * 0.5;
    const wetPat = getWetFloorPattern(isDay ? 'day' : 'night');

    const fg = c.createLinearGradient(0, floorY, 0, H + OVY);
    fg.addColorStop(0, isDay ? '#334C5F' : '#13222F');
    fg.addColorStop(1, isDay ? '#1D2E3C' : '#0A131C');
    c.fillStyle = fg;
    c.fillRect(-OVX, floorY, W + OVX * 2, H - floorY + OVY);
    fillTexturedRect(-OVX, floorY, W + OVX * 2, H - floorY + OVY, wetPat, 0.22, 'overlay');
    drawAmbientOcclusion(-OVX, floorY, W + OVX * 2, 26 * K, 'top', 0.34);

    const coolW = W * (PORTRAIT ? 0.42 : 0.24);
    const coolH = H * 0.30;
    const coolX = vpX - coolW * 0.5;
    const coolY = floorY - coolH;
    drawHalation(vpX, coolY + coolH * 0.45, coolW * 0.72, '#7DD3FC', isDay ? 0.22 : 0.26);

    rrect(coolX, coolY, coolW, coolH, 6 * K);
    c.fillStyle = isDay ? '#446E85' : '#1C3849';
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = rgba('#CBE8F8', 0.14);
    for (let row = 1; row <= 4; row++) {
      c.fillRect(coolX + 6 * K, coolY + (coolH * row) / 5, coolW - 12 * K, 3 * K);
    }
    drawTiledOverlay(getOrganicFogTile('chiller-frost'), coolX, coolY, coolW, coolH, 0.32, 'screen');
    c.restore();

    rrect(coolX, coolY, coolW, coolH, 6 * K);
    c.strokeStyle = ink;
    c.lineWidth = 2.4 * K;
    c.stroke();
    for (let d = 1; d < 3; d++) {
      c.beginPath();
      c.moveTo(coolX + (coolW * d) / 3, coolY);
      c.lineTo(coolX + (coolW * d) / 3, coolY + coolH);
      c.stroke();
    }

    const next = rng(hash('supermarket-items-v2'));
    const drawShelfSide = side => {
      const outerX = side < 0 ? -OVX * 0.35 : W + OVX * 0.35;
      const innerX = side < 0 ? W * (PORTRAIT ? 0.28 : 0.34) : W * (PORTRAIT ? 0.72 : 0.66);
      const topOutY = H * 0.12;
      const topInY = coolY + H * 0.02;
      const botOutY = H * 0.85;
      const botInY = floorY;

      c.beginPath();
      c.moveTo(outerX, topOutY);
      c.lineTo(innerX, topInY);
      c.lineTo(innerX, botInY);
      c.lineTo(outerX, botOutY);
      c.closePath();
      c.fillStyle = isDay ? '#2F485C' : '#152534';
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 2.6 * K;
      c.stroke();

      for (const frac of [0.32, 0.64]) {
        const px = lerp(outerX, innerX, frac);
        c.beginPath();
        c.moveTo(px, lerp(topOutY, topInY, frac));
        c.lineTo(px, lerp(botOutY, botInY, frac));
        c.strokeStyle = rgba(ink, 0.55);
        c.lineWidth = 2.2 * K;
        c.stroke();
      }

      for (let row = 1; row <= 4; row++) {
        const f = row / 5;
        const yOut = lerp(topOutY, botOutY, f);
        const yIn = lerp(topInY, botInY, f);
        c.beginPath();
        c.moveTo(outerX, yOut);
        c.lineTo(innerX, yIn);
        c.strokeStyle = ink;
        c.lineWidth = 2.6 * K;
        c.stroke();

        const cols = 7;
        for (let col = 0; col < cols; col++) {
          if (next() < 0.28) continue;
          const u0 = (col + 0.08) / cols;
          const u1 = (col + 0.84) / cols;
          const x0 = lerp(outerX, innerX, u0);
          const x1 = lerp(outerX, innerX, u1);
          const baseY0 = lerp(yOut, yIn, u0);
          const baseY1 = lerp(yOut, yIn, u1);
          const itemH = (22 + next() * 32) * (1 - u0 * 0.42) * K;
          const pick = next();
          const colFill = pick < 0.22
            ? '#A67418'
            : pick < 0.44
              ? '#2D5263'
              : pick < 0.66
                ? '#783B30'
                : pick < 0.84
                  ? '#395264'
                  : '#4A5D4E';

          c.beginPath();
          c.moveTo(x0, baseY0);
          c.lineTo(x1, baseY1);
          c.lineTo(x1, baseY1 - itemH);
          c.lineTo(x0, baseY0 - itemH);
          c.closePath();
          c.fillStyle = colFill;
          c.fill();
          c.strokeStyle = ink;
          c.lineWidth = 1.8 * K;
          c.stroke();

          const lx0 = lerp(x0, x1, 0.2);
          const lx1 = lerp(x0, x1, 0.8);
          const ly0 = lerp(baseY0, baseY1, 0.2);
          const ly1 = lerp(baseY0, baseY1, 0.8);
          c.beginPath();
          c.moveTo(lx0, ly0 - itemH * 0.68);
          c.lineTo(lx1, ly1 - itemH * 0.68);
          c.lineTo(lx1, ly1 - itemH * 0.46);
          c.lineTo(lx0, ly0 - itemH * 0.46);
          c.closePath();
          c.fillStyle = rgba('#F8FAFC', 0.24);
          c.fill();
        }
      }

      const dropX = lerp(outerX, innerX, 0.54);
      const dropY = lerp(botOutY, botInY, 0.54) + 12 * K;
      c.save();
      c.translate(dropX, dropY);
      c.rotate(side * 0.14);
      c.fillStyle = 'rgba(4,9,15,0.42)';
      c.beginPath();
      c.ellipse(0, 12 * K, 24 * K, 6 * K, 0, 0, TAU);
      c.fill();
      rrect(-18 * K, -12 * K, 36 * K, 24 * K, 3 * K);
      c.fillStyle = '#7A5934';
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 1.9 * K;
      c.stroke();
      c.restore();
    };

    drawShelfSide(-1);
    drawShelfSide(1);

    const signW = W * (PORTRAIT ? 0.34 : 0.18);
    const signH = 42 * K;
    const signX = vpX - signW * 0.5;
    const signY = H * 0.16;
    c.strokeStyle = ink;
    c.lineWidth = 2.2 * K;
    c.beginPath();
    c.moveTo(signX + signW * 0.2, -OVY); c.lineTo(signX + signW * 0.2, signY);
    c.moveTo(signX + signW * 0.8, -OVY); c.lineTo(signX + signW * 0.8, signY);
    c.stroke();
    rrect(signX, signY, signW, signH, 6 * K);
    c.fillStyle = '#1D3344';
    c.fill();
    c.strokeStyle = '#F4B41A';
    c.lineWidth = 2.2 * K;
    c.stroke();
    c.fillStyle = '#F4B41A';
    rrect(signX + signW * 0.14, signY + signH * 0.36, signW * 0.44, signH * 0.28, 3 * K);
    c.fill();
    c.fillStyle = '#7DD3FC';
    rrect(signX + signW * 0.66, signY + signH * 0.36, signW * 0.18, signH * 0.28, 3 * K);
    c.fill();

    drawFloorSpill(
      [[coolX, floorY], [coolX + coolW, floorY], [W * 0.72, H * 0.94], [W * 0.28, H * 0.94]],
      '#7DD3FC',
      0.16
    );
    drawMist(H * 0.74, H + OVY, '#122636', 0.24, tl);
    if (bg.rain) {
      drawRain(-OVX, -OVY, W + OVX * 2, H + OVY * 2, tl, 65, -0.18, { seed: 'mart-rain', alpha: 0.35 });
    }
  },

  fg: (bg = {}) => {
    const time = resolveTime(bg);
    const colDark = time === 'day' ? '#12202B' : '#060C12';
    const colStep = time === 'day' ? '#1C2E3C' : '#0B1620';
    // Cạnh đầu kệ siêu thị mờ bên trái & khung kệ + tay đẩy xe hàng bên phải (0 viền phát sáng)
    drawArchitecturalEdgeJambs(W * 0.048, W * 0.046, colDark, colStep, 14 * K);

    c.save();
    c.fillStyle = colDark;
    for (const fy of [0.28, 0.44, 0.60, 0.76]) {
      rrect(-OVX * 0.1, H * fy, W * 0.068 + OVX * 0.1, 12 * K, 3 * K);
      c.fill();
    }
    // Tay đẩy xe hàng kim loại rìa phải
    c.strokeStyle = rgba('#64748B', 0.45);
    c.lineWidth = 4 * K;
    c.beginPath();
    c.moveTo(W * 0.935, H * 0.54);
    c.lineTo(W + OVX, H * 0.51);
    c.stroke();
    c.restore();
  },
};

BG_LAYERS.supermarket_dark = SUPERMARKET_LAYER;
BG_SET.supermarket_dark = makeCompatSet(SUPERMARKET_LAYER);

// ── 4. Sân thượng chung cư Việt Nam sau bão (rooftop_storm) ──────────────────
const ROOFTOP_LAYER = {
  defaultFg: true,
  far: (bg = {}, _t = 0, tl = 0) => {
    const time = resolveTime(bg);
    const isDay = time === 'day';
    const isDusk = time === 'dusk';

    drawSkyGradient(time);

    drawTiledOverlay(
      getOrganicFogTile('rooftop-clouds'),
      -OVX,
      -OVY,
      W + OVX * 2,
      H * 0.56 + OVY,
      isDay ? 0.30 : isDusk ? 0.26 : 0.22,
      'screen',
      tl * 9 * K,
      0
    );

    const sunX = W * 0.74;
    const sunY = H * (PORTRAIT ? 0.33 : 0.38);
    if (isDay || isDusk) {
      const sunR = Math.max(W, H) * 0.34;
      const sg = c.createRadialGradient(sunX, sunY, 8 * K, sunX, sunY, sunR);
      sg.addColorStop(0, rgba('#FFFBE0', isDay ? 0.96 : 0.74));
      sg.addColorStop(0.24, rgba(isDay ? '#FFE699' : '#F4A261', isDay ? 0.62 : 0.45));
      sg.addColorStop(0.62, rgba(isDay ? '#F7D294' : '#D98E54', isDay ? 0.24 : 0.16));
      sg.addColorStop(1, 'rgba(247,210,148,0)');
      c.save();
      c.globalCompositeOperation = 'screen';
      c.fillStyle = sg;
      c.fillRect(-OVX, -OVY, W + OVX * 2, H + OVY * 2);
      c.restore();

      // Đặt gốc God rays ngoài khung trên để tia nắng xiên qua quầng mặt trời tự nhiên, không lộ đỉnh nhọn
      drawGodRays({
        x0: sunX + W * 0.24,
        y0: -H * 0.28,
        angle: 2.26,
        spread: 0.56,
        len: Math.max(W, H) * 1.45,
        count: 6,
        color: isDay ? '#FFF4CC' : '#FFB870',
        alpha: isDay ? 0.20 : 0.14,
        t: tl,
        seed: 'rooftop-sunrays',
      });
    } else {
      drawLightningFlash(tl, { period: 9.5, phase: 1.8, intensity: 0.24, color: '#D8F3FF' });
    }

    c.save();
    c.fillStyle = isDay ? rgba('#1D4463', 0.34) : isDusk ? rgba('#132236', 0.44) : rgba('#08111B', 0.50);
    c.beginPath();
    c.moveTo(-OVX, -OVY);
    c.lineTo(W * 0.64, -OVY);
    c.lineTo(W * 0.64, 0);
    c.quadraticCurveTo(W * 0.56, H * 0.16, W * 0.42, H * 0.15);
    c.quadraticCurveTo(W * 0.32, H * 0.21, W * 0.20, H * 0.17);
    c.quadraticCurveTo(W * 0.08, H * 0.22, -OVX, H * 0.18);
    c.closePath();
    c.fill();
    c.restore();

    const horizonY = PORTRAIT ? H * 0.58 : H * 0.64;

    const next = rng(hash('rooftop-skyline-vn-v2'));
    const drawCityLayer = (count, minH, maxH, fillCol, winChance, addRoofProps) => {
      const span = W + OVX * 2;
      const step = span / count;
      for (let i = 0; i < count; i++) {
        const bw = step * (0.64 + next() * 0.42);
        const bh = (minH + next() * (maxH - minH)) * H;
        const bx = -OVX + i * step + (next() - 0.5) * step * 0.2;
        const by = horizonY - bh;
        c.fillStyle = fillCol;
        c.fillRect(bx, by, bw, bh + 6);

        if (addRoofProps) {
          if (next() < 0.5) {
            c.fillRect(bx + bw * 0.2, by - 10 * K, bw * 0.28, 11 * K);
          }
          if (next() < 0.45) {
            const ax = bx + bw * 0.72;
            c.strokeStyle = fillCol;
            c.lineWidth = 1.6 * K;
            c.beginPath();
            c.moveTo(ax, by);
            c.lineTo(ax, by - 18 * K);
            c.moveTo(ax - 7 * K, by - 13 * K);
            c.lineTo(ax + 7 * K, by - 13 * K);
            c.stroke();
          }
        }
        if (winChance > 0) {
          drawDistantWindows(bx, by, bw, bh, time, next, winChance, '#F4B41A');
        }
      }
    };

    drawCityLayer(
      PORTRAIT ? 8 : 13,
      0.16,
      0.34,
      isDay ? rgba('#6A8896', 0.44) : isDusk ? rgba('#344A61', 0.54) : rgba('#162B3D', 0.70),
      0,
      false
    );
    drawCityLayer(
      PORTRAIT ? 7 : 12,
      0.11,
      0.27,
      isDay ? rgba('#4A687A', 0.66) : isDusk ? rgba('#273B4F', 0.76) : rgba('#122333', 0.84),
      isDay ? 0 : 0.14,
      true
    );
    drawCityLayer(
      PORTRAIT ? 6 : 10,
      0.08,
      0.21,
      isDay ? rgba('#344E61', 0.84) : isDusk ? rgba('#1C2D3D', 0.88) : rgba('#0D1A26', 0.92),
      isDay ? 0.08 : 0.22,
      true
    );

    const watG = c.createLinearGradient(0, horizonY, 0, H + OVY);
    if (isDay) {
      watG.addColorStop(0, '#B89C72');
      watG.addColorStop(0.32, '#5F7785');
      watG.addColorStop(1, '#1A2D3B');
    } else if (isDusk) {
      watG.addColorStop(0, '#8A5B40');
      watG.addColorStop(0.4, '#2A3D50');
      watG.addColorStop(1, '#0C1621');
    } else {
      watG.addColorStop(0, '#1D3548');
      watG.addColorStop(1, '#08111B');
    }
    c.fillStyle = watG;
    c.fillRect(-OVX, horizonY, W + OVX * 2, H - horizonY + OVY);

    c.strokeStyle = rgba(isDay ? '#FFF4CC' : '#7DD3FC', isDay ? 0.40 : 0.24);
    c.lineWidth = 2 * K;
    for (let i = 0; i < 16; i++) {
      const ry = horizonY + (0.04 + next() * 0.34) * (H - horizonY);
      const rx = lerp(-OVX, W + OVX, next()) + Math.sin(tl * 0.9 + i) * 10 * K;
      const rw = (36 + next() * 90) * K;
      c.beginPath();
      c.moveTo(rx, ry);
      c.lineTo(rx + rw, ry);
      c.stroke();
    }
  },

  mid: (bg = {}, _t = 0, tl = 0) => {
    const time = resolveTime(bg);
    const isDay = time === 'day';
    const isDusk = time === 'dusk';
    const ink = inkHold('rooftop', time);
    const texVar = isDay ? 'day' : isDusk ? 'dusk' : 'night';
    const concPat = getConcretePattern(texVar);

    const deckRightX = PORTRAIT ? W * 0.92 : W * 0.77;
    const parapetLeftY = PORTRAIT ? H * 0.67 : H * 0.665;
    const parapetRightY = PORTRAIT ? H * 0.72 : H * 0.73;

    c.save();
    c.strokeStyle = isDay ? '#647C8E' : isDusk ? '#3B4E5E' : '#25394A';
    c.lineWidth = 3 * K;
    const railH = 44 * K;
    const posts = PORTRAIT ? 6 : 8;
    for (let i = -2; i <= posts; i++) {
      const u = i / posts;
      const px = lerp(0, deckRightX, u);
      const py = lerp(parapetLeftY, parapetRightY, u);
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(px, py - railH);
      c.stroke();
    }
    const uLeftOv = -OVX / Math.max(1, deckRightX);
    for (const frac of [0.52, 0.96]) {
      c.beginPath();
      c.moveTo(-OVX, lerp(parapetLeftY, parapetRightY, uLeftOv) - railH * frac);
      c.lineTo(deckRightX, parapetRightY - railH * frac);
      c.stroke();
    }
    c.restore();

    c.beginPath();
    c.moveTo(-OVX, parapetLeftY - 6 * K);
    c.lineTo(deckRightX, parapetRightY);
    c.lineTo(deckRightX, H + OVY);
    c.lineTo(-OVX, H + OVY);
    c.closePath();
    const deckG = c.createLinearGradient(0, parapetLeftY, 0, H);
    deckG.addColorStop(0, isDay ? '#4E6270' : isDusk ? '#2E3E4C' : '#1B2A37');
    deckG.addColorStop(1, isDay ? '#303F4A' : isDusk ? '#192530' : '#0E1721');
    c.fillStyle = deckG;
    c.fill();

    c.save();
    c.clip();
    fillTexturedRect(-OVX, parapetLeftY - 12 * K, deckRightX + OVX, H + OVY - parapetLeftY + 12 * K, concPat, isDay ? 0.24 : 0.20, 'overlay');
    drawAmbientOcclusion(-OVX, parapetLeftY + 26 * K, deckRightX + OVX, 28 * K, 'top', isDay ? 0.24 : 0.38);

    c.strokeStyle = rgba(ink, isDay ? 0.35 : 0.45);
    c.lineWidth = 1.6 * K;
    c.beginPath();
    c.moveTo(deckRightX * 0.48, parapetLeftY + 90 * K);
    c.lineTo(deckRightX * 0.56, parapetLeftY + 118 * K);
    c.lineTo(deckRightX * 0.61, parapetLeftY + 114 * K);
    c.lineTo(deckRightX * 0.68, parapetLeftY + 148 * K);
    c.stroke();

    // Vũng nước đọng phản quang mềm trên sàn sân thượng
    c.save();
    c.globalCompositeOperation = 'screen';
    const pg = c.createRadialGradient(deckRightX * 0.52, parapetLeftY + 92 * K, 12, deckRightX * 0.52, parapetLeftY + 92 * K, deckRightX * 0.22);
    pg.addColorStop(0, rgba(isDay ? '#FFF2C2' : '#7DD3FC', isDay ? 0.16 : 0.20));
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = pg;
    c.beginPath();
    c.ellipse(deckRightX * 0.52, parapetLeftY + 92 * K, deckRightX * 0.22, 28 * K, 0, 0, TAU);
    c.fill();
    c.restore();
    c.restore();

    c.beginPath();
    c.moveTo(-OVX, parapetLeftY - 6 * K);
    c.lineTo(deckRightX, parapetRightY);
    c.lineTo(deckRightX, parapetRightY + 26 * K);
    c.lineTo(-OVX, parapetLeftY + 20 * K);
    c.closePath();
    c.fillStyle = isDay ? '#7B90A0' : isDusk ? '#4A5D6E' : '#293D4D';
    c.fill();

    c.strokeStyle = ink;
    c.lineWidth = 2.6 * K;
    c.beginPath();
    c.moveTo(-OVX, parapetLeftY - 6 * K);
    c.lineTo(deckRightX, parapetRightY);
    c.lineTo(deckRightX, H + OVY);
    c.moveTo(-OVX, parapetLeftY + 20 * K);
    c.lineTo(deckRightX, parapetRightY + 26 * K);
    c.stroke();

    const tankW = PORTRAIT ? W * 0.30 : W * 0.145;
    const tankH = tankW * 0.54;
    drawRooftopInoxTank(W * 0.045, parapetLeftY - tankH * 1.48, tankW, tankH, time, ink, true);

    if (bg.rain) {
      const rainAlpha = isDay ? 0.65 : 0.9;
      drawRain(-OVX, -OVY, W + OVX * 2, H + OVY * 2, tl, 110, -0.24, {
        seed: 'rooftop-rain',
        alpha: rainAlpha,
      });

      // Giữ hạt nước bắn trong phạm vi mặt sàn bê tông sân thượng (dưới bờ tường parapet, không tràn qua deckRightX)
      c.save();
      c.beginPath();
      c.moveTo(-OVX, parapetLeftY + 20 * K);
      c.lineTo(deckRightX, parapetRightY + 26 * K);
      c.lineTo(deckRightX, H + OVY);
      c.lineTo(-OVX, H + OVY);
      c.closePath();
      c.clip();
      drawRain(-OVX, -OVY, deckRightX + OVX, H + OVY * 2, tl, 0, -0.24, {
        seed: 'rooftop-rain-splashes',
        alpha: rainAlpha,
        splashes: { y: parapetRightY + 54 * K, count: 26, alpha: 0.56 },
      });
      c.restore();
    }
  },

  fg: (bg = {}) => {
    const time = resolveTime(bg);
    const colDark = time === 'day' ? '#13222E' : '#060D14';
    const colMid = time === 'day' ? '#1F3444' : '#0C1722';

    c.save();
    // Trái: Ống thông hơi thép đứng + góc bờ tường sân thượng ở rìa trái (không che bầu trời hay bồn Inox)
    c.fillStyle = colDark;
    c.fillRect(-OVX, H * 0.28, OVX + W * 0.030, H * 0.72 + OVY);
    c.fillStyle = colMid;
    rrect(-OVX * 0.2, H * 0.26, W * 0.056 + OVX * 0.2, 22 * K, 4 * K);
    c.fill();
    // Góc bờ tường thấp dưới cùng bên trái
    c.fillStyle = colDark;
    c.beginPath();
    c.moveTo(-OVX, H * 0.74);
    c.lineTo(W * 0.068, H * 0.77);
    c.lineTo(W * 0.068, H + OVY);
    c.lineTo(-OVX, H + OVY);
    c.closePath();
    c.fill();

    // Phải: Cột ăng-ten thép tiền cảnh & thanh ngang ở rìa phải (không che bầu trời)
    const mastX = W * 0.954;
    c.fillStyle = colDark;
    c.fillRect(mastX - 4 * K, H * 0.16, 8 * K, H * 0.84 + OVY);
    c.fillRect(W * 0.946, H * 0.72, W * 0.054 + OVX, H * 0.28 + OVY);
    c.strokeStyle = colDark;
    c.lineWidth = 3.2 * K;
    for (const fy of [0.24, 0.34, 0.44]) {
      c.beginPath();
      c.moveTo(W * 0.928, H * fy);
      c.lineTo(W + OVX, H * fy);
      c.stroke();
    }
    c.strokeStyle = rgba(colDark, 0.75);
    c.lineWidth = 1.8 * K;
    c.beginPath();
    c.moveTo(mastX, H * 0.34);
    c.lineTo(W * 0.926, H * 0.72);
    c.stroke();
    c.restore();
  },
};

BG_LAYERS.rooftop_storm = ROOFTOP_LAYER;
BG_SET.rooftop_storm = makeCompatSet(ROOFTOP_LAYER);

// ── 5. Đường phố Việt Nam ngập lụt (flooded_street) ──────────────────────────
const FLOODED_LAYER = {
  defaultFg: true,
  far: (bg = {}, _t = 0, tl = 0) => {
    const time = resolveTime(bg);
    const isDay = time === 'day';
    const isDusk = time === 'dusk';

    drawSkyGradient(time);
    drawTiledOverlay(getOrganicFogTile('street-haze'), -OVX, -OVY, W + OVX * 2, H * 0.65 + OVY, 0.24, 'screen', tl * 7 * K, 0);

    const horizonY = PORTRAIT ? H * 0.56 : H * 0.58;
    const next = rng(hash('street-far-skyline'));
    c.fillStyle = isDay ? rgba('#4A687A', 0.42) : isDusk ? rgba('#243648', 0.55) : rgba('#112130', 0.72);
    const cnt = PORTRAIT ? 9 : 15;
    const step = (W + OVX * 2) / cnt;
    for (let i = 0; i < cnt; i++) {
      const bw = step * (0.72 + next() * 0.38);
      const bh = (0.14 + next() * 0.22) * H;
      c.fillRect(-OVX + i * step, horizonY - bh, bw, bh + 12);
    }

    drawGodRays({
      x0: W * 0.16,
      y0: -H * 0.22,
      angle: 0.64,
      spread: 0.52,
      len: Math.max(W, H) * 1.35,
      count: 5,
      color: isDay ? '#FFEFC2' : isDusk ? '#FFB870' : '#7DD3FC',
      alpha: isDay ? 0.16 : 0.12,
      t: tl,
      seed: 'street-rays',
    });
  },

  mid: (bg = {}, _t = 0, tl = 0) => {
    const time = resolveTime(bg);
    const isDay = time === 'day';
    const isDusk = time === 'dusk';
    const ink = inkHold('street', time);
    const waterY = PORTRAIT ? H * 0.63 : H * 0.64;
    const concPat = getConcretePattern(isDay ? 'day' : isDusk ? 'dusk' : 'night');
    const wetPat = getWetFloorPattern(isDay ? 'day' : isDusk ? 'dusk' : 'night');

    const drawTubeHouses = (isReflection = false) => {
      const mainNext = rng(hash('vn-flooded-street-v2'));
      const houseCount = PORTRAIT ? 5 : 9;
      const hwBase = W / houseCount;
      const extraSide = Math.ceil(OVX / hwBase) + 1;

      for (let i = -extraSide; i < houseCount + extraSide; i++) {
        const next = (i >= 0 && i < houseCount) ? mainNext : rng(hash(`vn-flooded-street-ext:${i}`));
        const hx = i * hwBase - 4;
        const hw = hwBase + 8;
        const hh = (0.28 + next() * 0.24) * H;
        const hy = waterY - hh;

        const palette = isDay
          ? ['#617E90', '#7791A0', '#8F8B7C', '#547184']
          : isDusk
            ? ['#33485B', '#405364', '#555050', '#2B3D4D']
            : ['#182A39', '#203344', '#263A4B', '#142330'];
        const palIdx = ((i % palette.length) + palette.length) % palette.length;
        c.fillStyle = palette[palIdx];
        c.fillRect(hx, hy, hw, hh + 6);
        if (!isReflection) {
          fillTexturedRect(hx, hy, hw, hh + 6, concPat, 0.16, 'overlay');
        }

        const awnY = waterY - hh * 0.34;
        c.beginPath();
        c.moveTo(hx - 4, awnY);
        c.lineTo(hx + hw + 4, awnY);
        c.lineTo(hx + hw + 8, awnY + 24 * K);
        c.lineTo(hx - 8, awnY + 24 * K);
        c.closePath();
        c.fillStyle = isDay ? '#3E5E74' : '#1E3242';
        c.fill();
        if (!isReflection) {
          c.strokeStyle = ink;
          c.lineWidth = 2.2 * K;
          c.stroke();
          drawAmbientOcclusion(hx, awnY + 24 * K, hw, 18 * K, 'top', 0.36);
        }

        const floors = Math.max(2, Math.floor(hh / (125 * K)));
        for (let fl = 0; fl < floors - 1; fl++) {
          const wy = hy + (32 + fl * 98) * K;
          if (wy + 52 * K > awnY) break;
          const lit = next() < (isDay ? 0.14 : 0.28);
          c.fillStyle = lit ? '#F4B41A' : isDay ? '#2B4254' : '#0E1A24';
          c.fillRect(hx + hw * 0.22, wy, hw * 0.56, 46 * K);
          if (!isReflection) {
            c.strokeStyle = ink;
            c.lineWidth = 2.0 * K;
            c.strokeRect(hx + hw * 0.22, wy, hw * 0.56, 46 * K);
            c.beginPath();
            for (let b = 1; b <= 3; b++) {
              const bx = hx + hw * (0.22 + (0.56 * b) / 4);
              c.moveTo(bx, wy + 24 * K);
              c.lineTo(bx, wy + 46 * K);
            }
            c.stroke();
            if (fl === 0 && i % 2 === 0) {
              const acX = hx + hw * 0.72;
              const acY = wy + 12 * K;
              c.fillStyle = isDay ? '#94A3B8' : '#2C3E4E';
              c.fillRect(acX, acY, 22 * K, 16 * K);
              c.strokeRect(acX, acY, 22 * K, 16 * K);
              c.beginPath();
              c.arc(acX + 9 * K, acY + 8 * K, 5 * K, 0, TAU);
              c.stroke();
            }
          }
        }

        if (!isReflection && i % 2 === 1) {
          const sx = hx + hw * 0.08;
          const sy = awnY - 68 * K;
          rrect(sx, sy, 16 * K, 52 * K, 3 * K);
          c.fillStyle = i % 4 === 1 ? '#1B3A4B' : '#4A2B26';
          c.fill();
          c.strokeStyle = ink;
          c.lineWidth = 1.8 * K;
          c.stroke();
          c.fillStyle = rgba('#F4B41A', 0.65);
          c.fillRect(sx + 4 * K, sy + 10 * K, 8 * K, 18 * K);
        }

        c.fillStyle = isDay ? '#3B4F5E' : '#13202C';
        c.fillRect(hx + hw * 0.14, awnY + 24 * K, hw * 0.72, Math.max(20, waterY - awnY - 22 * K));
        if (!isReflection) {
          c.strokeStyle = ink;
          c.lineWidth = 2.4 * K;
          c.strokeRect(hx, hy, hw, hh + 6);
        }
      }
    };

    drawTubeHouses(false);

    const poleXs = PORTRAIT ? [W * 0.14, W * 0.86] : [W * 0.16, W * 0.84];
    c.strokeStyle = ink;
    for (const px of poleXs) {
      c.fillStyle = isDay ? '#3F5262' : '#152330';
      c.fillRect(px - 9 * K, H * 0.14, 18 * K, waterY - H * 0.12);
      c.lineWidth = 2.4 * K;
      c.strokeRect(px - 9 * K, H * 0.14, 18 * K, waterY - H * 0.12);
      c.fillRect(px - 44 * K, H * 0.21, 88 * K, 9 * K);
      c.strokeRect(px - 44 * K, H * 0.21, 88 * K, 9 * K);
      c.fillRect(px - 14 * K, H * 0.32, 28 * K, 22 * K);
      c.strokeRect(px - 14 * K, H * 0.32, 28 * K, 22 * K);
    }
    c.lineWidth = 2.0 * K;
    c.strokeStyle = rgba(ink, 0.76);
    for (let w = 0; w < 5; w++) {
      const wy = H * (0.215 + w * 0.017);
      c.beginPath();
      c.moveTo(-OVX, wy - 14 * K);
      c.quadraticCurveTo(W * 0.5, wy + (46 + w * 14) * K, W + OVX, wy - 8 * K);
      c.stroke();
    }

    const signX = W * 0.76;
    c.strokeStyle = ink;
    c.lineWidth = 4.2 * K;
    c.beginPath();
    c.moveTo(signX, waterY + 4);
    c.lineTo(signX, waterY - 120 * K);
    c.stroke();
    c.beginPath();
    c.arc(signX, waterY - 134 * K, 24 * K, 0, TAU);
    c.fillStyle = '#C83E37';
    c.fill();
    c.lineWidth = 2.4 * K;
    c.stroke();
    c.fillStyle = '#F8FAFC';
    c.fillRect(signX - 14 * K, waterY - 138 * K, 28 * K, 8 * K);

    const fg = c.createLinearGradient(0, waterY, 0, H + OVY);
    if (isDay) {
      fg.addColorStop(0, '#5A7885');
      fg.addColorStop(0.4, '#365261');
      fg.addColorStop(1, '#1A2D38');
    } else if (isDusk) {
      fg.addColorStop(0, '#364A5B');
      fg.addColorStop(1, '#111F2B');
    } else {
      fg.addColorStop(0, '#1D3547');
      fg.addColorStop(1, '#09131C');
    }
    c.fillStyle = fg;
    c.fillRect(-OVX, waterY, W + OVX * 2, H - waterY + OVY);
    fillTexturedRect(-OVX, waterY, W + OVX * 2, H - waterY + OVY, wetPat, 0.18, 'overlay');

    // Phản chiếu đảo ngược chính xác tại mép nước waterY (translate -> scale -0.58 -> translate)
    c.save();
    c.beginPath();
    c.rect(-OVX, waterY, W + OVX * 2, H - waterY + OVY);
    c.clip();
    c.globalAlpha = isDay ? 0.25 : 0.30;
    c.translate(0, waterY);
    c.scale(1, -0.58);
    c.translate(0, -waterY);
    drawTubeHouses(true);
    c.restore();

    // Ánh phản chiếu bầu trời phủ đều toàn chiều ngang mặt nước ngập (không tạo vệt cắt hình thang)
    drawFloorSpill(
      [[-OVX, waterY + 2], [W + OVX, waterY + 2], [W + OVX, H * 0.94], [-OVX, H * 0.94]],
      isDay ? '#F7D294' : '#7DD3FC',
      isDay ? 0.18 : 0.16
    );

    c.strokeStyle = ink;
    c.lineWidth = 2.6 * K;
    c.beginPath();
    c.moveTo(-OVX, waterY);
    c.lineTo(W + OVX, waterY);
    c.stroke();

    const rippleNext = rng(hash('flood-ripples-v2'));
    c.strokeStyle = rgba(isDay ? '#E0F2FE' : '#7DD3FC', isDay ? 0.36 : 0.28);
    c.lineWidth = 2.2 * K;
    for (let i = 0; i < 24; i++) {
      const ry = waterY + (0.06 + rippleNext() * 0.86) * (H - waterY);
      const drift = Math.sin(tl * 1.4 + i * 1.7) * 18 * K;
      const rx = lerp(-OVX, W + OVX, rippleNext()) + drift;
      const rw = (40 + rippleNext() * 110) * K;
      c.beginPath();
      c.moveTo(rx, ry);
      c.lineTo(rx + rw, ry);
      c.stroke();
    }

    if (bg.rain) {
      drawRain(-OVX, -OVY, W + OVX * 2, H + OVY * 2, tl, 125, -0.24, {
        seed: 'flood-rain',
        alpha: 0.85,
        splashes: { y: waterY + 34 * K, count: 30, alpha: 0.56 },
      });
    }
  },

  fg: (bg = {}) => {
    const time = resolveTime(bg);
    const colDark = time === 'day' ? '#13212C' : '#060C12';
    const colAwning = time === 'day' ? '#1E3240' : '#0C1620';

    c.save();
    // Trái: Ống thoát nước & góc mái hiên tôn nhô ở rìa trái (0 che bầu trời giữa)
    c.fillStyle = colDark;
    c.fillRect(-OVX, H * 0.22, OVX + W * 0.032, H * 0.78 + OVY);
    c.fillStyle = colAwning;
    c.beginPath();
    c.moveTo(-OVX, H * 0.16);
    c.lineTo(W * 0.072, H * 0.24);
    c.lineTo(W * 0.064, H * 0.28);
    c.lineTo(-OVX, H * 0.25);
    c.closePath();
    c.fill();

    // Phải: Trụ cột đèn đường tiền cảnh & tay đèn cong vươn nhẹ ở mép phải
    c.fillStyle = colDark;
    c.fillRect(W * 0.952, -OVY, W * 0.048 + OVX, H + OVY * 2);
    c.strokeStyle = colDark;
    c.lineWidth = 6 * K;
    c.beginPath();
    c.moveTo(W * 0.956, H * 0.22);
    c.quadraticCurveTo(W * 0.942, H * 0.16, W * 0.922, H * 0.17);
    c.stroke();
    rrect(W * 0.916, H * 0.168, 22 * K, 8 * K, 3 * K);
    c.fill();
    c.restore();
  },
};

BG_LAYERS.flooded_street = FLOODED_LAYER;
BG_SET.flooded_street = makeCompatSet(FLOODED_LAYER);

// ── 6. Trại rừng sương mù (forest_camp) ──────────────────────────────────────
const FOREST_LAYER = {
  defaultFg: true,
  far: (bg = {}, _t = 0, tl = 0) => {
    const time = resolveTime(bg);
    const isDay = time === 'day';
    const isDusk = time === 'dusk';

    drawSkyGradient(time);

    const moonX = W * 0.72;
    const moonY = H * 0.18;

    if (!isDay) {
      const starNext = rng(hash('forest-stars-v2'));
      for (let i = 0; i < 48; i++) {
        const sx = starNext() * W;
        const sy = starNext() * H * 0.44;
        const sr = (0.8 + starNext() * 1.4) * K;
        const tw = 0.45 + 0.55 * Math.sin(tl * (1.2 + starNext() * 2) + i);
        c.fillStyle = rgba('#E2F1FA', tw * (isDusk ? 0.35 : 0.72));
        c.beginPath();
        c.arc(sx, sy, sr, 0, TAU);
        c.fill();
      }
    }

    // Đặt gốc tia sáng cao hơn đĩa mặt trăng để tia đổ xuống dịu qua quầng trăng, không lộ đỉnh tam giác
    drawGodRays({
      x0: moonX + W * 0.12,
      y0: isDay ? -H * 0.20 : -H * 0.10,
      angle: 2.15,
      spread: 0.40,
      len: Math.max(W, H) * 1.15,
      count: 5,
      color: isDay ? '#FFF4CC' : '#BAE6FD',
      alpha: isDay ? 0.15 : 0.11,
      t: tl,
      seed: 'forest-rays',
    });

    if (!isDay) {
      drawHalation(moonX, moonY, 68 * K, isDusk ? '#FDE68A' : '#BAE6FD', isDusk ? 0.28 : 0.40);
      c.beginPath();
      c.arc(moonX, moonY, 26 * K, 0, TAU);
      c.fillStyle = isDusk ? '#FDE68A' : '#E2F1FA';
      c.fill();
    }

    const drawRidge = (baseY, amp, col, seedStr) => {
      const next = rng(hash(seedStr));
      c.beginPath();
      c.moveTo(-OVX, H + OVY);
      c.lineTo(-OVX, baseY);
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const rx = lerp(-OVX, W + OVX, i / steps);
        const ry = baseY - (0.2 + next() * 0.8) * amp;
        c.lineTo(rx, ry);
      }
      c.lineTo(W + OVX, H + OVY);
      c.closePath();
      c.fillStyle = col;
      c.fill();
    };

    drawRidge(H * 0.52, H * 0.14, isDay ? '#5A8091' : isDusk ? '#31495E' : '#172C3D', 'ridge-far-1');
    drawTiledOverlay(getOrganicFogTile('forest-valley'), -OVX, H * 0.42, W + OVX * 2, H * 0.28, 0.22, 'screen', tl * 8 * K, 0);
    drawRidge(H * 0.59, H * 0.12, isDay ? '#3E6575' : isDusk ? '#24394B' : '#122433', 'ridge-far-2');
    drawRidge(H * 0.65, H * 0.10, isDay ? '#2B4E5C' : isDusk ? '#192B3A' : '#0E1C28', 'ridge-far-3');
    drawRidge(H * 0.70, H * 0.08, isDay ? '#1F3D47' : isDusk ? '#13232E' : '#0A1620', 'ridge-far-4');
  },

  mid: (bg = {}, _t = 0, tl = 0) => {
    const time = resolveTime(bg);
    const isDay = time === 'day';
    const isDusk = time === 'dusk';
    const ink = inkHold('forest', time);
    const groundY = PORTRAIT ? H * 0.72 : H * 0.73;
    const concPat = getConcretePattern(isDay ? 'day' : isDusk ? 'dusk' : 'night');

    const fireX = W * (PORTRAIT ? 0.44 : 0.46);
    const fireY = groundY + 26 * K;
    const flick = 0.88 + 0.12 * Math.sin(tl * 11.4) * Math.cos(tl * 5.7);

    const next = rng(hash('forest-trees-v2'));
    const drawPine = (tx, baseY, h, col, warmEdgeDir = 0) => {
      const w = h * 0.34;
      c.fillStyle = col;
      c.fillRect(tx - w * 0.09, baseY - h * 0.25, w * 0.18, h * 0.28);
      if (warmEdgeDir !== 0 && !isDay) {
        c.fillStyle = rgba('#F97316', 0.26 * flick);
        c.fillRect(warmEdgeDir > 0 ? tx + w * 0.02 : tx - w * 0.09, baseY - h * 0.25, w * 0.07, h * 0.25);
      }
      c.fillStyle = col;
      for (let tier = 0; tier < 3; tier++) {
        const tyTop = baseY - h * (1 - tier * 0.22);
        const tyBot = baseY - h * (0.58 - tier * 0.22);
        const tw = w * (0.45 + tier * 0.28);
        c.beginPath();
        c.moveTo(tx, tyTop);
        c.lineTo(tx + tw, tyBot);
        c.lineTo(tx - tw, tyBot);
        c.closePath();
        c.fill();
      }
    };

    const treeCount = PORTRAIT ? 12 : 18;
    for (let i = -3; i < treeCount + 3; i++) {
      const treeRng = (i >= 0 && i < treeCount) ? next : rng(hash(`forest-trees-ext:${i}`));
      const fx = (i + 0.3 + treeRng() * 0.4) / treeCount;
      if (fx > 0.35 && fx < 0.65) continue;
      const th = (0.26 + treeRng() * 0.26) * H;
      const tx = W * fx;
      const warmDir = Math.abs(fx - 0.46) < 0.20 ? (tx < fireX ? 1 : -1) : 0;
      drawPine(tx, groundY + 14 * K, th, isDay ? '#1E3C47' : '#0B1822', warmDir);
    }

    const gg = c.createLinearGradient(0, groundY, 0, H + OVY);
    gg.addColorStop(0, isDay ? '#2E4E43' : isDusk ? '#1E322E' : '#101E22');
    gg.addColorStop(1, isDay ? '#1A2E29' : '#081015');
    c.fillStyle = gg;
    c.beginPath();
    c.moveTo(-OVX, groundY + 12 * K);
    c.quadraticCurveTo(W * 0.5, groundY - 22 * K, W + OVX, groundY + 18 * K);
    c.lineTo(W + OVX, H + OVY);
    c.lineTo(-OVX, H + OVY);
    c.closePath();
    c.fill();
    c.save();
    c.clip();
    fillTexturedRect(-OVX, groundY - 24 * K, W + OVX * 2, H + OVY - groundY + 24 * K, concPat, 0.16, 'overlay');
    c.restore();
    c.strokeStyle = ink;
    c.lineWidth = 2.6 * K;
    c.stroke();

    for (const [rx, ry, rw, rh] of [[W * 0.26, groundY + 34 * K, 48 * K, 26 * K], [W * 0.80, groundY + 32 * K, 54 * K, 28 * K]]) {
      c.save();
      c.fillStyle = isDay ? '#445954' : '#1D2B2F';
      c.beginPath();
      c.ellipse(rx, ry, rw * 0.5, rh * 0.5, 0, 0, TAU);
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 2 * K;
      c.stroke();
      c.restore();
    }

    const tentX = W * (PORTRAIT ? 0.66 : 0.68);
    const tentY = groundY + 10 * K;
    const tentW = (PORTRAIT ? 210 : 250) * K;
    const tentH = tentW * 0.56;
    drawAmbientOcclusion(tentX - tentW * 0.54, tentY - 6 * K, tentW * 1.08, 22 * K, 'top', 0.42);

    c.strokeStyle = rgba('#CBD5E1', 0.45);
    c.lineWidth = 1.6 * K;
    c.beginPath();
    c.moveTo(tentX - tentW * 0.08, tentY - tentH);
    c.lineTo(tentX - tentW * 0.64, tentY + 6 * K);
    c.moveTo(tentX - tentW * 0.08, tentY - tentH);
    c.lineTo(tentX + tentW * 0.64, tentY + 6 * K);
    c.stroke();

    c.beginPath();
    c.moveTo(tentX - tentW * 0.5, tentY);
    c.lineTo(tentX - tentW * 0.08, tentY - tentH);
    c.lineTo(tentX + tentW * 0.5, tentY);
    c.closePath();
    c.fillStyle = '#2D4034';
    c.fill();
    // Viền sáng lửa trại ấm hắt lên mặt lều bên trái
    if (!isDay) {
      c.strokeStyle = rgba('#FB923C', 0.42 * flick);
      c.lineWidth = 3 * K;
      c.beginPath();
      c.moveTo(tentX - tentW * 0.5, tentY);
      c.lineTo(tentX - tentW * 0.08, tentY - tentH);
      c.stroke();
    }
    c.strokeStyle = ink;
    c.lineWidth = 2.6 * K;
    c.beginPath();
    c.moveTo(tentX - tentW * 0.5, tentY);
    c.lineTo(tentX - tentW * 0.08, tentY - tentH);
    c.lineTo(tentX + tentW * 0.5, tentY);
    c.closePath();
    c.stroke();

    c.strokeStyle = rgba('#496954', 0.55);
    c.lineWidth = 1.8 * K;
    c.beginPath();
    c.moveTo(tentX - tentW * 0.08, tentY - tentH);
    c.lineTo(tentX + tentW * 0.24, tentY);
    c.stroke();

    c.beginPath();
    c.moveTo(tentX - tentW * 0.26, tentY);
    c.lineTo(tentX - tentW * 0.08, tentY - tentH * 0.72);
    c.lineTo(tentX + tentW * 0.05, tentY);
    c.closePath();
    c.fillStyle = '#0D1714';
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 2.2 * K;
    c.stroke();

    drawHalation(fireX, fireY - 18 * K, 108 * K * flick, '#FF8A3D', isDay ? 0.28 : 0.54);
    c.save();
    c.globalCompositeOperation = 'screen';
    const gGround = c.createRadialGradient(fireX, fireY + 4 * K, 4, fireX, fireY + 4 * K, 155 * K * flick);
    gGround.addColorStop(0, rgba('#F97316', isDay ? 0.18 : 0.36));
    gGround.addColorStop(1, 'rgba(249,115,22,0)');
    c.fillStyle = gGround;
    c.beginPath();
    c.ellipse(fireX, fireY + 6 * K, 155 * K * flick, 40 * K, 0, 0, TAU);
    c.fill();
    c.restore();

    for (let s = -2; s <= 2; s++) {
      c.fillStyle = '#334155';
      c.beginPath();
      c.ellipse(fireX + s * 14 * K, fireY + 8 * K, 8 * K, 5 * K, 0, 0, TAU);
      c.fill();
    }
    c.save();
    c.strokeStyle = '#3B2518';
    c.lineWidth = 8.5 * K;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(fireX - 30 * K, fireY + 4 * K); c.lineTo(fireX + 28 * K, fireY - 4 * K);
    c.moveTo(fireX - 24 * K, fireY - 5 * K); c.lineTo(fireX + 32 * K, fireY + 5 * K);
    c.stroke();
    c.restore();

    c.beginPath();
    c.moveTo(fireX - 22 * K, fireY);
    c.quadraticCurveTo(fireX - 16 * K, fireY - 42 * K * flick, fireX, fireY - 62 * K * flick);
    c.quadraticCurveTo(fireX + 18 * K, fireY - 38 * K * flick, fireX + 22 * K, fireY);
    c.closePath();
    c.fillStyle = '#EA580C';
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 2.2 * K;
    c.stroke();

    c.beginPath();
    c.moveTo(fireX - 14 * K, fireY);
    c.quadraticCurveTo(fireX - 7 * K, fireY - 28 * K * flick, fireX, fireY - 44 * K * flick);
    c.quadraticCurveTo(fireX + 10 * K, fireY - 26 * K * flick, fireX + 14 * K, fireY);
    c.closePath();
    c.fillStyle = '#FB923C';
    c.fill();

    c.beginPath();
    c.moveTo(fireX - 8 * K, fireY);
    c.quadraticCurveTo(fireX, fireY - 30 * K * flick, fireX + 8 * K, fireY);
    c.closePath();
    c.fillStyle = '#FDE047';
    c.fill();

    drawEmbers(fireX - 95 * K, fireY - 240 * K, 190 * K, 240 * K, tl, {
      count: 26,
      color: '#FF9B42',
      coreColor: '#FFF3C4',
      speed: 44,
      drift: 20,
      alpha: isDay ? 0.48 : 0.85,
      seed: 'camp-embers',
    });

    drawMist(groundY - 40 * K, H + OVY, isDay ? '#9CC0CC' : '#264357', isDay ? 0.22 : 0.28, tl);
    if (bg.rain) {
      drawRain(-OVX, -OVY, W + OVX * 2, H + OVY * 2, tl, 100, -0.20, { seed: 'forest-rain', alpha: 0.72 });
    }
  },

  fg: (bg = {}) => {
    const time = resolveTime(bg);
    const colDark = time === 'day' ? '#0D1E20' : '#050C0F';
    c.save();
    c.fillStyle = colDark;

    // Thân thông mảnh sát rìa ngoài & cành lá thông rủ tự nhiên ở 4 góc/mép khung
    const drawEdgeFoliage = side => {
      const edgeX = side < 0 ? 0 : W;
      const outX = side < 0 ? -OVX : W + OVX;
      const dir = side < 0 ? 1 : -1;

      c.fillRect(side < 0 ? -OVX : W * 0.974, -OVY, OVX + W * 0.026, H + OVY * 2);

      // Nhánh thông rủ chéo tự nhiên có răng kim nhỏ ở góc trên & rìa giữa/dưới
      const drawBough = (yBase, reachX, droopY, thick) => {
        c.beginPath();
        c.moveTo(outX, yBase - thick);
        c.quadraticCurveTo(edgeX + dir * reachX * 0.45, yBase - thick * 0.25, edgeX + dir * reachX, yBase + droopY);
        c.lineTo(edgeX + dir * reachX * 0.78, yBase + droopY + thick * 0.42);
        c.lineTo(edgeX + dir * reachX * 0.62, yBase + droopY * 0.72 + thick * 0.22);
        c.lineTo(edgeX + dir * reachX * 0.44, yBase + droopY * 0.62 + thick * 0.56);
        c.quadraticCurveTo(edgeX + dir * reachX * 0.20, yBase + thick * 0.5, outX, yBase + thick * 0.9);
        c.closePath();
        c.fill();
      };

      drawBough(H * 0.03, W * 0.135, H * 0.055, 22 * K);
      drawBough(H * 0.14, W * 0.072, H * 0.032, 16 * K);
      drawBough(H * 0.48, W * 0.054, H * 0.024, 14 * K);
      drawBough(H * 0.84, W * 0.076, -H * 0.018, 18 * K);
      drawBough(H * 0.96, W * 0.140, -H * 0.045, 24 * K);
    };

    drawEdgeFoliage(-1);
    drawEdgeFoliage(1);
    c.restore();
  },
};

BG_LAYERS.forest_camp = FOREST_LAYER;
BG_SET.forest_camp = makeCompatSet(FOREST_LAYER);

// ── 7. Sơ đồ mặt cắt chiến thuật tòa nhà 3 tầng + sân thượng & hầm B2 ────────
const CUTAWAY_LAYER = {
  defaultFg: false,
  fg: null,
  far: (bg = {}) => {
    const time = resolveTime(bg);
    const isDay = time === 'day';

    const g = c.createLinearGradient(0, -OVY, 0, H + OVY);
    g.addColorStop(0, isDay ? '#1F3F57' : '#08131E');
    g.addColorStop(1, isDay ? '#12283A' : '#0D1E2D');
    c.fillStyle = g;
    c.fillRect(-OVX, -OVY, W + OVX * 2, H + OVY * 2);

    const glow = c.createRadialGradient(W * 0.5, H * 0.5, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.55);
    glow.addColorStop(0, rgba('#7DD3FC', isDay ? 0.14 : 0.09));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = glow;
    c.fillRect(-OVX, -OVY, W + OVX * 2, H + OVY * 2);

    const sub = 16 * K;
    const subX0 = -Math.ceil(OVX / sub) * sub;
    const subY0 = -Math.ceil(OVY / sub) * sub;
    c.strokeStyle = rgba('#7DD3FC', isDay ? 0.05 : 0.03);
    c.lineWidth = 1 * K;
    c.beginPath();
    for (let gx = subX0; gx <= W + OVX; gx += sub) {
      c.moveTo(gx, -OVY); c.lineTo(gx, H + OVY);
    }
    for (let gy = subY0; gy <= H + OVY; gy += sub) {
      c.moveTo(-OVX, gy); c.lineTo(W + OVX, gy);
    }
    c.stroke();

    const grid = 48 * K;
    const gridX0 = -Math.ceil(OVX / grid) * grid;
    const gridY0 = -Math.ceil(OVY / grid) * grid;
    c.strokeStyle = rgba('#7DD3FC', isDay ? 0.15 : 0.09);
    c.lineWidth = 1.2 * K;
    c.beginPath();
    for (let gx = gridX0; gx <= W + OVX; gx += grid) {
      c.moveTo(gx, -OVY); c.lineTo(gx, H + OVY);
    }
    for (let gy = gridY0; gy <= H + OVY; gy += grid) {
      c.moveTo(-OVX, gy); c.lineTo(W + OVX, gy);
    }
    c.stroke();
  },

  mid: (bg = {}, _t = 0, tl = 0) => {
    const time = resolveTime(bg);
    const isDay = time === 'day';
    const ink = inkHold('plan', time);

    const bw = PORTRAIT ? W * 0.78 : W * 0.64;
    const bh = PORTRAIT ? H * 0.56 : H * 0.66;
    const bx = (W - bw) * 0.5;
    const by = PORTRAIT ? H * 0.24 : H * 0.21;
    const floors = 4;
    const fh = bh / floors;

    drawRooftopInoxTank(bx + bw * 0.08, by - 56 * K, 110 * K, 48 * K, time, ink, false);
    c.fillStyle = isDay ? '#355770' : '#1B3142';
    c.fillRect(bx + bw * 0.66, by - 64 * K, bw * 0.24, 64 * K);
    c.strokeStyle = ink;
    c.lineWidth = 2.6 * K;
    c.strokeRect(bx + bw * 0.66, by - 64 * K, bw * 0.24, 64 * K);

    c.fillStyle = rgba('#04090F', 0.35);
    c.fillRect(bx + 10 * K, by + 10 * K, bw, bh);
    c.fillStyle = isDay ? '#223B4E' : '#11212F';
    c.fillRect(bx, by, bw, bh);

    const stairX = bx + bw * 0.68;
    const stairW = bw * 0.20;
    const elevX = bx + bw * 0.88;
    const elevW = bw * 0.12;

    for (let fl = 0; fl < floors; fl++) {
      const fy = by + fl * fh;
      const isBasement = fl === floors - 1;

      c.fillStyle = isBasement ? (isDay ? '#1A2D3D' : '#0D1924') : (isDay ? '#2B495F' : '#152736');
      c.fillRect(bx, fy, bw, fh);
      drawAmbientOcclusion(bx, fy + 6 * K, bw, 18 * K, 'top', 0.34);

      c.strokeStyle = ink;
      c.lineWidth = 2.4 * K;
      c.beginPath();
      c.moveTo(bx + bw * 0.34, fy);
      c.lineTo(bx + bw * 0.34, fy + fh);
      c.moveTo(stairX, fy);
      c.lineTo(stairX, fy + fh);
      c.moveTo(elevX, fy);
      c.lineTo(elevX, fy + fh);
      c.stroke();

      c.fillStyle = rgba('#091017', 0.45);
      c.fillRect(bx + bw * 0.12, fy + fh * 0.38, bw * 0.10, fh * 0.62);
      c.fillRect(bx + bw * 0.46, fy + fh * 0.38, bw * 0.10, fh * 0.62);

      c.strokeStyle = rgba('#7DD3FC', 0.25);
      c.lineWidth = 1.4 * K;
      c.beginPath();
      c.moveTo(elevX + elevW * 0.5, fy);
      c.lineTo(elevX + elevW * 0.5, fy + fh);
      c.stroke();
      if (fl === 2) {
        c.fillStyle = rgba('#7DD3FC', 0.20);
        c.fillRect(elevX + elevW * 0.18, fy + fh * 0.28, elevW * 0.64, fh * 0.62);
        c.strokeStyle = '#7DD3FC';
        c.strokeRect(elevX + elevW * 0.18, fy + fh * 0.28, elevW * 0.64, fh * 0.62);
      }

      c.strokeStyle = '#7DD3FC';
      c.lineWidth = 2.6 * K;
      c.beginPath();
      c.moveTo(stairX + 10 * K, fy + fh - 8 * K);
      c.lineTo(stairX + stairW - 10 * K, fy + fh * 0.5);
      c.lineTo(stairX + 10 * K, fy + 8 * K);
      c.stroke();

      c.fillStyle = '#0B141D';
      c.fillRect(bx, fy, bw, 7 * K);
    }

    const pulse = 0.55 + 0.45 * Math.sin(tl * 4.2);
    const hzX = bx + bw * 0.34;
    const hzY = by + fh * 3;
    c.fillStyle = rgba('#EF4444', 0.18 + pulse * 0.14);
    c.fillRect(hzX + 4, hzY + 8, stairX - hzX - 8, fh - 12);
    c.strokeStyle = rgba('#EF4444', 0.72 + pulse * 0.25);
    c.lineWidth = 2.6 * K;
    c.strokeRect(hzX + 4, hzY + 8, stairX - hzX - 8, fh - 12);

    c.save();
    c.strokeStyle = '#F4B41A';
    c.lineWidth = 3.6 * K;
    c.setLineDash([12 * K, 9 * K]);
    c.lineDashOffset = -tl * 42 * K;
    c.beginPath();
    c.moveTo(bx + bw * 0.18, by + fh * 1.6);
    c.lineTo(stairX + stairW * 0.5, by + fh * 1.6);
    c.lineTo(stairX + stairW * 0.5, by - 22 * K);
    c.lineTo(bx + bw * 0.30, by - 22 * K);
    c.stroke();
    c.restore();

    const pX = bx + bw * 0.18;
    const pY = by + fh * 1.6;
    const eX = bx + bw * 0.30;
    const eY = by - 22 * K;
    drawHalation(pX, pY, 24 * K, '#F4B41A', 0.35 + 0.15 * pulse);
    drawHalation(eX, eY, 24 * K, '#2DD4BF', 0.35 + 0.15 * pulse);

    const dotPulse = 8 * K + Math.sin(tl * 5) * 2.5 * K;
    c.beginPath();
    c.arc(pX, pY, dotPulse, 0, TAU);
    c.fillStyle = '#F4B41A';
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 2.4 * K;
    c.stroke();

    c.beginPath();
    c.arc(eX, eY, 9 * K, 0, TAU);
    c.fillStyle = '#2DD4BF';
    c.fill();
    c.stroke();

    c.strokeStyle = '#7DD3FC';
    c.lineWidth = 2.8 * K;
    c.strokeRect(bx, by, bw, bh);

    if (bg.rain) {
      drawRain(-OVX, -OVY, W + OVX * 2, H + OVY * 2, tl, 75, -0.20, { seed: 'cutaway-rain', alpha: 0.4 });
    }
  },
};

BG_LAYERS.cutaway_plan = CUTAWAY_LAYER;
BG_SET.cutaway_plan = makeCompatSet(CUTAWAY_LAYER);
