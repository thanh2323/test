// Thư viện kết cấu PBR tất định (FBM & Canvas2D) có bộ nhớ đệm dùng chung cho Engine 3D
import * as THREE from 'three';
import { hash, rng, clamp, lerp } from '../core/ctx.js';

const PBR_CACHE = new Map();

function markShared(val) {
  if (!val) return val;
  if (val.isTexture) {
    val.userData = { ...(val.userData || {}), shared: true };
    return val;
  }
  if (typeof val === 'object') {
    for (const k of Object.keys(val)) {
      if (val[k]?.isTexture) {
        val[k].userData = { ...(val[k].userData || {}), shared: true };
      }
    }
  }
  return val;
}

function cached(key, builder) {
  if (PBR_CACHE.has(key)) return PBR_CACHE.get(key);
  const res = markShared(builder());
  PBR_CACHE.set(key, res);
  return res;
}

export function clearPbrCache() {
  for (const val of PBR_CACHE.values()) {
    if (!val) continue;
    if (val.isTexture) {
      val.dispose();
    } else if (typeof val === 'object') {
      for (const k of Object.keys(val)) {
        if (val[k]?.isTexture) val[k].dispose();
      }
    }
  }
  PBR_CACHE.clear();
}

function makeTileableNoiseGrid(gridN, seed) {
  const rand = rng(hash(`pbr_grid:${gridN}:${seed}`));
  const g = new Float32Array(gridN * gridN);
  for (let i = 0; i < g.length; i++) g[i] = rand();
  return (u, v) => {
    const x = (((u % 1) + 1) % 1) * gridN;
    const y = (((v % 1) + 1) % 1) * gridN;
    const x0 = Math.floor(x) % gridN;
    const y0 = Math.floor(y) % gridN;
    const x1 = (x0 + 1) % gridN;
    const y1 = (y0 + 1) % gridN;
    const sx = x - Math.floor(x);
    const sy = y - Math.floor(y);
    const fx = sx * sx * (3 - 2 * sx);
    const fy = sy * sy * (3 - 2 * sy);
    const n00 = g[y0 * gridN + x0];
    const n10 = g[y0 * gridN + x1];
    const n01 = g[y1 * gridN + x0];
    const n11 = g[y1 * gridN + x1];
    return lerp(lerp(n00, n10, fx), lerp(n01, n11, fx), fy);
  };
}

function fbm2D(u, v, octaves) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < octaves.length; i++) {
    sum += octaves[i](u, v) * amp;
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}

function makeCanvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return { cv, ctx: cv.getContext('2d') };
}

function toTex(cv, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.userData = { ...(tex.userData || {}), shared: true };
  return tex;
}

function hexToRgb(hex) {
  let h = String(hex || '#2c3b47').replace('#', '').trim();
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  return [
    parseInt(h.slice(0, 2), 16) || 0,
    parseInt(h.slice(2, 4), 16) || 0,
    parseInt(h.slice(4, 6), 16) || 0,
  ];
}

