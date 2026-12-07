// Bối cảnh 3D Phố nhà ống Việt Nam ngập lụt mưa bão (flooded_street — hỗ trợ day / dusk / night)
import * as THREE from 'three';
import { SET_3D, hash, rng, clamp, lerp } from '../../core/ctx.js';
import {
  createConcreteMaps,
  createCorrugatedMetalMaps,
  createBrushedMetalMaps,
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
  createStreetPoleVN,
  createACUnit3D,
  createCar3D,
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

function makeTube(points, radius, tSegs = 14, rSegs = 6) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.45);
  return new THREE.TubeGeometry(curve, tSegs, radius, rSegs, false);
}

function makeVerticalSignTex(line1, line2, bgHex, fgHex, accentHex) {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 384;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 384);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 118, 374);

  ctx.fillStyle = accentHex;
  ctx.fillRect(14, 18, 100, 36);
  ctx.fillStyle = '#091017';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 18px InterVN, Arial, sans-serif';
  ctx.fillText(line2, 64, 36);

  // Chữ xếp dọc theo biển hiệu nhà ống VN
  const chars = [...String(line1)];
  ctx.fillStyle = fgHex;
  ctx.font = '900 28px InterVN, Arial, sans-serif';
  const startY = 86;
  const stepY = Math.min(34, 270 / Math.max(1, chars.length));
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], 64, startY + i * stepY);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: false };
  return tex;
}

function makeRoadSignTex() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(128, 128, 116, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(46, 108, 164, 40);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: false };
  return tex;
}

function makeMistTex() {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 10, S * 0.5, S * 0.5, S * 0.48);
  g.addColorStop(0, 'rgba(186,230,253,0.34)');
  g.addColorStop(0.55, 'rgba(148,197,225,0.14)');
  g.addColorStop(1, 'rgba(148,197,225,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: false };
  return tex;
}

function buildMotorbike3D(paintHex = '#b91c1c') {
  const bike = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    roughness: 0.28,
    metalness: 0.35,
    clearcoat: 0.78,
  });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#e2dcd0', roughness: 0.48 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#141c24', roughness: 0.76 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.86, roughness: 0.24 });

  // 2 bánh xe máy có vành & nan hoa
  for (const wz of [-0.54, 0.54]) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.048, 10, 22), darkMat);
    tire.rotation.y = Math.PI * 0.5;
    tire.position.set(0, 0.28, wz);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 10), chromeMat);
    hub.rotation.z = Math.PI * 0.5;
    hub.position.set(0, 0.28, wz);
    bike.add(tire, hub);
    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.42, 0.015), chromeMat);
      spoke.rotation.x = (s * Math.PI) / 4;
      spoke.position.set(0, 0.28, wz);
      bike.add(spoke);
    }
  }

  // Khung sườn xe số & yếm trước VN bo cong gọn gàng
  const frameBody = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.88), bodyMat);
  frameBody.position.set(0, 0.52, -0.06);
  const apronGeo = new THREE.CylinderGeometry(0.14, 0.21, 0.48, 12, 1, false, -Math.PI * 0.45, Math.PI * 0.9);
  const apron = new THREE.Mesh(apronGeo, new THREE.MeshStandardMaterial({ color: '#b8b2a6', roughness: 0.55 }));
  apron.position.set(0, 0.56, 0.31);
  apron.rotation.x = -0.26;
  const frontFender = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 14, 1, true, -0.5, 1.4), bodyMat);
  frontFender.rotation.z = Math.PI * 0.5;
  frontFender.position.set(0, 0.31, 0.54);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.10, 0.66), darkMat);
  seat.position.set(0, 0.71, -0.14);
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.66, 8), chromeMat);
  fork.position.set(0, 0.62, 0.44);
  fork.rotation.x = 0.28;
  const headCowl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.18), bodyMat);
  headCowl.position.set(0, 0.94, 0.35);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 8), darkMat);
  handle.rotation.z = Math.PI * 0.5;
  handle.position.set(0, 0.96, 0.32);
  const headlight = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.08, 0.04),
    new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#fde047', emissiveIntensity: 0.45 })
  );
  headlight.position.set(0, 0.93, 0.44);
  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.62, 10), chromeMat);
  muffler.rotation.x = Math.PI * 0.5;
  muffler.position.set(0.15, 0.34, -0.34);

  bike.add(frameBody, apron, frontFender, seat, fork, headCowl, handle, headlight, muffler);
  enableShadows(bike);
  return bike;
}

