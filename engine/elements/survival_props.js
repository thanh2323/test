// Kho 8 đạo cụ sinh tồn bản địa Việt Nam — Graphic Novel Craft (PROP registry + E.prop)
import {
  W, H, K, c, TAU, clamp, lerp, seg, eo,
  T, E, PROP, rrect, rgba,
} from '../core/ctx.js';
import { drawHalation } from '../look/atmosphere.js';

const INK = '#091017';
const LW_OUT = 3.2; // ~0.75x viền ngoài nhân vật chính (4.3–4.5px)
const LW_IN = 1.8;

function drawPropShadow(cx, cy, rx, ry, castShift = -10) {
  c.save();
  const gCast = c.createRadialGradient(cx + castShift, cy + 2, 2, cx + castShift, cy + 2, rx * 1.18);
  gCast.addColorStop(0, 'rgba(3, 8, 13, 0.36)');
  gCast.addColorStop(0.65, 'rgba(3, 8, 13, 0.14)');
  gCast.addColorStop(1, 'rgba(3, 8, 13, 0)');
  c.translate(cx + castShift, cy + 2);
  c.scale(1, ry / Math.max(1, rx));
  c.fillStyle = gCast;
  c.beginPath();
  c.arc(0, 0, rx * 1.18, 0, TAU);
  c.fill();
  c.restore();

  c.beginPath();
  c.ellipse(cx, cy, rx * 0.86, ry * 0.72, 0, 0, TAU);
  c.fillStyle = 'rgba(3, 7, 12, 0.48)';
  c.fill();
}

function drawBottle(x, y, w, h, fillRatio = 0.72, tl = 0, rimCol = '#7DD3FC') {
  const hw = w * 0.5;
  const shoulderY = -h * 0.78;
  const neckW = w * 0.36;

  c.save();
  c.translate(x, y);

  // Thân bình PET có vai thuôn & cổ bình
  const traceBottle = () => {
    c.beginPath();
    c.moveTo(-hw + 5, 0);
    c.quadraticCurveTo(-hw, 0, -hw, -7);
    c.lineTo(-hw, shoulderY + 6);
    c.quadraticCurveTo(-hw, shoulderY - 4, -neckW * 0.5, -h + 4);
    c.lineTo(-neckW * 0.5, -h);
    c.lineTo(neckW * 0.5, -h);
    c.lineTo(neckW * 0.5, -h + 4);
    c.quadraticCurveTo(hw, shoulderY - 4, hw, shoulderY + 6);
    c.lineTo(hw, -7);
    c.quadraticCurveTo(hw, 0, hw - 5, 0);
    c.closePath();
  };

  traceBottle();
  c.fillStyle = '#D6F0FD';
  c.fill();

  const wh = h * clamp(fillRatio, 0.12, 0.88);
  const wave = Math.sin(tl * 2.4 + x * 0.1) * 1.8;

  c.save();
  traceBottle();
  c.clip();

  // Lớp nước 3 tông chiều sâu + gợn khúc xạ mặt nước
  c.beginPath();
  c.moveTo(-hw - 2, -wh + wave);
  c.quadraticCurveTo(0, -wh - wave * 1.4, hw + 2, -wh + wave);
  c.lineTo(hw + 2, 4);
  c.lineTo(-hw - 2, 4);
  c.closePath();
  c.fillStyle = '#38BDF8';
  c.fill();

  // Mảng tối mực nước bên phải
  c.fillStyle = '#0EA5E9';
  c.fillRect(hw * 0.18, -wh + 4, hw, wh + 4);

  // Mặt thoáng sáng khúc xạ
  c.beginPath();
  c.ellipse(0, -wh + wave * 0.4, hw * 0.92, 3.6, 0, 0, TAU);
  c.fillStyle = '#BAE6FD';
  c.fill();

  // Dải phản sáng dọc thân nhựa trong
  c.fillStyle = 'rgba(255, 255, 255, 0.46)';
  c.fillRect(-hw * 0.68, -h + 10, w * 0.14, h - 16);
  c.fillStyle = 'rgba(255, 255, 255, 0.22)';
  c.fillRect(-hw * 0.44, -h + 14, w * 0.06, h - 22);

  // Gân nổi chống biến dạng trên thân bình
  c.strokeStyle = rgba('#0369A1', 0.28);
  c.lineWidth = 1.6;
  for (const frac of [0.28, 0.48, 0.66]) {
    const ry = -h * frac;
    c.beginPath();
    c.moveTo(-hw + 3, ry);
    c.quadraticCurveTo(0, ry + 2.2, hw - 3, ry);
    c.stroke();
  }
  c.restore();

  traceBottle();
  c.strokeStyle = INK;
  c.lineWidth = LW_OUT;
  c.lineJoin = 'round';
  c.stroke();

  // Quai xách gập bên hông cho can 5L
  if (w >= 46) {
    c.beginPath();
    c.arc(hw + 1, -h * 0.56, 10, -Math.PI * 0.44, Math.PI * 0.44);
    c.strokeStyle = INK;
    c.lineWidth = 5.4;
    c.lineCap = 'round';
    c.stroke();
    c.strokeStyle = '#0284C7';
    c.lineWidth = 2.4;
    c.stroke();
  }

  // Nắp vặn có gân dọc
  rrect(-neckW * 0.56, -h - 11, neckW * 1.12, 12, 3);
  c.fillStyle = '#0284C7';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = LW_OUT * 0.88;
  c.stroke();
  c.strokeStyle = rgba('#BAE6FD', 0.55);
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(-neckW * 0.25, -h - 9);
  c.lineTo(-neckW * 0.25, -h - 1);
  c.stroke();

  // Viền rim nhẹ bên trái bình
  c.beginPath();
  c.moveTo(-hw + 2.2, shoulderY + 10);
  c.lineTo(-hw + 2.2, -10);
  c.strokeStyle = rgba(rimCol, 0.72);
  c.lineWidth = 1.8;
  c.lineCap = 'round';
  c.stroke();

  c.restore();
}