// 1. Bê tông phong hóa FBM mượt (tường hành lang, sân thượng, hầm B2)
export function createConcreteMaps(baseHex = '#2c3b47', repeatX = 2, repeatY = 1, seed = 101) {
  return cached(`concrete:${baseHex}:${repeatX}:${repeatY}:${seed}`, () => {
    const S = 512;
    const [br, bg, bb] = hexToRgb(baseHex);
    const octs = [4, 8, 16, 32, 64].map((g, i) => makeTileableNoiseGrid(g, hash(`conc:${seed}:${i}`)));
    const streakOcts = [12, 24].map((g, i) => makeTileableNoiseGrid(g, hash(`conc_streak:${seed}:${i}`)));

    const { cv: cAlb, ctx: a } = makeCanvas(S, S);
    const { cv: cBmp, ctx: b } = makeCanvas(S, S);
    const { cv: cRgh, ctx: r } = makeCanvas(S, S);
    const imgA = a.createImageData(S, S);
    const imgB = b.createImageData(S, S);
    const imgR = r.createImageData(S, S);

    for (let y = 0; y < S; y++) {
      const v = y / S;
      for (let x = 0; x < S; x++) {
        const u = x / S;
        const n = fbm2D(u, v, octs);
        const streak = fbm2D(u * 2.5, v * 0.35, streakOcts);
        const damp = Math.max(0, (streak - 0.56) * 2.2) * (1 - v * 0.55);

        const shade = 0.80 + n * 0.38 - damp * 0.24;
        const idx = (y * S + x) * 4;
        imgA.data[idx] = clamp(Math.round(br * shade), 0, 255);
        imgA.data[idx + 1] = clamp(Math.round(bg * shade), 0, 255);
        imgA.data[idx + 2] = clamp(Math.round(bb * shade), 0, 255);
        imgA.data[idx + 3] = 255;

        const bv = clamp(Math.round(110 + n * 55 - damp * 15), 0, 255);
        imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = bv;
        imgB.data[idx + 3] = 255;

        const rv = clamp(Math.round(225 - n * 30 - damp * 95), 70, 245);
        imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rv;
        imgR.data[idx + 3] = 255;
      }
    }
    a.putImageData(imgA, 0, 0);
    b.putImageData(imgB, 0, 0);
    r.putImageData(imgR, 0, 0);

    a.strokeStyle = 'rgba(5,9,14,0.18)';
    a.lineWidth = 2;
    b.strokeStyle = 'rgba(35,35,35,0.45)';
    b.lineWidth = 2;
    for (const sy of [170, 340]) {
      a.beginPath(); a.moveTo(0, sy); a.lineTo(S, sy); a.stroke();
      b.beginPath(); b.moveTo(0, sy); b.lineTo(S, sy); b.stroke();
    }

    return {
      map: toTex(cAlb, repeatX, repeatY, true),
      bumpMap: toTex(cBmp, repeatX, repeatY, false),
      roughnessMap: toTex(cRgh, repeatX, repeatY, false),
    };
  });
}

// 2. Gạch lát đá tối có vũng nước FBM hữu cơ phản chiếu
export function createWetTileMaps(repeatX = 3, repeatY = 9, seed = 202) {
  return cached(`wetTile:${repeatX}:${repeatY}:${seed}`, () => {
    const S = 512;
    const grid = 4;
    const step = S / grid;
    const rand = rng(hash(`wet_tile:${seed}`));
    const tileNoise = [8, 16, 32].map((g, i) => makeTileableNoiseGrid(g, hash(`wt_t:${seed}:${i}`)));
    const puddleNoise = [3, 6, 12].map((g, i) => makeTileableNoiseGrid(g, hash(`wt_p:${seed}:${i}`)));

    const tileShades = [];
    for (let i = 0; i < grid * grid; i++) tileShades.push(0.88 + rand() * 0.24);

    const { cv: cAlb, ctx: a } = makeCanvas(S, S);
    const { cv: cBmp, ctx: b } = makeCanvas(S, S);
    const { cv: cRgh, ctx: r } = makeCanvas(S, S);
    const imgA = a.createImageData(S, S);
    const imgB = b.createImageData(S, S);
    const imgR = r.createImageData(S, S);

    for (let y = 0; y < S; y++) {
      const v = y / S;
      const gy = Math.floor(y / step);
      const ly = y % step;
      for (let x = 0; x < S; x++) {
        const u = x / S;
        const gx = Math.floor(x / step);
        const lx = x % step;
        const isGrout = lx < 3 || ly < 3;
        const tn = fbm2D(u, v, tileNoise);
        const pn = fbm2D(u, v, puddleNoise);
        const wet = clamp((pn - 0.50) * 5.2, 0, 1);
        const tShade = tileShades[gy * grid + gx];

        const idx = (y * S + x) * 4;
        if (isGrout) {
          imgA.data[idx] = 8; imgA.data[idx + 1] = 12; imgA.data[idx + 2] = 16; imgA.data[idx + 3] = 255;
          imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = 35; imgB.data[idx + 3] = 255;
          const grv = Math.round(230 - wet * 165);
          imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = grv; imgR.data[idx + 3] = 255;
        } else {
          const darkMul = (0.78 + tn * 0.34) * tShade * (1 - wet * 0.34);
          imgA.data[idx] = clamp(Math.round(24 * darkMul), 0, 255);
          imgA.data[idx + 1] = clamp(Math.round(33 * darkMul), 0, 255);
          imgA.data[idx + 2] = clamp(Math.round(42 * darkMul), 0, 255);
          imgA.data[idx + 3] = 255;

          const bv = clamp(Math.round(125 + tn * 28 * (1 - wet * 0.85)), 0, 255);
          imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = bv;
          imgB.data[idx + 3] = 255;

          const rv = clamp(Math.round((150 + tn * 40) * (1 - wet) + 20 * wet), 16, 240);
          imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rv;
          imgR.data[idx + 3] = 255;
        }
      }
    }
    a.putImageData(imgA, 0, 0);
    b.putImageData(imgB, 0, 0);
    r.putImageData(imgR, 0, 0);

    return {
      map: toTex(cAlb, repeatX, repeatY, true),
      bumpMap: toTex(cBmp, repeatX, repeatY, false),
      roughnessMap: toTex(cRgh, repeatX, repeatY, false),
    };
  });
}

