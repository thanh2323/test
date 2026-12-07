// Bối cảnh 3D Siêu thị / Cửa hàng tiện lợi tối đèn mật độ chi tiết cao (supermarket_dark)
import * as THREE from 'three';
import { SET_3D, hash, rng, clamp, lerp } from '../../core/ctx.js';
import {
  createConcreteMaps,
  createWetTileMaps,
  createBrushedMetalMaps,
  createRainGlassMaps,
  createExitSignTexture,
} from '../pbr_textures.js';
import {
  createVolumetricConeMesh,
  createNightStormSkyDome,
  create3DRainSystem,
  create3DDustMotes,
  deterministicLightning,
} from '../materials_and_fx.js';

function enableShadows(root, cast = true, receive = true) {
  root.traverse(obj => {
    if (obj.isMesh && !obj.userData?.noAO) {
      obj.castShadow = cast;
      obj.receiveShadow = receive;
    }
  });
  return root;
}

function makeAisleBannerTex(code, title, subtitle, accentHex = '#F4B41A') {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 160;
  const ctx = cv.getContext('2d');

  ctx.fillStyle = '#112230';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 7;
  ctx.strokeRect(6, 6, 500, 148);

  // Ô số quầy bên trái
  ctx.fillStyle = accentHex;
  ctx.fillRect(16, 16, 112, 128);
  ctx.fillStyle = '#091017';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 56px InterVN, Arial, sans-serif';
  ctx.fillText(code, 72, 82);

  // Tên quầy hàng bên phải
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 32px InterVN, Arial, sans-serif';
  ctx.fillText(title, 148, 58);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 22px InterVN, Arial, sans-serif';
  ctx.fillText(subtitle, 148, 108);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: false };
  return tex;
}

function makeCartonLabelTex(text, bgHex = '#8d6843') {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#5c4024';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);
  ctx.fillStyle = '#d4b483';
  ctx.fillRect(18, 16, 220, 12);
  ctx.fillStyle = '#1f2937';
  ctx.font = '900 28px InterVN, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 72);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: false };
  return tex;
}

function makeFrostGlassTex(seedNum) {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d');
  const rand = rng(hash(`frost_glass:${seedNum}`));
  ctx.fillStyle = '#7bb4cc';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 65; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 18 + rand() * 44;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(220,245,255,0.45)');
    g.addColorStop(1, 'rgba(186,230,253,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: false };
  return tex;
}

function buildShoppingCart3D(steelMat, darkMat) {
  const cart = new THREE.Group();
  const redPlastic = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 });

  // Khung đế & 4 bánh xe xoay
  const baseL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.86), steelMat);
  baseL.position.set(-0.24, 0.10, 0);
  const baseR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.86), steelMat);
  baseR.position.set(0.24, 0.10, 0);
  const baseCrossF = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.03), steelMat);
  baseCrossF.position.set(0, 0.10, -0.42);
  const baseCrossB = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.03, 0.03), steelMat);
  baseCrossB.position.set(0, 0.10, 0.42);
  cart.add(baseL, baseR, baseCrossF, baseCrossB);

  for (const [wx, wz] of [[-0.23, -0.38], [0.23, -0.38], [-0.25, 0.38], [0.25, 0.38]]) {
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.06, 0.03), steelMat);
    fork.position.set(wx, 0.065, wz);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.026, 12), darkMat);
    wheel.rotation.z = Math.PI * 0.5;
    wheel.position.set(wx, 0.045, wz);
    cart.add(fork, wheel);
  }

  // Hai trụ đứng đỡ giỏ & tay đẩy đỏ
  for (const sx of [-0.25, 0.25]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.84, 8), steelMat);
    leg.position.set(sx, 0.50, 0.38);
    leg.rotation.x = -0.14;
    cart.add(leg);
  }
  const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.54, 10), redPlastic);
  handleBar.rotation.z = Math.PI * 0.5;
  handleBar.position.set(0, 0.92, 0.45);
  cart.add(handleBar);

  // Giỏ lưới thép (khung trên/dưới + các nan dọc & ngang)
  const bBottomY = 0.44;
  const bTopY = 0.82;
  const bW = 0.48;
  const bD = 0.74;
  for (const ry of [bBottomY, (bBottomY + bTopY) * 0.5, bTopY]) {
    const rF = new THREE.Mesh(new THREE.BoxGeometry(bW, 0.016, 0.016), steelMat);
    rF.position.set(0, ry, -bD * 0.5);
    const rB = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.04, 0.016, 0.016), steelMat);
    rB.position.set(0, ry, bD * 0.5);
    const rL = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, bD), steelMat);
    rL.position.set(-bW * 0.5, ry, 0);
    const rR = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, bD), steelMat);
    rR.position.set(bW * 0.5, ry, 0);
    cart.add(rF, rB, rL, rR);
  }
  for (let i = -3; i <= 3; i++) {
    const bz = i * 0.105;
    for (const sx of [-bW * 0.5, bW * 0.5]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, bTopY - bBottomY, 6), steelMat);
      bar.position.set(sx, (bBottomY + bTopY) * 0.5, bz);
      cart.add(bar);
    }
    const floorWire = new THREE.Mesh(new THREE.BoxGeometry(bW, 0.008, 0.008), steelMat);
    floorWire.position.set(0, bBottomY, bz);
    cart.add(floorWire);
  }
  for (let j = -3; j <= 3; j++) {
    const bx = j * 0.072;
    const longWire = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, bD), steelMat);
    longWire.position.set(bx, bBottomY, 0);
    const frontBar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, bTopY - bBottomY, 6), steelMat);
    frontBar.position.set(bx, (bBottomY + bTopY) * 0.5, -bD * 0.5);
    cart.add(longWire, frontBar);
  }
  // Ghế trẻ em gập nhựa đỏ
  const childFlap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.018), redPlastic);
  childFlap.position.set(0, 0.66, 0.25);
  childFlap.rotation.x = 0.25;
  cart.add(childFlap);

  enableShadows(cart);
  return cart;
}

