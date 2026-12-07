// Pipeline vẽ 5 lớp sinh tồn, 7 chế độ máy quay cảm xúc và 5 kiểu chuyển cảnh
import {
  S, W, H, K, cv, c, clamp, lerp, seg, eo, eio, esin,
  T, E, O, BG_SET, BG_LAYERS, F, rrect, rgba, setWorldTime,
} from './ctx.js';
import { EASE, stepTime, shakeOffset } from './anim.js';
import {
  drawFlashlightBeam, drawDustCone, drawRain,
  drawFloorSpill, drawMist, drawGodRays, drawLightningFlash,
  drawEmbers, applyAtmospherePostFX,
} from '../look/atmosphere.js';
import { render3DShot } from '../3d/renderer3d.js';

let bufCanvas = null;
let bufCtx = null;
let curCanvas = null;
let curCtx = null;
let bgCanvas = null;
let bgCtx = null;

function ensureBuffers() {
  if (!bufCanvas) {
    bufCanvas = document.createElement('canvas');
    bufCanvas.width = W;
    bufCanvas.height = H;
    bufCtx = bufCanvas.getContext('2d');
    curCanvas = document.createElement('canvas');
    curCanvas.width = W;
    curCanvas.height = H;
    curCtx = curCanvas.getContext('2d');
  }
  if (!bgCanvas) {
    bgCanvas = document.createElement('canvas');
    bgCanvas.width = W;
    bgCanvas.height = H;
    bgCtx = bgCanvas.getContext('2d');
  }
}

function applyCam(ctx2d, cam, parallaxFactor = 1, zoomFactor = 1) {
  const z = lerp(1, cam.zoom || 1, zoomFactor);
  ctx2d.translate(W * 0.5, H * 0.5);
  if (cam.rot) ctx2d.rotate(cam.rot);
  if (z !== 1) ctx2d.scale(z, z);
  ctx2d.translate(
    -W * 0.5 - (cam.x || 0) * K * parallaxFactor,
    -H * 0.5 - (cam.y || 0) * K * parallaxFactor
  );
}