// 1. Cặp bình/can nước sinh tồn
PROP.water_jugs = (e, _t, tl) => {
  const rimCol = T.rim || '#7DD3FC';
  drawPropShadow(5, 4, 68, 12, -8);
  drawBottle(-24, 0, 52, 82, e.level ?? 0.78, tl, rimCol);
  drawBottle(36, 2, 38, 62, e.level2 ?? 0.65, tl + 0.7, rimCol);
};

// 2. Tấm bạt xanh hứng nước mưa có vũng nước giữa, nếp nhăn & 4 viên gạch chèn góc
PROP.rain_tarp = (_e, _t, tl) => {
  const rimCol = T.rim || '#7DD3FC';
  c.save();

  // Bóng tiếp đất dưới mép bạt
  c.beginPath();
  c.moveTo(-144, 34);
  c.lineTo(120, 50);
  c.lineTo(140, -24);
  c.lineTo(-125, -38);
  c.closePath();
  c.fillStyle = 'rgba(3, 8, 13, 0.36)';
  c.fill();

  // Thân bạt xanh dương nghiêng phối cảnh
  const traceTarp = () => {
    c.beginPath();
    c.moveTo(-125, -42);
    c.lineTo(138, -28);
    c.lineTo(118, 46);
    c.lineTo(-142, 30);
    c.closePath();
  };

  traceTarp();
  const g = c.createLinearGradient(0, -44, 0, 48);
  g.addColorStop(0, '#279EE0');
  g.addColorStop(0.55, '#1979B3');
  g.addColorStop(1, '#105782');
  c.fillStyle = g;
  c.fill();

  c.save();
  traceTarp();
  c.clip();

  // Nếp nhăn bạt kéo về tâm trũng
  c.strokeStyle = rgba('#082F49', 0.42);
  c.lineWidth = 2.0;
  for (const [cx, cy, tx, ty] of [
    [-120, -38, -42, -6],
    [132, -24, 48, -2],
    [112, 42, 44, 14],
    [-136, 26, -48, 12],
  ]) {
    c.beginPath();
    c.moveTo(cx, cy);
    c.quadraticCurveTo((cx + tx) * 0.5, (cy + ty) * 0.5 + 4, tx, ty);
    c.stroke();
  }

  // Vũng nước đọng giữa bạt phản chiếu bầu trời + gợn sóng đồng tâm
  const rip = Math.sin(tl * 2.8) * 3;
  const gPool = c.createLinearGradient(0, -16, 0, 24);
  gPool.addColorStop(0, T.time === 'day' ? '#93C5FD' : '#38BDF8');
  gPool.addColorStop(1, '#0284C7');
  c.beginPath();
  c.ellipse(-4, 4, 72 + rip, 20 + rip * 0.25, 0.06, 0, TAU);
  c.fillStyle = gPool;
  c.fill();
  c.strokeStyle = rgba('#E0F2FE', 0.45);
  c.lineWidth = 1.6;
  c.stroke();

  c.beginPath();
  c.ellipse(-8, 2, 46 - rip * 0.6, 10, 0.06, 0, TAU);
  c.fillStyle = rgba('#E0F2FE', 0.52);
  c.fill();

  // Gợn sóng mở rộng tất định
  const wPhase = ((tl * 0.85) % 1 + 1) % 1;
  c.beginPath();
  c.ellipse(-6, 3, 18 + wPhase * 44, 5 + wPhase * 11, 0.06, 0, TAU);
  c.strokeStyle = rgba('#FFFFFF', (1 - wPhase) * 0.55);
  c.lineWidth = 1.4;
  c.stroke();
  c.restore();

  traceTarp();
  c.strokeStyle = INK;
  c.lineWidth = LW_OUT;
  c.lineJoin = 'round';
  c.stroke();

  // Viền sáng trên cạnh sau bạt
  c.beginPath();
  c.moveTo(-120, -40);
  c.lineTo(132, -26.5);
  c.strokeStyle = rgba(rimCol, 0.65);
  c.lineWidth = 1.8;
  c.stroke();

  // 4 viên gạch chèn góc 3D (mặt trên sáng + cạnh đứng tối) + lỗ khoen bạt
  for (const [bx, by] of [[-116, -34], [126, -22], [108, 36], [-130, 22]]) {
    c.beginPath();
    c.arc(bx + (bx < 0 ? 15 : -15), by, 3, 0, TAU);
    c.fillStyle = '#94A3B8';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1.4;
    c.stroke();

    rrect(bx - 12, by - 7, 24, 15, 3);
    c.fillStyle = '#6E3224';
    c.fill();
    c.fillStyle = '#9A4B38';
    c.fillRect(bx - 11, by - 6, 22, 7);
    rrect(bx - 12, by - 7, 24, 15, 3);
    c.strokeStyle = INK;
    c.lineWidth = 2.4;
    c.stroke();
  }
  c.restore();
};

