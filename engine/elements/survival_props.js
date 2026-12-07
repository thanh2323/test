// Kho 8 đạo cụ sinh tồn bản địa Việt Nam (PROP registry + E.prop) chuẩn Hybrid 1+3
import {
  W, H, K, c, TAU, clamp, lerp, seg, eo,
  T, E, PROP, rrect, rgba,
} from '../core/ctx.js';

const INK = '#091017';

function drawBottle(x, y, w, h, fillRatio = 0.72) {
  c.save();
  c.translate(x, y);
  // Thân bình nhựa trong ánh xanh
  rrect(-w * 0.5, -h, w, h, 10);
  c.fillStyle = '#D6F0FD';
  c.fill();

  // Mực nước xanh bên trong
  const wh = h * clamp(fillRatio, 0.1, 0.92);
  c.save();
  c.clip();
  c.fillStyle = '#38BDF8';
  c.fillRect(-w * 0.5, -wh, w, wh + 4);
  c.fillStyle = '#7DD3FC';
  c.fillRect(-w * 0.5, -wh, w, 6);
  // Dải phản sáng dọc thân bình
  c.fillStyle = 'rgba(255,255,255,0.42)';
  c.fillRect(-w * 0.36, -h + 6, w * 0.16, h - 12);
  c.restore();

  rrect(-w * 0.5, -h, w, h, 10);
  c.strokeStyle = INK;
  c.lineWidth = 4;
  c.stroke();

  // Quai xách nhỏ bên hông bình lớn
  if (w >= 46) {
    c.beginPath();
    c.arc(w * 0.5, -h * 0.62, 11, -Math.PI * 0.45, Math.PI * 0.45);
    c.strokeStyle = INK;
    c.lineWidth = 4;
    c.stroke();
  }

  // Nắp vặn xanh đậm
  rrect(-w * 0.22, -h - 13, w * 0.44, 14, 4);
  c.fillStyle = '#0284C7';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3.5;
  c.stroke();
  c.restore();
}

// 1. Cặp bình/can nước sinh tồn (khớp ảnh chuẩn sân thượng hybrid-1-3-ngay.png)
PROP.water_jugs = (e, _t, _tl) => {
  // Bóng tiếp đất
  c.beginPath();
  c.ellipse(6, 4, 68, 12, 0, 0, TAU);
  c.fillStyle = 'rgba(4,9,14,0.42)';
  c.fill();

  drawBottle(-24, 0, 52, 82, e.level ?? 0.78);
  drawBottle(36, 2, 38, 62, e.level2 ?? 0.65);
};

// 2. Tấm bạt xanh hứng nước mưa có vũng nước giữa & 4 viên gạch chặn góc
PROP.rain_tarp = (_e, _t, tl) => {
  c.save();
  // Tấm bạt xanh dương nghiêng phối cảnh
  c.beginPath();
  c.moveTo(-125, -42);
  c.lineTo(138, -28);
  c.lineTo(118, 46);
  c.lineTo(-142, 30);
  c.closePath();
  const g = c.createLinearGradient(0, -44, 0, 48);
  g.addColorStop(0, '#2094D4');
  g.addColorStop(1, '#126596');
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 4.5;
  c.lineJoin = 'round';
  c.stroke();

  // Vũng nước mưa đọng giữa bạt + gợn sóng nhẹ
  const rip = Math.sin(tl * 2.8) * 3;
  c.beginPath();
  c.ellipse(-4, 4, 72 + rip, 20 + rip * 0.25, 0.06, 0, TAU);
  c.fillStyle = '#58C4F6';
  c.fill();
  c.beginPath();
  c.ellipse(-8, 2, 46, 10, 0.06, 0, TAU);
  c.fillStyle = rgba('#E0F2FE', 0.55);
  c.fill();

  // 4 cục gạch đỏ/xám chèn góc giữ bạt khỏi bay gió
  for (const [bx, by] of [[-116, -34], [126, -22], [108, 36], [-130, 22]]) {
    rrect(bx - 12, by - 7, 24, 14, 3);
    c.fillStyle = '#8C4332';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.stroke();
  }
  c.restore();
};