export function buildSupermarketDark(scene, bg = {}) {
  const time = bg.time || 'night';
  const isDay = time === 'day';
  const hasRain = bg.rain !== false;
  const hasLightning = bg.lightning !== false && !isDay;
  const seedStr = String(bg.seed ?? 'mart_default');
  const seedNum = hash(`supermarket_dark:${seedStr}`) % 100000;
  const rand = rng(hash(`supermarket_dark_rng:${seedStr}`));

  const fogCol = isDay ? '#223b4d' : '#08131d';
  scene.background = new THREE.Color(fogCol);
  scene.fog = new THREE.FogExp2(fogCol, isDay ? 0.022 : 0.032);

  const W_HALF = 6.2;
  const H_CEIL = 4.45;
  const Z_FRONT = 7.4;
  const Z_BACK = -12.8;
  const ROOM_LEN = Z_FRONT - Z_BACK;
  const Z_MID = (Z_FRONT + Z_BACK) * 0.5;

  const concWall = createConcreteMaps(isDay ? '#445e73' : '#213342', 5, 2, seedNum + 13);
  const wetFloor = createWetTileMaps(4, 10, seedNum + 29);
  const brushed = createBrushedMetalMaps('#8fa2b2', 3, 1, seedNum + 43);
  const rainGlassTex = createRainGlassMaps(seedNum + 57);

  const wallMat = new THREE.MeshStandardMaterial({
    map: concWall.map,
    bumpMap: concWall.bumpMap,
    bumpScale: 0.012,
    roughnessMap: concWall.roughnessMap,
    roughness: 0.86,
    metalness: 0.05,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    map: wetFloor.map,
    bumpMap: wetFloor.bumpMap,
    bumpScale: 0.012,
    roughnessMap: wetFloor.roughnessMap,
    roughness: 0.72,
    metalness: 0.12,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    map: brushed.map,
    roughnessMap: brushed.roughnessMap,
    metalness: 0.72,
    roughness: 0.34,
  });
  const shelfFrameMat = new THREE.MeshStandardMaterial({ color: '#1b2936', roughness: 0.55, metalness: 0.38 });
  const shelfDeckMat = new THREE.MeshStandardMaterial({ color: '#2b3e4f', roughness: 0.52, metalness: 0.25 });
  const priceStripMat = new THREE.MeshStandardMaterial({ color: '#e5a319', roughness: 0.45 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#101820', roughness: 0.68, metalness: 0.28 });

  // ── 1. SÀN GẠCH ƯỚT + VŨNG NƯỚC LOANG + TƯỜNG BAO + TRẦN KÈO THÉP ──
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W_HALF * 2 + 1.0, ROOM_LEN + 1.0), floorMat);
  floor.rotation.x = -Math.PI * 0.5;
  floor.position.set(0, 0, Z_MID);
  floor.receiveShadow = true;
  scene.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W_HALF * 2 + 1.0, ROOM_LEN + 1.0), wallMat);
  ceiling.rotation.x = Math.PI * 0.5;
  ceiling.position.set(0, H_CEIL, Z_MID);
  ceiling.receiveShadow = true;
  scene.add(ceiling);

  // Vũng nước loang bóng phản chiếu ánh tủ lạnh cyan & đèn pin (nhám êm, không lóa trắng)
  const puddleMat = new THREE.MeshStandardMaterial({
    color: '#143c52',
    roughness: 0.36,
    metalness: 0.10,
    transparent: true,
    opacity: 0.78,
  });
  for (const [px, pz, rx, rz] of [[-0.25, -4.6, 1.15, 2.2], [0.45, 0.2, 0.75, 1.1]]) {
    const sh = new THREE.Shape();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const wob = 1 + Math.sin(a * 3 + px) * 0.14 + Math.cos(a * 2 - pz) * 0.10;
      const vx = Math.cos(a) * rx * wob;
      const vy = Math.sin(a) * rz * wob;
      if (i === 0) sh.moveTo(vx, vy);
      else sh.lineTo(vx, vy);
    }
    sh.closePath();
    const pGeo = new THREE.ShapeGeometry(sh);
    pGeo.rotateX(-Math.PI * 0.5);
    const pMesh = new THREE.Mesh(pGeo, puddleMat);
    pMesh.position.set(px, 0.008, pz);
    pMesh.userData.noAO = true;
    scene.add(pMesh);
  }

  // Tường phải & tường hậu; tường trái chừa băng cửa sổ mái clerestory cao (y = 3.2..4.1m)
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, H_CEIL, ROOM_LEN), wallMat);
  rightWall.position.set(W_HALF + 0.14, H_CEIL * 0.5, Z_MID);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W_HALF * 2 + 0.6, H_CEIL, 0.28), wallMat);
  backWall.position.set(0, H_CEIL * 0.5, Z_BACK - 0.14);
  const leftLowerWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.22, ROOM_LEN), wallMat);
  leftLowerWall.position.set(-W_HALF - 0.14, 1.61, Z_MID);
  const leftTopBand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, ROOM_LEN), wallMat);
  leftTopBand.position.set(-W_HALF - 0.14, H_CEIL - 0.16, Z_MID);
  scene.add(rightWall, backWall, leftLowerWall, leftTopBand);

  // Kèo thép ngang trần & máng đèn tắt
  for (const tz of [3.2, -0.8, -4.8, -8.8, -12.0]) {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(W_HALF * 2, 0.22, 0.18), darkMetalMat);
    truss.position.set(0, H_CEIL - 0.11, tz);
    truss.castShadow = true;
    scene.add(truss);

    // Đèn tuýp tắt treo dưới kèo
    for (const lx of [-2.4, 0, 2.4]) {
      const deadLamp = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 0.14), steelMat);
      deadLamp.position.set(lx, H_CEIL - 0.26, tz);
      scene.add(deadLamp);
    }
  }

  // ── 2. CỬA SỔ MÁI CLERESTORY + TIA SÁNG BÃO THỂ TÍCH + HẠT BỤI ──
  const stormSky = isDay ? null : createNightStormSkyDome();
  if (stormSky) {
    stormSky.userData.noAO = true;
    scene.add(stormSky);
  }
  const clerestoryGlassMat = new THREE.MeshPhysicalMaterial({
    color: isDay ? '#b8e2f8' : '#5892b5',
    bumpMap: rainGlassTex,
    bumpScale: 0.020,
    roughness: 0.24,
    transmission: 0.50,
    transparent: true,
    opacity: 0.44,
  });
  const stormShafts = [];
  const winZs = [0.8, -4.2, -9.2];
  for (let i = 0; i < winZs.length; i++) {
    const wz = winZs[i];
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.96, 1.35), wallMat);
    pier.position.set(-W_HALF - 0.14, 3.68, wz + 2.45);
    scene.add(pier);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.94, 3.4), darkMetalMat);
    frame.position.set(-W_HALF - 0.08, 3.68, wz);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.32, 0.88), clerestoryGlassMat);
    pane.rotation.y = Math.PI * 0.5;
    pane.position.set(-W_HALF - 0.10, 3.68, wz);
    pane.userData.noAO = true;
    scene.add(frame, pane);

    // Tia sáng bão từ cửa sổ mái cắt xiên xuống giữa lối đi siêu thị
    const shaft = createVolumetricConeMesh(9.2, 2.25, isDay ? '#dbeafe' : '#7dd3fc', isDay ? 0.11 : 0.12);
    shaft.position.set(-W_HALF + 0.15, 3.68, wz);
    shaft.lookAt(1.4, -0.35, wz - 0.8);
    shaft.userData.noAO = true;
    scene.add(shaft);
    stormShafts.push(shaft);
  }

  const rainSys = hasRain
    ? create3DRainSystem({ xMin: -10.0, xMax: -6.5, yMin: 1.5, yMax: 6.2, zMin: -12.0, zMax: 4.0 }, 160, seedNum + 61, '#9ed8f5', 0.42)
    : null;
  if (rainSys) {
    rainSys.object.userData.noAO = true;
    scene.add(rainSys.object);
  }

  const dustMotes = create3DDustMotes(
    new THREE.Vector3(-4.2, 3.2, -3.2),
    new THREE.Vector3(0.6, 0.6, -4.6),
    0.42,
    180,
    seedNum + 79,
    '#bae6fd'
  );
  dustMotes.object.userData.noAO = true;
  scene.add(dustMotes.object);

  // ── 3. TỦ ĐÔNG LẠNH PHÁT SÁNG CYAN PHỦ SƯƠNG MÙ CUỐI LỐI ĐI ──
  const chillerGroup = new THREE.Group();
  chillerGroup.position.set(0, 0, Z_BACK + 0.52);

  const chillerBody = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.52, 0.92), darkMetalMat);
  chillerBody.position.set(0, 1.26, 0);
  const chillerInnerBack = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 2.15),
    new THREE.MeshStandardMaterial({
      color: '#a8dff7',
      emissive: '#38bdf8',
      emissiveIntensity: 0.82,
      roughness: 0.35,
    })
  );
  chillerInnerBack.position.set(0, 1.28, 0.468);
  chillerGroup.add(chillerBody, chillerInnerBack);

  // 4 tầng khay kính đựng chai nước trong tủ lạnh
  for (let row = 0; row < 4; row++) {
    const sy = 0.52 + row * 0.44;
    const rack = new THREE.Mesh(new THREE.BoxGeometry(6.35, 0.025, 0.28), steelMat);
    rack.position.set(0, sy, 0.48);
    chillerGroup.add(rack);
  }

  // 6 cánh cửa kính mờ sương lạnh (1 cánh hé mở tạo độ sâu sinh tồn)
  const frostTex = makeFrostGlassTex(seedNum + 88);
  const chillerGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#bae6fd',
    map: frostTex,
    roughness: 0.32,
    metalness: 0.08,
    transmission: 0.42,
    transparent: true,
    opacity: 0.58,
    clearcoat: 0.72,
  });

  const doorCount = 6;
  const doorW = 1.04;
  for (let d = 0; d < doorCount; d++) {
    const dx = -((doorCount - 1) * 0.5) * doorW + d * doorW;
    const doorPivot = new THREE.Group();
    doorPivot.position.set(dx - doorW * 0.5, 1.28, 0.58);
    if (d === 2) doorPivot.rotation.y = -0.38;

    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.02, 0.05, 0.04), steelMat);
    frameTop.position.set(doorW * 0.5, 1.05, 0);
    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.02, 0.05, 0.04), steelMat);
    frameBot.position.set(doorW * 0.5, -1.05, 0);
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.15, 0.04), steelMat);
    frameL.position.set(0.025, 0, 0);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.15, 0.04), steelMat);
    frameR.position.set(doorW - 0.045, 0, 0);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.42, 0.05), steelMat);
    handle.position.set(doorW - 0.09, -0.05, 0.045);

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(doorW - 0.11, 2.02), chillerGlassMat);
    glass.position.set(doorW * 0.5, 0, 0);
    glass.userData.noAO = true;

    doorPivot.add(frameTop, frameBot, frameL, frameR, handle, glass);
    chillerGroup.add(doorPivot);
  }

  // Biển chữ ĐỒ UỐNG · ĐÔNG LẠNH phía trên tủ mát (đặt gọn tránh bị biển treo 05 che)
  const chillerSignTex = makeAisleBannerTex('06', 'ĐỒ UỐNG · ĐÔNG LẠNH', 'COLD CHILLER · 24H', '#38bdf8');
  const chillerSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.75, 0.42),
    new THREE.MeshStandardMaterial({
      map: chillerSignTex,
      emissiveMap: chillerSignTex,
      emissive: '#38bdf8',
      emissiveIntensity: 0.38,
      roughness: 0.35,
    })
  );
  chillerSign.position.set(0, 2.72, 0.48);
  chillerGroup.add(chillerSign);
  scene.add(chillerGroup);

  const chillerLightL = new THREE.PointLight('#38bdf8', 3.4, 12.0, 1.35);
  chillerLightL.position.set(-1.3, 1.55, Z_BACK + 1.65);
  const chillerLightR = new THREE.PointLight('#7dd3fc', 3.1, 12.0, 1.35);
  chillerLightR.position.set(1.3, 1.55, Z_BACK + 1.65);
  scene.add(chillerLightL, chillerLightR);

  // Cửa thoát hiểm nhân viên & biển EXIT bên phải tủ mát
  const exitTex = createExitSignTexture();
  const staffDoor = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.15, 0.08), shelfFrameMat);
  staffDoor.position.set(4.55, 1.075, Z_BACK + 0.05);
  const exitMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.18),
    new THREE.MeshStandardMaterial({
      map: exitTex,
      emissiveMap: exitTex,
      emissive: '#38f2d8',
      emissiveIntensity: 1.05,
    })
  );
  exitMesh.position.set(4.55, 2.38, Z_BACK + 0.06);
  const exitLight = new THREE.PointLight('#2dd4bf', 1.4, 4.8, 1.6);
  exitLight.position.set(4.55, 2.25, Z_BACK + 0.35);
  scene.add(staffDoor, exitMesh, exitLight);

  // ── 4. HAI DÃY KỆ SIÊU THỊ NHIỀU TẦNG CHẬT KÍN HÀNG HÓA (INSTANCED MESH) ──
  const aisleRunLen = 12.0;
  const aisleMidZ = -3.4;
  const shelfYLevels = [0.24, 0.68, 1.12, 1.56, 2.00];
  const gondolaXList = [-2.28, 2.28];

  const boxPositions = [];
  const bottlePositions = [];
  const productColors = [
    '#d97706', // Mì gói cam vàng
    '#b91c1c', // Đồ hộp đỏ
    '#1d4ed8', // Nước đóng chai xanh dương
    '#0f766e', // Hộp sữa xanh ngọc
    '#e5a319', // Dầu ăn / Snack vàng
    '#cbd5e1', // Hộp sữa trắng
    '#4d7c0f', // Trà xanh
  ];

  for (const gx of gondolaXList) {
    const inwardSign = gx < 0 ? 1 : -1;
    const gGroup = new THREE.Group();
    gGroup.position.set(gx, 0, aisleMidZ);

    // Tấm vách lưng thép đục lỗ & chân đế kệ
    const backBoard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.26, aisleRunLen), shelfFrameMat);
    backBoard.position.set(-inwardSign * 0.38, 1.13, 0);
    const kickBase = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, aisleRunLen), shelfFrameMat);
    kickBase.position.set(0, 0.11, 0);
    gGroup.add(backBoard, kickBase);

    // Trụ đứng chia 4 khoang kệ + giá đầu kệ (End-cap facing camera)
    for (let p = 0; p <= 4; p++) {
      const pz = -aisleRunLen * 0.5 + p * (aisleRunLen / 4);
      const postF = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.30, 0.06), steelMat);
      postF.position.set(inwardSign * 0.38, 1.15, pz);
      const postB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.30, 0.06), steelMat);
      postB.position.set(-inwardSign * 0.38, 1.15, pz);
      gGroup.add(postF, postB);
    }

    // 5 tầng mâm kệ & nẹp giá tiền vàng/đỏ
    for (const sy of shelfYLevels) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.032, aisleRunLen), shelfDeckMat);
      deck.position.set(0, sy, 0);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.032, aisleRunLen), priceStripMat);
      strip.position.set(inwardSign * 0.385, sy, 0);
      gGroup.add(deck, strip);

      // Sinh vị trí hàng hóa dày đặc trên từng tầng kệ (trừ vài chỗ trống do người dân vơ vét)
      for (let zOff = -aisleRunLen * 0.47; zOff <= aisleRunLen * 0.47; zOff += 0.28) {
        if (rand() < 0.16) continue;
        const worldZ = aisleMidZ + zOff;
        for (const depthIdx of [0, 1]) {
          if (depthIdx === 1 && rand() < 0.32) continue;
          const worldX = gx + inwardSign * (0.20 - depthIdx * 0.22) + (rand() - 0.5) * 0.03;
          const isBottle = sy >= 1.1 && rand() > 0.35;
          const item = {
            x: worldX,
            y: sy + 0.016,
            z: worldZ + (rand() - 0.5) * 0.05,
            rotY: (rand() - 0.5) * 0.28,
            rotZ: rand() < 0.08 ? (rand() - 0.5) * 0.35 : 0,
            sx: 0.78 + rand() * 0.46,
            sy: 0.72 + rand() * 0.65,
            sz: 0.78 + rand() * 0.44,
            color: productColors[Math.floor(rand() * productColors.length)],
          };
          if (isBottle) bottlePositions.push(item);
          else boxPositions.push(item);
        }
      }
    }

    // Đầu kệ (End-cap) hướng về phía camera với khay khuyến mãi vàng
    const endCapBoard = new THREE.Mesh(new THREE.BoxGeometry(0.82, 2.26, 0.06), shelfFrameMat);
    endCapBoard.position.set(0, 1.13, aisleRunLen * 0.5 + 0.04);
    gGroup.add(endCapBoard);

    enableShadows(gGroup);
    scene.add(gGroup);
  }

  // Hai dãy kệ phụ hai bên xa (tạo chiều sâu không gian siêu thị rộng)
  for (const sx of [-4.95, 4.95]) {
    const outerRack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.25, 11.6), shelfFrameMat);
    outerRack.position.set(sx, 1.125, aisleMidZ);
    scene.add(outerRack);
  }

  // InstancedMesh hộp hàng & chai lọ kín đặc trên kệ
  const tmpDummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();

  if (boxPositions.length > 0) {
    const boxGeo = new THREE.BoxGeometry(0.18, 0.22, 0.16);
    const boxMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.62, metalness: 0.05 });
    const boxInst = new THREE.InstancedMesh(boxGeo, boxMat, boxPositions.length);
    for (let i = 0; i < boxPositions.length; i++) {
      const it = boxPositions[i];
      const h = 0.22 * it.sy;
      tmpDummy.position.set(it.x, it.y + h * 0.5, it.z);
      tmpDummy.rotation.set(0, it.rotY, it.rotZ);
      tmpDummy.scale.set(it.sx, it.sy, it.sz);
      tmpDummy.updateMatrix();
      boxInst.setMatrixAt(i, tmpDummy.matrix);
      boxInst.setColorAt(i, tmpCol.set(it.color));
    }
    boxInst.instanceMatrix.needsUpdate = true;
    if (boxInst.instanceColor) boxInst.instanceColor.needsUpdate = true;
    boxInst.computeBoundingSphere();
    boxInst.castShadow = true;
    boxInst.receiveShadow = true;
    scene.add(boxInst);
  }

  if (bottlePositions.length > 0) {
    const botGeo = new THREE.CylinderGeometry(0.048, 0.054, 0.24, 10);
    const botMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.28, metalness: 0.10 });
    const botInst = new THREE.InstancedMesh(botGeo, botMat, bottlePositions.length);
    for (let i = 0; i < bottlePositions.length; i++) {
      const it = bottlePositions[i];
      const h = 0.24 * it.sy;
      tmpDummy.position.set(it.x, it.y + h * 0.5, it.z);
      tmpDummy.rotation.set(0, it.rotY, it.rotZ);
      tmpDummy.scale.set(it.sx, it.sy, it.sz);
      tmpDummy.updateMatrix();
      botInst.setMatrixAt(i, tmpDummy.matrix);
      botInst.setColorAt(i, tmpCol.set(it.color));
    }
    botInst.instanceMatrix.needsUpdate = true;
    if (botInst.instanceColor) botInst.instanceColor.needsUpdate = true;
    botInst.computeBoundingSphere();
    botInst.castShadow = true;
    botInst.receiveShadow = true;
    scene.add(botInst);
  }

  // ── 5. XE ĐẨY SIÊU THỊ LẬT NGÃ + THÙNG CARTON ĐỔ VỠ + BIỂN SÀN ƯỚT ──
  const overturnedCart = buildShoppingCart3D(steelMat, darkMetalMat);
  overturnedCart.position.set(-0.78, 0.26, -1.55);
  overturnedCart.rotation.order = 'YXZ';
  overturnedCart.rotation.z = Math.PI * 0.48;
  overturnedCart.rotation.y = 0.62;
  scene.add(overturnedCart);

  // Thùng các-tông vương vãi trên sàn ướt & chai nước lăn ra ngoài
  const cartonTexA = makeCartonLabelTex('MÌ GÓI · 30 GÓI', '#8f6a45');
  const cartonTexB = makeCartonLabelTex('NƯỚC SUỐI 500ML', '#7c5b3b');
  const cartonSpecs = [
    { x: -1.18, y: 0.16, z: 0.42, w: 0.44, h: 0.32, d: 0.34, ry: 0.42, rz: 0, tex: cartonTexA },
    { x: 1.05, y: 0.14, z: -2.95, w: 0.40, h: 0.28, d: 0.32, ry: -0.55, rz: 0.12, tex: cartonTexB },
    { x: -0.32, y: 0.13, z: -5.85, w: 0.38, h: 0.26, d: 0.30, ry: 0.85, rz: 0, tex: cartonTexA },
  ];
  for (const cs of cartonSpecs) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(cs.w, cs.h, cs.d),
      new THREE.MeshStandardMaterial({ map: cs.tex, roughness: 0.86 })
    );
    box.position.set(cs.x, cs.y, cs.z);
    box.rotation.set(0, cs.ry, cs.rz);
    box.castShadow = true;
    box.receiveShadow = true;
    scene.add(box);
  }

  // 3 chai nước lăn vương trên sàn cạnh xe đẩy
  const spilledBottleMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.20, metalness: 0.10 });
  for (const [bx, bz, ry] of [[-0.28, -1.05, 0.4], [-0.55, -0.78, -0.9], [0.15, -2.15, 1.1]]) {
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 10), spilledBottleMat);
    bot.position.set(bx, 0.045, bz);
    bot.rotation.z = Math.PI * 0.5;
    bot.rotation.y = ry;
    bot.castShadow = true;
    scene.add(bot);
  }

  // Biển chữ A cảnh báo sàn ướt màu vàng đổ nghiêng bên phải lối đi
  const wetSignGroup = new THREE.Group();
  const yellowSignMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.48 });
  const legF = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.52, 0.02), yellowSignMat);
  legF.position.set(0, 0.25, 0.09);
  legF.rotation.x = -0.22;
  const legB = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.52, 0.02), yellowSignMat);
  legB.position.set(0, 0.25, -0.09);
  legB.rotation.x = 0.22;
  wetSignGroup.add(legF, legB);
  wetSignGroup.position.set(1.32, 0, -0.45);
  wetSignGroup.rotation.y = -0.48;
  enableShadows(wetSignGroup);
  scene.add(wetSignGroup);

  // ── 6. BIỂN TREO QUẦY HÀNG (CANVASTEXTURE CỤC BỘ, KHÔNG ĐỤNG LINT.JS 2D) ──
  const bannerSpecs = [
    { z: 0.10, y: 2.92, code: '03', title: 'MÌ GÓI · ĐỒ HỘP', sub: 'LƯƠNG THỰC KHÔ', accent: '#F4B41A' },
    { z: -4.4, y: 3.10, code: '04', title: 'NƯỚC UỐNG · SỮA', sub: 'NƯỚC KHOÁNG & ĐỒ UỐNG', accent: '#38BDF8' },
    { z: -8.6, y: 3.26, code: '05', title: 'ĐÔNG LẠNH · SỮA', sub: 'KHU TỦ MÁT CUỐI QUẦY', accent: '#2DD4BF' },
  ];
  for (const bs of bannerSpecs) {
    const tex = makeAisleBannerTex(bs.code, bs.title, bs.sub, bs.accent);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.74, 0.54, 0.05),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 })
    );
    board.position.set(0, bs.y, bs.z);
    board.castShadow = true;
    const topY = bs.y + 0.27;
    for (const rx of [-0.66, 0.66]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, H_CEIL - topY, 6), steelMat);
      rod.position.set(rx, (H_CEIL + topY) * 0.5, bs.z);
      scene.add(rod);
    }
    scene.add(board);
  }

  // ── 7. HỆ THỐNG CHIẾU SÁNG KIỂM SOÁT CHẶT ──
  const hemi = new THREE.HemisphereLight(isDay ? '#92bfd6' : '#5889ad', '#0a1520', isDay ? 0.92 : 0.56);
  scene.add(hemi);

  const clerestoryKey = new THREE.DirectionalLight(isDay ? '#e0f2fe' : '#7dd3fc', isDay ? 1.55 : 0.98);
  clerestoryKey.position.set(-7.5, 5.2, 0.5);
  clerestoryKey.castShadow = true;
  clerestoryKey.shadow.mapSize.set(1024, 1024);
  clerestoryKey.shadow.camera.near = 1;
  clerestoryKey.shadow.camera.far = 26;
  clerestoryKey.shadow.camera.left = -10;
  clerestoryKey.shadow.camera.right = 10;
  clerestoryKey.shadow.camera.top = 7;
  clerestoryKey.shadow.camera.bottom = -4;
  clerestoryKey.shadow.bias = -0.001;
  scene.add(clerestoryKey);

  // Ánh fill định hướng mềm phía sau camera (tránh bóng chói điểm trên sàn ướt & trụ thép!)
  const frontDirFill = new THREE.DirectionalLight('#90c2e0', isDay ? 0.90 : 0.62);
  frontDirFill.position.set(-2.5, 3.8, 10.5);
  scene.add(frontDirFill);

  const lightningLight = new THREE.DirectionalLight('#d8f3ff', 0);
  lightningLight.position.set(-8.5, 5.0, -2.5);
  scene.add(lightningLight);

  return {
    defaultCam: {
      pos: [-0.36, 1.50, 5.42],
      lookAt: [0.02, 1.24, -6.5],
      fov: 46,
    },
    defaultHero: {
      x: 0.72,
      z: 1.95,
      rotY: -2.68,
      pose: 'stand_alert',
      expr: 'focused',
      hold: 'flashlight',
      beam: true,
      beamLen: 8.6,
      beamRadius: 1.15,
      beamOpacity: 0.22,
    },
    postfx: {
      exposure: 1.04,
      bloomStrength: 0.20,
      bloomThreshold: 1.16,
      vig: 0.38,
      grain: 0.020,
      envIntensity: isDay ? 0.22 : 0.11,
      letterbox: 0.039,
      tintShadow: '#071624',
      tintHigh: '#ffebd0',
    },
    pins: {
      overturned_cart: [-0.78, 0.45, -1.55],
      cold_chillers: [0, 1.45, Z_BACK + 1.0],
      aisle_banner: [0, 2.92, 0.10],
      hero_spot: [0.72, 1.42, 1.95],
      exit_sign: [4.55, 2.38, Z_BACK],
    },
    update(t = 0, tl = 0) {
      if (rainSys) rainSys.update(tl);
      dustMotes.update(tl);

      const chillFlicker = 0.94 + 0.06 * Math.sin(tl * 8.4) * Math.cos(tl * 3.2);
      chillerLightL.intensity = 3.4 * chillFlicker;
      chillerLightR.intensity = 3.1 * (1.02 - (chillFlicker - 0.94));

      const flash = hasLightning ? deterministicLightning(tl, 7.6, 0.7) : 0;
      lightningLight.intensity = flash * 2.4;
      if (stormSky?.material?.uniforms) {
        stormSky.material.uniforms.uLightning.value = flash;
        stormSky.material.uniforms.uTime.value = t;
      }
      for (let i = 0; i < stormShafts.length; i++) {
        stormShafts[i].material.uniforms.uOpacity.value = (isDay ? 0.11 : 0.12) + flash * 0.09;
      }
    },
  };
}

SET_3D.supermarket_dark = buildSupermarketDark;