// 3. Balo sinh tồn xanh rêu mở nắp cùng cuộn thảm cam & đồ nghề kiểm kê
PROP.backpack_open = () => {
  const rimCol = T.rim || '#7DD3FC';
  drawPropShadow(0, 14, 108, 18, -10);

  // Cuộn thảm cam đất bên trên với đường xoắn đầu cuộn & dây đai
  rrect(-94, -93, 84, 28, 12);
  c.fillStyle = '#C8502C';
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = '#E36B44';
  c.fillRect(-94, -93, 84, 9);
  c.fillStyle = '#8E3317';
  c.fillRect(-94, -73, 84, 9);
  c.restore();
  rrect(-94, -93, 84, 28, 12);
  c.strokeStyle = INK;
  c.lineWidth = LW_OUT;
  c.stroke();

  // Đầu xoắn cuộn thảm bên trái
  c.beginPath();
  c.ellipse(-87, -79, 5.5, 11, 0, 0, TAU);
  c.fillStyle = '#8E3317';
  c.fill();
  c.lineWidth = LW_IN;
  c.stroke();

  // Dây đai nén cuộn thảm
  for (const sx of [-70, -34]) {
    c.beginPath();
    c.moveTo(sx, -93);
    c.lineTo(sx, -65);
    c.strokeStyle = INK;
    c.lineWidth = 2.8;
    c.stroke();
  }

  // Thân balo mở nắp xanh rêu (#2D4034)
  rrect(-82, -68, 96, 82, 14);
  c.fillStyle = '#2D4034';
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = '#3F5A49';
  c.fillRect(-78, -64, 28, 74);
  c.fillStyle = '#1B2820';
  c.fillRect(-16, -64, 30, 74);
  // Nẹp chỉ & dây treo MOLLE
  c.strokeStyle = '#111A15';
  c.lineWidth = 2.2;
  for (const my of [-24, -12, 0]) {
    c.beginPath();
    c.moveTo(-72, my);
    c.lineTo(4, my);
    c.stroke();
  }
  c.restore();
  rrect(-82, -68, 96, 82, 14);
  c.strokeStyle = INK;
  c.lineWidth = LW_OUT + 0.2;
  c.stroke();

  // Miệng balo tối mở ra + răng khóa kéo
  rrect(-70, -60, 72, 24, 7);
  c.fillStyle = '#111A15';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = LW_OUT * 0.85;
  c.stroke();
  c.strokeStyle = '#64748B';
  c.setLineDash([3, 3]);
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-66, -37);
  c.lineTo(-2, -37);
  c.stroke();
  c.setLineDash([]);

  // Quai đeo cong ra trước đất
  c.beginPath();
  c.moveTo(-80, -48);
  c.quadraticCurveTo(-104, -12, -88, 12);
  c.strokeStyle = INK;
  c.lineWidth = 7;
  c.lineCap = 'round';
  c.stroke();
  c.strokeStyle = '#2D4034';
  c.lineWidth = 3.5;
  c.stroke();

  // Hộp cứu thương có nắp gập & chốt
  rrect(24, -36, 56, 44, 7);
  c.fillStyle = '#E2E8F0';
  c.fill();
  c.fillStyle = '#F8FAFC';
  c.fillRect(26, -34, 52, 14);
  rrect(24, -36, 56, 44, 7);
  c.strokeStyle = INK;
  c.lineWidth = LW_OUT * 0.9;
  c.stroke();
  c.fillStyle = '#EF4444';
  c.fillRect(47, -26, 10, 24);
  c.fillRect(40, -19, 24, 10);

  // Đèn pin đặt cạnh
  rrect(-4, -8, 48, 16, 5);
  c.fillStyle = '#334155';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = LW_OUT * 0.85;
  c.stroke();
  c.fillStyle = '#FFE88A';
  c.fillRect(38, -5, 6, 10);

  // Hộp cá mòi / lương khô có sọc nhãn
  rrect(64, -8, 34, 22, 5);
  c.fillStyle = '#E5A319';
  c.fill();
  c.fillStyle = '#FFD562';
  c.fillRect(66, -6, 30, 6);
  rrect(64, -8, 34, 22, 5);
  c.stroke();

  // Viền rim trên balo
  c.beginPath();
  c.moveTo(-80, -56);
  c.lineTo(-80, 2);
  c.strokeStyle = rgba(rimCol, 0.72);
  c.lineWidth = 1.8;
  c.lineCap = 'round';
  c.stroke();
};

