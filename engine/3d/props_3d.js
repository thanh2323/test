// Thư viện 12 đạo cụ sinh tồn bản địa Việt Nam 3D chi tiết cao (PROP_3D registry)
import * as THREE from 'three';
import { PROP_3D, hash, rng, clamp, lerp } from '../core/ctx.js';
import {
  createBrushedMetalMaps,
  createConcreteMaps,
  createFabricBumpMap,
  createWoodBarkMaps,
  createHazardStripeMap,
} from './pbr_textures.js';

function enableShadows(root, cast = true, receive = true) {
  root.traverse(obj => {
    if (obj.isMesh) {
      obj.castShadow = cast;
      obj.receiveShadow = receive;
    }
  });
  return root;
}

function applyTransform(group, opts = {}) {
  if (Array.isArray(opts.pos)) {
    group.position.set(opts.pos[0] ?? 0, opts.pos[1] ?? 0, opts.pos[2] ?? 0);
  }
  if (typeof opts.rotX === 'number') group.rotation.x = opts.rotX;
  if (typeof opts.rotY === 'number') group.rotation.y = opts.rotY;
  if (typeof opts.rotZ === 'number') group.rotation.z = opts.rotZ;
  if (typeof opts.scale === 'number') group.scale.setScalar(opts.scale);
  else if (Array.isArray(opts.scale)) group.scale.set(opts.scale[0] ?? 1, opts.scale[1] ?? 1, opts.scale[2] ?? 1);
  return group;
}

function makeBeveledBoxGeo(w, h, d, r = 0.015, bevelSegs = 2) {
  const hw = Math.max(0.005, w * 0.5 - r);
  const hh = Math.max(0.005, h * 0.5 - r);
  const rr = Math.min(r, w * 0.45, h * 0.45, d * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh - rr);
  shape.lineTo(hw, -hh - rr);
  shape.quadraticCurveTo(hw + rr, -hh - rr, hw + rr, -hh);
  shape.lineTo(hw + rr, hh);
  shape.quadraticCurveTo(hw + rr, hh + rr, hw, hh + rr);
  shape.lineTo(-hw, hh + rr);
  shape.quadraticCurveTo(-hw - rr, hh + rr, -hw - rr, hh);
  shape.lineTo(-hw - rr, -hh);
  shape.quadraticCurveTo(-hw - rr, -hh - rr, -hw, -hh - rr);

  const depth = Math.max(0.004, d - rr * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: rr > 0.001,
    bevelThickness: rr,
    bevelSize: rr,
    bevelSegments: bevelSegs,
    curveSegments: 6,
  });
  geo.center();
  return geo;
}

function makeTube(points, radius, tubularSegs = 20, radialSegs = 10, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.45);
  return new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, closed);
}

function makeLocalLabelTexture(lines, bgHex, fgHex, accentHex = '#E5A319', w = 256, h = 128) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);
  if (accentHex) {
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, w - 10, h - 10);
  }
  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (lines.length === 1) {
    ctx.font = `900 ${Math.round(h * 0.46)}px InterVN, Arial, sans-serif`;
    ctx.fillText(lines[0], w * 0.5, h * 0.52);
  } else {
    ctx.font = `900 ${Math.round(h * 0.34)}px InterVN, Arial, sans-serif`;
    ctx.fillText(lines[0], w * 0.5, h * 0.36);
    ctx.font = `700 ${Math.round(h * 0.22)}px InterVN, Arial, sans-serif`;
    ctx.fillText(lines[1], w * 0.5, h * 0.72);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: false };
  return tex;
}

// 1. Bồn nước Inox Sơn Hà / Đại Thành (gân tăng cứng, nắp, ống thông hơi, van khóa PVC, chân thép V)
export function createInoxTank3D(opts = {}) {
  const seed = opts.seed ?? 101;
  const group = new THREE.Group();
  const brushed = createBrushedMetalMaps('#aebec9', 3, 1, seed);
  const inoxMat = new THREE.MeshStandardMaterial({
    map: brushed.map,
    roughnessMap: brushed.roughnessMap,
    metalness: 0.86,
    roughness: 0.28,
  });
  const inoxRingMat = new THREE.MeshStandardMaterial({
    color: '#c7d5e0',
    metalness: 0.9,
    roughness: 0.22,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#1e2934',
    metalness: 0.65,
    roughness: 0.52,
  });
  const pvcMat = new THREE.MeshStandardMaterial({
    color: '#384b5c',
    roughness: 0.48,
    metalness: 0.08,
  });
  const valveRedMat = new THREE.MeshStandardMaterial({
    color: '#d92626',
    roughness: 0.4,
    metalness: 0.1,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#c99738',
    metalness: 0.82,
    roughness: 0.28,
  });

  // Thân bồn LatheGeometry (chỏm cầu hai đầu + thân dài)
  const rTank = 0.48;
  const halfLen = 0.62;
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI * 0.5;
    pts.push(new THREE.Vector2(Math.sin(a) * rTank, -halfLen - Math.cos(a) * 0.14));
  }
  pts.push(new THREE.Vector2(rTank, -halfLen * 0.5));
  pts.push(new THREE.Vector2(rTank, halfLen * 0.5));
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI * 0.5;
    pts.push(new THREE.Vector2(Math.cos(a) * rTank, halfLen + Math.sin(a) * 0.14));
  }
  const tankGeo = new THREE.LatheGeometry(pts, 32);
  tankGeo.rotateZ(Math.PI * 0.5);
  const tank = new THREE.Mesh(tankGeo, inoxMat);
  tank.position.y = 0.96;
  group.add(tank);

  // 4 vành gân tăng cứng xung quanh thân bồn
  for (const rx of [-0.46, -0.16, 0.16, 0.46]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(rTank + 0.008, 0.015, 10, 32), inoxRingMat);
    rib.rotation.y = Math.PI * 0.5;
    rib.position.set(rx, 0.96, 0);
    group.add(rib);
  }

  // Cổ bồn & nắp tròn có bản lề
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.09, 24), inoxRingMat);
  neck.position.set(-0.08, 1.46, 0);
  group.add(neck);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.032, 24), inoxMat);
  lid.position.set(-0.08, 1.515, 0);
  group.add(lid);
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.04), frameMat);
  latch.position.set(0.09, 1.49, 0);
  group.add(latch);

  // Ống thông hơi chữ J bằng inox
  const ventGeo = makeTube([
    new THREE.Vector3(0.32, 1.42, 0),
    new THREE.Vector3(0.32, 1.59, 0),
    new THREE.Vector3(0.37, 1.63, 0),
    new THREE.Vector3(0.42, 1.58, 0),
  ], 0.014, 16, 8);
  group.add(new THREE.Mesh(ventGeo, inoxRingMat));

  // Khung chân đế thép góc & yên đỡ ôm sát đáy bồn
  for (const sx of [-0.42, 0.42]) {
    const saddlePts = [];
    for (let k = 0; k <= 8; k++) {
      const a = lerp(-Math.PI * 0.86, -Math.PI * 0.14, k / 8);
      saddlePts.push(new THREE.Vector3(sx, 0.96 + Math.sin(a) * (rTank + 0.018), Math.cos(a) * (rTank + 0.018)));
    }
    group.add(new THREE.Mesh(makeTube(saddlePts, 0.018, 12, 8), frameMat));

    for (const sz of [-0.34, 0.34]) {
      const legTop = new THREE.Vector3(sx, 0.64, sz * 0.78);
      const legBot = new THREE.Vector3(sx * 1.08, 0.015, sz);
      const legGeo = makeTube([legBot, legTop], 0.02, 4, 6);
      group.add(new THREE.Mesh(legGeo, frameMat));

      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.08), frameMat);
      pad.position.set(legBot.x, 0.01, legBot.z);
      group.add(pad);
    }

    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.62), frameMat);
    bar.position.set(sx * 1.04, 0.28, 0);
    group.add(bar);
  }
  for (const sz of [-0.30, 0.30]) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.03, 0.03), frameMat);
    tie.position.set(0, 0.28, sz);
    group.add(tie);
  }

  // Hệ thống ống PVC thoát từ đáy bồn & van khóa tay gạt đỏ
  const pipeGeo = makeTube([
    new THREE.Vector3(0.54, 0.50, 0),
    new THREE.Vector3(0.54, 0.42, 0),
    new THREE.Vector3(0.76, 0.42, 0),
    new THREE.Vector3(0.76, 0.02, 0),
  ], 0.024, 18, 8);
  group.add(new THREE.Mesh(pipeGeo, pvcMat));

  const valveBody = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 12), brassMat);
  valveBody.rotation.z = Math.PI * 0.5;
  valveBody.position.set(0.65, 0.42, 0);
  group.add(valveBody);
  const valveLever = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.016, 0.022), valveRedMat);
  valveLever.position.set(0.68, 0.465, 0.01);
  valveLever.rotation.y = 0.25;
  group.add(valveLever);

  enableShadows(group);
  return { group: applyTransform(group, opts) };
}