// Tính ma trận máy quay cảm xúc (still, breathe, push_stop, handheld_tense, shake, cuts, keys)
export function camTransform(sh, tl) {
  const dur = Math.max(0.001, (sh.end || 1) - (sh.start || 0));
  const raw = sh.cam;
  if (!raw || raw === 'still') return { x: 0, y: 0, zoom: 1, rot: 0 };

  const cfg = typeof raw === 'string' ? { mode: raw } : raw;
  const mode = cfg.mode || 'still';
  const u = clamp(tl / dur, 0, 1);

  if (mode === 'still') {
    return { x: cfg.x || 0, y: cfg.y || 0, zoom: cfg.zoom || 1, rot: cfg.rot || 0 };
  }

  if (mode === 'breathe') {
    const amp = cfg.amp ?? 0.018;
    const freq = cfg.freq ?? 0.55;
    const zoom = (cfg.zoom ?? 1.02) + Math.sin(tl * freq * Math.PI * 2) * amp;
    const x = (cfg.x || 0) + Math.sin(tl * freq * 1.3 + 0.5) * (cfg.driftX ?? 6);
    const y = (cfg.y || 0) + Math.cos(tl * freq * 1.1) * (cfg.driftY ?? 4);
    return { x, y, zoom: Math.max(1.015, zoom), rot: Math.sin(tl * freq * 0.9) * 0.0025 };
  }

  if (mode === 'push_stop') {
    const stopAt = cfg.stopAt ?? cfg.hold ?? dur * 0.68;
    const p = eo(seg(tl, cfg.startAt ?? 0, stopAt));
    const zoom = lerp(cfg.from ?? 1.0, cfg.to ?? 1.08, p);
    const x = lerp(cfg.fx ?? 0, cfg.tx ?? 0, p);
    const y = lerp(cfg.fy ?? 0, cfg.ty ?? 0, p);
    const rot = lerp(cfg.frot ?? 0, cfg.trot ?? 0, p);
    return { x, y, zoom, rot };
  }

  if (mode === 'handheld_tense') {
    const amp = cfg.amp ?? 6;
    const freq = cfg.freq ?? 10;
    const shOff = shakeOffset(tl, amp, freq, cfg.seed ?? 7);
    const slowX = Math.sin(tl * 1.9 + 0.4) * amp * 0.55;
    const slowY = Math.cos(tl * 1.45 + 1.1) * amp * 0.45;
    const x = (cfg.x || 0) + shOff.dx * 0.45 + slowX;
    const y = (cfg.y || 0) + shOff.dy * 0.45 + slowY;
    const rot = (cfg.rot || 0) + shOff.rot * 0.55;
    const minZoom = 1 + (Math.abs(x) + Math.abs(y)) * 2 * K / Math.min(W, H) + 0.025;
    const zoom = Math.max(minZoom, cfg.zoom ?? 1.04) + Math.sin(tl * 2.2) * 0.005;
    return { x, y, zoom, rot };
  }

  if (mode === 'shake') {
    const at = cfg.at ?? 0;
    const sdur = cfg.dur ?? dur;
    const decay = tl < at ? 0 : Math.max(0, 1 - seg(tl, at, at + sdur));
    const amp = (cfg.amp ?? 14) * decay * decay;
    const shOff = shakeOffset(tl - at, amp, cfg.freq ?? 24, cfg.seed ?? 19);
    const x = (cfg.x || 0) + shOff.dx;
    const y = (cfg.y || 0) + shOff.dy;
    const rot = (cfg.rot || 0) + shOff.rot;
    const minZoom = 1 + (Math.abs(x) + Math.abs(y)) * 2.2 * K / Math.min(W, H) + 0.02;
    return { x, y, zoom: Math.max(minZoom, cfg.zoom ?? 1.03), rot };
  }

  if (mode === 'cuts') {
    const list = Array.isArray(cfg.cuts) ? cfg.cuts : Array.isArray(cfg.keys) ? cfg.keys : [];
    let active = { x: 0, y: 0, zoom: 1, rot: 0 };
    for (const k of list) {
      if (tl >= (k.t ?? 0)) active = k;
    }
    return { x: active.x || 0, y: active.y || 0, zoom: active.zoom || 1, rot: active.rot || 0 };
  }

  if (mode === 'keys') {
    const list = Array.isArray(cfg.keys) ? cfg.keys : [];
    if (!list.length) return { x: 0, y: 0, zoom: 1, rot: 0 };
    if (tl <= (list[0].t ?? 0)) {
      const k = list[0];
      return { x: k.x || 0, y: k.y || 0, zoom: k.zoom || 1, rot: k.rot || 0 };
    }
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1], b = list[i];
      if (tl <= (b.t ?? dur)) {
        const fn = EASE[b.ease] || eio;
        const p = fn(seg(tl, a.t ?? 0, b.t ?? dur));
        return {
          x: lerp(a.x || 0, b.x || 0, p),
          y: lerp(a.y || 0, b.y || 0, p),
          zoom: lerp(a.zoom || 1, b.zoom || 1, p),
          rot: lerp(a.rot || 0, b.rot || 0, p),
        };
      }
    }
    const last = list[list.length - 1];
    return { x: last.x || 0, y: last.y || 0, zoom: last.zoom || 1, rot: last.rot || 0 };
  }

  return { x: 0, y: 0, zoom: lerp(1, 1.04, esin(u)), rot: 0 };
}

function drawFallbackBackdrop() {
  const sky = T.sky || [T.bg0 || '#060C12', T.bg1 || '#122230', T.bg2 || '#223B4D'];
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, sky[0]);
  g.addColorStop(0.55, sky[1] || sky[0]);
  g.addColorStop(1, sky[2] || sky[1] || sky[0]);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);

  // Vệt sáng chân trời dịu để khung nền có chiều sâu khí quyển
  const hg = c.createRadialGradient(W * 0.5, H * 0.62, 10, W * 0.5, H * 0.62, Math.max(W, H) * 0.65);
  hg.addColorStop(0, rgba(T.rim || '#7DD3FC', T.time === 'day' ? 0.22 : 0.12));
  hg.addColorStop(1, rgba(T.bg0 || '#060C12', 0));
  c.fillStyle = hg;
  c.fillRect(0, 0, W, H);
}