// 4. Bộ đàm sinh tồn phát sóng tín hiệu đồng tâm tất định
PROP.radio_wave = (e, _t, tl) => {
  const rimCol = T.rim || '#7DD3FC';
  drawPropShadow(0, 48, 42, 9, -6);

  // Vòng sóng radio lan tỏa tất định theo tl
  const antX = 16;
  const antY = -92;
  for (let i = 0; i < 3; i++) {
    const phase = (((tl * 1.15 + i * 0.33) % 1) + 1) % 1;
    const rad = 18 + phase * 95;
    const alpha = clamp((1 - phase) * 0.85, 0, 0.85);
    c.beginPath();
    c.arc(antX, antY, rad, -Math.PI * 0.85, Math.PI * 0.15);
    c.strokeStyle = rgba(e.waveColor || '#7DD3FC', alpha);
    c.lineWidth = 3.0;
    c.lineCap = 'round';
    c.stroke();
  }

  // Ăng-ten có đế cao su & núm xoay đỉnh
  c.beginPath();
  c.moveTo(16, -34);
  c.lineTo(16, -94);
  c.strokeStyle = INK;
  c.lineWidth = 5.4;
  c.lineCap = 'round';
  c.stroke();
  rrect(10, -45, 12, 10, 3);
  c.fillStyle = '#334155';
  c.fill();
  c.lineWidth = 2.2;
  c.stroke();

  // Núm xoay âm lượng / kênh bên cạnh ăng-ten
  rrect(-18, -46, 14, 10, 2);
  c.fillStyle = '#475569';
  c.fill();
  c.stroke();

  // Thân bộ đàm + gờ cao su chống va đập
  rrect(-28, -38, 56, 86, 10);
  c.fillStyle = '#1E2C3A';
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = '#2E4254';
  c.fillRect(-26, -36, 20, 82);
  c.fillStyle = '#0F1821';
  c.fillRect(14, -36, 14, 82);
  c.restore();
  rrect(-28, -38, 56, 86, 10);
  c.strokeStyle = INK;
  c.lineWidth = LW_OUT + 0.2;
  c.stroke();

  // Nút bấm nói PTT bên hông trái
  rrect(-32, -16, 5, 22, 2);
  c.fillStyle = '#F4B41A';
  c.fill();
  c.lineWidth = 2.0;
  c.stroke();

  // Màn hình tần số xanh ngọc có cột sóng
  rrect(-18, -26, 36, 18, 4);
  c.fillStyle = '#0F3D38';
  c.fill();
  c.strokeStyle = '#2DD4BF';
  c.lineWidth = 2.0;
  c.stroke();
  c.fillStyle = '#5EEAD4';
  for (let b = 0; b < 4; b++) {
    c.fillRect(-13 + b * 4, -12 - b * 2, 2.4, 3 + b * 2);
  }

  // Khe loa
  c.strokeStyle = '#64748B';
  c.lineWidth = 2.2;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(-16, 7 + i * 8);
    c.lineTo(16, 7 + i * 8);
    c.stroke();
  }

  // Đèn LED nhấp nháy có halation nhẹ
  const on = Math.sin(tl * 9) > -0.2;
  c.beginPath();
  c.arc(-12, -2, 4.2, 0, TAU);
  c.fillStyle = on ? '#2DD4BF' : '#134E4A';
  c.fill();
  if (on) {
    drawHalation(-12, -2, 11, '#2DD4BF', 0.45);
  }

  // Rim highlight cạnh trái
  c.beginPath();
  c.moveTo(-26, -30);
  c.lineTo(-26, 38);
  c.strokeStyle = rgba(rimCol, 0.7);
  c.lineWidth = 1.8;
  c.stroke();
};

