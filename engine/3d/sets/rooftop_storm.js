// Bối cảnh 3D Sân thượng chung cư tầng 20 sau bão phong cách Firewatch 3D (rooftop_storm)
import * as THREE from 'three';
import { SET_3D, hash, rng, clamp, lerp } from '../../core/ctx.js';
import {
  createConcreteMaps,
  createCorrugatedMetalMaps,
  createCityFacadeMaps,
} from '../pbr_textures.js';
import {
  createFirewatchSkyDome,
  createNightStormSkyDome,
  createVolumetricConeMesh,
  create3DRainSystem,
  deterministicLightning,
} from '../materials_and_fx.js';
import {
  createInoxTank3D,
  createRainTarp3D,
  createWaterJugs3D,
  createACUnit3D,
  createSurvivalCrate3D,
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
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.45);
  return new THREE.TubeGeometry(curve, tSegs, radius, rSegs, false);
}

function createDetailedTower({
  w,
  d,
  h,
  baseY,
  x,
  z,
  seed,
  isDay,
  isDusk,
  detailed = true,
  hasBalconies = false,
  hasBeacon = false,
}) {
  const rand = rng(hash(`tower:${seed}`));
  const group = new THREE.Group();
  group.position.set(x, baseY, z);

  const repX = Math.max(3, Math.round(w / 1.8));
  const repY = Math.max(5, Math.round(h / 3.8));
  const facade = createCityFacadeMaps(seed, isDay ? 0.12 : isDusk ? 0.24 : 0.34, repX, repY);
  const bodyTint = isDay
    ? (detailed ? '#647b8c' : '#7891a3')
    : isDusk
      ? (detailed ? '#34495c' : '#40586e')
      : (detailed ? '#1e2f3d' : '#182734');

  const towerMat = new THREE.MeshStandardMaterial({
    color: bodyTint,
    map: facade.map,
    emissiveMap: facade.emissiveMap,
    emissive: isDay ? '#ffd48a' : '#ffe29c',
    emissiveIntensity: isDay ? 0.38 : isDusk ? 0.85 : 1.02,
    roughness: 0.78,
    metalness: 0.08,
  });

  const concMat = new THREE.MeshStandardMaterial({
    color: isDay ? '#6d8496' : '#283948',
    roughness: 0.82,
    metalness: 0.06,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: isDay ? '#73899a' : '#354859',
    metalness: 0.65,
    roughness: 0.42,
  });

  // Thân tháp chính + tầng giật cấp phía trên
  const lowerH = h * (detailed ? 0.76 : 0.84);
  const upperH = h - lowerH;
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(w, lowerH, d), towerMat);
  lowerBody.position.y = lowerH * 0.5;
  group.add(lowerBody);

  const upperW = w * (0.68 + rand() * 0.16);
  const upperD = d * (0.68 + rand() * 0.16);
  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(upperW, upperH, upperD), towerMat);
  upperBody.position.y = lowerH + upperH * 0.5;
  group.add(upperBody);

  // Gờ tường parapet & tum kỹ thuật mái
  const crown = new THREE.Mesh(new THREE.BoxGeometry(upperW + 0.18, 0.28, upperD + 0.18), concMat);
  crown.position.y = h + 0.14;
  group.add(crown);

  const pentW = upperW * 0.42;
  const pentH = 1.1 + rand() * 1.1;
  const pentD = upperD * 0.42;
  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(pentW, pentH, pentD), concMat);
  penthouse.position.set((rand() - 0.5) * upperW * 0.25, h + pentH * 0.5, (rand() - 0.5) * upperD * 0.2);
  group.add(penthouse);

  // Ban công nhô 3D đặc trưng chung cư Việt Nam (tầng gần)
  if (hasBalconies) {
    const balconyRows = Math.min(8, Math.max(4, Math.floor(lowerH / 2.6)));
    const balCols = w > 5.0 ? 2 : 1;
    for (let r = 1; r <= balconyRows; r++) {
      const by = lowerH * 0.24 + (r / (balconyRows + 1)) * (lowerH * 0.72);
      for (let cIdx = 0; cIdx < balCols; cIdx++) {
        const bx = balCols === 1 ? 0 : (cIdx === 0 ? -w * 0.25 : w * 0.25);
        const bw = w * (balCols === 1 ? 0.58 : 0.34);
        const slab = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.12, 0.48), concMat);
        slab.position.set(bx, by, d * 0.5 + 0.22);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.38, 0.05), metalMat);
        rail.position.set(bx, by + 0.25, d * 0.5 + 0.43);
        group.add(slab, rail);
      }
    }
  }

  // Ăng-ten viễn thông thanh mảnh & đèn báo không tinh tế
  let beaconMat = null;
  if (detailed) {
    const mastH = 1.4 + rand() * 1.9;
    const mastX = penthouse.position.x + pentW * 0.25;
    const mastZ = penthouse.position.z;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.035, mastH, 6), metalMat);
    mast.position.set(mastX, h + pentH + mastH * 0.5, mastZ);
    group.add(mast);

    if (hasBeacon) {
      beaconMat = new THREE.MeshStandardMaterial({
        color: '#fca5a5',
        emissive: '#ef4444',
        emissiveIntensity: 1.25,
      });
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), beaconMat);
      beacon.position.set(mastX, h + pentH + mastH + 0.04, mastZ);
      group.add(beacon);
    }
  }

  return { group, beaconMat, phase: rand() * Math.PI * 2 };
}