// 2. Tấm bạt xanh hứng nước mưa (vải nhăn displaced + vũng nước bóng + 4 gạch đỏ + dây buộc)
export function createRainTarp3D(opts = {}) {
  const seed = opts.seed ?? 202;
  const rand = rng(hash(`rain_tarp:${seed}`));
  const group = new THREE.Group();
  const fabricBump = createFabricBumpMap(8, 8);

  const W = 2.05;
  const D = 1.65;
  const tarpGeo = new THREE.PlaneGeometry(W, D, 34, 28);
  tarpGeo.rotateX(-Math.PI * 0.5);
  const pos = tarpGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = x / (W * 0.5);
    const nz = z / (D * 0.5);
    const r2 = nx * nx * 0.95 + nz * nz;
    const basin = Math.max(0, 1 - r2) * -0.038;
    const rim = Math.exp(-Math.pow((Math.sqrt(r2) - 0.85) * 3.5, 2)) * 0.065;
    const fold = Math.sin(x * 7.5 + z * 4.2 + seed) * 0.014 + Math.cos(z * 9.3 - x * 3.4) * 0.011;
    const crease = Math.sin((nx * 3.2 - nz * 2.5) * Math.PI) * 0.01 * clamp(r2, 0.1, 1);
    pos.setY(i, clamp(0.055 + basin + rim + fold + crease, 0.012, 0.145));
  }
  tarpGeo.computeVertexNormals();

  const tarpMat = new THREE.MeshStandardMaterial({
    color: '#1b5fa8',
    bumpMap: fabricBump,
    bumpScale: 0.012,
    roughness: 0.44,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const tarpMesh = new THREE.Mesh(tarpGeo, tarpMat);
  group.add(tarpMesh);

  // Vũng nước đọng bóng mượt hữu cơ ở lòng bạt
  const puddleShape = new THREE.Shape();
  const pSegs = 28;
  for (let i = 0; i < pSegs; i++) {
    const a = (i / pSegs) * Math.PI * 2;
    const rad = 0.48 + Math.sin(a * 3 + 0.7) * 0.07 + Math.cos(a * 2 - 0.5) * 0.05;
    const px = Math.cos(a) * rad * 1.18;
    const py = Math.sin(a) * rad * 0.86;
    if (i === 0) puddleShape.moveTo(px, py);
    else puddleShape.lineTo(px, py);
  }
  puddleShape.closePath();
  const puddleGeo = new THREE.ShapeGeometry(puddleShape);
  puddleGeo.rotateX(-Math.PI * 0.5);
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: '#19577a',
    roughness: 0.05,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.88,
  });
  const puddle = new THREE.Mesh(puddleGeo, puddleMat);
  puddle.position.y = 0.036;
  group.add(puddle);

  // 4 viên gạch đỏ VN đè góc + khoen đồng + dây buộc
  const brickMat = new THREE.MeshStandardMaterial({
    color: '#a3442a',
    roughness: 0.88,
    metalness: 0.02,
  });
  const holeMat = new THREE.MeshStandardMaterial({ color: '#4f1e12', roughness: 0.95 });
  const grommetMat = new THREE.MeshStandardMaterial({ color: '#c9a648', metalness: 0.8, roughness: 0.3 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#e5a319', roughness: 0.7 });

  const corners = [
    [-W * 0.44, -D * 0.42],
    [W * 0.44, -D * 0.42],
    [-W * 0.44, D * 0.42],
    [W * 0.44, D * 0.42],
  ];
  const brickGeo = makeBeveledBoxGeo(0.20, 0.085, 0.10, 0.008, 1);

  for (let i = 0; i < corners.length; i++) {
    const [cx, cz] = corners[i];
    const brickGroup = new THREE.Group();
    const brick = new THREE.Mesh(brickGeo, brickMat);
    brickGroup.add(brick);
    for (const hx of [-0.045, 0.045]) {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.104, 8), holeMat);
      hole.rotation.x = Math.PI * 0.5;
      hole.position.x = hx;
      brickGroup.add(hole);
    }
    brickGroup.position.set(cx * 0.86, 0.072, cz * 0.86);
    brickGroup.rotation.y = (rand() - 0.5) * 0.65;
    group.add(brickGroup);

    const grommet = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 8, 16), grommetMat);
    grommet.rotation.x = Math.PI * 0.5;
    grommet.position.set(cx, 0.068, cz);
    group.add(grommet);

    const outX = cx * 1.18;
    const outZ = cz * 1.18;
    const ropeGeo = makeTube([
      new THREE.Vector3(cx, 0.068, cz),
      new THREE.Vector3(lerp(cx, outX, 0.5), 0.04, lerp(cz, outZ, 0.5)),
      new THREE.Vector3(outX, 0.012, outZ),
    ], 0.006, 8, 6);
    group.add(new THREE.Mesh(ropeGeo, ropeMat));

    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.006, 0.08, 8), grommetMat);
    peg.position.set(outX, 0.025, outZ);
    peg.rotation.z = Math.sign(cx) * -0.25;
    group.add(peg);
  }

  enableShadows(group);
  return {
    group: applyTransform(group, opts),
    update(tl = 0) {
      puddle.scale.setScalar(1 + Math.sin(tl * 2.1) * 0.006);
    },
  };
}

