// Nhân vật đại diện thương hiệu Anh Áo Vàng — Graphic Novel / Cel-Shaded Survival Craft
import {
  W, H, K, c, TAU, clamp, lerp, seg, eo,
  T, E, rrect, rgba,
} from '../core/ctx.js';
import { drawFlashlightBeam, drawDustCone, drawHalation } from '../look/atmosphere.js';

const INK = '#091017';
const INK_FOLD = '#5C3B07';
const INK_SKIN = '#7B4D33';
const PARKA_MID = '#E5A319';
const PARKA_HI = '#FFD562';
const PARKA_SH = '#B97B0C';
const PARKA_DEEP = '#7B4F06';
const PACK_BASE = '#2D4034';
const PACK_HI = '#3F5A49';
const PACK_SH = '#1B2820';
const ROLL_BASE = '#C8502C';
const ROLL_HI = '#E36B44';
const ROLL_SH = '#8E3317';
const SKIN_BASE = '#D99E76';
const SKIN_SH = '#BD8059';
const SKIN_HI = '#EDBC9A';
const HAIR_COL = '#121B26';
const HAIR_SHEEN = '#263950';
const PANTS_BASE = '#26313E';
const PANTS_HI = '#364556';
const PANTS_SH = '#17202A';
const BOOT_BASE = '#4B3222';
const BOOT_HI = '#62422E';
const BOOT_SOLE = '#251810';

function isBlinking(tl, blinkAt) {
  if (Array.isArray(blinkAt)) {
    for (const bt of blinkAt) {
      if (tl >= bt && tl <= bt + 0.16) return true;
    }
  }
  const cycle = ((tl % 3.6) + 3.6) % 3.6;
  return cycle > 3.42 && cycle < 3.56;
}

/**
 * Tự động suy dẫn hoặc đọc cấu hình ánh sáng động cho nhân vật theo bối cảnh & vật cầm tay.
 */
function resolveHeroLight(e, hold, rimCol) {
  const cfg = e.light && typeof e.light === 'object' ? e.light : {};
  const hasBeam = hold === 'flashlight' && e.beam !== false;
  const isNight = T.time === 'night';
  const isDusk = T.time === 'dusk';

  const ambientTint = cfg.ambientTint !== undefined
    ? cfg.ambientTint
    : isNight
      ? 'rgba(8, 22, 38, 0.18)'
      : isDusk
        ? 'rgba(20, 32, 54, 0.10)'
        : null;

  let bounceColor = cfg.bounceColor || null;
  let bounceStrength = cfg.bounceStrength;

  if (bounceColor) {
    bounceStrength = clamp(bounceStrength ?? 0.55, 0, 1);
  } else if (hasBeam) {
    bounceColor = e.beamColor || '#FFD058';
    bounceStrength = clamp(bounceStrength ?? (T.time === 'day' ? 0.28 : 0.62), 0, 1);
  } else if (T.time === 'day' || isDusk) {
    bounceColor = rimCol || T.rim || '#FFE099';
    bounceStrength = clamp(bounceStrength ?? (T.time === 'day' ? 0.26 : 0.20), 0, 1);
  } else {
    bounceColor = rimCol || T.rim || '#7DD3FC';
    bounceStrength = clamp(bounceStrength ?? 0.06, 0, 1);
  }

  const shadowDir = cfg.shadowDir ?? (T.time === 'day' ? -0.58 : hasBeam ? -0.78 : -0.42);
  return { ambientTint, bounceColor, bounceStrength, shadowDir, hasBeam };
}

/**
 * Phủ ánh sáng phản xạ mặt trước (bounce light) được clip gọn vào vùng hình học hiện tại.
 */
function fillFrontBounceGradient(x0, y0, x1, y1, light, mul = 1) {
  const str = clamp((light?.bounceStrength ?? 0) * mul, 0, 1);
  if (str <= 0.01 || !light?.bounceColor) return;

  c.save();
  c.globalCompositeOperation = 'screen';
  const g = c.createLinearGradient(x1, 0, x0, 0);
  g.addColorStop(0, rgba(light.bounceColor, clamp(str * 0.92, 0, 0.94)));
  g.addColorStop(0.5, rgba(light.bounceColor, clamp(str * 0.46, 0, 0.62)));
  g.addColorStop(1, rgba(light.bounceColor, 0));
  c.fillStyle = g;
  const minX = Math.min(x0, x1) - 18;
  const minY = Math.min(y0, y1) - 18;
  const w = Math.abs(x1 - x0) + 36;
  const h = Math.abs(y1 - y0) + 36;
  c.fillRect(minX, minY, w, h);
  c.restore();
}

function strokePoly(pts, fill, lw = 4.4, strokeCol = INK) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (lw > 0) {
    c.strokeStyle = strokeCol;
    c.lineWidth = lw;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.stroke();
  }
}

function drawGroundShadow(light, isCrouch) {
  const dir = light?.shadowDir ?? -0.5;
  const rxBase = isCrouch ? 64 : 52;

  // Bóng đổ hướng theo nguồn sáng
  c.save();
  const castX = dir * 42;
  const castRx = rxBase * (1 + Math.abs(dir) * 0.32);
  const gCast = c.createRadialGradient(castX, 4, 4, castX, 4, castRx);
  gCast.addColorStop(0, 'rgba(3, 8, 13, 0.42)');
  gCast.addColorStop(0.6, 'rgba(3, 8, 13, 0.18)');
  gCast.addColorStop(1, 'rgba(3, 8, 13, 0)');
  c.translate(castX, 4);
  c.scale(1, 0.24);
  c.fillStyle = gCast;
  c.beginPath();
  c.arc(0, 0, castRx, 0, TAU);
  c.fill();
  c.restore();

  // Bóng tiếp xúc chân đậm sát mặt đất
  c.beginPath();
  c.ellipse(isCrouch ? 6 : 2, 3, isCrouch ? 58 : 48, 10.5, 0, 0, TAU);
  c.fillStyle = 'rgba(3, 7, 12, 0.56)';
  c.fill();
}

function traceBedrollPath() {
  c.beginPath();
  c.moveTo(-64, -280);
  c.quadraticCurveTo(-42, -283, -18, -279);
  c.quadraticCurveTo(-11, -267, -18, -255);
  c.quadraticCurveTo(-42, -253, -64, -255);
  c.quadraticCurveTo(-72, -267, -64, -280);
  c.closePath();
}

function traceBackpackPath() {
  c.beginPath();
  c.moveTo(-62, -256);
  c.quadraticCurveTo(-38, -258, -16, -254);
  c.quadraticCurveTo(-13, -196, -16, -142);
  c.quadraticCurveTo(-40, -137, -62, -142);
  c.quadraticCurveTo(-70, -198, -62, -256);
  c.closePath();
}

