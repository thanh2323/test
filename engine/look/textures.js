// Bộ tạo & lưu đệm texture tất định offscreen (256x256 tileable) cho bề mặt, sàn ướt, kính mưa & sương mù
import { c, rng, hash, rgba, clamp } from '../core/ctx.js';

const TILE_SIZE = 256;
const tileCache = new Map();
const patternCache = new Map();

const CONCRETE_PALETTES = {
  night: {
    base: [48, 60, 74],
    grainAmp: 26,
    blotchDark: '#1A2633',
    blotchLight: '#6F889E',
    streakCol: '#111922',
  },
  day: {
    base: [130, 136, 140],
    grainAmp: 24,
    blotchDark: '#6A757D',
    blotchLight: '#C5CED4',
    streakCol: '#505A63',
  },
  dusk: {
    base: [78, 82, 94],
    grainAmp: 24,
    blotchDark: '#363A47',
    blotchLight: '#AD998B',
    streakCol: '#242731',
  },
  b2: {
    base: [36, 44, 52],
    grainAmp: 28,
    blotchDark: '#12181E',
    blotchLight: '#566A75',
    streakCol: '#0B1014',
  },
};

const WET_FLOOR_PALETTES = {
  night: {
    base: [24, 34, 46],
    grainAmp: 16,
    smearCol: '#7DD3FC',
    scuffCol: '#0C141D',
    sheenCol: '#B6D8EC',
  },
  day: {
    base: [74, 86, 98],
    grainAmp: 15,
    smearCol: '#FFF2B2',
    scuffCol: '#384450',
    sheenCol: '#E2E8F0',
  },
  dusk: {
    base: [46, 52, 66],
    grainAmp: 16,
    smearCol: '#FFD08A',
    scuffCol: '#1C222E',
    sheenCol: '#CBD5E1',
  },
};

function createOffscreen(size = TILE_SIZE) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  return [off, off.getContext('2d')];
}

function forWrapped(x, y, size, fn) {
  for (let ox = -size; ox <= size; ox += size) {
    for (let oy = -size; oy <= size; oy += size) {
      fn(x + ox, y + oy);
    }
  }
}

function buildConcreteTile(variant) {
  const pal = CONCRETE_PALETTES[variant] || CONCRETE_PALETTES.night;
  const [off, g] = createOffscreen(TILE_SIZE);
  const next = rng(hash(`aav-concrete-v1:${variant}`));

  // Lớp nền hạt khoáng chất / xi măng tất định
  const img = g.createImageData(TILE_SIZE, TILE_SIZE);
  const d = img.data;
  const [br, bg, bb] = pal.base;
  const amp = pal.grainAmp;
  for (let i = 0; i < d.length; i += 4) {
    const tri = (next() + next() - 1) * amp;
    const fine = (next() - 0.5) * amp * 0.45;
    const delta = tri + fine;
    d[i] = clamp(Math.round(br + delta), 0, 255);
    d[i + 1] = clamp(Math.round(bg + delta), 0, 255);
    d[i + 2] = clamp(Math.round(bb + delta * 1.04), 0, 255);
    d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);

  // Các mảng loang vữa xi măng tương phản dịu (lặp seamless 3x3)
  for (let i = 0; i < 28; i++) {
    const cx = next() * TILE_SIZE;
    const cy = next() * TILE_SIZE;
    const rad = 18 + next() * 44;
    const isLight = next() > 0.52;
    const col = isLight ? pal.blotchLight : pal.blotchDark;
    const alpha = 0.08 + next() * 0.14;
    forWrapped(cx, cy, TILE_SIZE, (wx, wy) => {
      if (wx + rad < 0 || wx - rad > TILE_SIZE || wy + rad < 0 || wy - rad > TILE_SIZE) return;
      const grad = g.createRadialGradient(wx, wy, 0, wx, wy, rad);
      grad.addColorStop(0, rgba(col, alpha));
      grad.addColorStop(0.65, rgba(col, alpha * 0.35));
      grad.addColorStop(1, rgba(col, 0));
      g.fillStyle = grad;
      g.beginPath();
      g.arc(wx, wy, rad, 0, Math.PI * 2);
      g.fill();
    });
  }

  // Vệt thấm nước thẳng đứng mờ
  for (let i = 0; i < 16; i++) {
    const sx = next() * TILE_SIZE;
    const sy = next() * TILE_SIZE;
    const sw = 2 + next() * 7;
    const sh = 38 + next() * 96;
    const alpha = 0.06 + next() * 0.13;
    forWrapped(sx, sy, TILE_SIZE, (wx, wy) => {
      if (wx + sw < 0 || wx > TILE_SIZE || wy + sh < 0 || wy > TILE_SIZE) return;
      const grad = g.createLinearGradient(wx, wy, wx, wy + sh);
      grad.addColorStop(0, rgba(pal.streakCol, alpha));
      grad.addColorStop(0.55, rgba(pal.streakCol, alpha * 0.5));
      grad.addColorStop(1, rgba(pal.streakCol, 0));
      g.fillStyle = grad;
      g.fillRect(wx, wy, sw, sh);
    });
  }

  return off;
}