// 3. Cụm bình & can nước uống sinh tồn VN (bình 20L, can 5L có quai, chai 1.5L)
export function createWaterJugs3D(opts = {}) {
  const group = new THREE.Group();
  const plasticMat = new THREE.MeshPhysicalMaterial({
    color: '#bae6fd',
    roughness: 0.14,
    metalness: 0.02,
    transmission: 0.58,
    transparent: true,
    opacity: 0.86,
    ior: 1.46,
    clearcoat: 0.8,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: '#0ea5e9',
    roughness: 0.08,
    transmission: 0.45,
    transparent: true,
    opacity: 0.78,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: '#0369a1', roughness: 0.42 });
  const labelMat = new THREE.MeshStandardMaterial({
    map: makeLocalLabelTexture(['20L', 'NƯỚC SẠCH'], '#e0f2fe', '#0c4a6e', '#0284c7', 256, 128),
    roughness: 0.45,
  });

  // Bình 20L có rãnh gân ngang
  const pts20 = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.135, 0.0),
    new THREE.Vector2(0.14, 0.04),
    new THREE.Vector2(0.14, 0.13),
    new THREE.Vector2(0.132, 0.15),
    new THREE.Vector2(0.14, 0.17),
    new THREE.Vector2(0.14, 0.27),
    new THREE.Vector2(0.132, 0.29),
    new THREE.Vector2(0.14, 0.31),
    new THREE.Vector2(0.138, 0.38),
    new THREE.Vector2(0.06, 0.47),
    new THREE.Vector2(0.034, 0.49),
    new THREE.Vector2(0.034, 0.525),
    new THREE.Vector2(0.0, 0.525),
  ];
  const jug20 = new THREE.Mesh(new THREE.LatheGeometry(pts20, 28), plasticMat);
  jug20.position.set(-0.14, 0, -0.04);
  group.add(jug20);

  const water20 = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.29, 20), waterMat);
  water20.position.set(-0.14, 0.155, -0.04);
  group.add(water20);

  const band20 = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.142, 0.08, 24, 1, true), labelMat);
  band20.position.set(-0.14, 0.22, -0.04);
  group.add(band20);

  const cap20 = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.036, 16), capMat);
  cap20.position.set(-0.14, 0.525, -0.04);
  group.add(cap20);

  // Can 5L vuông bo góc + quai xách
  const jug5Body = new THREE.Mesh(makeBeveledBoxGeo(0.16, 0.27, 0.14, 0.022, 2), plasticMat);
  jug5Body.position.set(0.14, 0.135, 0.05);
  group.add(jug5Body);
  const water5 = new THREE.Mesh(makeBeveledBoxGeo(0.142, 0.19, 0.122, 0.015, 1), waterMat);
  water5.position.set(0.14, 0.105, 0.05);
  group.add(water5);
  const neck5 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.045, 12), plasticMat);
  neck5.position.set(0.14, 0.285, 0.05);
  group.add(neck5);
  const cap5 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.025, 14), capMat);
  cap5.position.set(0.14, 0.312, 0.05);
  group.add(cap5);
  const handle5 = new THREE.Mesh(
    makeTube([
      new THREE.Vector3(0.215, 0.24, 0.05),
      new THREE.Vector3(0.245, 0.21, 0.05),
      new THREE.Vector3(0.245, 0.13, 0.05),
      new THREE.Vector3(0.215, 0.10, 0.05),
    ], 0.011, 10, 8),
    capMat
  );
  group.add(handle5);

  // Chai 1.5L nhỏ phía trước
  const bottle15 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.046, 0.26, 16), plasticMat);
  bottle15.position.set(0.03, 0.13, 0.18);
  group.add(bottle15);
  const cap15 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 12), capMat);
  cap15.position.set(0.03, 0.27, 0.18);
  group.add(cap15);

  enableShadows(group);
  return { group: applyTransform(group, opts) };
}

// 4. Cục nóng điều hòa ngoài trời VN (lưới bảo vệ, cánh quạt quay, ống đồng bảo ôn, giá đỡ)
export function createACUnit3D(opts = {}) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#bfc8d1', roughness: 0.56, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e2833', roughness: 0.65, metalness: 0.35 });
  const grilleMat = new THREE.MeshStandardMaterial({ color: '#2b3642', roughness: 0.5, metalness: 0.5 });
  const pipeWrapMat = new THREE.MeshStandardMaterial({ color: '#d5dde4', roughness: 0.78 });
  const copperMat = new THREE.MeshStandardMaterial({ color: '#c47545', metalness: 0.85, roughness: 0.28 });
  const bracketMat = new THREE.MeshStandardMaterial({ color: '#586776', metalness: 0.68, roughness: 0.45 });

  // Thân máy chính bo góc
  const casing = new THREE.Mesh(makeBeveledBoxGeo(0.84, 0.56, 0.32, 0.02, 2), bodyMat);
  casing.position.set(0, 0.30, 0);
  group.add(casing);

  // Nắp trên nhô nhẹ
  const topCap = new THREE.Mesh(makeBeveledBoxGeo(0.86, 0.028, 0.34, 0.008, 1), bodyMat);
  topCap.position.set(0, 0.58, 0);
  group.add(topCap);

  // Hốc quạt tròn & dàn tản nhiệt tối bên trong
  const well = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 28), darkMat);
  well.rotation.x = Math.PI * 0.5;
  well.position.set(-0.14, 0.30, 0.145);
  group.add(well);

  // Cụm cánh quạt quay được
  const fanGroup = new THREE.Group();
  fanGroup.position.set(-0.14, 0.30, 0.155);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 14), grilleMat);
  hub.rotation.x = Math.PI * 0.5;
  fanGroup.add(hub);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(makeBeveledBoxGeo(0.075, 0.165, 0.01, 0.004, 1), grilleMat);
    const pivot = new THREE.Group();
    pivot.rotation.z = (i * Math.PI * 2) / 3;
    blade.position.y = 0.095;
    blade.rotation.y = 0.38;
    pivot.add(blade);
    fanGroup.add(pivot);
  }
  group.add(fanGroup);

  // Vành lưới & nan bảo vệ ngang trước quạt
  const shroudRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.012, 10, 28), grilleMat);
  shroudRing.position.set(-0.14, 0.30, 0.166);
  group.add(shroudRing);
  for (let i = -4; i <= 4; i++) {
    const yOff = i * 0.042;
    const barW = Math.sqrt(Math.max(0.01, 0.21 * 0.21 - yOff * yOff)) * 1.92;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(barW, 0.008, 0.01), grilleMat);
    bar.position.set(-0.14, 0.30 + yOff, 0.172);
    group.add(bar);
  }

  // Nắp bảo vệ van gas & 2 ống đồng bọc bảo ôn
  const valveCover = new THREE.Mesh(makeBeveledBoxGeo(0.11, 0.22, 0.06, 0.01, 1), darkMat);
  valveCover.position.set(0.45, 0.18, 0.03);
  group.add(valveCover);
  for (const [py, r, mat] of [[0.14, 0.014, pipeWrapMat], [0.21, 0.011, copperMat]]) {
    const pGeo = makeTube([
      new THREE.Vector3(0.45, py, 0.03),
      new THREE.Vector3(0.54, py, -0.02),
      new THREE.Vector3(0.56, py - 0.18, -0.14),
    ], r, 14, 8);
    group.add(new THREE.Mesh(pGeo, mat));
  }

  // Hai chân giá đỡ thép chữ L
  for (const bx of [-0.28, 0.28]) {
    const baseFoot = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.03, 0.36), bracketMat);
    baseFoot.position.set(bx, 0.015, -0.01);
    group.add(baseFoot);
    const backPost = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.38, 0.03), bracketMat);
    backPost.position.set(bx, 0.19, -0.175);
    group.add(backPost);
  }

  enableShadows(group);
  return {
    group: applyTransform(group, opts),
    update(tl = 0) {
      if (opts.spinning !== false) fanGroup.rotation.z = -tl * (opts.speed ?? 4.2);
    },
  };
}