function drawBackpack(rimCol, light, scaleStroke = 1) {
  const lw = 4.3 * scaleStroke;
  const inLw = 2.4 * scaleStroke;

  c.save();

  // 1. Cuộn thảm cam đất (#C8502C) với 3 mảng khối + nếp cuộn
  traceBedrollPath();
  c.fillStyle = ROLL_BASE;
  c.fill();

  c.save();
  traceBedrollPath();
  c.clip();
  c.fillStyle = ROLL_HI;
  c.fillRect(-72, -284, 62, 10);
  c.fillStyle = ROLL_SH;
  c.fillRect(-72, -263, 62, 11);
  if (light?.ambientTint) {
    c.fillStyle = light.ambientTint;
    c.fillRect(-72, -262, 32, 12);
  }
  // Nếp nhăn vải thảm
  c.strokeStyle = rgba('#5C1D0B', 0.45);
  c.lineWidth = 1.8 * scaleStroke;
  for (const rx of [-54, -36, -24]) {
    c.beginPath();
    c.moveTo(rx, -279);
    c.quadraticCurveTo(rx - 3, -267, rx, -255);
    c.stroke();
  }
  c.restore();

  traceBedrollPath();
  c.strokeStyle = INK;
  c.lineWidth = lw;
  c.stroke();

  // Mặt cắt xoắn ốc đầu cuộn thảm bên trái
  c.beginPath();
  c.ellipse(-64, -267.5, 6.2, 11.5, 0, 0, TAU);
  c.fillStyle = ROLL_SH;
  c.fill();
  c.lineWidth = inLw;
  c.strokeStyle = INK;
  c.stroke();

  c.beginPath();
  for (let a = 0; a <= Math.PI * 3.6; a += 0.32) {
    const rFrac = a / (Math.PI * 3.6);
    const sx = -64 + Math.cos(a) * 4.4 * rFrac;
    const sy = -267.5 + Math.sin(a) * 8.2 * rFrac;
    if (a === 0) c.moveTo(sx, sy);
    else c.lineTo(sx, sy);
  }
  c.strokeStyle = '#4B190A';
  c.lineWidth = 1.6 * scaleStroke;
  c.stroke();

  // Viền rim trên đỉnh cuộn thảm
  c.beginPath();
  c.moveTo(-61, -279.5);
  c.quadraticCurveTo(-40, -281.5, -21, -278);
  c.strokeStyle = rimCol;
  c.lineWidth = 2.4 * scaleStroke;
  c.lineCap = 'round';
  c.stroke();

  // 2. Thân balo sinh tồn xanh rêu (#2D4034) có nắp gập, túi hông & khóa kim loại
  traceBackpackPath();
  c.fillStyle = PACK_BASE;
  c.fill();

  c.save();
  traceBackpackPath();
  c.clip();
  // Mảng highlight và mảng tối theo khối
  c.fillStyle = PACK_HI;
  c.fillRect(-58, -254, 18, 114);
  c.fillStyle = PACK_SH;
  c.fillRect(-30, -254, 18, 114);
  if (light?.ambientTint) {
    c.fillStyle = light.ambientTint;
    c.fillRect(-72, -258, 22, 122);
  }

  // Nắp trên balo gập phủ xuống
  c.beginPath();
  c.moveTo(-68, -256);
  c.lineTo(-14, -256);
  c.lineTo(-14, -226);
  c.quadraticCurveTo(-42, -221, -68, -229);
  c.closePath();
  c.fillStyle = PACK_BASE;
  c.fill();
  c.fillStyle = rgba(PACK_HI, 0.6);
  c.fillRect(-56, -254, 18, 26);
  c.strokeStyle = INK;
  c.lineWidth = inLw;
  c.stroke();

  // Đường bóng dưới nắp balo
  c.beginPath();
  c.moveTo(-66, -225);
  c.quadraticCurveTo(-42, -217, -15, -223);
  c.strokeStyle = rgba('#091017', 0.45);
  c.lineWidth = 3 * scaleStroke;
  c.stroke();

  // Ngăn túi phụ dưới hông có khóa kéo
  rrect(-64, -190, 38, 42, 8);
  c.fillStyle = PACK_SH;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = inLw;
  c.stroke();
  c.beginPath();
  c.moveTo(-60, -177);
  c.lineTo(-30, -177);
  c.strokeStyle = '#64748B';
  c.lineWidth = 2.0 * scaleStroke;
  c.stroke();
  c.restore();

  traceBackpackPath();
  c.strokeStyle = INK;
  c.lineWidth = lw;
  c.stroke();

  // Dây đai nén kép cột cuộn thảm & khóa bấm
  for (const bx of [-51, -31]) {
    c.strokeStyle = INK;
    c.lineWidth = 3.2 * scaleStroke;
    c.beginPath();
    c.moveTo(bx, -281);
    c.lineTo(bx, -224);
    c.stroke();

    rrect(bx - 3.6, -242, 7.2, 8, 2);
    c.fillStyle = '#64748B';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1.8 * scaleStroke;
    c.stroke();
  }

  // Viền sáng ngược dọc sống lưng balo
  c.beginPath();
  c.moveTo(-64.5, -248);
  c.quadraticCurveTo(-67, -198, -62.5, -149);
  c.strokeStyle = rimCol;
  c.lineWidth = 2.6 * scaleStroke;
  c.lineCap = 'round';
  c.stroke();

  c.restore();
}

function drawLeg(hipX, hipY, footX, footY, isBack, rimCol, light, crouchAmt = 0) {
  const kneeX = lerp(hipX, footX, 0.50) + (isBack ? -4 + crouchAmt * 16 : 12 + crouchAmt * 22);
  const kneeY = lerp(hipY, footY, 0.48) - crouchAmt * 4;
  const thighW = 15.5;
  const kneeW = 13;
  const ankleW = 10.5;
  const ankleY = footY - 19;

  const tracePantPath = () => {
    c.beginPath();
    c.moveTo(hipX - thighW, hipY);
    c.lineTo(hipX + thighW, hipY);
    c.quadraticCurveTo(lerp(hipX, kneeX, 0.55) + thighW, lerp(hipY, kneeY, 0.5), kneeX + kneeW + 2, kneeY);
    c.quadraticCurveTo(lerp(kneeX, footX, 0.55) + kneeW, lerp(kneeY, ankleY, 0.5), footX + ankleW, ankleY);
    c.lineTo(footX - ankleW, ankleY);
    c.quadraticCurveTo(lerp(kneeX, footX, 0.55) - kneeW - 1, lerp(kneeY, ankleY, 0.5), kneeX - kneeW - 1, kneeY);
    c.quadraticCurveTo(lerp(hipX, kneeX, 0.55) - thighW, lerp(hipY, kneeY, 0.5), hipX - thighW, hipY);
    c.closePath();
  };

  tracePantPath();
  c.fillStyle = isBack ? PANTS_SH : PANTS_BASE;
  c.fill();

  // Cel-shading & túi hộp đùi + nếp nhăn đầu gối
  c.save();
  tracePantPath();
  c.clip();

  if (!isBack) {
    // Mảng tối cạnh sau ống quần
    c.fillStyle = PANTS_SH;
    c.beginPath();
    c.moveTo(hipX - thighW - 4, hipY);
    c.lineTo(hipX - 2, hipY);
    c.lineTo(kneeX - 3, kneeY);
    c.lineTo(footX - 2, ankleY);
    c.lineTo(footX - ankleW - 6, ankleY);
    c.closePath();
    c.fill();

    // Mảng sáng đầu gối & mặt trước đùi
    c.fillStyle = PANTS_HI;
    c.beginPath();
    c.moveTo(hipX + 4, hipY + 4);
    c.lineTo(hipX + thighW + 2, hipY + 4);
    c.lineTo(kneeX + kneeW + 2, kneeY + 4);
    c.lineTo(kneeX + 4, kneeY + 4);
    c.closePath();
    c.fill();
  }

  if (light?.ambientTint) {
    c.fillStyle = light.ambientTint;
    c.fillRect(Math.min(hipX, footX) - 24, hipY, isBack ? 58 : 20, footY - hipY);
  }
  if (!isBack) {
    fillFrontBounceGradient(footX - 6, hipY, footX + 20, ankleY, light, 0.45);
  }
  c.restore();

  tracePantPath();
  c.strokeStyle = INK;
  c.lineWidth = 4.3;
  c.lineJoin = 'round';
  c.stroke();

  if (!isBack) {
    // Túi hộp chiến thuật bên hông đùi xoay bám theo góc nghiêng của đùi
    const px = lerp(hipX, kneeX, 0.44);
    const py = lerp(hipY, kneeY, 0.44);
    const thighAng = Math.atan2(kneeY - hipY, kneeX - hipX) - Math.PI * 0.5;
    c.save();
    c.translate(px, py);
    c.rotate(thighAng);
    rrect(-9, -11, 18, 22, 4);
    c.fillStyle = PANTS_BASE;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 2.2;
    c.stroke();
    c.beginPath();
    c.moveTo(-8, -4);
    c.lineTo(8, -4);
    c.stroke();
    c.restore();

    // Hai nếp gấp vải đầu gối
    c.strokeStyle = '#0D141C';
    c.lineWidth = 2.0;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(kneeX - 6, kneeY - 4);
    c.quadraticCurveTo(kneeX + 2, kneeY - 1, kneeX + 8, kneeY - 5);
    c.moveTo(kneeX - 4, kneeY + 5);
    c.quadraticCurveTo(kneeX + 2, kneeY + 7, kneeX + 7, kneeY + 4);
    c.stroke();
  }

  // Viền sáng ngược cạnh sau chân
  c.beginPath();
  c.moveTo(hipX - thighW + 2, hipY + 8);
  c.lineTo(kneeX - kneeW + 1, kneeY);
  c.lineTo(footX - ankleW + 2, ankleY - 3);
  c.strokeStyle = rimCol;
  c.lineWidth = 2.4;
  c.lineCap = 'round';
  c.stroke();

  // Giày boot chiến thuật có mũi bọc, dây buộc & đế gai (lug-sole)
  c.save();
  c.translate(footX, footY);
  const bootTrace = () => {
    c.beginPath();
    c.moveTo(-14, -24);
    c.lineTo(8, -24);
    c.quadraticCurveTo(16, -15, 29, -13);
    c.quadraticCurveTo(37, -11, 36, -2);
    c.lineTo(35, 0);
    c.lineTo(-17, 0);
    c.lineTo(-17, -14);
    c.quadraticCurveTo(-17, -22, -14, -24);
    c.closePath();
  };

  bootTrace();
  c.fillStyle = isBack ? '#3A261A' : BOOT_BASE;
  c.fill();

  c.save();
  bootTrace();
  c.clip();
  if (!isBack) {
    c.fillStyle = BOOT_HI;
    c.fillRect(4, -22, 26, 9);
  }
  // Mũi giày gia cố
  c.fillStyle = '#362317';
  c.fillRect(20, -14, 18, 10);
  // Đế cao su dày & rãnh gai
  c.fillStyle = BOOT_SOLE;
  c.fillRect(-18, -7, 56, 8);
  c.fillStyle = INK;
  for (let gx = -12; gx <= 28; gx += 9) {
    c.fillRect(gx, -2.5, 5, 3.5);
  }
  c.restore();

  bootTrace();
  c.strokeStyle = INK;
  c.lineWidth = 4.2;
  c.lineJoin = 'round';
  c.stroke();

  // Vạch dây buộc cổ giày
  if (!isBack) {
    c.strokeStyle = INK;
    c.lineWidth = 2.0;
    c.beginPath();
    c.moveTo(6, -19); c.lineTo(12, -19);
    c.moveTo(9, -14); c.lineTo(15, -14);
    c.stroke();
  }
  c.restore();
}