// 5. Bóng đen nguy hiểm rình rập với hào quang halation cảnh báo đỏ (#EF4444)
PROP.danger_shadow = (_e, _t, tl) => {
  const sway = Math.sin(tl * 2.1) * 5;
  const pulse = 0.72 + 0.28 * Math.sin(tl * 4.5);

  drawPropShadow(sway, 32, 64, 12, 0);

  // Hào quang halation đỏ backlit rợn người phía sau bóng đen
  drawHalation(sway, -92, 88, '#EF4444', 0.40 * pulse);

  // Bóng người gù vai ẩn trong bóng tối có viền cổ áo rách
  c.save();
  c.translate(sway, 0);
  c.beginPath();
  c.moveTo(-58, 30);
  c.quadraticCurveTo(-56, -42, -40, -82);
  c.lineTo(-46, -90);
  c.quadraticCurveTo(-28, -104, -18, -110);
  c.quadraticCurveTo(-29, -148, 0, -155);
  c.quadraticCurveTo(29, -148, 18, -110);
  c.quadraticCurveTo(28, -104, 44, -88);
  c.lineTo(39, -78);
  c.quadraticCurveTo(58, -44, 56, 30);
  c.closePath();
  c.fillStyle = '#060B11';
  c.fill();
  c.strokeStyle = rgba('#EF4444', 0.62 * pulse);
  c.lineWidth = 2.8;
  c.lineJoin = 'round';
  c.stroke();

  // Viền rim sáng mảnh đỉnh đầu & vai
  c.beginPath();
  c.moveTo(-20, -138);
  c.quadraticCurveTo(0, -155, 20, -138);
  c.strokeStyle = rgba('#FCA5A5', 0.52 * pulse);
  c.lineWidth = 1.8;
  c.lineCap = 'round';
  c.stroke();

  // Đôi mắt lóe sáng cảnh báo sắc lạnh + quầng nhỏ
  drawHalation(-9, -126, 10, '#EF4444', 0.36 * pulse);
  drawHalation(9, -126, 10, '#EF4444', 0.36 * pulse);
  c.fillStyle = '#EF4444';
  c.beginPath();
  c.ellipse(-9, -126, 4.6, 2.3, 0.18, 0, TAU);
  c.ellipse(9, -126, 4.6, 2.3, -0.18, 0, TAU);
  c.fill();
  c.fillStyle = '#FCA5A5';
  c.beginPath();
  c.arc(-9, -126, 1.3, 0, TAU);
  c.arc(9, -126, 1.3, 0, TAU);
  c.fill();
  c.restore();
};