// 5. Tủ chữa cháy PCCC chung cư VN (cửa kính trong, cuộn vòi đỏ, lăng phun inox, van góc đồng)
export function createFireCabinet3D(opts = {}) {
  const group = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.36, metalness: 0.28 });
  const innerRedMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.55, metalness: 0.15 });
  const hoseMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.58 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.88, roughness: 0.2 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#d4a038', metalness: 0.84, roughness: 0.28 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#d8eef8',
    roughness: 0.08,
    transmission: 0.72,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1.0,
  });
  const labelMat = new THREE.MeshStandardMaterial({
    map: makeLocalLabelTexture(['PCCC', 'VÒI CHỮA CHÁY'], '#991b1b', '#f8fafc', '#fbbf24', 256, 96),
    roughness: 0.4,
  });

  // Lòng tủ sau
  const backBox = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.82, 0.16), innerRedMat);
  backBox.position.set(0, 0, 0.08);
  group.add(backBox);

  // Vỏ viền 4 cạnh tạo hốc sâu chứa cuộn vòi
  const borderParts = [
    [0, 0.39, 0.11, 0.64, 0.04, 0.22],
    [0, -0.39, 0.11, 0.64, 0.04, 0.22],
    [-0.30, 0, 0.11, 0.04, 0.76, 0.22],
    [0.30, 0, 0.11, 0.04, 0.76, 0.22],
  ];
  for (const [x, y, z, w, h, d] of borderParts) {
    const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), redMat);
    part.position.set(x, y, z);
    group.add(part);
  }

  // Cuộn vòi chữa cháy đỏ nhiều vòng xoắn bên trong
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 16), chromeMat);
  drum.rotation.x = Math.PI * 0.5;
  drum.position.set(-0.04, -0.05, 0.15);
  group.add(drum);
  for (let i = 0; i < 4; i++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.085 + i * 0.032, 0.017, 10, 26), hoseMat);
    coil.position.set(-0.04, -0.05, 0.15);
    group.add(coil);
  }

  // Lăng phun inox & van góc đồng bên trên
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.026, 0.24, 14), chromeMat);
  nozzle.position.set(0.18, -0.08, 0.16);
  group.add(nozzle);
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.07, 12), brassMat);
  valve.position.set(-0.14, 0.24, 0.16);
  group.add(valve);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.009, 8, 16), redMat);
  wheel.position.set(-0.14, 0.24, 0.19);
  group.add(wheel);

  // Khung cửa kính & biển PCCC
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.56), glassMat);
  glass.position.set(0, -0.03, 0.222);
  group.add(glass);

  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.11), labelMat);
  sign.position.set(0, 0.30, 0.224);
  group.add(sign);

  const handle = new THREE.Mesh(makeBeveledBoxGeo(0.032, 0.10, 0.025, 0.004, 1), chromeMat);
  handle.position.set(0.25, 0, 0.232);
  group.add(handle);

  enableShadows(group);
  return { group: applyTransform(group, opts) };
}

// 6. Cửa căn hộ chung cư VN kèm cửa sắt xếp, biển số phòng, thảm & dép bỏ vội
export function createApartmentDoorVN(opts = {}) {
  const roomNo = String(opts.number || opts.room || '1402');
  const openRatio = clamp(opts.openRatio ?? 0.35, 0, 0.82);
  const seed = opts.seed ?? 303;
  const rand = rng(hash(`door_vn:${roomNo}:${seed}`));
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({ color: '#1e2934', roughness: 0.62, metalness: 0.25 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#4d3324', roughness: 0.54, metalness: 0.04 });
  const gateMat = new THREE.MeshStandardMaterial({ color: '#334857', roughness: 0.42, metalness: 0.65 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#d4a038', metalness: 0.85, roughness: 0.26 });
  const matCarpet = new THREE.MeshStandardMaterial({ color: '#3c2e24', roughness: 0.94 });
  const slipperMat = new THREE.MeshStandardMaterial({ color: '#1b5fa8', roughness: 0.72 });

  // Khung bao cửa chính (rộng 1.04m, cao 2.15m)
  const frameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.15, 0.12), frameMat);
  frameLeft.position.set(-0.52, 1.075, 0);
  const frameRight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.15, 0.12), frameMat);
  frameRight.position.set(0.52, 1.075, 0);
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.06, 0.12), frameMat);
  frameTop.position.set(0, 2.12, 0);
  group.add(frameLeft, frameRight, frameTop);

  // Cánh cửa gỗ phẳng + chỉ soi huỳnh + tay nắm + mắt thần + biển số phòng
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.08, 0.05), woodMat);
  doorLeaf.position.set(0, 1.04, -0.02);
  group.add(doorLeaf);

  const handlePlate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 0.015), brassMat);
  handlePlate.position.set(0.39, 0.98, 0.01);
  group.add(handlePlate);
  const lever = new THREE.Mesh(makeTube([
    new THREE.Vector3(0.39, 1.01, 0.02),
    new THREE.Vector3(0.39, 1.01, 0.06),
    new THREE.Vector3(0.30, 1.01, 0.06),
  ], 0.011, 8, 6), brassMat);
  group.add(lever);

  const peephole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 10), brassMat);
  peephole.rotation.x = Math.PI * 0.5;
  peephole.position.set(0, 1.54, 0.01);
  group.add(peephole);

  const plaqueMat = new THREE.MeshStandardMaterial({
    map: makeLocalLabelTexture([roomNo], '#111827', '#f4b41a', '#e5a319', 256, 128),
    roughness: 0.3,
    metalness: 0.45,
  });
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.085, 0.014), plaqueMat);
  plaque.position.set(0, 1.72, 0.014);
  group.add(plaque);

  // Cửa sắt xếp VN (thanh đứng + nan chéo X-lattice trên ray trượt)
  const railTop = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.035, 0.045), frameMat);
  railTop.position.set(0, 2.07, 0.075);
  const railBot = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.02, 0.045), frameMat);
  railBot.position.set(0, 0.01, 0.075);
  group.add(railTop, railBot);

  const picketCount = 8;
  const span = lerp(0.94, 0.24, openRatio);
  const startX = -0.47;
  const stepX = span / (picketCount - 1);
  for (let i = 0; i < picketCount; i++) {
    const px = startX + i * stepX;
    const picket = new THREE.Mesh(new THREE.BoxGeometry(0.024, 2.04, 0.026), gateMat);
    picket.position.set(px, 1.03, 0.075);
    group.add(picket);

    if (i < picketCount - 1) {
      for (const cy of [0.55, 1.45]) {
        const diagLen = Math.hypot(stepX, 0.36);
        const ang = Math.atan2(0.36, stepX);
        const d1 = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.014, 0.01), gateMat);
        d1.position.set(px + stepX * 0.5, cy, 0.075);
        d1.rotation.z = ang;
        const d2 = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.014, 0.01), gateMat);
        d2.position.set(px + stepX * 0.5, cy, 0.075);
        d2.rotation.z = -ang;
        group.add(d1, d2);
      }
    }
  }
  const lockPad = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.045, 0.02), brassMat);
  lockPad.position.set(startX + span + 0.02, 0.98, 0.092);
  group.add(lockPad);

  // Thảm chùi chân & đôi dép bỏ vội trước cửa
  const doormat = new THREE.Mesh(makeBeveledBoxGeo(0.68, 0.016, 0.40, 0.005, 1), matCarpet);
  doormat.position.set(0, 0.008, 0.32);
  group.add(doormat);

  for (let s = 0; s < 2; s++) {
    const slip = new THREE.Group();
    const sole = new THREE.Mesh(makeBeveledBoxGeo(0.095, 0.018, 0.24, 0.008, 1), slipperMat);
    sole.position.y = 0.009;
    const strap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.048, 0.07, 12, 1, false, 0, Math.PI),
      slipperMat
    );
    strap.rotation.z = Math.PI * 0.5;
    strap.rotation.y = Math.PI * 0.5;
    strap.position.set(0, 0.018, 0.02);
    slip.add(sole, strap);
    slip.position.set(s === 0 ? -0.14 : 0.12, 0.016, 0.33 + (rand() - 0.5) * 0.10);
    slip.rotation.y = (rand() - 0.5) * 0.85;
    group.add(slip);
  }

  enableShadows(group);
  return { group: applyTransform(group, opts) };
}

