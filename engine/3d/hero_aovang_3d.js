// Nhân vật 3D Anh Áo Vàng chi tiết cao (Stylized Vinyl Cinema · 3 mỏ neo IP · ống tay TubeGeometry liền khối · mặt 512×512 cached)
import * as THREE from 'three';
import { clamp, lerp, seg, eo, TAU } from '../core/ctx.js';
import { createFabricBumpMap } from './pbr_textures.js';
import { createVolumetricConeMesh, create3DDustMotes } from './materials_and_fx.js';

const COL = {
  parka: '#E5A319',
  parkaTrim: '#C98A0F',
  parkaHi: '#F3BA3B',
  collarIn: '#18222C',
  pack: '#2D4034',
  packDark: '#1D2B22',
  packStrap: '#151D24',
  roll: '#C8502C',
  rollDark: '#8E3317',
  skin: '#D99E76',
  skinShade: '#BC7E58',
  hair: '#131C28',
  brow: '#0C121B',
  pants: '#26313E',
  pantsDark: '#1B232D',
  boot: '#4B3222',
  bootSole: '#20150E',
  metal: '#BDC9D4',
};

function isBlinking(tl, blinkAt) {
  if (Array.isArray(blinkAt)) {
    for (const bt of blinkAt) {
      if (tl >= bt && tl <= bt + 0.16) return true;
    }
  }
  const cycle = ((tl % 3.6) + 3.6) % 3.6;
  return cycle > 3.42 && cycle < 3.56;
}

function makeBeveledBox(w, h, d, r = 0.01, segs = 2) {
  const hw = Math.max(0.003, w * 0.5 - r);
  const hh = Math.max(0.003, h * 0.5 - r);
  const rr = Math.min(r, w * 0.45, h * 0.45, d * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw, -hh - rr);
  s.lineTo(hw, -hh - rr);
  s.quadraticCurveTo(hw + rr, -hh - rr, hw + rr, -hh);
  s.lineTo(hw + rr, hh);
  s.quadraticCurveTo(hw + rr, hh + rr, hw, hh + rr);
  s.lineTo(-hw, hh + rr);
  s.quadraticCurveTo(-hw - rr, hh + rr, -hw - rr, hh);
  s.lineTo(-hw - rr, -hh);
  s.quadraticCurveTo(-hw - rr, -hh - rr, -hw, -hh - rr);

  const depth = Math.max(0.002, d - rr * 2);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: rr > 0.0005,
    bevelThickness: rr,
    bevelSize: rr,
    bevelSegments: segs,
    curveSegments: 6,
  });
  geo.center();
  return geo;
}

function makeTubeMesh(points, radius, tSegs, rSegs, mat) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.45);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, tSegs, radius, rSegs, false), mat);
}

// Tạo họa tiết đầu cuộn xoắn ốc cho cuộn thảm cam đất (không bị rỗng đen)
function makeBedrollEndTexture() {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#B84523';
  ctx.fillRect(0, 0, S, S);

  ctx.strokeStyle = '#73250E';
  ctx.lineWidth = 10;
  ctx.beginPath();
  const cx = S * 0.5;
  const cy = S * 0.5;
  for (let a = 0; a < Math.PI * 8.5; a += 0.12) {
    const rad = (a / (Math.PI * 8.5)) * (S * 0.45);
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (a === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.strokeStyle = '#DF6842';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, S * 0.47, 0, TAU);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: false };
  return tex;
}

// Tạo họa tiết bản đồ sinh tồn cầm tay
function makeMapTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 192;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#d8e2ea';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  for (let x = 24; x < 240; x += 28) {
    ctx.beginPath(); ctx.moveTo(x, 14); ctx.lineTo(x, 178); ctx.stroke();
  }
  for (let y = 20; y < 180; y += 26) {
    ctx.beginPath(); ctx.moveTo(14, y); ctx.lineTo(242, y); ctx.stroke();
  }
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 220, 156);
  ctx.strokeStyle = '#E5A319';
  ctx.lineWidth = 5;
  ctx.setLineDash([10, 6]);
  ctx.beginPath(); ctx.moveTo(46, 140); ctx.lineTo(132, 92); ctx.lineTo(208, 44); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(194, 34); ctx.lineTo(216, 56); ctx.moveTo(216, 34); ctx.lineTo(194, 56); ctx.stroke();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: false };
  return tex;
}

// Điêu khắc hình khối đầu 3D stylized (trán tròn, gò má gọn, quai hàm thanh tú, UV mặt trước mượt)
function buildStylizedHeadGeometry() {
  const geo = new THREE.SphereGeometry(1, 44, 36);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  const rx = 0.125;
  const ry = 0.146;
  const rz = 0.132;

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i);
    const ny = pos.getY(i);
    const nz = pos.getZ(i);

    let x = nx * rx;
    let y = ny * ry;
    let z = nz * rz;

    // Gò má và đường quai hàm thuôn gọn ở nửa dưới
    if (ny < 0) {
      const low = Math.min(1, -ny);
      const jawTaper = 1 - Math.pow(low, 1.35) * 0.28;
      x *= jawTaper;
      z *= 1 - Math.pow(low, 1.55) * 0.14;
      if (nz > 0) {
        z += Math.max(0, low - 0.25) * nz * 0.024;
      }
    } else if (Math.abs(nx) > 0.55 && ny < 0.65) {
      x *= 0.965;
    }

    // Làm phẳng nhẹ vùng hốc mắt để mắt 512x512 đọc sắc nét không bị méo cầu
    if (nz > 0.45 && Math.abs(ny) < 0.55) {
      z -= (nz - 0.45) * 0.014;
    }

    pos.setXYZ(i, x, y, z);

    if (z > -0.02) {
      const angX = Math.atan2(x, Math.max(0.015, z));
      const u = clamp(0.5 + angX / (Math.PI * 0.88), 0.04, 0.96);
      const v = clamp(0.48 + (y / ry) * 0.44, 0.04, 0.96);
      uv.setXY(i, u, v);
    } else {
      const u = x >= 0 ? 0.98 : 0.02;
      const v = clamp(0.48 + (y / ry) * 0.44, 0.04, 0.96);
      uv.setXY(i, u, v);
    }
  }

  geo.computeVertexNormals();
  return geo;
}