// 3. Balo sinh tồn xanh rêu mở nắp cùng cuộn thảm cam & đồ nghề kiểm kê
PROP.backpack_open = () => {
  // Bóng nền
  c.beginPath();
  c.ellipse(0, 14, 105, 18, 0, 0, TAU);
  c.fillStyle = 'rgba(4,9,14,0.45)';
  c.fill();

  // Cuộn thảm cam đất bên cạnh
  rrect(-92, -92, 82, 28, 12);
  c.fillStyle = '#C8502C';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 4.2;
  c.stroke();

  // Thân balo mở nắp xanh rêu (#2D4034)
  rrect(-82, -68, 96, 82, 14);
  c.fillStyle = '#2D4034';
  c.fill();
  c.fillStyle = '#3F5A49';
  c.fillRect(-74, -62, 26, 70);
  rrect(-82, -68, 96, 82, 14);
  c.strokeStyle = INK;
  c.lineWidth = 4.4;
  c.stroke();

  // Miệng balo tối mở ra
  rrect(-70, -60, 72, 24, 7);
  c.fillStyle = '#111A15';
  c.fill();
  c.stroke();

  // Đồ sinh tồn bày ra phía trước: đèn pin, hộp cứu thương, đồ hộp
  // Hộp cứu thương
  rrect(24, -36, 56, 44, 7);
  c.fillStyle = '#F1F5F9';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3.8;
  c.stroke();
  c.fillStyle = '#EF4444';
  c.fillRect(47, -26, 10, 24);
  c.fillRect(40, -19, 24, 10);

  // Đèn pin đặt cạnh
  rrect(-4, -8, 48, 16, 5);
  c.fillStyle = '#334155';
  c.fill();
  c.stroke();
  c.fillStyle = '#FFE88A';
  c.fillRect(38, -5, 6, 10);

  // Hộp cá mòi / lương khô
  rrect(64, -8, 34, 22, 5);
  c.fillStyle = '#E5A319';
  c.fill();
  c.stroke();
};

// 4. Bộ đàm sinh tồn phát sóng tín hiệu đồng tâm tất định
PROP.radio_wave = (e, _t, tl) => {
  // Vòng sóng radio lan tỏa tất định theo tl
  const antX = 16;
  const antY = -88;
  for (let i = 0; i < 3; i++) {
    const phase = (tl * 1.15 + i * 0.33) % 1;
    const rad = 18 + phase * 95;
    const alpha = clamp((1 - phase) * 0.85, 0, 0.85);
    c.beginPath();
    c.arc(antX, antY, rad, -Math.PI * 0.85, Math.PI * 0.15);
    c.strokeStyle = rgba(e.waveColor || '#7DD3FC', alpha);
    c.lineWidth = 3.5;
    c.lineCap = 'round';
    c.stroke();
  }

  // Ăng-ten
  c.beginPath();
  c.moveTo(16, -34);
  c.lineTo(16, -90);
  c.strokeStyle = INK;
  c.lineWidth = 6;
  c.lineCap = 'round';
  c.stroke();

  // Thân bộ đàm
  rrect(-28, -38, 56, 86, 10);
  c.fillStyle = '#1E2C3A';
  c.fill();
  c.fillStyle = '#2E4254';
  c.fillRect(-24, -34, 18, 78);
  rrect(-28, -38, 56, 86, 10);
  c.strokeStyle = INK;
  c.lineWidth = 4.4;
  c.stroke();

  // Màn hình tần số xanh ngọc
  rrect(-18, -26, 36, 18, 4);
  c.fillStyle = '#0F3D38';
  c.fill();
  c.strokeStyle = '#2DD4BF';
  c.lineWidth = 2.4;
  c.stroke();

  // Khe loa
  c.strokeStyle = '#64748B';
  c.lineWidth = 2.8;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(-16, 6 + i * 8);
    c.lineTo(16, 6 + i * 8);
    c.stroke();
  }

  // Đèn LED nhấp nháy
  const on = Math.sin(tl * 9) > -0.2;
  c.beginPath();
  c.arc(-12, -3, 4.5, 0, TAU);
  c.fillStyle = on ? '#2DD4BF' : '#134E4A';
  c.fill();
};