// 3. Kim loại inox / thép xước ngang (bồn nước, cửa thang máy, tay nắm)
export function createBrushedMetalMaps(baseHex = '#9eb0be', repeatX = 2, repeatY = 1, seed = 303) {
  return cached(`brushed:${baseHex}:${repeatX}:${repeatY}:${seed}`, () => {
    const S = 512;
    const rand = rng(hash(`brushed:${seed}`));
    const { cv: cAlb, ctx: a } = makeCanvas(S, S);
    const { cv: cRgh, ctx: r } = makeCanvas(S, S);

    a.fillStyle = baseHex;
    a.fillRect(0, 0, S, S);
    r.fillStyle = '#707070';
    r.fillRect(0, 0, S, S);

    for (let y = 0; y < S; y += 2) {
      const v = rand() > 0.5 ? 245 : 20;
      a.fillStyle = `rgba(${v},${v},${v},${0.025 + rand() * 0.045})`;
      a.fillRect(0, y, S, 1.5);
      const rv = 72 + Math.floor(rand() * 58);
      r.fillStyle = `rgb(${rv},${rv},${rv})`;
      r.fillRect(0, y, S, 2);
    }
    a.strokeStyle = 'rgba(15,24,34,0.28)';
    a.lineWidth = 3;
    for (const sx of [128, 256, 384]) {
      a.beginPath(); a.moveTo(sx, 0); a.lineTo(sx, S); a.stroke();
    }
    return {
      map: toTex(cAlb, repeatX, repeatY, true),
      roughnessMap: toTex(cRgh, repeatX, repeatY, false),
    };
  });
}

