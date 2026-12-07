// Lớp chữ, chú thích kỹ thuật, chữ SFX comic, thanh điện ảnh, phụ đề Shorts 9:16 & thẻ chuyển ngày
import {
  S, W, H, K, PORTRAIT, c, T, O, F, rrect, rgba, clamp, lerp, seg,
} from '../core/ctx.js';
import { EASE } from '../core/anim.js';

function resolveTone(tone, fallback = '#F4B41A') {
  if (!tone) return fallback;
  if (T.tones && T.tones[tone]) return T.tones[tone];
  return String(tone);
}

function readableToneOnGlass(tone, fallback = '#F4B41A') {
  const col = resolveTone(tone, fallback);
  const low = col.toLowerCase();
  if (low === '#ef4444' || low === '#dc2626' || low === 'red') return '#FCA5A5';
  if (low === '#22c55e' || low === '#16a34a' || low === 'green') return '#4ADE80';
  if (low === '#2dd4bf' || low === '#14b8a6') return '#5EEAD4';
  if (low === '#38bdf8' || low === 'cyan') return '#7DD3FC';
  if (low === '#64748b' || low === 'slate') return '#CBD5E1';
  if (low === '#091017' || low === 'dark') return '#F8FAFC';
  return col;
}

function wrapLines(text, maxW, maxLines = 3) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let cur = words[0];
  for (let i = 1; i < words.length; i++) {
    const next = cur + ' ' + words[i];
    if (c.measureText(next).width <= maxW) {
      cur = next;
    } else {
      lines.push(cur);
      cur = words[i];
      if (lines.length >= maxLines - 1) {
        // Gộp phần còn lại vào dòng cuối và cắt gọn nếu vượt maxW
        const rest = [cur, ...words.slice(i + 1)].join(' ');
        cur = fitLine(rest, maxW);
        break;
      }
    }
  }
  lines.push(fitLine(cur, maxW));
  return lines;
}

function fitLine(str, maxW) {
  const s = String(str ?? '').trim();
  if (!s || maxW <= 0) return '';
  if (c.measureText(s).width <= maxW) return s;
  const ell = '…';
  let lo = 0;
  let hi = s.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (c.measureText(s.slice(0, mid) + ell).width <= maxW) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? s.slice(0, lo).trimEnd() + ell : ell;
}

function isElementActiveAt(el, t, sh) {
  if (!el) return false;
  const shStart = sh && typeof sh.start === 'number' ? sh.start : 0;
  const shBase = sh && typeof sh.base === 'number' ? sh.base : shStart;
  const shotTl = t - shBase;

  if (typeof el.start === 'number' || typeof el.end === 'number') {
    const absStart = typeof el.start === 'number' ? el.start : shStart;
    const absEnd = typeof el.end === 'number' ? el.end : (sh && typeof sh.end === 'number' ? sh.end : Infinity);
    if (t < absStart || t > absEnd) return false;
  }

  const t0 = typeof el.t0 === 'number' ? el.t0 : 0;
  const t1 = typeof el.t1 === 'number'
    ? el.t1
    : (typeof el.dur === 'number' ? t0 + el.dur : Infinity);
  if (shotTl < t0 || shotTl > t1) return false;

  return true;
}

function hasActiveChoiceAB(sh, t) {
  if (!sh || !Array.isArray(sh.els)) return false;
  return sh.els.some(el => el && el.type === 'choice_ab' && isElementActiveAt(el, t, sh));
}

