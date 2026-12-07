// Bối cảnh 3D Hầm giữ xe chung cư B2 ngập nước chi tiết cao (basement_b2)
import * as THREE from 'three';
import { SET_3D, hash, rng, clamp, lerp } from '../../core/ctx.js';
import {
  createConcreteMaps,
  createBrushedMetalMaps,
  createHazardStripeMap,
  createExitSignTexture,
  createStencilTexture,
} from '../pbr_textures.js';
import {
  createVolumetricConeMesh,
  create3DRainSystem,
  create3DDustMotes,
} from '../materials_and_fx.js';
import {
  createCar3D,
  createFireCabinet3D,
} from '../props_3d.js';

function enableShadows(root, cast = true, receive = true) {
  root.traverse(obj => {
    if (obj.isMesh && !obj.userData?.noAO) {
      obj.castShadow = cast;
      obj.receiveShadow = receive;
    }
  });
  return root;
}

function makeTube(points, radius, tSegs = 12, rSegs = 8) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.42);
  return new THREE.TubeGeometry(curve, tSegs, radius, rSegs, false);
}

function makeLocalSignTex(title, sub, bgHex, fgHex, accentHex, w = 256, h = 128) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (sub) {
    ctx.font = `900 ${Math.round(h * 0.36)}px InterVN, Arial, sans-serif`;
    ctx.fillText(title, w * 0.5, h * 0.38);
    ctx.fillStyle = accentHex;
    ctx.font = `800 ${Math.round(h * 0.22)}px InterVN, Arial, sans-serif`;
    ctx.fillText(sub, w * 0.5, h * 0.72);
  } else {
    ctx.font = `900 ${Math.round(h * 0.44)}px InterVN, Arial, sans-serif`;
    ctx.fillText(title, w * 0.5, h * 0.52);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: false };
  return tex;
}

function makeMistLayerTex(colorHex = '#6898b5') {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 10, S * 0.5, S * 0.5, S * 0.48);
  g.addColorStop(0, `${colorHex}55`);
  g.addColorStop(0.55, `${colorHex}22`);
  g.addColorStop(1, `${colorHex}00`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: false };
  return tex;
}

