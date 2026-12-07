// Bối cảnh 3D Hành lang chung cư tầng 14 mất điện mật độ chi tiết cao (corridor_blackout)
import * as THREE from 'three';
import { SET_3D, hash, rng, clamp, lerp } from '../../core/ctx.js';
import {
  createConcreteMaps,
  createWetTileMaps,
  createBrushedMetalMaps,
  createCityFacadeMaps,
  createRainGlassMaps,
  createExitSignTexture,
  createStencilTexture,
  createBulletinBoardTexture,
} from '../pbr_textures.js';
import {
  createVolumetricConeMesh,
  createNightStormSkyDome,
  create3DRainSystem,
  deterministicLightning,
} from '../materials_and_fx.js';
import {
  createApartmentDoorVN,
  createFireCabinet3D,
  createDangerShadow3D,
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

function makeTube(points, radius, tSegs = 14, rSegs = 8) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.45);
  return new THREE.TubeGeometry(curve, tSegs, radius, rSegs, false);
}

function makeBreakerDecalTex() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 384;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#3c4854';
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = '#182028';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 236, 364);

  // Ô kính kiểm tra công tơ điện
  ctx.fillStyle = '#101820';
  ctx.fillRect(42, 48, 172, 130);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 48, 172, 130);
  for (let i = 0; i < 3; i++) {
    const cx = 74 + i * 54;
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(cx, 112, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, 112);
    ctx.lineTo(cx + 11, 102);
    ctx.stroke();
  }

  // Biển tam giác cảnh báo điện giật vàng/đỏ
  ctx.fillStyle = '#f4b41a';
  ctx.beginPath();
  ctx.moveTo(128, 212);
  ctx.lineTo(176, 296);
  ctx.lineTo(80, 296);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#091017';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#091017';
  ctx.beginPath();
  ctx.moveTo(132, 234);
  ctx.lineTo(118, 266);
  ctx.lineTo(131, 266);
  ctx.lineTo(122, 289);
  ctx.lineTo(143, 257);
  ctx.lineTo(130, 257);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ef4444';
  ctx.fillRect(62, 318, 132, 26);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 16px InterVN, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TỦ ĐIỆN TẦNG 14', 128, 331);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: false };
  return tex;
}