function groupWordsIntoPhrases(rawWords, maxWords = 5) {
  const limit = clamp(Math.round(maxWords || 5), 2, 6);
  const words = [];
  for (const item of rawWords || []) {
    if (!Array.isArray(item) || item.length < 3) continue;
    const s = Number(item[0]);
    const en = Number(item[1]);
    const w = String(item[2] ?? '').trim();
    if (!Number.isFinite(s) || !Number.isFinite(en) || !w) continue;
    words.push([s, Math.max(s, en), w]);
  }
  if (!words.length) return [];

  // Chia đoạn tự nhiên theo dấu câu hoặc khoảng ngắt hơi > 0.42s
  const sentences = [];
  let segWords = [];
  for (let i = 0; i < words.length; i++) {
    const cur = words[i];
    if (segWords.length) {
      const prev = segWords[segWords.length - 1];
      if (cur[0] - prev[1] > 0.42) {
        sentences.push(segWords);
        segWords = [];
      }
    }
    segWords.push(cur);
    if (/[.?!;:…]$/.test(cur[2])) {
      sentences.push(segWords);
      segWords = [];
    }
  }
  if (segWords.length) sentences.push(segWords);

  // Chia mỗi đoạn thành cụm 3..limit từ cân đối (tránh rơi rớt 1 từ lẻ cuối cụm)
  const phrases = [];
  for (const sent of sentences) {
    let idx = 0;
    while (idx < sent.length) {
      const rem = sent.length - idx;
      let take = Math.min(limit, rem);
      if (rem > limit && rem - limit === 1 && limit >= 4) {
        // Ví dụ còn 6 từ với limit 5 -> tách 3 + 3 thay vì 5 + 1
        take = Math.ceil(rem / 2);
      } else if (rem > limit && rem - limit === 2 && limit >= 5) {
        // Ví dụ còn 7 từ với limit 5 -> tách 4 + 3 thay vì 5 + 2
        take = 4;
      }
      const chunk = sent.slice(idx, idx + take);
      phrases.push({
        start: chunk[0][0],
        end: chunk[chunk.length - 1][1],
        words: chunk,
      });
      idx += take;
    }
  }
  return phrases;
}

// ── 5. O.callout ─────────────────────────────────────────────────────────────
O.callout = (e, t, tl) => {
  const title = e.title ? String(e.title).trim().toUpperCase() : '';
  const body = String(e.text ?? '').trim();
  if (!title && !body) return;

  let axLogical = e.ax ?? (W / K) * 0.65;
  let ayLogical = e.ay ?? (H / K) * 0.62;
  const has3DPin = e.pin3d != null || (typeof e.pinName === 'string' && e.pinName.trim() !== '');
  if (has3DPin && typeof window !== 'undefined' && typeof window.ENGINE?._project3D === 'function') {
    const proj = window.ENGINE._project3D(e.pin3d ?? e.pinName);
    if (!proj || !proj.visible || proj.ndcZ > 1 || !Number.isFinite(proj.x) || !Number.isFinite(proj.y)) {
      return;
    }
    axLogical = clamp(proj.x, 24, W / K - 24);
    ayLogical = clamp(proj.y, 50, H / K - 50);
  }

  const lineProg = EASE.eo(seg(tl, 0, 0.28));
  const boxProg = EASE.eo(seg(tl, 0.10, 0.36));
  const borderCol = resolveTone(e.tone, '#F4B41A');
  const titleCol = readableToneOnGlass(e.tone, '#F4B41A');

  const ax = axLogical * K;
  const ay = ayLogical * K;

  const padX = (PORTRAIT ? 18 : 16) * K;
  const padY = (PORTRAIT ? 14 : 12) * K;
  const titleSz = PORTRAIT ? 20 : 17;
  const bodySz = PORTRAIT ? 19 : 16;
  const maxBoxW = (e.maxW ?? (PORTRAIT ? 380 : 340)) * K;
  const innerMaxW = maxBoxW - padX * 2;

  c.save();
  c.font = F.ui(titleSz, 800);
  const titleW = title ? Math.min(innerMaxW, c.measureText(title).width) : 0;

  c.font = F.ui(bodySz, 600);
  const bodyLines = body ? wrapLines(body, innerMaxW, 3) : [];
  let bodyW = 0;
  for (const ln of bodyLines) bodyW = Math.max(bodyW, c.measureText(ln).width);

  const cardW = clamp(Math.max(titleW, bodyW) + padX * 2, 160 * K, maxBoxW);
  const titleH = title ? (titleSz * 1.35) * K : 0;
  const bodyLineH = (bodySz * 1.38) * K;
  const gapTB = title && bodyLines.length ? 4 * K : 0;
  const cardH = padY * 2 + titleH + gapTB + bodyLines.length * bodyLineH;

  const fallbackBx = has3DPin
    ? (axLogical > (W / K) * 0.5 ? axLogical - 340 : axLogical + 90)
    : ((e.ax ?? 960) - 320);
  const fallbackBy = has3DPin ? (ayLogical - 130) : ((e.ay ?? 540) - 140);
  let bx = (e.bx ?? fallbackBx) * K;
  let by = (e.by ?? fallbackBy) * K;

  // Giữ khung chú thích luôn nằm trong khung hình & vùng an toàn Shorts 9:16
  if (PORTRAIT) {
    by = clamp(by, H * 0.105, H * 0.79 - cardH);
    const maxRight = (by + cardH > H * 0.45) ? W * 0.84 : W - 24 * K;
    bx = clamp(bx, 24 * K, Math.max(24 * K, maxRight - cardW));
  } else {
    bx = clamp(bx, 24 * K, W - cardW - 24 * K);
    by = clamp(by, 54 * K, H - cardH - 54 * K);
  }

  // Điểm nối trên mép thẻ gần điểm neo (ax, ay) nhất
  const connectRight = ax >= bx + cardW * 0.5;
  const startX = connectRight ? bx + cardW : bx;
  const startY = by + cardH * 0.5;
  const bendDist = Math.min(Math.abs(ax - startX) * 0.52, 130 * K);
  const bendX = connectRight ? startX + bendDist : startX - bendDist;
  const bendY = startY;

  // Vẽ đường dẫn gấp khúc (elbow leader line) chạy từ điểm neo về thẻ
  const p1x = lerp(ax, bendX, clamp(lineProg * 1.5, 0, 1));
  const p1y = lerp(ay, bendY, clamp(lineProg * 1.5, 0, 1));
  const p2x = lerp(bendX, startX, clamp((lineProg - 0.35) / 0.65, 0, 1));
  const p2y = lerp(bendY, startY, clamp((lineProg - 0.35) / 0.65, 0, 1));

  c.strokeStyle = rgba(borderCol, 0.88);
  c.lineWidth = 2.2 * K;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(ax, ay);
  c.lineTo(p1x, p1y);
  if (lineProg > 0.35) c.lineTo(p2x, p2y);
  c.stroke();

  // Điểm neo phát sáng tại (ax, ay)
  const pulse = 0.5 + 0.5 * Math.sin(t * 5.0);
  c.beginPath();
  c.arc(ax, ay, (7 + 3 * pulse) * K, 0, Math.PI * 2);
  c.fillStyle = rgba(borderCol, 0.25);
  c.fill();
  c.beginPath();
  c.arc(ax, ay, 4.5 * K, 0, Math.PI * 2);
  c.fillStyle = borderCol;
  c.fill();

  // Vẽ hộp kính chú thích
  if (boxProg > 0.02) {
    c.save();
    c.globalAlpha *= boxProg;
    rrect(bx, by, cardW, cardH, 10 * K);
    c.fillStyle = 'rgba(7,14,22,0.86)';
    c.fill();
    c.strokeStyle = borderCol;
    c.lineWidth = 2 * K;
    c.stroke();

    let curY = by + padY;
    c.textAlign = 'left';
    c.textBaseline = 'middle';

    if (title) {
      c.font = F.ui(titleSz, 800);
      c.fillStyle = titleCol;
      c.fillText(fitLine(title, cardW - padX * 2), bx + padX, curY + titleH * 0.48);
      curY += titleH + gapTB;
    }

    c.font = F.ui(bodySz, 600);
    c.fillStyle = '#F8FAFC';
    for (let i = 0; i < bodyLines.length; i++) {
      c.fillText(bodyLines[i], bx + padX, curY + i * bodyLineH + bodyLineH * 0.5);
    }
    c.restore();
  }

  c.restore();
};