// Điêu khắc sống mũi 3D thon gọn, vát mềm kiểu hoạt hình điện ảnh (không dùng khối hộp vuông)
function buildStylizedNoseGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.022);
  shape.quadraticCurveTo(0.006, 0.008, 0.011, -0.010);
  shape.quadraticCurveTo(0.013, -0.019, 0.0, -0.020);
  shape.quadraticCurveTo(-0.013, -0.019, -0.011, -0.010);
  shape.quadraticCurveTo(-0.006, 0.008, 0, 0.022);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.004,
    bevelSegments: 3,
    curveSegments: 8,
  });
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    // Thuôn phần sống mũi trên áp sát vào trán, nhô nhẹ ở chóp mũi
    if (pz > 0.004) {
      const t = clamp((0.022 - py) / 0.042, 0, 1);
      pos.setZ(i, pz * (0.35 + t * 0.82));
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// Vẽ khuôn mặt stylized 512×512 (chỉ vẽ lại khi expr hoặc blink thay đổi!)
function drawStylizedFaceCanvas(ctx, S, expr, blink) {
  ctx.fillStyle = COL.skin;
  ctx.fillRect(0, 0, S, S);

  // Vệt ửng ấm nhẹ trên gò má (tắt dần về 0 trước mép UV nên hoàn toàn không có vệt cắt!)
  for (const cx of [162, 350]) {
    const cg = ctx.createRadialGradient(cx, 294, 4, cx, 294, 42);
    cg.addColorStop(0, 'rgba(205, 108, 72, 0.24)');
    cg.addColorStop(1, 'rgba(205, 108, 72, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, 294, 42, 0, TAU);
    ctx.fill();
  }

  // Bóng nhẹ hốc mắt hòa màu mượt vào nền da
  for (const ex of [188, 324]) {
    const eg = ctx.createRadialGradient(ex, 236, 8, ex, 236, 44);
    eg.addColorStop(0, 'rgba(155, 92, 56, 0.20)');
    eg.addColorStop(1, 'rgba(155, 92, 56, 0)');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(ex, 236, 44, 0, TAU);
    ctx.fill();
  }

  const eyeYs = 240;
  const eyeXs = [188, 324];
  const eyeH = expr === 'shock' ? 27 : expr === 'tense' ? 16 : expr === 'relieved' ? 18 : 22;

  if (blink) {
    ctx.strokeStyle = '#091017';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    for (const ex of eyeXs) {
      ctx.beginPath();
      ctx.moveTo(ex - 28, eyeYs - 2);
      ctx.quadraticCurveTo(ex, eyeYs + 12, ex + 28, eyeYs - 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(123, 77, 51, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(ex - 20, eyeYs - 10);
      ctx.quadraticCurveTo(ex, eyeYs - 14, ex + 20, eyeYs - 10);
      ctx.stroke();
      ctx.strokeStyle = '#091017';
      ctx.lineWidth = 7.5;
    }
  } else {
    const irisR = expr === 'shock' ? 13.5 : 16.5;
    const pupilR = expr === 'shock' ? 7.5 : 10.2;

    for (let i = 0; i < 2; i++) {
      const ex = eyeXs[i];
      const lookShift = expr === 'tense' ? 1.5 : 0;

      // Tròng trắng sclera + bóng mi trên
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex, eyeYs, 28, eyeH, 0, 0, TAU);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.clip();

      ctx.fillStyle = '#DCE5EE';
      ctx.fillRect(ex - 30, eyeYs - eyeH, 60, eyeH * 0.42);

      // Mống mắt nâu trầm ấm + viền sáng hổ phách dưới
      const ix = ex + lookShift;
      const iy = eyeYs + 1;
      const irisG = ctx.createLinearGradient(ix, iy - irisR, ix, iy + irisR);
      irisG.addColorStop(0, '#1B110C');
      irisG.addColorStop(0.58, '#3B2317');
      irisG.addColorStop(1, '#684028');
      ctx.beginPath();
      ctx.arc(ix, iy, irisR, 0, TAU);
      ctx.fillStyle = irisG;
      ctx.fill();

      // Con ngươi đậm & 2 điểm bắt sáng cinema
      ctx.beginPath();
      ctx.arc(ix, iy, pupilR, 0, TAU);
      ctx.fillStyle = '#091017';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ix - 5.5, iy - 6.0, 4.6, 0, TAU);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ix + 5.2, iy + 5.4, 2.2, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.fill();
      ctx.restore();

      // Viền mắt & hàng mi trên graphic novel đậm nét
      ctx.strokeStyle = '#091017';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(ex, eyeYs, 28, eyeH, 0, 0, TAU);
      ctx.stroke();

      ctx.lineWidth = 7.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - 30, eyeYs - eyeH * 0.28);
      ctx.quadraticCurveTo(ex, eyeYs - eyeH * 1.18, ex + 30, eyeYs - eyeH * 0.24);
      ctx.stroke();
    }
  }

  // Nếp nhăn cau mày & quầng căng thẳng
  if (expr === 'tense' || expr === 'determined' || expr === 'sweat') {
    ctx.strokeStyle = '#9D6240';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(251, 198); ctx.lineTo(251, 214);
    ctx.moveTo(261, 198); ctx.lineTo(261, 214);
    ctx.stroke();

    if (expr === 'tense' || expr === 'sweat') {
      ctx.strokeStyle = 'rgba(130, 74, 44, 0.55)';
      ctx.lineWidth = 2.6;
      for (const ex of eyeXs) {
        ctx.beginPath();
        ctx.moveTo(ex - 16, eyeYs + eyeH + 7);
        ctx.quadraticCurveTo(ex, eyeYs + eyeH + 12, ex + 16, eyeYs + eyeH + 7);
        ctx.stroke();
      }
    }
  }

  // Miệng biểu đạt 6 cảm xúc + bóng môi dưới
  const my = 342;
  ctx.strokeStyle = '#091017';
  ctx.lineWidth = 5.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (expr === 'shock') {
    ctx.beginPath();
    ctx.ellipse(256, my + 4, 17, 15, 0, 0, TAU);
    ctx.fillStyle = '#2B1518';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(246, my - 8, 20, 4.5);
  } else if (expr === 'relieved') {
    ctx.beginPath();
    ctx.moveTo(222, my - 2);
    ctx.quadraticCurveTo(256, my + 16, 290, my - 3);
    ctx.stroke();
  } else if (expr === 'tense') {
    ctx.beginPath();
    ctx.moveTo(222, my + 4);
    ctx.quadraticCurveTo(256, my - 5, 290, my + 4);
    ctx.stroke();
  } else if (expr === 'sweat') {
    ctx.beginPath();
    ctx.moveTo(224, my + 4);
    ctx.quadraticCurveTo(242, my - 3, 258, my + 2);
    ctx.quadraticCurveTo(274, my + 7, 288, my + 1);
    ctx.stroke();
  } else if (expr === 'determined') {
    ctx.beginPath();
    ctx.moveTo(222, my + 4);
    ctx.quadraticCurveTo(256, my + 2, 292, my - 5);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(228, my);
    ctx.quadraticCurveTo(256, my + 3, 284, my);
    ctx.stroke();
  }

  // Đường nhấn môi dưới
  ctx.strokeStyle = '#A86B46';
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.moveTo(243, my + 20);
  ctx.quadraticCurveTo(256, my + 23, 269, my + 20);
  ctx.stroke();
}

// Cập nhật ống tay áo TubeGeometry liên tục theo đường cong CatmullRomCurve3 bằng Bishop parallel transport (zero twist/zero seam)
function createContinuousSleeveRig(tSegs, rSegs, mat, cuffMat, skinMat, sideSign) {
  const initCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.18, 0.04),
    new THREE.Vector3(0, -0.36, 0.08),
  ]);
  const geo = new THREE.TubeGeometry(initCurve, tSegs, 0.056, rSegs, false);
  const mesh = new THREE.Mesh(geo, mat);

  // Cổ tay bo chun + bàn tay khớp ngón nắm được vật dụng
  const wristPivot = new THREE.Group();
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.051, 0.046, 16), cuffMat);
  cuff.rotation.x = Math.PI * 0.5;
  cuff.position.z = -0.01;
  wristPivot.add(cuff);

  const handGroup = new THREE.Group();
  const palm = new THREE.Mesh(makeBeveledBox(0.056, 0.032, 0.068, 0.008, 1), skinMat);
  palm.position.set(0, 0, 0.040);
  handGroup.add(palm);

  const fingerJoints = [];
  for (let f = 0; f < 4; f++) {
    const fPivot = new THREE.Group();
    fPivot.position.set(lerp(-0.021, 0.021, f / 3) * sideSign, 0.003, 0.072);
    const prox = new THREE.Mesh(new THREE.CapsuleGeometry(0.0068, 0.020, 4, 8), skinMat);
    prox.rotation.x = Math.PI * 0.5;
    prox.position.z = 0.014;
    const dist = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.016, 4, 8), skinMat);
    dist.rotation.x = Math.PI * 0.85;
    dist.position.set(0, -0.010, 0.028);
    fPivot.add(prox, dist);
    handGroup.add(fPivot);
    fingerJoints.push(fPivot);
  }

  const thumbPivot = new THREE.Group();
  thumbPivot.position.set(-0.028 * sideSign, 0.004, 0.032);
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, 0.024, 4, 8), skinMat);
  thumb.rotation.x = Math.PI * 0.42;
  thumb.rotation.z = 0.45 * sideSign;
  thumb.position.set(-0.012 * sideSign, -0.008, 0.018);
  thumbPivot.add(thumb);
  handGroup.add(thumbPivot);

  wristPivot.add(handGroup);

  const _pt = new THREE.Vector3();
  const _t0 = new THREE.Vector3();
  const _t1 = new THREE.Vector3();
  const _n = new THREE.Vector3();
  const _b = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _up = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _mat = new THREE.Matrix4();
  const _radii = [0.068, 0.062, 0.056, 0.052, 0.045];

  function evalRadius(u) {
    const f = u * (_radii.length - 1);
    const idx = Math.min(_radii.length - 2, Math.floor(f));
    return lerp(_radii[idx], _radii[idx + 1], f - idx);
  }

  function updateArm(ctrlPts, palmUpHint, wristRoll = 0, fingerCurl = 0.35) {
    const curve = new THREE.CatmullRomCurve3(ctrlPts, false, 'catmullrom', 0.45);
    const pos = geo.attributes.position;

    curve.getTangent(0, _t0).normalize();
    _n.set(sideSign, 0, -0.2);
    _n.addScaledVector(_t0, -_n.dot(_t0));
    if (_n.lengthSq() < 1e-4) _n.set(0, 1, 0).addScaledVector(_t0, -_t0.y);
    _n.normalize();

    for (let i = 0; i <= tSegs; i++) {
      const u = i / tSegs;
      curve.getPointAt(u, _pt);
      curve.getTangentAt(u, _t1).normalize();
      if (i > 0) {
        _q.setFromUnitVectors(_t0, _t1);
        _n.applyQuaternion(_q).normalize();
        _t0.copy(_t1);
      }
      _b.crossVectors(_t1, _n).normalize();
      const rad = evalRadius(u);

      for (let j = 0; j <= rSegs; j++) {
        const v = (j / rSegs) * TAU;
        const sinV = -Math.sin(v);
        const cosV = Math.cos(v);
        const vx = _pt.x + rad * (cosV * _n.x + sinV * _b.x);
        const vy = _pt.y + rad * (cosV * _n.y + sinV * _b.y);
        const vz = _pt.z + rad * (cosV * _n.z + sinV * _b.z);
        const vIdx = i * (rSegs + 1) + j;
        pos.setXYZ(vIdx, vx, vy, vz);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    geo.computeBoundingBox();

    // Đặt cổ tay & bàn tay thẳng mượt theo tiếp tuyến điểm cuối ống tay
    wristPivot.position.copy(_pt);
    _up.copy(palmUpHint).addScaledVector(_t1, -palmUpHint.dot(_t1));
    if (_up.lengthSq() < 1e-4) _up.set(0, 1, 0).addScaledVector(_t1, -_t1.y);
    _up.normalize();
    _right.crossVectors(_up, _t1).normalize();
    _mat.makeBasis(_right, _up, _t1);
    wristPivot.quaternion.setFromRotationMatrix(_mat);
    if (wristRoll) wristPivot.rotateZ(wristRoll);

    for (const fp of fingerJoints) fp.rotation.x = fingerCurl;
    thumbPivot.rotation.x = fingerCurl * 0.65;
  }

  return { mesh, wristPivot, handGroup, updateArm };
}

export function createHero3D(opts = {}) {
  const pose = opts.pose || 'stand_alert';
  const expr = opts.expr || 'focused';
  const hold = opts.hold ?? opts.held ?? 'none';
  const beamOn = opts.beam !== false;
  const beamColor = opts.beamColor || '#FFE88A';

  const group = new THREE.Group();
  const fabricBump = createFabricBumpMap(5, 5);
  const packBump = createFabricBumpMap(7, 7);

  const parkaMat = new THREE.MeshStandardMaterial({
    color: COL.parka,
    bumpMap: fabricBump,
    bumpScale: 0.008,
    roughness: 0.56,
    metalness: 0.02,
  });
  const parkaTrimMat = new THREE.MeshStandardMaterial({
    color: COL.parkaTrim,
    bumpMap: fabricBump,
    bumpScale: 0.006,
    roughness: 0.60,
  });
  const collarInMat = new THREE.MeshStandardMaterial({ color: COL.collarIn, roughness: 0.78 });
  const packMat = new THREE.MeshStandardMaterial({
    color: COL.pack,
    bumpMap: packBump,
    bumpScale: 0.011,
    roughness: 0.68,
  });
  const packDarkMat = new THREE.MeshStandardMaterial({ color: COL.packDark, roughness: 0.72 });
  const strapMat = new THREE.MeshStandardMaterial({ color: COL.packStrap, roughness: 0.62, metalness: 0.12 });
  const metalMat = new THREE.MeshStandardMaterial({ color: COL.metal, metalness: 0.86, roughness: 0.24 });
  const rollMat = new THREE.MeshStandardMaterial({
    color: COL.roll,
    bumpMap: fabricBump,
    bumpScale: 0.01,
    roughness: 0.66,
  });
  const rollEndTex = makeBedrollEndTexture();
  const rollEndMat = new THREE.MeshStandardMaterial({ map: rollEndTex, roughness: 0.72 });

  const skinMat = new THREE.MeshStandardMaterial({ color: COL.skin, roughness: 0.58, metalness: 0.01 });
  const skinShadeMat = new THREE.MeshStandardMaterial({ color: COL.skinShade, roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#182332', roughness: 0.62, metalness: 0.06 });
  const browMat = new THREE.MeshStandardMaterial({ color: COL.brow, roughness: 0.56 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: COL.pants, bumpMap: fabricBump, bumpScale: 0.007, roughness: 0.74 });
  const pantsDarkMat = new THREE.MeshStandardMaterial({ color: COL.pantsDark, roughness: 0.78 });
  const bootMat = new THREE.MeshStandardMaterial({ color: COL.boot, roughness: 0.56 });
  const soleMat = new THREE.MeshStandardMaterial({ color: COL.bootSole, roughness: 0.88 });

  // Dynamic 512x512 face CanvasTexture (tạo 1 lần, chỉ vẽ lại khi (expr, blink) đổi)
  const FACE_SZ = 512;
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = FACE_SZ;
  faceCanvas.height = FACE_SZ;
  const faceCtx = faceCanvas.getContext('2d');
  const faceTexture = new THREE.CanvasTexture(faceCanvas);
  faceTexture.colorSpace = THREE.SRGBColorSpace;
  faceTexture.anisotropy = 4;
  faceTexture.userData = { shared: false };

  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTexture,
    roughness: 0.54,
    metalness: 0.02,
  });

  // Phân cấp xương nhân vật
  const rootRig = new THREE.Group();
  group.add(rootRig);

  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, 0.80, 0);
  rootRig.add(pelvisPivot);

  const torsoPivot = new THREE.Group();
  pelvisPivot.add(torsoPivot);

  // ── 1. THÂN ÁO KHOÁC PARKA VÀNG NGHỆ (LatheGeometry + nẹp khóa kéo + dây rút + nắp túi + mũ gập) ──
  const parkaPts = [
    new THREE.Vector2(0.228, -0.09),
    new THREE.Vector2(0.214, 0.04),
    new THREE.Vector2(0.194, 0.17),
    new THREE.Vector2(0.208, 0.32),
    new THREE.Vector2(0.220, 0.44),
    new THREE.Vector2(0.165, 0.52),
    new THREE.Vector2(0.105, 0.55),
  ];
  const parkaGeo = new THREE.LatheGeometry(parkaPts, 28);
  parkaGeo.scale(1.06, 1.0, 0.78);
  const parkaBody = new THREE.Mesh(parkaGeo, parkaMat);
  torsoPivot.add(parkaBody);

  // Gấu áo tối màu & nẹp khóa kéo giữa ngực
  const hemLiner = new THREE.Mesh(new THREE.CylinderGeometry(0.220, 0.224, 0.028, 24), collarInMat);
  hemLiner.scale.set(1.04, 1, 0.76);
  hemLiner.position.y = -0.092;
  torsoPivot.add(hemLiner);

  const stormFlap = new THREE.Mesh(makeBeveledBox(0.046, 0.59, 0.024, 0.006, 1), parkaTrimMat);
  stormFlap.position.set(0, 0.215, 0.164);
  torsoPivot.add(stormFlap);

  const zipPull = new THREE.Mesh(makeBeveledBox(0.014, 0.028, 0.010, 0.002, 1), metalMat);
  zipPull.position.set(0, 0.495, 0.180);
  torsoPivot.add(zipPull);

  for (const by of [0.02, 0.16, 0.30, 0.43]) {
    const snap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 10), metalMat);
    snap.rotation.x = Math.PI * 0.5;
    snap.position.set(0, by, 0.177);
    torsoPivot.add(snap);
  }

  // Cổ áo đứng ngoài vàng & lót nỉ tối bên trong + khoen dây rút cổ áo
  const collarOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.125, 0.11, 22, 1, true), parkaMat);
  collarOuter.position.set(0, 0.57, 0.005);
  const collarInner = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.118, 0.112, 22, 1, true), collarInMat);
  collarInner.material = collarInMat.clone();
  collarInner.material.side = THREE.BackSide;
  collarInner.position.set(0, 0.57, 0.005);
  torsoPivot.add(collarOuter, collarInner);

  for (const sx of [-1, 1]) {
    const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0025, 8, 12), metalMat);
    eyelet.position.set(sx * 0.048, 0.535, 0.112);
    const cord = makeTubeMesh([
      new THREE.Vector3(sx * 0.048, 0.535, 0.116),
      new THREE.Vector3(sx * 0.054, 0.470, 0.166),
      new THREE.Vector3(sx * 0.052, 0.375, 0.178),
    ], 0.0045, 8, 6, strapMat);
    const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.018, 8), metalMat);
    aglet.position.set(sx * 0.052, 0.368, 0.179);
    torsoPivot.add(eyelet, cord, aglet);

    // Túi ngực & túi hông có nắp đổ bóng
    const chestFlap = new THREE.Mesh(makeBeveledBox(0.088, 0.036, 0.018, 0.004, 1), parkaTrimMat);
    chestFlap.position.set(sx * 0.105, 0.355, 0.158);
    chestFlap.rotation.y = sx * 0.22;
    const hipPocket = new THREE.Mesh(makeBeveledBox(0.11, 0.115, 0.024, 0.006, 1), parkaTrimMat);
    hipPocket.position.set(sx * 0.125, 0.06, 0.164);
    hipPocket.rotation.y = sx * 0.28;
    const hipFlap = new THREE.Mesh(makeBeveledBox(0.115, 0.034, 0.028, 0.005, 1), parkaMat);
    hipFlap.position.set(sx * 0.125, 0.112, 0.168);
    hipFlap.rotation.y = sx * 0.28;
    torsoPivot.add(chestFlap, hipPocket, hipFlap);

    // Chỏm vai nối mượt vào ống tay TubeGeometry (gọn bên trong mép áo)
    const shCap = new THREE.Mesh(new THREE.SphereGeometry(0.066, 16, 12), parkaMat);
    shCap.scale.set(0.92, 0.96, 0.92);
    shCap.position.set(sx * 0.192, 0.448, 0.0);
    torsoPivot.add(shCap);
  }

  // Mũ áo parka gập xếp lớp gọn sau gáy (nằm cân đối phía sau cổ, không thò cục tròn ra vai)
  const hoodFoldOuter = makeTubeMesh([
    new THREE.Vector3(-0.095, 0.510, -0.055),
    new THREE.Vector3(-0.065, 0.495, -0.125),
    new THREE.Vector3(0.0, 0.488, -0.148),
    new THREE.Vector3(0.065, 0.495, -0.125),
    new THREE.Vector3(0.095, 0.510, -0.055),
  ], 0.036, 16, 10, parkaMat);
  const hoodFoldInner = makeTubeMesh([
    new THREE.Vector3(-0.080, 0.528, -0.055),
    new THREE.Vector3(0.0, 0.515, -0.122),
    new THREE.Vector3(0.080, 0.528, -0.055),
  ], 0.022, 12, 8, parkaTrimMat);
  torsoPivot.add(hoodFoldOuter, hoodFoldInner);

  // ── 2. BALO SINH TỒN XANH RÊU (#2D4034) + MOLLE + CARABINER + BI-ĐÔNG + CUỘN THẢM (#C8502C) ──
  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.26, -0.19);
  torsoPivot.add(packGroup);

  const packMain = new THREE.Mesh(makeBeveledBox(0.32, 0.41, 0.18, 0.024, 2), packMat);
  packGroup.add(packMain);
  const packLid = new THREE.Mesh(makeBeveledBox(0.33, 0.09, 0.195, 0.022, 2), packDarkMat);
  packLid.position.set(0, 0.18, 0.005);
  packGroup.add(packLid);

  const frontPouch = new THREE.Mesh(makeBeveledBox(0.25, 0.19, 0.075, 0.016, 2), packDarkMat);
  frontPouch.position.set(0, -0.07, -0.115);
  packGroup.add(frontPouch);

  // 4 dải dây đai MOLLE ngang + khóa gài + móc carabiner kim loại
  for (let m = 0; m < 4; m++) {
    const molle = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.016, 0.012), strapMat);
    molle.position.set(0, -0.13 + m * 0.042, -0.154);
    packGroup.add(molle);
  }
  for (const bx of [-0.085, 0.085]) {
    const vStrap = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.34, 0.016), strapMat);
    vStrap.position.set(bx, 0.05, -0.105);
    const buckle = new THREE.Mesh(makeBeveledBox(0.036, 0.038, 0.024, 0.004, 1), strapMat);
    buckle.position.set(bx, 0.04, -0.112);
    packGroup.add(vStrap, buckle);
  }

  const carabiner = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0055, 8, 16), metalMat);
  carabiner.position.set(-0.09, 0.02, -0.164);
  carabiner.rotation.y = 0.25;
  packGroup.add(carabiner);

  // Túi hông & bình nước kim loại bên hông balo
  const sidePocket = new THREE.Mesh(makeBeveledBox(0.06, 0.22, 0.11, 0.014, 1), packDarkMat);
  sidePocket.position.set(-0.185, -0.06, -0.01);
  const canteenPouch = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.14, 14), packDarkMat);
  canteenPouch.position.set(0.19, -0.09, 0.0);
  const canteenBody = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.040, 0.18, 14), metalMat);
  canteenBody.position.set(0.19, -0.02, 0.0);
  const canteenCap = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.024, 12), strapMat);
  canteenCap.position.set(0.19, 0.082, 0.0);
  packGroup.add(sidePocket, canteenPouch, canteenBody, canteenCap);

  // Quai đeo vai ôm qua vai áo parka (nằm nổi gọn bên ngoài thân áo) + dây đai khóa ngực phía trước
  for (const sx of [-1, 1]) {
    const shStrap = makeTubeMesh([
      new THREE.Vector3(sx * 0.115, 0.45, -0.10),
      new THREE.Vector3(sx * 0.135, 0.525, 0.025),
      new THREE.Vector3(sx * 0.132, 0.470, 0.146),
      new THREE.Vector3(sx * 0.126, 0.375, 0.184),
      new THREE.Vector3(sx * 0.134, 0.220, 0.182),
      new THREE.Vector3(sx * 0.194, 0.105, 0.144),
      new THREE.Vector3(sx * 0.228, 0.065, 0.0),
      new THREE.Vector3(sx * 0.178, 0.050, -0.115),
    ], 0.015, 24, 8, strapMat);
    torsoPivot.add(shStrap);
  }
  const sternumStrap = makeTubeMesh([
    new THREE.Vector3(-0.126, 0.325, 0.186),
    new THREE.Vector3(0, 0.325, 0.196),
    new THREE.Vector3(0.126, 0.325, 0.186),
  ], 0.0095, 10, 6, strapMat);
  const sternumClip = new THREE.Mesh(makeBeveledBox(0.040, 0.028, 0.016, 0.003, 1), metalMat);
  sternumClip.position.set(0, 0.325, 0.198);
  torsoPivot.add(sternumStrap, sternumClip);

  // Cuộn thảm cam đất (#C8502C) có rãnh xốp & đầu xoắn ốc gắn đỉnh balo
  const rollPts = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const yOff = (u - 0.5) * 0.38;
    const pinch =
      Math.exp(-Math.pow((u - 0.26) * 14, 2)) * 0.008 +
      Math.exp(-Math.pow((u - 0.74) * 14, 2)) * 0.008;
    rollPts.push(new THREE.Vector2(0.078 - pinch, yOff));
  }
  const rollGeo = new THREE.LatheGeometry(rollPts, 24);
  rollGeo.rotateZ(Math.PI * 0.5);
  const rollBody = new THREE.Mesh(rollGeo, rollMat);
  rollBody.position.set(0, 0.295, -0.02);
  packGroup.add(rollBody);

  for (const sx of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.077, 24), rollEndMat);
    cap.rotation.y = sx * Math.PI * 0.5;
    cap.position.set(sx * 0.191, 0.295, -0.02);
    packGroup.add(cap);

    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.079, 0.010, 8, 22), strapMat);
    strap.rotation.y = Math.PI * 0.5;
    strap.position.set(sx * 0.095, 0.295, -0.02);
    packGroup.add(strap);
  }

  // ── 3. ĐẦU & KHUÔN MẶT BIỂU CẢM STYLIZED (Kiểu 2) ──
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.72, 0.015);
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.14, 16), skinShadeMat);
  neck.position.set(0, -0.145, -0.01);
  headPivot.add(neck);

  const headMesh = new THREE.Mesh(buildStylizedHeadGeometry(), faceMat);
  headPivot.add(headMesh);

  // Sống mũi & đầu mũi 3D điêu khắc thanh gọn
  const nose = new THREE.Mesh(buildStylizedNoseGeometry(), skinMat);
  nose.position.set(0, -0.006, 0.123);
  nose.rotation.x = -0.08;
  headPivot.add(nose);

  // Hai tai 3D + vành trong
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(makeBeveledBox(0.018, 0.046, 0.028, 0.007, 1), skinMat);
    ear.position.set(sx * 0.122, -0.008, -0.012);
    ear.rotation.y = sx * 0.22;
    const earHollow = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), skinShadeMat);
    earHollow.scale.set(0.4, 1.1, 0.7);
    earHollow.position.set(sx * 0.126, -0.008, -0.008);
    headPivot.add(ear, earHollow);
  }

  // Cặp chân mày 3D nghiêng/cau theo expr (nổi rõ trên trán, không bị tóc che)
  const browGeo = makeBeveledBox(0.046, 0.010, 0.012, 0.003, 1);
  const browL = new THREE.Mesh(browGeo, browMat); // viewer left (-X)
  const browR = new THREE.Mesh(browGeo, browMat); // viewer right (+X)
  browL.position.set(-0.042, 0.044, 0.124);
  browR.position.set(0.042, 0.044, 0.124);
  headPivot.add(browL, browR);

  // Giọt mồ hôi 3D trong suốt bên thái dương/gò má (cho sweat / shock)
  const sweatPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.009, 0.006),
    new THREE.Vector2(0.010, 0.013),
    new THREE.Vector2(0.005, 0.022),
    new THREE.Vector2(0.0, 0.032),
  ];
  const sweatMat = new THREE.MeshPhysicalMaterial({
    color: '#bae6fd',
    transmission: 0.65,
    roughness: 0.08,
    ior: 1.33,
    transparent: true,
    opacity: 0.88,
    clearcoat: 1.0,
  });
  const sweatMesh = new THREE.Mesh(new THREE.LatheGeometry(sweatPts, 14), sweatMat);
  sweatMesh.position.set(-0.094, 0.022, 0.104);
  sweatMesh.rotation.z = 0.12;
  sweatMesh.visible = false;
  headPivot.add(sweatMesh);

  // Mái tóc nhiều lớp điêu khắc 3D: vòm tóc ôm kín gáy-thái dương + lọn mái cong rủ tự nhiên trên trán
  const hairCapGeo = new THREE.SphereGeometry(0.134, 32, 24, 0, TAU, 0, Math.PI * 0.54);
  const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
  hairCap.scale.set(1.01, 1.05, 1.05);
  hairCap.position.set(0, 0.026, -0.016);
  hairCap.rotation.x = -0.30;
  headPivot.add(hairCap);

  // Đuôi tóc sau gáy phủ tự nhiên
  const napeHair = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.090, 0.12, 20, 1, false, Math.PI * 0.52, Math.PI * 0.96), hairMat);
  napeHair.position.set(0, -0.040, -0.026);
  headPivot.add(napeHair);

  // Lọn tóc uốn cong thuôn nhọn mượt theo bề mặt đầu (tạo lọn mái sweeping thay vì chóp nhọn cứng)
  function addSweptHairLock(pts, rStart, rEnd, tSegs = 10, rSegs = 8) {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45);
    const geo = new THREE.TubeGeometry(curve, tSegs, rStart, rSegs, false);
    const pos = geo.attributes.position;
    const centerPt = new THREE.Vector3();
    for (let i = 0; i <= tSegs; i++) {
      const u = i / tSegs;
      curve.getPointAt(u, centerPt);
      const scale = lerp(1.0, rEnd / Math.max(0.001, rStart), Math.pow(u, 1.15));
      for (let j = 0; j <= rSegs; j++) {
        const idx = i * (rSegs + 1) + j;
        const vx = centerPt.x + (pos.getX(idx) - centerPt.x) * scale;
        const vy = centerPt.y + (pos.getY(idx) - centerPt.y) * scale;
        const vz = centerPt.z + (pos.getZ(idx) - centerPt.z) * scale;
        pos.setXYZ(idx, vx, vy, vz);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    headPivot.add(new THREE.Mesh(geo, hairMat));
  }

  // Các lọn mái rủ chéo qua trán (nằm gọn phía trên chân mày y >= 0.064)
  addSweptHairLock([new THREE.Vector3(-0.02, 0.138, 0.04), new THREE.Vector3(-0.072, 0.112, 0.096), new THREE.Vector3(-0.092, 0.068, 0.112)], 0.024, 0.005);
  addSweptHairLock([new THREE.Vector3(0.0, 0.145, 0.045), new THREE.Vector3(-0.032, 0.118, 0.108), new THREE.Vector3(-0.042, 0.072, 0.126)], 0.026, 0.005);
  addSweptHairLock([new THREE.Vector3(0.015, 0.146, 0.045), new THREE.Vector3(0.014, 0.118, 0.112), new THREE.Vector3(0.010, 0.070, 0.130)], 0.027, 0.005);
  addSweptHairLock([new THREE.Vector3(0.035, 0.140, 0.04), new THREE.Vector3(0.065, 0.112, 0.102), new THREE.Vector3(0.078, 0.068, 0.116)], 0.024, 0.005);
  // Mai tóc ôm thái dương trước tai
  addSweptHairLock([new THREE.Vector3(-0.104, 0.088, 0.036), new THREE.Vector3(-0.116, 0.046, 0.042), new THREE.Vector3(-0.112, 0.004, 0.036)], 0.020, 0.005);
  addSweptHairLock([new THREE.Vector3(0.104, 0.088, 0.036), new THREE.Vector3(0.116, 0.046, 0.042), new THREE.Vector3(0.112, 0.004, 0.036)], 0.020, 0.005);
  // Lọn tóc đỉnh đầu mềm mại bắt rim-light
  addSweptHairLock([new THREE.Vector3(-0.01, 0.152, 0.01), new THREE.Vector3(-0.028, 0.166, -0.045), new THREE.Vector3(-0.048, 0.132, -0.105)], 0.030, 0.010);
  addSweptHairLock([new THREE.Vector3(0.024, 0.150, 0.00), new THREE.Vector3(0.042, 0.162, -0.055), new THREE.Vector3(0.064, 0.122, -0.110)], 0.028, 0.010);

  // ── 4. HAI CHÂN & GIÀY BOOT LUG-SOLE ──
  function makeLegRig(sideX) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(sideX, 0, 0);
    pelvisPivot.add(hipPivot);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.066, 0.34, 14), pantsMat);
    thigh.position.y = -0.17;
    const cargo = new THREE.Mesh(makeBeveledBox(0.038, 0.13, 0.10, 0.008, 1), pantsDarkMat);
    cargo.position.set(Math.sign(sideX) * 0.064, -0.19, 0.0);
    hipPivot.add(thigh, cargo);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.34, 0);
    hipPivot.add(kneePivot);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 12), pantsMat);
    kneePivot.add(kneeJoint);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.052, 0.31, 14), pantsMat);
    shin.position.y = -0.155;
    kneePivot.add(shin);

    const bootPivot = new THREE.Group();
    bootPivot.position.set(0, -0.31, 0);
    kneePivot.add(bootPivot);

    const bootCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.058, 0.11, 14), bootMat);
    bootCuff.position.y = -0.04;
    const bootFoot = new THREE.Mesh(makeBeveledBox(0.108, 0.068, 0.215, 0.016, 2), bootMat);
    bootFoot.position.set(0, -0.105, 0.042);
    const bootSole = new THREE.Mesh(makeBeveledBox(0.116, 0.032, 0.228, 0.006, 1), soleMat);
    bootSole.position.set(0, -0.134, 0.042);
    bootPivot.add(bootCuff, bootFoot, bootSole);

    return { hipPivot, kneePivot, bootPivot };
  }

  const legR = makeLegRig(-0.105);
  const legL = makeLegRig(0.105);

  // ── 5. HAI CÁNH TAY LIỀN KHỐI TubeGeometry + CỔ TAY + BÀN TAY + 6 ĐẠO CỤ CẦM TAY ──
  const rightArm = createContinuousSleeveRig(18, 12, parkaMat, collarInMat, skinMat, -1);
  const leftArm = createContinuousSleeveRig(18, 12, parkaMat, collarInMat, skinMat, 1);
  torsoPivot.add(rightArm.mesh, rightArm.wristPivot, leftArm.mesh, leftArm.wristPivot);

  // Vật cầm tay trên bàn tay phải (+Z là hướng dọc cánh tay, Y là hướng mu bàn tay)
  let flashlightOrigin = null;
  let spotLight = null;
  let dustMotes = null;
  let radioLedMat = null;
  const heldPivot = new THREE.Group();
  heldPivot.position.set(0, -0.008, 0.056);
  rightArm.handGroup.add(heldPivot);

  if (hold === 'flashlight') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#1b242d', metalness: 0.72, roughness: 0.34 });
    const bezelMat = new THREE.MeshStandardMaterial({ color: COL.parka, roughness: 0.42, metalness: 0.15 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: '#fff6cc',
      emissive: beamOn ? beamColor : '#334155',
      emissiveIntensity: beamOn ? 2.6 : 0.15,
      roughness: 0.15,
    });
    const redBtnMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 });

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.19, 14), bodyMat);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0, 0.03);
    const headCone = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.023, 0.055, 16), bodyMat);
    headCone.rotation.x = Math.PI * 0.5;
    headCone.position.set(0, 0, 0.145);
    const bezelRing = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 16), bezelMat);
    bezelRing.rotation.x = Math.PI * 0.5;
    bezelRing.position.set(0, 0, 0.165);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.030, 16), lensMat);
    lens.position.set(0, 0, 0.175);
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.010, 0.020), redBtnMat);
    btn.position.set(0, 0.022, 0.09);
    heldPivot.add(barrel, headCone, bezelRing, lens, btn);

    flashlightOrigin = new THREE.Object3D();
    flashlightOrigin.position.set(0, 0, 0.18);
    heldPivot.add(flashlightOrigin);

    spotLight = new THREE.SpotLight(beamColor, beamOn ? 9.5 : 0, 18, 0.42, 0.58, 1.45);
    spotLight.castShadow = beamOn;
    spotLight.shadow.mapSize.set(1024, 1024);
    spotLight.shadow.bias = -0.0012;
    spotLight.target.position.set(0, 0, 5.0);
    flashlightOrigin.add(spotLight, spotLight.target);

    if (beamOn) {
      const coneLen = opts.beamLen ?? 6.2;
      const cone = createVolumetricConeMesh(coneLen, opts.beamRadius ?? 1.45, beamColor, opts.beamOpacity ?? 0.22);
      flashlightOrigin.add(cone);

      dustMotes = create3DDustMotes(
        new THREE.Vector3(0, 0, 0.15),
        new THREE.Vector3(0, 0, Math.min(coneLen, 5.0)),
        0.24,
        90,
        opts.dustSeed ?? 701,
        beamColor
      );
      flashlightOrigin.add(dustMotes.object);
    }
  } else if (hold === 'radio') {
    const radioMat = new THREE.MeshStandardMaterial({ color: '#1b242d', roughness: 0.55, metalness: 0.2 });
    const bumperMat = new THREE.MeshStandardMaterial({ color: COL.parka, roughness: 0.45 });
    const lcdMat = new THREE.MeshStandardMaterial({ color: '#2dd4bf', emissive: '#14b8a6', emissiveIntensity: 1.6 });
    radioLedMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 2.0 });

    const rGrp = new THREE.Group();
    rGrp.rotation.x = -Math.PI * 0.48;
    const body = new THREE.Mesh(makeBeveledBox(0.056, 0.135, 0.036, 0.008, 1), radioMat);
    const bumper = new THREE.Mesh(makeBeveledBox(0.062, 0.05, 0.038, 0.006, 1), bumperMat);
    const lcd = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.026, 0.006), lcdMat);
    lcd.position.set(0, 0.028, 0.017);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.007, 0.15, 8), strapMat);
    ant.position.set(-0.018, 0.14, 0);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 8), radioLedMat);
    led.position.set(0.016, 0.054, 0.017);
    rGrp.add(body, bumper, lcd, ant, led);
    heldPivot.add(rGrp);
  } else if (hold === 'water') {
    const bottleMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      transmission: 0.6,
      roughness: 0.12,
      transparent: true,
      opacity: 0.88,
    });
    const waterMat = new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.18 });
    const capMat = new THREE.MeshStandardMaterial({ color: '#0369a1', roughness: 0.4 });
    const wGrp = new THREE.Group();
    wGrp.rotation.x = -Math.PI * 0.48;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.19, 14), bottleMat);
    const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.13, 12), waterMat);
    liq.position.y = -0.02;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.022, 12), capMat);
    cap.position.y = 0.105;
    wGrp.add(cyl, liq, cap);
    heldPivot.add(wGrp);
  } else if (hold === 'tool') {
    const steelMat = new THREE.MeshStandardMaterial({ color: '#8a9aa8', metalness: 0.85, roughness: 0.28 });
    const gripMat = new THREE.MeshStandardMaterial({ color: COL.roll, roughness: 0.65 });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.44, 10), steelMat);
    bar.rotation.x = Math.PI * 0.5;
    bar.position.z = 0.12;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 10), gripMat);
    grip.rotation.x = Math.PI * 0.5;
    const claw = new THREE.Mesh(makeBeveledBox(0.032, 0.014, 0.075, 0.004, 1), steelMat);
    claw.position.set(0, 0.02, 0.34);
    claw.rotation.x = -0.55;
    heldPivot.add(bar, grip, claw);
  } else if (hold === 'map') {
    const mapTex = makeMapTexture();
    const mapMat = new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.72, side: THREE.DoubleSide });
    const mapGeo = new THREE.PlaneGeometry(0.32, 0.24, 6, 4);
    const mp = mapGeo.attributes.position;
    for (let i = 0; i < mp.count; i++) {
      const mx = mp.getX(i);
      mp.setZ(i, Math.abs(mx) * -0.14 + Math.sin(mx * 18) * 0.008);
    }
    mapGeo.computeVertexNormals();
    const mapMesh = new THREE.Mesh(mapGeo, mapMat);
    mapMesh.position.set(0.14, 0.06, 0.08);
    mapMesh.rotation.set(-0.65, 0.25, 0);
    heldPivot.add(mapMesh);
  }

  // Bật đổ bóng trên toàn bộ mesh trừ nón volumetric & hạt bụi
  group.traverse(obj => {
    if (obj.isMesh && !obj.material?.isShaderMaterial) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  if (Array.isArray(opts.pos)) group.position.set(opts.pos[0] ?? 0, opts.pos[1] ?? 0, opts.pos[2] ?? 0);
  if (typeof opts.x === 'number') group.position.x = opts.x;
  if (typeof opts.y === 'number') group.position.y = opts.y;
  if (typeof opts.z === 'number') group.position.z = opts.z;
  if (typeof opts.rotY === 'number') group.rotation.y = opts.rotY;
  if (typeof opts.scale === 'number') group.scale.setScalar(opts.scale);

  // Theo dõi trạng thái vẽ lại mặt để tuyệt đối không redraw khi không đổi
  let faceRedrawCount = 0;
  let lastFaceKey = null;
  let disposed = false;

  const _rSh = new THREE.Vector3(-0.192, 0.448, 0.0);
  const _rEl = new THREE.Vector3();
  const _rWr = new THREE.Vector3();
  const _lSh = new THREE.Vector3(0.192, 0.448, 0.0);
  const _lEl = new THREE.Vector3();
  const _lWr = new THREE.Vector3();
  const _rUp = new THREE.Vector3();
  const _lUp = new THREE.Vector3();

  function syncFaceAndBrows(curExpr, blink) {
    const faceKey = `${curExpr}:${blink ? 1 : 0}`;
    if (faceKey !== lastFaceKey) {
      drawStylizedFaceCanvas(faceCtx, FACE_SZ, curExpr, blink);
      faceTexture.needsUpdate = true;
      lastFaceKey = faceKey;
      faceRedrawCount++;
      group.userData.faceRedrawCount = faceRedrawCount;
    }

    // Chân mày 3D nghiêng / nhíu / nhướng theo biểu cảm
    let by = 0.044;
    let bRot = 0.05;
    if (curExpr === 'tense') { by = 0.036; bRot = -0.26; }
    else if (curExpr === 'determined') { by = 0.038; bRot = -0.30; }
    else if (curExpr === 'sweat') { by = 0.045; bRot = 0.24; }
    else if (curExpr === 'shock') { by = 0.055; bRot = 0.14; }
    else if (curExpr === 'relieved') { by = 0.048; bRot = 0.09; }

    browL.position.y = by;
    browR.position.y = by;
    browL.rotation.z = bRot;
    browR.rotation.z = -bRot;

    sweatMesh.visible = curExpr === 'sweat' || curExpr === 'shock';
  }

  function update(tl = 0) {
    if (disposed) return;
    const t = Number(tl) || 0;
    const blink = isBlinking(t, opts.blinkAt);
    const actP = opts.actionAt != null ? eo(seg(t, opts.actionAt, opts.actionAt + 0.45)) : 0;

    syncFaceAndBrows(expr, blink);
    if (sweatMesh.visible) {
      sweatMesh.position.y = 0.022 - ((t * 0.45) % 1) * 0.012;
    }

    const isWalk = pose === 'walk_move';
    const isCrouch = pose === 'crouch_hide';
    const isAct = pose === 'act_use';
    const isRadio = pose === 'lookout_radio';
    const isCloseup = pose === 'closeup_face';

    const breathe = Math.sin(t * 2.1);
    const walkPhase = isWalk ? t * 5.4 : 0;
    const stride = isWalk ? Math.sin(walkPhase) : 0;
    const liftL = isWalk ? Math.max(0, Math.cos(walkPhase)) : 0;
    const liftR = isWalk ? Math.max(0, -Math.cos(walkPhase)) : 0;

    // 1. Khung chậu & lưng trên theo từng tư thế
    if (isCrouch) {
      pelvisPivot.position.y = 0.606 + breathe * 0.006;
      torsoPivot.rotation.x = 0.36;
      torsoPivot.rotation.y = Math.sin(t * 1.1) * 0.06;
      legL.hipPivot.rotation.x = -1.06;
      legL.kneePivot.rotation.x = 1.50;
      legL.bootPivot.rotation.x = -0.44;
      legR.hipPivot.rotation.x = -0.68;
      legR.kneePivot.rotation.x = 1.66;
      legR.bootPivot.rotation.x = -0.94;
    } else if (isWalk) {
      pelvisPivot.position.y = 0.795 + Math.abs(Math.sin(walkPhase)) * 0.032;
      torsoPivot.rotation.x = 0.08;
      torsoPivot.rotation.y = -stride * 0.12;
      legL.hipPivot.rotation.x = stride * 0.56;
      legL.kneePivot.rotation.x = liftL * 0.62 + 0.08;
      legL.bootPivot.rotation.x = -stride * 0.18 - liftL * 0.25;
      legR.hipPivot.rotation.x = -stride * 0.56;
      legR.kneePivot.rotation.x = liftR * 0.62 + 0.08;
      legR.bootPivot.rotation.x = stride * 0.18 - liftR * 0.25;
    } else {
      pelvisPivot.position.y = 0.80 + breathe * 0.006;
      torsoPivot.rotation.x = isAct ? 0.16 : isCloseup ? 0.02 : 0.03;
      torsoPivot.rotation.y = isCloseup ? 0.08 : isRadio ? -0.10 + Math.sin(t * 0.9) * 0.06 : Math.sin(t * 0.8) * 0.03;
      legL.hipPivot.rotation.x = -0.04;
      legL.kneePivot.rotation.x = 0.08;
      legL.bootPivot.rotation.x = -0.04;
      legR.hipPivot.rotation.x = 0.04;
      legR.kneePivot.rotation.x = 0.06;
      legR.bootPivot.rotation.x = -0.08;
    }

    // 2. Đầu quay quan sát tinh tế
    const scanY = isCloseup
      ? Math.sin(t * 1.1) * 0.06
      : isRadio
        ? Math.sin(t * 1.35) * 0.24
        : Math.sin(t * 1.05) * 0.12;
    headPivot.rotation.y = scanY;
    headPivot.rotation.x = (isCrouch ? -0.22 : isAct ? -0.08 : 0.02) + (expr === 'shock' ? -0.06 : 0) + breathe * 0.015;
    headPivot.rotation.z = expr === 'tense' ? 0.04 : 0;

    // 3. Tay phải (điều khiển 6 vật cầm tay + TubeGeometry liền khối)
    let wristRollR = 0;
    let curlR = 0.36;
    _rUp.set(1, 0.3, 0);

    if (hold === 'flashlight') {
      const scan = Math.sin(t * 1.4) * 0.08;
      _rEl.set(-0.24, 0.23, -0.02);
      _rWr.set(-0.21 + scan * 0.35, 0.25 + actP * 0.09, 0.29 + actP * 0.06);
      _rUp.set(0, 1, 0);
      curlR = 0.85;
    } else if (hold === 'radio') {
      const talkLift = isRadio ? 0.18 : 0.05;
      _rEl.set(-0.25, 0.23, 0.06);
      _rWr.set(-0.14, 0.44 + talkLift + actP * 0.07, 0.24);
      _rUp.set(0, 0.4, 1);
      wristRollR = -0.35;
      curlR = 0.82;
    } else if (hold === 'water') {
      _rEl.set(-0.25, 0.22, 0.04);
      _rWr.set(-0.18, 0.28 + actP * 0.18, 0.28);
      _rUp.set(0, 1, 0);
      curlR = 0.84;
    } else if (hold === 'tool') {
      const swing = isAct ? Math.sin(t * 7.5) * 0.12 : 0;
      _rEl.set(-0.26, 0.24, 0.02);
      _rWr.set(-0.21, 0.24 + swing + actP * 0.12, 0.30 + actP * 0.06);
      _rUp.set(0, 1, 0);
      curlR = 0.88;
    } else if (hold === 'map') {
      _rEl.set(-0.24, 0.22, 0.08);
      _rWr.set(-0.14, 0.28, 0.30);
      _rUp.set(0, 1, 0.3);
      curlR = 0.65;
    } else {
      const sw = isWalk ? stride * 0.22 : isAct ? 0.14 : Math.sin(t * 1.4) * 0.02;
      _rEl.set(-0.25, 0.21, -0.02 - sw * 0.4);
      _rWr.set(-0.23, -0.02 + Math.abs(sw) * 0.08, 0.04 - sw);
      _rUp.set(-1, 0.1, 0);
      curlR = 0.28;
    }
    rightArm.updateArm([_rSh, _rEl, _rWr], _rUp, wristRollR, curlR);

    // 4. Tay trái (cầm map cùng tay phải hoặc vung tự nhiên theo bước chạy/đứng)
    let curlL = 0.28;
    _lUp.set(1, 0.1, 0);
    if (hold === 'map') {
      _lEl.set(0.24, 0.22, 0.08);
      _lWr.set(0.14, 0.28, 0.30);
      _lUp.set(0, 1, 0.3);
      curlL = 0.65;
    } else if (isRadio) {
      _lEl.set(0.25, 0.22, 0.02);
      _lWr.set(0.21, 0.08, 0.14);
    } else if (isCrouch) {
      _lEl.set(0.25, 0.24, 0.05);
      _lWr.set(0.19, 0.10, 0.22);
    } else {
      const swL = isWalk ? -stride * 0.22 : Math.cos(t * 1.4) * 0.02;
      _lEl.set(0.25, 0.21, -0.02 - swL * 0.4);
      _lWr.set(0.23, -0.02 + Math.abs(swL) * 0.08, 0.04 - swL);
    }
    leftArm.updateArm([_lSh, _lEl, _lWr], _lUp, 0, curlL);

    if (dustMotes) dustMotes.update(t);
    if (radioLedMat) {
      const freq = actP > 0.1 ? 14 : 4.5;
      radioLedMat.emissiveIntensity = Math.sin(t * freq) > -0.25 ? 2.6 : 0.2;
    }
  }

  // Khởi tạo khung hình đầu tiên t = 0
  update(0);

  function dispose() {
    if (disposed) return;
    disposed = true;
    const mats = new Set();
    const geos = new Set();
    group.traverse(obj => {
      if (obj.geometry) geos.add(obj.geometry);
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(m => mats.add(m));
        else mats.add(obj.material);
      }
    });
    for (const g of geos) g.dispose();
    for (const m of mats) {
      for (const k of ['map', 'bumpMap', 'roughnessMap', 'emissiveMap', 'alphaMap']) {
        const tex = m[k];
        if (tex?.isTexture && tex.userData?.shared !== true) {
          tex.dispose();
        }
      }
      m.dispose();
    }
    if (spotLight) {
      spotLight.shadow?.map?.dispose();
      spotLight.dispose();
    }
    if (faceTexture.userData?.shared !== true) faceTexture.dispose();
  }

  return {
    group,
    update,
    flashlightOrigin,
    spotLight,
    dispose,
    faceTexture,
    getFaceRedrawCount: () => faceRedrawCount,
    parts: {
      pelvisPivot,
      torsoPivot,
      headPivot,
      packGroup,
      browL,
      browR,
      sweatMesh,
      heldPivot,
      rightArmMesh: rightArm.mesh,
      leftArmMesh: leftArm.mesh,
    },
  };
}