export function buildCorridorBlackout(scene, bg = {}) {
  const time = bg.time || 'night';
  const isDay = time === 'day';
  const hasRain = bg.rain !== false;
  const hasLightning = bg.lightning !== false && !isDay;
  const seedStr = String(bg.seed ?? 1401);
  const seedNum = hash(`corridor_blackout:${seedStr}`) % 100000;
  const rand = rng(hash(`corridor_blackout_rng:${seedStr}`));

  const fogCol = isDay ? '#35546a' : '#08131d';
  scene.background = new THREE.Color(fogCol);
  scene.fog = new THREE.FogExp2(fogCol, isDay ? 0.022 : 0.036);

  const updaters = [];
  const W_HALF = 1.72;
  const H_CEIL = 3.16;
  const Z_FRONT = 5.6;
  const Z_BACK = -7.2;
  const CORR_LEN = Z_FRONT - Z_BACK;
  const Z_MID = (Z_FRONT + Z_BACK) * 0.5;

  // Vật liệu PBR dùng chung (cached shared=true)
  const concWall = createConcreteMaps(isDay ? '#4c6375' : '#304352', 4, 1, 101);
  const concDark = createConcreteMaps(isDay ? '#394c5c' : '#21303d', 2, 1, 107);
  const wetFloor = createWetTileMaps(3, 10, 202);
  const brushed = createBrushedMetalMaps('#7f93a3', 2, 1, 303);
  const rainGlassTex = createRainGlassMaps(606);

  const wallMat = new THREE.MeshStandardMaterial({
    map: concWall.map,
    bumpMap: concWall.bumpMap,
    bumpScale: 0.014,
    roughnessMap: concWall.roughnessMap,
    roughness: 0.86,
    metalness: 0.04,
  });
  const pilasterMat = new THREE.MeshStandardMaterial({
    map: concDark.map,
    bumpMap: concDark.bumpMap,
    bumpScale: 0.015,
    roughnessMap: concDark.roughnessMap,
    roughness: 0.88,
    metalness: 0.05,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    map: wetFloor.map,
    bumpMap: wetFloor.bumpMap,
    bumpScale: 0.012,
    roughnessMap: wetFloor.roughnessMap,
    roughness: 0.72,
    metalness: 0.16,
  });
  const trimDarkMat = new THREE.MeshStandardMaterial({ color: '#141e27', roughness: 0.72, metalness: 0.25 });
  const steelMat = new THREE.MeshStandardMaterial({
    map: brushed.map,
    roughnessMap: brushed.roughnessMap,
    metalness: 0.72,
    roughness: 0.36,
  });
  const wireMat = new THREE.MeshStandardMaterial({ color: '#0d141b', roughness: 0.75 });

  // ── 1. SÀN GẠCH ƯỚT FBM + LEN CHÂN TƯỜNG + TRẦN DẦM BÊ TÔNG ──
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W_HALF * 2 + 0.3, CORR_LEN + 0.6), floorMat);
  floor.rotation.x = -Math.PI * 0.5;
  floor.position.set(0, 0, Z_MID);
  floor.receiveShadow = true;
  scene.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W_HALF * 2 + 0.3, CORR_LEN + 0.6), pilasterMat);
  ceiling.rotation.x = Math.PI * 0.5;
  ceiling.position.set(0, H_CEIL, Z_MID);
  ceiling.receiveShadow = true;
  scene.add(ceiling);

  // Dầm trần & trụ cột bê tông tạo nhịp chiều sâu
  const colZs = [3.1, -0.3, -3.7, -6.95];
  for (const cz of colZs) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W_HALF * 2, 0.22, 0.28), pilasterMat);
    beam.position.set(0, H_CEIL - 0.11, cz);
    beam.castShadow = true;
    beam.receiveShadow = true;
    scene.add(beam);

    for (const sx of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, H_CEIL, 0.30), pilasterMat);
      col.position.set(sx * (W_HALF - 0.06), H_CEIL * 0.5, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      scene.add(col);
    }
  }

  // Len chân tường phải & trái
  const skirtR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, CORR_LEN), trimDarkMat);
  skirtR.position.set(W_HALF - 0.01, 0.055, Z_MID);
  const skirtL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, CORR_LEN), trimDarkMat);
  skirtL.position.set(-W_HALF + 0.01, 0.055, Z_MID);
  scene.add(skirtR, skirtL);

  // ── 2. TƯỜNG PHẢI + 3 CĂN HỘ (1401, 1402, 1403) + TỦ ĐIỆN + THÙNG HÀNG ──
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, H_CEIL, CORR_LEN), wallMat);
  rightWall.position.set(W_HALF + 0.09, H_CEIL * 0.5, Z_MID);
  rightWall.receiveShadow = true;
  scene.add(rightWall);

  const doorConfigs = [
    { room: '1401', z: 1.45, openRatio: 0.08 },
    { room: '1402', z: -1.85, openRatio: 0.48 },
    { room: '1403', z: -4.95, openRatio: 0.22 },
  ];
  for (let i = 0; i < doorConfigs.length; i++) {
    const dc = doorConfigs[i];
    const doorProp = createApartmentDoorVN({
      number: dc.room,
      openRatio: dc.openRatio,
      seed: seedNum + i * 19,
      pos: [W_HALF - 0.01, 0, dc.z],
      rotY: -Math.PI * 0.5,
    });
    scene.add(doorProp.group);
  }

  // Tủ công tơ điện giữa căn 1402 và 1403
  const breakerTex = makeBreakerDecalTex();
  const breakerBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.72, 0.48),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.48, metalness: 0.45 })
  );
  breakerBox.position.set(W_HALF - 0.04, 1.56, -3.22);
  breakerBox.castShadow = true;
  const breakerFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.44, 0.66),
    new THREE.MeshStandardMaterial({ map: breakerTex, roughness: 0.42, metalness: 0.25 })
  );
  breakerFace.rotation.y = -Math.PI * 0.5;
  breakerFace.position.set(W_HALF - 0.082, 1.56, -3.22);
  scene.add(breakerBox, breakerFace);

  // 3 ống thép dẫn dây từ tủ điện lên máng cáp trần
  for (const dz of [-0.14, 0, 0.14]) {
    const dropPipe = new THREE.Mesh(
      makeTube([
        new THREE.Vector3(W_HALF - 0.04, 1.92, -3.22 + dz),
        new THREE.Vector3(W_HALF - 0.04, H_CEIL - 0.24, -3.22 + dz),
        new THREE.Vector3(W_HALF - 0.22, H_CEIL - 0.14, -3.22 + dz),
      ], 0.015, 8, 6),
      steelMat
    );
    scene.add(dropPipe);
  }

  // Tủ chữa cháy PCCC trên tường phải gần cửa thoát hiểm
  const fireCab = createFireCabinet3D({
    pos: [W_HALF - 0.01, 1.24, -6.12],
    rotY: -Math.PI * 0.5,
    scale: 1.0,
  });
  scene.add(fireCab.group);

  // Thùng các-tông bỏ vội trước căn 1402
  const cartonMat = new THREE.MeshStandardMaterial({ color: '#7a5a3a', roughness: 0.88 });
  const carton = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.30), cartonMat);
  carton.position.set(W_HALF - 0.24, 0.14, -2.65);
  carton.rotation.y = 0.32;
  carton.castShadow = true;
  carton.receiveShadow = true;
  scene.add(carton);

  // ── 3. TƯỜNG TRÁI KHOÉT 2 CỬA SỔ BÃO + KÍNH MƯA + ĐÔ THỊ 3D + BẢNG THÔNG BÁO + XÔ ĐỔ ──
  // Xây tường trái gồm dải dưới, dải trên, các mảng giữa cửa sổ và mảng cuối
  const win1 = { z0: 2.85, z1: 0.05, y0: 0.94, y1: 2.52 };
  const win2 = { z0: -0.55, z1: -3.35, y0: 0.94, y1: 2.52 };

  const addLeftWallBlock = (zA, zB, yA, yB) => {
    const len = Math.abs(zA - zB);
    const h = Math.abs(yB - yA);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.20, h, len), wallMat);
    m.position.set(-W_HALF - 0.10, (yA + yB) * 0.5, (zA + zB) * 0.5);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  };
  addLeftWallBlock(Z_FRONT, Z_BACK, 0, win1.y0);
  addLeftWallBlock(Z_FRONT, Z_BACK, win1.y1, H_CEIL);
  addLeftWallBlock(Z_FRONT, win1.z0, win1.y0, win1.y1);
  addLeftWallBlock(win1.z1, win2.z0, win1.y0, win1.y1);
  addLeftWallBlock(win2.z1, Z_BACK, win1.y0, win1.y1);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: isDay ? '#9ed4ec' : '#5e96b8',
    bumpMap: rainGlassTex,
    bumpScale: 0.022,
    roughnessMap: rainGlassTex,
    roughness: 0.22,
    metalness: 0.06,
    transmission: 0.52,
    transparent: true,
    opacity: 0.42,
    clearcoat: 0.45,
    clearcoatRoughness: 0.18,
  });

  for (const w of [win1, win2]) {
    const wzMid = (w.z0 + w.z1) * 0.5;
    const wyMid = (w.y0 + w.y1) * 0.5;
    const wSpan = Math.abs(w.z0 - w.z1);
    const wHeight = w.y1 - w.y0;

    // Bậu cửa sổ & khung nhôm tối
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, wSpan + 0.08), pilasterMat);
    sill.position.set(-W_HALF - 0.08, w.y0 - 0.02, wzMid);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, wSpan + 0.06), trimDarkMat);
    head.position.set(-W_HALF - 0.10, w.y1 - 0.025, wzMid);
    scene.add(sill, head);

    for (const frac of [0, 0.33, 0.67, 1]) {
      const mz = lerp(w.z0, w.z1, frac);
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, wHeight, 0.045), trimDarkMat);
      mullion.position.set(-W_HALF - 0.10, wyMid, mz);
      mullion.castShadow = true;
      scene.add(mullion);
    }
    const transBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, wSpan), trimDarkMat);
    transBar.position.set(-W_HALF - 0.10, w.y0 + wHeight * 0.62, wzMid);
    transBar.castShadow = true;
    scene.add(transBar);

    const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(wSpan - 0.04, wHeight - 0.04), glassMat);
    glassPane.rotation.y = Math.PI * 0.5;
    glassPane.position.set(-W_HALF - 0.11, wyMid, wzMid);
    glassPane.userData.noAO = true;
    scene.add(glassPane);

    // Chùm ánh trăng/bão thể tích hắt chéo từ cửa sổ xuống trọn mặt sàn ướt
    const moonBeam = createVolumetricConeMesh(5.6, 1.72, isDay ? '#cbe8ff' : '#7dd3fc', isDay ? 0.09 : 0.13);
    moonBeam.position.set(-W_HALF - 0.06, w.y1 - 0.12, wzMid);
    moonBeam.lookAt(0.85, -0.25, wzMid - 0.72);
    moonBeam.userData.noAO = true;
    scene.add(moonBeam);
  }

  // Bảng thông báo ban quản lý treo tường trái (z = -4.25)
  const boardTex = createBulletinBoardTexture(808);
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.88, 1.18), steelMat);
  boardFrame.position.set(-W_HALF + 0.02, 1.54, -4.25);
  boardFrame.castShadow = true;
  const boardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.10, 0.80),
    new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.58 })
  );
  boardFace.rotation.y = Math.PI * 0.5;
  boardFace.position.set(-W_HALF + 0.042, 1.54, -4.25);
  scene.add(boardFrame, boardFace);

  // Xô nhựa lật đổ + nước tràn bóng loáng bên trái (z = -3.28)
  const bucketGroup = new THREE.Group();
  const bucketMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.45, metalness: 0.05 });
  const bucketGeo = new THREE.CylinderGeometry(0.16, 0.12, 0.31, 18, 1, true);
  const bucketShell = new THREE.Mesh(bucketGeo, bucketMat);
  bucketShell.material.side = THREE.DoubleSide;
  const bucketBase = new THREE.Mesh(new THREE.CircleGeometry(0.12, 18), bucketMat);
  bucketBase.rotation.x = Math.PI * 0.5;
  bucketBase.position.y = -0.155;
  const bucketRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 8, 20), bucketMat);
  bucketRim.rotation.x = Math.PI * 0.5;
  bucketRim.position.y = 0.155;
  bucketGroup.add(bucketShell, bucketBase, bucketRim);
  bucketGroup.position.set(-1.14, 0.15, -3.28);
  bucketGroup.rotation.z = Math.PI * 0.52;
  bucketGroup.rotation.y = 0.55;
  scene.add(bucketGroup);

  const spillShape = new THREE.Shape();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const rad = 0.48 + Math.sin(a * 3 + 0.5) * 0.08 + Math.cos(a * 2 - 0.8) * 0.06;
    const px = Math.cos(a) * rad * 1.35;
    const py = Math.sin(a) * rad * 0.85;
    if (i === 0) spillShape.moveTo(px, py);
    else spillShape.lineTo(px, py);
  }
  spillShape.closePath();
  const spillGeo = new THREE.ShapeGeometry(spillShape);
  spillGeo.rotateX(-Math.PI * 0.5);
  const spillMesh = new THREE.Mesh(
    spillGeo,
    new THREE.MeshPhysicalMaterial({
      color: '#1b4965',
      roughness: 0.08,
      metalness: 0.16,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.82,
    })
  );
  spillMesh.position.set(-0.62, 0.008, -3.15);
  spillMesh.userData.noAO = true;
  scene.add(spillMesh);

  // ── 4. MẶT TRỜI/BÃO & ĐÔ THỊ 3D NGOÀI CỬA SỔ + MƯA 3D ──
  const stormSky = isDay ? null : createNightStormSkyDome();
  if (stormSky) {
    stormSky.userData.noAO = true;
    scene.add(stormSky);
  }

  for (let b = 0; b < 7; b++) {
    const facade = createCityFacadeMaps(505 + b * 7, isDay ? 0.10 : 0.28, 2, 4);
    const bw = 2.6 + rand() * 2.2;
    const bh = 10 + rand() * 14;
    const bd = 2.6 + rand() * 2.0;
    const bx = -5.5 - b * 2.4 - rand() * 1.4;
    const bz = 4.0 - b * 2.6;
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      new THREE.MeshStandardMaterial({
        map: facade.map,
        emissiveMap: facade.emissiveMap,
        emissive: '#ffffff',
        emissiveIntensity: isDay ? 0.35 : 0.95,
        roughness: 0.82,
      })
    );
    tower.position.set(bx, bh * 0.5 - 8.5, bz);
    scene.add(tower);
  }

  const rainSys = hasRain
    ? create3DRainSystem({ xMin: -5.8, xMax: -2.0, yMin: -0.5, yMax: 4.5, zMin: -5.0, zMax: 4.0 }, 220, seedNum + 55, '#9ed8f5', 0.44)
    : null;
  if (rainSys) {
    rainSys.object.userData.noAO = true;
    scene.add(rainSys.object);
  }

  // ── 5. TRẦN HÀNH LANG: MÁNG CÁP, ỐNG DẪN, ĐÈN TUÝP TẮT & DÂY ĐIỆN ĐỨT ĐUNG ĐƯA ──
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, CORR_LEN - 0.5), steelMat);
  tray.position.set(0.82, H_CEIL - 0.14, Z_MID);
  scene.add(tray);

  for (const cx of [-0.95, -0.84, 0.58]) {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, CORR_LEN - 0.4, 8),
      cx > 0 ? new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.48 }) : steelMat
    );
    pipe.rotation.x = Math.PI * 0.5;
    pipe.position.set(cx, H_CEIL - 0.10, Z_MID);
    scene.add(pipe);
  }

  const tubeMat = new THREE.MeshStandardMaterial({ color: '#8fa4b5', roughness: 0.35, metalness: 0.12 });
  for (let i = 0; i < 4; i++) {
    const fz = 2.1 - i * 2.4;
    const fix = new THREE.Group();
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 1.18), steelMat);
    const tubeL = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.12, 8), tubeMat);
    tubeL.rotation.x = Math.PI * 0.5;
    tubeL.position.set(-0.045, -0.025, 0);
    const tubeR = tubeL.clone();
    tubeR.position.x = 0.045;
    fix.add(housing, tubeL, tubeR);

    if (i === 2) {
      // Đèn tuýp hỏng bung 1 đầu treo nghiêng
      fix.position.set(0.0, H_CEIL - 0.24, fz);
      fix.rotation.x = -0.26;
      fix.rotation.z = 0.14;
    } else {
      fix.position.set(0.0, H_CEIL - 0.03, fz);
    }
    scene.add(fix);
  }

  // Dây điện trần bị đứt thõng xuống đung đưa theo gió lùa
  const cablePivot = new THREE.Group();
  cablePivot.position.set(-0.42, H_CEIL - 0.05, -2.55);
  const brokenCable = new THREE.Mesh(
    makeTube([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.08, -0.36, 0.12),
      new THREE.Vector3(-0.04, -0.78, 0.04),
      new THREE.Vector3(0.03, -0.98, -0.02),
    ], 0.012, 14, 6),
    wireMat
  );
  const bareTip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.04, 6),
    new THREE.MeshStandardMaterial({ color: '#d47c45', metalness: 0.85, roughness: 0.25 })
  );
  bareTip.position.set(0.03, -0.99, -0.02);
  cablePivot.add(brokenCable, bareTip);
  scene.add(cablePivot);

  // ── 6. TƯỜNG ĐÁY HÀNH LANG + STENCIL 14 + BIỂN EXIT SẮC NÉT + CỬA HÉ MỞ LỘ CẦU THANG BỘ ──
  // Khoét khung cửa thoát hiểm bên phải tường đáy (x = +0.04..+1.16, y = 0..2.18)
  const doorLeftX = 0.04;
  const doorRightX = 1.16;
  const doorTopY = 2.18;

  const addBackBlock = (xA, xB, yA, yB) => {
    const bw = Math.abs(xB - xA);
    const bh = Math.abs(yB - yA);
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.22), wallMat);
    m.position.set((xA + xB) * 0.5, (yA + yB) * 0.5, Z_BACK - 0.11);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  };
  addBackBlock(-W_HALF, doorLeftX, 0, H_CEIL);
  addBackBlock(doorRightX, W_HALF, 0, H_CEIL);
  addBackBlock(doorLeftX, doorRightX, doorTopY, H_CEIL);

  // Stencil tầng 14 · KHU B · THOÁT HIỂM bên trái cửa thoát hiểm
  const stencilTex = createStencilTexture('14', 'KHU B · THOÁT HIỂM', 707);
  const stencilMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshStandardMaterial({
      map: stencilTex,
      transparent: true,
      opacity: 0.88,
      roughness: 0.85,
      depthWrite: false,
    })
  );
  stencilMesh.position.set(-0.78, 1.72, Z_BACK + 0.015);
  stencilMesh.userData.noAO = true;
  scene.add(stencilMesh);

  // Khung thép cửa thoát hiểm & cánh cửa thép chống cháy hé mở ~28° vào trong buồng thang
  const doorMidX = (doorLeftX + doorRightX) * 0.5;
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.06, doorTopY, 0.26), trimDarkMat);
  jambL.position.set(doorLeftX + 0.02, doorTopY * 0.5, Z_BACK - 0.10);
  const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.06, doorTopY, 0.26), trimDarkMat);
  jambR.position.set(doorRightX - 0.02, doorTopY * 0.5, Z_BACK - 0.10);
  const jambTop = new THREE.Mesh(new THREE.BoxGeometry(doorRightX - doorLeftX, 0.06, 0.26), trimDarkMat);
  jambTop.position.set(doorMidX, doorTopY - 0.03, Z_BACK - 0.10);
  scene.add(jambL, jambR, jambTop);

  // Cánh cửa thép thoát hiểm bản lề bên trái, mở hé ~54° vào trong (-Z) để lộ rõ cầu thang & bóng người
  const doorW = doorRightX - doorLeftX - 0.08;
  const fireDoorHinge = new THREE.Group();
  fireDoorHinge.position.set(doorLeftX + 0.05, 0, Z_BACK - 0.06);
  fireDoorHinge.rotation.y = 0.94;

  const fireDoorMat = new THREE.MeshStandardMaterial({ color: '#335266', roughness: 0.48, metalness: 0.42 });
  const leafTop = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.38, 0.055), fireDoorMat);
  leafTop.position.set(doorW * 0.5, 1.94, 0);
  const leafBot = new THREE.Mesh(new THREE.BoxGeometry(doorW, 1.10, 0.055), fireDoorMat);
  leafBot.position.set(doorW * 0.5, 0.55, 0);
  const leafSideL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.66, 0.055), fireDoorMat);
  leafSideL.position.set(0.14, 1.43, 0);
  const leafSideR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.66, 0.055), fireDoorMat);
  leafSideR.position.set(doorW - 0.14, 1.43, 0);
  const viewportGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(doorW - 0.56, 0.62),
    new THREE.MeshPhysicalMaterial({
      color: '#4f1b1b',
      roughness: 0.15,
      transmission: 0.65,
      transparent: true,
      opacity: 0.45,
    })
  );
  viewportGlass.position.set(doorW * 0.5, 1.43, 0);
  viewportGlass.userData.noAO = true;

  // Thanh đẩy thoát hiểm inox ngang cửa
  const crashBar = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.72, 0.05, 0.06), steelMat);
  crashBar.position.set(doorW * 0.5, 1.02, 0.045);
  fireDoorHinge.add(leafTop, leafBot, leafSideL, leafSideR, viewportGlass, crashBar);
  scene.add(fireDoorHinge);

  // Hộp đèn EXIT sắc nét (giữ emissiveIntensity ~1.10 để chữ EXIT không cháy trắng)
  const exitTex = createExitSignTexture();
  const exitHousing = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.11), trimDarkMat);
  exitHousing.position.set(doorMidX, doorTopY + 0.20, Z_BACK - 0.01);
  const exitFaceMat = new THREE.MeshStandardMaterial({
    map: exitTex,
    emissiveMap: exitTex,
    emissive: '#45f5dd',
    emissiveIntensity: 1.08,
    roughness: 0.25,
  });
  const exitFace = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.18), exitFaceMat);
  exitFace.position.set(doorMidX, doorTopY + 0.20, Z_BACK + 0.048);
  scene.add(exitHousing, exitFace);

  const exitLight = new THREE.PointLight('#2dd4bf', 1.35, 4.5, 1.7);
  exitLight.position.set(doorMidX, doorTopY + 0.06, Z_BACK + 0.28);
  scene.add(exitLight);

  // ── 7. BUỒNG CẦU THANG BỘ SAU CỬA HÉ: BẬC THANG BÊ TÔNG + TAY VỊN + ÁNH ĐỎ + BÓNG NGƯỜI ──
  const stairGroup = new THREE.Group();
  const stairBackWall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.2, 0.2), pilasterMat);
  stairBackWall.position.set(0.65, 0.7, Z_BACK - 2.95);
  const stairSideL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.2, 3.0), pilasterMat);
  stairSideL.position.set(-0.45, 0.7, Z_BACK - 1.5);
  const stairSideR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.2, 3.0), pilasterMat);
  stairSideR.position.set(1.52, 0.7, Z_BACK - 1.5);
  const stairCeil = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 3.0), pilasterMat);
  stairCeil.position.set(0.65, H_CEIL - 0.1, Z_BACK - 1.5);
  const landing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 1.45), pilasterMat);
  landing.position.set(0.05, -0.08, Z_BACK - 0.72);
  stairGroup.add(landing);

  // 7 bậc cầu thang đi xuống cắt ngang tầm nhìn (từ trái sang phải) để thấy rõ bậc thang + nẹp vàng + tay vịn qua khe cửa
  const nosingMat = new THREE.MeshStandardMaterial({ color: '#e5a319', roughness: 0.50 });
  for (let s = 0; s < 7; s++) {
    const sx = 0.52 + s * 0.175;
    const sy = -0.10 - s * 0.145;
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.16, 1.55), wallMat);
    step.position.set(sx, sy, Z_BACK - 0.92);
    step.receiveShadow = true;
    const nosing = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 1.50), nosingMat);
    nosing.position.set(sx + 0.085, sy + 0.082, Z_BACK - 0.92);
    stairGroup.add(step, nosing);
  }

  // Tay vịn inox dốc xuống dọc theo bậc thang (nhìn rõ chéo qua khe cửa)
  const railGeo = makeTube([
    new THREE.Vector3(0.45, 0.86, Z_BACK - 0.38),
    new THREE.Vector3(1.52, -0.12, Z_BACK - 0.38),
  ], 0.022, 12, 8);
  stairGroup.add(new THREE.Mesh(railGeo, steelMat));
  for (const [px, py] of [[0.52, 0.42], [0.95, 0.02], [1.38, -0.38]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.84, 8), steelMat);
    post.position.set(px, py, Z_BACK - 0.38);
    stairGroup.add(post);
  }

  // Hộp đèn báo khẩn cấp gắn tường phải buồng thang + ánh đỏ hắt bậc thang & sàn
  const cageBase = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.14), trimDarkMat);
  cageBase.position.set(1.42, 1.88, Z_BACK - 1.95);
  const redBulk = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.14, 0.10),
    new THREE.MeshStandardMaterial({ color: '#fca5a5', emissive: '#ef4444', emissiveIntensity: 1.45 })
  );
  redBulk.position.set(1.38, 1.88, Z_BACK - 1.95);
  stairGroup.add(cageBase, redBulk);

  const stairCrimsonLight = new THREE.PointLight('#ef4444', 5.2, 8.5, 1.4);
  stairCrimsonLight.position.set(0.95, 1.48, Z_BACK - 1.15);
  stairCrimsonLight.castShadow = true;
  const stairStepFill = new THREE.PointLight('#ff6b6b', 2.85, 5.5, 1.4);
  stairStepFill.position.set(0.75, 0.65, Z_BACK - 0.55);
  stairGroup.add(stairCrimsonLight, stairStepFill);

  // Bóng người rình rập đứng trên bậc cầu thang nhìn ngược ra khe cửa
  const lurking = createDangerShadow3D({
    pos: [0.92, -0.46, Z_BACK - 1.32],
    rotY: -0.28,
    eyeColor: '#bae6fd',
    scale: 1.02,
  });
  stairGroup.add(lurking.group);
  scene.add(stairGroup);

  // ── 8. HỆ THỐNG CHIẾU SÁNG KIỂM SOÁT CHẶT (KHÔNG CHÁY TRẮNG) ──
  const hemi = new THREE.HemisphereLight(isDay ? '#9ecbe0' : '#538bb0', '#0d1a24', isDay ? 0.95 : 0.56);
  scene.add(hemi);

  // Ánh trăng / bão xiên từ cửa sổ bên trái chiếu ngang hành lang & tường cửa căn hộ
  const moonKey = new THREE.DirectionalLight(isDay ? '#e0f2fe' : '#7dd3fc', isDay ? 1.85 : 1.35);
  moonKey.position.set(-5.8, 3.2, 0.8);
  moonKey.castShadow = true;
  moonKey.shadow.mapSize.set(1024, 1024);
  moonKey.shadow.camera.near = 0.5;
  moonKey.shadow.camera.far = 18;
  moonKey.shadow.camera.left = -8;
  moonKey.shadow.camera.right = 8;
  moonKey.shadow.camera.top = 5;
  moonKey.shadow.camera.bottom = -4;
  moonKey.shadow.bias = -0.001;
  scene.add(moonKey);

  // Ánh phụ mềm giúp dãy cửa căn hộ 1401-1403, cửa sắt xếp, bảng thông báo & tủ điện nổi khối rõ ràng
  const heroBounce = new THREE.PointLight('#ffdca8', isDay ? 1.1 : 0.85, 8.5, 1.4);
  heroBounce.position.set(0.25, 2.25, 2.35);
  const corridorMoonBounce = new THREE.PointLight('#64a5cc', isDay ? 0.8 : 0.92, 11.5, 1.3);
  corridorMoonBounce.position.set(-0.15, 2.35, -1.65);
  scene.add(heroBounce, corridorMoonBounce);

  // Chớp sét ngoài cửa sổ
  const lightningLight = new THREE.DirectionalLight('#d8f3ff', 0);
  lightningLight.position.set(-7.5, 3.8, -0.5);
  scene.add(lightningLight);

  enableShadows(scene);
  // Tắt bóng đổ trên nón thể tích & mưa/vũng nước
  spillMesh.castShadow = false;
  if (rainSys) rainSys.object.castShadow = false;

  return {
    defaultCam: {
      pos: [0.16, 1.48, 4.35],
      lookAt: [-0.08, 1.24, -4.60],
      fov: 46,
    },
    defaultHero: {
      x: -0.84,
      z: 1.65,
      rotY: 2.74,
      pose: 'stand_alert',
      expr: 'sweat',
      hold: 'flashlight',
      beam: true,
      beamLen: 8.2,
      beamRadius: 1.15,
      beamOpacity: 0.24,
    },
    postfx: {
      exposure: 1.04,
      bloomStrength: 0.22,
      bloomThreshold: 1.15,
      vig: 0.38,
      grain: 0.020,
      envIntensity: isDay ? 0.20 : 0.12,
      letterbox: 0.039,
      tintShadow: '#071826',
      tintHigh: '#ffebd0',
    },
    pins: {
      exit_door: [doorMidX, 1.45, Z_BACK],
      exit_sign: [doorMidX, doorTopY + 0.20, Z_BACK],
      fire_cabinet: [W_HALF - 0.15, 1.24, -6.12],
      stair_shadow: [0.84, 1.05, Z_BACK - 1.38],
      bulletin_board: [-W_HALF + 0.08, 1.54, -4.25],
      hero_spot: [-0.84, 1.42, 1.65],
    },
    update(t = 0, tl = 0) {
      if (rainSys) rainSys.update(tl);
      lurking.update(tl);

      // Dây điện trần bị đứt đung đưa nhẹ trong gió bão
      cablePivot.rotation.z = Math.sin(tl * 1.9) * 0.06;
      cablePivot.rotation.x = Math.cos(tl * 1.35) * 0.04;

      // Nhịp sáng biển EXIT & đèn đỏ buồng cầu thang
      const exitPulse = 0.94 + 0.08 * Math.sin(tl * 3.1);
      exitFaceMat.emissiveIntensity = 1.08 * exitPulse;
      exitLight.intensity = 1.30 * exitPulse;

      const redPulse = 0.90 + 0.18 * Math.sin(tl * 4.4);
      stairCrimsonLight.intensity = 4.2 * redPulse;

      // Chớp sét đồng bộ qua cửa sổ
      const flash = hasLightning ? deterministicLightning(tl, 8.4, 0.9) : 0;
      lightningLight.intensity = flash * 2.8;
      if (stormSky?.material?.uniforms) {
        stormSky.material.uniforms.uLightning.value = flash;
        stormSky.material.uniforms.uTime.value = t;
      }
    },
  };
}

SET_3D.corridor_blackout = buildCorridorBlackout;