// 5. Bóng đen nguy hiểm rình rập với hào quang cảnh báo đỏ (#EF4444)
PROP.danger_shadow = (_e, _t, tl) => {
  const sway = Math.sin(tl * 2.1) * 5;
  const pulse = 0.72 + 0.28 * Math.sin(tl * 4.5);

  // Hào quang cảnh báo đỏ phía sau bóng đen
  const rg = c.createRadialGradient(sway, -80, 12, sway, -80, 130);
  rg.addColorStop(0, rgba('#EF4444', 0.42 * pulse));
  rg.addColorStop(0.55, rgba('#EF4444', 0.14 * pulse));
  rg.addColorStop(1, 'rgba(239,68,68,0)');
  c.save();
  c.globalCompositeOperation = 'screen';
  c.fillStyle = rg;
  c.beginPath();
  c.arc(sway, -80, 130, 0, TAU);
  c.fill();
  c.restore();

  // Bóng người đe dọa ẩn trong bóng tối
  c.save();
  c.translate(sway, 0);
  c.beginPath();
  c.moveTo(-58, 30);
  c.quadraticCurveTo(-56, -54, -36, -86);
  c.quadraticCurveTo(-24, -104, -18, -110);
  c.quadraticCurveTo(-28, -148, 0, -154);
  c.quadraticCurveTo(28, -148, 18, -110);
  c.quadraticCurveTo(24, -104, 38, -84);
  c.quadraticCurveTo(58, -50, 56, 30);
  c.closePath();
  c.fillStyle = '#070C12';
  c.fill();
  c.strokeStyle = rgba('#EF4444', 0.55 * pulse);
  c.lineWidth = 3;
  c.stroke();

  // Đôi mắt lóe sáng cảnh báo nhỏ sắc lạnh
  c.fillStyle = '#EF4444';
  c.beginPath();
  c.ellipse(-9, -126, 4.5, 2.5, 0.15, 0, TAU);
  c.ellipse(9, -126, 4.5, 2.5, -0.15, 0, TAU);
  c.fill();
  c.restore();
};

// 6. Chốt khóa cửa thép nặng (có hiệu ứng đóng/mở theo e.locked hoặc e.actionAt)
PROP.door_lock = (e, _t, tl) => {
  const actP = e.actionAt != null ? eo(seg(tl, e.actionAt, e.actionAt + 0.35)) : 1;
  const locked = e.locked !== false ? actP : 1 - actP;
  const slideX = lerp(-26, 22, locked);

  // Đế thép gắn cánh cửa
  rrect(-90, -48, 118, 96, 10);
  c.fillStyle = '#334155';
  c.fill();
  c.fillStyle = '#475569';
  c.fillRect(-84, -42, 106, 20);
  rrect(-90, -48, 118, 96, 10);
  c.strokeStyle = INK;
  c.lineWidth = 4.4;
  c.stroke();

  // Khớp giữ chốt bên khung cửa
  rrect(44, -34, 42, 68, 8);
  c.fillStyle = '#1E293B';
  c.fill();
  c.stroke();

  // Thanh chốt thép trượt ngang
  rrect(-46 + slideX, -14, 112, 28, 7);
  c.fillStyle = '#CBD5E1';
  c.fill();
  c.fillStyle = '#94A3B8';
  c.fillRect(-46 + slideX, 2, 112, 12);
  rrect(-46 + slideX, -14, 112, 28, 7);
  c.strokeStyle = INK;
  c.lineWidth = 4;
  c.stroke();

  // Tay nắm gạt chốt tròn
  c.beginPath();
  c.arc(-32 + slideX, 0, 14, 0, TAU);
  c.fillStyle = locked > 0.5 ? '#2DD4BF' : '#EF4444';
  c.fill();
  c.stroke();

  // 4 đầu vít thép
  for (const [vx, vy] of [[-74, -32], [12, -32], [-74, 32], [12, 32]]) {
    c.beginPath();
    c.arc(vx, vy, 5, 0, TAU);
    c.fillStyle = '#94A3B8';
    c.fill();
    c.lineWidth = 2.4;
    c.stroke();
  }
};