// 4. Vải dù / ripstop cho áo khoác & ba lô Anh Áo Vàng
export function createFabricBumpMap(repeatX = 6, repeatY = 6) {
  return cached(`fabric:${repeatX}:${repeatY}`, () => {
    const S = 128;
    const { cv, ctx } = makeCanvas(S, S);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 4) {
      for (let x = 0; x < S; x += 4) {
        ctx.fillStyle = ((x + y) / 4) % 2 === 0 ? '#969696' : '#6c6c6c';
        ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.strokeStyle = 'rgba(205,205,205,0.25)';
    ctx.lineWidth = 1;
    for (let k = 0; k < S; k += 16) {
      ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(S, k); ctx.stroke();
    }
    return toTex(cv, repeatX, repeatY, false);
  });
}

// 5. Tôn lợp sóng kẽm / cửa cuốn Việt Nam (có vết gỉ nhẹ ở khe sóng)
export function createCorrugatedMetalMaps(baseHex = '#4c5c6b', repeatX = 2, repeatY = 1, seed = 404) {
  return cached(`corrugated:${baseHex}:${repeatX}:${repeatY}:${seed}`, () => {
    const S = 512;
    const [br, bg, bb] = hexToRgb(baseHex);
    const rustOcts = [6, 12, 24].map((g, i) => makeTileableNoiseGrid(g, hash(`corr_rust:${seed}:${i}`)));
    const { cv: cAlb, ctx: a } = makeCanvas(S, S);
    const { cv: cBmp, ctx: b } = makeCanvas(S, S);
    const { cv: cRgh, ctx: r } = makeCanvas(S, S);
    const imgA = a.createImageData(S, S);
    const imgB = b.createImageData(S, S);
    const imgR = r.createImageData(S, S);

    const waves = 10;
    for (let y = 0; y < S; y++) {
      const v = y / S;
      for (let x = 0; x < S; x++) {
        const u = x / S;
        const s = Math.sin(u * Math.PI * 2 * waves);
        const ridge = s * 0.5 + 0.5;
        const valley = 1 - ridge;
        const n = fbm2D(u * 1.4, v * 0.6, rustOcts);
        const rust = clamp((n - 0.57) * 3.0 * (0.45 + 0.55 * valley), 0, 1);

        const shade = 0.72 + ridge * 0.42;
        const cr = lerp(br * shade, 118, rust);
        const cg = lerp(bg * shade, 58, rust);
        const cb = lerp(bb * shade, 36, rust);

        const idx = (y * S + x) * 4;
        imgA.data[idx] = clamp(Math.round(cr), 0, 255);
        imgA.data[idx + 1] = clamp(Math.round(cg), 0, 255);
        imgA.data[idx + 2] = clamp(Math.round(cb), 0, 255);
        imgA.data[idx + 3] = 255;

        const bv = clamp(Math.round(60 + ridge * 160 - rust * 18), 0, 255);
        imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = bv;
        imgB.data[idx + 3] = 255;

        const rv = clamp(Math.round(92 + valley * 52 + rust * 95), 40, 245);
        imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rv;
        imgR.data[idx + 3] = 255;
      }
    }
    a.putImageData(imgA, 0, 0);
    b.putImageData(imgB, 0, 0);
    r.putImageData(imgR, 0, 0);

    return {
      map: toTex(cAlb, repeatX, repeatY, true),
      bumpMap: toTex(cBmp, repeatX, repeatY, false),
      roughnessMap: toTex(cRgh, repeatX, repeatY, false),
    };
  });
}

// 6. Vạch sọc cảnh báo vàng/đen cho cột hầm B2 và rào chắn
export function createHazardStripeMap(repeatX = 4, repeatY = 1) {
  return cached(`hazard:${repeatX}:${repeatY}`, () => {
    const S = 256;
    const { cv, ctx } = makeCanvas(S, S);
    ctx.fillStyle = '#091017';
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = '#E5A319';
    const stripeW = 44;
    for (let x = -S; x < S * 2; x += stripeW * 2) {
      ctx.beginPath();
      ctx.moveTo(x, S);
      ctx.lineTo(x + stripeW, S);
      ctx.lineTo(x + stripeW + S, 0);
      ctx.lineTo(x + S, 0);
      ctx.closePath();
      ctx.fill();
    }
    const rand = rng(hash('hazard_scuff:1'));
    ctx.fillStyle = 'rgba(9,16,23,0.22)';
    for (let i = 0; i < 90; i++) {
      ctx.fillRect(rand() * S, rand() * S, 4 + rand() * 18, 1 + rand() * 3);
    }
    return toTex(cv, repeatX, repeatY, true);
  });
}

// 7. Mặt tiền chung cư đô thị xa (albedo + ô cửa sổ sáng ấm/lạnh)
export function createCityFacadeMaps(seed = 505, litChance = 0.22, repeatX = 1, repeatY = 1) {
  return cached(`facade:${seed}:${litChance}:${repeatX}:${repeatY}`, () => {
    const S = 512;
    const rand = rng(hash(`city_facade:${seed}`));
    const { cv: cAlb, ctx: a } = makeCanvas(S, S);
    const { cv: cEm, ctx: e } = makeCanvas(S, S);

    a.fillStyle = '#1f2e3b';
    a.fillRect(0, 0, S, S);
    e.fillStyle = '#000000';
    e.fillRect(0, 0, S, S);

    const cols = 10;
    const rows = 20;
    const cw = S / cols;
    const ch = S / rows;

    for (let r = 0; r < rows; r++) {
      a.fillStyle = '#16222c';
      a.fillRect(0, r * ch, S, 3);
      for (let col = 0; col < cols; col++) {
        const wx = col * cw + 6;
        const wy = r * ch + 5;
        const ww = cw - 12;
        const wh = ch - 9;
        a.fillStyle = '#0b141c';
        a.fillRect(wx, wy, ww, wh);
        if (rand() < litChance) {
          const warm = rand() > 0.22;
          const colStr = warm
            ? `rgba(255, ${185 + Math.floor(rand() * 45)}, ${95 + Math.floor(rand() * 55)}, ${0.42 + rand() * 0.45})`
            : `rgba(135, 205, 245, ${0.35 + rand() * 0.35})`;
          e.fillStyle = colStr;
          e.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        }
      }
    }
    return {
      map: toTex(cAlb, repeatX, repeatY, true),
      emissiveMap: toTex(cEm, repeatX, repeatY, true),
    };
  });
}

// 8. Kính cửa sổ loang vệt mưa (bump map)
export function createRainGlassMaps(seed = 606) {
  return cached(`rainGlass:${seed}`, () => {
    const S = 512;
    const rand = rng(hash(`rain_glass:${seed}`));
    const { cv, ctx } = makeCanvas(S, S);
    ctx.fillStyle = '#404040';
    ctx.fillRect(0, 0, S, S);

    for (let i = 0; i < 110; i++) {
      const x = rand() * S;
      const y = rand() * S;
      const len = 35 + rand() * 140;
      const g = ctx.createLinearGradient(0, y, 0, y + len);
      g.addColorStop(0, 'rgba(200,200,200,0)');
      g.addColorStop(0.85, 'rgba(220,220,220,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0.9)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.5 + rand() * 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 6, y + len);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y + len, 2 + rand() * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTex(cv, 1, 1, false);
  });
}

// 9. Biển EXIT phát sáng xanh ngọc cân bằng (không cháy trắng)
export function createExitSignTexture() {
  return cached('exitSign', () => {
    const { cv, ctx } = makeCanvas(512, 192);
    const g = ctx.createLinearGradient(0, 0, 0, 192);
    g.addColorStop(0, '#072e29');
    g.addColorStop(0.5, '#0c4740');
    g.addColorStop(1, '#062622');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 192);

    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, 488, 168);

    ctx.fillStyle = '#b9fff4';
    ctx.font = '900 108px InterVN, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#14b8a6';
    ctx.shadowBlur = 14;
    ctx.fillText('EXIT', 256, 102);

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData = { ...(tex.userData || {}), shared: true };
    return tex;
  });
}

// 10. Sơn stencil số tầng / chỉ dẫn khu vực bong tróc tất định
export function createStencilTexture(mainText = '14', subText = 'KHU B · THOÁT HIỂM', seed = 707) {
  return cached(`stencil:${mainText}:${subText}:${seed}`, () => {
    const { cv, ctx } = makeCanvas(512, 512);
    ctx.clearRect(0, 0, 512, 512);

    ctx.fillStyle = 'rgba(182, 208, 228, 0.42)';
    ctx.font = '900 210px InterVN, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(String(mainText), 28, 40);

    if (subText) {
      ctx.fillStyle = 'rgba(182, 208, 228, 0.34)';
      ctx.font = '700 32px InterVN, Arial, sans-serif';
      ctx.fillText(String(subText), 34, 272);
    }

    const rand = rng(hash(`stencil_wear:${seed}`));
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 85; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.18 + rand() * 0.40})`;
      ctx.fillRect(rand() * 512, rand() * 340, 2 + rand() * 14, 1 + rand() * 4);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData = { ...(tex.userData || {}), shared: true };
    return tex;
  });
}

// 11. Bảng thông báo chung cư Việt Nam (tờ rơi, sơ đồ thoát hiểm, ghim bấm)
export function createBulletinBoardTexture(seed = 808) {
  return cached(`bulletin:${seed}`, () => {
    const W = 512;
    const H = 384;
    const rand = rng(hash(`bulletin:${seed}`));
    const { cv, ctx } = makeCanvas(W, H);

    // Khung nhôm & nền nỉ xám xanh
    ctx.fillStyle = '#25323e';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#18242e';
    ctx.fillRect(14, 14, W - 28, H - 28);
    ctx.strokeStyle = '#6c8092';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    // Tiêu đề bảng
    ctx.fillStyle = '#E5A319';
    ctx.fillRect(28, 24, W - 56, 30);
    ctx.fillStyle = '#091017';
    ctx.font = '800 18px InterVN, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BẢNG THÔNG BÁO · BAN QUẢN LÝ', W / 2, 39);

    const notes = [
      { x: 36, y: 72, w: 145, h: 185, bg: '#e8e2d0', head: '#b91c1c', title: 'KHẨN CẤP', lines: 6 },
      { x: 196, y: 80, w: 132, h: 150, bg: '#dbe7ef', head: '#0369a1', title: 'LỊCH CẮT ĐIỆN', lines: 5 },
      { x: 344, y: 70, w: 134, h: 168, bg: '#fef3c7', head: '#d97706', title: 'THOÁT HIỂM', lines: 5 },
      { x: 46, y: 274, w: 180, h: 74, bg: '#e2e8f0', head: '#334155', title: 'SĐT BẢO VỆ', lines: 2 },
      { x: 248, y: 252, w: 222, h: 96, bg: '#f1f5f9', head: '#0f766e', title: 'SƠ ĐỒ TẦNG', lines: 3 },
    ];

    for (const n of notes) {
      ctx.save();
      ctx.translate(n.x + n.w / 2, n.y + n.h / 2);
      ctx.rotate((rand() - 0.5) * 0.09);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-n.w / 2 + 4, -n.h / 2 + 4, n.w, n.h);
      ctx.fillStyle = n.bg;
      ctx.fillRect(-n.w / 2, -n.h / 2, n.w, n.h);
      ctx.fillStyle = n.head;
      ctx.fillRect(-n.w / 2, -n.h / 2, n.w, 22);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 11px InterVN, Arial, sans-serif';
      ctx.fillText(n.title, 0, -n.h / 2 + 11);

      ctx.fillStyle = '#475569';
      for (let li = 0; li < n.lines; li++) {
        const lw = n.w * (0.62 + rand() * 0.24);
        ctx.fillRect(-n.w / 2 + 10, -n.h / 2 + 34 + li * 18, lw, 5);
      }
      // Ghim đỏ/vàng
      ctx.fillStyle = rand() > 0.5 ? '#ef4444' : '#f4b41a';
      ctx.beginPath();
      ctx.arc(0, -n.h / 2 + 5, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData = { ...(tex.userData || {}), shared: true };
    return tex;
  });
}

// 12. Vỏ cây rừng có rãnh dọc FBM (cảnh cắm trại trong rừng)
export function createWoodBarkMaps(seed = 909) {
  return cached(`bark:${seed}`, () => {
    const S = 512;
    const ridgeOcts = [6, 12, 24, 48].map((g, i) => makeTileableNoiseGrid(g, hash(`bark_r:${seed}:${i}`)));
    const mossOcts = [4, 8].map((g, i) => makeTileableNoiseGrid(g, hash(`bark_m:${seed}:${i}`)));

    const { cv: cAlb, ctx: a } = makeCanvas(S, S);
    const { cv: cBmp, ctx: b } = makeCanvas(S, S);
    const imgA = a.createImageData(S, S);
    const imgB = b.createImageData(S, S);

    for (let y = 0; y < S; y++) {
      const v = y / S;
      for (let x = 0; x < S; x++) {
        const u = x / S;
        // Kéo dãn theo trục dọc để tạo sớ vỏ cây
        const furrow = fbm2D(u * 2.2, v * 0.28, ridgeOcts);
        const fine = fbm2D(u * 4.0, v * 1.1, ridgeOcts);
        const moss = clamp((fbm2D(u, v, mossOcts) - 0.62) * 3.0, 0, 1);

        const val = clamp(furrow * 0.72 + fine * 0.28, 0, 1);
        const rCol = lerp(38 + val * 46, 46, moss * 0.65);
        const gCol = lerp(28 + val * 34, 68, moss * 0.65);
        const bCol = lerp(22 + val * 24, 38, moss * 0.65);

        const idx = (y * S + x) * 4;
        imgA.data[idx] = clamp(Math.round(rCol), 0, 255);
        imgA.data[idx + 1] = clamp(Math.round(gCol), 0, 255);
        imgA.data[idx + 2] = clamp(Math.round(bCol), 0, 255);
        imgA.data[idx + 3] = 255;

        const bv = clamp(Math.round(45 + val * 185), 0, 255);
        imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = bv;
        imgB.data[idx + 3] = 255;
      }
    }
    a.putImageData(imgA, 0, 0);
    b.putImageData(imgB, 0, 0);

    return {
      map: toTex(cAlb, 1, 2, true),
      bumpMap: toTex(cBmp, 1, 2, false),
    };
  });
}
