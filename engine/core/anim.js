// Bộ hàm easing, nhịp stepFps, nội suy thông số và rung máy quay tất định
import { clamp, lerp, eo, eio, esin, back } from './ctx.js';

export const EASE = {
  linear: u => clamp(u),
  eo,
  eio,
  esin,
  snap: u => {
    const x = clamp(u);
    return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
  },
  back: u => back(u, 1.70158),
  punch: u => {
    const x = clamp(u);
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const inv = 1 - x;
    return 1 - inv * inv * inv * Math.cos(x * Math.PI * 2.5);
  },
};

export function stepTime(t, stepFps = 0) {
  if (!stepFps || stepFps <= 0) return t;
  return Math.floor(t * stepFps + 1e-9) / stepFps;
}

export function interpVal(spec, u, easeFn = EASE.eio) {
  if (typeof spec === 'number') return spec;
  const k = clamp(u);
  const fn = typeof easeFn === 'string' ? (EASE[easeFn] || EASE.eio) : (easeFn || EASE.eio);

  if (Array.isArray(spec)) {
    if (spec.length === 0) return 0;
    if (spec.length === 1) return Number(spec[0]) || 0;
    if (spec.length === 2 && typeof spec[0] === 'number' && typeof spec[1] === 'number') {
      return lerp(spec[0], spec[1], fn(k));
    }
    // Mảng nhiều điểm dừng dạng [v0, v1, v2, ...]
    if (typeof spec[0] === 'number') {
      const scaled = k * (spec.length - 1);
      const idx = Math.min(spec.length - 2, Math.floor(scaled));
      return lerp(spec[idx], spec[idx + 1], fn(scaled - idx));
    }
    // Mảng keyframe [[u0, v0], [u1, v1], ...]
    if (Array.isArray(spec[0])) {
      if (k <= spec[0][0]) return spec[0][1];
      for (let i = 1; i < spec.length; i++) {
        if (k <= spec[i][0]) {
          const span = Math.max(1e-6, spec[i][0] - spec[i - 1][0]);
          return lerp(spec[i - 1][1], spec[i][1], fn((k - spec[i - 1][0]) / span));
        }
      }
      return spec[spec.length - 1][1];
    }
  }

  if (spec && typeof spec === 'object' && spec.from != null && spec.to != null) {
    const objFn = spec.ease ? (EASE[spec.ease] || fn) : fn;
    return lerp(spec.from, spec.to, objFn(k));
  }

  return Number(spec) || 0;
}

export function shakeOffset(t, amp = 8, freq = 18, seed = 1) {
  if (!amp) return { dx: 0, dy: 0, rot: 0 };
  const p = seed * 13.37;
  const w = t * freq;
  const dx = amp * (
    0.58 * Math.sin(w * 1.00 + p) +
    0.29 * Math.sin(w * 2.13 + p * 1.7) +
    0.13 * Math.cos(w * 3.71 + p * 0.6)
  );
  const dy = amp * (
    0.55 * Math.cos(w * 1.17 + p * 1.3) +
    0.31 * Math.sin(w * 2.41 + p * 0.4) +
    0.14 * Math.sin(w * 4.09 + p * 2.1)
  );
  const rot = (amp / 1000) * (
    0.65 * Math.sin(w * 0.89 + p * 2.3) +
    0.35 * Math.cos(w * 1.93 + p * 0.9)
  );
  return { dx, dy, rot };
}