// ── 6. O.sfx_text ────────────────────────────────────────────────────────────
O.sfx_text = (e, _t, tl) => {
  const text = String(e.text ?? '').trim();
  if (!text) return;

  const popAt = typeof e.popAt === 'number' ? e.popAt : 0;
  if (tl < popAt) return;

  const local = tl - popAt;
  const pop = EASE.back(seg(local, 0, 0.22));
  const scale = lerp(0.55, 1.0, pop);
  const decay = Math.exp(-local * 7.5);
  const jitterX = Math.sin(local * 44) * 3.5 * K * decay;
  const jitterY = Math.cos(local * 38) * 2.5 * K * decay;

  const toneMap = {
    red: { fill: '#FF6B57', glow: '#EF4444' },
    amber: { fill: '#FFD562', glow: '#F4B41A' },
    cyan: { fill: '#7DD3FC', glow: '#38BDF8' },
    green: { fill: '#4ADE80', glow: '#22C55E' },
    light: { fill: '#F8FAFC', glow: '#CBD5E1' },
  };
  const palette = (e.tone && toneMap[e.tone])
    ? toneMap[e.tone]
    : { fill: readableToneOnGlass(e.tone, '#FF6B57'), glow: resolveTone(e.tone, '#EF4444') };

  const size = e.size ?? (PORTRAIT ? 50 : 44);
  const rot = typeof e.rot === 'number' ? e.rot : -0.07;

  c.save();
  c.font = e.font === 'display' ? F.display(size) : F.heavy(size);
  const tw = c.measureText(text).width;
  const halfW = tw * 0.55;
  const halfH = size * K * 0.7;

  let x = (e.x ?? (W / K) * 0.5) * K + jitterX;
  let y = (e.y ?? (H / K) * 0.42) * K + jitterY;

  if (PORTRAIT) {
    y = clamp(y, H * 0.11 + halfH, H * 0.79 - halfH);
    const maxRight = (y + halfH > H * 0.45) ? W * 0.84 : W - 24 * K;
    x = clamp(x, 24 * K + halfW, Math.max(24 * K + halfW, maxRight - halfW));
  } else {
    x = clamp(x, 24 * K + halfW, W - 24 * K - halfW);
    y = clamp(y, 54 * K + halfH, H - 54 * K - halfH);
  }

  c.translate(x, y);
  c.rotate(rot);
  c.scale(scale, scale);

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineCap = 'round';

  // Viền comic tối dày #091017 + hào quang màu tạo tương phản mạnh trên mọi nền
  c.shadowColor = rgba(palette.glow, 0.65);
  c.shadowBlur = 14 * K;
  c.strokeStyle = '#091017';
  c.lineWidth = Math.max(7, size * 0.22) * K;
  c.strokeText(text, 0, 0);

  c.shadowBlur = 8 * K;
  c.fillStyle = palette.fill;
  c.fillText(text, 0, 0);

  c.restore();
};