function buildWetFloorTile(variant) {
  const pal = WET_FLOOR_PALETTES[variant] || WET_FLOOR_PALETTES.night;
  const [off, g] = createOffscreen(TILE_SIZE);
  const next = rng(hash(`aav-wetfloor-v1:${variant}`));

  // Vi hạt nền sàn tối ẩm
  const img = g.createImageData(TILE_SIZE, TILE_SIZE);
  const d = img.data;
  const [br, bg, bb] = pal.base;
  const amp = pal.grainAmp;
  for (let i = 0; i < d.length; i += 4) {
    const n = (next() + next() - 1) * amp;
    const speckle = next() > 0.975 ? 16 : 0;
    d[i] = clamp(Math.round(br + n + speckle * 0.7), 0, 255);
    d[i + 1] = clamp(Math.round(bg + n + speckle * 0.85), 0, 255);
    d[i + 2] = clamp(Math.round(bb + n + speckle), 0, 255);
    d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);

  // Vệt trầy xước mảnh trên sàn
  g.lineCap = 'round';
  for (let i = 0; i < 24; i++) {
    const x0 = next() * TILE_SIZE;
    const y0 = next() * TILE_SIZE;
    const dx = (next() - 0.5) * 46;
    const dy = (next() - 0.5) * 14;
    const alpha = 0.08 + next() * 0.14;
    const lw = 0.8 + next() * 1.6;
    forWrapped(x0, y0, TILE_SIZE, (wx, wy) => {
      g.strokeStyle = rgba(pal.scuffCol, alpha);
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(wx, wy);
      g.lineTo(wx + dx, wy + dy);
      g.stroke();
    });
  }

  // Vệt bóng phản chiếu nằm ngang của mặt sàn ướt
  for (let i = 0; i < 18; i++) {
    const cx = next() * TILE_SIZE;
    const cy = next() * TILE_SIZE;
    const rx = 22 + next() * 54;
    const ry = 3 + next() * 7;
    const col = next() > 0.45 ? pal.smearCol : pal.sheenCol;
    const alpha = 0.05 + next() * 0.10;
    forWrapped(cx, cy, TILE_SIZE, (wx, wy) => {
      if (wx + rx < 0 || wx - rx > TILE_SIZE || wy + ry < 0 || wy - ry > TILE_SIZE) return;
      g.save();
      g.translate(wx, wy);
      g.scale(1, ry / rx);
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      grad.addColorStop(0, rgba(col, alpha));
      grad.addColorStop(0.6, rgba(col, alpha * 0.35));
      grad.addColorStop(1, rgba(col, 0));
      g.fillStyle = grad;
      g.beginPath();
      g.arc(0, 0, rx, 0, Math.PI * 2);
      g.fill();
      g.restore();
    });
  }

  return off;
}

function buildRainGlassOverlay(seed) {
  const [off, g] = createOffscreen(TILE_SIZE);
  const next = rng(hash(`aav-rainglass-v1:${seed}`));

  // Vệt nước chảy dọc mờ trên mặt kính
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x0 = next() * TILE_SIZE;
    const y0 = next() * TILE_SIZE;
    const len = 24 + next() * 76;
    const drift = (next() - 0.5) * 6;
    const lw = 1.0 + next() * 2.2;
    const alpha = 0.08 + next() * 0.18;
    forWrapped(x0, y0, TILE_SIZE, (wx, wy) => {
      if (wx + 8 < 0 || wx - 8 > TILE_SIZE || wy + len < 0 || wy - 8 > TILE_SIZE) return;
      const grad = g.createLinearGradient(wx, wy, wx + drift, wy + len);
      grad.addColorStop(0, rgba('#BAE6FD', 0));
      grad.addColorStop(0.75, rgba('#BAE6FD', alpha * 0.55));
      grad.addColorStop(1, rgba('#E0F2FE', alpha));
      g.strokeStyle = grad;
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(wx, wy);
      g.lineTo(wx + drift, wy + len);
      g.stroke();

      // Giọt đầu vệt
      const dropR = lw * 0.85;
      g.fillStyle = rgba('#F0F9FF', clamp(alpha * 1.3, 0, 0.45));
      g.beginPath();
      g.arc(wx + drift, wy + len, dropR, 0, Math.PI * 2);
      g.fill();
    });
  }

  // Hạt ngưng tụ tròn dịu trên kính
  for (let i = 0; i < 64; i++) {
    const cx = next() * TILE_SIZE;
    const cy = next() * TILE_SIZE;
    const r = 1.6 + next() * 3.8;
    const alpha = 0.08 + next() * 0.16;
    forWrapped(cx, cy, TILE_SIZE, (wx, wy) => {
      if (wx + r < 0 || wx - r > TILE_SIZE || wy + r < 0 || wy - r > TILE_SIZE) return;
      const grad = g.createRadialGradient(wx - r * 0.25, wy - r * 0.25, 0, wx, wy, r);
      grad.addColorStop(0, rgba('#FFFFFF', alpha * 1.1));
      grad.addColorStop(0.6, rgba('#93C5FD', alpha * 0.45));
      grad.addColorStop(1, rgba('#7DD3FC', 0));
      g.fillStyle = grad;
      g.beginPath();
      g.arc(wx, wy, r, 0, Math.PI * 2);
      g.fill();
    });
  }

  return off;
}