// 7. Ô tô 3D (thân xe điêu khắc, cabin kính tối, 4 bánh có vành 5 chấu, đèn pha/hậu, biển số VN)
export function createCar3D(opts = {}) {
  const colorHex = opts.color || '#3c4d5e';
  const group = new THREE.Group();

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.24,
    metalness: 0.48,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0b141f',
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#141a21', roughness: 0.72, metalness: 0.15 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#12161b', roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#a8b6c4', metalness: 0.82, roughness: 0.28 });
  const headMat = new THREE.MeshStandardMaterial({
    color: '#fff4d4',
    emissive: opts.headlights ? '#ffe79e' : '#26323d',
    emissiveIntensity: opts.headlights ? 2.2 : 0.15,
    roughness: 0.18,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    emissive: opts.taillights ? '#ef4444' : '#3a0d0d',
    emissiveIntensity: opts.taillights ? 1.8 : 0.2,
    roughness: 0.22,
  });
  const plateMat = new THREE.MeshStandardMaterial({
    map: makeLocalLabelTexture([opts.plate || '51F-849.21'], '#f8fafc', '#091017', '#1e293b', 256, 64),
    roughness: 0.35,
  });

  // Khung gầm dưới & thân xe điêu khắc theo biên dạng ngang
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.18, 3.85), trimMat);
  chassis.position.set(0, 0.28, 0);
  group.add(chassis);

  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.05, 0.24);
  bodyShape.lineTo(2.05, 0.24);
  bodyShape.lineTo(2.02, 0.62);
  bodyShape.lineTo(1.78, 0.78);
  bodyShape.lineTo(0.88, 0.88);
  bodyShape.lineTo(0.32, 1.34);
  bodyShape.lineTo(-0.78, 1.34);
  bodyShape.lineTo(-1.52, 0.88);
  bodyShape.lineTo(-2.02, 0.78);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.56,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -0.78);
  bodyGeo.rotateY(-Math.PI * 0.5);
  const body = new THREE.Mesh(bodyGeo, paintMat);
  group.add(body);

  // Kính chắn gió trước, sau và hai bên nổi rõ trên thân cabin
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.46, 0.04), glassMat);
  frontGlass.position.set(0, 1.155, 0.638);
  frontGlass.rotation.x = -0.88;
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.50, 0.04), glassMat);
  rearGlass.position.set(0, 1.158, -1.175);
  rearGlass.rotation.x = 1.01;
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.735, 0.34, 1.24), glassMat);
  sideGlass.position.set(0, 1.13, -0.24);
  group.add(frontGlass, rearGlass, sideGlass);

  // Gương chiếu hậu & lưới tản nhiệt
  for (const sx of [-0.88, 0.88]) {
    const mirror = new THREE.Mesh(makeBeveledBoxGeo(0.14, 0.09, 0.10, 0.012, 1), paintMat);
    mirror.position.set(sx, 0.92, 0.62);
    group.add(mirror);
  }
  const grille = new THREE.Mesh(makeBeveledBoxGeo(0.76, 0.22, 0.06, 0.015, 1), trimMat);
  grille.position.set(0, 0.50, 2.09);
  group.add(grille);

  // Đèn pha, đèn hậu & biển số trước/sau
  for (const sx of [-0.58, 0.58]) {
    const hl = new THREE.Mesh(makeBeveledBoxGeo(0.28, 0.13, 0.06, 0.015, 1), headMat);
    hl.position.set(sx, 0.66, 2.06);
    const tl = new THREE.Mesh(makeBeveledBoxGeo(0.30, 0.12, 0.06, 0.015, 1), tailMat);
    tl.position.set(sx, 0.72, -2.06);
    group.add(hl, tl);
  }
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 0.02), plateMat);
  frontPlate.position.set(0, 0.36, 2.11);
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 0.02), plateMat);
  rearPlate.position.set(0, 0.50, -2.09);
  group.add(frontPlate, rearPlate);

  // 4 bánh xe có lốp chạm sàn y = 0 và vành 5 chấu
  const wheelCoords = [
    [-0.80, 0.33, 1.28],
    [0.80, 0.33, 1.28],
    [-0.80, 0.33, -1.28],
    [0.80, 0.33, -1.28],
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 24), tireMat);
    tire.rotation.z = Math.PI * 0.5;
    wg.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.23, 16), rimMat);
    rim.rotation.z = Math.PI * 0.5;
    wg.add(rim);
    for (let sp = 0; sp < 5; sp++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.035), trimMat);
      spoke.rotation.x = (sp * Math.PI) / 5;
      wg.add(spoke);
    }
    group.add(wg);
  }

  enableShadows(group);
  return { group: applyTransform(group, opts) };
}