// ── 7. O.cinema_bars ─────────────────────────────────────────────────────────
O.cinema_bars = (e, _t, _tl) => {
  if (PORTRAIT && !e.force) return;
  const barH = Math.max(0, (e.h ?? 42) * K);
  if (barH <= 0) return;

  c.save();
  c.fillStyle = e.color || '#03070B';
  c.fillRect(0, 0, W, barH);
  c.fillRect(0, H - barH, W, barH);

  c.fillStyle = 'rgba(255,255,255,0.08)';
  c.fillRect(0, barH - 1, W, 1);
  c.fillRect(0, H - barH, W, 1);
  c.restore();
};

// ── 8. O.captions_short ──────────────────────────────────────────────────────
O.captions_short = (e, t, _tl, sh) => {
  // Tự động nhường chỗ hoàn toàn khi choice_ab đang bật trong cùng shot (0 đè chữ!)
  if (e.yieldToChoice !== false && hasActiveChoiceAB(sh, t)) return;

  const rawWords = Array.isArray(e.words) && e.words.length ? e.words : (S.words || []);
  if (!rawWords.length) return;

  const phrases = groupWordsIntoPhrases(rawWords, e.maxWords ?? 5);
  if (!phrases.length) return;

  // Tìm cụm lời thoại khớp thời điểm t (thêm đệm nhỏ 0.05s khi chưa sang cụm kế tiếp)
  let active = null;
  for (let i = 0; i < phrases.length; i++) {
    const p = phrases[i];
    const nextStart = i + 1 < phrases.length ? phrases[i + 1].start : p.end + 0.12;
    const endBound = Math.min(nextStart - 0.01, p.end + 0.08);
    if (t >= p.start - 0.03 && t <= endBound) {
      active = p;
      break;
    }
  }
  if (!active) return;

  // Xác định vùng dọc bandY và bề rộng an toàn Shorts 9:16 (x <= 0.84*W)
  const rawBand = Array.isArray(e.bandY) && e.bandY.length >= 2
    ? e.bandY
    : (PORTRAIT ? [1260, 1440] : [860, 980]);
  const bandTop = Math.min(rawBand[0], rawBand[1]) * K;
  const bandBot = Math.max(rawBand[0], rawBand[1]) * K;
  const bandH = Math.max(60 * K, bandBot - bandTop);
  const centerY = (bandTop + bandBot) * 0.5;

  const safeLeft = PORTRAIT ? 36 * K : 180 * K;
  const safeRight = PORTRAIT ? W * 0.84 : W - 180 * K;
  const safeMaxW = Math.max(240 * K, Math.min((e.maxW ?? 860) * K, safeRight - safeLeft));
  const centerX = e.x != null
    ? clamp(e.x * K, safeLeft + safeMaxW * 0.5, safeRight - safeMaxW * 0.5)
    : (safeLeft + safeRight) * 0.5;

  // Chọn từ đang được đọc (karaoke highlight)
  let activeIdx = 0;
  for (let i = 0; i < active.words.length; i++) {
    if (t >= active.words[i][0] - 0.02) activeIdx = i;
  }

  // Tự điều chỉnh cỡ chữ & ngắt tối đa 2 dòng để luôn nằm gọn trong bandY và safeMaxW
  let fontSize = e.size ?? (PORTRAIT ? 52 : 44);
  const padX = 24 * K;
  const padY = 14 * K;
  const innerMaxW = safeMaxW - padX * 2;
  const buildWordLines = sz => {
    c.font = F.heavy(sz);
    const spaceW = Math.max(12 * K, c.measureText(' ').width * 1.15);
    const measured = active.words.map((w, idx) => ({
      text: w[2],
      idx,
      w: c.measureText(w[2]).width,
    }));
    const lines = [];
    let cur = [];
    let curW = 0;
    for (const item of measured) {
      const addW = cur.length ? spaceW + item.w : item.w;
      if (cur.length && curW + addW > innerMaxW) {
        lines.push({ items: cur, width: curW });
        cur = [item];
        curW = item.w;
      } else {
        cur.push(item);
        curW += addW;
      }
    }
    if (cur.length) lines.push({ items: cur, width: curW });
    return { lines, spaceW };
  };

  c.save();
  let layout = buildWordLines(fontSize);
  while (
    fontSize > 26 &&
    (layout.lines.length > 2 ||
      layout.lines.some(ln => ln.width > innerMaxW) ||
      layout.lines.length * (fontSize * 1.28 * K) + padY * 2 > bandH)
  ) {
    fontSize -= 4;
    layout = buildWordLines(fontSize);
  }

  const lineH = fontSize * 1.26 * K;
  const totalTextH = layout.lines.length * lineH;
  const maxLineW = Math.max(...layout.lines.map(ln => ln.width));
  const pillW = Math.min(safeMaxW, maxLineW + padX * 2);
  const pillH = Math.min(bandH, totalTextH + padY * 2);
  const pillX = clamp(centerX - pillW * 0.5, safeLeft, safeRight - pillW);
  const pillY = clamp(centerY - pillH * 0.5, bandTop, bandBot - pillH);

  // Nền kính mờ đậm bo góc + viền vàng mảnh dưới đáy giúp chữ luôn đọc rõ trên mọi nền
  rrect(pillX, pillY, pillW, pillH, 16 * K);
  c.fillStyle = 'rgba(7,14,22,0.82)';
  c.fill();
  c.strokeStyle = 'rgba(244,180,26,0.34)';
  c.lineWidth = 2 * K;
  c.stroke();

  c.font = F.heavy(fontSize);
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineCap = 'round';

  const hiCol = resolveTone(e.highlightColor, '#F4B41A');
  const startY = pillY + (pillH - totalTextH) * 0.5 + lineH * 0.5;

  layout.lines.forEach((ln, li) => {
    const cy = startY + li * lineH;
    let curX = pillX + (pillW - ln.width) * 0.5;
    for (const item of ln.items) {
      const isSpoken = item.idx === activeIdx;
      c.strokeStyle = '#091017';
      c.lineWidth = Math.max(6, fontSize * 0.16) * K;
      c.strokeText(item.text, curX, cy);

      c.fillStyle = isSpoken ? hiCol : '#F8FAFC';
      c.fillText(item.text, curX, cy);
      curX += item.w + layout.spaceW;
    }
  });

  c.restore();
};