function drawShotAtmosphere(sh, t, tl, hasBgSet) {
  const atmo = sh.atmo || {};
  if (atmo.spill && Array.isArray(atmo.spill.poly)) {
    const sp = atmo.spill;
    const scaledPoly = sp.poly.map(([px, py]) => [px * K, py * K]);
    drawFloorSpill(scaledPoly, sp.col || sp.color, sp.alpha ?? 0.26);
  }
  if (atmo.godRays) {
    const gr = atmo.godRays === true ? {} : atmo.godRays;
    drawGodRays({
      ...gr,
      x0: gr.x0 != null ? gr.x0 * K : undefined,
      y0: gr.y0 != null ? gr.y0 * K : undefined,
      len: gr.len != null ? gr.len * K : undefined,
      color: gr.col || gr.color,
      t: gr.t ?? tl,
    });
  }
  if (atmo.beam) {
    const b = atmo.beam;
    drawFlashlightBeam(
      (b.x0 ?? 0) * K,
      (b.y0 ?? 0) * K,
      b.angle ?? 0,
      (b.len ?? 760) * K,
      b.spread ?? 0.34,
      tl,
      b.alpha ?? 0.32,
      b.color || null,
      (b.splash !== undefined || b.lensStreak !== undefined)
        ? { splash: b.splash, lensStreak: b.lensStreak }
        : undefined
    );
  }
  if (atmo.dust) {
    const d = atmo.dust;
    drawDustCone(
      (d.x0 ?? 0) * K,
      (d.y0 ?? 0) * K,
      d.angle ?? 0,
      (d.len ?? 760) * K,
      d.spread ?? 0.34,
      tl,
      d.count ?? 36,
      d.seed || 'dust'
    );
  }
  if (atmo.rain) {
    const r = atmo.rain === true ? {} : atmo.rain;
    const rainOpts = r.splashes && typeof r.splashes === 'object' && r.splashes.y != null
      ? { ...r, splashes: { ...r.splashes, y: r.splashes.y * K } }
      : r;
    drawRain(
      (r.x ?? 0) * K,
      (r.y ?? 0) * K,
      r.w != null ? r.w * K : W,
      r.h != null ? r.h * K : H,
      tl,
      r.count ?? 110,
      r.slant ?? -0.22,
      rainOpts
    );
  } else if (!hasBgSet && sh.bg && sh.bg.rain) {
    drawRain(0, 0, W, H, tl, 100, -0.22, { seed: sh.bg.set || 'bg-rain' });
  }
  if (atmo.mist) {
    const m = atmo.mist === true ? { y0: H * 0.68 / K, y1: H / K } : atmo.mist;
    drawMist((m.y0 ?? H * 0.68 / K) * K, (m.y1 ?? H / K) * K, m.col || m.color || null, m.alpha ?? 0.24, tl);
  }
  if (atmo.embers) {
    const em = atmo.embers === true ? {} : atmo.embers;
    drawEmbers(
      (em.x ?? 0) * K,
      (em.y ?? 0) * K,
      em.w != null ? em.w * K : W,
      em.h != null ? em.h * K : H,
      em.t ?? tl,
      em
    );
  }
  if (atmo.lightning) {
    const lt = atmo.lightning === true ? {} : atmo.lightning;
    const region = lt.region
      ? {
          x: (lt.region.x ?? 0) * K,
          y: (lt.region.y ?? 0) * K,
          w: lt.region.w != null ? lt.region.w * K : W,
          h: lt.region.h != null ? lt.region.h * K : H,
        }
      : null;
    drawLightningFlash(lt.t ?? tl, {
      ...lt,
      color: lt.col || lt.color,
      region,
    });
  }
}