function buildTubeHouseVN({
  x,
  z,
  sideSign,
  width,
  depth,
  floors,
  wallHex,
  signInfo,
  seed,
  isDay,
  isDusk,
  maiTonMat,
  shutterMat,
  ironMat,
  acUnits,
}) {
  const rand = rng(hash(`nha_ong:${seed}`));
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const floorH = 3.15;
  const totalH = floors * floorH + 0.55;
  const conc = createConcreteMaps(wallHex, 2, floors, seed);
  const plasterMat = new THREE.MeshStandardMaterial({
    map: conc.map,
    bumpMap: conc.bumpMap,
    bumpScale: 0.014,
    roughnessMap: conc.roughnessMap,
    roughness: 0.86,
    metalness: 0.04,
  });
  const slabMat = new THREE.MeshStandardMaterial({ color: isDay ? '#627687' : '#2a3b4a', roughness: 0.85 });

  // Khối thân nhà ống hẹp & cao
  const body = new THREE.Mesh(new THREE.BoxGeometry(depth, totalH, width), plasterMat);
  body.position.y = totalH * 0.5;
  g.add(body);

  // Gờ đỉnh tum mái
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(depth + 0.14, 0.34, width + 0.08), slabMat);
  parapet.position.y = totalH + 0.17;
  g.add(parapet);

  const faceX = sideSign * (depth * 0.5);

  // Tầng trệt: cửa cuốn tôn sóng + mái hiên tôn nghiêng (mái tôn)
  const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.35, width * 0.76), shutterMat);
  shutter.position.set(faceX + sideSign * 0.02, 1.38, 0);
  g.add(shutter);

  const awningPivot = new THREE.Group();
  awningPivot.position.set(faceX + sideSign * 0.68, 2.86, 0);
  awningPivot.rotation.z = sideSign * -0.26;
  const awningMesh = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.035, width - 0.10), maiTonMat);
  awningPivot.add(awningMesh);
  g.add(awningPivot);

  for (const sz of [-width * 0.38, width * 0.38]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 0.03), ironMat);
    strut.position.set(faceX + sideSign * 0.55, 2.66, sz);
    strut.rotation.z = sideSign * 0.24;
    g.add(strut);
  }

  // Các tầng lầu trên: cửa sổ sáng/tối + ban công nhô + chuồng cọp sắt + cục nóng AC
  for (let fl = 1; fl < floors; fl++) {
    const fy = fl * floorH;
    const balSlab = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, width * 0.72), slabMat);
    balSlab.position.set(faceX + sideSign * 0.36, fy + 0.06, 0);
    g.add(balSlab);

    const litWin = rand() < (isDay ? 0.16 : isDusk ? 0.36 : 0.45);
    const winMat = new THREE.MeshStandardMaterial({
      color: litWin ? '#fde68a' : '#0f1c28',
      emissive: litWin ? '#f59e0b' : '#0c1b28',
      emissiveIntensity: litWin ? (isDay ? 0.35 : 0.95) : 0.15,
      roughness: 0.22,
    });
    const winDoor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.85, width * 0.46), winMat);
    winDoor.position.set(faceX + sideSign * 0.02, fy + 1.12, -width * 0.08);
    g.add(winDoor);

    // Chuồng cọp sắt hộp bao quanh ban công (thanh đứng + thanh ngang)
    const cageOutX = faceX + sideSign * 0.72;
    const cageH = fl === 1 ? 1.48 : 1.15;
    const cageSpan = width * 0.70;
    for (let b = 0; b <= 5; b++) {
      const bz = lerp(-cageSpan * 0.5, cageSpan * 0.5, b / 5);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.025, cageH, 0.025), ironMat);
      bar.position.set(cageOutX, fy + 0.12 + cageH * 0.5, bz);
      g.add(bar);
    }
    for (const ry of [0.55, 1.02, cageH]) {
      if (ry > cageH + 0.02) continue;
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, cageSpan), ironMat);
      hBar.position.set(cageOutX, fy + 0.12 + ry, 0);
      g.add(hBar);
    }
    for (const sz of [-cageSpan * 0.5, cageSpan * 0.5]) {
      const sideBar = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.028, 0.028), ironMat);
      sideBar.position.set(faceX + sideSign * 0.36, fy + 0.12 + cageH, sz);
      g.add(sideBar);
    }

    // Cục nóng AC gắn cạnh ban công tầng 2 hoặc 3
    if (fl === 1 || (fl === 2 && rand() > 0.4)) {
      const ac = createACUnit3D({
        pos: [faceX + sideSign * 0.24, fy + 0.65, width * 0.32],
        rotY: sideSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        scale: 0.68,
        speed: 3.4 + rand() * 2.2,
      });
      g.add(ac.group);
      acUnits.push(ac);
    }
  }

  // Bảng hiệu hộp đèn đứng đặc trưng phố VN
  if (signInfo) {
    const signTex = makeVerticalSignTex(signInfo.t1, signInfo.t2, signInfo.bg, signInfo.fg, signInfo.acc);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: '#ffffff',
      emissiveIntensity: isDay ? 0.14 : isDusk ? 0.55 : 0.78,
      roughness: 0.34,
    });
    const signBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.05, 0.14), signMat);
    signBox.position.set(faceX + sideSign * 0.52, 4.15, -width * 0.34);
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.05), ironMat);
    bracket.position.set(faceX + sideSign * 0.20, 4.15, -width * 0.34);
    g.add(signBox, bracket);
  }

  enableShadows(g);
  return g;
}