// ── 9. O.subtitle_cinema ─────────────────────────────────────────────────────
O.subtitle_cinema = (e, _t, tl) => {
  const text = String(e.text ?? '').trim();
  if (!text) return;

  const enter = EASE.eo(seg(tl, 0, 0.2));
  const size = e.size ?? (PORTRAIT ? 34 : 31);
  const maxW = PORTRAIT
    ? Math.min((e.maxW ?? 820) * K, W * 0.84 - 48 * K)
    : Math.min((e.maxW ?? 1540) * K, W - 160 * K);

  c.save();
  c.globalAlpha *= enter;
  c.font = F.bold(size, 800);
  const lines = wrapLines(text, maxW, 2);
  if (!lines.length) {
    c.restore();
    return;
  }

  const lineH = size * 1.32 * K;
  const totalH = lines.length * lineH;
  const maxLineW = Math.max(...lines.map(ln => c.measureText(ln).width));

  const cx = PORTRAIT ? (36 * K + W * 0.84) * 0.5 : W * 0.5;
  let baseY = (e.y ?? (PORTRAIT ? 1420 : 992)) * K;
  if (PORTRAIT) {
    baseY = clamp(baseY, H * 0.12 + totalH * 0.5, H * 0.79 - totalH * 0.5);
  } else {
    baseY = clamp(baseY, 72 * K + totalH * 0.5, H - 54 * K - totalH * 0.5);
  }

  if (e.bg) {
    const padX = 22 * K;
    const padY = 10 * K;
    rrect(cx - maxLineW * 0.5 - padX, baseY - totalH * 0.5 - padY, maxLineW + padX * 2, totalH + padY * 2, 10 * K);
    c.fillStyle = typeof e.bg === 'string' ? e.bg : 'rgba(7,14,22,0.74)';
    c.fill();
  }

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineCap = 'round';

  const startY = baseY - totalH * 0.5 + lineH * 0.5;
  lines.forEach((ln, i) => {
    const ly = startY + i * lineH;
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.85)';
    c.shadowBlur = 10 * K;
    c.shadowOffsetY = 2 * K;
    c.strokeStyle = '#091017';
    c.lineWidth = Math.max(6, size * 0.21) * K;
    c.strokeText(ln, cx, ly);
    c.restore();

    c.fillStyle = e.color || '#F8FAFC';
    c.fillText(ln, cx, ly);
  });

  c.restore();
};

