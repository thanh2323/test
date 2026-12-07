// Lớp HUD sinh tồn chạy theo dữ liệu: hud_panel, radar_map, choice_ab, inventory_popup
// Phong cách kính mờ Hybrid 1+3 (rgba(7,14,22,0.76) + thanh nhấn vàng #F4B41A + vùng an toàn 9:16)
import {
  W, H, K, PORTRAIT, c, T, O, F, rrect, rgba, clamp, lerp, seg,
} from '../core/ctx.js';
import { interpVal, EASE } from '../core/anim.js';

function resolveToneColor(col, fallback = '#F4B41A') {
  if (!col) return fallback;
  if (T.tones && T.tones[col]) return T.tones[col];
  return String(col);
}

// Màu chữ sáng dễ đọc trên nền kính tối rgba(7,14,22,0.78) (đảm bảo tương phản >= 4.5:1)
function readableOnGlass(col, fallback = '#F8FAFC') {
  const c0 = resolveToneColor(col, fallback);
  const low = c0.toLowerCase();
  if (low === '#ef4444' || low === '#dc2626' || low === '#b91c1c' || low === 'red') return '#FCA5A5';
  if (low === '#22c55e' || low === '#16a34a' || low === 'green') return '#4ADE80';
  if (low === '#2dd4bf' || low === '#14b8a6') return '#5EEAD4';
  if (low === '#38bdf8' || low === '#0ea5e9' || low === 'cyan') return '#7DD3FC';
  if (low === '#f4b41a' || low === '#e5a319' || low === 'amber') return '#FBD252';
  if (low === '#64748b' || low === '#475569' || low === 'slate') return '#CBD5E1';
  if (low === '#091017' || low === 'dark') return '#E2E8F0';
  return c0;
}

