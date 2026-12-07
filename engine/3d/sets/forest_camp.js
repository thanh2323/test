// Bối cảnh 3D Trại rừng thông cao nguyên đêm trăng sáng (forest_camp)
import * as THREE from 'three';
import { SET_3D, hash, rng, clamp, lerp } from '../../core/ctx.js';
import {
  createConcreteMaps,
  createWoodBarkMaps,
} from '../pbr_textures.js';
import {
  createFirewatchSkyDome,
  createVolumetricConeMesh,
  create3DEmbers,
  create3DRainSystem,
} from '../materials_and_fx.js';
import {
  createCampfire3D,
  createTent3D,
  createSurvivalCrate3D,
  createWaterJugs3D,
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

function makeTerrainNoise(seedStr) {
  const G = 16;
  const rand = rng(hash(`forest_fbm:${seedStr}`));
  const grid = new Float32Array(G * G);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();

  const sample = (x, z) => {
    const u = (((x * 0.045) % 1) + 1) % 1 * G;
    const v = (((z * 0.045) % 1) + 1) % 1 * G;
    const x0 = Math.floor(u) % G;
    const y0 = Math.floor(v) % G;
    const x1 = (x0 + 1) % G;
    const y1 = (y0 + 1) % G;
    const sx = u - Math.floor(u);
    const sy = v - Math.floor(v);
    const fx = sx * sx * (3 - 2 * sx);
    const fy = sy * sy * (3 - 2 * sy);
    const a = grid[y0 * G + x0];
    const b = grid[y0 * G + x1];
    const c = grid[y1 * G + x0];
    const d = grid[y1 * G + x1];
    return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
  };

  return (x, z) => {
    const r = Math.hypot(x, z);
    // Giữ bãi đất trống trung tâm bằng phẳng để lều, bếp lửa, thùng đồ & Hero đứng vững tại y=0
    const clearMask = clamp((r - 3.6) / 6.5, 0, 1);
    const smoothMask = clearMask * clearMask * (3 - 2 * clearMask);

    const n1 = sample(x, z);
    const n2 = sample(x * 2.1 + 7.3, z * 2.1 - 4.1);
    const n3 = sample(x * 4.3 - 3.7, z * 4.3 + 9.2);
    const fbm = n1 * 0.56 + n2 * 0.30 + n3 * 0.14;

    // Mở khe thung lũng phía sau-phải (x > 0.5, z < -8) cho vầng trăng & tia trăng lọt qua
    const moonValley = Math.exp(-Math.pow((x - 4.2) / 5.8, 2)) * clamp((-z - 6.0) / 14.0, 0, 1);
    const bowlRise = clamp((r - 4.2) * 0.24, 0, 5.2) * (1 - moonValley * 0.65);
    const micro = (fbm - 0.45) * 2.6;
    return smoothMask * (bowlRise + micro);
  };
}

function makeMistTex() {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 8, S * 0.5, S * 0.5, S * 0.48);
  g.addColorStop(0, 'rgba(148,197,225,0.34)');
  g.addColorStop(0.55, 'rgba(100,152,188,0.14)');
  g.addColorStop(1, 'rgba(100,152,188,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: false };
  return tex;
}

function createPineTree3D({ x, y, z, height, trunkRadius, seed, barkMat, foliageMats }) {
  const rand = rng(hash(`pine:${seed}`));
  const tree = new THREE.Group();
  tree.position.set(x, y - 0.14, z);

  const trunkH = height * 0.44;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(trunkRadius * 0.55, trunkRadius, trunkH, 9),
    barkMat
  );
  trunk.position.y = trunkH * 0.5;
  tree.add(trunk);

  // Rễ bành gốc cây
  const rootFlare = new THREE.Mesh(
    new THREE.ConeGeometry(trunkRadius * 1.65, 0.42, 8),
    barkMat
  );
  rootFlare.position.y = 0.21;
  tree.add(rootFlare);

  // 5 tầng tán thông xếp lớp tự nhiên (lệch nhẹ tán lá tránh hình nón trơn)
  const tiers = 5;
  const folMat = foliageMats[Math.floor(rand() * foliageMats.length)];
  for (let t = 0; t < tiers; t++) {
    const frac = t / (tiers - 1);
    const tierR = lerp(height * 0.25, height * 0.09, frac) * (0.90 + rand() * 0.20);
    const tierH = lerp(height * 0.28, height * 0.22, frac);
    const tierY = trunkH * 0.72 + frac * (height * 0.60);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(tierR, tierH, 7), folMat);
    cone.position.set((rand() - 0.5) * 0.06, tierY + tierH * 0.36, (rand() - 0.5) * 0.06);
    cone.rotation.y = rand() * Math.PI * 2;
    cone.rotation.z = (rand() - 0.5) * 0.06;
    tree.add(cone);
  }

  tree.rotation.z = (rand() - 0.5) * 0.05;
  tree.rotation.x = (rand() - 0.5) * 0.05;
  enableShadows(tree);
  return tree;
}

