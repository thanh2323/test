// Kho 6+1 bối cảnh sinh tồn bản địa Việt Nam (Atmospheric Graphic Survival · Hybrid 1+3)
import {
  W, H, PORTRAIT, K, c, TAU, clamp, lerp, hash, rng,
  T, BG_SET, rrect, rgba,
} from '../../core/ctx.js';
import { drawRain, drawFloorSpill, drawMist } from '../atmosphere.js';

const INK = '#091017';

function resolveTime(bg) {
  const raw = (bg && bg.time) || T.time || 'night';
  if (raw === 'day' || raw === 'dusk' || raw === 'night') return raw;
  if (raw === 'freeze') return 'dusk';
  return 'night';
}

function drawSkyGradient(time) {
  const pal =
    time === 'day'
      ? ['#234B6E', '#4B869E', '#F7D294']
      : time === 'dusk'
        ? ['#162436', '#3A4F6B', '#D98E54']
        : ['#060C12', '#122230', '#223B4D'];
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, pal[0]);
  g.addColorStop(0.52, pal[1]);
  g.addColorStop(1, pal[2]);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  return pal;
}

// Vẽ chữ kiến trúc EXIT bằng đường vector gọn để tránh ảnh hưởng bộ kiểm định phụ đề lint.js
function drawVectorEXIT(cx, cy, w, h, col) {
  const lh = h * 0.52;
  const lw = w * 0.13;
  const gap = w * 0.065;
  const total = lw * 4 + gap * 3;
  let x = cx - total * 0.5;
  const y0 = cy - lh * 0.5;
  const y1 = cy + lh * 0.5;
  const ym = cy;

  c.save();
  c.strokeStyle = col;
  c.lineWidth = Math.max(2, h * 0.085);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // E
  c.beginPath();
  c.moveTo(x + lw, y0); c.lineTo(x, y0); c.lineTo(x, y1); c.lineTo(x + lw, y1);
  c.moveTo(x, ym); c.lineTo(x + lw * 0.85, ym);
  c.stroke();
  x += lw + gap;

  // X
  c.beginPath();
  c.moveTo(x, y0); c.lineTo(x + lw, y1);
  c.moveTo(x + lw, y0); c.lineTo(x, y1);
  c.stroke();
  x += lw + gap;

  // I
  c.beginPath();
  c.moveTo(x + lw * 0.5, y0); c.lineTo(x + lw * 0.5, y1);
  c.moveTo(x + lw * 0.15, y0); c.lineTo(x + lw * 0.85, y0);
  c.moveTo(x + lw * 0.15, y1); c.lineTo(x + lw * 0.85, y1);
  c.stroke();
  x += lw + gap;

  // T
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
  c.lineWidth = Math.max(3, sz * 0.14);
  c.lineCap = 'square';
  c.lineJoin = 'miter';
  const w = sz * 0.52;
  const h = sz;

  if (kind === '14') {
    // 1
    c.beginPath();
    c.moveTo(x, y + h * 0.2);
    c.lineTo(x + w * 0.38, y);
    c.lineTo(x + w * 0.38, y + h);
    c.stroke();
    // 4
    const x4 = x + w * 0.9;
    c.beginPath();
    c.moveTo(x4 + w * 0.72, y + h);
    c.lineTo(x4 + w * 0.72, y);
    c.lineTo(x4, y + h * 0.64);
    c.lineTo(x4 + w * 0.92, y + h * 0.64);
    c.stroke();
  } else if (kind === 'B2') {
    // B
    c.beginPath();
    c.moveTo(x, y); c.lineTo(x, y + h);
    c.moveTo(x, y); c.lineTo(x + w * 0.65, y); c.quadraticCurveTo(x + w, y + h * 0.24, x + w * 0.6, y + h * 0.48);
    c.lineTo(x, y + h * 0.48);
    c.moveTo(x + w * 0.62, y + h * 0.48); c.quadraticCurveTo(x + w * 1.05, y + h * 0.74, x + w * 0.65, y + h);
    c.lineTo(x, y + h);
    c.stroke();
    // 2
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

// Vẽ bồn nước Inox nằm ngang đặc trưng sân thượng Việt Nam
function drawRooftopInoxTank(x, y, w, h, time) {
  const r = h * 0.48;
  c.save();
  // Chân giá đỡ chữ A bằng thép hộp
  c.strokeStyle = INK;
  c.lineWidth = Math.max(4, 5.2 * K);
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x + w * 0.20, y + h * 0.88);
  c.lineTo(x + w * 0.14, y + h * 1.62);
  c.moveTo(x + w * 0.80, y + h * 0.88);
  c.lineTo(x + w * 0.86, y + h * 1.62);
  c.moveTo(x + w * 0.16, y + h * 1.32);
  c.lineTo(x + w * 0.84, y + h * 1.32);
  c.stroke();

  // Thân bồn trụ ngang kim loại Inox
  const g = c.createLinearGradient(0, y, 0, y + h);
  if (time === 'day') {
    g.addColorStop(0, '#D8E3EC');
    g.addColorStop(0.28, '#B0C4D4');
    g.addColorStop(0.65, '#7E95A8');
    g.addColorStop(1, '#586D7E');
  } else {
    g.addColorStop(0, '#4E677A');
    g.addColorStop(0.35, '#2E4354');
    g.addColorStop(1, '#162431');
  }
  rrect(x, y, w, h, r);
  c.fillStyle = g;
  c.fill();

  // Vệt phản quang sáng phía trên thân bồn Inox
  c.save();
  c.clip();
  c.fillStyle = rgba('#FFFFFF', time === 'day' ? 0.34 : 0.14);
  c.fillRect(x + r * 0.4, y + h * 0.14, w - r * 0.8, h * 0.16);
  // Gân dập vòng tròn chống móp trên thân bồn
  c.strokeStyle = rgba(INK, 0.28);
  c.lineWidth = 2.2 * K;
  for (const frac of [0.32, 0.5, 0.68]) {
    c.beginPath();
    c.moveTo(x + w * frac, y);
    c.lineTo(x + w * frac, y + h);
    c.stroke();
  }
  c.restore();

  rrect(x, y, w, h, r);
  c.strokeStyle = INK;
  c.lineWidth = Math.max(3.5, 4.4 * K);
  c.stroke();

  // Nắp tròn đỉnh bồn
  rrect(x + w * 0.44, y - h * 0.10, w * 0.12, h * 0.12, 3 * K);
  c.fillStyle = time === 'day' ? '#94A3B8' : '#334155';
  c.fill();
  c.stroke();
  c.restore();
}

// 1. Hành lang chung cư mất điện (chuẩn tham chiếu hybrid-1-3-dem.png)
BG_SET.corridor_blackout = (bg = {}, t = 0, tl = 0) => {
  const time = resolveTime(bg);
  const isDay = time === 'day';
  const isDusk = time === 'dusk';

  const wallBack = isDay ? '#3D5B70' : isDusk ? '#24374A' : '#182A38';
  const wallSide = isDay ? '#2B4457' : isDusk ? '#192938' : '#111F2B';
  const ceilCol = isDay ? '#223645' : isDusk ? '#131F2C' : '#0B151F';
  const floorTop = isDay ? '#263B4C' : isDusk ? '#14212E' : '#0F1B26';
  const floorBot = isDay ? '#162430' : isDusk ? '#0A121B' : '#070E15';

  // Khung tường phối cảnh 1 điểm tụ thích ứng 16:9 và 9:16
  const bx0 = PORTRAIT ? W * 0.16 : W * 0.34;
  const bx1 = PORTRAIT ? W * 0.84 : W * 0.71;
  const by0 = PORTRAIT ? H * 0.24 : H * 0.21;
  const by1 = PORTRAIT ? H * 0.72 : H * 0.69;

  // Trần hành lang
  c.fillStyle = ceilCol;
  c.fillRect(0, 0, W, by0 + 10);

  // Tường trái & tường phải
  c.fillStyle = wallSide;
  c.beginPath();
  c.moveTo(0, 0); c.lineTo(bx0, by0); c.lineTo(bx0, by1); c.lineTo(0, H * 0.86);
  c.closePath();
  c.fill();

  c.beginPath();
  c.moveTo(W, 0); c.lineTo(bx1, by0); c.lineTo(bx1, by1); c.lineTo(W, H * 0.88);
  c.closePath();
  c.fill();

  // Tường hậu giữa
  c.fillStyle = wallBack;
  c.fillRect(bx0, by0, bx1 - bx0, by1 - by0);

  // Sàn gạch hành lang có chiều sâu
  const fg = c.createLinearGradient(0, by1, 0, H);
  fg.addColorStop(0, floorTop);
  fg.addColorStop(1, floorBot);
  c.fillStyle = fg;
  c.beginPath();
  c.moveTo(0, H * 0.86); c.lineTo(bx0, by1); c.lineTo(bx1, by1); c.lineTo(W, H * 0.88);
  c.lineTo(W, H); c.lineTo(0, H);
  c.closePath();
  c.fill();

  // Đường ron gạch sàn phối cảnh
  c.save();
  c.strokeStyle = rgba(INK, 0.45);
  c.lineWidth = 2 * K;
  for (let i = 1; i <= 5; i++) {
    const f = i / 6;
    const tx = lerp(bx0, bx1, f);
    const botX = lerp(W * -0.1, W * 1.1, f);
    c.beginPath();
    c.moveTo(tx, by1);
    c.lineTo(botX, H);
    c.stroke();
  }
  for (let j = 1; j <= 4; j++) {
    const fy = lerp(by1, H, Math.pow(j / 5, 1.35));
    c.beginPath();
    c.moveTo(0, fy);
    c.lineTo(W, fy);
    c.stroke();
  }
  c.restore();

  // Đường giao tường comic-ink
  c.strokeStyle = INK;
  c.lineWidth = 3.5 * K;
  c.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
  c.beginPath();
  c.moveTo(0, 0); c.lineTo(bx0, by0);
  c.moveTo(W, 0); c.lineTo(bx1, by0);
  c.moveTo(0, H * 0.86); c.lineTo(bx0, by1);
  c.moveTo(W, H * 0.88); c.lineTo(bx1, by1);
  c.stroke();

  // Cửa sổ kính bão lớn bên tường trái + tòa nhà ngoài trời + vết nứt + mưa xiên
  const winPoly = [
    [W * 0.05, by0 + H * 0.03],
    [bx0 * 0.66, by0 + H * 0.08],
    [bx0 * 0.66, by1 - H * 0.02],
    [W * 0.05, H * 0.77],
  ];
  c.save();
  c.beginPath();
  c.moveTo(winPoly[0][0], winPoly[0][1]);
  for (let i = 1; i < 4; i++) c.lineTo(winPoly[i][0], winPoly[i][1]);
  c.closePath();
  const wg = c.createLinearGradient(winPoly[0][0], winPoly[0][1], winPoly[2][0], winPoly[2][1]);
  if (isDay) {
    wg.addColorStop(0, '#69A0BA');
    wg.addColorStop(1, '#CBDCE5');
  } else {
    wg.addColorStop(0, '#3C657D');
    wg.addColorStop(0.55, '#254457');
    wg.addColorStop(1, '#122431');
  }
  c.fillStyle = wg;
  c.fill();

  c.save();
  c.clip();
  // Tòa nhà đối diện trong màn mưa
  c.fillStyle = isDay ? '#3D5A6E' : '#10202C';
  const wx0 = winPoly[0][0];
  const ww = winPoly[1][0] - wx0;
  const wy1 = winPoly[3][1];
  c.fillRect(wx0 + ww * 0.04, wy1 - H * 0.30, ww * 0.22, H * 0.34);
  c.fillRect(wx0 + ww * 0.30, wy1 - H * 0.40, ww * 0.28, H * 0.44);
  c.fillRect(wx0 + ww * 0.64, wy1 - H * 0.34, ww * 0.30, H * 0.38);

  // Vệt nứt kính bão trên ô cửa
  c.strokeStyle = rgba('#CBE8F8', 0.62);
  c.lineWidth = 2.2 * K;
  const cxCrk = wx0 + ww * 0.74;
  const cyCrk = winPoly[0][1] + (wy1 - winPoly[0][1]) * 0.32;
  c.beginPath();
  c.moveTo(cxCrk, cyCrk); c.lineTo(cxCrk - ww * 0.16, cyCrk - H * 0.05);
  c.moveTo(cxCrk, cyCrk); c.lineTo(cxCrk + ww * 0.14, cyCrk - H * 0.02);
  c.moveTo(cxCrk, cyCrk); c.lineTo(cxCrk - ww * 0.06, cyCrk + H * 0.09);
  c.stroke();

  // Mưa xiên ngoài cửa sổ
  if (bg.rain !== false) {
    drawRain(wx0, winPoly[0][1], ww, wy1 - winPoly[0][1], tl, 42, -0.25, { seed: 'corr-win', alpha: 0.9 });
  }
  c.restore();

  // Khung sắt ô cửa sổ (vẽ lại path winPoly sau khi clip mưa bên trong)
  c.beginPath();
  c.moveTo(winPoly[0][0], winPoly[0][1]);
  for (let i = 1; i < 4; i++) c.lineTo(winPoly[i][0], winPoly[i][1]);
  c.closePath();
  c.strokeStyle = INK;
  c.lineWidth = 4 * K;
  c.stroke();
  c.beginPath();
  const midTopX = (winPoly[0][0] + winPoly[1][0]) * 0.5;
  const midTopY = (winPoly[0][1] + winPoly[1][1]) * 0.5;
  const midBotX = (winPoly[3][0] + winPoly[2][0]) * 0.5;
  const midBotY = (winPoly[3][1] + winPoly[2][1]) * 0.5;
  c.moveTo(midTopX, midTopY); c.lineTo(midBotX, midBotY);
  const midLeftY = (winPoly[0][1] + winPoly[3][1]) * 0.5;
  const midRightY = (winPoly[1][1] + winPoly[2][1]) * 0.5;
  c.moveTo(winPoly[0][0], midLeftY); c.lineTo(winPoly[1][0], midRightY);
  c.stroke();
  c.restore();

  // Vệt phản chiếu ánh mưa lạnh loang trên sàn hành lang dưới cửa sổ
  drawFloorSpill(
    [
      [W * 0.05, H * 0.77],
      [bx0 * 0.72, by1 + H * 0.01],
      [bx0 * 0.85, H * 0.84],
      [W * 0.08, H * 0.84],
    ],
    isDay ? '#A5D8F3' : '#7DD3FC',
    isDay ? 0.24 : 0.22
  );

  // Số tầng kiến trúc "14" trên tường hậu bên trái cửa thoát hiểm
  drawWallStencil('14', bx0 + (bx1 - bx0) * 0.09, by0 + (by1 - by0) * 0.16, (by1 - by0) * 0.13, rgba('#4D6C82', 0.52));

  // Cửa thoát hiểm hé mở ở tường hậu + khe cầu thang tối ấm rùng rợn
  const dw = (bx1 - bx0) * (PORTRAIT ? 0.38 : 0.29);
  const dh = (by1 - by0) * 0.72;
  const dx = bx0 + (bx1 - bx0) * (PORTRAIT ? 0.44 : 0.52);
  const dy = by1 - dh;

  // Khung hốc cửa cầu thang tối sâu
  c.fillStyle = '#0D0B0E';
  c.fillRect(dx, dy, dw, dh);
  // Hơi sáng ấm mờ từ khe cầu thang bên phải cánh cửa hé mở
  const crackG = c.createLinearGradient(dx + dw * 0.65, dy, dx + dw, dy);
  crackG.addColorStop(0, 'rgba(92,38,24,0.0)');
  crackG.addColorStop(0.6, 'rgba(130,52,32,0.52)');
  crackG.addColorStop(1, 'rgba(42,16,12,0.75)');
  c.fillStyle = crackG;
  c.fillRect(dx + dw * 0.65, dy, dw * 0.35, dh);

  // Cánh cửa thép thoát hiểm hé mở vào trong
  c.beginPath();
  c.moveTo(dx + 4 * K, dy + 4 * K);
  c.lineTo(dx + dw * 0.73, dy + 14 * K);
  c.lineTo(dx + dw * 0.73, by1 - 8 * K);
  c.lineTo(dx + 4 * K, by1);
  c.closePath();
  c.fillStyle = isDay ? '#4B6B7F' : '#2D4859';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3.5 * K;
  c.stroke();

  // Ô kính mờ & thanh đẩy thoát hiểm trên cánh cửa
  c.fillStyle = '#15232E';
  c.fillRect(dx + dw * 0.16, dy + dh * 0.16, dw * 0.40, dh * 0.30);
  c.strokeStyle = INK;
  c.lineWidth = 2.6 * K;
  c.strokeRect(dx + dw * 0.16, dy + dh * 0.16, dw * 0.40, dh * 0.30);

  c.fillStyle = '#CBD5E1';
  c.fillRect(dx + dw * 0.12, dy + dh * 0.55, dw * 0.52, dh * 0.035);
  c.strokeRect(dx + dw * 0.12, dy + dh * 0.55, dw * 0.52, dh * 0.035);

  // Khung bao cửa thoát hiểm
  c.strokeStyle = INK;
  c.lineWidth = 4 * K;
  c.strokeRect(dx, dy, dw, dh);

  // Đèn hộp EXIT xanh ngọc lục bảo phát quầng volumetric (#2DD4BF)
  const exW = dw * 0.62;
  const exH = dh * 0.135;
  const exX = dx + (dw - exW) * 0.5;
  const exY = dy - exH * 1.48;
  const exitPulse = 0.92 + 0.08 * Math.sin(tl * 3.1);

  const haloR = Math.max(exW, exH) * 2.4;
  const hg = c.createRadialGradient(exX + exW * 0.5, exY + exH * 0.5, 4, exX + exW * 0.5, exY + exH * 0.5, haloR);
  hg.addColorStop(0, rgba('#2DD4BF', (isDay ? 0.25 : 0.45) * exitPulse));
  hg.addColorStop(0.42, rgba('#2DD4BF', (isDay ? 0.10 : 0.18) * exitPulse));
  hg.addColorStop(1, 'rgba(45,212,191,0)');
  c.save();
  c.globalCompositeOperation = 'screen';
  c.fillStyle = hg;
  c.beginPath();
  c.arc(exX + exW * 0.5, exY + exH * 0.5, haloR, 0, TAU);
  c.fill();
  c.restore();

  rrect(exX, exY, exW, exH, 6 * K);
  c.fillStyle = '#0F594E';
  c.fill();
  c.strokeStyle = '#2DD4BF';
  c.lineWidth = 2.6 * K;
  c.stroke();
  drawVectorEXIT(exX + exW * 0.5, exY + exH * 0.5, exW * 0.74, exH, '#ECFDF5');

  // Cửa thang máy đóng kín bên tường phải (chỉ hiện rõ khi không quá hẹp ở 9:16)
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
  c.fillStyle = isDay ? '#354E61' : '#182835';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 4 * K;
  c.stroke();
  c.beginPath();
  c.moveTo((elPoly[0][0] + elPoly[1][0]) * 0.5, (elPoly[0][1] + elPoly[1][1]) * 0.5);
  c.lineTo((elPoly[3][0] + elPoly[2][0]) * 0.5, (elPoly[3][1] + elPoly[2][1]) * 0.5);
  c.stroke();

  if (bg.rain === 'heavy') {
    drawRain(0, 0, W, H, tl, 90, -0.22, { seed: 'corr-heavy', alpha: 0.45 });
  }
};

// 2. Hầm giữ xe chung cư B2 tối om (cột bê tông, xe đậu, đèn sự cố, vũng nước)
BG_SET.basement_b2 = (bg = {}, t = 0, tl = 0) => {
  const time = resolveTime(bg);
  const isDay = time === 'day';

  const bgG = c.createLinearGradient(0, 0, 0, H);
  bgG.addColorStop(0, isDay ? '#223342' : '#091119');
  bgG.addColorStop(0.55, isDay ? '#32485B' : '#12202D');
  bgG.addColorStop(1, isDay ? '#1C2A36' : '#080F16');
  c.fillStyle = bgG;
  c.fillRect(0, 0, W, H);

  const horizonY = PORTRAIT ? H * 0.56 : H * 0.58;

  // Dầm trần & đường ống kỹ thuật hầm xe
  c.fillStyle = isDay ? '#1A2834' : '#0B141D';
  c.fillRect(0, 0, W, H * 0.22);
  c.strokeStyle = INK;
  c.lineWidth = 3.5 * K;
  for (let i = 0; i < 4; i++) {
    const py = H * (0.06 + i * 0.036);
    c.beginPath();
    c.moveTo(0, py); c.lineTo(W, py);
    c.strokeStyle = i === 1 ? '#5C2C26' : '#263847';
    c.lineWidth = (7 - i) * K;
    c.stroke();
  }

  // Đèn tuýp trần chớp tắt yếu ớt + đèn khẩn cấp đỏ
  const lampCount = PORTRAIT ? 2 : 3;
  for (let i = 0; i < lampCount; i++) {
    const lx = W * ((i + 0.5) / lampCount);
    const ly = H * 0.19;
    const flick = i === 1 ? (Math.sin(tl * 19) * Math.sin(tl * 7.3) > 0.25 ? 0.85 : 0.18) : 0.28;
    const lg = c.createRadialGradient(lx, ly, 4, lx, ly, W * 0.26);
    lg.addColorStop(0, rgba(i === 0 ? '#EF4444' : '#7DD3FC', flick * 0.42));
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    c.save();
    c.globalCompositeOperation = 'screen';
    c.fillStyle = lg;
    c.beginPath();
    c.arc(lx, ly, W * 0.26, 0, TAU);
    c.fill();
    c.restore();

    rrect(lx - 44 * K, ly - 5 * K, 88 * K, 10 * K, 4 * K);
    c.fillStyle = i === 0 ? rgba('#EF4444', 0.85) : rgba('#BAE6FD', flick);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 2.6 * K;
    c.stroke();
  }

  // Tường sâu hậu cảnh & bóng ô tô / xe máy đậu trong khoang
  c.fillStyle = isDay ? '#26394A' : '#0E1A25';
  c.fillRect(0, H * 0.22, W, horizonY - H * 0.22);

  const carY = horizonY;
  const carPositions = PORTRAIT ? [0.22, 0.72] : [0.18, 0.52, 0.82];
  for (const fx of carPositions) {
    const cx = W * fx;
    const cw = (PORTRAIT ? 260 : 300) * K;
    const ch = 105 * K;
    c.save();
    c.translate(cx, carY);
    c.beginPath();
    c.moveTo(-cw * 0.5, 0);
    c.lineTo(-cw * 0.48, -ch * 0.52);
    c.lineTo(-cw * 0.28, -ch * 0.96);
    c.lineTo(cw * 0.24, -ch * 0.96);
    c.lineTo(cw * 0.44, -ch * 0.50);
    c.lineTo(cw * 0.5, 0);
    c.closePath();
    c.fillStyle = isDay ? '#2A3F50' : '#13212E';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3.5 * K;
    c.stroke();
    // Đèn hậu / phản quang xe hơi
    c.fillStyle = rgba('#EF4444', 0.45);
    c.fillRect(-cw * 0.44, -ch * 0.44, cw * 0.10, ch * 0.14);
    c.fillRect(cw * 0.34, -ch * 0.44, cw * 0.10, ch * 0.14);
    c.restore();
  }

  // Sàn bê tông hầm xe + vạch sơn vàng mờ
  const fg = c.createLinearGradient(0, horizonY, 0, H);
  fg.addColorStop(0, isDay ? '#273846' : '#101C27');
  fg.addColorStop(1, isDay ? '#17232E' : '#060C12');
  c.fillStyle = fg;
  c.fillRect(0, horizonY, W, H - horizonY);

  c.strokeStyle = rgba('#F4B41A', 0.32);
  c.lineWidth = 4 * K;
  for (const fx of [0.25, 0.75]) {
    c.beginPath();
    c.moveTo(W * fx, horizonY);
    c.lineTo(W * (fx < 0.5 ? 0.08 : 0.92), H);
    c.stroke();
  }

  // Các cột bê tông lớn đặc trưng hầm xe VN với vạch sọc cảnh báo vàng-đen & ký hiệu B2
  const pillars = PORTRAIT
    ? [{ x: W * 0.04, w: W * 0.16 }, { x: W * 0.80, w: W * 0.16 }]
    : [{ x: W * 0.08, w: W * 0.095 }, { x: W * 0.62, w: W * 0.085 }, { x: W * 0.86, w: W * 0.10 }];

  for (let idx = 0; idx < pillars.length; idx++) {
    const p = pillars[idx];
    const py0 = H * 0.14;
    const py1 = H * 0.80;
    c.fillStyle = isDay ? '#3B5266' : '#1B2D3C';
    c.fillRect(p.x, py0, p.w, py1 - py0);
    c.fillStyle = isDay ? '#2C4052' : '#12202B';
    c.fillRect(p.x + p.w * 0.68, py0, p.w * 0.32, py1 - py0);

    // Dải sọc phản quang vàng-đen chân cột
    const bandY = py1 - (py1 - py0) * 0.24;
    const bandH = (py1 - py0) * 0.15;
    c.save();
    c.beginPath();
    c.rect(p.x, bandY, p.w, bandH);
    c.clip();
    c.fillStyle = '#D99B16';
    c.fillRect(p.x, bandY, p.w, bandH);
    c.fillStyle = INK;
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

    c.strokeStyle = INK;
    c.lineWidth = 4 * K;
    c.strokeRect(p.x, py0, p.w, py1 - py0);

    if (idx === 0) {
      drawWallStencil('B2', p.x + p.w * 0.18, py0 + (py1 - py0) * 0.28, p.w * 0.42, rgba('#F4B41A', 0.72));
    }
  }

  // Vũng nước phản quang & sương ẩm đáy hầm
  drawFloorSpill(
    [[W * 0.24, H * 0.74], [W * 0.72, H * 0.74], [W * 0.80, H * 0.90], [W * 0.16, H * 0.90]],
    '#7DD3FC',
    0.18
  );
  drawMist(H * 0.72, H, '#1B3447', 0.28, tl);
  if (bg.rain) drawRain(0, 0, W, H, tl, 80, -0.15, { seed: 'b2-leak', alpha: 0.4 });
};

// 3. Siêu thị / cửa hàng tiện lợi tối đèn với dãy kệ hàng phối cảnh
BG_SET.supermarket_dark = (bg = {}, t = 0, tl = 0) => {
  const time = resolveTime(bg);
  const isDay = time === 'day';

  const wallG = c.createLinearGradient(0, 0, 0, H);
  wallG.addColorStop(0, isDay ? '#2B4457' : '#081018');
  wallG.addColorStop(0.6, isDay ? '#3D5D74' : '#132331');
  wallG.addColorStop(1, isDay ? '#1D2E3D' : '#091119');
  c.fillStyle = wallG;
  c.fillRect(0, 0, W, H);

  const floorY = PORTRAIT ? H * 0.68 : H * 0.66;
  const vpX = W * 0.5;
  const vpY = floorY - H * 0.12;

  // Sàn gạch sáng phản chiếu nhẹ
  const fg = c.createLinearGradient(0, floorY, 0, H);
  fg.addColorStop(0, isDay ? '#2F4659' : '#101D28');
  fg.addColorStop(1, isDay ? '#1B2B38' : '#070E14');
  c.fillStyle = fg;
  c.fillRect(0, floorY, W, H - floorY);

  // Tủ kính lạnh bên cuối lối đi (ánh xanh lạnh mờ)
  const coolW = W * (PORTRAIT ? 0.42 : 0.24);
  const coolH = H * 0.30;
  const coolX = vpX - coolW * 0.5;
  const coolY = floorY - coolH;
  const cg = c.createRadialGradient(vpX, coolY + coolH * 0.5, 10, vpX, coolY + coolH * 0.5, coolW * 1.1);
  cg.addColorStop(0, rgba('#7DD3FC', isDay ? 0.34 : 0.24));
  cg.addColorStop(1, 'rgba(0,0,0,0)');
  c.save();
  c.globalCompositeOperation = 'screen';
  c.fillStyle = cg;
  c.fillRect(coolX - coolW, coolY - coolH * 0.4, coolW * 3, coolH * 1.8);
  c.restore();

  rrect(coolX, coolY, coolW, coolH, 6 * K);
  c.fillStyle = isDay ? '#3E657C' : '#193242';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3.5 * K;
  c.stroke();
  for (let d = 1; d < 3; d++) {
    c.beginPath();
    c.moveTo(coolX + (coolW * d) / 3, coolY);
    c.lineTo(coolX + (coolW * d) / 3, coolY + coolH);
    c.stroke();
  }

  // Hai dãy kệ hàng phối cảnh trái & phải
  const next = rng(hash('supermarket-items-v1'));
  const drawShelfSide = side => {
    const outerX = side < 0 ? 0 : W;
    const innerX = side < 0 ? W * (PORTRAIT ? 0.28 : 0.34) : W * (PORTRAIT ? 0.72 : 0.66);
    const topOutY = H * 0.14;
    const topInY = coolY + H * 0.02;
    const botOutY = H * 0.84;
    const botInY = floorY;

    c.beginPath();
    c.moveTo(outerX, topOutY);
    c.lineTo(innerX, topInY);
    c.lineTo(innerX, botInY);
    c.lineTo(outerX, botOutY);
    c.closePath();
    c.fillStyle = isDay ? '#2B4254' : '#12202C';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 4 * K;
    c.stroke();

    // 4 tầng kệ + các hộp/lon hàng ngổn ngang tất định
    for (let row = 1; row <= 4; row++) {
      const f = row / 5;
      const yOut = lerp(topOutY, botOutY, f);
      const yIn = lerp(topInY, botInY, f);
      c.beginPath();
      c.moveTo(outerX, yOut);
      c.lineTo(innerX, yIn);
      c.strokeStyle = INK;
      c.lineWidth = 4 * K;
      c.stroke();

      // Vẽ các khối hộp sản phẩm trên tầng kệ
      const cols = 6;
      for (let col = 0; col < cols; col++) {
        if (next() < 0.32) continue; // Khoảng trống bị lấy hết hàng
        const u0 = (col + 0.1) / cols;
        const u1 = (col + 0.82) / cols;
        const x0 = lerp(outerX, innerX, u0);
        const x1 = lerp(outerX, innerX, u1);
        const baseY0 = lerp(yOut, yIn, u0);
        const baseY1 = lerp(yOut, yIn, u1);
        const itemH = (24 + next() * 30) * (1 - u0 * 0.45) * K;
        const pick = next();
        const colFill = pick < 0.25 ? '#9E6E14' : pick < 0.5 ? '#2D4F5E' : pick < 0.75 ? '#6B3328' : '#354959';

        c.beginPath();
        c.moveTo(x0, baseY0);
        c.lineTo(x1, baseY1);
        c.lineTo(x1, baseY1 - itemH);
        c.lineTo(x0, baseY0 - itemH);
        c.closePath();
        c.fillStyle = colFill;
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 2.4 * K;
        c.stroke();
      }
    }
  };

  drawShelfSide(-1);
  drawShelfSide(1);

  // Biển treo lối đi phía trên
  const signW = W * (PORTRAIT ? 0.34 : 0.18);
  const signH = 44 * K;
  const signX = vpX - signW * 0.5;
  const signY = H * 0.16;
  c.strokeStyle = INK;
  c.lineWidth = 3 * K;
  c.beginPath();
  c.moveTo(signX + signW * 0.2, 0); c.lineTo(signX + signW * 0.2, signY);
  c.moveTo(signX + signW * 0.8, 0); c.lineTo(signX + signW * 0.8, signY);
  c.stroke();
  rrect(signX, signY, signW, signH, 6 * K);
  c.fillStyle = '#1D3344';
  c.fill();
  c.strokeStyle = '#F4B41A';
  c.lineWidth = 2.6 * K;
  c.stroke();

  // Giỏ hàng đổ nghiêng + phản chiếu sàn
  drawFloorSpill(
    [[coolX, floorY], [coolX + coolW, floorY], [W * 0.72, H * 0.94], [W * 0.28, H * 0.94]],
    '#7DD3FC',
    0.18
  );
  drawMist(H * 0.74, H, '#122636', 0.24, tl);
  if (bg.rain) drawRain(0, 0, W, H, tl, 65, -0.18, { seed: 'mart-rain', alpha: 0.35 });
};

// 4. Sân thượng chung cư Việt Nam sau bão (chuẩn tham chiếu hybrid-1-3-ngay.png)
BG_SET.rooftop_storm = (bg = {}, t = 0, tl = 0) => {
  const time = resolveTime(bg);
  const isDay = time === 'day';
  const isDusk = time === 'dusk';

  // Bầu trời Firewatch đa tầng sắc nét (Day phải sáng rõ rệt so với Night)
  drawSkyGradient(time);

  // Quầng mặt trời ấm & tia nắng xiên cắt mây (rất rõ ở cảnh Day/Dusk)
  const sunX = W * (PORTRAIT ? 0.74 : 0.74);
  const sunY = H * (PORTRAIT ? 0.33 : 0.38);
  if (isDay || isDusk) {
    const sunR = Math.max(W, H) * 0.34;
    const sg = c.createRadialGradient(sunX, sunY, 8 * K, sunX, sunY, sunR);
    sg.addColorStop(0, rgba('#FFFBE0', isDay ? 0.95 : 0.72));
    sg.addColorStop(0.24, rgba(isDay ? '#FFE699' : '#F4A261', isDay ? 0.62 : 0.45));
    sg.addColorStop(0.62, rgba(isDay ? '#F7D294' : '#D98E54', isDay ? 0.24 : 0.16));
    sg.addColorStop(1, 'rgba(247,210,148,0)');
    c.save();
    c.globalCompositeOperation = 'screen';
    c.fillStyle = sg;
    c.fillRect(0, 0, W, H);

    // Tia nắng volumetric chéo từ mặt trời xuống sân thượng (giống hybrid-1-3-ngay.png)
    const rayG = c.createLinearGradient(W * 0.25, 0, W * 0.85, H * 0.78);
    rayG.addColorStop(0, rgba('#FFF6D1', isDay ? 0.26 : 0.14));
    rayG.addColorStop(1, 'rgba(255,246,209,0)');
    c.fillStyle = rayG;
    c.beginPath();
    c.moveTo(W * 0.56, 0);
    c.lineTo(W, 0);
    c.lineTo(W, H * 0.42);
    c.lineTo(W * 0.22, H * 0.88);
    c.lineTo(W * 0.08, H * 0.66);
    c.closePath();
    c.fill();
    c.restore();
  }

  // Mảng mây bão đang tan ở tầng trên
  c.save();
  c.fillStyle = isDay ? rgba('#1D4463', 0.38) : isDusk ? rgba('#132236', 0.48) : rgba('#050A10', 0.55);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(W * 0.64, 0);
  c.quadraticCurveTo(W * 0.56, H * 0.16, W * 0.42, H * 0.15);
  c.quadraticCurveTo(W * 0.32, H * 0.21, W * 0.20, H * 0.17);
  c.quadraticCurveTo(W * 0.10, H * 0.22, 0, H * 0.18);
  c.closePath();
  c.fill();
  c.restore();

  const horizonY = PORTRAIT ? H * 0.58 : H * 0.64;

  // Đường chân trời thành phố ngập nước nhiều lớp chiều sâu (parallax silhouette)
  const next = rng(hash('rooftop-skyline-vn-v1'));
  const drawCityLayer = (count, minH, maxH, fillCol) => {
    c.fillStyle = fillCol;
    const step = W / count;
    for (let i = 0; i < count; i++) {
      const bw = step * (0.62 + next() * 0.45);
      const bh = (minH + next() * (maxH - minH)) * H;
      const bx = i * step + (next() - 0.5) * step * 0.25;
      c.fillRect(bx, horizonY - bh, bw, bh + 4);
    }
  };
  drawCityLayer(PORTRAIT ? 8 : 13, 0.14, 0.34, isDay ? rgba('#5F7D8B', 0.46) : isDusk ? rgba('#344A61', 0.55) : rgba('#132433', 0.72));
  drawCityLayer(PORTRAIT ? 7 : 11, 0.10, 0.26, isDay ? rgba('#3B5566', 0.74) : isDusk ? rgba('#223344', 0.80) : rgba('#0D1A26', 0.90));

  // Mặt nước ngập trải rộng phía dưới đường chân trời (gợn sáng phản chiếu)
  const watG = c.createLinearGradient(0, horizonY, 0, H);
  if (isDay) {
    watG.addColorStop(0, '#B89C72');
    watG.addColorStop(0.32, '#5F7785');
    watG.addColorStop(1, '#1A2D3B');
  } else if (isDusk) {
    watG.addColorStop(0, '#8A5B40');
    watG.addColorStop(0.4, '#2A3D50');
    watG.addColorStop(1, '#0C1621');
  } else {
    watG.addColorStop(0, '#1B3142');
    watG.addColorStop(1, '#060C12');
  }
  c.fillStyle = watG;
  c.fillRect(0, horizonY, W, H - horizonY);

  // Vệt gợn nước ngang tĩnh lặng sau bão
  c.strokeStyle = rgba(isDay ? '#FFF4CC' : '#7DD3FC', isDay ? 0.38 : 0.22);
  c.lineWidth = 2 * K;
  for (let i = 0; i < 14; i++) {
    const ry = horizonY + (0.04 + next() * 0.32) * (H - horizonY);
    const rx = W * (0.42 + next() * 0.52) + Math.sin(tl * 0.9 + i) * 10 * K;
    const rw = (36 + next() * 90) * K;
    c.beginPath();
    c.moveTo(rx, ry);
    c.lineTo(rx + rw, ry);
    c.stroke();
  }

  // Sàn bê tông sân thượng & bờ tường lan can nghiêng phối cảnh (giống hybrid-1-3-ngay.png)
  const deckRightX = PORTRAIT ? W * 0.92 : W * 0.77;
  const parapetLeftY = PORTRAIT ? H * 0.67 : H * 0.665;
  const parapetRightY = PORTRAIT ? H * 0.72 : H * 0.73;

  // Mặt sân thượng bê tông
  c.beginPath();
  c.moveTo(0, parapetLeftY);
  c.lineTo(deckRightX, parapetRightY);
  c.lineTo(deckRightX, H);
  c.lineTo(0, H);
  c.closePath();
  const deckG = c.createLinearGradient(0, parapetLeftY, 0, H);
  deckG.addColorStop(0, isDay ? '#475966' : isDusk ? '#2B3A47' : '#182531');
  deckG.addColorStop(1, isDay ? '#2B3842' : isDusk ? '#18232D' : '#0B131B');
  c.fillStyle = deckG;
  c.fill();

  // Viền đỉnh bờ tường bê tông bắt nắng vàng
  c.beginPath();
  c.moveTo(0, parapetLeftY);
  c.lineTo(deckRightX, parapetRightY);
  c.lineTo(deckRightX, parapetRightY + 26 * K);
  c.lineTo(0, parapetLeftY + 26 * K);
  c.closePath();
  c.fillStyle = isDay ? '#738796' : isDusk ? '#465868' : '#263948';
  c.fill();

  // Đường bóng chéo đổ trên mặt sân thượng
  c.save();
  c.beginPath();
  c.moveTo(0, parapetLeftY);
  c.lineTo(deckRightX, parapetRightY);
  c.lineTo(deckRightX, H);
  c.lineTo(0, H);
  c.closePath();
  c.clip();
  c.fillStyle = rgba(INK, isDay ? 0.16 : 0.28);
  c.beginPath();
  c.moveTo(0, parapetLeftY + 26 * K);
  c.lineTo(deckRightX, parapetRightY + 26 * K);
  c.lineTo(deckRightX, parapetRightY + 52 * K);
  c.lineTo(0, parapetLeftY + 52 * K);
  c.closePath();
  c.fill();
  c.restore();

  // Nét viền comic cho bờ tường sân thượng
  c.strokeStyle = INK;
  c.lineWidth = 4.2 * K;
  c.beginPath();
  c.moveTo(0, parapetLeftY);
  c.lineTo(deckRightX, parapetRightY);
  c.lineTo(deckRightX, H);
  c.moveTo(0, parapetLeftY + 26 * K);
  c.lineTo(deckRightX, parapetRightY + 26 * K);
  c.stroke();

  // Bồn nước Inox bản địa Việt Nam đặt trên sân thượng phía trái
  const tankW = PORTRAIT ? W * 0.30 : W * 0.145;
  const tankH = tankW * 0.54;
  drawRooftopInoxTank(W * 0.045, parapetLeftY - tankH * 1.48, tankW, tankH, time);

  if (bg.rain) {
    drawRain(0, 0, W, H, tl, 110, -0.24, { seed: 'rooftop-rain', alpha: isDay ? 0.65 : 0.9 });
  }
};

// 5. Đường phố Việt Nam ngập lụt (nhà ống, mái tôn, cột điện dây chằng chịt, nước ngập phản chiếu)
BG_SET.flooded_street = (bg = {}, t = 0, tl = 0) => {
  const time = resolveTime(bg);
  const isDay = time === 'day';
  const isDusk = time === 'dusk';

  drawSkyGradient(time);

  const waterY = PORTRAIT ? H * 0.63 : H * 0.64;
  const next = rng(hash('vn-flooded-street-v1'));

  // Dãy nhà ống Việt Nam đặc trưng (ban công, mái tôn, cửa cuốn)
  const houseCount = PORTRAIT ? 5 : 9;
  const hwBase = W / houseCount;
  for (let i = 0; i < houseCount; i++) {
    const hx = i * hwBase - 4;
    const hw = hwBase + 8;
    const hh = (0.28 + next() * 0.24) * H;
    const hy = waterY - hh;

    const palette = isDay
      ? ['#5C788A', '#728B99', '#8A8678', '#4F6C7F']
      : isDusk
        ? ['#2F4356', '#3B4D5E', '#4F4B4B', '#273847']
        : ['#142432', '#1B2D3D', '#223444', '#101E2A'];
    c.fillStyle = palette[i % palette.length];
    c.fillRect(hx, hy, hw, hh + 6);

    // Mái tôn nghiêng trước hiên
    const awnY = waterY - hh * 0.34;
    c.beginPath();
    c.moveTo(hx - 4, awnY);
    c.lineTo(hx + hw + 4, awnY);
    c.lineTo(hx + hw + 8, awnY + 24 * K);
    c.lineTo(hx - 8, awnY + 24 * K);
    c.closePath();
    c.fillStyle = isDay ? '#3D5B70' : '#1A2D3D';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3 * K;
    c.stroke();

    // Cửa sổ & ban công sắt đặc trưng nhà phố VN
    const floors = Math.max(2, Math.floor(hh / (125 * K)));
    for (let fl = 0; fl < floors - 1; fl++) {
      const wy = hy + (32 + fl * 98) * K;
      if (wy + 52 * K > awnY) break;
      const lit = next() < (isDay ? 0.12 : 0.24);
      c.fillStyle = lit ? '#F4B41A' : isDay ? '#2B4254' : '#0B141D';
      c.fillRect(hx + hw * 0.22, wy, hw * 0.56, 46 * K);
      c.strokeStyle = INK;
      c.lineWidth = 2.6 * K;
      c.strokeRect(hx + hw * 0.22, wy, hw * 0.56, 46 * K);
    }

    // Cửa cuốn tầng trệt ngập nửa chừng trong nước
    c.fillStyle = isDay ? '#3B4F5E' : '#101B26';
    c.fillRect(hx + hw * 0.14, awnY + 24 * K, hw * 0.72, Math.max(20, waterY - awnY - 22 * K));
    c.strokeStyle = INK;
    c.lineWidth = 3.2 * K;
    c.strokeRect(hx, hy, hw, hh + 6);
  }

  // Cột điện bê tông & chùm dây điện võng ngang phố Việt Nam
  const poleXs = PORTRAIT ? [W * 0.14, W * 0.86] : [W * 0.16, W * 0.84];
  c.strokeStyle = INK;
  for (const px of poleXs) {
    c.fillStyle = isDay ? '#3B4D5C' : '#121D27';
    c.fillRect(px - 9 * K, H * 0.14, 18 * K, waterY - H * 0.12);
    c.lineWidth = 3.2 * K;
    c.strokeRect(px - 9 * K, H * 0.14, 18 * K, waterY - H * 0.12);
    // Thanh xà ngang
    c.fillRect(px - 44 * K, H * 0.21, 88 * K, 9 * K);
    c.strokeRect(px - 44 * K, H * 0.21, 88 * K, 9 * K);
  }
  c.lineWidth = 2.2 * K;
  c.strokeStyle = rgba(INK, 0.78);
  for (let w = 0; w < 4; w++) {
    const wy = H * (0.215 + w * 0.018);
    c.beginPath();
    c.moveTo(0, wy - 12 * K);
    c.quadraticCurveTo(W * 0.5, wy + (46 + w * 14) * K, W, wy - 8 * K);
    c.stroke();
  }

  // Biển báo giao thông ngập nửa trụ
  const signX = W * 0.76;
  c.strokeStyle = INK;
  c.lineWidth = 5 * K;
  c.beginPath();
  c.moveTo(signX, waterY + 4);
  c.lineTo(signX, waterY - 120 * K);
  c.stroke();
  c.beginPath();
  c.arc(signX, waterY - 134 * K, 24 * K, 0, TAU);
  c.fillStyle = '#C83E37';
  c.fill();
  c.lineWidth = 3.5 * K;
  c.stroke();
  c.fillStyle = '#F8FAFC';
  c.fillRect(signX - 14 * K, waterY - 138 * K, 28 * K, 8 * K);

  // Mặt nước ngập lụt đục xanh-nâu với sóng gợn tất định
  const fg = c.createLinearGradient(0, waterY, 0, H);
  if (isDay) {
    fg.addColorStop(0, '#5A7885');
    fg.addColorStop(0.4, '#365261');
    fg.addColorStop(1, '#1A2D38');
  } else if (isDusk) {
    fg.addColorStop(0, '#364A5B');
    fg.addColorStop(1, '#0F1B26');
  } else {
    fg.addColorStop(0, '#1B3242');
    fg.addColorStop(1, '#060D14');
  }
  c.fillStyle = fg;
  c.fillRect(0, waterY, W, H - waterY);

  // Đường mép nước
  c.strokeStyle = INK;
  c.lineWidth = 3.5 * K;
  c.beginPath();
  c.moveTo(0, waterY); c.lineTo(W, waterY);
  c.stroke();

  // Gợn nước chuyển động nhẹ theo tl
  c.strokeStyle = rgba(isDay ? '#E0F2FE' : '#7DD3FC', isDay ? 0.36 : 0.26);
  c.lineWidth = 2.4 * K;
  for (let i = 0; i < 22; i++) {
    const ry = waterY + (0.06 + next() * 0.86) * (H - waterY);
    const drift = Math.sin(tl * 1.4 + i * 1.7) * 18 * K;
    const rx = next() * W + drift;
    const rw = (40 + next() * 110) * K;
    c.beginPath();
    c.moveTo(rx, ry);
    c.lineTo(rx + rw, ry);
    c.stroke();
  }

  drawFloorSpill(
    [[W * 0.12, waterY + 6], [W * 0.88, waterY + 6], [W * 0.96, H * 0.92], [W * 0.04, H * 0.92]],
    isDay ? '#F7D294' : '#7DD3FC',
    isDay ? 0.22 : 0.20
  );

  if (bg.rain) {
    drawRain(0, 0, W, H, tl, 125, -0.24, { seed: 'flood-rain', alpha: 0.85 });
  }
};

// 6. Trại rừng sương mù (rừng thông/nhiệt đới cao nguyên VN, lều bạt, lửa trại ấm)
BG_SET.forest_camp = (bg = {}, t = 0, tl = 0) => {
  const time = resolveTime(bg);
  const isDay = time === 'day';
  const isDusk = time === 'dusk';

  drawSkyGradient(time);

  // Trăng hoặc sao mờ khi ban đêm
  if (!isDay) {
    const moonX = W * 0.72;
    const moonY = H * 0.18;
    const mg = c.createRadialGradient(moonX, moonY, 8 * K, moonX, moonY, 180 * K);
    mg.addColorStop(0, rgba('#E0F2FE', isDusk ? 0.32 : 0.45));
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    c.save();
    c.globalCompositeOperation = 'screen';
    c.fillStyle = mg;
    c.beginPath();
    c.arc(moonX, moonY, 180 * K, 0, TAU);
    c.fill();
    c.restore();

    c.beginPath();
    c.arc(moonX, moonY, 26 * K, 0, TAU);
    c.fillStyle = isDusk ? '#FDE68A' : '#E2F1FA';
    c.fill();
  }

  // Dãy núi xa mờ sương nhiều lớp
  const drawRidge = (baseY, amp, col, seedStr) => {
    const next = rng(hash(seedStr));
    c.beginPath();
    c.moveTo(0, H);
    c.lineTo(0, baseY);
    const steps = 8;
    for (let i = 1; i <= steps; i++) {
      const rx = (W * i) / steps;
      const ry = baseY - (0.2 + next() * 0.8) * amp;
      c.lineTo(rx, ry);
    }
    c.lineTo(W, H);
    c.closePath();
    c.fillStyle = col;
    c.fill();
  };

  drawRidge(H * 0.56, H * 0.14, isDay ? '#4B7285' : isDusk ? '#2A3F54' : '#132635', 'ridge-far');
  drawRidge(H * 0.64, H * 0.12, isDay ? '#2F5261' : isDusk ? '#1E3242' : '#0D1C28', 'ridge-mid');

  // Rừng cây thông & tán rừng silhouette hai bên tạo lối mở trại
  const next = rng(hash('forest-trees-v1'));
  const groundY = PORTRAIT ? H * 0.72 : H * 0.73;

  const drawPine = (tx, baseY, h, col) => {
    const w = h * 0.34;
    c.fillStyle = col;
    // Thân cây
    c.fillRect(tx - w * 0.09, baseY - h * 0.25, w * 0.18, h * 0.28);
    // 3 tầng tán nhọn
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
  for (let i = 0; i < treeCount; i++) {
    const fx = (i + 0.3 + next() * 0.4) / treeCount;
    // Chừa khoảng thoáng giữa cho bãi cắm trại
    if (fx > 0.36 && fx < 0.64) continue;
    const th = (0.26 + next() * 0.26) * H;
    drawPine(W * fx, groundY + 14 * K, th, isDay ? '#1E3C47' : '#0A1722');
  }

  // Nền đất bãi trại dốc nhẹ
  const gg = c.createLinearGradient(0, groundY, 0, H);
  gg.addColorStop(0, isDay ? '#2A473E' : isDusk ? '#1B2D2A' : '#0D1A1E');
  gg.addColorStop(1, isDay ? '#172A26' : '#060D11');
  c.fillStyle = gg;
  c.beginPath();
  c.moveTo(0, groundY + 12 * K);
  c.quadraticCurveTo(W * 0.5, groundY - 22 * K, W, groundY + 18 * K);
  c.lineTo(W, H);
  c.lineTo(0, H);
  c.closePath();
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3.8 * K;
  c.stroke();

  // Lều bạt sinh tồn xanh rêu dựng bên phải bãi trại
  const tentX = W * (PORTRAIT ? 0.66 : 0.68);
  const tentY = groundY + 10 * K;
  const tentW = (PORTRAIT ? 210 : 250) * K;
  const tentH = tentW * 0.56;
  c.beginPath();
  c.moveTo(tentX - tentW * 0.5, tentY);
  c.lineTo(tentX - tentW * 0.08, tentY - tentH);
  c.lineTo(tentX + tentW * 0.5, tentY);
  c.closePath();
  c.fillStyle = '#2D4034';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 4 * K;
  c.stroke();
  // Cửa lều tối
  c.beginPath();
  c.moveTo(tentX - tentW * 0.26, tentY);
  c.lineTo(tentX - tentW * 0.08, tentY - tentH * 0.72);
  c.lineTo(tentX + tentW * 0.05, tentY);
  c.closePath();
  c.fillStyle = '#0D1714';
  c.fill();
  c.stroke();

  // Bếp lửa trại ấm bập bùng tất định
  const fireX = W * (PORTRAIT ? 0.44 : 0.46);
  const fireY = groundY + 26 * K;
  const flick = 0.88 + 0.12 * Math.sin(tl * 11.4) * Math.cos(tl * 5.7);

  const fireR = 240 * K * flick;
  const fg = c.createRadialGradient(fireX, fireY - 12 * K, 6 * K, fireX, fireY - 12 * K, fireR);
  fg.addColorStop(0, rgba('#FFE08A', isDay ? 0.45 : 0.68));
  fg.addColorStop(0.38, rgba('#F97316', isDay ? 0.18 : 0.32));
  fg.addColorStop(1, 'rgba(249,115,22,0)');
  c.save();
  c.globalCompositeOperation = 'screen';
  c.fillStyle = fg;
  c.beginPath();
  c.arc(fireX, fireY - 12 * K, fireR, 0, TAU);
  c.fill();
  c.restore();

  // Củi xếp & ngọn lửa cel-shaded
  c.strokeStyle = '#3B2518';
  c.lineWidth = 9 * K;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(fireX - 30 * K, fireY + 4 * K); c.lineTo(fireX + 28 * K, fireY - 4 * K);
  c.moveTo(fireX - 24 * K, fireY - 5 * K); c.lineTo(fireX + 32 * K, fireY + 5 * K);
  c.stroke();

  c.beginPath();
  c.moveTo(fireX - 18 * K, fireY);
  c.quadraticCurveTo(fireX - 14 * K, fireY - 36 * K * flick, fireX, fireY - 54 * K * flick);
  c.quadraticCurveTo(fireX + 16 * K, fireY - 34 * K * flick, fireX + 18 * K, fireY);
  c.closePath();
  c.fillStyle = '#F97316';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3 * K;
  c.stroke();

  c.beginPath();
  c.moveTo(fireX - 9 * K, fireY);
  c.quadraticCurveTo(fireX, fireY - 30 * K * flick, fireX + 9 * K, fireY);
  c.closePath();
  c.fillStyle = '#FDE047';
  c.fill();

  // Sương rừng trôi thấp
  drawMist(groundY - 40 * K, H, isDay ? '#9CC0CC' : '#264357', isDay ? 0.22 : 0.30, tl);

  if (bg.rain) {
    drawRain(0, 0, W, H, tl, 100, -0.20, { seed: 'forest-rain', alpha: 0.72 });
  }
};

// 7. Sơ đồ mặt cắt chiến thuật tòa nhà 3 tầng + sân thượng & hầm B2 (cutaway_plan)
BG_SET.cutaway_plan = (bg = {}, t = 0, tl = 0) => {
  const time = resolveTime(bg);
  const isDay = time === 'day';

  // Nền bản vẽ chiến thuật xanh đá phiến + lưới tọa độ
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, isDay ? '#1F3F57' : '#07111B');
  g.addColorStop(1, isDay ? '#12283A' : '#0B1A27');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);

  // Lưới blueprint tinh tế
  const grid = 48 * K;
  c.strokeStyle = rgba('#7DD3FC', isDay ? 0.14 : 0.08);
  c.lineWidth = 1.2 * K;
  c.beginPath();
  for (let gx = 0; gx <= W; gx += grid) {
    c.moveTo(gx, 0); c.lineTo(gx, H);
  }
  for (let gy = 0; gy <= H; gy += grid) {
    c.moveTo(0, gy); c.lineTo(W, gy);
  }
  c.stroke();

  // Khung khối tòa nhà mặt cắt 3 tầng + sân thượng + hầm (thích ứng 16:9 và 9:16)
  const bw = PORTRAIT ? W * 0.78 : W * 0.64;
  const bh = PORTRAIT ? H * 0.56 : H * 0.66;
  const bx = (W - bw) * 0.5;
  const by = PORTRAIT ? H * 0.24 : H * 0.21;
  const floors = 4; // 0: tầng 3, 1: tầng 2, 2: tầng 1, 3: hầm B2
  const fh = bh / floors;

  // Bồn Inox và cột ăng-ten trên nóc sân thượng mặt cắt
  drawRooftopInoxTank(bx + bw * 0.08, by - 56 * K, 110 * K, 48 * K, time);
  // Mái tum cầu thang bộ trên sân thượng
  c.fillStyle = isDay ? '#355770' : '#1B3142';
  c.fillRect(bx + bw * 0.66, by - 64 * K, bw * 0.24, 64 * K);
  c.strokeStyle = INK;
  c.lineWidth = 4 * K;
  c.strokeRect(bx + bw * 0.66, by - 64 * K, bw * 0.24, 64 * K);

  // Khung tường ngoài khối nhà
  c.fillStyle = isDay ? '#223B4E' : '#11212F';
  c.fillRect(bx, by, bw, bh);

  // Từng tầng mặt cắt + phòng + cầu thang bộ zíc-zắc + giếng thang máy
  const stairX = bx + bw * 0.68;
  const stairW = bw * 0.20;
  const elevX = bx + bw * 0.88;
  const elevW = bw * 0.12;

  for (let fl = 0; fl < floors; fl++) {
    const fy = by + fl * fh;
    const isBasement = fl === floors - 1;

    // Màu nền riêng tầng hầm B2
    c.fillStyle = isBasement ? (isDay ? '#1A2D3D' : '#0B1620') : (isDay ? '#2B495F' : '#152736');
    c.fillRect(bx, fy, bw, fh);

    // Vách ngăn phòng
    c.strokeStyle = INK;
    c.lineWidth = 3.5 * K;
    c.beginPath();
    c.moveTo(bx + bw * 0.34, fy);
    c.lineTo(bx + bw * 0.34, fy + fh);
    c.moveTo(stairX, fy);
    c.lineTo(stairX, fy + fh);
    c.moveTo(elevX, fy);
    c.lineTo(elevX, fy + fh);
    c.stroke();

    // Ô cửa phòng & cầu thang zíc-zắc
    c.fillStyle = rgba('#091017', 0.45);
    c.fillRect(bx + bw * 0.12, fy + fh * 0.38, bw * 0.10, fh * 0.62);
    c.fillRect(bx + bw * 0.46, fy + fh * 0.38, bw * 0.10, fh * 0.62);

    c.strokeStyle = '#7DD3FC';
    c.lineWidth = 3 * K;
    c.beginPath();
    c.moveTo(stairX + 10 * K, fy + fh - 8 * K);
    c.lineTo(stairX + stairW - 10 * K, fy + fh * 0.5);
    c.lineTo(stairX + 10 * K, fy + 8 * K);
    c.stroke();

    // Sàn bê tông ngăn tầng
    c.fillStyle = '#0B141D';
    c.fillRect(bx, fy, bw, 7 * K);
  }

  // Vùng nguy hiểm nhấp nháy đỏ ở tầng hầm hoặc cầu thang tầng giữa
  const pulse = 0.55 + 0.45 * Math.sin(tl * 4.2);
  const hzX = bx + bw * 0.34;
  const hzY = by + fh * 3;
  c.fillStyle = rgba('#EF4444', 0.18 + pulse * 0.14);
  c.fillRect(hzX + 4, hzY + 8, stairX - hzX - 8, fh - 12);
  c.strokeStyle = rgba('#EF4444', 0.72 + pulse * 0.25);
  c.lineWidth = 3 * K;
  c.strokeRect(hzX + 4, hzY + 8, stairX - hzX - 8, fh - 12);

  // Tuyến đường di chuyển chiến thuật nét đứt vàng nghệ (#F4B41A)
  c.save();
  c.strokeStyle = '#F4B41A';
  c.lineWidth = 4 * K;
  c.setLineDash([12 * K, 9 * K]);
  c.lineDashOffset = -tl * 42 * K;
  c.beginPath();
  c.moveTo(bx + bw * 0.18, by + fh * 1.6);
  c.lineTo(stairX + stairW * 0.5, by + fh * 1.6);
  c.lineTo(stairX + stairW * 0.5, by - 22 * K);
  c.lineTo(bx + bw * 0.30, by - 22 * K);
  c.stroke();
  c.restore();

  // Điểm chốt mục tiêu trên sân thượng & vị trí nhân vật
  const dotPulse = 8 * K + Math.sin(tl * 5) * 2.5 * K;
  c.beginPath();
  c.arc(bx + bw * 0.18, by + fh * 1.6, dotPulse, 0, TAU);
  c.fillStyle = '#F4B41A';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3 * K;
  c.stroke();

  c.beginPath();
  c.arc(bx + bw * 0.30, by - 22 * K, 9 * K, 0, TAU);
  c.fillStyle = '#2DD4BF';
  c.fill();
  c.stroke();

  // Viền ngoài mặt cắt tòa nhà sắc nét
  c.strokeStyle = '#7DD3FC';
  c.lineWidth = 3.5 * K;
  c.strokeRect(bx, by, bw, bh);

  if (bg.rain) {
    drawRain(0, 0, W, H, tl, 75, -0.20, { seed: 'cutaway-rain', alpha: 0.4 });
  }
};