// 8. Cột điện bê tông VN (xà thép, sứ cách điện, hộp công tơ, bó dây võng catenary)
export function createStreetPoleVN(opts = {}) {
  const seed = opts.seed ?? 404;
  const group = new THREE.Group();
  const conc = createConcreteMaps('#64707c', 1, 4, seed);
  const poleMat = new THREE.MeshStandardMaterial({
    map: conc.map,
    bumpMap: conc.bumpMap,
    bumpScale: 0.012,
    roughnessMap: conc.roughnessMap,
    roughness: 0.88,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.65, roughness: 0.45 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.2, metalness: 0.08 });
  const wireMat = new THREE.MeshStandardMaterial({ color: '#0f161f', roughness: 0.72 });
  const boxMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.48, metalness: 0.25 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: '#ffe89c',
    emissive: opts.lit ? '#ffca64' : '#1e293b',
    emissiveIntensity: opts.lit ? 2.4 : 0.1,
    roughness: 0.2,
  });

  // Trụ bê tông ly tâm cao 5.6m + vạch sọc cảnh báo vàng đen
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.165, 5.6, 12), poleMat);
  pole.position.y = 2.8;
  group.add(pole);

  const hazardMat = new THREE.MeshStandardMaterial({
    map: createHazardStripeMap(2, 1),
    roughness: 0.65,
  });
  const hazardBand = new THREE.Mesh(new THREE.CylinderGeometry(0.151, 0.156, 0.52, 12, 1, true), hazardMat);
  hazardBand.position.y = 1.15;
  group.add(hazardBand);

  // Hộp công tơ điện & cuộn cáp quang dự trữ
  const meterBox = new THREE.Mesh(makeBeveledBoxGeo(0.32, 0.48, 0.18, 0.012, 1), boxMat);
  meterBox.position.set(0, 2.35, 0.18);
  group.add(meterBox);
  const fiberLoop = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.014, 8, 22), wireMat);
  fiberLoop.position.set(0, 3.65, 0.16);
  group.add(fiberLoop);

  // Hai xà ngang thép & 6 sứ cách điện
  for (const cy of [4.85, 5.25]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.055, 0.055), metalMat);
    arm.position.set(0, cy, 0);
    group.add(arm);

    for (const ix of [-0.48, 0, 0.48]) {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 0.10, 10), ceramicMat);
      ins.position.set(ix, cy + 0.07, 0);
      group.add(ins);
    }
  }

  // Cần đèn đường vươn ra phía trước
  const lampArm = new THREE.Mesh(
    makeTube([
      new THREE.Vector3(0, 4.45, 0.12),
      new THREE.Vector3(0, 4.78, 0.55),
      new THREE.Vector3(0, 4.88, 1.05),
    ], 0.025, 14, 8),
    metalMat
  );
  group.add(lampArm);
  const lampHead = new THREE.Mesh(makeBeveledBoxGeo(0.22, 0.07, 0.36, 0.015, 1), metalMat);
  lampHead.position.set(0, 4.88, 1.15);
  const lampBulb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.24), lampMat);
  lampBulb.position.set(0, 4.84, 1.15);
  group.add(lampHead, lampBulb);

  // Dây điện võng 3D hai bên
  const span = opts.wireSpan ?? 3.6;
  for (let i = 0; i < 4; i++) {
    const wy = i < 2 ? 5.32 : 4.92;
    const wx = (i % 2 === 0 ? -0.48 : 0.48);
    const sag = 0.42 + i * 0.09;
    const wireGeo = makeTube([
      new THREE.Vector3(wx, wy, 0),
      new THREE.Vector3(wx - span * 0.5, wy - sag, 0.15),
      new THREE.Vector3(wx - span, wy - 0.04, 0.05),
    ], 0.008, 14, 6);
    group.add(new THREE.Mesh(wireGeo, wireMat));
  }

  enableShadows(group);
  return { group: applyTransform(group, opts) };
}

// 9. Bếp lửa trại 3D (đá quây, củi cháy, than đỏ, ngọn lửa 3 lớp & PointLight nhấp nháy)
export function createCampfire3D(opts = {}) {
  const seed = opts.seed ?? 505;
  const rand = rng(hash(`campfire:${seed}`));
  const group = new THREE.Group();
  const bark = createWoodBarkMaps(seed);
  const stoneConc = createConcreteMaps('#464e56', 1, 1, seed + 11);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneConc.map,
    bumpMap: stoneConc.bumpMap,
    bumpScale: 0.018,
    roughness: 0.9,
  });
  const logMat = new THREE.MeshStandardMaterial({
    map: bark.map,
    bumpMap: bark.bumpMap,
    bumpScale: 0.015,
    roughness: 0.88,
  });
  const emberMat = new THREE.MeshStandardMaterial({
    color: '#9a2408',
    emissive: '#ff5200',
    emissiveIntensity: 1.9,
    roughness: 0.72,
  });

  // Đáy than hồng
  const coalBed = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.06, 16), emberMat);
  coalBed.position.y = 0.03;
  group.add(coalBed);

  // Vòng đá sông quây quanh bếp
  const stoneCount = 11;
  for (let i = 0; i < stoneCount; i++) {
    const a = (i / stoneCount) * Math.PI * 2 + (rand() - 0.5) * 0.18;
    const rad = 0.42 + (rand() - 0.5) * 0.05;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.095 + rand() * 0.035, 1), stoneMat);
    st.scale.set(1.15, 0.72, 0.95);
    st.position.set(Math.cos(a) * rad, 0.055, Math.sin(a) * rad);
    st.rotation.set(rand() * 2, rand() * 2, rand() * 2);
    group.add(st);
  }

  // 5 thanh củi chụm hình nón
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.2;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.58, 10), logMat);
    log.position.set(Math.cos(a) * 0.14, 0.13, Math.sin(a) * 0.14);
    log.rotation.order = 'YXZ';
    log.rotation.y = -a + Math.PI * 0.5;
    log.rotation.x = 0.95;
    group.add(log);
  }

  // Ngọn lửa 3 lớp phát sáng HDR cho UnrealBloom
  const makeFlameMat = (colHex, emissiveHex, intensity, opacity) =>
    new THREE.MeshStandardMaterial({
      color: colHex,
      emissive: emissiveHex,
      emissiveIntensity: intensity,
      transparent: true,
      opacity,
      roughness: 0.25,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

  const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.52, 14), makeFlameMat('#ff5412', '#ff4d00', 2.4, 0.78));
  outerFlame.position.y = 0.30;
  const midFlame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.40, 12), makeFlameMat('#ff9e24', '#ff9414', 2.8, 0.86));
  midFlame.position.y = 0.25;
  const coreFlame = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.26, 10), makeFlameMat('#fff2b0', '#ffd966', 3.4, 0.95));
  coreFlame.position.y = 0.20;
  group.add(outerFlame, midFlame, coreFlame);

  const fireLight = new THREE.PointLight('#ff8c3a', 3.4, 10.5, 1.7);
  fireLight.position.set(0, 0.42, 0);
  fireLight.castShadow = true;
  fireLight.shadow.bias = -0.002;
  group.add(fireLight);

  enableShadows(group);
  outerFlame.castShadow = false;
  midFlame.castShadow = false;
  coreFlame.castShadow = false;

  return {
    group: applyTransform(group, opts),
    light: fireLight,
    update(tl = 0) {
      const f1 = Math.sin(tl * 9.5 + 0.3) * 0.5 + Math.cos(tl * 15.2) * 0.5;
      const f2 = Math.sin(tl * 12.1 + 1.4);
      outerFlame.scale.set(1 + f2 * 0.08, 1 + f1 * 0.18, 1 - f2 * 0.08);
      outerFlame.position.y = 0.29 + f1 * 0.025;
      outerFlame.rotation.z = f2 * 0.09;

      midFlame.scale.set(1 - f1 * 0.06, 1 + f2 * 0.20, 1 + f1 * 0.06);
      midFlame.position.y = 0.24 + f2 * 0.02;
      midFlame.rotation.x = f1 * 0.08;

      coreFlame.scale.setScalar(1 + f1 * 0.12);
      coreFlame.position.y = 0.19 + f1 * 0.015;

      fireLight.intensity = 3.2 + f1 * 0.75 + f2 * 0.35;
      fireLight.position.x = f2 * 0.03;
      fireLight.position.z = f1 * 0.03;
      emberMat.emissiveIntensity = 1.85 + f1 * 0.32;
    },
  };
}