function resolveDofBlur(sh, els, tl) {
  if (sh.dof === false) return 0;
  if (sh.dof === true) return 3.5 * K;
  if (sh.dof && typeof sh.dof.blur === 'number') return clamp(sh.dof.blur, 0, 14) * K;
  const hasActiveCloseup = els.some(e => {
    if (e.type !== 'hero_aovang' || e.pose !== 'closeup_face') return false;
    if (e.opacity != null && e.opacity <= 0) return false;
    const t0 = e.t0 ?? 0;
    const dur = e.dur ?? Infinity;
    return tl >= t0 && tl <= t0 + dur;
  });
  return hasActiveCloseup ? 3.5 * K : 0;
}

function renderOverlays(els, t, tl, sh) {
  for (const e of els) {
    const fn = O[e.type];
    if (!fn) continue;
    const t0 = e.t0 ?? 0;
    const dur = e.dur ?? Infinity;
    if (tl < t0 || tl > t0 + dur) continue;
    const elT = stepTime(tl - t0, e.stepFps ?? 0);
    c.save();
    if (e.opacity != null) c.globalAlpha *= clamp(e.opacity, 0, 1);
    fn(e, t, elT, sh);
    c.restore();
  }
}

function renderShot(sh, t, idx = 0, opts = {}) {
  const tl = t - (sh.base ?? sh.start);
  const bgCfg = sh.bg || {};
  const worldMode = bgCfg.time || sh.theme || S.theme || 'night';
  setWorldTime(worldMode);

  const els = Array.isArray(sh.els) ? sh.els : [];

  if (S.mode === '3d' || sh.mode === '3d') {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.filter = 'none';
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    render3DShot(sh, t, sh.id ?? idx, opts);
    renderOverlays(els, t, tl, sh);
    c.restore();
    c.filter = 'none';
    c.globalCompositeOperation = 'source-over';
    return;
  }

  if (typeof window !== 'undefined' && window.ENGINE) {
    window.ENGINE._project3D = null;
  }

  const cam = camTransform(sh, t - sh.start);
  const layer = bgCfg.set && BG_LAYERS[bgCfg.set];
  const bgFn = !layer && bgCfg.set && BG_SET[bgCfg.set];
  const hasFg = Boolean(layer && typeof layer.fg === 'function' && (bgCfg.fg ?? layer.defaultFg ?? true));
  const hasBgSet = Boolean(layer || bgFn);
  const dofBlur = resolveDofBlur(sh, els, tl);

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.filter = 'none';
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.clearRect(0, 0, W, H);

  // Lớp 1: World Set 3 mặt phẳng (far 0.48 / mid 1.0) hoặc BG_SET / fallback gradient
  if (layer) {
    if (typeof layer.far === 'function') {
      c.save();
      applyCam(c, cam, 0.48, 0.72);
      layer.far(bgCfg, t, tl, sh);
      c.restore();
    }
    if (typeof layer.mid === 'function') {
      c.save();
      applyCam(c, cam, 1.0, 1.0);
      layer.mid(bgCfg, t, tl, sh);
      c.restore();
    }
    if (typeof layer.far !== 'function' && typeof layer.mid !== 'function') {
      c.save();
      applyCam(c, cam, 1.0, 1.0);
      drawFallbackBackdrop();
      c.restore();
    }
  } else if (bgFn) {
    c.save();
    applyCam(c, cam, 1.0, 1.0);
    bgFn(bgCfg, t, tl, sh);
    c.restore();
  } else {
    c.save();
    applyCam(c, cam, 1.0, 1.0);
    drawFallbackBackdrop();
    c.restore();
  }

  // Lớp 2: Atmosphere / Light (không gian mid 1.0)
  c.save();
  applyCam(c, cam, 1.0, 1.0);
  drawShotAtmosphere(sh, t, tl, hasBgSet);
  c.restore();

  // Tùy chọn DOF cận cảnh: làm mờ hậu cảnh (far + mid + atmo) trên buffer riêng bgCanvas; giữ lớp nền đục bên dưới để viền không hở alpha
  if (dofBlur > 0.2) {
    ensureBuffers();
    bgCtx.clearRect(0, 0, W, H);
    bgCtx.drawImage(cv, 0, 0);
    c.save();
    c.filter = `blur(${dofBlur.toFixed(2)}px)`;
    c.drawImage(bgCanvas, 0, 0);
    c.restore();
    c.filter = 'none';
  }

  // Lớp 3: World Elements (E.*) trong không gian máy quay 1.0
  c.save();
  applyCam(c, cam, 1.0, 1.0);
  for (const e of els) {
    const fn = E[e.type];
    if (!fn) continue;
    const t0 = e.t0 ?? 0;
    const dur = e.dur ?? Infinity;
    if (tl < t0 || tl > t0 + dur) continue;
    const elT = stepTime(tl - t0, e.stepFps ?? sh.stepFps ?? 0);
    c.save();
    if (e.opacity != null) c.globalAlpha *= clamp(e.opacity, 0, 1);
    fn(e, t, elT, sh);
    c.restore();
  }
  c.restore();

  // Lớp 3b: Tiền cảnh (fg 1.32 / zoom 1.12)
  if (hasFg) {
    c.save();
    applyCam(c, cam, 1.32, 1.12);
    layer.fg(bgCfg, t, tl, sh);
    c.restore();
  }

  // Lớp 4: PostFX khí quyển dịu (không biến dạng bởi máy quay)
  applyAtmospherePostFX({ t, ...(sh.atmo || {}), ...(sh.postfx || {}) });

  // Lớp 5: HUD & Overlay (O.*, không gian màn hình)
  renderOverlays(els, t, tl, sh);

  c.restore();
  c.filter = 'none';
  c.globalCompositeOperation = 'source-over';
}