// 7. Pin dự phòng / trạm sạc sinh tồn có thanh đèn báo mức pin
PROP.battery_pack = (e, _t, tl) => {
  const level = clamp(e.level ?? 0.35, 0, 1);
  const low = level <= 0.25;
  const blink = !low || Math.sin(tl * 10) > -0.2;

  // Bóng tiếp đất
  c.beginPath();
  c.ellipse(0, 48, 74, 12, 0, 0, TAU);
  c.fillStyle = 'rgba(4,9,14,0.42)';
  c.fill();

  // Quai xách trên đỉnh trạm pin
  c.beginPath();
  c.moveTo(-36, -42);
  c.lineTo(-28, -62);
  c.lineTo(28, -62);
  c.lineTo(36, -42);
  c.strokeStyle = INK;
  c.lineWidth = 10;
  c.lineJoin = 'round';
  c.stroke();
  c.strokeStyle = '#475569';
  c.lineWidth = 5;
  c.stroke();

  // Vỏ máy chắc chắn màu xám thép & viền nhấn vàng nghệ
  rrect(-72, -44, 144, 88, 12);
  c.fillStyle = '#1E293B';
  c.fill();
  c.fillStyle = '#F4B41A';
  c.fillRect(-72, -44, 144, 16);
  rrect(-72, -44, 144, 88, 12);
  c.strokeStyle = INK;
  c.lineWidth = 4.4;
  c.stroke();

  // Màn hình đèn LED 5 vạch mức pin
  rrect(-54, -14, 108, 36, 7);
  c.fillStyle = '#091017';
  c.fill();
  c.strokeStyle = '#475569';
  c.lineWidth = 2.4;
  c.stroke();

  const litBars = Math.max(1, Math.round(level * 5));
  for (let i = 0; i < 5; i++) {
    const active = i < litBars && blink;
    c.fillStyle = active ? (low ? '#EF4444' : level < 0.55 ? '#F4B41A' : '#2DD4BF') : '#1E293B';
    rrect(-46 + i * 19, -6, 14, 20, 3);
    c.fill();
  }
};

// 8. Bồn nước Inox sân thượng Việt Nam (prop độc lập có thể đặt ở bất kỳ shot nào)
PROP.inox_tank = () => {
  const w = 190;
  const h = 96;
  const x = -w * 0.5;
  const y = -h - 36;
  const r = h * 0.48;

  // Bóng tiếp đất
  c.beginPath();
  c.ellipse(0, 12, 92, 13, 0, 0, TAU);
  c.fillStyle = 'rgba(4,9,14,0.42)';
  c.fill();

  // Giá đỡ chân thép hộp
  c.strokeStyle = INK;
  c.lineWidth = 6;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x + w * 0.20, y + h * 0.85);
  c.lineTo(x + w * 0.14, 10);
  c.moveTo(x + w * 0.80, y + h * 0.85);
  c.lineTo(x + w * 0.86, 10);
  c.moveTo(x + w * 0.16, -14);
  c.lineTo(x + w * 0.84, -14);
  c.stroke();

  // Thân bồn trụ ngang thép không gỉ
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#DCE6EF');
  g.addColorStop(0.28, '#B0C4D4');
  g.addColorStop(0.68, '#7A92A6');
  g.addColorStop(1, '#4E6273');
  rrect(x, y, w, h, r);
  c.fillStyle = g;
  c.fill();

  c.save();
  c.clip();
  c.fillStyle = 'rgba(255,255,255,0.36)';
  c.fillRect(x + r * 0.4, y + 12, w - r * 0.8, 16);
  c.strokeStyle = rgba(INK, 0.3);
  c.lineWidth = 2.5;
  for (const frac of [0.32, 0.5, 0.68]) {
    c.beginPath();
    c.moveTo(x + w * frac, y);
    c.lineTo(x + w * frac, y + h);
    c.stroke();
  }
  c.restore();

  rrect(x, y, w, h, r);
  c.strokeStyle = INK;
  c.lineWidth = 4.6;
  c.stroke();

  // Nắp đỉnh bồn
  rrect(-14, y - 10, 28, 12, 4);
  c.fillStyle = '#94A3B8';
  c.fill();
  c.stroke();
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
