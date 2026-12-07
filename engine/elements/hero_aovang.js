// Nhân vật đại diện thương hiệu Anh Áo Vàng (Atmospheric Graphic Survival · Hybrid 1+3)
import {
  W, H, K, c, TAU, clamp, lerp, seg, eo, eio,
  T, E, rrect, rgba,
} from '../core/ctx.js';
import { drawFlashlightBeam, drawDustCone } from '../look/atmosphere.js';

const INK = '#091017';
const PARKA_MID = '#E5A319';
const PARKA_HI = '#FFD562';
const PARKA_SH = '#B97B0C';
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
const PANTS_BASE = '#26313E';
const PANTS_SH = '#17202A';
const BOOT_BASE = '#4B3222';
const BOOT_SOLE = '#2E1E14';

function isBlinking(tl, blinkAt) {
  if (Array.isArray(blinkAt)) {
    for (const bt of blinkAt) {
      if (tl >= bt && tl <= bt + 0.16) return true;
    }
  }
  const cycle = ((tl % 3.6) + 3.6) % 3.6;
  return cycle > 3.42 && cycle < 3.56;
}

function strokePoly(pts, fill, lw = 4.5, strokeCol = INK) {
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

function drawBackpack(rimCol, scaleStroke = 1) {
  const lw = 4.4 * scaleStroke;
  const inLw = 2.8 * scaleStroke;

  // Cuộn thảm cam đất gắn trên đầu balo (#C8502C)
  c.save();
  rrect(-70, -280, 56, 26, 11);
  c.fillStyle = ROLL_BASE;
  c.fill();
  // Mảng sáng trên cuộn thảm
  c.save();
  c.clip();
  c.fillStyle = ROLL_HI;
  c.fillRect(-70, -280, 56, 9);
  c.fillStyle = ROLL_SH;
  c.fillRect(-70, -261, 56, 8);
  c.restore();
  c.strokeStyle = INK;
  c.lineWidth = lw;
  c.stroke();

  // Mép xoắn đầu cuộn thảm bên trái
  c.beginPath();
  c.ellipse(-66, -267, 5.5, 11, 0, 0, TAU);
  c.fillStyle = ROLL_SH;
  c.fill();
  c.lineWidth = inLw;
  c.strokeStyle = INK;
  c.stroke();

  // Viền sáng ngược trên đỉnh cuộn thảm
  c.beginPath();
  c.moveTo(-63, -278.5);
  c.lineTo(-22, -278.5);
  c.strokeStyle = rimCol;
  c.lineWidth = 2.6 * scaleStroke;
  c.lineCap = 'round';
  c.stroke();

  // Thân balo sinh tồn xanh rêu (#2D4034)
  rrect(-68, -256, 52, 116, 12);
  c.fillStyle = PACK_BASE;
  c.fill();
  c.save();
  c.clip();
  // Tách mảng cel-shading balo
  c.fillStyle = PACK_HI;
  c.fillRect(-62, -254, 16, 112);
  c.fillStyle = PACK_SH;
  c.fillRect(-30, -254, 16, 112);
  // Ngăn túi phụ dưới
  rrect(-64, -184, 38, 36, 7);
  c.fillStyle = PACK_SH;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = inLw;
  c.stroke();
  c.restore();

  rrect(-68, -256, 52, 116, 12);
  c.strokeStyle = INK;
  c.lineWidth = lw;
  c.stroke();

  // Dây đai cột cuộn thảm & móc khóa
  c.strokeStyle = INK;
  c.lineWidth = 3.2 * scaleStroke;
  c.beginPath();
  c.moveTo(-50, -280);
  c.lineTo(-50, -252);
  c.moveTo(-30, -280);
  c.lineTo(-30, -252);
  c.stroke();

  // Viền sáng ngược dọc sống lưng balo
  c.beginPath();
  c.moveTo(-65.5, -246);
  c.lineTo(-65.5, -150);
  c.strokeStyle = rimCol;
  c.lineWidth = 2.8 * scaleStroke;
  c.lineCap = 'round';
  c.stroke();

  c.restore();
}

function drawLeg(hipX, hipY, footX, footY, isBack, rimCol, crouchAmt = 0) {
  const kneeX = lerp(hipX, footX, 0.52) + (isBack ? -6 : 12) + crouchAmt * 26;
  const kneeY = lerp(hipY, footY, 0.48) - crouchAmt * 8;
  const col = isBack ? PANTS_SH : PANTS_BASE;

  // Quần chiến thuật tối màu dạng khối cel-shaded
  const dx1 = 15;
  const dx2 = 12;
  const pts = [
    [hipX - dx1, hipY],
    [hipX + dx1, hipY],
    [kneeX + dx2 + 2, kneeY],
    [footX + dx2, footY - 18],
    [footX - dx2, footY - 18],
    [kneeX - dx2 - 1, kneeY],
  ];
  strokePoly(pts, col, 4.4);

  // Mảng tối dọc cạnh sau ống quần
  if (!isBack) {
    c.save();
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
    c.clip();
    c.fillStyle = PANTS_SH;
    c.beginPath();
    c.moveTo(hipX - dx1 - 4, hipY);
    c.lineTo(hipX - 2, hipY);
    c.lineTo(kneeX - 2, kneeY);
    c.lineTo(footX - 3, footY - 18);
    c.lineTo(footX - dx2 - 6, footY - 18);
    c.closePath();
    c.fill();
    c.restore();
  }

  // Viền sáng ngược cạnh sau chân
  c.beginPath();
  c.moveTo(hipX - dx1 + 2, hipY + 8);
  c.lineTo(kneeX - dx2 + 1, kneeY);
  c.lineTo(footX - dx2 + 2, footY - 22);
  c.strokeStyle = rimCol;
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.stroke();

  // Giày boot sinh tồn chắc chắn
  c.save();
  c.translate(footX, footY);
  rrect(-18, -22, 54, 22, [8, 12, 5, 5]);
  c.fillStyle = isBack ? '#3A261A' : BOOT_BASE;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = BOOT_SOLE;
  c.fillRect(-18, -7, 56, 8);
  c.restore();
  rrect(-18, -22, 54, 22, [8, 12, 5, 5]);
  c.strokeStyle = INK;
  c.lineWidth = 4.4;
  c.stroke();
  c.restore();
}

function drawParkaTorso(rimCol, crouchAmt = 0) {
  const lean = crouchAmt * 18;
  const topY = -268 + crouchAmt * 22;
  const botY = -124 + crouchAmt * 14;

  // Mũ áo khoác gập sau gáy
  c.save();
  c.beginPath();
  c.moveTo(-26 + lean, topY + 2);
  c.quadraticCurveTo(-48 + lean, topY - 12, -32 + lean, topY - 22);
  c.quadraticCurveTo(-8 + lean, topY - 24, 16 + lean, topY - 10);
  c.lineTo(14 + lean, topY + 12);
  c.closePath();
  c.fillStyle = PARKA_SH;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 4.2;
  c.stroke();
  c.restore();

  // Thân áo parka vàng nghệ (#E5A319 / #FFD562 / #B97B0C)
  const poly = [
    [-26 + lean, topY],
    [28 + lean, topY + 3],
    [36, botY],
    [-34, botY],
  ];

  c.save();
  c.beginPath();
  c.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) c.lineTo(poly[i][0], poly[i][1]);
  c.closePath();
  c.fillStyle = PARKA_MID;
  c.fill();

  // Cel-shading 3 mảng tách bạch (sáng mặt trước - trung tính - tối sau lưng)
  c.save();
  c.clip();
  // Mảng tối phía sau
  c.fillStyle = PARKA_SH;
  c.beginPath();
  c.moveTo(-40, topY - 4);
  c.lineTo(-10 + lean * 0.6, topY - 4);
  c.lineTo(-14, botY + 4);
  c.lineTo(-40, botY + 4);
  c.closePath();
  c.fill();

  // Mảng highlight ấm dọc ngực phía trước (#FFD562)
  c.fillStyle = PARKA_HI;
  c.beginPath();
  c.moveTo(14 + lean, topY - 4);
  c.lineTo(42, topY - 4);
  c.lineTo(42, botY + 4);
  c.lineTo(20, botY + 4);
  c.closePath();
  c.fill();

  // Dây đeo balo vắt qua vai
  c.fillStyle = PACK_SH;
  c.beginPath();
  c.moveTo(-14 + lean, topY - 2);
  c.lineTo(-2 + lean, topY - 2);
  c.lineTo(-10, topY + 76);
  c.lineTo(-22, topY + 72);
  c.closePath();
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 2.8;
  c.stroke();
  c.restore();

  // Viền ngoài áo khoác
  c.beginPath();
  c.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) c.lineTo(poly[i][0], poly[i][1]);
  c.closePath();
  c.strokeStyle = INK;
  c.lineWidth = 4.6;
  c.lineJoin = 'round';
  c.stroke();

  // Đường khóa kéo giữa ngực & túi áo
  c.strokeStyle = INK;
  c.lineWidth = 2.8;
  c.beginPath();
  c.moveTo(10 + lean, topY + 4);
  c.lineTo(15, botY - 2);
  c.stroke();

  // Nắp túi áo bên hông
  c.beginPath();
  c.moveTo(-2, botY - 42);
  c.lineTo(22, botY - 42);
  c.moveTo(-1, botY - 36);
  c.lineTo(21, botY - 36);
  c.lineWidth = 2.6;
  c.stroke();

  // Viền sáng ngược cạnh lưng áo parka
  c.beginPath();
  c.moveTo(-25 + lean, topY + 8);
  c.lineTo(-31.5, botY - 8);
  c.strokeStyle = rimCol;
  c.lineWidth = 2.8;
  c.lineCap = 'round';
  c.stroke();

  c.restore();
}