function findShotIndex(t) {
  const shots = S.shots || [];
  if (!shots.length) return -1;
  for (let i = 0; i < shots.length; i++) {
    if (t >= shots[i].start && t < shots[i].end) return i;
  }
  if (t < shots[0].start) return 0;
  return shots.length - 1;
}

export function draw(t = 0) {
  const shots = S.shots || [];
  if (!shots.length) {
    setWorldTime(S.theme || 'night');
    drawFallbackBackdrop();
    applyAtmospherePostFX({ t });
    return;
  }

  const idx = findShotIndex(t);
  const sh = shots[idx];
  const prev = idx > 0 ? shots[idx - 1] : null;
  const next = idx < shots.length - 1 ? shots[idx + 1] : null;
  const localT = Math.max(0, t - sh.start);
  const trans = sh.trans || 'cut';

  if (prev && trans === 'fade') {
    const td = sh.transDur ?? 0.35;
    if (localT < td) {
      ensureBuffers();
      const keepKeys = [prev.id ?? (idx - 1), sh.id ?? idx];
      renderShot(prev, Math.min(prev.end - 1e-4, t), idx - 1, { keepKeys });
      bufCtx.clearRect(0, 0, W, H);
      bufCtx.drawImage(cv, 0, 0);
      renderShot(sh, t, idx, { keepKeys });
      c.save();
      c.globalAlpha = 1 - eo(localT / td);
      c.drawImage(bufCanvas, 0, 0);
      c.restore();
      return;
    }
  } else if (prev && trans === 'whip') {
    const td = sh.transDur ?? 0.28;
    if (localT < td) {
      ensureBuffers();
      const keepKeys = [prev.id ?? (idx - 1), sh.id ?? idx];
      const u = eio(localT / td);
      const dir = sh.whipDir || 'left';
      renderShot(prev, Math.min(prev.end - 1e-4, t), idx - 1, { keepKeys });
      bufCtx.clearRect(0, 0, W, H);
      bufCtx.drawImage(cv, 0, 0);
      renderShot(sh, t, idx, { keepKeys });
      curCtx.clearRect(0, 0, W, H);
      curCtx.drawImage(cv, 0, 0);

      c.save();
      c.clearRect(0, 0, W, H);
      if (dir === 'up' || dir === 'down') {
        const sgn = dir === 'up' ? -1 : 1;
        c.drawImage(bufCanvas, 0, sgn * u * H);
        c.drawImage(curCanvas, 0, sgn * (u - 1) * H);
      } else {
        const sgn = dir === 'right' ? 1 : -1;
        c.drawImage(bufCanvas, sgn * u * W, 0);
        c.drawImage(curCanvas, sgn * (u - 1) * W, 0);
      }
      // Vệt sáng chuyển động nhẹ khi quét máy
      const streak = Math.sin(u * Math.PI) * 0.22;
      c.fillStyle = rgba(T.rim || '#7DD3FC', streak);
      c.fillRect(0, 0, W, H);
      c.restore();
      return;
    }
  } else if (prev && trans === 'flash_light') {
    const td = sh.transDur ?? 0.32;
    if (localT < td) {
      const u = localT / td;
      const flashCol = sh.flashColor || '#FFF6D6';
      if (u < 0.5) {
        renderShot(prev, Math.min(prev.end - 1e-4, t), idx - 1);
        const a = eo(u * 2) * 0.92;
        c.save();
        c.fillStyle = rgba(flashCol, a);
        c.fillRect(0, 0, W, H);
        c.restore();
      } else {
        renderShot(sh, t, idx);
        const a = (1 - eo((u - 0.5) * 2)) * 0.92;
        c.save();
        c.fillStyle = rgba(flashCol, a);
        c.fillRect(0, 0, W, H);
        c.restore();
      }
      return;
    }
  }

  renderShot(sh, t, idx);

  // Chuyển cảnh dip-to-dark (nửa sau khi vào shot hiện tại, hoặc nửa đầu trước khi sang shot kế tiếp)
  let dipAlpha = 0;
  if (trans === 'dip') {
    const hd = (sh.dip ?? sh.transDur ?? 0.4) * 0.5;
    if (localT < hd) dipAlpha = Math.max(dipAlpha, 1 - eo(localT / hd));
  }
  if (next && next.trans === 'dip') {
    const hd = (next.dip ?? next.transDur ?? 0.4) * 0.5;
    const rem = sh.end - t;
    if (rem < hd) dipAlpha = Math.max(dipAlpha, eo(1 - rem / hd));
  }
  if (dipAlpha > 0.002) {
    c.save();
    c.fillStyle = rgba('#060C12', clamp(dipAlpha, 0, 1));
    c.fillRect(0, 0, W, H);
    c.restore();
  }

  // Tùy chọn fade-out cuối video nếu scene bật S.fadeOut === true
  const totalEnd = shots[shots.length - 1].end;
  if (S.fadeOut === true && t > totalEnd - 0.5) {
    const a = eo(seg(t, totalEnd - 0.5, totalEnd));
    c.save();
    c.fillStyle = rgba('#060C12', a);
    c.fillRect(0, 0, W, H);
    c.restore();
  }
}

