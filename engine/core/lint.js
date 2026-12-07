// Bộ tự kiểm định hình ảnh trong trình duyệt: tràn khung, tương phản < 2.0, chồng chữ và vùng an toàn Shorts 9:16
import { S, W, H, K, PORTRAIT, c, A } from './ctx.js';
import { draw } from './render.js';

const FONT_SAMPLE = 'Áo Vàng Sinh Tồn 0123456789';

let colorProbe = null;
function parseColorRGB(style) {
  if (typeof style !== 'string') return null;
  if (!colorProbe) {
    const cv = document.createElement('canvas');
    cv.width = 1;
    cv.height = 1;
    colorProbe = cv.getContext('2d', { willReadFrequently: true });
  }
  colorProbe.clearRect(0, 0, 1, 1);
  colorProbe.fillStyle = '#000000';
  colorProbe.fillStyle = style;
  colorProbe.fillRect(0, 0, 1, 1);
  const d = colorProbe.getImageData(0, 0, 1, 1).data;
  return [d[0], d[1], d[2], d[3] / 255];
}

function relLuminance(r, g, b) {
  const lin = v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(l1, l2) {
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

function sampleBgLuminance(x0, y0, x1, y1) {
  const sx = Math.max(0, Math.floor(x0));
  const sy = Math.max(0, Math.floor(y0));
  const ex = Math.min(W, Math.ceil(x1));
  const ey = Math.min(H, Math.ceil(y1));
  const sw = ex - sx;
  const sh = ey - sy;
  if (sw < 2 || sh < 2) return null;

  const data = c.getImageData(sx, sy, sw, sh).data;
  const stepX = Math.max(1, Math.floor(sw / 14));
  const stepY = Math.max(1, Math.floor(sh / 6));
  let sum = 0;
  let count = 0;
  for (let py = 0; py < sh; py += stepY) {
    for (let px = 0; px < sw; px += stepX) {
      const idx = (py * sw + px) * 4;
      sum += relLuminance(data[idx], data[idx + 1], data[idx + 2]);
      count++;
    }
  }
  return count ? sum / count : null;
}

function measureTransformedBox(text, x, y, maxWidth) {
  const mt = c.measureText(text);
  const w = maxWidth != null ? Math.min(mt.width, maxWidth) : mt.width;
  const sizeMatch = /(\d+(?:\.\d+)?)px/.exec(c.font || '');
  const fontSize = sizeMatch ? parseFloat(sizeMatch[1]) : 24;

  let lx0, lx1;
  if (mt.actualBoundingBoxLeft != null && mt.actualBoundingBoxRight != null && (mt.actualBoundingBoxLeft + mt.actualBoundingBoxRight) > 0) {
    const scaleX = mt.width > 0 ? w / mt.width : 1;
    lx0 = x - mt.actualBoundingBoxLeft * scaleX;
    lx1 = x + mt.actualBoundingBoxRight * scaleX;
  } else {
    const align = c.textAlign || 'left';
    if (align === 'center') { lx0 = x - w / 2; lx1 = x + w / 2; }
    else if (align === 'right' || align === 'end') { lx0 = x - w; lx1 = x; }
    else { lx0 = x; lx1 = x + w; }
  }

  let ly0, ly1;
  if (mt.actualBoundingBoxAscent != null && mt.actualBoundingBoxDescent != null && (mt.actualBoundingBoxAscent + mt.actualBoundingBoxDescent) > 0) {
    ly0 = y - mt.actualBoundingBoxAscent;
    ly1 = y + mt.actualBoundingBoxDescent;
  } else {
    const bl = c.textBaseline || 'alphabetic';
    if (bl === 'top' || bl === 'hanging') { ly0 = y; ly1 = y + fontSize; }
    else if (bl === 'middle') { ly0 = y - fontSize * 0.5; ly1 = y + fontSize * 0.5; }
    else if (bl === 'bottom') { ly0 = y - fontSize; ly1 = y; }
    else { ly0 = y - fontSize * 0.8; ly1 = y + fontSize * 0.2; }
  }

  const m = c.getTransform();
  const corners = [
    [lx0, ly0], [lx1, ly0], [lx1, ly1], [lx0, ly1],
  ].map(([px, py]) => [m.a * px + m.c * py + m.e, m.b * px + m.d * py + m.f]);

  const xs = corners.map(p => p[0]);
  const ys = corners.map(p => p[1]);
  return {
    x0: Math.min(...xs),
    y0: Math.min(...ys),
    x1: Math.max(...xs),
    y1: Math.max(...ys),
    fontSize,
  };
}

export async function lint(t = 0) {
  const boxes = [];
  const stroked = [];
  const origFillText = c.fillText.bind(c);
  const origStrokeText = c.strokeText.bind(c);

  c.strokeText = function patchedStrokeText(text, x, y, maxWidth) {
    const str = String(text ?? '').trim();
    if (str && c.globalAlpha >= 0.15) {
      const box = measureTransformedBox(str, x, y, maxWidth);
      const rgb = parseColorRGB(c.strokeStyle);
      stroked.push({ text: str, ...box, rgb, lineWidth: c.lineWidth });
    }
    return origStrokeText(text, x, y, maxWidth);
  };

  c.fillText = function patchedFillText(text, x, y, maxWidth) {
    const str = String(text ?? '').trim();
    if (str && c.globalAlpha >= 0.15) {
      const box = measureTransformedBox(str, x, y, maxWidth);
      const fgRgb = parseColorRGB(c.fillStyle);
      const bgLum = sampleBgLuminance(box.x0, box.y0, box.x1, box.y1);
      // Kiểm tra xem chữ này có viền strokeText vừa vẽ trước đó không
      const matchStroke = stroked.find(
        s => s.text === str && Math.abs(s.x0 - box.x0) < 6 && Math.abs(s.y0 - box.y0) < 6 && s.lineWidth >= Math.max(1, 2 * K)
      );
      boxes.push({
        text: str,
        ...box,
        fgRgb,
        bgLum,
        strokeRgb: matchStroke ? matchStroke.rgb : null,
      });
    }
    return origFillText(text, x, y, maxWidth);
  };

  try {
    await draw(t);
  } finally {
    c.fillText = origFillText;
    c.strokeText = origStrokeText;
  }

  const findings = [];
  const seen = new Set();
  const push = item => {
    const k = `${item.kind}|${item.text}|${item.zone || ''}|${item.other || ''}`;
    if (!seen.has(k)) {
      seen.add(k);
      findings.push(item);
    }
  };

  for (const b of boxes) {
    // 1. Tràn khung hình (overflow)
    if (b.x0 < -2 || b.y0 < -2 || b.x1 > W + 2 || b.y1 > H + 2) {
      push({ kind: 'overflow', text: b.text });
    }

    // 2. Độ tương phản thấp (< 2.0)
    if (b.fgRgb && b.fgRgb[3] >= 0.35 && b.bgLum != null && (b.y1 - b.y0) >= 8) {
      const fgLum = relLuminance(b.fgRgb[0], b.fgRgb[1], b.fgRgb[2]);
      let ratio = contrastRatio(fgLum, b.bgLum);
      if (b.strokeRgb && b.strokeRgb[3] >= 0.5) {
        const strokeLum = relLuminance(b.strokeRgb[0], b.strokeRgb[1], b.strokeRgb[2]);
        ratio = Math.max(ratio, contrastRatio(fgLum, strokeLum));
      }
      if (ratio < 2.0) {
        push({ kind: 'contrast', text: b.text, ratio: Number(ratio.toFixed(1)) });
      }
    }

    // 3. Vùng an toàn YouTube Shorts 9:16 (PORTRAIT: H > W)
    if (PORTRAIT) {
      if (b.y0 < H * 0.095) {
        push({ kind: 'safezone', text: b.text, zone: 'trên' });
      }
      if (b.y1 > H * 0.815) {
        push({ kind: 'safezone', text: b.text, zone: 'dưới' });
      }
      if (b.x1 > W * 0.86 && b.y1 > H * 0.45) {
        push({ kind: 'safezone', text: b.text, zone: 'phải' });
      }
    }
  }

  // 4. Chữ đè chữ (overlap)
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i];
    const areaA = Math.max(1, (a.x1 - a.x0) * (a.y1 - a.y0));
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j];
      // Bỏ qua nếu cùng chuỗi vẽ chồng (hiệu ứng đổ bóng/nhấn nét)
      if (a.text === b.text && Math.abs(a.x0 - b.x0) < 8 && Math.abs(a.y0 - b.y0) < 8) continue;
      const ix = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
      const iy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      if (ix > 4 && iy > 4) {
        const areaB = Math.max(1, (b.x1 - b.x0) * (b.y1 - b.y0));
        const ratio = (ix * iy) / Math.min(areaA, areaB);
        if (ratio > 0.15) {
          push({ kind: 'overlap', text: a.text, other: b.text });
        }
      }
    }
  }

  return findings;
}