export function buildRooftopStorm(scene, bg = {}) {
  const time = bg.time || 'day';
  const isDay = time === 'day';
  const isDusk = time === 'dusk';
  const isNight = !isDay && !isDusk;
  const hasRain = Boolean(bg.rain);
  const seedStr = String(bg.seed ?? 2001);
  const seedNum = hash(`rooftop_storm:${seedStr}`) % 100000;
  const rand = rng(hash(`rooftop_storm_rng:${seedStr}`));

  const fogCol = isDay ? '#b8946e' : isDusk ? '#52495a' : '#0b1824';
  scene.background = new THREE.Color(fogCol);
  scene.fog = new THREE.FogExp2(fogCol, isDay ? 0.0095 : isDusk ? 0.012 : 0.016);

  // Mặt trời Firewatch nằm góc trời trên-phải, tránh xa sau đầu nhân vật
  const sunDir = new THREE.Vector3(0.66, 0.20, -0.72).normalize();
  const skyDome = isNight ? createNightStormSkyDome() : createFirewatchSkyDome(sunDir);
  if (!isNight && isDusk && skyDome.material?.uniforms) {
    skyDome.material.uniforms.uTop.value.set('#142538');
    skyDome.material.uniforms.uMid.value.set('#3f5570');
    skyDome.material.uniforms.uHorizon.value.set('#d9884c');
  }
  skyDome.userData.noAO = true;
  scene.add(skyDome);

  // ── 1. SÀN SÂN THƯỢNG BÊ TÔNG NỨT, RON BÊ TÔNG, VŨNG NƯỚC & LAN CAN SẮT ──
  const roofConc = createConcreteMaps(isDay ? '#53626e' : isDusk ? '#3c4955' : '#263442', 3, 3, 301);
  const parapetConc = createConcreteMaps(isDay ? '#657582' : isDusk ? '#485766' : '#2c3d4c', 4, 1, 305);
  const corrMaps = createCorrugatedMetalMaps(isDay ? '#3d586e' : '#263a4a', 2, 2, 404);

  const deckMat = new THREE.MeshStandardMaterial({
    map: roofConc.map,
    bumpMap: roofConc.bumpMap,
    bumpScale: 0.016,
    roughnessMap: roofConc.roughnessMap,
    roughness: 0.86,
    metalness: 0.04,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: parapetConc.map,
    bumpMap: parapetConc.bumpMap,
    bumpScale: 0.014,
    roughnessMap: parapetConc.roughnessMap,
    roughness: 0.84,
    metalness: 0.05,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: isDay ? '#334452' : '#1b2834',
    metalness: 0.62,
    roughness: 0.48,
  });
  const maiTonMat = new THREE.MeshStandardMaterial({
    map: corrMaps.map,
    bumpMap: corrMaps.bumpMap,
    bumpScale: 0.025,
    roughnessMap: corrMaps.roughnessMap,
    roughness: 0.45,
    metalness: 0.64,
    side: THREE.DoubleSide,
  });

  // Sàn bê tông tầng 20 (x: -5.2..+5.2, z: -3.6..+5.2) + vách khối tòa nhà bên dưới
  const DECK_W = 10.6;
  const DECK_D = 9.0;
  const DECK_Z = 0.9;
  const deckSlab = new THREE.Mesh(new THREE.BoxGeometry(DECK_W, 0.36, DECK_D), deckMat);
  deckSlab.position.set(0, -0.18, DECK_Z);
  deckSlab.receiveShadow = true;
  scene.add(deckSlab);

  const lowerShaft = new THREE.Mesh(new THREE.BoxGeometry(DECK_W - 0.1, 28, DECK_D - 0.1), wallMat);
  lowerShaft.position.set(0, -14.36, DECK_Z);
  scene.add(lowerShaft);

  // Ron khe co giãn bê tông chia ô sân thượng
  const jointMat = new THREE.MeshStandardMaterial({ color: '#1b252e', roughness: 0.92 });
  for (const jz of [-2.4, -0.6, 1.4]) {
    const jLine = new THREE.Mesh(new THREE.BoxGeometry(DECK_W - 0.4, 0.008, 0.025), jointMat);
    jLine.position.set(0, 0.003, jz);
    scene.add(jLine);
  }
  for (const jx of [-2.4, 0.0, 2.4]) {
    const jLine = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.008, DECK_D - 0.4), jointMat);
    jLine.position.set(jx, 0.003, DECK_Z);
    scene.add(jLine);
  }

  // Hai vũng nước mưa hữu cơ trên sân thượng (độ nhám kiểm soát để ánh vàng êm, không lóa trắng)
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: isDay ? '#35586e' : '#183448',
    roughness: 0.16,
    metalness: 0.15,
    clearcoat: 0.78,
    clearcoatRoughness: 0.14,
    transparent: true,
    opacity: 0.82,
  });
  const puddleSpecs = [
    { x: -0.95, z: -0.85, rx: 0.92, rz: 0.56, rot: 0.25 },
    { x: 0.65, z: 1.55, rx: 0.72, rz: 0.42, rot: -0.35 },
  ];
  for (let p = 0; p < puddleSpecs.length; p++) {
    const ps = puddleSpecs[p];
    const sh = new THREE.Shape();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const wobble = 1 + Math.sin(a * 3 + p) * 0.14 + Math.cos(a * 2 - p) * 0.10;
      const px = Math.cos(a) * ps.rx * wobble;
      const py = Math.sin(a) * ps.rz * wobble;
      if (i === 0) sh.moveTo(px, py);
      else sh.lineTo(px, py);
    }
    sh.closePath();
    const pGeo = new THREE.ShapeGeometry(sh);
    pGeo.rotateX(-Math.PI * 0.5);
    const pMesh = new THREE.Mesh(pGeo, puddleMat);
    pMesh.position.set(ps.x, 0.007, ps.z);
    pMesh.rotation.y = ps.rot;
    pMesh.userData.noAO = true;
    scene.add(pMesh);
  }

  // Tường lan can parapet mặt trước (z = -3.48) + 2 bên + tay vịn sắt bảo vệ
  const PARA_Z = -3.48;
  const frontPara = new THREE.Mesh(new THREE.BoxGeometry(DECK_W, 0.68, 0.24), wallMat);
  frontPara.position.set(0, 0.34, PARA_Z);
  frontPara.castShadow = true;
  frontPara.receiveShadow = true;
  const frontCoping = new THREE.Mesh(new THREE.BoxGeometry(DECK_W + 0.06, 0.07, 0.30), wallMat);
  frontCoping.position.set(0, 0.715, PARA_Z);
  frontCoping.castShadow = true;
  scene.add(frontPara, frontCoping);

  for (const sx of [-1, 1]) {
    const sidePara = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, DECK_D), wallMat);
    sidePara.position.set(sx * (DECK_W * 0.5 - 0.12), 0.36, DECK_Z);
    sidePara.castShadow = true;
    sidePara.receiveShadow = true;
    scene.add(sidePara);
  }

  // Hàng rào sắt phía trên bờ tường parapet
  const railPosts = 10;
  for (let i = 0; i <= railPosts; i++) {
    const px = lerp(-DECK_W * 0.48, DECK_W * 0.48, i / railPosts);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.44, 8), ironMat);
    post.position.set(px, 0.96, PARA_Z);
    post.castShadow = true;
    scene.add(post);
  }
  for (const ry of [0.95, 1.17]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(DECK_W * 0.96, 0.028, 0.028), ironMat);
    bar.position.set(0, ry, PARA_Z);
    bar.castShadow = true;
    scene.add(bar);
  }

  // ── 2. TUM CẦU THANG BÊ TÔNG MÁI TÔN SÓNG + 2 CỤC NÓNG ĐIỀU HÒA + DÂY PHƠI ĐỒ BAY ──
  const bulkX = -3.95;
  const bulkZ = -1.82;
  const bulkW = 1.78;
  const bulkH = 2.16;
  const bulkD = 2.20;

  const bulkhead = new THREE.Group();
  bulkhead.position.set(bulkX, 0, bulkZ);

  const bulkBody = new THREE.Mesh(new THREE.BoxGeometry(bulkW, bulkH, bulkD), wallMat);
  bulkBody.position.y = bulkH * 0.5;
  bulkhead.add(bulkBody);

  // Cửa thép lối ra sân thượng trên vách phải tum thang
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.88, 0.94), ironMat);
  doorFrame.position.set(bulkW * 0.5 + 0.01, 0.96, 0.25);
  const doorLeaf = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 1.80, 0.84),
    new THREE.MeshStandardMaterial({ color: '#334d5e', roughness: 0.46, metalness: 0.48 })
  );
  doorLeaf.position.set(bulkW * 0.5 + 0.03, 0.96, 0.25);
  const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.14), new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.25 }));
  doorHandle.position.set(bulkW * 0.5 + 0.07, 0.92, 0.55);
  const doorStep = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 1.05), wallMat);
  doorStep.position.set(bulkW * 0.5 + 0.16, 0.06, 0.25);
  bulkhead.add(doorFrame, doorLeaf, doorHandle, doorStep);

  // Mái tôn sóng nghiêng lợp trên tum thang + gạch/bê tông dằn chống bão
  const roofPivot = new THREE.Group();
  roofPivot.position.set(0, bulkH + 0.08, 0);
  roofPivot.rotation.z = -0.14;
  const maiTon = new THREE.Mesh(new THREE.BoxGeometry(bulkW + 0.56, 0.035, bulkD + 0.48), maiTonMat);
  roofPivot.add(maiTon);
  for (const bz of [-0.78, 0.0, 0.78]) {
    const purlin = new THREE.Mesh(new THREE.BoxGeometry(bulkW + 0.35, 0.05, 0.05), ironMat);
    purlin.position.set(0, -0.04, bz);
    roofPivot.add(purlin);
  }
  const brickWeightMat = new THREE.MeshStandardMaterial({ color: '#8a412d', roughness: 0.88 });
  for (const [wx, wz] of [[-0.58, -0.74], [0.58, -0.74], [0.56, 0.72]]) {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.10, 0.14), brickWeightMat);
    blk.position.set(wx, 0.065, wz);
    blk.rotation.y = 0.2;
    roofPivot.add(blk);
  }
  bulkhead.add(roofPivot);
  enableShadows(bulkhead);
  scene.add(bulkhead);

  // 2 cục nóng điều hòa có cánh quạt quay gắn mặt trước tum thang (nằm gọn trong khung hình trái!)
  const ac1 = createACUnit3D({ pos: [bulkX + 0.22, 0.42, bulkZ + bulkD * 0.5 + 0.18], rotY: 0, scale: 0.78, speed: 3.8 });
  const ac2 = createACUnit3D({ pos: [bulkX + 0.22, 1.12, bulkZ + bulkD * 0.5 + 0.18], rotY: 0, scale: 0.78, speed: 5.2 });
  scene.add(ac1.group, ac2.group);

  // Dây phơi quần áo bay phấp phới dọc mép lan can phải (ngang tầm nhìn, không che bồn nước hay cửa tum)
  const lineStart = new THREE.Vector3(1.65, 1.72, PARA_Z + 0.08);
  const lineEnd = new THREE.Vector3(3.85, 1.72, PARA_Z + 0.08);
  const lineMid = new THREE.Vector3(
    lerp(lineStart.x, lineEnd.x, 0.5),
    1.56,
    PARA_Z + 0.08
  );
  const laundryWire = new THREE.Mesh(makeTube([lineStart, lineMid, lineEnd], 0.007, 14, 6), ironMat);
  scene.add(laundryWire);

  for (const px of [lineStart.x, lineEnd.x]) {
    const postPole = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.024, 1.15, 8), ironMat);
    postPole.position.set(px, 1.25, PARA_Z + 0.08);
    postPole.castShadow = true;
    scene.add(postPole);
  }

  const clothItems = [];
  const clothColors = ['#3b5f7a', '#b85c38', '#cbd5e1'];
  for (let c = 0; c < 3; c++) {
    const u = 0.22 + c * 0.28;
    const anchor = new THREE.Vector3(
      lerp(lineStart.x, lineEnd.x, u),
      lerp(lineStart.y, lineEnd.y, u) - Math.sin(u * Math.PI) * 0.16,
      PARA_Z + 0.08
    );
    const cw = 0.30 + (c === 1 ? 0.06 : 0);
    const ch = 0.42 + (c === 2 ? 0.08 : 0);
    const cGeo = new THREE.PlaneGeometry(cw, ch, 8, 8);
    cGeo.translate(0, -ch * 0.5, 0);
    const cloth = new THREE.Mesh(
      cGeo,
      new THREE.MeshStandardMaterial({ color: clothColors[c], roughness: 0.78, side: THREE.DoubleSide })
    );
    cloth.position.copy(anchor);
    cloth.rotation.y = 0.08;
    cloth.castShadow = true;
    scene.add(cloth);
    clothItems.push({ mesh: cloth, geo: cGeo, basePos: cGeo.attributes.position.array.slice(), phase: c * 1.6 });
  }

  // ── 3. BỒN NƯỚC INOX SƠN HÀ + BẠT HỨNG MƯA + BÌNH NƯỚC 20L + THÙNG SINH TỒN ──
  const tankPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 1.15), wallMat);
  tankPlinth.position.set(-1.72, 0.04, -2.35);
  tankPlinth.rotation.y = 0.20;
  tankPlinth.receiveShadow = true;
  scene.add(tankPlinth);

  const inoxTank = createInoxTank3D({ pos: [-1.72, 0.08, -2.35], rotY: 0.20, scale: 0.98, seed: 303 });
  scene.add(inoxTank.group);

  // Ống dẫn mềm xanh + xô nhựa hứng nước cạnh bồn Inox
  const hoseGeo = makeTube([
    new THREE.Vector3(-0.98, 0.12, -2.18),
    new THREE.Vector3(-0.92, 0.04, -1.78),
    new THREE.Vector3(-1.12, 0.28, -1.48),
  ], 0.015, 14, 6);
  const hoseMesh = new THREE.Mesh(hoseGeo, new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.45 }));
  const bucketCatch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.12, 0.30, 16),
    new THREE.MeshStandardMaterial({ color: '#c8502c', roughness: 0.55 })
  );
  bucketCatch.position.set(-1.12, 0.15, -1.48);
  bucketCatch.castShadow = true;
  bucketCatch.receiveShadow = true;
  scene.add(hoseMesh, bucketCatch);

  const rainTarp = createRainTarp3D({ pos: [1.55, 0.0, -0.35], rotY: -0.18, scale: 0.98, seed: 202 });
  // Nâng nhẹ vũng nước trong bạt & dịu độ bóng mép vải để không lóa trắng dưới nắng xiên
  rainTarp.group.traverse(obj => {
    if (obj.isMesh && obj.material?.transparent && obj.material?.clearcoat > 0.5) {
      obj.position.y += 0.012;
      obj.material.roughness = 0.18;
      obj.material.clearcoatRoughness = 0.16;
      obj.userData.noAO = true;
    } else if (obj.isMesh && obj.material?.color?.getHexString?.() === '1b5fa8') {
      obj.material.roughness = 0.68;
    }
  });
  scene.add(rainTarp.group);

  const waterJugs = createWaterJugs3D({ pos: [2.62, 0.0, -1.18], rotY: 0.35, scale: 1.04 });
  scene.add(waterJugs.group);

  const crate = createSurvivalCrate3D({ pos: [0.22, 0.0, -0.78], rotY: 0.42, scale: 1.05 });
  scene.add(crate.group);

  // ── 4. ĐÔ THỊ TP.HCM 3D NHIỀU TẦNG KHỐI + ĐƯỜNG NGẬP LẤP LÁNH PHÍA DƯỚI ──
  const floodY = -28.0;
  const streetGround = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 160),
    new THREE.MeshStandardMaterial({
      color: isDay ? '#4c5f6b' : isDusk ? '#263442' : '#0c1824',
      roughness: 0.24,
      metalness: 0.32,
    })
  );
  streetGround.rotation.x = -Math.PI * 0.5;
  streetGround.position.set(0, floodY, -55);
  scene.add(streetGround);

  // Các dải phản chiếu ánh nắng trên mặt đường ngập xa phía dưới
  const glintMat = new THREE.MeshStandardMaterial({
    color: isDay ? '#f4c785' : '#38bdf8',
    emissive: isDay ? '#f59e0b' : '#0ea5e9',
    emissiveIntensity: isDay ? 0.55 : 0.38,
    roughness: 0.2,
    transparent: true,
    opacity: 0.45,
  });
  for (let g = 0; g < 18; g++) {
    const gw = 1.4 + rand() * 3.8;
    const gx = -16 + rand() * 44;
    const gz = -16 - rand() * 68;
    const glint = new THREE.Mesh(new THREE.PlaneGeometry(gw, 0.24 + rand() * 0.22), glintMat);
    glint.rotation.x = -Math.PI * 0.5;
    glint.position.set(gx, floodY + 0.04, gz);
    glint.userData.noAO = true;
    scene.add(glint);
  }

  const towers = [];
  // Tầng 1: 7 tòa chung cư/cao ốc cận trung cảnh có ban công 3D & tháp giật cấp
  const tier1Layout = [
    { x: -13.5, z: -15.5, w: 6.2, d: 5.2, h: 30.2, beacon: true },
    { x: -6.2, z: -14.8, w: 5.2, d: 4.8, h: 27.6, beacon: false },
    { x: 0.8, z: -18.0, w: 5.8, d: 5.2, h: 26.8, beacon: true },
    { x: 7.4, z: -15.5, w: 5.0, d: 4.6, h: 27.4, beacon: false },
    { x: 14.8, z: -19.5, w: 6.2, d: 5.0, h: 27.2, beacon: false },
    { x: -20.5, z: -19.0, w: 6.8, d: 5.4, h: 28.8, beacon: false },
    { x: 21.5, z: -17.0, w: 5.8, d: 5.0, h: 25.5, beacon: false },
  ];
  tier1Layout.forEach((cfg, idx) => {
    const tObj = createDetailedTower({
      ...cfg,
      baseY: floodY,
      seed: seedNum + 100 + idx * 13,
      isDay,
      isDusk,
      detailed: true,
      hasBalconies: true,
      hasBeacon: cfg.beacon,
    });
    scene.add(tObj.group);
    towers.push(tObj);
  });

  // Tầng 2: 12 tòa nhà trung-xa
  for (let i = 0; i < 12; i++) {
    const tx = -34 + i * 6.4 + (rand() - 0.5) * 2.4;
    const tz = -26 - rand() * 18;
    const tObj = createDetailedTower({
      x: tx,
      z: tz,
      w: 4.8 + rand() * 3.4,
      d: 4.4 + rand() * 2.8,
      h: 24 + rand() * 14,
      baseY: floodY,
      seed: seedNum + 300 + i * 17,
      isDay,
      isDusk,
      detailed: true,
      hasBalconies: false,
      hasBeacon: i % 4 === 0,
    });
    scene.add(tObj.group);
    towers.push(tObj);
  }

  // Tầng 3: 15 bóng cao ốc đường chân trời xa
  for (let i = 0; i < 15; i++) {
    const tx = -54 + i * 7.8 + (rand() - 0.5) * 3.0;
    const tz = -52 - rand() * 36;
    const tObj = createDetailedTower({
      x: tx,
      z: tz,
      w: 5.8 + rand() * 4.5,
      d: 5.0 + rand() * 3.5,
      h: 26 + rand() * 18,
      baseY: floodY,
      seed: seedNum + 600 + i * 23,
      isDay,
      isDusk,
      detailed: false,
      hasBalconies: false,
      hasBeacon: false,
    });
    scene.add(tObj.group);
    towers.push(tObj);
  }

  // ── 5. TIA NẮNG XÉ CHÉO (GOD RAYS) & ÁNH SÁNG ĐIỆN ẢNH ──
  const godRays = [];
  if (!isNight) {
    const rayConfigs = [
      { pos: [6.8, 6.2, -9.5], len: 13.5, rad: 2.8, op: isDay ? 0.065 : 0.045 },
      { pos: [4.2, 5.8, -6.5], len: 12.0, rad: 2.3, op: isDay ? 0.055 : 0.040 },
    ];
    for (const rc of rayConfigs) {
      const cone = createVolumetricConeMesh(rc.len, rc.rad, isDay ? '#ffe2a4' : '#f7b267', rc.op);
      cone.position.set(rc.pos[0], rc.pos[1], rc.pos[2]);
      cone.lookAt(-1.2, 0.2, 0.5);
      cone.userData.noAO = true;
      scene.add(cone);
      godRays.push(cone);
    }
  }

  const hemi = new THREE.HemisphereLight(
    isDay ? '#8fc4e3' : isDusk ? '#7a8ea8' : '#3e6a89',
    isDay ? '#364552' : '#182430',
    isDay ? 0.88 : isDusk ? 0.65 : 0.45
  );
  scene.add(hemi);

  const sunKey = new THREE.DirectionalLight(
    isDay ? '#ffdca6' : isDusk ? '#f5a962' : '#93c5fd',
    isDay ? 1.85 : isDusk ? 1.48 : 0.95
  );
  sunKey.position.copy(sunDir).multiplyScalar(34);
  sunKey.castShadow = true;
  sunKey.shadow.mapSize.set(1024, 1024);
  sunKey.shadow.camera.near = 1;
  sunKey.shadow.camera.far = 75;
  sunKey.shadow.camera.left = -10;
  sunKey.shadow.camera.right = 10;
  sunKey.shadow.camera.top = 9;
  sunKey.shadow.camera.bottom = -6;
  sunKey.shadow.bias = -0.0008;
  scene.add(sunKey);

  // Ánh fill dịu phía camera để lưng balo, cục nóng AC & chi tiết mặt đứng các tòa nhà đọc rõ nét
  const fillLight = new THREE.DirectionalLight(isDay ? '#d5ebf7' : '#6495b8', isDay ? 0.72 : 0.35);
  fillLight.position.set(-4.5, 4.2, 6.5);
  scene.add(fillLight);

  const lightningLight = new THREE.DirectionalLight('#d8f3ff', 0);
  lightningLight.position.set(-10, 12, -16);
  scene.add(lightningLight);

  const rainSys = hasRain
    ? create3DRainSystem({ xMin: -6.5, xMax: 6.5, yMin: -0.5, yMax: 6.5, zMin: -6.5, zMax: 5.5 }, 240, seedNum + 77, '#bae6fd', isDay ? 0.32 : 0.45)
    : null;
  if (rainSys) {
    rainSys.object.userData.noAO = true;
    scene.add(rainSys.object);
  }

  return {
    defaultCam: {
      pos: [-1.58, 1.62, 4.48],
      lookAt: [0.55, 1.38, -4.50],
      fov: 48,
    },
    defaultHero: {
      x: -0.78,
      z: 1.08,
      rotY: 2.86,
      pose: 'lookout_radio',
      expr: 'determined',
      hold: 'radio',
    },
    postfx: {
      exposure: isDay ? 0.94 : isDusk ? 0.96 : 1.02,
      bloomStrength: 0.16,
      bloomThreshold: 1.22,
      vig: isDay ? 0.28 : 0.38,
      grain: 0.018,
      envIntensity: isDay ? 0.22 : isDusk ? 0.18 : 0.12,
      letterbox: 0.039,
      tintShadow: isDay ? '#142738' : '#081826',
      tintHigh: '#ffe0a8',
    },
    pins: {
      inox_tank: [-1.72, 1.38, -2.35],
      rain_tarp: [1.55, 0.22, -0.35],
      bulkhead: [bulkX + 0.5, 1.4, bulkZ],
      survival_crate: [0.22, 0.32, -0.78],
      water_jugs: [2.62, 0.38, -1.18],
    },
    update(t = 0, tl = 0) {
      ac1.update(tl);
      ac2.update(tl);
      rainTarp.update(tl);
      if (rainSys) rainSys.update(tl);

      // Quần áo phơi gió bay phấp phới
      for (const item of clothItems) {
        const pos = item.geo.attributes.position;
        const base = item.basePos;
        for (let i = 0; i < pos.count; i++) {
          const yNorm = clamp(-pos.getY(i) / 0.55, 0, 1);
          const bx = base[i * 3];
          const bz = base[i * 3 + 2];
          const sway = Math.sin(tl * 3.8 + item.phase + pos.getY(i) * 5.2) * 0.065 * yNorm;
          const flap = Math.cos(tl * 5.1 + item.phase + bx * 7.0) * 0.03 * yNorm;
          pos.setZ(i, bz + sway + flap);
        }
        pos.needsUpdate = true;
      }

      // Đèn báo không trên đỉnh các tòa nhà
      for (const tw of towers) {
        if (tw.beaconMat) {
          tw.beaconMat.emissiveIntensity = 0.4 + 1.1 * Math.pow(0.5 + 0.5 * Math.sin(tl * 2.6 + tw.phase), 3);
        }
      }

      if (isNight) {
        const flash = deterministicLightning(tl, 9.2, 1.2);
        lightningLight.intensity = flash * 3.0;
        if (skyDome.material?.uniforms) {
          skyDome.material.uniforms.uLightning.value = flash;
          skyDome.material.uniforms.uTime.value = t;
        }
      }
    },
  };
}

SET_3D.rooftop_storm = buildRooftopStorm;