function traceFacePath() {
  c.beginPath();
  c.moveTo(-24, -22);
  c.quadraticCurveTo(-28, 12, -10, 26);
  c.quadraticCurveTo(10, 32, 26, 22);
  c.quadraticCurveTo(36, 12, 34, -12);
  c.quadraticCurveTo(32, -34, 4, -36);
  c.quadraticCurveTo(-22, -36, -24, -22);
  c.closePath();
}

function drawHead(hx, hy, expr, blink, rimCol, tl, headTilt = 0, isCloseup = false) {
  const lw = isCloseup ? 4.2 : 4.4;
  const inLw = isCloseup ? 2.8 : 2.9;

  c.save();
  c.translate(hx, hy);
  c.rotate(headTilt);

  // Cổ nối áo
  rrect(-12, 16, 22, 22, 6);
  c.fillStyle = SKIN_SH;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3.8;
  c.stroke();

  // Khuôn mặt 3/4 rõ góc hàm
  traceFacePath();
  c.fillStyle = SKIN_BASE;
  c.fill();

  // Cel-shading mảng tối má sau & sáng trán/sống mũi
  c.save();
  traceFacePath();
  c.clip();
  c.fillStyle = SKIN_SH;
  c.beginPath();
  c.moveTo(-30, -40);
  c.lineTo(-4, -40);
  c.quadraticCurveTo(-8, 4, 4, 34);
  c.lineTo(-30, 34);
  c.closePath();
  c.fill();

  c.fillStyle = SKIN_HI;
  c.beginPath();
  c.moveTo(18, -32);
  c.lineTo(38, -32);
  c.lineTo(38, 24);
  c.lineTo(22, 18);
  c.closePath();
  c.fill();
  c.restore();

  traceFacePath();
  c.strokeStyle = INK;
  c.lineWidth = lw;
  c.lineJoin = 'round';
  c.stroke();

  // Tai bên trái (phía sau)
  c.beginPath();
  c.ellipse(-22, 2, 6.5, 9.5, -0.1, 0, TAU);
  c.fillStyle = SKIN_SH;
  c.fill();
  c.lineWidth = inLw;
  c.strokeStyle = INK;
  c.stroke();

  // Mái tóc đen xanh navy kiểu graphic novel
  c.beginPath();
  c.moveTo(-28, -4);
  c.quadraticCurveTo(-34, -34, -6, -42);
  c.quadraticCurveTo(22, -46, 36, -24);
  c.quadraticCurveTo(38, -14, 32, -10);
  // Tóc mái xéo tự nhiên
  c.lineTo(20, -18);
  c.lineTo(14, -10);
  c.lineTo(4, -20);
  c.lineTo(-8, -10);
  c.quadraticCurveTo(-18, -12, -21, 0);
  c.closePath();
  c.fillStyle = HAIR_COL;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = lw;
  c.lineJoin = 'round';
  c.stroke();

  // Viền sáng ngược sắc nét trên vòm tóc sau (mỏ neo chuẩn Hybrid 1+3)
  c.beginPath();
  c.moveTo(-26, -12);
  c.quadraticCurveTo(-26, -34, -2, -39);
  c.quadraticCurveTo(10, -40, 18, -36);
  c.strokeStyle = rimCol;
  c.lineWidth = 3.0;
  c.lineCap = 'round';
  c.stroke();

  // Mũi 3/4 tối giản sắc nét
  c.beginPath();
  c.moveTo(27, -2);
  c.lineTo(32, 5);
  c.lineTo(26, 7);
  c.strokeStyle = INK;
  c.lineWidth = inLw * 0.85;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();

  // Mắt 3/4 (1 mắt chính rõ nét + mắt xa khép nhẹ ở cạnh trán giống ảnh chuẩn)
  const eyeX = 16;
  const eyeY = -4;
  const eyeH = expr === 'shock' ? 8.2 : expr === 'tense' ? 4.8 : expr === 'relieved' ? 5.2 : 6.4;

  if (blink) {
    c.beginPath();
    c.moveTo(eyeX - 8, eyeY);
    c.quadraticCurveTo(eyeX, eyeY + 3, eyeX + 8, eyeY);
    c.strokeStyle = INK;
    c.lineWidth = 3.2;
    c.lineCap = 'round';
    c.stroke();
  } else {
    // Tròng trắng mắt
    c.beginPath();
    c.ellipse(eyeX, eyeY, 8.2, eyeH, 0, 0, TAU);
    c.fillStyle = '#F8FAFC';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 2.8;
    c.stroke();

    // Con ngươi
    const pupilR = expr === 'shock' ? 2.4 : 3.6;
    const pupilX = eyeX + 2.2;
    c.beginPath();
    c.arc(pupilX, eyeY, pupilR, 0, TAU);
    c.fillStyle = INK;
    c.fill();

    // Đốm sáng trong mắt
    c.beginPath();
    c.arc(pupilX - 1.2, eyeY - 1.4, 1.2, 0, TAU);
    c.fillStyle = '#FFFFFF';
    c.fill();
  }

  // Chân mày thay đổi rõ theo 6 biểu cảm
  c.strokeStyle = INK;
  c.lineWidth = 3.6;
  c.lineCap = 'round';
  c.beginPath();
  if (expr === 'tense') {
    c.moveTo(6, -15);
    c.lineTo(26, -11);
  } else if (expr === 'determined') {
    c.moveTo(6, -17);
    c.lineTo(27, -10);
  } else if (expr === 'sweat') {
    c.moveTo(6, -12);
    c.lineTo(25, -16);
  } else if (expr === 'shock') {
    c.moveTo(6, -19);
    c.quadraticCurveTo(16, -24, 27, -17);
  } else if (expr === 'relieved') {
    c.moveTo(7, -15);
    c.quadraticCurveTo(16, -18, 25, -14);
  } else {
    // focused
    c.moveTo(7, -14);
    c.lineTo(26, -13);
  }
  c.stroke();

  // Miệng thay đổi theo 6 biểu cảm
  c.strokeStyle = INK;
  c.lineWidth = 3.0;
  c.lineCap = 'round';
  if (expr === 'shock') {
    c.beginPath();
    c.ellipse(19, 16, 6.2, 5.2, 0, 0, TAU);
    c.fillStyle = '#2B1518';
    c.fill();
    c.stroke();
  } else if (expr === 'relieved') {
    c.beginPath();
    c.moveTo(11, 14);
    c.quadraticCurveTo(19, 19, 27, 13);
    c.stroke();
  } else if (expr === 'tense') {
    c.beginPath();
    c.moveTo(10, 16);
    c.quadraticCurveTo(18, 13, 27, 16);
    c.stroke();
  } else if (expr === 'sweat') {
    c.beginPath();
    c.moveTo(11, 16);
    c.quadraticCurveTo(18, 14, 25, 17);
    c.stroke();
  } else if (expr === 'determined') {
    c.beginPath();
    c.moveTo(10, 15);
    c.lineTo(27, 13);
    c.stroke();
  } else {
    // focused
    c.beginPath();
    c.moveTo(12, 15);
    c.lineTo(26, 15);
    c.stroke();
  }

  // Giọt mồ hôi căng thẳng cho expr === 'sweat' (và giọt nhỏ cho shock/tense)
  if (expr === 'sweat' || expr === 'shock') {
    const dropBob = Math.sin(tl * 3.8) * 1.8;
    const dx = -8;
    const dy = -11 + dropBob;
    const sc = expr === 'sweat' ? 1 : 0.72;
    c.save();
    c.translate(dx, dy);
    c.scale(sc, sc);
    c.beginPath();
    c.moveTo(0, -10);
    c.quadraticCurveTo(7, 1, 0, 7);
    c.quadraticCurveTo(-7, 1, 0, -10);
    c.closePath();
    c.fillStyle = '#7DD3FC';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 2.0;
    c.stroke();
    c.beginPath();
    c.arc(-1.5, 1, 1.4, 0, TAU);
    c.fillStyle = '#FFFFFF';
    c.fill();
    c.restore();
  }

  // Vệt giật mình cho shock
  if (expr === 'shock') {
    c.strokeStyle = '#F4B41A';
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(35, -34); c.lineTo(44, -44);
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
    // Đèn pin sinh tồn cầm tay
    rrect(-6, -10, 44, 18, 5);
    c.fillStyle = '#24313F';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3.6;
    c.stroke();

    // Đầu đèn mở rộng + thấu kính sáng vàng ấm
    rrect(32, -13, 14, 24, 4);
    c.fillStyle = '#3B4D61';
    c.fill();
    c.stroke();

    c.fillStyle = '#FFF9D6';
    c.fillRect(42, -9, 4.5, 16);

    // Nút bấm cao su đỏ-cam
    c.fillStyle = '#F4B41A';
    c.fillRect(10, -12, 8, 4);
    c.restore();
    return { tipX: 46 * s, tipY: -1 * s };
  }

  if (hold === 'radio') {
    // Bộ đàm cầm tay luôn dựng thẳng tự nhiên, có ăng-ten và đèn LED xanh nhấp nháy
    c.save();
    c.rotate(-armAngle);
    c.translate(4, -14);
    // Ăng-ten mảnh
    c.beginPath();
    c.moveTo(10, -10);
    c.lineTo(14, -46);
    c.strokeStyle = INK;
    c.lineWidth = 3.4;
    c.lineCap = 'round';
    c.stroke();

    // Thân máy bộ đàm
    rrect(-8, -12, 26, 42, 6);
    c.fillStyle = '#22303D';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3.6;
    c.stroke();

    // Khe loa
    c.strokeStyle = '#64748B';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-2, 8); c.lineTo(12, 8);
    c.moveTo(-2, 14); c.lineTo(12, 14);
    c.moveTo(-2, 20); c.lineTo(12, 20);
    c.stroke();

    // Đèn LED xanh lục nhấp nháy (nhanh hơn khi actionAt kích hoạt)
    const blinkFreq = actP > 0.1 ? 14 : 4.5;
    const ledOn = Math.sin(tl * blinkFreq) > -0.25;
    c.beginPath();
    c.arc(5, -2, 3.6, 0, TAU);
    c.fillStyle = ledOn ? '#2DD4BF' : '#134E4A';
    c.fill();
    if (ledOn) {
      c.beginPath();
      c.arc(5, -2, 7.5, 0, TAU);
      c.fillStyle = rgba('#2DD4BF', 0.35);
      c.fill();
    }

    // Sóng tín hiệu nhỏ khi nhấn nói (actionAt)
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
    // Chai nước sinh tồn dựng thẳng và nghiêng uống khi actionAt kích hoạt
    c.save();
    c.rotate(-armAngle - actP * 0.75);
    c.translate(6, -12);
    rrect(-10, -24, 22, 44, 6);
    c.fillStyle = '#BAE6FD';
    c.fill();
    // Mực nước bên trong
    rrect(-8, -6, 18, 24, 4);
    c.fillStyle = '#38BDF8';
    c.fill();
    rrect(-10, -24, 22, 44, 6);
    c.strokeStyle = INK;
    c.lineWidth = 3.4;
    c.stroke();
    // Cổ & nắp chai
    rrect(-5, -33, 12, 10, 3);
    c.fillStyle = '#0284C7';
    c.fill();
    c.stroke();
    c.restore();
    c.restore();
    return null;
  }

  if (hold === 'tool') {
    // Xà beng / dụng cụ đa năng sinh tồn
    c.save();
    c.translate(4, 0);
    c.rotate(-0.35 + actP * 0.45);
    // Cán bọc cam đất
    rrect(-12, -6, 26, 12, 4);
    c.fillStyle = ROLL_BASE;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3.2;
    c.stroke();
    // Thân thép và đầu móc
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
    // Bản đồ sơ đồ tòa nhà gấp nếp
    c.save();
    c.translate(10, -10);
    c.rotate(-0.12 + actP * 0.12);
    const pts = [
      [-6, -22], [14, -26], [36, -20], [34, 18], [12, 22], [-8, 16],
    ];
    strokePoly(pts, '#E2E8F0', 3.4);
    // Đường gấp và đường dẫn sinh tồn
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

function drawFrontArm(shX, shY, elbowAngle, forearmAngle, hold, tl, actP, isCloseup = false) {
  const upperLen = 58;
  const lowerLen = 56;
  const ex = shX + Math.cos(elbowAngle) * upperLen;
  const ey = shY + Math.sin(elbowAngle) * upperLen;
  const hx = ex + Math.cos(forearmAngle) * lowerLen;
  const hy = ey + Math.sin(forearmAngle) * lowerLen;

  // Bắp tay áo vàng
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // Viền ngoài + màu áo ống tay trên
  c.beginPath();
  c.moveTo(shX, shY);
  c.lineTo(ex, ey);
  c.strokeStyle = INK;
  c.lineWidth = 30;
  c.stroke();
  c.strokeStyle = PARKA_MID;
  c.lineWidth = 21;
  c.stroke();

  // Cẳng tay áo vàng
  c.beginPath();
  c.moveTo(ex, ey);
  c.lineTo(hx, hy);
  c.strokeStyle = INK;
  c.lineWidth = 26;
  c.stroke();
  c.strokeStyle = PARKA_HI;
  c.lineWidth = 17;
  c.stroke();

  // Bàn tay nắm
  c.save();
  c.translate(hx, hy);
  c.rotate(forearmAngle);
  let lensLocal = null;
  if (hold !== 'none') {
    lensLocal = drawHeldItem(hold, tl, actP, isCloseup, forearmAngle);
  }
  c.beginPath();
  c.ellipse(0, 0, 11, 9.5, 0, 0, TAU);
  c.fillStyle = SKIN_BASE;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3.6;
  c.stroke();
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

function drawBackArm(shX, shY, angle, len = 84) {
  const hx = shX + Math.cos(angle) * len;
  const hy = shY + Math.sin(angle) * len;
  c.save();
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(shX, shY);
  c.lineTo(hx, hy);
  c.strokeStyle = INK;
  c.lineWidth = 27;
  c.stroke();
  c.strokeStyle = PARKA_SH;
  c.lineWidth = 18;
  c.stroke();

  c.beginPath();
  c.arc(hx, hy, 8.5, 0, TAU);
  c.fillStyle = SKIN_SH;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3.4;
  c.stroke();
  c.restore();
}

function renderCloseup(e, tl, facing, expr, hold, rimCol, actP, blink) {
  const breathe = Math.sin(tl * 2.1) * 3.5;
  const headTilt = (expr === 'tense' ? 0.04 : expr === 'shock' ? -0.05 : 0) + actP * 0.04;

  // Khung chân dung cận vai-đầu lớn (~2.35x tỷ lệ chuẩn)
  c.save();
  c.translate(0, 60 + breathe);
  c.scale(2.35, 2.35);

  // Phần trên cuộn thảm & balo phía sau vai
  c.save();
  c.translate(-22, 175);
  drawBackpack(rimCol, 0.85);
  c.restore();

  // Vai & cổ áo parka vàng lớn
  const torso = [
    [-78, 120],
    [-44, 18],
    [48, 22],
    [82, 120],
  ];
  c.beginPath();
  c.moveTo(torso[0][0], torso[0][1]);
  for (let i = 1; i < torso.length; i++) c.lineTo(torso[i][0], torso[i][1]);
  c.closePath();
  c.fillStyle = PARKA_MID;
  c.fill();

  c.save();
  c.clip();
  c.fillStyle = PARKA_SH;
  c.fillRect(-84, 12, 62, 114);
  c.fillStyle = PARKA_HI;
  c.fillRect(16, 12, 70, 114);
  c.restore();

  c.strokeStyle = INK;
  c.lineWidth = 4.0;
  c.lineJoin = 'round';
  c.stroke();

  // Mũ áo gập & khóa kéo cổ áo
  c.beginPath();
  c.moveTo(-42, 22);
  c.quadraticCurveTo(-58, 6, -34, -2);
  c.lineTo(24, 10);
  c.lineTo(20, 32);
  c.closePath();
  c.fillStyle = PARKA_SH;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3.6;
  c.stroke();

  c.beginPath();
  c.moveTo(14, 24);
  c.lineTo(18, 120);
  c.strokeStyle = INK;
  c.lineWidth = 2.6;
  c.stroke();

  // Viền sáng ngược vai sau
  c.beginPath();
  c.moveTo(-43, 24);
  c.lineTo(-74, 114);
  c.strokeStyle = rimCol;
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.stroke();

  // Đầu & biểu cảm cận cảnh
  drawHead(2, -32, expr, blink, rimCol, tl, headTilt, true);

  // Vật cầm tay giơ lên gần mặt trong cảnh cận
  let lensLocal = null;
  if (hold !== 'none') {
    const raise = actP * 10;
    c.save();
    c.translate(58, 36 - raise);
    const armAng = hold === 'flashlight' ? -0.14 - actP * 0.12 : hold === 'radio' ? -0.35 : -0.18;
    c.rotate(armAng);
    lensLocal = drawHeldItem(hold, tl, actP, true, armAng);
    c.beginPath();
    c.ellipse(0, 0, 11, 9.5, 0, 0, TAU);
    c.fillStyle = SKIN_BASE;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3.2;
    c.stroke();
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

function renderWideSilhouette(e, tl, rimCol, hold, actP) {
  const breathe = Math.sin(tl * 2.2) * 2;
  c.save();
  c.scale(0.58, 0.58);

  // Bóng tiếp đất
  c.beginPath();
  c.ellipse(0, 2, 46, 11, 0, 0, TAU);
  c.fillStyle = 'rgba(4,9,14,0.5)';
  c.fill();

  c.translate(0, breathe);

  // Balo + cuộn thảm tối giản rõ mỏ neo
  rrect(-64, -276, 48, 22, 9);
  c.fillStyle = ROLL_BASE;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 5;
  c.stroke();

  rrect(-62, -254, 46, 112, 10);
  c.fillStyle = PACK_BASE;
  c.fill();
  c.stroke();

  // Hai chân silhouette
  strokePoly([[-20, -128], [4, -128], [-10, -12], [-30, -12]], PANTS_SH, 5);
  strokePoly([[0, -128], [22, -128], [32, -12], [10, -12]], PANTS_BASE, 5);

  // Áo parka vàng đặc trưng dễ nhận từ xa
  strokePoly([[-26, -268], [28, -266], [36, -124], [-34, -124]], PARKA_MID, 5);
  c.fillStyle = PARKA_HI;
  c.fillRect(14, -262, 16, 134);

  // Đầu silhouette
  c.beginPath();
  c.arc(6, -304, 30, 0, TAU);
  c.fillStyle = HAIR_COL;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 5;
  c.stroke();

  // Viền rim sáng ngược nổi bật giữa cảnh rộng
  c.beginPath();
  c.moveTo(-22, -314);
  c.quadraticCurveTo(-20, -334, 8, -334);
  c.moveTo(-60, -248);
  c.lineTo(-60, -150);
  c.strokeStyle = rimCol;
  c.lineWidth = 4;
  c.lineCap = 'round';
  c.stroke();

  let lensLocal = null;
  if (hold === 'flashlight') {
    const ang = -0.1 - actP * 0.14;
    c.beginPath();
    c.moveTo(10, -236);
    c.lineTo(86, -228 + Math.sin(ang) * 40);
    c.strokeStyle = INK;
    c.lineWidth = 24;
    c.lineCap = 'round';
    c.stroke();
    c.strokeStyle = PARKA_HI;
    c.lineWidth = 15;
    c.stroke();
    lensLocal = { x: 96 * 0.58, y: (-228 + Math.sin(ang) * 40 + breathe) * 0.58, angle: ang };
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

  let lensLocal = null;

  c.save();
  c.translate(x, y);
  c.scale(facing * s, s);

  if (pose === 'closeup_face') {
    lensLocal = renderCloseup(e, tl, facing, expr, hold, rimCol, actP, blink);
  } else if (pose === 'wide_silhouette') {
    lensLocal = renderWideSilhouette(e, tl, rimCol, hold, actP);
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
    const crouchDrop = crouchAmt * 78;

    // Bóng tiếp đất mềm
    c.beginPath();
    c.ellipse(isCrouch ? 8 : 0, 4, isCrouch ? 64 : 54, 13, 0, 0, TAU);
    c.fillStyle = 'rgba(4,9,14,0.46)';
    c.fill();

    // Tọa độ khớp hông & bàn chân
    const hipY = -132 + crouchDrop + walkBob;
    const backFootX = isWalk ? -stride * 38 - 6 : isCrouch ? -24 : -16;
    const frontFootX = isWalk ? stride * 38 + 10 : isCrouch ? 30 : 20;

    // 1. Tay sau (vung theo bước đi hoặc hơi giơ giữ thăng bằng)
    const backArmAng = isWalk ? 1.55 - stride * 0.45 : isCrouch ? 1.35 : 1.72;
    drawBackArm(-8 + crouchAmt * 14, -238 + crouchDrop + walkBob, backArmAng, isCrouch ? 72 : 84);

    // 2. Balo xanh rêu & cuộn thảm cam đất phía sau lưng
    c.save();
    c.translate(crouchAmt * 10, crouchDrop + walkBob);
    if (crouchAmt > 0) c.rotate(crouchAmt * 0.12);
    drawBackpack(rimCol, 1);
    c.restore();

    // 3. Hai chân & giày boot
    drawLeg(-8 + crouchAmt * 6, hipY, backFootX, -stepLiftBack, true, rimCol, crouchAmt);
    drawLeg(10 + crouchAmt * 8, hipY, frontFootX, -stepLiftFront, false, rimCol, crouchAmt);

    // 4. Thân áo khoác parka vàng nghệ (#E5A319 / #FFD562)
    c.save();
    c.translate(0, crouchDrop + walkBob);
    drawParkaTorso(rimCol, crouchAmt);
    c.restore();

    // 5. Đầu & mặt 3/4 với biểu cảm + chớp mắt
    const headX = 10 + crouchAmt * 22;
    const headY = -308 + crouchDrop + walkBob + (isCrouch ? 16 : 0);
    const headTilt =
      (isCrouch ? 0.14 : isAct ? 0.08 : 0) +
      (expr === 'shock' ? -0.06 : 0) +
      (hold === 'none' ? actP * 0.08 : actP * 0.03);
    drawHead(headX, headY, expr, blink, rimCol, tl, headTilt, false);

    // 6. Tay trước + vật cầm tay (hold) + chuyển động actionAt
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

    lensLocal = drawFrontArm(shX, shY, elbowAng, forearmAng, hold, tl, actP, false);
  }

  c.restore();

  // Luồng sáng đèn pin volumetric + hạt bụi khi cầm flashlight & e.beam !== false
  if (hold === 'flashlight' && e.beam !== false && lensLocal) {
    const beamX = x + lensLocal.x * facing * s;
    const beamY = y + lensLocal.y * s;
    const worldAngle = facing === 1 ? lensLocal.angle : Math.PI - lensLocal.angle;
    const beamLen = (e.beamLen ?? (pose === 'wide_silhouette' ? 520 : 840)) * (e.s ?? 1) * K;
    const spread = e.beamSpread ?? 0.34;
    const alpha = e.beamAlpha ?? (T.time === 'day' ? 0.16 : 0.36);

    drawFlashlightBeam(beamX, beamY, worldAngle, beamLen, spread, tl, alpha, e.beamColor || T.beam);
    drawDustCone(beamX, beamY, worldAngle, beamLen, spread, tl, e.dustCount ?? 36, e.dustSeed || 'hero-beam');
  }
};