export function buildFloodedStreet(scene, bg = {}) {
  const time = bg.time || 'day';
  const isDay = time === 'day';
  const isDusk = time === 'dusk';
  const isNight = !isDay && !isDusk;
  const hasRain = bg.rain !== false;
  const seedStr = String(bg.seed ?? 'street_default');
  const seedNum = hash(`flooded_street:${seedStr}`) % 100000;
  const rand = rng(hash(`flooded_street_rng:${seedStr}`));

  const fogCol = isDay ? '#92abbc' : isDusk ? '#4a5568' : '#0b1928';
  scene.background = new THREE.Color(fogCol);
  scene.fog = new THREE.FogExp2(fogCol, isDay ? 0.014 : isDusk ? 0.018 : 0.021);

  const sunDir = new THREE.Vector3(-0.56, 0.58, -0.59).normalize();
  const skyDome = isNight ? createNightStormSkyDome() : createFirewatchSkyDome(sunDir);
  if (!isNight && isDusk && skyDome.material?.uniforms) {
    skyDome.material.uniforms.uTop.value.set('#142538');
    skyDome.material.uniforms.uMid.value.set('#3e556e');
    skyDome.material.uniforms.uHorizon.value.set('#d9884c');
  }
  skyDome.userData.noAO = true;
  scene.add(skyDome);

  const WATER_Y = 0.34;
  const ROAD_W = 12.2;
  const STREET_LEN = 46;
  const Z_MID = -13.0;

  const roadConc = createConcreteMaps(isDay ? '#354552' : '#18242e', 5, 14, seedNum + 19);
  const curbConc = createConcreteMaps(isDay ? '#5e6f7d' : '#2c3c4a', 3, 12, seedNum + 31);
  const corrMaps = createCorrugatedMetalMaps(isDay ? '#3d586c' : '#243747', 2, 1, seedNum + 47);
  const shutterMaps = createCorrugatedMetalMaps(isDay ? '#566875' : '#2d3b47', 2, 2, seedNum + 53);

  const roadMat = new THREE.MeshStandardMaterial({
    map: roadConc.map,
    bumpMap: roadConc.bumpMap,
    bumpScale: 0.014,
    roughness: 0.85,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    map: curbConc.map,
    bumpMap: curbConc.bumpMap,
    bumpScale: 0.012,
    roughness: 0.86,
  });
  const maiTonMat = new THREE.MeshStandardMaterial({
    map: corrMaps.map,
    bumpMap: corrMaps.bumpMap,
    bumpScale: 0.025,
    roughnessMap: corrMaps.roughnessMap,
    roughness: 0.45,
    metalness: 0.62,
    side: THREE.DoubleSide,
  });
  const shutterMat = new THREE.MeshStandardMaterial({
    map: shutterMaps.map,
    bumpMap: shutterMaps.bumpMap,
    bumpScale: 0.02,
    roughness: 0.52,
    metalness: 0.55,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: isDay ? '#263440' : '#141e27', roughness: 0.52, metalness: 0.62 });
  const wireMat = new THREE.MeshStandardMaterial({ color: '#0b1218', roughness: 0.76 });

  // ── 1. LÒNG ĐƯỜNG NHỰA NGẬP & VỈA HÈ HAI BÊN ──
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, STREET_LEN), roadMat);
  asphalt.rotation.x = -Math.PI * 0.5;
  asphalt.position.set(0, 0, Z_MID);
  asphalt.receiveShadow = true;
  scene.add(asphalt);

  for (const sx of [-1, 1]) {
    const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, STREET_LEN), curbMat);
    sidewalk.position.set(sx * 4.45, 0.12, Z_MID);
    sidewalk.receiveShadow = true;
    scene.add(sidewalk);
  }
  // Bậc thềm & bao cát chống ngập ở vỉa hè phải nơi Hero đứng quan sát (y = 0.36)
  const heroPad = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.36, 2.2), curbMat);
  heroPad.position.set(1.65, 0.18, 1.95);
  heroPad.receiveShadow = true;
  scene.add(heroPad);
  const sandbagMat = new THREE.MeshStandardMaterial({ color: '#78664e', roughness: 0.90 });
  for (let sb = 0; sb < 3; sb++) {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.42), sandbagMat);
    bag.scale.set(1, 0.85, 1);
    bag.position.set(0.84, 0.38, 1.45 + sb * 0.46);
    bag.rotation.y = (sb - 1) * 0.14;
    bag.castShadow = true;
    bag.receiveShadow = true;
    scene.add(bag);
  }

  // ── 2. HAI DÃY NHÀ ỐNG 3–4 TẦNG ĐẶC TRƯNG VIỆT NAM ──
  const acUnits = [];
  const leftSigns = [
    { t1: 'TẠP HÓA', t2: '24H', bg: '#16354a', fg: '#f8fafc', acc: '#F4B41A' },
    { t1: 'NHÀ THUỐC', t2: 'GPP', bg: '#0f3d33', fg: '#f8fafc', acc: '#2DD4BF' },
    { t1: 'CƠM TẤM', t2: 'SÀI GÒN', bg: '#5e1d18', fg: '#fef08a', acc: '#F4B41A' },
    null,
    { t1: 'SỬA XE', t2: 'HONDA', bg: '#1e293b', fg: '#f8fafc', acc: '#ef4444' },
    null,
  ];
  const rightSigns = [
    { t1: 'CÀ PHÊ', t2: 'MANG ĐI', bg: '#3b2416', fg: '#fef3c7', acc: '#F4B41A' },
    null,
    { t1: 'ĐIỆN LẠNH', t2: 'BẢO TRÌ', bg: '#13314a', fg: '#e0f2fe', acc: '#38BDF8' },
    { t1: 'TIỆM BÁNH', t2: 'NÓNG', bg: '#5a2e16', fg: '#fef3c7', acc: '#f59e0b' },
    null,
    null,
  ];
  const housePalette = isDay
    ? ['#6f8796', '#8a8678', '#5e7a8c', '#8c695a', '#647d7a', '#7c8b96']
    : isDusk
      ? ['#435766', '#54534d', '#384c5c', '#59423a', '#3d5150', '#4b5863']
      : ['#233544', '#2c3944', '#1d2d3a', '#332928', '#223338', '#253440'];

  for (let side = 0; side < 2; side++) {
    const sx = side === 0 ? -1 : 1;
    let curZ = 4.4;
    const signs = side === 0 ? leftSigns : rightSigns;
    for (let i = 0; i < 6; i++) {
      const hw = 3.5 + (i % 3) * 0.45;
      const hd = 4.6;
      const centerZ = curZ - hw * 0.5;
      curZ -= hw + 0.08;
      const floors = 3 + ((i + side) % 2);
      const wallHex = housePalette[(i + side * 2) % housePalette.length];
      const house = buildTubeHouseVN({
        x: sx * (3.65 + hd * 0.5),
        z: centerZ,
        sideSign: -sx,
        width: hw,
        depth: hd,
        floors,
        wallHex,
        signInfo: signs[i],
        seed: seedNum + side * 100 + i * 17,
        isDay,
        isDusk,
        maiTonMat,
        shutterMat,
        ironMat,
        acUnits,
      });
      scene.add(house);
    }
  }

  // Cụm nhà cao tầng mờ xa cuối đại lộ ngập (thấp thoáng để lộ bầu trời giông/nắng phía trên)
  for (let b = 0; b < 5; b++) {
    const facade = createCityFacadeMaps(seedNum + 300 + b * 11, isDay ? 0.08 : 0.18, 1, 2);
    const th = 10 + rand() * 8;
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(4.4 + rand() * 2.5, th, 4.5),
      new THREE.MeshStandardMaterial({
        color: isDay ? '#5b7688' : '#182836',
        map: facade.map,
        emissiveMap: facade.emissiveMap,
        emissive: '#ffe099',
        emissiveIntensity: isDay ? 0.20 : 0.42,
        roughness: 0.86,
      })
    );
    tower.position.set(-9.5 + b * 4.8, th * 0.5 - 1.5, -44 - (b % 2) * 5.0);
    scene.add(tower);
  }

  // ── 3. CỘT ĐIỆN BÊ TÔNG VN + BÓ DÂY ĐIỆN CHẰNG CHỊT VÕNG NGANG PHỐ ──
  const poleConfigs = [
    { x: -3.28, z: 1.15, rotY: Math.PI * 0.5, span: 11.2 },
    { x: -3.28, z: -10.2, rotY: Math.PI * 0.5, span: 11.5 },
    { x: 3.28, z: -4.2, rotY: -Math.PI * 0.5, span: 11.2 },
    { x: 3.28, z: -15.8, rotY: -Math.PI * 0.5, span: 11.5 },
  ];
  const streetLampLights = [];
  for (let i = 0; i < poleConfigs.length; i++) {
    const pc = poleConfigs[i];
    const pole = createStreetPoleVN({
      pos: [pc.x, 0.24, pc.z],
      rotY: pc.rotY,
      wireSpan: pc.span,
      lit: !isDay,
      seed: seedNum + 400 + i * 19,
    });
    scene.add(pole.group);

    if (!isDay && i < 3) {
      const lampLight = new THREE.PointLight('#ffd080', isDusk ? 2.4 : 3.2, 11.5, 1.5);
      lampLight.position.set(pc.x + (pc.x < 0 ? 1.15 : -1.15), 4.85, pc.z);
      scene.add(lampLight);
      streetLampLights.push(lampLight);
    }
  }

  // Mạng nhện dây điện võng chằng chịt bắc ngang đường phố VN
  for (let w = 0; w < 6; w++) {
    const wz = 0.8 - w * 2.6;
    const wy = 4.65 + (w % 3) * 0.28;
    const sag = 0.55 + (w % 2) * 0.35;
    const crossCable = new THREE.Mesh(
      makeTube([
        new THREE.Vector3(-3.3, wy, wz),
        new THREE.Vector3(-1.1, wy - sag * 0.85, wz - 0.35),
        new THREE.Vector3(1.2, wy - sag, wz + 0.25),
        new THREE.Vector3(3.3, wy + 0.08, wz - 0.5),
      ], 0.011, 16, 6),
      wireMat
    );
    scene.add(crossCable);
  }
  // Bó dây cáp viễn thông chạy dọc dưới xà trụ bên trái & 1 sợi đứt đung đưa
  const sagCablePivot = new THREE.Group();
  sagCablePivot.position.set(-3.18, 4.45, -1.8);
  const snappedWire = new THREE.Mesh(
    makeTube([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.35, -0.95, 0.15),
      new THREE.Vector3(0.55, -1.95, -0.08),
    ], 0.010, 12, 6),
    wireMat
  );
  sagCablePivot.add(snappedWire);
  scene.add(sagCablePivot);

  // ── 4. XE MÁY NGẬP NỬA BÁNH, BIỂN BÁO GIAO THÔNG & XE Ô TÔ KẸT GIỮA PHỐ ──
  const motorbike = buildMotorbike3D('#b91c1c');
  motorbike.position.set(-1.55, 0.16, 0.35);
  motorbike.rotation.order = 'YXZ';
  motorbike.rotation.y = 0.58;
  motorbike.rotation.z = 0.62;
  scene.add(motorbike);

  // Biển báo giao thông VN nghiêng trong nước bên phải
  const roadSignGroup = new THREE.Group();
  roadSignGroup.position.set(2.55, 0.16, -2.05);
  roadSignGroup.rotation.z = 0.18;
  roadSignGroup.rotation.x = 0.08;
  const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 2.25, 10), new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.6, roughness: 0.4 }));
  signPole.position.y = 1.12;
  const signDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 24),
    new THREE.MeshStandardMaterial({ map: makeRoadSignTex(), roughness: 0.42, side: THREE.DoubleSide })
  );
  signDisc.position.set(0, 2.05, 0.04);
  roadSignGroup.add(signPole, signDisc);
  enableShadows(roadSignGroup);
  scene.add(roadSignGroup);

  // Ô tô chết máy ngập nước phía trung cảnh
  const stalledCar = createCar3D({
    color: '#3e5466',
    pos: [-1.45, 0.04, -9.2],
    rotY: 0.18,
    plate: '51G-774.12',
    taillights: !isDay,
  });
  scene.add(stalledCar.group);

  // Thùng nhựa giao hàng xanh nổi bập bềnh trên dòng nước ngập
  const foamBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.22, 0.34),
    new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.62 })
  );
  foamBox.position.set(-0.35, WATER_Y + 0.04, -3.2);
  foamBox.rotation.y = 0.42;
  foamBox.castShadow = true;
  scene.add(foamBox);

  // ── 5. MẶT NƯỚC NGẬP GỢN SÓNG ÊM MƯỢT (KHÔNG CHÓI LÓA) + SƯƠNG MÙ + MƯA RÀO 3D ──
  const floodGeo = new THREE.PlaneGeometry(ROAD_W, STREET_LEN, 32, 48);
  floodGeo.rotateX(-Math.PI * 0.5);
  const floodBaseY = new Float32Array(floodGeo.attributes.position.count);
  const fPos = floodGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) floodBaseY[i] = fPos.getY(i);

  const floodMat = new THREE.MeshPhysicalMaterial({
    color: isDay ? '#2e5568' : isDusk ? '#1f3b4d' : '#102736',
    roughness: 0.28,
    metalness: 0.14,
    clearcoat: 0.32,
    clearcoatRoughness: 0.32,
    transparent: true,
    opacity: 0.84,
  });
  const floodWater = new THREE.Mesh(floodGeo, floodMat);
  floodWater.position.set(0, WATER_Y, Z_MID);
  floodWater.userData.noAO = true;
  scene.add(floodWater);

  // Sương mù mỏng trôi là là trên mặt phố ngập
  const mistMat = new THREE.MeshBasicMaterial({
    map: makeMistTex(),
    transparent: true,
    opacity: isDay ? 0.22 : 0.28,
    depthWrite: false,
  });
  const mistPlanes = [];
  for (let m = 0; m < 4; m++) {
    const mp = new THREE.Mesh(new THREE.PlaneGeometry(8.0, 3.2), mistMat);
    mp.position.set((rand() - 0.5) * 1.6, 0.95, -4.5 - m * 5.2);
    mp.userData.noAO = true;
    scene.add(mp);
    mistPlanes.push({ mesh: mp, baseX: mp.position.x, phase: m * 1.3 });
  }

  const rainSys = hasRain
    ? create3DRainSystem({ xMin: -5.0, xMax: 5.0, yMin: WATER_Y, yMax: 9.5, zMin: -18.0, zMax: 5.5 }, 280, seedNum + 89, '#bae6fd', isDay ? 0.36 : 0.46)
    : null;
  if (rainSys) {
    rainSys.object.userData.noAO = true;
    scene.add(rainSys.object);
  }

  // Tia sáng xiên qua khe hở giữa hai dãy mái nhà ống (khi ban ngày/chiều)
  if (!isNight) {
    const shaft = createVolumetricConeMesh(14.5, 2.8, isDay ? '#ffe2a8' : '#f7b267', isDay ? 0.07 : 0.055);
    shaft.position.set(5.2, 8.8, -8.5);
    shaft.lookAt(-1.4, WATER_Y, -3.5);
    shaft.userData.noAO = true;
    scene.add(shaft);
  }

  // ── 6. HỆ THỐNG CHIẾU SÁNG ĐIỆN ẢNH CHO CẢ DAY / DUSK / NIGHT ──
  const hemi = new THREE.HemisphereLight(
    isDay ? '#9ecbe3' : isDusk ? '#7992ad' : '#4e7ea3',
    isDay ? '#354b59' : '#132433',
    isDay ? 0.98 : isDusk ? 0.72 : 0.60
  );
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(
    isDay ? '#ffdfb0' : isDusk ? '#f5a962' : '#85c4eb',
    isDay ? 1.72 : isDusk ? 1.35 : 1.05
  );
  keyLight.position.copy(sunDir).multiplyScalar(28);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 64;
  keyLight.shadow.camera.left = -14;
  keyLight.shadow.camera.right = 14;
  keyLight.shadow.camera.top = 14;
  keyLight.shadow.camera.bottom = -8;
  keyLight.shadow.bias = -0.001;
  scene.add(keyLight);

  const streetFill = new THREE.DirectionalLight(isDay ? '#cfe8f5' : '#6ea4c9', isDay ? 0.75 : 0.56);
  streetFill.position.set(-4.5, 4.5, 9.5);
  scene.add(streetFill);

  const lightningLight = new THREE.DirectionalLight('#d8f3ff', 0);
  lightningLight.position.set(-8, 14, -14);
  scene.add(lightningLight);

  return {
    defaultCam: {
      pos: [-0.82, 1.62, 5.65],
      lookAt: [0.08, 1.52, -7.8],
      fov: 48,
    },
    defaultHero: {
      x: 1.52,
      y: 0.36,
      z: 1.88,
      rotY: -2.60,
      pose: isDay ? 'lookout_radio' : 'stand_alert',
      expr: 'determined',
      hold: isDay ? 'radio' : 'flashlight',
      beam: !isDay,
      beamLen: 8.5,
      beamRadius: 1.15,
      beamOpacity: 0.22,
    },
    postfx: {
      exposure: isDay ? 0.96 : isDusk ? 0.98 : 1.02,
      bloomStrength: 0.18,
      bloomThreshold: 1.18,
      vig: isDay ? 0.30 : 0.38,
      grain: 0.018,
      envIntensity: isDay ? 0.24 : isDusk ? 0.17 : 0.12,
      letterbox: 0.039,
      tintShadow: isDay ? '#142738' : '#081724',
      tintHigh: '#ffdfb0',
    },
    pins: {
      motorbike: [-1.55, 0.62, 0.35],
      road_sign: [2.55, 2.05, -2.05],
      utility_pole: [-3.28, 3.20, 1.15],
      hero_spot: [1.52, 1.65, 1.88],
      flood_mid: [0.0, WATER_Y + 0.1, -6.0],
    },
    update(t = 0, tl = 0) {
      for (const ac of acUnits) ac.update(tl);
      if (rainSys) rainSys.update(tl);

      sagCablePivot.rotation.z = Math.sin(tl * 2.2) * 0.07;
      sagCablePivot.rotation.x = Math.cos(tl * 1.5) * 0.04;
      foamBox.position.y = WATER_Y + 0.03 + Math.sin(tl * 2.6) * 0.02;
      foamBox.rotation.z = Math.sin(tl * 2.1) * 0.05;

      // Sóng lăn tăn gợn êm trên mặt nước đường ngập
      const fp = floodGeo.attributes.position;
      for (let i = 0; i < fp.count; i++) {
        const fx = fp.getX(i);
        const fz = fp.getZ(i);
        const rip = Math.sin(fx * 2.2 + tl * 2.4) * 0.008 + Math.cos(fz * 1.7 - tl * 2.0) * 0.008;
        fp.setY(i, floodBaseY[i] + rip);
      }
      fp.needsUpdate = true;
      floodGeo.computeVertexNormals();

      for (const mp of mistPlanes) {
        mp.mesh.position.x = mp.baseX + Math.sin(tl * 0.45 + mp.phase) * 0.55;
      }

      if (isNight) {
        const flash = deterministicLightning(tl, 8.8, 1.1);
        lightningLight.intensity = flash * 2.8;
        if (skyDome.material?.uniforms) {
          skyDome.material.uniforms.uLightning.value = flash;
          skyDome.material.uniforms.uTime.value = t;
        }
      }
    },
  };
}

SET_3D.flooded_street = buildFloodedStreet;