export function buildBasementB2(scene, bg = {}) {
  const time = bg.time || 'night';
  const isDay = time === 'day';
  const hasRain = bg.rain !== false;
  const seedStr = String(bg.seed ?? 'b2_default');
  const seedNum = hash(`basement_b2:${seedStr}`) % 100000;
  const rand = rng(hash(`basement_b2_rng:${seedStr}`));

  const fogCol = isDay ? '#1b2c3a' : '#08121b';
  scene.background = new THREE.Color(fogCol);
  scene.fog = new THREE.FogExp2(fogCol, isDay ? 0.026 : 0.036);

  const W_HALF = 6.8;
  const H_CEIL = 3.48;
  const Z_FRONT = 8.2;
  const Z_BACK = -15.6;
  const BAY_LEN = Z_FRONT - Z_BACK;
  const Z_MID = (Z_FRONT + Z_BACK) * 0.5;
  const WATER_Y = 0.16;

  // Vật liệu PBR dùng chung
  const concWall = createConcreteMaps(isDay ? '#445767' : '#263644', 5, 2, seedNum + 11);
  const concFloor = createConcreteMaps(isDay ? '#354552' : '#1b2833', 6, 9, seedNum + 23);
  const concBeam = createConcreteMaps(isDay ? '#3c4d5b' : '#1e2c38', 4, 1, seedNum + 37);
  const brushed = createBrushedMetalMaps('#8699a8', 3, 1, seedNum + 41);
  const hazardTex = createHazardStripeMap(4, 1);
  const barrierStripeTex = createHazardStripeMap(8, 1);

  const wallMat = new THREE.MeshStandardMaterial({
    map: concWall.map,
    bumpMap: concWall.bumpMap,
    bumpScale: 0.014,
    roughnessMap: concWall.roughnessMap,
    roughness: 0.88,
    metalness: 0.04,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    map: concFloor.map,
    bumpMap: concFloor.bumpMap,
    bumpScale: 0.012,
    roughnessMap: concFloor.roughnessMap,
    roughness: 0.78,
    metalness: 0.08,
  });
  const beamMat = new THREE.MeshStandardMaterial({
    map: concBeam.map,
    bumpMap: concBeam.bumpMap,
    bumpScale: 0.015,
    roughnessMap: concBeam.roughnessMap,
    roughness: 0.86,
    metalness: 0.05,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    map: brushed.map,
    roughnessMap: brushed.roughnessMap,
    metalness: 0.72,
    roughness: 0.36,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#141e27', roughness: 0.62, metalness: 0.38 });
  const redPipeMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.42, metalness: 0.28 });
  const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.60, metalness: 0.08 });
  const barrierMat = new THREE.MeshStandardMaterial({ map: barrierStripeTex, roughness: 0.48, metalness: 0.15 });

  // ── 1. KẾT CẤU BÊ TÔNG HẦM B2: SÀN, VẠCH KẺ Ô ĐỖ XE, TƯỜNG BAO, TRẦN & DẦM ──
  const floorSlab = new THREE.Mesh(new THREE.PlaneGeometry(W_HALF * 2 + 1.2, BAY_LEN + 1.0), floorMat);
  floorSlab.rotation.x = -Math.PI * 0.5;
  floorSlab.position.set(0, 0, Z_MID);
  floorSlab.receiveShadow = true;
  scene.add(floorSlab);

  // Vạch kẻ làn đường & ô đỗ xe màu vàng mờ dưới mặt nước ngập
  const linePaintMat = new THREE.MeshStandardMaterial({
    color: '#d99b18',
    roughness: 0.82,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  for (const lx of [-2.45, 2.45]) {
    const laneLine = new THREE.Mesh(new THREE.PlaneGeometry(0.11, BAY_LEN - 2.0), linePaintMat);
    laneLine.rotation.x = -Math.PI * 0.5;
    laneLine.position.set(lx, 0.010, Z_MID);
    laneLine.userData.noAO = true;
    scene.add(laneLine);
  }
  for (const bz of [0.2, -3.6, -7.2, -10.8]) {
    for (const sx of [-1, 1]) {
      const bayLine = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.09), linePaintMat);
      bayLine.rotation.x = -Math.PI * 0.5;
      bayLine.position.set(sx * 4.55, 0.010, bz);
      bayLine.userData.noAO = true;
      scene.add(bayLine);
    }
  }

  // Trần & tường bao trái/phải/hậu
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W_HALF * 2 + 1.2, BAY_LEN + 1.0), beamMat);
  ceiling.rotation.x = Math.PI * 0.5;
  ceiling.position.set(0, H_CEIL, Z_MID);
  ceiling.receiveShadow = true;
  scene.add(ceiling);

  for (const sx of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, H_CEIL, BAY_LEN), wallMat);
    sideWall.position.set(sx * (W_HALF + 0.14), H_CEIL * 0.5, Z_MID);
    sideWall.receiveShadow = true;
    scene.add(sideWall);
  }

  // Tường hậu khoét lối cửa thoát hiểm bên trái & ram dốc lên B1 bên phải
  const backLeftWall = new THREE.Mesh(new THREE.BoxGeometry(4.8, H_CEIL, 0.28), wallMat);
  backLeftWall.position.set(-4.4, H_CEIL * 0.5, Z_BACK - 0.14);
  const backHeader = new THREE.Mesh(new THREE.BoxGeometry(1.5, H_CEIL - 2.25, 0.28), wallMat);
  backHeader.position.set(-1.3, 2.25 + (H_CEIL - 2.25) * 0.5, Z_BACK - 0.14);
  const backMidWall = new THREE.Mesh(new THREE.BoxGeometry(2.6, H_CEIL, 0.28), wallMat);
  backMidWall.position.set(0.7, H_CEIL * 0.5, Z_BACK - 0.14);
  const backRampWall = new THREE.Mesh(new THREE.BoxGeometry(4.8, H_CEIL, 0.28), wallMat);
  backRampWall.position.set(4.4, H_CEIL * 0.5, Z_BACK - 2.6);
  scene.add(backLeftWall, backHeader, backMidWall, backRampWall);

  // Cửa thép thoát hiểm + đèn EXIT xanh ngọc rõ nét ở phía sau bên trái
  const exitTex = createExitSignTexture();
  const exitDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.25, 0.22), darkMetalMat);
  exitDoorFrame.position.set(-1.3, 1.125, Z_BACK - 0.08);
  const exitDoorLeaf = new THREE.Mesh(
    new THREE.BoxGeometry(1.26, 2.16, 0.06),
    new THREE.MeshStandardMaterial({ color: '#274254', roughness: 0.48, metalness: 0.45 })
  );
  exitDoorLeaf.position.set(-1.3, 1.08, Z_BACK - 0.02);
  const exitCrashBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.06), steelMat);
  exitCrashBar.position.set(-1.3, 1.04, Z_BACK + 0.03);
  const exitBox = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.24, 0.10), darkMetalMat);
  exitBox.position.set(-1.3, 2.52, Z_BACK + 0.02);
  const exitFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.60, 0.20),
    new THREE.MeshStandardMaterial({
      map: exitTex,
      emissiveMap: exitTex,
      emissive: '#38f2d8',
      emissiveIntensity: 1.08,
      roughness: 0.25,
    })
  );
  exitFace.position.set(-1.3, 2.52, Z_BACK + 0.075);
  scene.add(exitDoorFrame, exitDoorLeaf, exitCrashBar, exitBox, exitFace);

  const exitLight = new THREE.PointLight('#2dd4bf', 1.65, 6.2, 1.5);
  exitLight.position.set(-1.3, 2.38, Z_BACK + 0.45);
  scene.add(exitLight);

  // Ram dốc lên tầng B1 bên phải phía sau (tạo chiều sâu lối thoát xe)
  const rampSlope = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 4.4), floorMat);
  rampSlope.position.set(4.4, 0.56, Z_BACK - 0.4);
  rampSlope.rotation.x = 0.28;
  rampSlope.receiveShadow = true;
  scene.add(rampSlope);

  // Dầm ngang trần & 6 cột bê tông lớn có dải sọc cảnh báo vàng đen + biển B2
  const b2StencilTex = createStencilTexture('B2', 'HẦM XE · KHU A', seedNum + 70);
  const pillarStencilMat = new THREE.MeshStandardMaterial({
    map: b2StencilTex,
    transparent: true,
    opacity: 0.90,
    roughness: 0.85,
    depthWrite: false,
  });

  const beamZs = [3.6, -1.2, -6.0, -10.8, -14.8];
  for (const bz of beamZs) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W_HALF * 2, 0.34, 0.36), beamMat);
    beam.position.set(0, H_CEIL - 0.17, bz);
    beam.castShadow = true;
    beam.receiveShadow = true;
    scene.add(beam);
  }

  const pillarCoords = [
    { x: -3.15, z: 1.55, code: 'A-01' },
    { x: 3.15, z: 1.55, code: 'B-01' },
    { x: -3.15, z: -4.4, code: 'A-02' },
    { x: 3.15, z: -4.4, code: 'B-02' },
    { x: -3.15, z: -10.5, code: 'A-03' },
    { x: 3.15, z: -10.5, code: 'B-03' },
  ];
  for (let i = 0; i < pillarCoords.length; i++) {
    const pc = pillarCoords[i];
    const pGroup = new THREE.Group();
    pGroup.position.set(pc.x, 0, pc.z);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.68), beamMat);
    plinth.position.y = 0.14;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.56, H_CEIL, 0.56), beamMat);
    shaft.position.y = H_CEIL * 0.5;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.22, 0.72), beamMat);
    cap.position.y = H_CEIL - 0.11;

    // Dải sơn phản quang sọc vàng/đen đặc trưng hầm xe VN (cao 0.65m..1.28m)
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.576, 0.62, 0.576), hazardMat);
    band.position.y = 0.96;

    // Biển số cột B2 / A-01
    const colSignTex = makeLocalSignTex('B2', pc.code, '#0f172a', '#f4b41a', '#e5a319', 192, 128);
    const colSign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.40, 0.28),
      new THREE.MeshStandardMaterial({ map: colSignTex, roughness: 0.50 })
    );
    colSign.position.set(0, 1.88, 0.286);

    pGroup.add(plinth, shaft, cap, band, colSign);
    enableShadows(pGroup);
    scene.add(pGroup);
  }

  const bigStencil = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55), pillarStencilMat);
  bigStencil.position.set(-2.55, 2.05, Z_BACK + 0.02);
  bigStencil.userData.noAO = true;
  scene.add(bigStencil);

  const pillarStencil = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52), pillarStencilMat);
  pillarStencil.position.set(-3.15, 2.38, -4.4 + 0.288);
  pillarStencil.userData.noAO = true;
  scene.add(pillarStencil);

  // Tủ PCCC gắn trên cột gần nhất bên trái
  const fireCab = createFireCabinet3D({
    pos: [-3.15 + 0.285, 1.50, 1.55],
    rotY: Math.PI * 0.5,
    scale: 0.85,
  });
  scene.add(fireCab.group);

  // ── 2. HỆ THỐNG TRẦN: ỐNG CHỮA CHÁY ĐỎ, MÁNG CÁP, ỐNG GIÓ & ĐÈN TUÝP HỎNG ──
  // 2 tuyến ống sprinkler đỏ chạy dọc 2 bên + các nhánh van & đầu phun
  for (const px of [-2.05, 2.05]) {
    const mainPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, BAY_LEN - 0.8, 10), redPipeMat);
    mainPipe.rotation.x = Math.PI * 0.5;
    mainPipe.position.set(px, H_CEIL - 0.42, Z_MID);
    scene.add(mainPipe);

    for (let sz = 2.5; sz >= -13.5; sz -= 3.2) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.08, 10), darkMetalMat);
      collar.rotation.x = Math.PI * 0.5;
      collar.position.set(px, H_CEIL - 0.42, sz);
      const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), steelMat);
      hanger.position.set(px, H_CEIL - 0.21, sz);
      const dropHead = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.015, 0.14, 8), redPipeMat);
      dropHead.position.set(px, H_CEIL - 0.50, sz);
      scene.add(collar, hanger, dropHead);
    }
  }
  // Ống ngang nối cụm PCCC
  const crossSprinkler = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 4.1, 8), redPipeMat);
  crossSprinkler.rotation.z = Math.PI * 0.5;
  crossSprinkler.position.set(0, H_CEIL - 0.42, -3.8);
  scene.add(crossSprinkler);

  // Máng cáp thép đục lỗ & ống gió vuông công nghiệp
  for (const tx of [-1.25, 1.35]) {
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, BAY_LEN - 1.0), steelMat);
    tray.position.set(tx, H_CEIL - 0.36, Z_MID);
    const cableBundle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, BAY_LEN - 1.2), darkMetalMat);
    cableBundle.position.set(tx, H_CEIL - 0.32, Z_MID);
    scene.add(tray, cableBundle);
  }
  const hvacMat = new THREE.MeshStandardMaterial({ color: '#475968', metalness: 0.32, roughness: 0.58 });
  const hvacDuct = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.32, BAY_LEN - 1.2), hvacMat);
  hvacDuct.position.set(0.08, H_CEIL - 0.22, Z_MID);
  scene.add(hvacDuct);

  // Đèn tuýp đôi trần (một đèn hỏng bung treo lệch, một đèn xa sáng lờ mờ lạnh)
  const deadTubeMat = new THREE.MeshStandardMaterial({ color: '#7890a2', roughness: 0.38 });
  const dimTubeMat = new THREE.MeshStandardMaterial({
    color: '#9ad4ee',
    emissive: '#38bdf8',
    emissiveIntensity: 0.62,
    roughness: 0.35,
  });
  for (let i = 0; i < 4; i++) {
    const fz = 1.6 - i * 3.8;
    const fix = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 1.25), steelMat);
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 1.18, 8),
      i === 2 ? dimTubeMat : deadTubeMat
    );
    tube.rotation.x = Math.PI * 0.5;
    tube.position.y = -0.035;
    fix.add(body, tube);
    if (i === 1) {
      fix.position.set(-0.2, H_CEIL - 0.62, fz);
      fix.rotation.x = 0.28;
      fix.rotation.z = -0.18;
    } else {
      fix.position.set(-0.2, H_CEIL - 0.42, fz);
    }
    scene.add(fix);
  }

  // ── 3. BỐT BẢO VỆ + THANH CHẮN BARRIER SỌC CẢNH BÁO ──
  const boothGroup = new THREE.Group();
  boothGroup.position.set(4.15, 0, -2.15);

  const boothCurb = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.22, 2.35), beamMat);
  boothCurb.position.y = 0.11;
  const boothBase = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.95, 1.85), wallMat);
  boothBase.position.y = 0.22 + 0.475;
  const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.12, 2.08), darkMetalMat);
  boothRoof.position.y = 2.32;

  // Khung thép góc & kính bốt bảo vệ (cửa sổ hở nhìn vào bên trong)
  for (const [cx, cz] of [[-0.80, -0.86], [0.80, -0.86], [-0.80, 0.86], [0.80, 0.86]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.16, 0.08), darkMetalMat);
    post.position.set(cx, 1.72, cz);
    boothGroup.add(post);
  }
  const boothDesk = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 1.55), new THREE.MeshStandardMaterial({ color: '#5c402c', roughness: 0.72 }));
  boothDesk.position.set(-0.52, 1.12, 0);
  const boothMon = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.28, 0.40),
    new THREE.MeshStandardMaterial({ color: '#111e2b', emissive: '#38bdf8', emissiveIntensity: 0.85 })
  );
  boothMon.position.set(-0.56, 1.32, 0.18);
  const boothGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.56, 1.05),
    new THREE.MeshPhysicalMaterial({
      color: '#8ecae6',
      roughness: 0.24,
      transmission: 0.45,
      transparent: true,
      opacity: 0.34,
    })
  );
  boothGlass.rotation.y = -Math.PI * 0.5;
  boothGlass.position.set(-0.82, 1.70, 0);
  boothGlass.userData.noAO = true;

  const boothSignTex = makeLocalSignTex('BẢO VỆ · B2', 'KIỂM SOÁT RA VÀO', '#0f172a', '#f8fafc', '#f4b41a', 256, 96);
  const boothHeader = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.28, 1.65),
    new THREE.MeshStandardMaterial({ color: '#141e27', roughness: 0.5 })
  );
  boothHeader.position.set(-0.86, 2.24, 0);
  const boothHeaderFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 0.24),
    new THREE.MeshStandardMaterial({ map: boothSignTex, roughness: 0.42 })
  );
  boothHeaderFace.rotation.y = -Math.PI * 0.5;
  boothHeaderFace.position.set(-0.905, 2.24, 0);

  // Thanh chắn Barrier gãy gập lệch góc trên trụ bệ vàng cam
  const barPedestal = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.96, 0.38),
    new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.55, metalness: 0.18 })
  );
  barPedestal.position.set(-1.38, 0.22 + 0.48, 0.95);
  const barrierArmPivot = new THREE.Group();
  barrierArmPivot.position.set(-1.38, 1.04, 0.95);
  barrierArmPivot.rotation.z = 0.24;
  const barrierArm = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.085, 0.04), barrierMat);
  barrierArm.position.set(-1.25, 0, 0);
  barrierArmPivot.add(barrierArm);

  boothGroup.add(
    boothCurb, boothBase, boothRoof, boothDesk, boothMon,
    boothGlass, boothHeader, boothHeaderFace, barPedestal, barrierArmPivot
  );
  enableShadows(boothGroup);
  boothGlass.castShadow = false;
  scene.add(boothGroup);

  const boothWarmLight = new THREE.PointLight('#ffb76b', 1.25, 3.6, 1.8);
  boothWarmLight.position.set(3.65, 1.92, -2.15);
  scene.add(boothWarmLight);

  // ── 4. BỐN XE HƠI 3D CHI TIẾT NGẬP NỬA BÁNH TRONG NƯỚC ──
  const carSpecs = [
    { x: -4.45, z: -0.65, rotY: 1.32, color: '#4d6173', plate: '51G-412.08', headlights: false, taillights: false },
    { x: -4.35, z: -6.75, rotY: 1.44, color: '#7a2c2c', plate: '51H-903.55', headlights: false, taillights: true },
    { x: 4.35, z: -5.85, rotY: -1.38, color: '#2b3e4f', plate: '51F-628.19', headlights: true, taillights: false },
    { x: 4.25, z: -11.15, rotY: -1.46, color: '#3b4e46', plate: '51K-117.40', headlights: false, taillights: true },
  ];
  let car3HeadLight = null;
  for (let i = 0; i < carSpecs.length; i++) {
    const cs = carSpecs[i];
    const car = createCar3D({
      color: cs.color,
      pos: [cs.x, 0.0, cs.z],
      rotY: cs.rotY,
      plate: cs.plate,
      headlights: cs.headlights,
      taillights: cs.taillights,
    });
    scene.add(car.group);
    if (cs.headlights) {
      car3HeadLight = new THREE.SpotLight('#ffe8a3', 1.35, 8.5, 0.48, 0.72, 1.5);
      car3HeadLight.position.set(cs.x - 1.55, 0.68, cs.z + 0.15);
      car3HeadLight.target.position.set(-1.5, 0.16, cs.z + 0.5);
      scene.add(car3HeadLight, car3HeadLight.target);
    }
  }

  // Cọc tiêu giao thông đổ trôi + thùng nhựa ngập một nửa
  const coneMat = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.55 });
  const coneTipped = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.52, 14), coneMat);
  coneTipped.position.set(1.55, WATER_Y + 0.02, -2.55);
  coneTipped.rotation.z = Math.PI * 0.46;
  coneTipped.rotation.y = 0.55;
  coneTipped.castShadow = true;
  scene.add(coneTipped);

  // ── 5. ĐÈN KHẨN CẤP XOAY QUÉT ÁNH ĐỎ/HỔ PHÁCH + NÓN THỂ TÍCH + SƯƠNG MÙ ──
  const beaconMount = new THREE.Group();
  beaconMount.position.set(-2.82, 2.52, -4.4);
  const bBracket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.14), darkMetalMat);
  const bDomeMat = new THREE.MeshStandardMaterial({
    color: '#fca5a5',
    emissive: '#ef4444',
    emissiveIntensity: 1.45,
    roughness: 0.25,
  });
  const bDome = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.18, 14), bDomeMat);
  bDome.position.set(0.06, 0.12, 0);
  beaconMount.add(bBracket, bDome);
  scene.add(beaconMount);

  const beaconPivot = new THREE.Group();
  beaconPivot.position.set(-2.76, 2.64, -4.4);
  scene.add(beaconPivot);

  const sweepConeA = createVolumetricConeMesh(7.4, 1.35, '#ef4444', 0.12);
  sweepConeA.userData.noAO = true;
  const sweepConeB = createVolumetricConeMesh(7.4, 1.35, '#f59e0b', 0.10);
  sweepConeB.rotation.y = Math.PI;
  sweepConeB.userData.noAO = true;
  beaconPivot.add(sweepConeA, sweepConeB);

  const sweepSpotA = new THREE.SpotLight('#ef4444', 6.8, 16, 0.56, 0.65, 1.35);
  sweepSpotA.position.set(0, 0, 0);
  const sweepTgtA = new THREE.Object3D();
  sweepTgtA.position.set(0, -1.6, 5.5);
  beaconPivot.add(sweepSpotA, sweepTgtA);
  sweepSpotA.target = sweepTgtA;

  const sweepSpotB = new THREE.SpotLight('#f59e0b', 4.8, 14, 0.56, 0.65, 1.35);
  sweepSpotB.position.set(0, 0, 0);
  const sweepTgtB = new THREE.Object3D();
  sweepTgtB.position.set(0, -1.6, -5.5);
  beaconPivot.add(sweepSpotB, sweepTgtB);
  sweepSpotB.target = sweepTgtB;

  const beaconGlow = new THREE.PointLight('#ef4444', 2.2, 7.5, 1.6);
  beaconGlow.position.set(-2.72, 2.62, -4.4);
  scene.add(beaconGlow);

  // ── 6. MẶT NƯỚC NGẬP BÓNG PHẢN CHIẾU ÊM + GỢN SÓNG + SƯƠNG MÙ THẤP + NƯỚC RỎ RỈ ──
  const waterGeo = new THREE.PlaneGeometry(W_HALF * 2, BAY_LEN, 32, 48);
  waterGeo.rotateX(-Math.PI * 0.5);
  const waterBaseY = new Float32Array(waterGeo.attributes.position.count);
  const wPos = waterGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) waterBaseY[i] = wPos.getY(i);

  const waterMat = new THREE.MeshStandardMaterial({
    color: isDay ? '#1d3c4f' : '#0b1e2b',
    roughness: 0.44,
    metalness: 0.08,
    transparent: true,
    opacity: 0.80,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, WATER_Y, Z_MID);
  waterMesh.userData.noAO = true;
  scene.add(waterMesh);

  // Vòng gợn sóng nơi ống trần rò rỉ nước
  const rippleRings = [];
  for (let r = 0; r < 3; r++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.18, 28),
      new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.set(-0.95, WATER_Y + 0.012, -2.1 + r * 0.15);
    ring.userData.noAO = true;
    scene.add(ring);
    rippleRings.push({ mesh: ring, phase: r * 0.33 });
  }

  const mistTex = makeMistLayerTex('#5c89a6');
  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const mistLayers = [];
  for (let m = 0; m < 4; m++) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.8), mistMat);
    plane.position.set((rand() - 0.5) * 2.2, 0.58 + m * 0.12, -1.5 - m * 3.1);
    plane.userData.noAO = true;
    scene.add(plane);
    mistLayers.push({ mesh: plane, baseX: plane.position.x, phase: m * 1.4 });
  }

  const leakSys = hasRain
    ? create3DRainSystem({ xMin: -2.4, xMax: 1.8, yMin: WATER_Y, yMax: H_CEIL - 0.5, zMin: -6.5, zMax: 2.0 }, 85, seedNum + 91, '#93c5fd', 0.36)
    : null;
  if (leakSys) {
    leakSys.object.userData.noAO = true;
    scene.add(leakSys.object);
  }

  const dustMotes = create3DDustMotes(
    new THREE.Vector3(-2.66, 2.64, -4.2),
    new THREE.Vector3(1.2, 0.4, -2.5),
    0.45,
    130,
    seedNum + 109,
    '#fca5a5'
  );
  dustMotes.object.userData.noAO = true;
  scene.add(dustMotes.object);

  // ── 7. CHIẾU SÁNG ĐIỆN ẢNH KIỂM SOÁT CHẶT (KHÔNG CHÁY TRẮNG) ──
  const hemi = new THREE.HemisphereLight(isDay ? '#88b4ce' : '#5888a8', '#0a1622', isDay ? 0.90 : 0.56);
  scene.add(hemi);

  // Ánh sáng nhẹ hắt từ góc cao phía sau (tránh góc phản xạ gương thẳng vào camera trên mặt nước)
  const rampKey = new THREE.DirectionalLight(isDay ? '#cde7f5' : '#64a3cc', isDay ? 1.35 : 0.78);
  rampKey.position.set(1.8, 9.5, -5.0);
  rampKey.castShadow = true;
  rampKey.shadow.mapSize.set(1024, 1024);
  rampKey.shadow.camera.near = 1;
  rampKey.shadow.camera.far = 30;
  rampKey.shadow.camera.left = -9;
  rampKey.shadow.camera.right = 9;
  rampKey.shadow.camera.top = 6;
  rampKey.shadow.camera.bottom = -4;
  rampKey.shadow.bias = -0.0012;
  scene.add(rampKey);

  // Ánh fill định hướng mềm phía sau camera (không tạo đốm chói PointLight trên mặt nước!)
  const frontDirFill = new THREE.DirectionalLight('#8ac0de', isDay ? 0.95 : 0.68);
  frontDirFill.position.set(-2.2, 3.2, 10.5);
  scene.add(frontDirFill);

  return {
    defaultCam: {
      pos: [0.42, 1.48, 5.75],
      lookAt: [-0.24, 1.04, -5.6],
      fov: 48,
    },
    defaultHero: {
      x: -1.12,
      z: 1.85,
      rotY: 2.72,
      pose: 'crouch_hide',
      expr: 'tense',
      hold: 'flashlight',
      beam: true,
      beamLen: 8.6,
      beamRadius: 1.25,
      beamOpacity: 0.24,
    },
    postfx: {
      exposure: 1.02,
      bloomStrength: 0.22,
      bloomThreshold: 1.16,
      vig: 0.40,
      grain: 0.020,
      envIntensity: isDay ? 0.22 : 0.11,
      letterbox: 0.039,
      tintShadow: '#061522',
      tintHigh: '#ffe6c2',
    },
    pins: {
      hero_spot: [-1.12, 1.05, 1.85],
      pillar_b2: [-3.15, 1.85, 1.55],
      security_booth: [3.35, 1.55, -2.15],
      emergency_beacon: [-2.76, 2.64, -4.4],
      exit_door: [-1.3, 1.45, Z_BACK],
    },
    update(_t = 0, tl = 0) {
      if (leakSys) leakSys.update(tl);
      dustMotes.update(tl);

      // Đèn khẩn cấp xoay quét 360° liên tục
      beaconPivot.rotation.y = tl * 2.35;
      const bPulse = 0.85 + 0.25 * Math.sin(tl * 4.7);
      bDomeMat.emissiveIntensity = 1.35 * bPulse;
      beaconGlow.intensity = 2.2 * bPulse;

      if (car3HeadLight) {
        const flick = Math.sin(tl * 13.7) * Math.cos(tl * 5.3) > -0.35 ? 1.0 : 0.35;
        car3HeadLight.intensity = 1.35 * flick;
      }

      // Gợn sóng nhẹ trên mặt nước ngập
      const wp = waterGeo.attributes.position;
      for (let i = 0; i < wp.count; i++) {
        const wx = wp.getX(i);
        const wz = wp.getZ(i);
        const wave = Math.sin(wx * 2.1 + tl * 2.2) * 0.005 + Math.cos(wz * 1.8 - tl * 1.7) * 0.005;
        wp.setY(i, waterBaseY[i] + wave);
      }
      wp.needsUpdate = true;
      waterGeo.computeVertexNormals();

      for (const rr of rippleRings) {
        const p = (tl * 0.65 + rr.phase) % 1;
        rr.mesh.scale.setScalar(0.6 + p * 2.6);
        rr.mesh.material.opacity = (1 - p) * 0.42;
      }

      for (const ml of mistLayers) {
        ml.mesh.position.x = ml.baseX + Math.sin(tl * 0.55 + ml.phase) * 0.45;
      }
    },
  };
}

SET_3D.basement_b2 = buildBasementB2;