// Overlay chữ tối giản phục vụ dựng nhanh, chẩn đoán và kiểm thử lõi
O.label = (e, _t, _tl) => {
  const text = String(e.text ?? '');
  if (!text) return;
  const x = (e.x ?? 0) * K;
  const y = (e.y ?? 0) * K;
  const size = e.size ?? 36;
  const weight = e.weight ?? 700;
  const align = e.align || 'left';
  const baseline = e.baseline || 'middle';

  c.save();
  c.font = e.font === 'display' ? F.display(size) : F.ui(size, weight);
  c.textAlign = align;
  c.textBaseline = baseline;

  if (e.bg) {
    const mt = c.measureText(text);
    const tw = mt.width;
    const th = size * K * 1.15;
    const px = (e.padX ?? 16) * K;
    const py = (e.padY ?? 10) * K;
    const bx = align === 'center' ? x - tw / 2 - px : align === 'right' ? x - tw - px : x - px;
    const by = baseline === 'top' ? y - py : baseline === 'bottom' ? y - th - py : y - th / 2 - py;
    rrect(bx, by, tw + px * 2, th + py * 2, (e.radius ?? 8) * K);
    c.fillStyle = e.bg;
    c.fill();
  }

  if (e.stroke) {
    c.strokeStyle = e.stroke;
    c.lineWidth = (e.strokeWidth ?? 4) * K;
    c.lineJoin = 'round';
    c.strokeText(text, x, y);
  }
  c.fillStyle = e.color || T.text || '#F8FAFC';
  c.fillText(text, x, y);
  c.restore();
};

window.render = draw;