// 6. Chốt khóa cửa thép nặng (có vết xước kim loại & hiệu ứng đóng/mở)
PROP.door_lock = (e, _t, tl) => {
  const actP = e.actionAt != null ? eo(seg(tl, e.actionAt, e.actionAt + 0.35)) : 1;
  const locked = e.locked !== false ? actP : 1 - actP;
  const slideX = lerp(-26, 22, locked);

  // Đổ bóng nhẹ phía sau cụm chốt
  c.fillStyle = 'rgba(3, 8, 13, 0.42)';
  rrect(-86, -42, 118, 96, 10);
  c.fill();
  rrect(48, -28, 42, 68, 8);
  c.fill();

  // Đế thép gắn cánh cửa với vạt cạnh sáng & vết xước kim loại
  rrect(-90, -48, 118, 96, 10);
  c.fillStyle = '#334155';
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = '#475569';
  c.fillRect(-88, -46, 114, 22);
  c.fillStyle = '#1E293B';
  c.fillRect(-88, 28, 114, 20);
  // Vết xước ma sát do chốt trượt qua lại
  c.strokeStyle = rgba('#CBD5E1', 0.28);
  c.lineWidth = 1.4;
  for (const sy of [-8, -2, 5, 11]) {
    c.beginPath();
    c.moveTo(-54, sy);
    c.lineTo(24, sy);
    c.stroke();
  }
  c.restore();
  rrect(-90, -48, 118, 96, 10);
  c.strokeStyle = INK;
  c.lineWidth = LW_OUT + 0.2;
  c.stroke();

  // Khớp giữ chốt bên khung cửa + hốc tối
  rrect(44, -34, 42, 68, 8);
  c.fillStyle = '#1E293B';
  c.fill();
  c.stroke();
  rrect(49, -16, 18, 32, 4);
  c.fillStyle = '#091017';
  c.fill();

  // Thanh chốt thép trượt ngang có vát sáng & bóng hốc chốt
  rrect(-46 + slideX, -14, 112, 28, 7);
  c.fillStyle = '#CBD5E1';
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = '#F1F5F9';
  c.fillRect(-46 + slideX, -13, 112, 7);
  c.fillStyle = '#94A3B8';
  c.fillRect(-46 + slideX, 3, 112, 11);
  if (locked > 0.35) {
    c.fillStyle = 'rgba(9, 16, 23, 0.36)';
    c.fillRect(42, -14, 6, 28);
  }
  c.restore();
  rrect(-46 + slideX, -14, 112, 28, 7);
  c.strokeStyle = INK;
  c.lineWidth = LW_OUT;
  c.stroke();

  // Tay nắm gạt chốt tròn
  c.beginPath();
  c.arc(-32 + slideX, 0, 13.5, 0, TAU);
  c.fillStyle = locked > 0.5 ? '#2DD4BF' : '#EF4444';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = LW_OUT * 0.85;
  c.stroke();

  // 4 đầu vít thép có rãnh chữ thập
  for (const [vx, vy] of [[-74, -32], [12, -32], [-74, 32], [12, 32]]) {
    c.beginPath();
    c.arc(vx, vy, 5.2, 0, TAU);
    c.fillStyle = '#94A3B8';
    c.fill();
    c.lineWidth = 2.0;
    c.strokeStyle = INK;
    c.stroke();
    c.beginPath();
    c.moveTo(vx - 2.6, vy); c.lineTo(vx + 2.6, vy);
    c.moveTo(vx, vy - 2.6); c.lineTo(vx, vy + 2.6);
    c.lineWidth = 1.4;
    c.stroke();
  }
};