// 10. Lều sinh tồn chữ A (nếp vải displaced, cửa mở lộ đệm ngủ, dây căng phản quang & cọc lều)
export function createTent3D(opts = {}) {
  const tentHex = opts.color || '#b84c27';
  const group = new THREE.Group();
  const fabricBump = createFabricBumpMap(10, 10);

  const canvasMat = new THREE.MeshStandardMaterial({
    color: tentHex,
    bumpMap: fabricBump,
    bumpScale: 0.014,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  const floorMat = new THREE.MeshStandardMaterial({ color: '#1b2631', roughness: 0.85 });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#9eb0be', metalness: 0.76, roughness: 0.28 });
  const cordMat = new THREE.MeshStandardMaterial({ color: '#f4b41a', roughness: 0.5 });

  // Sàn chống thấm & thảm ngủ bên trong
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.03, 2.08), floorMat);
  floor.position.set(0, 0.015, 0);
  group.add(floor);
  const innerPad = new THREE.Mesh(makeBeveledBoxGeo(0.68, 0.045, 1.65, 0.012, 1), new THREE.MeshStandardMaterial({ color: '#2d4034', roughness: 0.8 }));
  innerPad.position.set(-0.14, 0.05, -0.05);
  group.add(innerPad);

  // Hai mái vải chữ A có độ võng hữu cơ
  for (const side of [-1, 1]) {
    const panelGeo = new THREE.PlaneGeometry(2.12, 1.38, 16, 12);
    const pos = panelGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const sag = Math.sin(((py + 0.69) / 1.38) * Math.PI) * -0.04;
      const ripple = Math.sin(px * 6 + py * 5) * 0.012;
      pos.setZ(i, sag + ripple);
    }
    panelGeo.computeVertexNormals();
    const panel = new THREE.Mesh(panelGeo, canvasMat);
    panel.position.set(side * 0.365, 0.585, 0);
    panel.rotation.order = 'YXZ';
    panel.rotation.y = side * Math.PI * 0.5;
    panel.rotation.x = -0.56;
    group.add(panel);
  }

  // Vách hậu tam giác & cửa trước cuốn 2 bên
  const backShape = new THREE.Shape();
  backShape.moveTo(-0.71, 0);
  backShape.lineTo(0.71, 0);
  backShape.lineTo(0, 1.15);
  backShape.closePath();
  const backWall = new THREE.Mesh(new THREE.ShapeGeometry(backShape), canvasMat);
  backWall.position.set(0, 0.02, -1.04);
  group.add(backWall);

  for (const side of [-1, 1]) {
    const rolledFlap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.30, 10), canvasMat);
    rolledFlap.position.set(side * 0.36, 0.59, 1.04);
    rolledFlap.rotation.z = side * 0.56;
    group.add(rolledFlap);
  }

  // Cột sống nóc & cặp gậy chữ A trước/sau
  const ridgePole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.18, 10), poleMat);
  ridgePole.rotation.x = Math.PI * 0.5;
  ridgePole.position.set(0, 1.15, 0);
  group.add(ridgePole);
  for (const pz of [-1.04, 1.04]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.15, 10), poleMat);
    post.position.set(0, 0.575, pz);
    group.add(post);
  }

  // 4 dây căng phản quang vàng & cọc ghim mặt đất
  for (const [gx, gz] of [[-0.71, -0.92], [0.71, -0.92], [-0.71, 0.92], [0.71, 0.92]]) {
    const sx = gx * 1.48;
    const cord = new THREE.Mesh(
      makeTube([
        new THREE.Vector3(gx, 0.14, gz),
        new THREE.Vector3(lerp(gx, sx, 0.5), 0.075, gz),
        new THREE.Vector3(sx, 0.015, gz),
      ], 0.0045, 6, 6),
      cordMat
    );
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.004, 0.10, 6), poleMat);
    stake.position.set(sx, 0.035, gz);
    stake.rotation.z = Math.sign(gx) * 0.35;
    group.add(cord, stake);
  }

  enableShadows(group);
  return { group: applyTransform(group, opts) };
}