export function buildForestCamp(scene, bg = {}) {
  const time = bg.time || 'night';
  const isDay = time === 'day';
  const isDusk = time === 'dusk';
  const isNight = !isDay && !isDusk;
  const hasRain = Boolean(bg.rain);
  const seedStr = String(bg.seed ?? 'forest_default');
  const seedNum = hash(`forest_camp:${seedStr}`) % 100000;
  const rand = rng(hash(`forest_camp_rng:${seedStr}`));

  const fogCol = isDay ? '#6d94a3' : isDusk ? '#2f3d4f' : '#081520';
  scene.background = new THREE.Color(fogCol);
  scene.fog = new THREE.FogExp2(fogCol, isDay ? 0.016 : isDusk ? 0.020 : 0.024);

  // Vòm trời đêm trăng sáng (hoặc hoàng hôn Firewatch)
  const moonDir = new THREE.Vector3(0.40, 0.34, -0.85).normalize();
  const skyDome = createFirewatchSkyDome(moonDir);
  if (isNight && skyDome.material?.uniforms) {
    skyDome.material.uniforms.uTop.value.set('#030912');
    skyDome.material.uniforms.uMid.value.set('#0f253a');
    skyDome.material.uniforms.uHorizon.value.set('#22445e');
    skyDome.material.uniforms.uGlow.value.set('#6cb8e0');
  } else if (isDusk && skyDome.material?.uniforms) {
    skyDome.material.uniforms.uTop.value.set('#142538');
    skyDome.material.uniforms.uMid.value.set('#3e556e');
    skyDome.material.uniforms.uHorizon.value.set('#d9884c');
  }
  skyDome.userData.noAO = true;
  scene.add(skyDome);

  // Sao trời 3D dịu nhẹ ban đêm
  let starsObj = null;
  if (isNight) {
    const starCount = 220;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const th = rand() * Math.PI * 2;
      const ph = 0.14 + rand() * 0.92;
      const r = 190;
      starPos[i * 3] = Math.cos(th) * Math.cos(ph) * r;
      starPos[i * 3 + 1] = Math.sin(ph) * r;
      starPos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * r;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const sMat = new THREE.PointsMaterial({ color: '#dbeafe', size: 0.72, transparent: true, opacity: 0.72 });
    starsObj = new THREE.Points(sGeo, sMat);
    starsObj.userData.noAO = true;
    scene.add(starsObj);
  }

  // ── 1. ĐỊA HÌNH FBM CAO NGUYÊN + BÃI ĐẤT TRỐNG CẮM TRẠI ──
  const terrainHeight = makeTerrainNoise(seedStr);
  const groundConc = createConcreteMaps(isDay ? '#4a5c4e' : '#26342e', 10, 10, seedNum + 11);
  const terrainGeo = new THREE.PlaneGeometry(74, 74, 80, 80);
  terrainGeo.rotateX(-Math.PI * 0.5);

  const posAttr = terrainGeo.attributes.position;
  const colArr = new Float32Array(posAttr.count * 3);
  const cDirt = new THREE.Color(isDay ? '#4d4739' : '#232824');
  const cMoss = new THREE.Color(isDay ? '#2e4f3b' : '#182e24');
  const cRidge = new THREE.Color(isDay ? '#445759' : '#1b2930');
  const cTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = terrainHeight(vx, vz);
    posAttr.setY(i, vy);

    const r = Math.hypot(vx, vz);
    const tMoss = clamp((r - 2.2) / 3.5, 0, 1);
    const tRidge = clamp((vy - 1.2) / 3.0, 0, 1);
    cTmp.copy(cDirt).lerp(cMoss, tMoss).lerp(cRidge, tRidge);
    colArr[i * 3] = cTmp.r;
    colArr[i * 3 + 1] = cTmp.g;
    colArr[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: groundConc.bumpMap,
    bumpScale: 0.025,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // ── 2. RỪNG THÔNG 3D NHIỀU TẦNG + TẢNG ĐÁ RÊU + THÂN CÂY ĐỔ ──
  const barkMaps = createWoodBarkMaps(seedNum + 21);
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkMaps.map,
    bumpMap: barkMaps.bumpMap,
    bumpScale: 0.022,
    roughness: 0.90,
  });
  const foliageMats = [
    new THREE.MeshStandardMaterial({ color: isDay ? '#22523f' : '#1b4031', roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: isDay ? '#2b614b' : '#224c3a', roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: isDay ? '#1a4233' : '#153327', roughness: 0.88 }),
  ];

  // Vòng cây thông quanh bãi trại (chừa góc tiền cảnh camera & khe trăng phía sau phải)
  const treePlacements = [];
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + (rand() - 0.5) * 0.16;
    const rad = 4.9 + rand() * 3.2;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    // Giữ lối nhìn camera phía +Z và khe ánh trăng phía (+X, -Z) thông thoáng
    if (tz > 2.4 && Math.abs(tx) < 3.4) continue;
    if (tx > 0.8 && tx < 4.5 && tz < -4.2) continue;
    treePlacements.push({ x: tx, z: tz, h: 6.4 + rand() * 3.8, r: 0.18 + rand() * 0.08 });
  }
  for (let i = 0; i < 40; i++) {
    const ang = (i / 40) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    const rad = 9.5 + rand() * 14.0;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    if (tz > 4.2 && Math.abs(tx) < 5.0) continue;
    if (tx > 1.2 && tx < 6.8 && tz < -8.0) continue;
    treePlacements.push({ x: tx, z: tz, h: 7.2 + rand() * 4.8, r: 0.21 + rand() * 0.10 });
  }
  for (let i = 0; i < treePlacements.length; i++) {
    const tp = treePlacements[i];
    const ty = terrainHeight(tp.x, tp.z);
    scene.add(createPineTree3D({
      x: tp.x,
      y: ty,
      z: tp.z,
      height: tp.h,
      trunkRadius: tp.r,
      seed: seedNum + 200 + i * 13,
      barkMat,
      foliageMats,
    }));
  }

  // Tảng đá phủ rêu quanh bãi đất trống
  const stoneConc = createConcreteMaps(isDay ? '#566461' : '#2a3636', 2, 2, seedNum + 35);
  const boulderMat = new THREE.MeshStandardMaterial({
    map: stoneConc.map,
    bumpMap: stoneConc.bumpMap,
    bumpScale: 0.025,
    roughness: 0.90,
  });
  const boulderSpecs = [
    { x: -2.65, z: -1.45, r: 0.52, sx: 1.3, sy: 0.72, sz: 1.0 },
    { x: -2.15, z: 1.35, r: 0.36, sx: 1.2, sy: 0.68, sz: 0.9 },
    { x: 2.95, z: -2.15, r: 0.58, sx: 1.4, sy: 0.75, sz: 1.1 },
    { x: 2.45, z: 1.05, r: 0.34, sx: 1.1, sy: 0.65, sz: 1.2 },
    { x: -0.95, z: -3.25, r: 0.46, sx: 1.3, sy: 0.70, sz: 1.1 },
    { x: 0.45, z: -3.75, r: 0.42, sx: 1.2, sy: 0.66, sz: 0.95 },
  ];
  for (const bs of boulderSpecs) {
    const by = terrainHeight(bs.x, bs.z);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(bs.r, 1), boulderMat);
    rock.scale.set(bs.sx, bs.sy, bs.sz);
    rock.position.set(bs.x, by + bs.r * bs.sy * 0.45, bs.z);
    rock.rotation.set(rand() * 2, rand() * 2, rand() * 2);
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
  }

  // Cụm dương xỉ / bụi rậm rải quanh đá và gốc cây
  const fernMat = new THREE.MeshStandardMaterial({ color: isDay ? '#2e6346' : '#1e4633', roughness: 0.84, side: THREE.DoubleSide });
  for (let f = 0; f < 16; f++) {
    const fa = (f / 16) * Math.PI * 2 + (rand() - 0.5) * 0.3;
    const fr = 2.6 + rand() * 3.8;
    const fx = Math.cos(fa) * fr;
    const fz = Math.sin(fa) * fr;
    if (fz > 2.2 && Math.abs(fx) < 2.2) continue;
    const fy = terrainHeight(fx, fz);
    const bush = new THREE.Group();
    bush.position.set(fx, fy, fz);
    for (let b = 0; b < 5; b++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 4), fernMat);
      const ba = (b / 5) * Math.PI * 2 + rand() * 0.4;
      frond.position.set(Math.cos(ba) * 0.09, 0.14, Math.sin(ba) * 0.09);
      frond.rotation.z = -Math.cos(ba) * 0.65;
      frond.rotation.x = Math.sin(ba) * 0.65;
      bush.add(frond);
    }
    enableShadows(bush);
    scene.add(bush);
  }

  // Khúc gỗ đổ làm ghế ngồi cạnh bếp lửa
  const fallenLog = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 1.55, 10), barkMat);
  fallenLog.rotation.z = Math.PI * 0.5;
  fallenLog.rotation.y = 0.72;
  fallenLog.position.set(-1.32, 0.14, -0.78);
  fallenLog.castShadow = true;
  fallenLog.receiveShadow = true;
  scene.add(fallenLog);

  // ── 3. LỀU SINH TỒN CHỮ A + BẾP LỬA TRẠI 3D + TÀN LỬA BAY + THÙNG ĐỒ & BÌNH NƯỚC ──
  const tent = createTent3D({
    pos: [1.78, 0.0, -1.35],
    rotY: -0.58,
    scale: 1.06,
    color: '#345743',
  });
  scene.add(tent.group);

  // Đèn lồng cắm trại nhỏ treo ấm bên trong cửa lều
  const lanternBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.052, 0.12, 10),
    new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: '#f59e0b', emissiveIntensity: 1.35 })
  );
  lanternBody.position.set(1.52, 0.88, -0.82);
  const tentLanternLight = new THREE.PointLight('#ffaa4a', 1.45, 3.6, 1.5);
  tentLanternLight.position.set(1.52, 0.85, -0.82);
  scene.add(lanternBody, tentLanternLight);

  const campfire = createCampfire3D({
    pos: [-0.22, 0.0, -0.45],
    scale: 1.12,
    seed: seedNum + 55,
  });
  // Tăng tầm tỏa sáng lửa trại để hắt ấm rõ lên thân thông, tảng đá, lều và Hero
  campfire.light.intensity = 4.6;
  campfire.light.distance = 14.5;
  campfire.light.decay = 1.45;
  scene.add(campfire.group);

  const trunkFireBounce = new THREE.PointLight('#ff7c2b', 3.2, 15.0, 1.35);
  trunkFireBounce.position.set(-0.22, 1.35, -0.45);
  const heroFireFill = new THREE.PointLight('#ff9c48', 1.45, 4.6, 1.4);
  heroFireFill.position.set(-0.62, 0.95, 0.12);
  scene.add(trunkFireBounce, heroFireFill);

  // Ca thép đun nước đặt cạnh vòng đá bếp lửa
  const kettle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.072, 0.12, 12),
    new THREE.MeshStandardMaterial({ color: '#9eb0be', metalness: 0.82, roughness: 0.30 })
  );
  kettle.position.set(0.18, 0.06, -0.18);
  kettle.castShadow = true;
  scene.add(kettle);

  const embers = create3DEmbers(new THREE.Vector3(-0.22, 0.22, -0.45), 0.72, 3.3, 140, seedNum + 66);
  embers.object.userData.noAO = true;
  scene.add(embers.object);

  const crate = createSurvivalCrate3D({ pos: [0.85, 0.0, 0.42], rotY: -0.58, scale: 0.96 });
  const waterJugs = createWaterJugs3D({ pos: [1.58, 0.0, 0.24], rotY: 0.35, scale: 0.86 });
  scene.add(crate.group, waterJugs.group);

  // ── 4. TIA TRĂNG THỂ TÍCH XUYÊN RỪNG THÔNG + SƯƠNG MÙ THUNG LŨNG ──
  const moonBeam1 = createVolumetricConeMesh(12.5, 2.05, isDay ? '#fff0c2' : '#94d6f5', isDay ? 0.10 : 0.16);
  moonBeam1.position.set(3.4, 6.8, -6.5);
  moonBeam1.lookAt(-0.7, 0.1, 0.1);
  moonBeam1.userData.noAO = true;

  const moonBeam2 = createVolumetricConeMesh(11.5, 1.75, isDay ? '#fff0c2' : '#94d6f5', isDay ? 0.08 : 0.13);
  moonBeam2.position.set(1.4, 6.4, -7.2);
  moonBeam2.lookAt(-2.0, 0.1, -1.6);
  moonBeam2.userData.noAO = true;
  scene.add(moonBeam1, moonBeam2);

  const mistMat = new THREE.MeshBasicMaterial({
    map: makeMistTex(),
    transparent: true,
    opacity: isDay ? 0.18 : 0.26,
    depthWrite: false,
  });
  const mistSheets = [];
  for (let m = 0; m < 4; m++) {
    const ms = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 3.4), mistMat);
    ms.position.set(-2.5 + m * 2.2, 1.15, -5.8 - m * 2.2);
    ms.userData.noAO = true;
    scene.add(ms);
    mistSheets.push({ mesh: ms, baseX: ms.position.x, phase: m * 1.5 });
  }

  const rainSys = hasRain
    ? create3DRainSystem({ xMin: -7, xMax: 7, yMin: 0, yMax: 8, zMin: -8, zMax: 5 }, 180, seedNum + 77, '#9ed8f5', 0.35)
    : null;
  if (rainSys) {
    rainSys.object.userData.noAO = true;
    scene.add(rainSys.object);
  }

  // ── 5. CHIẾU SÁNG ĐÊM TRĂNG ĐỐI LẬP ẤM-LẠNH CHUẨN CINEMA ──
  const hemi = new THREE.HemisphereLight(
    isDay ? '#9ecbe0' : isDusk ? '#6c87a3' : '#4a80a8',
    isDay ? '#26382b' : '#0f1f24',
    isDay ? 0.92 : isDusk ? 0.65 : 0.56
  );
  scene.add(hemi);

  const moonKey = new THREE.DirectionalLight(
    isDay ? '#ffe2ad' : isDusk ? '#f5a962' : '#85ccf2',
    isDay ? 1.85 : isDusk ? 1.35 : 1.15
  );
  moonKey.position.copy(moonDir).multiplyScalar(28);
  moonKey.castShadow = true;
  moonKey.shadow.mapSize.set(1024, 1024);
  moonKey.shadow.camera.near = 2;
  moonKey.shadow.camera.far = 55;
  moonKey.shadow.camera.left = -12;
  moonKey.shadow.camera.right = 12;
  moonKey.shadow.camera.top = 12;
  moonKey.shadow.camera.bottom = -6;
  moonKey.shadow.bias = -0.0012;
  scene.add(moonKey);

  // Fill dịu phía camera để mặt & trang bị Hero + thùng đồ sinh tồn đọc rõ nét
  const frontMoonFill = new THREE.DirectionalLight(isDay ? '#cfe7f5' : '#689ec4', isDay ? 0.68 : 0.52);
  frontMoonFill.position.set(-4.0, 3.8, 7.5);
  scene.add(frontMoonFill);

  return {
    defaultCam: {
      pos: [-0.24, 1.56, 5.25],
      lookAt: [0.16, 1.04, -2.5],
      fov: 46,
    },
    defaultHero: {
      x: -1.18,
      z: 0.48,
      rotY: 0.72,
      pose: 'stand_alert',
      expr: 'determined',
      hold: 'map',
    },
    postfx: {
      exposure: isDay ? 0.98 : 1.04,
      bloomStrength: 0.24,
      bloomThreshold: 1.16,
      vig: isDay ? 0.30 : 0.38,
      grain: 0.018,
      envIntensity: isDay ? 0.23 : isDusk ? 0.16 : 0.11,
      letterbox: 0.039,
      tintShadow: '#071722',
      tintHigh: '#ffdfb0',
    },
    pins: {
      campfire: [-0.22, 0.35, -0.45],
      tent: [1.78, 0.85, -1.35],
      survival_crate: [0.85, 0.28, 0.42],
      hero_spot: [-1.18, 1.42, 0.48],
    },
    update(_t = 0, tl = 0) {
      campfire.update(tl);
      // Giữ mức sáng ấm mạnh để tán thông & đá xung quanh phản chiếu ánh lửa
      campfire.light.intensity = 4.4 + Math.sin(tl * 9.5 + 0.3) * 0.65 + Math.cos(tl * 15.2) * 0.35;
      trunkFireBounce.intensity = 2.2 + Math.sin(tl * 8.3) * 0.35;
      tentLanternLight.intensity = 1.4 + Math.sin(tl * 4.2) * 0.15;

      embers.update(tl);
      if (rainSys) rainSys.update(tl);

      for (const ms of mistSheets) {
        ms.mesh.position.x = ms.baseX + Math.sin(tl * 0.42 + ms.phase) * 0.55;
      }
      if (starsObj) {
        starsObj.rotation.y = tl * 0.004;
      }
    },
  };
}

SET_3D.forest_camp = buildForestCamp;