function buildOrganicFogTile(seed) {
  const [off, g] = createOffscreen(TILE_SIZE);
  const next = rng(hash(`aav-organicfog-v1:${seed}`));

  // Nhiều lớp cụm sương bán kính mềm chồng lấn, lặp seamless 3x3
  for (let i = 0; i < 34; i++) {
    const cx = next() * TILE_SIZE;
    const cy = next() * TILE_SIZE;
    const r = 28 + next() * 58;
    const alpha = 0.05 + next() * 0.09;
    const tint = next() > 0.4 ? '#DCEEF8' : '#A9C9DE';
    forWrapped(cx, cy, TILE_SIZE, (wx, wy) => {
      if (wx + r < 0 || wx - r > TILE_SIZE || wy + r < 0 || wy - r > TILE_SIZE) return;
      const grad = g.createRadialGradient(wx, wy, 0, wx, wy, r);
      grad.addColorStop(0, rgba(tint, alpha));
      grad.addColorStop(0.5, rgba(tint, alpha * 0.42));
      grad.addColorStop(1, rgba(tint, 0));
      g.fillStyle = grad;
      g.beginPath();
      g.arc(wx, wy, r, 0, Math.PI * 2);
      g.fill();
    });
  }

  return off;
}

export function getConcreteTile(variant = 'night') {
  const key = `concrete:${variant || 'night'}`;
  if (!tileCache.has(key)) tileCache.set(key, buildConcreteTile(variant || 'night'));
  return tileCache.get(key);
}

export function getConcretePattern(variant = 'night') {
  const key = `concrete:${variant || 'night'}`;
  if (!patternCache.has(key)) {
    const tile = getConcreteTile(variant);
    patternCache.set(key, c ? c.createPattern(tile, 'repeat') : null);
  }
  return patternCache.get(key);
}

export function getWetFloorTile(variant = 'night') {
  const key = `wetfloor:${variant || 'night'}`;
  if (!tileCache.has(key)) tileCache.set(key, buildWetFloorTile(variant || 'night'));
  return tileCache.get(key);
}

export function getWetFloorPattern(variant = 'night') {
  const key = `wetfloor:${variant || 'night'}`;
  if (!patternCache.has(key)) {
    const tile = getWetFloorTile(variant);
    patternCache.set(key, c ? c.createPattern(tile, 'repeat') : null);
  }
  return patternCache.get(key);
}

export function getRainGlassOverlay(seed = 'storm') {
  const key = `rainglass:${seed || 'storm'}`;
  if (!tileCache.has(key)) tileCache.set(key, buildRainGlassOverlay(seed || 'storm'));
  return tileCache.get(key);
}

export function getOrganicFogTile(seed = 'fog') {
  const key = `fog:${seed || 'fog'}`;
  if (!tileCache.has(key)) tileCache.set(key, buildOrganicFogTile(seed || 'fog'));
  return tileCache.get(key);
}

export function fillTexturedRect(x, y, w, h, pattern, alpha = 0.14, composite = 'overlay') {
  if (!c || !pattern || w <= 0 || h <= 0) return;
  c.save();
  c.globalAlpha = clamp(alpha, 0, 1);
  c.globalCompositeOperation = composite || 'overlay';
  c.fillStyle = pattern;
  c.fillRect(x, y, w, h);
  c.restore();
}

export function clearTextureCache() {
  tileCache.clear();
  patternCache.clear();
}