let _preloadPromise = null;
function preloadFontsAndMedia() {
  if (_preloadPromise) return _preloadPromise;
  _preloadPromise = (async () => {
    const fontTasks = [
      '500 32px InterVN',
      '700 32px InterVN',
      '800 32px InterVN',
      '900 32px InterVN',
      '400 32px AntonVN',
    ].map(spec => document.fonts.load(spec, FONT_SAMPLE).catch(() => null));

    const mediaTasks = [];
    for (const sh of S.shots || []) {
      for (const e of sh.els || []) {
        if (!e.src) continue;
        if (e.type === 'clip' || /\.(webm|mp4|mov)$/i.test(e.src)) {
          mediaTasks.push(A.loadVideo(e.src).catch(() => null));
        } else {
          mediaTasks.push(A.loadImage(e.src).catch(() => null));
        }
      }
    }

    await Promise.all([...fontTasks, ...mediaTasks]);
    await document.fonts.ready;
    return true;
  })();
  return _preloadPromise;
}

export function initReady(extraTask = Promise.resolve()) {
  const readyPromise = Promise.all([preloadFontsAndMedia(), Promise.resolve(extraTask)]).then(() => true);
  window.READY = readyPromise;
  return readyPromise;
}

window.lint = lint;
// Khởi tạo sẵn window.READY (main.js sẽ gọi initReady(propsTask) nếu cần chờ S.props)
window.READY = preloadFontsAndMedia();