function drawParkaTorso(rimCol, light, tl, crouchAmt = 0) {
  const lean = crouchAmt * 20;
  const topY = -268 + crouchAmt * 18;
  const botY = -124 - crouchAmt * 2;
  const flutter = Math.sin(tl * 3.1) * (T.time === 'night' ? 3.2 : 1.6);

  c.save();

  // 1. Mũ áo khoác gấp nhiều lớp sau gáy
  c.beginPath();
  c.moveTo(-22 + lean, topY + 4);
  c.bezierCurveTo(-48 + lean, topY - 4, -52 + lean, topY - 22, -26 + lean, topY - 25);
  c.quadraticCurveTo(-4 + lean, topY - 26, 16 + lean, topY - 12);
  c.lineTo(14 + lean, topY + 12);
  c.closePath();
  c.fillStyle = PARKA_SH;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 4.0;
  c.lineJoin = 'round';
  c.stroke();

  // Nếp tối lòng mũ áo sau gáy
  c.beginPath();
  c.moveTo(-34 + lean, topY - 12);
  c.quadraticCurveTo(-20 + lean, topY - 20, 4 + lean, topY - 10);
  c.strokeStyle = PARKA_DEEP;
  c.lineWidth = 2.4;
  c.stroke();

  // 2. Thân áo parka Bezier tự nhiên (vai xuôi, eo thon nhẹ, vạt bay gió nhẹ)
  const traceTorso = () => {
    c.beginPath();
    c.moveTo(-22 + lean, topY - 2);
    c.quadraticCurveTo(4 + lean, topY - 4, 24 + lean, topY + 3);
    c.quadraticCurveTo(32 + lean, topY + 14, 33 + lean * 0.4, lerp(topY, botY, 0.48));
    c.quadraticCurveTo(35, botY - 24, 38 + flutter, botY);
    c.quadraticCurveTo(4, botY + 4, -36 + flutter * 0.7, botY - 1);
    c.quadraticCurveTo(-34, lerp(topY, botY, 0.52), -30 + lean * 0.7, topY + 16);
    c.quadraticCurveTo(-28 + lean, topY + 2, -22 + lean, topY - 2);
    c.closePath();
  };

  traceTorso();
  c.fillStyle = PARKA_MID;
  c.fill();

  c.save();
  traceTorso();
  c.clip();

  // Mảng tối phía sau lưng (cel-shading)
  c.fillStyle = PARKA_SH;
  c.beginPath();
  c.moveTo(-42, topY - 8);
  c.lineTo(-10 + lean * 0.65, topY - 8);
  c.quadraticCurveTo(-18, lerp(topY, botY, 0.55), -14 + flutter * 0.4, botY + 8);
  c.lineTo(-44, botY + 8);
  c.closePath();
  c.fill();

  if (light?.ambientTint) {
    c.fillStyle = light.ambientTint;
    c.fillRect(-44, topY - 8, 28, botY - topY + 18);
  }

  // Mảng highlight vàng sáng dọc mặt trước áo (#FFD562)
  c.fillStyle = PARKA_HI;
  c.beginPath();
  c.moveTo(15 + lean, topY - 6);
  c.lineTo(44, topY - 6);
  c.lineTo(46, botY + 8);
  c.lineTo(22 + flutter * 0.6, botY + 8);
  c.quadraticCurveTo(18, lerp(topY, botY, 0.52), 15 + lean, topY - 6);
  c.closePath();
  c.fill();

  // Phản sáng động từ nguồn sáng phía trước (clipped vào ngực áo)
  fillFrontBounceGradient(-10 + lean, topY, 38 + flutter, botY, light, 0.95);

  // Dây đeo balo xanh rêu vắt chéo qua vai + dây cài ngực
  c.fillStyle = PACK_BASE;
  c.beginPath();
  c.moveTo(-14 + lean, topY - 4);
  c.lineTo(-2 + lean, topY - 4);
  c.quadraticCurveTo(-2, topY + 38, -10, topY + 76);
  c.lineTo(-23, topY + 72);
  c.quadraticCurveTo(-15, topY + 36, -14 + lean, topY - 4);
  c.closePath();
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 2.6;
  c.stroke();

  // Nếp vải vùng eo & vạt áo
  c.strokeStyle = INK_FOLD;
  c.lineWidth = 2.0;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-24, botY - 56);
  c.quadraticCurveTo(-8, botY - 51, 6, botY - 54);
  c.moveTo(-18, botY - 18);
  c.quadraticCurveTo(2, botY - 12, 20 + flutter * 0.4, botY - 16);
  c.stroke();

  c.restore();

  // Viền ngoài áo khoác
  traceTorso();
  c.strokeStyle = INK;
  c.lineWidth = 4.5;
  c.lineJoin = 'round';
  c.stroke();

  // Cổ áo cao chắn gió (standing windbreaker collar back interior — phần vành trước vẽ đè lên cổ sau khi vẽ đầu)
  c.beginPath();
  c.moveTo(-20 + lean, topY + 2);
  c.quadraticCurveTo(-18 + lean, topY - 16, -2 + lean, topY - 16);
  c.lineTo(24 + lean, topY - 11);
  c.lineTo(20 + lean, topY + 12);
  c.quadraticCurveTo(0 + lean, topY + 14, -20 + lean, topY + 2);
  c.closePath();
  c.fillStyle = PARKA_DEEP;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3.4;
  c.stroke();

  // Nẹp khóa kéo chắn gió + đầu khóa kim loại
  c.strokeStyle = INK;
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(11 + lean, topY + 8);
  c.lineTo(17 + flutter * 0.4, botY - 2);
  c.moveTo(16 + lean, topY + 10);
  c.lineTo(22 + flutter * 0.4, botY - 2);
  c.stroke();

  rrect(12 + lean, topY + 14, 6, 9, 2);
  c.fillStyle = '#94A3B8';
  c.fill();
  c.lineWidth = 1.8;
  c.stroke();

  // Túi ngực xéo + nắp túi hông có bóng đổ nếp gấp
  c.strokeStyle = INK;
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(-4 + lean * 0.6, topY + 34);
  c.lineTo(10 + lean * 0.6, topY + 38);
  c.stroke();

  c.fillStyle = PARKA_SH;
  c.beginPath();
  c.moveTo(-3, botY - 45);
  c.lineTo(24, botY - 42);
  c.lineTo(22, botY - 33);
  c.lineTo(-4, botY - 36);
  c.closePath();
  c.fill();
  c.lineWidth = 2.3;
  c.stroke();

  // Viền sáng ngược cạnh lưng áo parka
  c.beginPath();
  c.moveTo(-27 + lean * 0.7, topY + 12);
  c.quadraticCurveTo(-32, lerp(topY, botY, 0.52), -34 + flutter * 0.6, botY - 8);
  c.strokeStyle = rimCol;
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.stroke();

  c.restore();
}

function drawFrontCollar(lean, topY, light, scaleStroke = 1) {
  c.save();
  const trace = () => {
    c.beginPath();
    c.moveTo(-19 + lean, topY - 4);
    c.quadraticCurveTo(-6 + lean, topY + 7, 11 + lean, topY + 6);
    c.lineTo(19 + lean, topY - 8);
    c.quadraticCurveTo(22 + lean, topY + 3, 20 + lean, topY + 12);
    c.quadraticCurveTo(2 + lean, topY + 18, -19 + lean, topY + 8);
    c.closePath();
  };
  trace();
  c.fillStyle = PARKA_MID;
  c.fill();
  c.save();
  trace();
  c.clip();
  c.fillStyle = PARKA_SH;
  c.fillRect(-22 + lean, topY - 6, 18, 26);
  c.fillStyle = PARKA_HI;
  c.fillRect(10 + lean, topY - 10, 14, 28);
  fillFrontBounceGradient(2 + lean, topY - 10, 22 + lean, topY + 14, light, 0.9);
  c.restore();
  trace();
  c.strokeStyle = INK;
  c.lineWidth = 3.5 * scaleStroke;
  c.lineJoin = 'round';
  c.stroke();
  c.restore();
}