// 11. Bóng người rình rập bí ẩn (silhouette tối rợn có viền phản xạ & ánh mắt mờ)
export function createDangerShadow3D(opts = {}) {
  const group = new THREE.Group();
  const shadowMat = new THREE.MeshStandardMaterial({
    color: '#070c12',
    roughness: 0.90,
    metalness: 0.08,
  });
  const coatMat = new THREE.MeshStandardMaterial({
    color: '#0b131d',
    roughness: 0.85,
    metalness: 0.12,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: '#dbeafe',
    emissive: opts.eyeColor || '#93c5fd',
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // Chân đứng tối
  for (const lx of [-0.11, 0.11]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.88, 12), shadowMat);
    leg.position.set(lx, 0.44, 0);
    bodyGroup.add(leg);
  }

  // Áo khoác dài rủ hơi gù tạo cảm giác đe dọa
  const coatPts = [
    new THREE.Vector2(0.24, 0.44),
    new THREE.Vector2(0.20, 0.95),
    new THREE.Vector2(0.24, 1.34),
    new THREE.Vector2(0.14, 1.46),
  ];
  const coatGeo = new THREE.LatheGeometry(coatPts, 18);
  coatGeo.scale(1.12, 1, 0.72);
  const coat = new THREE.Mesh(coatGeo, coatMat);
  bodyGroup.add(coat);

  // Cánh tay buông thõng hơi đưa ra trước
  for (const side of [-1, 1]) {
    const armGeo = makeTube([
      new THREE.Vector3(side * 0.24, 1.36, 0.0),
      new THREE.Vector3(side * 0.28, 1.08, 0.05),
      new THREE.Vector3(side * 0.25, 0.78, 0.09),
    ], 0.052, 12, 8);
    bodyGroup.add(new THREE.Mesh(armGeo, shadowMat));
  }

  // Đầu hơi cúi nhẹ về phía trước + cổ áo dựng
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.14, 14, 1, true), coatMat);
  collar.position.set(0, 1.49, 0.02);
  bodyGroup.add(collar);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0.06);
  headGroup.rotation.x = 0.12;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 14), shadowMat);
  head.scale.set(0.92, 1.12, 1.0);
  headGroup.add(head);

  if (opts.eyes !== false) {
    for (const ex of [-0.036, 0.036]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), eyeMat);
      eye.position.set(ex, 0.015, 0.115);
      headGroup.add(eye);
    }
  }
  bodyGroup.add(headGroup);

  enableShadows(group);
  return {
    group: applyTransform(group, opts),
    update(tl = 0) {
      bodyGroup.position.y = Math.sin(tl * 1.6) * 0.008;
      headGroup.rotation.y = Math.sin(tl * 0.85) * 0.09;
    },
  };
}

// 12. Thùng đồ sinh tồn mở nắp (trạm pin dự phòng, bình nước thép, đèn pin, bộ đàm, dây dù, túi y tế)
export function createSurvivalCrate3D(opts = {}) {
  const group = new THREE.Group();
  const crateMat = new THREE.MeshStandardMaterial({ color: '#273644', roughness: 0.62, metalness: 0.12 });
  const latchMat = new THREE.MeshStandardMaterial({ color: '#E5A319', roughness: 0.42, metalness: 0.1 });
  const batteryMat = new THREE.MeshStandardMaterial({ color: '#1a232d', roughness: 0.48, metalness: 0.3 });
  const ledMat = new THREE.MeshStandardMaterial({ color: '#2dd4bf', emissive: '#2dd4bf', emissiveIntensity: 1.8 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#9eb0be', metalness: 0.85, roughness: 0.25 });
  const cordMat = new THREE.MeshStandardMaterial({ color: '#C8502C', roughness: 0.72 });
  const medMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 });
  const crossMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 });

  // Đáy thùng & 4 thành gân nổi mở nắp
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.04, 0.44), crateMat);
  base.position.y = 0.02;
  group.add(base);
  const walls = [
    [0, 0.13, 0.205, 0.64, 0.22, 0.03],
    [0, 0.13, -0.205, 0.64, 0.22, 0.03],
    [-0.305, 0.13, 0, 0.03, 0.22, 0.44],
    [0.305, 0.13, 0, 0.03, 0.22, 0.44],
  ];
  for (const [x, y, z, w, h, d] of walls) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), crateMat);
    wall.position.set(x, y, z);
    group.add(wall);
  }

  // Khóa gài vàng phía trước & nắp thùng gắn bản lề thực ở mép sau (0, 0.24, -0.22)
  for (const lx of [-0.18, 0.18]) {
    const latch = new THREE.Mesh(makeBeveledBoxGeo(0.06, 0.05, 0.025, 0.004, 1), latchMat);
    latch.position.set(lx, 0.20, 0.224);
    group.add(latch);

    const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8), latchMat);
    hingePin.rotation.z = Math.PI * 0.5;
    hingePin.position.set(lx, 0.24, -0.22);
    group.add(hingePin);
  }
  const lidHinge = new THREE.Group();
  lidHinge.position.set(0, 0.24, -0.22);
  lidHinge.rotation.x = -1.92;
  const lid = new THREE.Mesh(makeBeveledBoxGeo(0.66, 0.035, 0.46, 0.008, 1), crateMat);
  lid.position.set(0, 0.018, 0.23);
  lidHinge.add(lid);
  group.add(lidHinge);

  // 1. Trạm pin dự phòng có thanh LED xanh & quai xách vàng
  const powerBox = new THREE.Mesh(makeBeveledBoxGeo(0.22, 0.18, 0.16, 0.014, 1), batteryMat);
  powerBox.position.set(-0.16, 0.13, -0.04);
  const powerLed = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.01), ledMat);
  powerLed.position.set(-0.16, 0.17, 0.042);
  const powerHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.025), latchMat);
  powerHandle.position.set(-0.16, 0.235, -0.04);
  group.add(powerBox, powerLed, powerHandle);

  // 2. Bi-đông thép không gỉ + đèn pin dự phòng
  const canteen = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.19, 14), steelMat);
  canteen.position.set(0.04, 0.135, -0.09);
  const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.017, 0.18, 12), batteryMat);
  torch.rotation.z = Math.PI * 0.5;
  torch.rotation.y = 0.35;
  torch.position.set(0.05, 0.065, 0.10);
  const torchBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.024, 0.03, 12), latchMat);
  torchBezel.rotation.z = Math.PI * 0.5;
  torchBezel.rotation.y = 0.35;
  torchBezel.position.set(-0.03, 0.065, 0.13);
  group.add(canteen, torch, torchBezel);

  // 3. Cuộn dây dù cam đất & hộp sơ cứu y tế chữ thập đỏ
  for (let c = 0; c < 3; c++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 8, 18), cordMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.set(0.19, 0.055 + c * 0.02, -0.08);
    group.add(ring);
  }
  const medKit = new THREE.Mesh(makeBeveledBoxGeo(0.15, 0.075, 0.12, 0.01, 1), medMat);
  medKit.position.set(0.18, 0.08, 0.09);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.018), crossMat);
  crossH.position.set(0.18, 0.12, 0.09);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.055), crossMat);
  crossV.position.set(0.18, 0.12, 0.09);
  group.add(medKit, crossH, crossV);

  enableShadows(group);
  return { group: applyTransform(group, opts) };
}

// Đăng ký top-level rõ ràng tất cả 12 đạo cụ vào PROP_3D
PROP_3D.inox_tank_3d = createInoxTank3D;
PROP_3D.rain_tarp_3d = createRainTarp3D;
PROP_3D.water_jugs_3d = createWaterJugs3D;
PROP_3D.ac_unit_3d = createACUnit3D;
PROP_3D.fire_cabinet_3d = createFireCabinet3D;
PROP_3D.apartment_door_vn = createApartmentDoorVN;
PROP_3D.car_3d = createCar3D;
PROP_3D.street_pole_vn = createStreetPoleVN;
PROP_3D.campfire_3d = createCampfire3D;
PROP_3D.tent_3d = createTent3D;
PROP_3D.danger_shadow_3d = createDangerShadow3D;
PROP_3D.survival_crate_3d = createSurvivalCrate3D;
