// Lõi ngữ cảnh vẽ tất định cho Anh Áo Vàng Sinh Tồn (Atmospheric Graphic Survival · Hybrid 1+3)

export const S = window.SCENE || { width: 1080, height: 1920, fps: 30, theme: 'night', shots: [] };
export const W = S.width || 1080;
export const H = S.height || 1920;
export const PORTRAIT = H > W;
export const BW = PORTRAIT ? 1080 : 1920;
export const BH = PORTRAIT ? 1920 : 1080;
export const K = Math.min(W / BW, H / BH);

export const cv = document.getElementById('c');
cv.width = W;
cv.height = H;
cv.style.width = `${W}px`;
cv.style.height = `${H}px`;

export const c = cv.getContext('2d', { willReadFrequently: true });

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const seg = (t, a, b) => (b <= a ? (t >= a ? 1 : 0) : clamp((t - a) / (b - a), 0, 1));
export const eo = u => {
  const x = clamp(u);
  return 1 - Math.pow(1 - x, 3);
};
export const eio = u => {
  const x = clamp(u);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const esin = u => {
  const x = clamp(u);
  return 0.5 - 0.5 * Math.cos(Math.PI * x);
};
export const back = (u, s = 1.70158) => {
  const x = clamp(u) - 1;
  return 1 + (s + 1) * x * x * x + s * x * x;
};

// Hàm băm & PRNG tất định 32-bit (Mulberry32) — không dùng Math.random()
export function hash(input) {
  const str = String(input);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function rng(seed) {
  let a = typeof seed === 'number' ? (seed >>> 0) : hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Bộ token màu bất biến thương hiệu & 4 thế giới ánh sáng Hybrid 1+3
const HERO_TOKENS = {
  ink: '#091017',
  accent: '#F4B41A',
  parka: '#E5A319',
  parkaHi: '#FFD562',
  pack: '#2D4034',
  roll: '#C8502C',
  warn: '#EF4444',
  glass: 'rgba(7,14,22,0.76)',
  tones: {
    amber: '#F4B41A',
    cyan: '#7DD3FC',
    red: '#EF4444',
    green: '#2DD4BF',
    slate: '#64748B',
    light: '#F8FAFC',
    dark: '#091017',
  },
};

export const SURVIVAL_THEMES = {
  night: {
    ...HERO_TOKENS,
    name: 'night',
    time: 'night',
    bg0: '#060C12',
    bg1: '#122230',
    bg2: '#223B4D',
    sky: ['#060C12', '#122230', '#223B4D'],
    rim: '#7DD3FC',
    beam: '#FFE88A',
    exit: '#2DD4BF',
    text: '#F1F5F9',
    muted: '#94A3B8',
    glassBorder: 'rgba(125,211,252,0.24)',
    grain: 0.036,
    vig: 0.42,
    bloom: 0.14,
  },
  day: {
    ...HERO_TOKENS,
    name: 'day',
    time: 'day',
    bg0: '#234B6E',
    bg1: '#4B869E',
    bg2: '#F7D294',
    sky: ['#234B6E', '#4B869E', '#F7D294'],
    rim: '#FFE099',
    beam: '#FFF2B2',
    exit: '#14B8A6',
    text: '#F8FAFC',
    muted: '#CBD5E1',
    glassBorder: 'rgba(255,224,153,0.28)',
    grain: 0.024,
    vig: 0.24,
    bloom: 0.10,
  },
  storm: {
    ...HERO_TOKENS,
    name: 'storm',
    time: 'night',
    bg0: '#070F18',
    bg1: '#162A3B',
    bg2: '#2C495E',
    sky: ['#070F18', '#162A3B', '#2C495E'],
    rim: '#7DD3FC',
    beam: '#FFE88A',
    exit: '#2DD4BF',
    text: '#F1F5F9',
    muted: '#94A3B8',
    glassBorder: 'rgba(125,211,252,0.26)',
    grain: 0.040,
    vig: 0.46,
    bloom: 0.16,
  },
  freeze: {
    ...HERO_TOKENS,
    name: 'freeze',
    time: 'dusk',
    bg0: '#0C1E2E',
    bg1: '#234C6A',
    bg2: '#89BFD6',
    sky: ['#0C1E2E', '#234C6A', '#89BFD6'],
    rim: '#BAE6FD',
    beam: '#FFE88A',
    exit: '#2DD4BF',
    text: '#F8FAFC',
    muted: '#CBD5E1',
    glassBorder: 'rgba(186,230,253,0.30)',
    grain: 0.032,
    vig: 0.34,
    bloom: 0.12,
  },
};

const DUSK_THEME = {
  ...HERO_TOKENS,
  name: 'dusk',
  time: 'dusk',
  bg0: '#162436',
  bg1: '#3A4F6B',
  bg2: '#D98E54',
  sky: ['#162436', '#3A4F6B', '#D98E54'],
  rim: '#FFD08A',
  beam: '#FFE88A',
  exit: '#2DD4BF',
  text: '#F8FAFC',
  muted: '#CBD5E1',
  glassBorder: 'rgba(255,208,138,0.26)',
  grain: 0.032,
  vig: 0.36,
  bloom: 0.14,
};

function resolveTheme(mode) {
  if (mode && SURVIVAL_THEMES[mode]) return SURVIVAL_THEMES[mode];
  if (mode === 'dusk') return DUSK_THEME;
  return SURVIVAL_THEMES.night;
}

let _worldTime = S.time || S.theme || 'night';
export const T = { ...resolveTheme(_worldTime) };

export function getWorldTime() {
  return _worldTime;
}

export function setWorldTime(mode) {
  const next = mode || 'night';
  _worldTime = next;
  const theme = resolveTheme(next);
  Object.assign(T, theme);
  return T;
}

// Bộ đăng ký mở rộng cho Tasks 4–5, Engine 3D và videos/<tập>/props.js
export const E = {};
export const O = {};
export const PROP = {};
export const BG_SET = {};
export const BG_LAYERS = {};
export const SET_3D = {};
export const PROP_3D = {};

export const F = {
  UI: 'InterVN',
  DISPLAY: 'AntonVN',
  ui: (sz, w = 700) => `${w} ${Math.round(sz * K)}px InterVN, sans-serif`,
  body: (sz, w = 500) => `${w} ${Math.round(sz * K)}px InterVN, sans-serif`,
  bold: (sz, w = 800) => `${w} ${Math.round(sz * K)}px InterVN, sans-serif`,
  heavy: (sz, w = 900) => `${w} ${Math.round(sz * K)}px InterVN, sans-serif`,
  display: (sz, w = 400) => `${w} ${Math.round(sz * K)}px AntonVN, InterVN, sans-serif`,
  mono: (sz, w = 700) => `${w} ${Math.round(sz * K)}px InterVN, monospace`,
};

export const A = {
  images: new Map(),
  videos: new Map(),
  get(src) {
    return this.images.get(src) || this.videos.get(src) || null;
  },
  loadImage(src) {
    if (this.images.has(src)) return Promise.resolve(this.images.get(src));
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this.images.set(src, img);
        resolve(img);
      };
      img.onerror = () => reject(new Error(`Không nạp được ảnh: ${src}`));
      img.src = src;
    });
  },
  loadVideo(src) {
    if (this.videos.has(src)) return Promise.resolve(this.videos.get(src));
    return new Promise((resolve, reject) => {
      const vid = document.createElement('video');
      vid.crossOrigin = 'anonymous';
      vid.muted = true;
      vid.playsInline = true;
      vid.preload = 'auto';
      vid.onloadeddata = () => {
        this.videos.set(src, vid);
        resolve(vid);
      };
      vid.onerror = () => reject(new Error(`Không nạp được video: ${src}`));
      vid.src = src;
    });
  },
};

export function rrect(x, y, w, h, r = 8, ctx = c) {
  const maxR = Math.max(0, Math.min(w, h) / 2);
  let tl, tr, br, bl;
  if (Array.isArray(r)) {
    [tl, tr, br, bl] = r.map(v => clamp(v, 0, maxR));
  } else {
    tl = tr = br = bl = clamp(r, 0, maxR);
  }
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  if (tr > 0) ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  if (br > 0) ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  if (bl > 0) ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  if (tl > 0) ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

export function rgba(col, alpha = 1) {
  const a = clamp(alpha, 0, 1);
  if (!col) return `rgba(255,255,255,${a})`;
  const s = String(col).trim();
  if (s.startsWith('#')) {
    let hex = s.slice(1);
    if (hex.length === 3) hex = hex.split('').map(ch => ch + ch).join('');
    if (hex.length >= 6) {
      const n = parseInt(hex.slice(0, 6), 16);
      return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
    }
  }
  const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(s);
  if (m) return `rgba(${Math.round(+m[1])},${Math.round(+m[2])},${Math.round(+m[3])},${a})`;
  return s;
}