function fitText(str, maxW) {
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

function formatDayLabel(day) {
  if (day == null || day === '') return '';
  if (typeof day === 'number' && Number.isFinite(day)) {
    const n = Math.max(0, Math.round(day));
    return `NGÀY ${String(n).padStart(2, '0')}`;
  }
  const s = String(day).trim();
  if (/^\d+$/.test(s)) return `NGÀY ${s.padStart(2, '0')}`;
  return s.toUpperCase();
}

function drawGlassPanel(x, y, w, h, r, accentColor = null, borderColor = null, bgAlpha = 0.78) {
  c.save();
  rrect(x, y, w, h, r);
  c.fillStyle = `rgba(7,14,22,${bgAlpha})`;
  c.fill();

  // Viền kính mờ tinh tế
  c.strokeStyle = borderColor || T.glassBorder || 'rgba(125,211,252,0.26)';
  c.lineWidth = Math.max(1.2, 1.6 * K);
  c.stroke();

  // Dải phản sáng mảnh mép trên tạo chiều sâu kính
  c.save();
  rrect(x, y, w, h, r);
  c.clip();
  c.fillStyle = 'rgba(255,255,255,0.06)';
  c.fillRect(x, y, w, Math.max(1.5, 2 * K));

  // Thanh nhấn thương hiệu bên trái (#F4B41A)
  if (accentColor) {
    const stripW = Math.max(4, 5.5 * K);
    c.fillStyle = accentColor;
    c.fillRect(x, y, stripW, h);
  }
  c.restore();
  c.restore();
}

function resolveStatState(stat, u, defaultEase) {
  const spec = stat ? stat.val : undefined;
  const ease = (stat && stat.ease) || defaultEase || EASE.eio;
  let raw = 0;
  let dir = 0;

  if (spec != null) {
    const v = interpVal(spec, u, ease);
    raw = Number.isFinite(v) ? v : 0;

    if (Array.isArray(spec) && spec.length >= 2) {
      if (typeof spec[0] === 'number') {
        const a = clamp(Number(spec[0]), 0, 100);
        const b = clamp(Number(spec[spec.length - 1]), 0, 100);
        const diff = b - a;
        if (Number.isFinite(diff) && Math.abs(diff) > 0.5) dir = diff > 0 ? 1 : -1;
      } else if (Array.isArray(spec[0])) {
        const vPrev = clamp(interpVal(spec, clamp(u - 0.03, 0, 1), ease), 0, 100);
        const vNext = clamp(interpVal(spec, clamp(u + 0.03, 0, 1), ease), 0, 100);
        const diff = vNext - vPrev;
        if (Number.isFinite(diff) && Math.abs(diff) > 0.25) dir = diff > 0 ? 1 : -1;
        else {
          const spanDiff = clamp(Number(spec[spec.length - 1][1]), 0, 100) - clamp(Number(spec[0][1]), 0, 100);
          if (Number.isFinite(spanDiff) && Math.abs(spanDiff) > 0.5) dir = spanDiff > 0 ? 1 : -1;
        }
      }
    } else if (spec && typeof spec === 'object' && spec.from != null && spec.to != null) {
      const diff = clamp(Number(spec.to), 0, 100) - clamp(Number(spec.from), 0, 100);
      if (Number.isFinite(diff) && Math.abs(diff) > 0.5) dir = diff > 0 ? 1 : -1;
    }
  }

  if (stat && stat.trend === 'up') dir = 1;
  else if (stat && stat.trend === 'down') dir = -1;
  else if (stat && typeof stat.delta === 'number' && stat.delta !== 0) dir = stat.delta > 0 ? 1 : -1;

  const val = clamp(Number.isFinite(raw) ? raw : 0, 0, 100);
  const isLow = val < 25;
  const unit = stat && stat.unit != null ? String(stat.unit) : '%';
  const arrow = dir > 0 ? ' ▲' : dir < 0 ? ' ▼' : '';
  const alertMark = isLow ? ' !' : '';
  const display = `${Math.round(val)}${unit}${arrow}${alertMark}`;

  return { val, dir, isLow, display };
}

function drawProgressBar(x, y, w, h, val, color, isLow, t) {
  const safeVal = clamp(Number.isFinite(val) ? val : 0, 0, 100);
  const r = h / 2;

  // Rãnh nền bo tròn
  rrect(x, y, w, h, r);
  c.fillStyle = 'rgba(255,255,255,0.13)';
  c.fill();

  const fillW = Math.max(0, (safeVal / 100) * w);
  if (fillW <= 0.5) return;

  const pulse = 0.5 + 0.5 * Math.sin(t * 9.0);
  const barCol = isLow ? (pulse > 0.45 ? '#EF4444' : '#F87171') : resolveToneColor(color, '#38BDF8');

  c.save();
  // Hào quang phát sáng nhẹ chuẩn Hybrid 1+3
  c.shadowColor = isLow ? rgba('#EF4444', 0.45 + 0.35 * pulse) : rgba(barCol, 0.42);
  c.shadowBlur = (isLow ? 12 + 6 * pulse : 8) * K;
  rrect(x, y, Math.max(fillW, Math.min(w, h * 0.65)), h, r);
  c.fillStyle = barCol;
  c.fill();

  // Mảng phản quang trên thân thanh chỉ số
  c.shadowBlur = 0;
  rrect(x + 1, y + 1, Math.max(0, fillW - 2), Math.max(1, h * 0.38), r);
  c.fillStyle = 'rgba(255,255,255,0.22)';
  c.fill();
  c.restore();
}

// ── 1. O.hud_panel ───────────────────────────────────────────────────────────
O.hud_panel = (e, t, tl, sh) => {
  const shotDur = sh ? Math.max(0.001, (sh.end - sh.start) - (e.t0 ?? 0)) : 1;
  const span = Number.isFinite(e.dur) && e.dur > 0 ? e.dur : shotDur;
  const u = clamp(tl / span, 0, 1);

  const dayStr = formatDayLabel(e.day);
  const timeStr = e.time != null && String(e.time).trim() ? String(e.time).trim() : '';
  const headText = [dayStr, timeStr].filter(Boolean).join(' · ') || 'SINH TỒN';
  const locText = e.location ? String(e.location).trim().toUpperCase() : '';
  const stats = Array.isArray(e.stats) ? e.stats : [];
  const accent = resolveToneColor(e.accent || e.tone, T.accent || '#F4B41A');

  const enter = EASE.eo(seg(tl, 0, 0.24));
  const pulse = 0.5 + 0.5 * Math.sin(t * 9.0);

  c.save();
  c.globalAlpha *= enter;

  if (PORTRAIT) {
    // Dạng banner gọn nằm trong vùng an toàn trên cùng của Shorts 9:16 (y >= 0.10*H)
    const padX = 22 * K;
    const padY = 14 * K;
    const w = clamp((e.w ?? 1008) * K, 360 * K, W - 48 * K);
    const x = e.x != null ? clamp(e.x * K, 20 * K, W - w - 20 * K) : (W - w) * 0.5;
    const minTopY = H * 0.102;
    const y = e.y != null ? Math.max(e.y * K, minTopY) : Math.max(198 * K, minTopY);

    const cols = stats.length ? Math.min(3, stats.length) : 0;
    const rows = cols ? Math.ceil(stats.length / cols) : 0;
    const headH = 34 * K;
    const rowH = 54 * K;
    const h = padY * 2 + headH + (rows ? 10 * K + rows * rowH : 0);

    const hasLow = stats.some(st => resolveStatState(st, u, e.ease).isLow);
    const borderCol = hasLow
      ? rgba('#EF4444', 0.36 + 0.28 * pulse)
      : (T.glassBorder || 'rgba(125,211,252,0.28)');

    drawGlassPanel(x, y, w, h, 14 * K, accent, borderCol, 0.80);

    // Dòng tiêu đề trên cùng: Ngày · Giờ bên trái, Địa điểm bên phải
    const headCy = y + padY + headH * 0.5;
    c.font = F.heavy(24);
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillStyle = '#F4B41A';
    const leftTitleMax = locText ? w * 0.44 : w - padX * 2;
    const fittedHead = fitText(headText, leftTitleMax);
    const headW = c.measureText(fittedHead).width;
    c.fillText(fittedHead, x + padX, headCy);

    if (locText) {
      c.font = F.ui(16, 700);
      c.textAlign = 'right';
      c.fillStyle = '#E2E8F0';
      const rightMax = w - padX * 2 - Math.min(leftTitleMax, headW) - 18 * K;
      if (rightMax > 60 * K) {
        c.fillText(fitText(locText, rightMax), x + w - padX, headCy);
      }
    }

    // Các chỉ số xếp cột gọn
    if (rows > 0) {
      const innerX = x + padX;
      const innerW = w - padX * 2;
      const colGap = 20 * K;
      const colW = (innerW - colGap * (cols - 1)) / cols;
      const startY = y + padY + headH + 10 * K;

      stats.forEach((st, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = innerX + col * (colW + colGap);
        const cy = startY + row * rowH;
        const state = resolveStatState(st, u, e.ease);
        const label = String((st && st.label) || '').toUpperCase();

        c.font = F.ui(15, 800);
        c.textBaseline = 'middle';
        c.textAlign = 'right';
        c.fillStyle = state.isLow
          ? (pulse > 0.45 ? '#FCA5A5' : '#FECACA')
          : readableOnGlass(st && st.color, '#7DD3FC');
        const valW = c.measureText(state.display).width;
        c.fillText(state.display, cx + colW, cy + 12 * K);

        c.font = F.ui(15, 700);
        c.textAlign = 'left';
        c.fillStyle = '#F1F5F9';
        c.fillText(fitText(label, Math.max(30 * K, colW - valW - 10 * K)), cx, cy + 12 * K);

        drawProgressBar(cx, cy + 28 * K, colW, 11 * K, state.val, st && st.color, state.isLow, t);
      });
    }
  } else {
    // 16:9 chuẩn khung tham chiếu hybrid-1-3-dem.png & hybrid-1-3-ngay.png
    const padL = 24 * K;
    const padR = 18 * K;
    const padT = 16 * K;
    const padB = 16 * K;
    const w = (e.w ?? 418) * K;
    const x = (e.x ?? 46) * K;
    const y = (e.y ?? 64) * K;

    const headH = 30 * K;
    const locH = locText ? 22 * K : 0;
    const gapAfterHead = stats.length ? 12 * K : 0;
    const rowH = 27 * K;
    const h = padT + headH + locH + gapAfterHead + stats.length * rowH + padB;

    const hasLow = stats.some(st => resolveStatState(st, u, e.ease).isLow);
    const borderCol = hasLow
      ? rgba('#EF4444', 0.34 + 0.24 * pulse)
      : (T.glassBorder || 'rgba(125,211,252,0.28)');

    drawGlassPanel(x, y, w, h, 12 * K, accent, borderCol, 0.78);

    // Dòng 1: NGÀY 03 · 22:15
    c.font = F.heavy(24);
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillStyle = '#F4B41A';
    c.fillText(fitText(headText, w - padL - padR), x + padL, y + padT + headH * 0.48);

    // Dòng 2: CHUNG CƯ TẦNG 14 · MẤT ĐIỆN
    if (locText) {
      c.font = F.ui(13.5, 700);
      c.fillStyle = '#E2E8F0';
      c.fillText(fitText(locText, w - padL - padR), x + padL, y + padT + headH + locH * 0.48);
    }

    // Các hàng chỉ số
    const labelW = 92 * K;
    const valSlotW = 86 * K;
    const barX = x + padL + labelW + 8 * K;
    const barW = Math.max(60 * K, w - padL - padR - labelW - valSlotW - 18 * K);
    const baseY = y + padT + headH + locH + gapAfterHead;

    stats.forEach((st, idx) => {
      const cy = baseY + idx * rowH + rowH * 0.5;
      const state = resolveStatState(st, u, e.ease);
      const label = String((st && st.label) || '').toUpperCase();

      c.font = F.ui(14, 700);
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = '#F1F5F9';
      c.fillText(fitText(label, labelW), x + padL, cy);

      drawProgressBar(barX, cy - 5.5 * K, barW, 11 * K, state.val, st && st.color, state.isLow, t);

      c.font = F.ui(14, 800);
      c.textAlign = 'right';
      c.fillStyle = state.isLow
        ? (pulse > 0.45 ? '#FCA5A5' : '#FECACA')
        : readableOnGlass(st && st.color, '#7DD3FC');
      c.fillText(state.display, x + w - padR, cy);
    });
  }

  c.restore();
};

// ── 2. O.radar_map ───────────────────────────────────────────────────────────
O.radar_map = (e, t, tl) => {
  const enter = EASE.eo(seg(tl, 0, 0.24));
  const w = (e.w ?? (PORTRAIT ? 250 : 264)) * K;
  const h = (e.h ?? (PORTRAIT ? 174 : 182)) * K;
  let x = e.x != null ? e.x * K : (PORTRAIT ? W - w - 36 * K : W - w - 46 * K);
  let y = e.y != null ? e.y * K : (PORTRAIT ? 350 * K : 64 * K);

  if (PORTRAIT) {
    y = clamp(y, H * 0.105, H * 0.80 - h);
    const maxX = (y + h > H * 0.45) ? (W * 0.84 - w) : (W - w - 24 * K);
    x = clamp(x, 24 * K, Math.max(24 * K, maxX));
  } else {
    x = clamp(x, 20 * K, W - w - 20 * K);
    y = clamp(y, 50 * K, H - h - 50 * K);
  }

  const title = String(e.title || 'RADAR').toUpperCase();
  const pulse = 0.5 + 0.5 * Math.sin(t * 6.5);

  c.save();
  c.globalAlpha *= enter;

  drawGlassPanel(x, y, w, h, 12 * K, null, T.glassBorder || 'rgba(125,211,252,0.32)', 0.78);

  // Tiêu đề radar
  const pad = 14 * K;
  c.font = F.ui(13, 700);
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillStyle = '#CBD5E1';
  c.fillText(fitText(title, w - pad * 2), x + pad, y + 18 * K);

  // Khung sơ đồ mặt bằng bên trong
  const mx = x + pad;
  const my = y + 34 * K;
  const mw = w - pad * 2;
  const mh = h - 34 * K - pad;

  c.save();
  c.beginPath();
  c.rect(mx, my, mw, mh);
  c.clip();

  // Nền sơ đồ đậm hơn chút để nổi nét lưới
  c.fillStyle = 'rgba(4,10,16,0.58)';
  c.fillRect(mx, my, mw, mh);

  // Vẽ các phòng (rooms tùy chỉnh hoặc lưới 3×3 chuẩn hybrid-1-3-dem.png)
  c.strokeStyle = 'rgba(125,211,252,0.36)';
  c.lineWidth = Math.max(1, 1.3 * K);

  if (Array.isArray(e.rooms) && e.rooms.length) {
    for (const rm of e.rooms) {
      const rx = mx + clamp(rm.x ?? 0, 0, 1) * mw;
      const ry = my + clamp(rm.y ?? 0, 0, 1) * mh;
      const rw = clamp(rm.w ?? 0.3, 0.04, 1) * mw;
      const rh = clamp(rm.h ?? 0.3, 0.04, 1) * mh;
      if (rm.danger) {
        c.fillStyle = rgba('#EF4444', 0.14 + 0.10 * pulse);
        c.fillRect(rx, ry, rw, rh);
      }
      c.strokeStyle = rm.danger ? '#EF4444' : 'rgba(125,211,252,0.38)';
      c.strokeRect(rx, ry, rw, rh);
    }
  } else {
    // Lưới 3x3 kiến trúc hành lang trung tâm
    c.strokeRect(mx + 0.5, my + 0.5, mw - 1, mh - 1);
    const cols = [0.33, 0.67];
    const rows = [0.33, 0.67];
    for (const fc of cols) {
      const lx = mx + fc * mw;
      c.beginPath();
      c.moveTo(lx, my);
      c.lineTo(lx, my + mh);
      c.stroke();
    }
    for (const fr of rows) {
      const ly = my + fr * mh;
      c.beginPath();
      c.moveTo(mx, ly);
      c.lineTo(mx + mw, ly);
      c.stroke();
    }
  }

  // Vệt quét radar rất dịu chạy tất định theo t
  const sweepX = mx + ((t * 0.32) % 1) * mw;
  const sg = c.createLinearGradient(sweepX - 24 * K, 0, sweepX + 4 * K, 0);
  sg.addColorStop(0, 'rgba(125,211,252,0)');
  sg.addColorStop(1, 'rgba(125,211,252,0.12)');
  c.fillStyle = sg;
  c.fillRect(sweepX - 24 * K, my, 28 * K, mh);

  // Vẽ các điểm mối nguy (threats)
  const threats = Array.isArray(e.threats) ? e.threats : [];
  for (let i = 0; i < threats.length; i++) {
    const th = threats[i];
    if (!th) continue;
    const tx = mx + clamp(th.x ?? 0.8, 0.05, 0.95) * mw;
    const ty = my + clamp(th.y ?? 0.5, 0.08, 0.92) * mh;
    const boxW = mw * 0.30;
    const boxH = mh * 0.32;
    const bx = clamp(tx - boxW * 0.5, mx + 2, mx + mw - boxW - 2);
    const by = clamp(ty - boxH * 0.5, my + 2, my + mh - boxH - 2);

    c.fillStyle = rgba('#EF4444', 0.14 + 0.14 * pulse);
    c.fillRect(bx, by, boxW, boxH);
    c.strokeStyle = rgba('#EF4444', 0.65 + 0.3 * pulse);
    c.lineWidth = 1.6 * K;
    c.strokeRect(bx, by, boxW, boxH);

    // Vòng sóng radar lan tỏa từ mối nguy
    const ping = (t * 1.2 + i * 0.35) % 1;
    c.beginPath();
    c.arc(tx, ty, (4 + ping * 15) * K, 0, Math.PI * 2);
    c.strokeStyle = rgba('#EF4444', (1 - ping) * 0.65);
    c.lineWidth = 1.5 * K;
    c.stroke();

    // Chấm đỏ mối nguy
    c.save();
    c.shadowColor = '#EF4444';
    c.shadowBlur = 10 * K;
    c.beginPath();
    c.arc(tx, ty, 4.5 * K, 0, Math.PI * 2);
    c.fillStyle = '#EF4444';
    c.fill();
    c.beginPath();
    c.arc(tx, ty, 2 * K, 0, Math.PI * 2);
    c.fillStyle = '#FECACA';
    c.fill();
    c.restore();

    if (th.label) {
      c.font = F.ui(10.5, 800);
      c.textAlign = 'center';
      c.textBaseline = 'bottom';
      const lbl = fitText(String(th.label).toUpperCase(), boxW + 24 * K);
      const half = c.measureText(lbl).width * 0.5 + 4 * K;
      const lx = clamp(tx, mx + half, mx + mw - half);
      const ly = Math.max(my + 14 * K, by - 3 * K);
      c.fillStyle = '#FCA5A5';
      c.fillText(lbl, lx, ly);
    }
  }

  // Người chơi & nón tầm nhìn đèn pin màu vàng #F4B41A
  const pl = Array.isArray(e.player) ? e.player : [0.42, 0.5];
  const px = mx + clamp(pl[0] ?? 0.42, 0.05, 0.95) * mw;
  const py = my + clamp(pl[1] ?? 0.5, 0.08, 0.92) * mh;
  const baseAngle = typeof e.coneAngle === 'number' ? e.coneAngle : 0;
  const sweepAmp = e.coneSweep != null ? e.coneSweep : 0.12;
  const angle = baseAngle + Math.sin(t * 1.8) * sweepAmp;
  const spread = e.coneSpread ?? 0.38;
  const coneLen = Math.min(mw, mh) * 0.62;

  const cg = c.createRadialGradient(px, py, 2 * K, px, py, coneLen);
  cg.addColorStop(0, 'rgba(244,180,26,0.52)');
  cg.addColorStop(1, 'rgba(244,180,26,0.03)');
  c.beginPath();
  c.moveTo(px, py);
  c.arc(px, py, coneLen, angle - spread * 0.5, angle + spread * 0.5);
  c.closePath();
  c.fillStyle = cg;
  c.fill();

  c.save();
  c.shadowColor = '#F4B41A';
  c.shadowBlur = 10 * K;
  c.beginPath();
  c.arc(px, py, 5 * K, 0, Math.PI * 2);
  c.fillStyle = '#F4B41A';
  c.fill();
  c.beginPath();
  c.arc(px, py, 2.2 * K, 0, Math.PI * 2);
  c.fillStyle = '#FFF7D6';
  c.fill();
  c.restore();

  c.restore(); // Kết thúc clip sơ đồ
  c.restore();
};

// ── 3. O.choice_ab ───────────────────────────────────────────────────────────
function drawChoiceCard(opts) {
  const {
    x, y, w, h, key, data, accent, badgeBg, badgeFg, subColor, isPicked, isDimmed, t,
  } = opts;
  const r = 14 * K;
  const pulse = 0.5 + 0.5 * Math.sin(t * 8.0);

  c.save();
  if (isDimmed) c.globalAlpha *= 0.62;

  // Vầng sáng khi thẻ được chọn
  if (isPicked) {
    c.save();
    c.shadowColor = accent;
    c.shadowBlur = (18 + 8 * pulse) * K;
    rrect(x, y, w, h, r);
    c.fillStyle = rgba(accent, 0.16);
    c.fill();
    c.restore();
  }

  // Nền kính mờ đậm
  rrect(x, y, w, h, r);
  c.fillStyle = isPicked ? 'rgba(11,20,31,0.92)' : 'rgba(7,14,22,0.86)';
  c.fill();

  // Viền màu A (vàng) / B (đỏ)
  c.strokeStyle = accent;
  c.lineWidth = (isPicked ? 3.4 : 2.2) * K;
  c.stroke();

  // Ô vuông chữ cái A / B
  const badgeSz = (PORTRAIT ? 56 : 48) * K;
  const padX = (PORTRAIT ? 20 : 22) * K;
  const bx = x + padX;
  const by = y + (h - badgeSz) * 0.5;
  rrect(bx, by, badgeSz, badgeSz, 10 * K);
  c.fillStyle = badgeBg;
  c.fill();

  c.font = F.heavy(PORTRAIT ? 28 : 24);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = badgeFg;
  c.fillText(key, bx + badgeSz * 0.5, by + badgeSz * 0.52);

  // Phần trăm tùy chọn (pct) ở mép phải
  let pctReserve = 0;
  if (data && data.pct != null && Number.isFinite(Number(data.pct))) {
    const pctVal = clamp(Math.round(Number(data.pct)), 0, 100);
    const pctStr = `${pctVal}%`;
    c.font = F.heavy(PORTRAIT ? 24 : 22);
    const pw = c.measureText(pctStr).width;
    pctReserve = pw + 22 * K;
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    c.fillStyle = readableOnGlass(accent, '#F8FAFC');
    c.fillText(pctStr, x + w - padX, y + h * 0.5);
  }

  // Tiêu đề & mô tả phụ
  const tx = bx + badgeSz + 18 * K;
  const textMaxW = Math.max(80 * K, w - (tx - x) - padX - pctReserve);
  const title = String((data && data.title) || '').trim();
  const sub = String((data && data.sub) || '').trim();

  c.textAlign = 'left';
  c.textBaseline = 'middle';

  if (sub) {
    c.font = F.bold(PORTRAIT ? 27 : 23, 800);
    c.fillStyle = '#F8FAFC';
    c.fillText(fitText(title, textMaxW), tx, y + h * 0.36);

    c.font = F.ui(PORTRAIT ? 19 : 16, 600);
    c.fillStyle = subColor;
    c.fillText(fitText(sub, textMaxW), tx, y + h * 0.69);
  } else {
    c.font = F.bold(PORTRAIT ? 29 : 24, 800);
    c.fillStyle = '#F8FAFC';
    c.fillText(fitText(title, textMaxW), tx, y + h * 0.5);
  }

  c.restore();
}

O.choice_ab = (e, t, tl) => {
  const enter = EASE.eo(seg(tl, 0, 0.26));
  const slideY = (1 - enter) * 28 * K;
  const picked = e.pick && (e.pickAt == null || tl >= e.pickAt)
    ? String(e.pick).trim().toLowerCase()
    : null;

  const hasCountdown = typeof e.countdown === 'number' && e.countdown > 0;
  const rem = hasCountdown ? Math.max(0, e.countdown - tl) : 0;
  const frac = hasCountdown ? clamp(rem / e.countdown, 0, 1) : 0;

  c.save();
  c.globalAlpha *= enter;

  if (PORTRAIT) {
    // Xếp dọc gọn trong vùng an toàn Shorts 9:16: x <= 0.84*W, y <= 0.80*H
    const cardX = 36 * K;
    const maxRight = W * 0.84;
    const cardW = Math.min(860 * K, maxRight - cardX);
    const cardH = 128 * K;
    const gap = 18 * K;
    const totalH = cardH * 2 + gap;
    const maxY = H * 0.80 - totalH;
    const minY = H * 0.12 + (hasCountdown ? 42 * K : 0);
    const targetY = clamp((e.y ?? 1230) * K, minY, Math.max(minY, maxY - 28 * K));
    const baseY = clamp(targetY + slideY, minY, maxY);

    if (hasCountdown) {
      const barY = baseY - 30 * K;
      const barW = cardW - 64 * K;
      rrect(cardX, barY, barW, 10 * K, 5 * K);
      c.fillStyle = 'rgba(7,14,22,0.82)';
      c.fill();
      if (frac > 0.01) {
        rrect(cardX, barY, Math.max(10 * K, barW * frac), 10 * K, 5 * K);
        c.fillStyle = rem <= 2 ? '#EF4444' : '#F4B41A';
        c.fill();
      }
      c.font = F.heavy(20);
      c.textAlign = 'right';
      c.textBaseline = 'middle';
      c.strokeStyle = '#091017';
      c.lineWidth = 5 * K;
      c.lineJoin = 'round';
      const cdText = `${Math.ceil(rem)}s`;
      c.strokeText(cdText, cardX + cardW, barY + 5 * K);
      c.fillStyle = rem <= 2 ? '#FCA5A5' : '#F4B41A';
      c.fillText(cdText, cardX + cardW, barY + 5 * K);
    }

    drawChoiceCard({
      x: cardX,
      y: baseY,
      w: cardW,
      h: cardH,
      key: 'A',
      data: e.a || {},
      accent: '#F4B41A',
      badgeBg: '#F4B41A',
      badgeFg: '#091017',
      subColor: '#93C5FD',
      isPicked: picked === 'a',
      isDimmed: picked === 'b',
      t,
    });

    drawChoiceCard({
      x: cardX,
      y: baseY + cardH + gap,
      w: cardW,
      h: cardH,
      key: 'B',
      data: e.b || {},
      accent: '#EF4444',
      badgeBg: '#DC2626',
      badgeFg: '#FFFFFF',
      subColor: '#FCA5A5',
      isPicked: picked === 'b',
      isDimmed: picked === 'a',
      t,
    });
  } else {
    // 16:9: hai thẻ ngang dưới cùng, nằm gọn phía trên thanh cinema_bars 42px
    const cardW = 650 * K;
    const cardH = 98 * K;
    const gap = 56 * K;
    const totalW = cardW * 2 + gap;
    const xA = (W - totalW) * 0.5;
    const xB = xA + cardW + gap;
    const minY = 120 * K;
    const maxY = H - cardH - 54 * K;
    const targetY = clamp((e.y ?? 908) * K, minY, Math.max(minY, maxY - 20 * K));
    const y = clamp(targetY + slideY, minY, maxY);

    if (hasCountdown) {
      const barW = 240 * K;
      const barX = (W - barW) * 0.5;
      const barY = y - 28 * K;
      rrect(barX, barY, barW, 8 * K, 4 * K);
      c.fillStyle = 'rgba(7,14,22,0.82)';
      c.fill();
      if (frac > 0.01) {
        rrect(barX, barY, Math.max(8 * K, barW * frac), 8 * K, 4 * K);
        c.fillStyle = rem <= 2 ? '#EF4444' : '#F4B41A';
        c.fill();
      }
      c.font = F.heavy(17);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.strokeStyle = '#091017';
      c.lineWidth = 4 * K;
      c.lineJoin = 'round';
      const cdText = `${Math.ceil(rem)}s`;
      c.strokeText(cdText, barX + barW + 10 * K, barY + 4 * K);
      c.fillStyle = rem <= 2 ? '#FCA5A5' : '#F4B41A';
      c.fillText(cdText, barX + barW + 10 * K, barY + 4 * K);
    }

    drawChoiceCard({
      x: xA,
      y,
      w: cardW,
      h: cardH,
      key: 'A',
      data: e.a || {},
      accent: '#F4B41A',
      badgeBg: '#F4B41A',
      badgeFg: '#091017',
      subColor: '#93C5FD',
      isPicked: picked === 'a',
      isDimmed: picked === 'b',
      t,
    });

    drawChoiceCard({
      x: xB,
      y,
      w: cardW,
      h: cardH,
      key: 'B',
      data: e.b || {},
      accent: '#EF4444',
      badgeBg: '#DC2626',
      badgeFg: '#FFFFFF',
      subColor: '#FCA5A5',
      isPicked: picked === 'b',
      isDimmed: picked === 'a',
      t,
    });
  }

  c.restore();
};

// ── 4. O.inventory_popup ─────────────────────────────────────────────────────
O.inventory_popup = (e, _t, tl) => {
  const items = Array.isArray(e.items) ? e.items : [];
  if (!items.length) return;

  const enter = EASE.eo(seg(tl, 0, 0.24));
  let exit = 1;
  if (Number.isFinite(e.dur) && e.dur > 0.35) {
    exit = 1 - EASE.eo(seg(tl, e.dur - 0.24, e.dur));
  }
  const alpha = clamp(enter * exit, 0, 1);
  if (alpha < 0.02) return;

  const slideX = (1 - enter) * -22 * K;
  const w = (e.w ?? (PORTRAIT ? 480 : 340)) * K;
  const padL = 22 * K;
  const padR = 16 * K;
  const padY = 12 * K;
  const titleH = e.title ? 24 * K : 0;
  const rowH = (PORTRAIT ? 40 : 32) * K;
  const h = padY * 2 + titleH + items.length * rowH;

  const defaultX = PORTRAIT ? 36 * K : 46 * K;
  const defaultY = PORTRAIT ? 356 * K : 264 * K;
  let x = (e.x != null ? e.x * K : defaultX) + slideX;
  let y = e.y != null ? e.y * K : defaultY;

  if (PORTRAIT) {
    y = clamp(y, H * 0.105, H * 0.79 - h);
    const maxX = (y + h > H * 0.45) ? (W * 0.84 - w) : (W - w - 24 * K);
    x = clamp(x, 24 * K, Math.max(24 * K, maxX));
  } else {
    x = clamp(x, 16 * K, W - w - 16 * K);
    y = clamp(y, 50 * K, H - h - 50 * K);
  }

  // Xác định màu thanh nhấn dựa theo biến động vật phẩm đầu tiên
  const firstDelta = String(items[0]?.delta ?? '').trim();
  const primaryTone = items[0]?.tone
    ? resolveToneColor(items[0].tone, '#2DD4BF')
    : (firstDelta.startsWith('-') ? '#EF4444' : firstDelta.startsWith('+') ? '#2DD4BF' : '#F4B41A');

  c.save();
  c.globalAlpha *= alpha;

  drawGlassPanel(x, y, w, h, 12 * K, primaryTone, rgba(primaryTone, 0.38), 0.82);

  if (e.title) {
    c.font = F.ui(PORTRAIT ? 15 : 13, 800);
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillStyle = '#F4B41A';
    c.fillText(fitText(String(e.title).toUpperCase(), w - padL - padR), x + padL, y + padY + titleH * 0.45);
  }

  const startY = y + padY + titleH;
  items.forEach((it, idx) => {
    const rowEnter = EASE.eo(seg(tl, idx * 0.06, idx * 0.06 + 0.2));
    const cy = startY + idx * rowH + rowH * 0.5;
    const name = String((it && it.name) || '').trim();
    const delta = String((it && it.delta) || '').trim();

    let deltaCol = '#FBD252';
    if (it && it.tone) deltaCol = readableOnGlass(it.tone, '#FBD252');
    else if (delta.startsWith('+')) deltaCol = '#4ADE80';
    else if (delta.startsWith('-')) deltaCol = '#FCA5A5';

    c.save();
    c.globalAlpha *= rowEnter;

    // Chấm màu đầu dòng
    c.beginPath();
    c.arc(x + padL + 4 * K, cy, 4 * K, 0, Math.PI * 2);
    c.fillStyle = deltaCol;
    c.fill();

    // Giá trị delta bên phải
    c.font = F.heavy(PORTRAIT ? 20 : 16);
    c.textBaseline = 'middle';
    c.textAlign = 'right';
    c.fillStyle = deltaCol;
    const dw = delta ? c.measureText(delta).width : 0;
    if (delta) c.fillText(delta, x + w - padR, cy);

    // Tên vật phẩm bên trái
    c.font = F.ui(PORTRAIT ? 20 : 16, 700);
    c.textAlign = 'left';
    c.fillStyle = '#F8FAFC';
    const nameX = x + padL + 16 * K;
    const nameMax = Math.max(40 * K, w - (nameX - x) - padR - dw - 14 * K);
    c.fillText(fitText(name, nameMax), nameX, cy);

    c.restore();
  });

  c.restore();
};