// 7. Pin dự phòng / trạm sạc sinh tồn có thanh đèn báo mức pin
PROP.battery_pack = (e, _t, tl) => {
  const rimCol = T.rim || '#7DD3FC';
  const level = clamp(e.level ?? 0.35, 0, 1);
  const low = level <= 0.25;
  const blink = !low || Math.sin(tl * 10) > -0.2;

  drawPropShadow(0, 48, 74, 12, -10);

  // Quai xách trên đỉnh trạm pin có đệm cao su
  c.beginPath();
  c.moveTo(-36, -42);
  c.lineTo(-28, -62);
  c.lineTo(28, -62);
  c.lineTo(36, -42);
  c.strokeStyle = INK;
  c.lineWidth = 9;
  c.lineJoin = 'round';
  c.stroke();
  c.strokeStyle = '#475569';
  c.lineWidth = 4.6;
  c.stroke();

  // Vỏ máy chắc chắn màu xám thép & viền nhấn vàng nghệ
  rrect(-72, -44, 144, 88, 12);
  c.fillStyle = '#1E293B';
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = '#F4B41A';
  c.fillRect(-72, -44, 144, 16);
  c.fillStyle = '#FFD562';
  c.fillRect(-72, -44, 144, 5);
  c.fillStyle = '#0F172A';
  c.fillRect(46, -28, 26, 72);
  c.restore();
  rrect(-72, -44, 144, 88, 12);
  c.strokeStyle = INK;
  c.lineWidth = LW_OUT + 0.2;
  c.stroke();

  // Khe tản nhiệt bên hông phải
  c.strokeStyle = '#475569';
  c.lineWidth = 2.0;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(52, -12 + i * 9);
    c.lineTo(64, -12 + i * 9);
    c.stroke();
  }

  // Màn hình đèn LED 5 vạch mức pin
  rrect(-56, -14, 102, 36, 7);
  c.fillStyle = '#091017';
  c.fill();
  c.strokeStyle = '#475569';
  c.lineWidth = 2.0;
  c.stroke();

  const litBars = Math.max(1, Math.round(level * 5));
  const barCol = low ? '#EF4444' : level < 0.55 ? '#F4B41A' : '#2DD4BF';
  for (let i = 0; i < 5; i++) {
    const active = i < litBars && blink;
    const bx = -48 + i * 18;
    c.fillStyle = active ? barCol : '#1E293B';
    rrect(bx, -6, 13, 20, 3);
    c.fill();
    if (active) {
      drawHalation(bx + 6.5, 4, 10, barCol, 0.25);
    }
  }

  // Cổng USB/AC phụ bên dưới màn hình
  for (const px of [-46, -26]) {
    rrect(px, 28, 12, 7, 2);
    c.fillStyle = '#091017';
    c.fill();
    c.strokeStyle = '#64748B';
    c.lineWidth = 1.4;
    c.stroke();
  }

  // Viền rim cạnh trái
  c.beginPath();
  c.moveTo(-70, -34);
  c.lineTo(-70, 32);
  c.strokeStyle = rgba(rimCol, 0.65);
  c.lineWidth = 1.8;
  c.stroke();
};