function traceFacePath() {
  c.beginPath();
  c.moveTo(-24, -21);
  c.quadraticCurveTo(-27, -2, -21, 13);
  c.quadraticCurveTo(-15, 22, -4, 27);
  c.quadraticCurveTo(8, 31, 20, 25);
  c.quadraticCurveTo(29, 20, 31, 10);
  c.quadraticCurveTo(35, 5, 34.5, 1.5);
  c.quadraticCurveTo(33, -3, 32, -8);
  c.quadraticCurveTo(33, -18, 27, -28);
  c.quadraticCurveTo(14, -38, -4, -36);
  c.quadraticCurveTo(-22, -34, -24, -21);
  c.closePath();
}

function drawSweatBead(x, y, scale, tl) {
  const dropBob = Math.sin(tl * 3.8) * 1.6;
  c.save();
  c.translate(x, y + dropBob);
  c.scale(scale, scale);
  c.beginPath();
  c.moveTo(0, -10);
  c.quadraticCurveTo(7.5, 1.5, 0, 7.5);
  c.quadraticCurveTo(-7.5, 1.5, 0, -10);
  c.closePath();
  c.fillStyle = rgba('#93E0FE', 0.88);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 1.9;
  c.stroke();
  c.beginPath();
  c.arc(-1.8, 1.2, 1.5, 0, TAU);
  c.fillStyle = '#FFFFFF';
  c.fill();
  c.restore();
}