// ── 10. O.day_card ───────────────────────────────────────────────────────────
O.day_card = (e, _t, tl) => {
  const enter = EASE.eo(seg(tl, 0, 0.32));
  let exit = 1;
  if (Number.isFinite(e.dur) && e.dur > 0.45) {
    exit = 1 - EASE.eo(seg(tl, e.dur - 0.3, e.dur));
  }
  const alpha = clamp(enter * exit, 0, 1);
  if (alpha < 0.02) return;

  const dayStr = typeof e.day === 'number'
    ? `NGÀY ${String(Math.max(0, Math.round(e.day))).padStart(2, '0')}`
    : String(e.day ?? '').trim().toUpperCase();
  const meta = [e.time, e.location].filter(Boolean).map(v => String(v).trim().toUpperCase()).join(' · ');
  const title = String(e.title ?? e.sub ?? '').trim();
  const accent = resolveTone(e.tone, '#F4B41A');

  c.save();
  c.globalAlpha *= alpha;

  // Nền chuyển hồi tối khí quyển có ánh sáng tâm nhẹ
  const bg = c.createRadialGradient(W * 0.5, H * 0.46, 20 * K, W * 0.5, H * 0.46, Math.max(W, H) * 0.68);
  bg.addColorStop(0, '#122230');
  bg.addColorStop(1, '#060C12');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);

  // Vạch trang trí nhẹ mang chất nhật ký sinh tồn
  const cx = W * 0.5;
  const cy = PORTRAIT ? H * 0.41 : H * 0.48;
  const maxTextW = PORTRAIT ? W * 0.66 : W * 0.72;

  const barW = lerp(16 * K, 92 * K, enter);
  c.fillStyle = accent;
  rrect(cx - barW * 0.5, cy - 86 * K, barW, 5 * K, 3 * K);
  c.fill();

  c.textAlign = 'center';
  c.textBaseline = 'middle';

  // Tiêu đề lớn: NGÀY 06
  if (dayStr) {
    c.font = F.display(PORTRAIT ? 86 : 94);
    c.fillStyle = accent;
    c.fillText(fitLine(dayStr, maxTextW), cx, cy - 22 * K);
  }

  // Dòng phụ giờ & địa điểm
  let nextY = cy + 46 * K;
  if (meta) {
    c.font = F.ui(PORTRAIT ? 22 : 23, 700);
    c.fillStyle = '#7DD3FC';
    c.fillText(fitLine(meta, maxTextW), cx, nextY);
    nextY += 44 * K;
  }

  // Tên chương / câu dẫn
  if (title) {
    c.font = F.bold(PORTRAIT ? 34 : 38, 800);
    const lines = wrapLines(title, maxTextW, 2);
    const lh = (PORTRAIT ? 46 : 50) * K;
    c.fillStyle = '#F8FAFC';
    lines.forEach((ln, idx) => {
      c.fillText(ln, cx, nextY + idx * lh);
    });
  }

  c.restore();
};