// 8. Bồn nước Inox sân thượng Việt Nam (mối hàn nổi, van ống & phản sáng thép)
PROP.inox_tank = () => {
  const rimCol = T.rim || '#7DD3FC';
  const w = 190;
  const h = 96;
  const x = -w * 0.5;
  const y = -h - 36;
  const r = h * 0.48;

  drawPropShadow(0, 12, 92, 13, -12);

  // Giá đỡ chân thép hộp chữ A + giằng ngang
  c.strokeStyle = INK;
  c.lineWidth = 5.6;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x + w * 0.20, y + h * 0.85);
  c.lineTo(x + w * 0.13, 10);
  c.moveTo(x + w * 0.80, y + h * 0.85);
  c.lineTo(x + w * 0.87, 10);
  c.moveTo(x + w * 0.15, -14);
  c.lineTo(x + w * 0.85, -14);
  c.moveTo(x + w * 0.25, y + h * 0.85);
  c.lineTo(x + w * 0.18, -14);
  c.moveTo(x + w * 0.75, y + h * 0.85);
  c.lineTo(x + w * 0.82, -14);
  c.stroke();

  c.strokeStyle = '#64748B';
  c.lineWidth = 2.0;
  c.beginPath();
  c.moveTo(x + w * 0.20, y + h * 0.85);
  c.lineTo(x + w * 0.13, 10);
  c.moveTo(x + w * 0.80, y + h * 0.85);
  c.lineTo(x + w * 0.87, 10);
  c.stroke();

  // Đầu ống xả & van khóa hông phải
  c.beginPath();
  c.moveTo(x + w - 4, y + h * 0.68);
  c.lineTo(x + w + 16, y + h * 0.68);
  c.lineTo(x + w + 16, y + h * 0.92);
  c.strokeStyle = INK;
  c.lineWidth = 5.0;
  c.lineJoin = 'round';
  c.stroke();
  c.strokeStyle = '#94A3B8';
  c.lineWidth = 2.2;
  c.stroke();

  // Tay vặn van khóa màu đỏ-cam
  c.beginPath();
  c.moveTo(x + w + 8, y + h * 0.56);
  c.lineTo(x + w + 8, y + h * 0.68);
  c.moveTo(x + w + 2, y + h * 0.56);
  c.lineTo(x + w + 14, y + h * 0.56);
  c.strokeStyle = '#EF4444';
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.stroke();

  // Thân bồn trụ ngang thép không gỉ
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#E4EDF5');
  g.addColorStop(0.26, '#B8CBDA');
  g.addColorStop(0.65, '#7890A4');
  g.addColorStop(1, '#495D6E');
  rrect(x, y, w, h, r);
  c.fillStyle = g;
  c.fill();

  c.save();
  c.clip();
  // Dải phản sáng bầu trời dọc thân inox
  c.fillStyle = 'rgba(255, 255, 255, 0.42)';
  c.fillRect(x + r * 0.35, y + 11, w - r * 0.7, 13);
  c.fillStyle = 'rgba(255, 255, 255, 0.18)';
  c.fillRect(x + r * 0.35, y + 29, w - r * 0.7, 5);

  // 3 gân tăng cứng & mối hàn dọc thân bồn
  for (const frac of [0.30, 0.50, 0.70]) {
    const sx = x + w * frac;
    c.strokeStyle = rgba(INK, 0.38);
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(sx, y);
    c.lineTo(sx, y + h);
    c.stroke();
    c.strokeStyle = rgba('#FFFFFF', 0.35);
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(sx + 2.2, y + 4);
    c.lineTo(sx + 2.2, y + h - 6);
    c.stroke();
  }
  c.restore();

  rrect(x, y, w, h, r);
  c.strokeStyle = INK;
  c.lineWidth = LW_OUT + 0.2;
  c.stroke();

  // Viền rim sáng đỉnh bồn
  c.beginPath();
  c.moveTo(x + r * 0.5, y + 2);
  c.lineTo(x + w - r * 0.5, y + 2);
  c.strokeStyle = rgba(rimCol, 0.72);
  c.lineWidth = 1.8;
  c.lineCap = 'round';
  c.stroke();

  // Nắp đỉnh bồn có bản lề & chốt gài
  rrect(-16, y - 11, 32, 13, 4);
  c.fillStyle = '#94A3B8';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = LW_OUT * 0.9;
  c.stroke();
  c.fillStyle = '#E2E8F0';
  c.fillRect(-12, y - 9, 24, 3);
};

// Đăng ký top-level E.prop để vẽ mọi đạo cụ đã đăng ký trong PROP
E.prop = (e, t, tl, sh) => {
  const fn = e.kind && PROP[e.kind];
  if (!fn) return;
  const x = (e.x ?? W * 0.5 / K) * K;
  const y = (e.y ?? H * 0.72 / K) * K;
  const s = (e.s ?? 1) * K;
  const flip = e.flip || e.facing === -1 ? -1 : 1;

  c.save();
  c.translate(x, y);
  if (e.rot) c.rotate(e.rot);
  c.scale(flip * s, s);
  fn(e, t, tl, sh);
  c.restore();
};