function drawHead(hx, hy, expr, blink, rimCol, light, tl, headTilt = 0, isCloseup = false) {
  const lw = isCloseup ? 4.0 : 4.2;
  const inLw = isCloseup ? 2.4 : 2.5;

  c.save();
  c.translate(hx, hy);
  c.rotate(headTilt);

  // Cổ nối áo thuôn tự nhiên cắm vào cổ áo (không đóng gạch ngang cứng)
  c.beginPath();
  c.moveTo(-13, 14);
  c.lineTo(10, 14);
  c.lineTo(13, 44);
  c.lineTo(-15, 44);
  c.closePath();
  c.fillStyle = SKIN_BASE;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = SKIN_SH;
  c.fillRect(-16, 13, 30, 13);
  c.beginPath();
  c.moveTo(-3, 24);
  c.lineTo(-9, 44);
  c.lineTo(-16, 44);
  c.lineTo(-11, 22);
  c.closePath();
  c.fill();
  fillFrontBounceGradient(-2, 18, 13, 42, light, 0.75);
  c.restore();
  c.beginPath();
  c.moveTo(-13, 17);
  c.lineTo(-15, 42);
  c.moveTo(10, 22);
  c.lineTo(13, 42);
  c.strokeStyle = INK;
  c.lineWidth = 3.5;
  c.lineCap = 'round';
  c.stroke();

  // Khuôn mặt 3/4 có xương gò má, sống mũi & góc hàm
  traceFacePath();
  c.fillStyle = SKIN_BASE;
  c.fill();

  c.save();
  traceFacePath();
  c.clip();

  // Mảng tối bên má sau & góc hàm
  c.fillStyle = SKIN_SH;
  c.beginPath();
  c.moveTo(-30, -40);
  c.lineTo(-7, -40);
  c.quadraticCurveTo(-13, 2, 1, 33);
  c.lineTo(-30, 33);
  c.closePath();
  c.fill();

  // Bóng nhẹ dưới gò má
  c.beginPath();
  c.moveTo(21, 5);
  c.quadraticCurveTo(26, 9, 22, 13);
  c.quadraticCurveTo(14, 11, 11, 8);
  c.closePath();
  c.fill();

  if (light?.ambientTint) {
    c.fillStyle = light.ambientTint;
    c.fillRect(-30, -40, 22, 74);
  }

  // Mảng sáng trán & cạnh trước gò má/sống mũi (cong theo khối mặt)
  c.fillStyle = SKIN_HI;
  c.beginPath();
  c.moveTo(24, -29);
  c.lineTo(38, -29);
  c.lineTo(38, 25);
  c.lineTo(24, 21);
  c.quadraticCurveTo(29, 4, 24, -29);
  c.closePath();
  c.fill();

  // Ánh sáng phản xạ động (đèn pin / EXIT / nắng) trên mặt trước khuôn mặt
  fillFrontBounceGradient(-14, -34, 36, 28, light, 1.0);
  c.restore();

  traceFacePath();
  c.strokeStyle = INK;
  c.lineWidth = lw;
  c.lineJoin = 'round';
  c.stroke();

  // Tai sau có đường xoắn vành tai
  c.beginPath();
  c.ellipse(-22, 2, 6.2, 9.5, -0.1, 0, TAU);
  c.fillStyle = SKIN_SH;
  c.fill();
  c.lineWidth = inLw;
  c.strokeStyle = INK;
  c.stroke();
  c.beginPath();
  c.arc(-22, 2, 3.2, -1.2, 1.5);
  c.strokeStyle = INK_SKIN;
  c.lineWidth = 1.6;
  c.stroke();

  // Mắt 3/4 hai mắt: mắt gần rõ nét + mắt xa thu nhỏ bên kia sống mũi
  const eyeX = 11.5;
  const eyeY = -4;
  const farEyeX = 26.2;
  const farEyeY = -4.8;
  const eyeH = expr === 'shock' ? 7.4 : expr === 'tense' ? 4.3 : expr === 'relieved' ? 4.8 : 5.8;

  if (blink) {
    c.strokeStyle = INK;
    c.lineWidth = 3.0;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(eyeX - 7.2, eyeY);
    c.quadraticCurveTo(eyeX, eyeY + 3.2, eyeX + 7.2, eyeY);
    c.moveTo(farEyeX - 3.2, farEyeY);
    c.quadraticCurveTo(farEyeX, farEyeY + 2.2, farEyeX + 3.2, farEyeY);
    c.stroke();
  } else {
    // Mắt gần
    c.beginPath();
    c.ellipse(eyeX, eyeY, 7.2, eyeH, -0.04, 0, TAU);
    c.fillStyle = '#F8FAFC';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 2.1;
    c.stroke();

    const pupilR = expr === 'shock' ? 2.1 : 3.1;
    const irisR = expr === 'shock' ? 3.4 : 4.4;
    const pupilX = eyeX + 1.8;

    c.beginPath();
    c.arc(pupilX, eyeY, irisR, 0, TAU);
    c.fillStyle = '#2B1B13';
    c.fill();

    c.beginPath();
    c.arc(pupilX + 0.3, eyeY, pupilR, 0, TAU);
    c.fillStyle = INK;
    c.fill();

    c.beginPath();
    c.arc(pupilX - 1.2, eyeY - 1.4, 1.25, 0, TAU);
    c.fillStyle = '#FFFFFF';
    c.fill();

    // Mi mắt trên sắc nét
    c.beginPath();
    c.moveTo(eyeX - 7.8, eyeY - eyeH * 0.32);
    c.quadraticCurveTo(eyeX, eyeY - eyeH * 1.15, eyeX + 7.6, eyeY - eyeH * 0.25);
    c.strokeStyle = INK;
    c.lineWidth = 3.2;
    c.lineCap = 'round';
    c.stroke();

    // Mắt xa thu nhỏ phối cảnh 3/4 (tách rõ khỏi sống mũi)
    c.beginPath();
    c.ellipse(farEyeX, farEyeY, 3.4, eyeH * 0.84, 0.04, 0, TAU);
    c.fillStyle = '#F8FAFC';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1.9;
    c.stroke();

    c.beginPath();
    c.arc(farEyeX + 0.9, farEyeY, Math.max(1.6, pupilR * 0.64), 0, TAU);
    c.fillStyle = INK;
    c.fill();

    c.beginPath();
    c.arc(farEyeX + 0.2, farEyeY - 1.0, 0.8, 0, TAU);
    c.fillStyle = '#FFFFFF';
    c.fill();

    c.beginPath();
    c.moveTo(farEyeX - 3.6, farEyeY - eyeH * 0.34);
    c.quadraticCurveTo(farEyeX, farEyeY - eyeH * 1.0, farEyeX + 3.4, farEyeY - eyeH * 0.2);
    c.strokeStyle = INK;
    c.lineWidth = 2.4;
    c.stroke();
  }

  // Sống mũi thanh gọn & đầu mũi 3/4
  c.beginPath();
  c.moveTo(21, -7);
  c.quadraticCurveTo(22.5, -1, 24.5, 2.5);
  c.strokeStyle = INK_SKIN;
  c.lineWidth = 1.5;
  c.lineCap = 'round';
  c.stroke();

  c.beginPath();
  c.moveTo(29, 0.5);
  c.quadraticCurveTo(32, 3.5, 27.5, 6.2);
  c.strokeStyle = INK;
  c.lineWidth = inLw * 0.82;
  c.lineJoin = 'round';
  c.stroke();

  // Chân mày (gần + xa) biểu đạt 6 trạng thái cảm xúc
  c.strokeStyle = INK;
  c.lineWidth = 3.2;
  c.lineCap = 'round';
  c.beginPath();
  if (expr === 'tense') {
    c.moveTo(2, -15); c.lineTo(19, -10.5);
    c.moveTo(23.5, -11); c.lineTo(30.5, -13.5);
  } else if (expr === 'determined') {
    c.moveTo(2, -17); c.lineTo(19, -10);
    c.moveTo(23.5, -10.5); c.lineTo(30.5, -14.5);
  } else if (expr === 'sweat') {
    c.moveTo(2, -12); c.lineTo(19, -16);
    c.moveTo(23.5, -15.5); c.lineTo(30.5, -12.5);
  } else if (expr === 'shock') {
    c.moveTo(2, -19); c.quadraticCurveTo(11, -24, 19.5, -17);
    c.moveTo(23.5, -17.5); c.quadraticCurveTo(27, -21.5, 30.5, -16.5);
  } else if (expr === 'relieved') {
    c.moveTo(3, -15); c.quadraticCurveTo(11.5, -18, 19.5, -14);
    c.moveTo(23.5, -14.5); c.lineTo(30, -14);
  } else {
    c.moveTo(3, -14); c.lineTo(19.5, -13);
    c.moveTo(23.5, -13.5); c.lineTo(30, -13);
  }
  c.stroke();

  // Nếp nhăn cau mày & quầng căng thẳng
  if (expr === 'tense' || expr === 'determined' || expr === 'sweat') {
    c.strokeStyle = INK_SKIN;
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(21, -12.5); c.lineTo(21, -8.8);
    if (expr === 'tense' || expr === 'sweat') {
      c.moveTo(6.5, 4.2); c.quadraticCurveTo(11.5, 5.8, 16.5, 4.0);
    }
    c.stroke();
  }

  // Miệng & đường bóng môi dưới
  c.strokeStyle = INK;
  c.lineWidth = 2.8;
  c.lineCap = 'round';
  if (expr === 'shock') {
    c.beginPath();
    c.ellipse(19.5, 16, 5.8, 5.0, 0, 0, TAU);
    c.fillStyle = '#2B1518';
    c.fill();
    c.stroke();
  } else if (expr === 'relieved') {
    c.beginPath();
    c.moveTo(11, 14);
    c.quadraticCurveTo(19, 19.5, 27, 13.5);
    c.stroke();
  } else if (expr === 'tense') {
    c.beginPath();
    c.moveTo(10, 16.5);
    c.quadraticCurveTo(18, 13.5, 26.5, 16.5);
    c.stroke();
  } else if (expr === 'sweat') {
    c.beginPath();
    c.moveTo(11, 16.5);
    c.quadraticCurveTo(18, 14.2, 25.5, 17.2);
    c.stroke();
  } else if (expr === 'determined') {
    c.beginPath();
    c.moveTo(10, 15.5);
    c.lineTo(26.5, 13.2);
    c.stroke();
  } else {
    c.beginPath();
    c.moveTo(12, 15.5);
    c.lineTo(26, 15.2);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(16, 21);
  c.lineTo(22, 21);
  c.strokeStyle = INK_SKIN;
  c.lineWidth = 1.4;
  c.stroke();

  // Mái tóc nhiều lớp có lọn tóc uốn lượn tự nhiên + gió lay nhẹ
  const sway = Math.sin(tl * 3.4) * 1.4;
  const traceHair = () => {
    c.beginPath();
    c.moveTo(-27, -2);
    c.quadraticCurveTo(-35, -24, -22, -37);
    c.quadraticCurveTo(-6, -46, 16, -42);
    c.quadraticCurveTo(32, -38, 35, -24);
    c.quadraticCurveTo(35, -16, 30, -14);
    // Các lọn tóc mái uốn lượn tự nhiên kiểu anime/graphic novel
    c.quadraticCurveTo(27 + sway * 0.5, -20, 21 + sway * 0.7, -23);
    c.quadraticCurveTo(22 + sway, -15, 16 + sway, -12);
    c.quadraticCurveTo(13 + sway * 0.8, -19, 8 + sway * 0.6, -23);
    c.quadraticCurveTo(7 + sway * 0.6, -15, 1 + sway * 0.5, -11);
    c.quadraticCurveTo(-3, -18, -8, -22);
    c.quadraticCurveTo(-10, -13, -15, -7);
    c.quadraticCurveTo(-19, -9, -21, 1);
    c.lineTo(-26, 5);
    c.closePath();
  };

  traceHair();
  c.fillStyle = HAIR_COL;
  c.fill();

  c.save();
  traceHair();
  c.clip();
  // Vệt ánh sáng lọn tóc graphic novel
  c.beginPath();
  c.moveTo(-18, -32);
  c.quadraticCurveTo(4, -39, 25, -28);
  c.quadraticCurveTo(10, -24, -14, -22);
  c.closePath();
  c.fillStyle = HAIR_SHEEN;
  c.fill();
  fillFrontBounceGradient(-6, -42, 36, -6, light, 0.72);
  c.restore();

  traceHair();
  c.strokeStyle = INK;
  c.lineWidth = lw;
  c.lineJoin = 'round';
  c.stroke();

  // Viền sáng ngược sắc nét trên vòm tóc sau
  c.beginPath();
  c.moveTo(-27, -14);
  c.quadraticCurveTo(-26, -36, -2, -41);
  c.quadraticCurveTo(12, -42, 21, -37);
  c.strokeStyle = rimCol;
  c.lineWidth = 2.8;
  c.lineCap = 'round';
  c.stroke();

  if (expr === 'sweat' || expr === 'shock') {
    drawSweatBead(-8, -11, expr === 'sweat' ? 1 : 0.72, tl);
  }

  if (expr === 'shock') {
    c.strokeStyle = '#F4B41A';
    c.lineWidth = 2.6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(36, -35); c.lineTo(45, -45);
    c.moveTo(41, -24); c.lineTo(52, -28);
    c.stroke();
  }

  c.restore();
}

function drawHeldItem(hold, tl, actP, isCloseup = false, armAngle = 0) {
  const s = isCloseup ? 1.15 : 1.0;
  c.save();
  c.scale(s, s);

  if (hold === 'flashlight') {
    // Thân đèn pin hợp kim có rãnh chống trượt
    rrect(-6, -10, 42, 18, 5);
    c.fillStyle = '#24313F';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3.4;
    c.stroke();

    // Rãnh gân tay cầm
    c.strokeStyle = '#475569';
    c.lineWidth = 1.8;
    for (const gx of [6, 12, 18, 24]) {
      c.beginPath();
      c.moveTo(gx, -7);
      c.lineTo(gx, 5);
      c.stroke();
    }

    // Đầu đèn mở rộng + vòng bezel kim loại + thấu kính sáng
    rrect(32, -13, 15, 24, 4);
    c.fillStyle = '#3B4D61';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3.4;
    c.stroke();

    c.fillStyle = '#FFF9D6';
    c.fillRect(42, -9, 5, 16);

    c.fillStyle = '#F4B41A';
    c.fillRect(10, -12, 8, 4);
    c.restore();
    return { tipX: 47 * s, tipY: -1 * s };
  }

  if (hold === 'radio') {
    c.save();
    c.rotate(-armAngle);
    c.translate(4, -14);

    c.beginPath();
    c.moveTo(10, -10);
    c.lineTo(14, -48);
    c.strokeStyle = INK;
    c.lineWidth = 3.4;
    c.lineCap = 'round';
    c.stroke();

    rrect(-8, -12, 26, 42, 6);
    c.fillStyle = '#22303D';
    c.fill();
    c.fillStyle = '#33485C';
    c.fillRect(-5, -9, 8, 36);
    rrect(-8, -12, 26, 42, 6);
    c.strokeStyle = INK;
    c.lineWidth = 3.4;
    c.stroke();

    // Màn hình nhỏ + khe loa
    rrect(-3, -6, 16, 10, 2);
    c.fillStyle = '#0F3D38';
    c.fill();
    c.strokeStyle = '#64748B';
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(-2, 10); c.lineTo(12, 10);
    c.moveTo(-2, 16); c.lineTo(12, 16);
    c.moveTo(-2, 22); c.lineTo(12, 22);
    c.stroke();

    const blinkFreq = actP > 0.1 ? 14 : 4.5;
    const ledOn = Math.sin(tl * blinkFreq) > -0.25;
    c.beginPath();
    c.arc(10, -1, 3.2, 0, TAU);
    c.fillStyle = ledOn ? '#2DD4BF' : '#134E4A';
    c.fill();
    if (ledOn) {
      c.beginPath();
      c.arc(10, -1, 7.0, 0, TAU);
      c.fillStyle = rgba('#2DD4BF', 0.35);
      c.fill();
    }

    if (actP > 0.15) {
      for (let i = 0; i < 2; i++) {
        const rr = 10 + i * 9 + ((tl * 22) % 8);
        c.beginPath();
        c.arc(14, -42, rr, -0.7, 0.7);
        c.strokeStyle = rgba('#7DD3FC', clamp(0.85 - i * 0.35, 0.1, 0.85) * actP);
        c.lineWidth = 2.4;
        c.stroke();
      }
    }
    c.restore();
    c.restore();
    return null;
  }

  if (hold === 'water') {
    c.save();
    c.rotate(-armAngle - actP * 0.75);
    c.translate(6, -12);
    rrect(-10, -24, 22, 44, 6);
    c.fillStyle = '#BAE6FD';
    c.fill();
    rrect(-8, -6, 18, 24, 4);
    c.fillStyle = '#38BDF8';
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.fillRect(-6, -20, 4, 34);
    rrect(-10, -24, 22, 44, 6);
    c.strokeStyle = INK;
    c.lineWidth = 3.2;
    c.stroke();
    rrect(-5, -33, 12, 10, 3);
    c.fillStyle = '#0284C7';
    c.fill();
    c.stroke();
    c.restore();
    c.restore();
    return null;
  }

  if (hold === 'tool') {
    c.save();
    c.translate(4, 0);
    c.rotate(-0.35 + actP * 0.45);
    rrect(-12, -6, 26, 12, 4);
    c.fillStyle = ROLL_BASE;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3.2;
    c.stroke();
    c.beginPath();
    c.moveTo(14, -4);
    c.lineTo(54, -4);
    c.lineTo(62, -13);
    c.lineTo(66, -7);
    c.lineTo(56, 5);
    c.lineTo(14, 4);
    c.closePath();
    c.fillStyle = '#94A3B8';
    c.fill();
    c.stroke();
    c.restore();
    c.restore();
    return null;
  }

  if (hold === 'map') {
    c.save();
    c.translate(10, -10);
    c.rotate(-0.12 + actP * 0.12);
    const pts = [
      [-6, -22], [14, -26], [36, -20], [34, 18], [12, 22], [-8, 16],
    ];
    strokePoly(pts, '#E2E8F0', 3.2);
    c.strokeStyle = '#64748B';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(14, -25); c.lineTo(12, 21);
    c.stroke();
    c.strokeStyle = '#EF4444';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(0, 6); c.lineTo(16, -4); c.lineTo(26, -10);
    c.stroke();
    c.fillStyle = '#F4B41A';
    c.beginPath();
    c.arc(26, -10, 3.5, 0, TAU);
    c.fill();
    c.restore();
    c.restore();
    return null;
  }

  c.restore();
  return null;
}

function drawArticulatedHand(hold, scale = 1) {
  c.save();
  c.scale(scale, scale);

  if (hold === 'none') {
    // Bàn tay nắm tự nhiên có ngón cái & đường đốt ngón tay
    c.beginPath();
    c.moveTo(-7, -7);
    c.quadraticCurveTo(6, -10, 11, -3);
    c.quadraticCurveTo(13, 6, 4, 9);
    c.quadraticCurveTo(-7, 9, -9, 2);
    c.closePath();
    c.fillStyle = SKIN_BASE;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3.2;
    c.stroke();

    c.beginPath();
    c.moveTo(0, -6);
    c.quadraticCurveTo(7, -4, 6, 2);
    c.strokeStyle = INK_SKIN;
    c.lineWidth = 1.6;
    c.stroke();
  } else {
    // Bàn tay ôm nắm vật cầm: mu bàn tay + các đốt ngón ôm + ngón cái
    c.beginPath();
    c.moveTo(-8, -7);
    c.quadraticCurveTo(4, -10, 9, -3);
    c.quadraticCurveTo(10, 8, 2, 10);
    c.quadraticCurveTo(-7, 9, -9, 2);
    c.closePath();
    c.fillStyle = SKIN_BASE;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3.2;
    c.stroke();

    // Ngón tay gập ôm thân vật cầm
    rrect(-2, -10, 12, 7.5, 3);
    c.fillStyle = SKIN_HI;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 2.4;
    c.stroke();

    c.strokeStyle = INK_SKIN;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(2, -9); c.lineTo(2, -3);
    c.moveTo(6, -9); c.lineTo(6, -3);
    c.stroke();
  }

  c.restore();
}

function drawContinuousSleeve(shX, shY, ex, ey, hx, hy, rS, rE, rW, fill, hiFill, shFill, light) {
  const u1 = Math.atan2(ey - shY, ex - shX);
  const u2 = Math.atan2(hy - ey, hx - ex);
  const n1x = -Math.sin(u1), n1y = Math.cos(u1);
  const n2x = -Math.sin(u2), n2y = Math.cos(u2);
  let nex = n1x + n2x;
  let ney = n1y + n2y;
  const neLen = Math.hypot(nex, ney);
  if (neLen > 1e-4) {
    nex /= neLen;
    ney /= neLen;
  } else {
    nex = n1x;
    ney = n1y;
  }

  // Mở nhẹ phần vai vào trong thân áo để khớp vai mượt tự nhiên
  const sX = shX - Math.cos(u1) * 5;
  const sY = shY - Math.sin(u1) * 5;
  const m1x = lerp(sX, ex, 0.5);
  const m1y = lerp(sY, ey, 0.5);
  const m2x = lerp(ex, hx, 0.5);
  const m2y = lerp(ey, hy, 0.5);

  const trace = () => {
    c.beginPath();
    c.moveTo(sX + n1x * rS, sY + n1y * rS);
    c.quadraticCurveTo(m1x + n1x * lerp(rS, rE, 0.5), m1y + n1y * lerp(rS, rE, 0.5), ex + nex * (rE + 1.5), ey + ney * (rE + 1.5));
    c.quadraticCurveTo(m2x + n2x * lerp(rE, rW, 0.5), m2y + n2y * lerp(rE, rW, 0.5), hx + n2x * rW, hy + n2y * rW);
    c.lineTo(hx - n2x * rW, hy - n2y * rW);
    c.quadraticCurveTo(m2x - n2x * lerp(rE, rW, 0.5) * 0.92, m2y - n2y * lerp(rE, rW, 0.5) * 0.92, ex - nex * (rE - 1), ey - ney * (rE - 1));
    c.quadraticCurveTo(m1x - n1x * lerp(rS, rE, 0.5) * 0.95, m1y - n1y * lerp(rS, rE, 0.5) * 0.95, sX - n1x * rS, sY - n1y * rS);
    c.closePath();
  };

  trace();
  c.fillStyle = fill;
  c.fill();

  c.save();
  trace();
  c.clip();
  // Mảng highlight cạnh trên ống tay (-n) & mảng tối cạnh dưới (+n)
  c.fillStyle = hiFill;
  c.beginPath();
  c.moveTo(sX, sY);
  c.lineTo(ex, ey);
  c.lineTo(hx, hy);
  c.lineTo(hx - n2x * (rW + 6), hy - n2y * (rW + 6));
  c.lineTo(ex - nex * (rE + 6), ey - ney * (rE + 6));
  c.lineTo(sX - n1x * (rS + 6), sY - n1y * (rS + 6));
  c.closePath();
  c.fill();

  c.fillStyle = shFill;
  c.beginPath();
  c.moveTo(sX + n1x * (rS * 0.35), sY + n1y * (rS * 0.35));
  c.lineTo(ex + nex * (rE * 0.35), ey + ney * (rE * 0.35));
  c.lineTo(hx + n2x * (rW * 0.35), hy + n2y * (rW * 0.35));
  c.lineTo(hx + n2x * (rW + 7), hy + n2y * (rW + 7));
  c.lineTo(ex + nex * (rE + 7), ey + ney * (rE + 7));
  c.lineTo(sX + n1x * (rS + 7), sY + n1y * (rS + 7));
  c.closePath();
  c.fill();

  if (light) {
    fillFrontBounceGradient(Math.min(ex, hx) - 10, Math.min(sY, ey, hy) - 14, Math.max(ex, hx) + 14, Math.max(sY, ey, hy) + 14, light, 0.65);
  }
  c.restore();

  trace();
  c.strokeStyle = INK;
  c.lineWidth = 4.1;
  c.lineJoin = 'round';
  c.stroke();

  // Hai nếp gấp vải gọn ở khớp khuỷu tay
  c.strokeStyle = INK_FOLD;
  c.lineWidth = 1.9;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(ex - nex * 4, ey - ney * 4);
  c.lineTo(ex + nex * 2, ey + ney * 2);
  c.moveTo(ex - nex * 7 + Math.cos(u2) * 5, ey - ney * 7 + Math.sin(u2) * 5);
  c.lineTo(ex - nex * 1 + Math.cos(u2) * 5, ey - ney * 1 + Math.sin(u2) * 5);
  c.stroke();
}

function drawFrontArm(shX, shY, elbowAngle, forearmAngle, hold, tl, actP, light, isCloseup = false) {
  const upperLen = 58;
  const lowerLen = 54;
  const ex = shX + Math.cos(elbowAngle) * upperLen;
  const ey = shY + Math.sin(elbowAngle) * upperLen;
  const hx = ex + Math.cos(forearmAngle) * lowerLen;
  const hy = ey + Math.sin(forearmAngle) * lowerLen;

  c.save();

  // Ống tay áo liên khối liền mạch từ vai qua khuỷu tới cổ tay
  drawContinuousSleeve(shX, shY, ex, ey, hx, hy, 14.5, 11.8, 9.2, PARKA_MID, PARKA_HI, PARKA_SH, light);

  // Bo cổ tay áo (cuff)
  c.save();
  c.translate(hx, hy);
  c.rotate(forearmAngle);
  rrect(-10, -9.5, 9, 19, 3);
  c.fillStyle = PARKA_SH;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 2.6;
  c.stroke();

  let lensLocal = null;
  if (hold !== 'none') {
    lensLocal = drawHeldItem(hold, tl, actP, isCloseup, forearmAngle);
  }
  drawArticulatedHand(hold, 1);
  c.restore();

  c.restore();

  if (!lensLocal) return null;
  const cos = Math.cos(forearmAngle);
  const sin = Math.sin(forearmAngle);
  return {
    x: hx + lensLocal.tipX * cos - lensLocal.tipY * sin,
    y: hy + lensLocal.tipX * sin + lensLocal.tipY * cos,
    angle: forearmAngle,
  };
}

function drawBackArm(shX, shY, angle, light, len = 84) {
  const ex = shX + Math.cos(angle) * (len * 0.52);
  const ey = shY + Math.sin(angle) * (len * 0.52);
  const hx = shX + Math.cos(angle) * len;
  const hy = shY + Math.sin(angle) * len;
  c.save();

  drawContinuousSleeve(shX, shY, ex, ey, hx, hy, 12.5, 10.5, 8.6, PARKA_SH, PARKA_MID, PARKA_DEEP, null);

  c.save();
  c.translate(hx, hy);
  c.rotate(angle);
  c.beginPath();
  c.ellipse(0, 0, 8.5, 7.2, 0, 0, TAU);
  c.fillStyle = SKIN_SH;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3.2;
  c.stroke();
  c.restore();

  c.restore();
}

function renderCloseup(e, tl, facing, expr, hold, rimCol, light, actP, blink) {
  const breathe = Math.sin(tl * 2.1) * 3.5;
  const headTilt = (expr === 'tense' ? 0.04 : expr === 'shock' ? -0.05 : 0) + actP * 0.04;

  // Khung chân dung cận vai-đầu (~2.35x tỷ lệ chuẩn)
  c.save();
  c.translate(0, 60 + breathe);
  c.scale(2.35, 2.35);

  // Phần trên cuộn thảm & balo phía sau vai (chỉ ló nhẹ sau vai/mũ áo, không che cao quá đầu)
  c.save();
  c.translate(-22, 232);
  drawBackpack(rimCol, light, 0.85);
  c.restore();

  // Vai & thân áo parka vàng cận cảnh
  const traceCloseupTorso = () => {
    c.beginPath();
    c.moveTo(-78, 120);
    c.quadraticCurveTo(-60, 42, -44, 18);
    c.quadraticCurveTo(0, 14, 48, 22);
    c.quadraticCurveTo(66, 48, 82, 120);
    c.closePath();
  };

  traceCloseupTorso();
  c.fillStyle = PARKA_MID;
  c.fill();

  c.save();
  traceCloseupTorso();
  c.clip();
  c.fillStyle = PARKA_SH;
  c.fillRect(-84, 12, 62, 114);
  if (light?.ambientTint) {
    c.fillStyle = light.ambientTint;
    c.fillRect(-84, 12, 34, 114);
  }
  c.fillStyle = PARKA_HI;
  c.fillRect(16, 12, 70, 114);
  fillFrontBounceGradient(-10, 16, 78, 120, light, 0.95);

  // Quai balo vắt qua hai vai
  c.fillStyle = PACK_BASE;
  c.beginPath();
  c.moveTo(-42, 16); c.lineTo(-26, 16); c.lineTo(-36, 122); c.lineTo(-54, 122); c.closePath();
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 2.6;
  c.stroke();
  c.restore();

  traceCloseupTorso();
  c.strokeStyle = INK;
  c.lineWidth = 4.0;
  c.lineJoin = 'round';
  c.stroke();

  // Mũ áo gập & lòng cổ áo cao chắn gió
  c.beginPath();
  c.moveTo(-42, 22);
  c.quadraticCurveTo(-58, 4, -32, -4);
  c.lineTo(24, 9);
  c.lineTo(20, 32);
  c.closePath();
  c.fillStyle = PARKA_SH;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3.5;
  c.stroke();

  // Nẹp khóa kéo & đầu khóa
  c.beginPath();
  c.moveTo(14, 24);
  c.lineTo(18, 120);
  c.moveTo(20, 24);
  c.lineTo(24, 120);
  c.strokeStyle = INK;
  c.lineWidth = 2.4;
  c.stroke();

  // Viền sáng ngược vai sau
  c.beginPath();
  c.moveTo(-43, 24);
  c.quadraticCurveTo(-58, 52, -74, 114);
  c.strokeStyle = rimCol;
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.stroke();

  // Đầu & biểu cảm cận cảnh
  drawHead(2, -32, expr, blink, rimCol, light, tl, headTilt, true);

  // Cổ áo đứng phía trước ôm gọn gốc cổ cận cảnh
  c.save();
  c.translate(2, 12);
  c.scale(1.38, 1.28);
  drawFrontCollar(0, 2, light, 0.82);
  c.restore();

  // Vật cầm tay giơ lên gần mặt trong cảnh cận
  let lensLocal = null;
  if (hold !== 'none') {
    const raise = actP * 10;
    c.save();
    c.translate(58, 36 - raise);
    const armAng = hold === 'flashlight' ? -0.14 - actP * 0.12 : hold === 'radio' ? -0.35 : -0.18;
    c.rotate(armAng);
    lensLocal = drawHeldItem(hold, tl, actP, true, armAng);
    drawArticulatedHand(hold, 1.04);
    c.restore();
    if (lensLocal) {
      const cos = Math.cos(armAng);
      const sin = Math.sin(armAng);
      lensLocal = {
        x: (58 + lensLocal.tipX * cos - lensLocal.tipY * sin) * 2.35,
        y: (36 - raise + lensLocal.tipX * sin + lensLocal.tipY * cos) * 2.35 + 60 + breathe,
        angle: armAng,
      };
    }
  }

  c.restore();
  return lensLocal;
}

function renderWideSilhouette(e, tl, rimCol, light, hold, actP) {
  const breathe = Math.sin(tl * 2.2) * 2;
  const flutter = Math.sin(tl * 3.1) * 2.5;
  c.save();
  c.scale(0.58, 0.58);

  drawGroundShadow(light, false);
  c.translate(0, breathe);

  // Balo + cuộn thảm rõ mỏ neo IP ở cảnh rộng
  rrect(-64, -278, 48, 22, 9);
  c.fillStyle = ROLL_BASE;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 4.6;
  c.stroke();

  rrect(-62, -254, 46, 112, 10);
  c.fillStyle = PACK_BASE;
  c.fill();
  c.stroke();

  // Hai chân silhouette tỉ lệ 6 đầu
  strokePoly([[-18, -130], [4, -130], [-6, -72], [-10, -14], [-28, -14], [-22, -72]], PANTS_SH, 4.8);
  strokePoly([[0, -130], [22, -130], [27, -72], [30, -14], [10, -14], [7, -72]], PANTS_BASE, 4.8);
  rrect(-30, -18, 26, 18, 5);
  c.fillStyle = BOOT_SOLE;
  c.fill();
  c.stroke();
  rrect(8, -18, 30, 18, 6);
  c.fillStyle = BOOT_BASE;
  c.fill();
  c.stroke();

  // Áo parka vàng đặc trưng với vai xuôi & cổ áo cao
  c.beginPath();
  c.moveTo(-24, -268);
  c.quadraticCurveTo(4, -272, 26, -264);
  c.lineTo(36 + flutter, -124);
  c.lineTo(-34 + flutter * 0.6, -124);
  c.closePath();
  c.fillStyle = PARKA_MID;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = PARKA_HI;
  c.fillRect(14, -266, 26, 144);
  fillFrontBounceGradient(8, -266, 36, -124, light, 0.7);
  c.restore();
  c.strokeStyle = INK;
  c.lineWidth = 4.8;
  c.lineJoin = 'round';
  c.stroke();

  // Đầu silhouette có nét tóc mái & cổ áo
  c.beginPath();
  c.ellipse(6, -304, 28, 31, 0, 0, TAU);
  c.fillStyle = HAIR_COL;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 4.8;
  c.stroke();

  // Mảng khuôn mặt cạnh sáng ở toàn cảnh
  c.beginPath();
  c.arc(17, -299, 13, -1.1, 1.3);
  c.fillStyle = SKIN_BASE;
  c.fill();

  // Viền rim sáng ngược nổi bật giữa cảnh rộng
  c.beginPath();
  c.moveTo(-21, -314);
  c.quadraticCurveTo(-19, -335, 8, -335);
  c.moveTo(-60, -248);
  c.lineTo(-60, -150);
  c.strokeStyle = rimCol;
  c.lineWidth = 3.8;
  c.lineCap = 'round';
  c.stroke();

  let lensLocal = null;
  if (hold === 'flashlight') {
    const ang = -0.1 - actP * 0.14;
    const tx = 84;
    const ty = -228 + Math.sin(ang) * 40;
    const mx = lerp(10, tx, 0.52);
    const my = lerp(-236, ty, 0.52) + 6;
    drawContinuousSleeve(10, -236, mx, my, tx, ty, 12, 10, 8.5, PARKA_MID, PARKA_HI, PARKA_SH, light);
    c.save();
    c.translate(tx, ty);
    c.rotate(ang);
    rrect(-4, -7, 20, 12, 3);
    c.fillStyle = '#334155';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3.2;
    c.stroke();
    c.restore();
    lensLocal = { x: (tx + 16) * 0.58, y: (ty + breathe) * 0.58, angle: ang };
  }

  c.restore();
  return lensLocal;
}

// Đăng ký top-level E.hero_aovang (tương thích scene.mjs static introspection)
E.hero_aovang = (e, t, tl) => {
  const x = (e.x ?? W * 0.34 / K) * K;
  const y = (e.y ?? H * 0.80 / K) * K;
  const s = (e.s ?? 1) * K;
  const facing = e.facing === -1 ? -1 : 1;
  const pose = e.pose || 'stand_alert';
  const expr = e.expr || 'focused';
  const hold = e.hold ?? e.held ?? 'none';
  const rimCol = e.rimColor || T.rim || '#7DD3FC';
  const actP = e.actionAt != null ? eo(seg(tl, e.actionAt, e.actionAt + 0.45)) : 0;
  const blink = isBlinking(tl, e.blinkAt);
  const light = resolveHeroLight(e, hold, rimCol);

  let lensLocal = null;

  c.save();
  c.translate(x, y);
  c.scale(facing * s, s);

  if (pose === 'closeup_face') {
    lensLocal = renderCloseup(e, tl, facing, expr, hold, rimCol, light, actP, blink);
  } else if (pose === 'wide_silhouette') {
    lensLocal = renderWideSilhouette(e, tl, rimCol, light, hold, actP);
  } else {
    const isWalk = pose === 'walk_move';
    const isCrouch = pose === 'crouch_hide';
    const isAct = pose === 'act_use';

    const walkPhase = isWalk ? tl * 5.6 : 0;
    const stride = isWalk ? Math.sin(walkPhase) : 0;
    const stepLiftBack = isWalk ? Math.max(0, -Math.cos(walkPhase)) * 18 : 0;
    const stepLiftFront = isWalk ? Math.max(0, Math.cos(walkPhase)) * 18 : 0;
    const walkBob = isWalk ? Math.abs(Math.sin(walkPhase)) * -10 : Math.sin(tl * 2.2) * 3;
    const crouchAmt = isCrouch ? 1 : isAct ? 0.28 : 0;
    const crouchDrop = crouchAmt * 66;

    drawGroundShadow(light, isCrouch);

    const hipY = -132 + crouchDrop + walkBob;
    const backFootX = isWalk ? -stride * 38 - 6 : isCrouch ? -28 : -16;
    const frontFootX = isWalk ? stride * 38 + 10 : isCrouch ? 24 : 20;

    // 1. Tay sau điêu khắc
    const backArmAng = isWalk ? 1.55 - stride * 0.45 : isCrouch ? 1.35 : 1.72;
    drawBackArm(-8 + crouchAmt * 14, -238 + crouchDrop + walkBob, backArmAng, light, isCrouch ? 72 : 84);

    // 2. Balo xanh rêu & cuộn thảm cam đất phía sau lưng
    c.save();
    c.translate(crouchAmt * 10, crouchDrop + walkBob);
    if (crouchAmt > 0) c.rotate(crouchAmt * 0.12);
    drawBackpack(rimCol, light, 1);
    c.restore();

    // 3. Hai chân & giày boot lug-sole
    drawLeg(-8 + crouchAmt * 6, hipY, backFootX, -stepLiftBack, true, rimCol, light, crouchAmt);
    drawLeg(10 + crouchAmt * 8, hipY, frontFootX, -stepLiftFront, false, rimCol, light, crouchAmt);

    // 4. Thân áo khoác parka vàng nghệ (#E5A319 / #FFD562)
    c.save();
    c.translate(0, crouchDrop + walkBob);
    drawParkaTorso(rimCol, light, tl, crouchAmt);
    c.restore();

    // 5. Đầu & mặt 3/4 hai mắt với biểu cảm + chớp mắt
    const headX = 10 + crouchAmt * 22;
    const headY = -308 + crouchDrop + walkBob + (isCrouch ? 12 : 0);
    const headTilt =
      (isCrouch ? 0.14 : isAct ? 0.08 : 0) +
      (expr === 'shock' ? -0.06 : 0) +
      (hold === 'none' ? actP * 0.08 : actP * 0.03);
    drawHead(headX, headY, expr, blink, rimCol, light, tl, headTilt, false);

    // Vành trước cổ áo đứng ôm gọn gốc cổ
    c.save();
    c.translate(0, crouchDrop + walkBob);
    drawFrontCollar(crouchAmt * 20, -268 + crouchAmt * 18, light, 1);
    c.restore();

    // 6. Tay trước điêu khắc + bàn tay ôm vật cầm (hold) + actionAt
    const shX = 6 + crouchAmt * 18;
    const shY = -234 + crouchDrop + walkBob;
    let elbowAng = 1.25;
    let forearmAng = -0.05;

    if (hold === 'flashlight') {
      elbowAng = isCrouch ? 0.88 : 0.72 - actP * 0.22;
      forearmAng = -0.14 - actP * 0.18 + Math.sin(tl * 1.4) * 0.025;
    } else if (hold === 'radio') {
      elbowAng = 0.82 - actP * 0.25;
      forearmAng = -0.78 - actP * 0.28;
    } else if (hold === 'water') {
      elbowAng = 0.95 - actP * 0.35;
      forearmAng = -0.55 - actP * 0.55;
    } else if (hold === 'tool') {
      elbowAng = isAct ? 0.45 + Math.sin(tl * 8) * 0.14 : 0.85 - actP * 0.3;
      forearmAng = isAct ? -0.12 + Math.sin(tl * 8) * 0.2 : -0.22 + actP * 0.3;
    } else if (hold === 'map') {
      elbowAng = 0.92;
      forearmAng = -0.32 - actP * 0.14;
    } else {
      elbowAng = isWalk ? 1.45 + stride * 0.48 : isAct ? 0.65 : 1.38;
      forearmAng = isWalk ? 1.15 + stride * 0.42 : isAct ? -0.25 : 0.92;
    }

    lensLocal = drawFrontArm(shX, shY, elbowAng, forearmAng, hold, tl, actP, light, false);
  }

  c.restore();

  // Luồng sáng đèn pin volumetric + hạt bụi + halation thấu kính
  if (hold === 'flashlight' && e.beam !== false && lensLocal) {
    const beamX = x + lensLocal.x * facing * s;
    const beamY = y + lensLocal.y * s;
    const worldAngle = facing === 1 ? lensLocal.angle : Math.PI - lensLocal.angle;
    const beamLen = (e.beamLen ?? (pose === 'wide_silhouette' ? 520 : 840)) * (e.s ?? 1) * K;
    const spread = e.beamSpread ?? 0.34;
    const alpha = e.beamAlpha ?? (T.time === 'day' ? 0.16 : 0.36);
    const beamCol = e.beamColor || T.beam;

    drawFlashlightBeam(beamX, beamY, worldAngle, beamLen, spread, tl, alpha, beamCol);
    drawHalation(beamX, beamY, 15 * (e.s ?? 1) * K, beamCol || '#FFE88A', alpha * 0.42);
    drawDustCone(beamX, beamY, worldAngle, beamLen, spread, tl, e.dustCount ?? 36, e.dustSeed || 'hero-beam');
  }
};
