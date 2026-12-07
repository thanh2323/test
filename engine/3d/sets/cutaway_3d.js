// Bối cảnh 3D Sơ đồ mặt cắt chung cư kiểu Fern (cutaway_3d: 4 tầng + sân thượng + hầm B2 ngập nước + tuyến đường A/B động)
import * as THREE from 'three';
import { SET_3D, hash, rng, clamp, lerp } from '../../core/ctx.js';
import {
  createConcreteMaps,
  createCorrugatedMetalMaps,
  createHazardStripeMap,
  createExitSignTexture,
} from '../pbr_textures.js';
import { create3DRainSystem } from '../materials_and_fx.js';
import {
  createInoxTank3D,
  createRainTarp3D,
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

function makeTube(points, radius, tSegs = 28, rSegs = 10) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.22);
  return { curve, geo: new THREE.TubeGeometry(curve, tSegs, radius, rSegs, false) };
}

function buildApartmentFurniture(type, x0, x1, floorY, zBack, mats) {
  const g = new THREE.Group();
  const midX = (x0 + x1) * 0.5;
  const w = x1 - x0;

  if (type === 'bedroom') {
    // Giường ngủ + đệm + gối + tủ đầu giường + đèn ngủ ấm + tủ quần áo
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 1.55), mats.wood);
    bedFrame.position.set(x0 + 0.85, floorY + 0.09, zBack + 0.92);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.14, 1.46), mats.blanket);
    mattress.position.set(x0 + 0.85, floorY + 0.24, zBack + 0.92);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.09, 0.28), mats.light);
    pillow.position.set(x0 + 0.85, floorY + 0.34, zBack + 0.34);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.58, 0.08), mats.wood);
    headboard.position.set(x0 + 0.85, floorY + 0.29, zBack + 0.16);
    g.add(bedFrame, mattress, pillow, headboard);

    const nightstand = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.36), mats.wood);
    nightstand.position.set(x0 + 1.72, floorY + 0.19, zBack + 0.32);
    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.16, 10), mats.warmLamp);
    lampShade.position.set(x0 + 1.72, floorY + 0.50, zBack + 0.32);
    g.add(nightstand, lampShade);

    const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.38, 0.48), mats.cabinet);
    wardrobe.position.set(x1 - 0.62, floorY + 0.69, zBack + 0.32);
    g.add(wardrobe);
  } else if (type === 'living') {
    // Sofa + bàn trà + kệ TV + tủ lạnh nhỏ
    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.28, 0.64), mats.sofa);
    sofaBase.position.set(x0 + 1.05, floorY + 0.14, zBack + 0.44);
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.34, 0.16), mats.sofa);
    sofaBack.position.set(x0 + 1.05, floorY + 0.36, zBack + 0.18);
    const coffeeTbl = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.22, 0.48), mats.wood);
    coffeeTbl.position.set(x0 + 1.05, floorY + 0.11, zBack + 1.18);
    const tvStand = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.30, 0.32), mats.wood);
    tvStand.position.set(x1 - 0.78, floorY + 0.15, zBack + 0.24);
    const tvPanel = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.48, 0.04), mats.darkScreen);
    tvPanel.position.set(x1 - 0.78, floorY + 0.64, zBack + 0.14);
    g.add(sofaBase, sofaBack, coffeeTbl, tvStand, tvPanel);
  } else if (type === 'kitchen') {
    // Tủ bếp + tủ lạnh + bàn ăn nhỏ & 2 ghế
    const counter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.52, 0.64, 0.52), mats.cabinet);
    counter.position.set(x0 + w * 0.29, floorY + 0.32, zBack + 0.32);
    const upperCab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.50, 0.44, 0.30), mats.cabinet);
    upperCab.position.set(x0 + w * 0.29, floorY + 1.32, zBack + 0.22);
    const fridge = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.34, 0.56), mats.fridge);
    fridge.position.set(x1 - 0.48, floorY + 0.67, zBack + 0.36);
    const diningTbl = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.52, 0.62), mats.wood);
    diningTbl.position.set(midX + 0.15, floorY + 0.26, zBack + 1.35);
    g.add(counter, upperCab, fridge, diningTbl);
  } else if (type === 'study') {
    // Bàn học/làm việc + ghế + giá sách + hộp đồ sinh tồn
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.54, 0.56), mats.wood);
    desk.position.set(x0 + 0.92, floorY + 0.27, zBack + 0.34);
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.03), mats.cyanScreen);
    monitor.position.set(x0 + 0.92, floorY + 0.72, zBack + 0.24);
    const chair = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.52, 0.38), mats.sofa);
    chair.position.set(x0 + 0.92, floorY + 0.26, zBack + 0.88);
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.28, 0.34), mats.cabinet);
    shelf.position.set(x1 - 0.58, floorY + 0.64, zBack + 0.26);
    g.add(desk, monitor, chair, shelf);
  }
  return g;
}

export function buildCutaway3D(scene, bg = {}) {
  const time = bg.time || 'night';
  const isDay = time === 'day';
  const hasRain = bg.rain !== false;
  const seedStr = String(bg.seed ?? 3001);
  const seedNum = hash(`cutaway_3d:${seedStr}`) % 100000;

  const bgHex = isDay ? '#1b344a' : '#102030';
  scene.background = new THREE.Color(bgHex);
  scene.fog = new THREE.FogExp2(bgHex, 0.0065);

  const concClay = createConcreteMaps(isDay ? '#567085' : '#43586b', 2, 1, 801);
  const concSlab = createConcreteMaps(isDay ? '#6d879b' : '#586f82', 3, 1, 809);
  const corrMaps = createCorrugatedMetalMaps('#45637a', 2, 1, 404);
  const hazardTex = createHazardStripeMap(2, 1);
  const exitTex = createExitSignTexture();

  // Vật liệu đất sét kiến trúc lì chuẩn phong cách Fern
  const clayWallMat = new THREE.MeshStandardMaterial({
    map: concClay.map,
    bumpMap: concClay.bumpMap,
    bumpScale: 0.012,
    roughnessMap: concClay.roughnessMap,
    roughness: 0.86,
    metalness: 0.04,
  });
  const cutEdgeMat = new THREE.MeshStandardMaterial({
    map: concSlab.map,
    roughness: 0.80,
    metalness: 0.06,
  });
  const innerWallMat = new THREE.MeshStandardMaterial({
    color: isDay ? '#455c6e' : '#314556',
    roughness: 0.86,
    metalness: 0.04,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#7c92a4',
    metalness: 0.72,
    roughness: 0.34,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#1e2a36',
    metalness: 0.55,
    roughness: 0.50,
  });
  const redPipeMat = new THREE.MeshStandardMaterial({
    color: '#c92a2a',
    roughness: 0.42,
    metalness: 0.25,
  });
  const maiTonMat = new THREE.MeshStandardMaterial({
    map: corrMaps.map,
    bumpMap: corrMaps.bumpMap,
    bumpScale: 0.02,
    roughnessMap: corrMaps.roughnessMap,
    roughness: 0.48,
    metalness: 0.62,
  });

  const furnMats = {
    wood: new THREE.MeshStandardMaterial({ color: '#8f6544', roughness: 0.68 }),
    cabinet: new THREE.MeshStandardMaterial({ color: '#586e80', roughness: 0.66 }),
    blanket: new THREE.MeshStandardMaterial({ color: '#5882a3', roughness: 0.80 }),
    light: new THREE.MeshStandardMaterial({ color: '#dce6f0', roughness: 0.72 }),
    sofa: new THREE.MeshStandardMaterial({ color: '#466b80', roughness: 0.80 }),
    fridge: new THREE.MeshStandardMaterial({ color: '#b4c4d2', roughness: 0.34, metalness: 0.40 }),
    darkScreen: new THREE.MeshStandardMaterial({ color: '#13202e', roughness: 0.22 }),
    cyanScreen: new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 0.92 }),
    warmLamp: new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: '#f59e0b', emissiveIntensity: 1.05 }),
  };

  // Kích thước tổng thể mô hình tòa nhà (nằm gọn 100% trong khung 16:9 fov ~31)
  const X_MIN = -5.2;
  const X_MAX = 5.2;
  const BLD_W = X_MAX - X_MIN;
  const Z_BACK = -1.9;
  const Z_FRONT = 1.9;
  const BLD_D = Z_FRONT - Z_BACK;
  const SLAB_H = 0.16;

  // Bệ trưng bày kiến trúc tròn dưới hầm B2 + lưới tọa độ tinh tế (hạ thấp -0.04m tránh Z-fighting với sàn B2)
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 8.9, 0.26, 48), new THREE.MeshStandardMaterial({ color: '#111e2b', roughness: 0.88 }));
  plinth.position.set(0, -0.17, 0);
  plinth.receiveShadow = true;
  scene.add(plinth);

  const ringMat = new THREE.MeshBasicMaterial({ color: '#2dd4bf', transparent: true, opacity: 0.18 });
  const blueprintRing = new THREE.Mesh(new THREE.RingGeometry(7.9, 7.96, 64), ringMat);
  blueprintRing.rotation.x = -Math.PI * 0.5;
  blueprintRing.position.y = -0.032;
  blueprintRing.userData.noAO = true;
  scene.add(blueprintRing);

  const building = new THREE.Group();
  scene.add(building);

  // Định nghĩa 5 tầng mặt cắt: B2 + 4 tầng căn hộ/hành lang (T1, T12, T13, T14) + Sân thượng
  const levels = [
    { name: 'B2', floorY: 0.0, h: 1.80, isB2: true },
    { name: 'F1', floorY: 1.96, h: 1.70, leftType: 'living', midType: 'kitchen' },
    { name: 'F12', floorY: 3.82, h: 1.70, leftType: 'bedroom', midType: 'living' },
    { name: 'F13', floorY: 5.68, h: 1.70, leftType: 'kitchen', midType: 'study' },
    { name: 'F14', floorY: 7.54, h: 1.70, leftType: 'bedroom', midType: 'corridor_hero' },
  ];
  const ROOF_SLAB_Y = 9.24;
  const ROOF_TOP_Y = 9.42;

  // Vách hậu chung của tòa nhà
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(BLD_W, ROOF_TOP_Y, 0.22), clayWallMat);
  backWall.position.set(0, ROOF_TOP_Y * 0.5, Z_BACK - 0.11);
  building.add(backWall);

  // Hai vách ngoài trái & phải có cửa sổ lõm, ban công, cục nóng điều hòa & ống thoát nước mưa
  for (const sx of [-1, 1]) {
    const extWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, ROOF_TOP_Y, BLD_D), clayWallMat);
    extWall.position.set(sx < 0 ? X_MIN - 0.11 : X_MAX + 0.11, ROOF_TOP_Y * 0.5, 0);
    building.add(extWall);
  }

  const acUnits = [];
  for (let i = 1; i < levels.length; i++) {
    const lv = levels[i];
    // Cửa sổ lõm ngoài mặt bên trái & phải
    for (const sx of [-1, 1]) {
      const wx = sx < 0 ? X_MIN - 0.225 : X_MAX + 0.225;
      for (const wz of [-0.75, 0.65]) {
        const wFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.86, 0.72), darkMetalMat);
        wFrame.position.set(wx, lv.floorY + 0.92, wz);
        const wPane = new THREE.Mesh(
          new THREE.BoxGeometry(0.03, 0.76, 0.62),
          new THREE.MeshStandardMaterial({
            color: '#1b384d',
            emissive: i === 4 && wz > 0 ? '#f59e0b' : '#0c2436',
            emissiveIntensity: i === 4 && wz > 0 ? 0.55 : 0.22,
            roughness: 0.2,
          })
        );
        wPane.position.set(wx + sx * 0.015, lv.floorY + 0.92, wz);
        building.add(wFrame, wPane);
      }
    }

    // Ban công nhô 3D + cục nóng AC bên vách trái ở các tầng 12, 13, 14
    if (i >= 2) {
      const balSlab = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.10, 1.85), cutEdgeMat);
      balSlab.position.set(X_MIN - 0.52, lv.floorY + 0.04, 0.05);
      const balFrontRail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.44, 1.85), metalMat);
      balFrontRail.position.set(X_MIN - 0.81, lv.floorY + 0.30, 0.05);
      for (const rz of [-0.86, 0.95]) {
        const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.04), metalMat);
        sideRail.position.set(X_MIN - 0.52, lv.floorY + 0.30, rz);
        building.add(sideRail);
      }
      building.add(balSlab, balFrontRail);

      const ac = createACUnit3D({
        pos: [X_MIN - 0.36, lv.floorY + 0.58, -1.25],
        rotY: -Math.PI * 0.5,
        scale: 0.44,
        speed: 3.4 + i * 0.5,
      });
      building.add(ac.group);
      acUnits.push(ac);
    }
  }

  // Ống thoát nước mưa PVC chạy dọc vách ngoài bên trái
  const drainPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, ROOF_TOP_Y + 0.2, 10), metalMat);
  drainPipe.position.set(X_MIN - 0.28, ROOF_TOP_Y * 0.5, -1.62);
  building.add(drainPipe);

  // Ranh giới các khoang theo trục X: Bay 1 (-5.2..-1.40), Bay 2 (-1.40..2.10), Stair (2.10..3.85), Elev (3.85..5.20)
  const X_WALL1 = -1.40;
  const X_STAIR_L = 2.10;
  const X_STAIR_R = 3.85;
  const X_ELEV_MID = (X_STAIR_R + X_MAX) * 0.5;
  const X_STAIR_MID = (X_STAIR_L + X_STAIR_R) * 0.5;

  // Xây các sàn tầng & vách ngăn nội thất + cầu thang zích-zắc + nội thất từng tầng
  const exitSignMat = new THREE.MeshStandardMaterial({
    map: exitTex,
    emissiveMap: exitTex,
    emissive: '#34f5dc',
    emissiveIntensity: 0.92,
    roughness: 0.3,
  });

  for (let li = 0; li < levels.length; li++) {
    const lv = levels[li];

    // Sàn bê tông cắt ngang (chừa lỗ thông giếng thang máy & cầu thang bộ)
    const mainSlab = new THREE.Mesh(new THREE.BoxGeometry(X_STAIR_L - X_MIN, SLAB_H, BLD_D), cutEdgeMat);
    mainSlab.position.set((X_MIN + X_STAIR_L) * 0.5, lv.floorY - SLAB_H * 0.5, 0);
    if (li > 0) building.add(mainSlab);

    // Sàn chiếu tới cầu thang (phần phía trước để mở lỗ lên xuống phía sau)
    if (li > 0) {
      const stairFloor = new THREE.Mesh(new THREE.BoxGeometry(X_STAIR_R - X_STAIR_L, SLAB_H, 1.35), cutEdgeMat);
      stairFloor.position.set(X_STAIR_MID, lv.floorY - SLAB_H * 0.5, 1.22);
      building.add(stairFloor);
    }

    if (!lv.isB2) {
      // Vách ngăn giữa căn hộ trái & khoang giữa + vách buồng thang + vách giếng thang máy (mở mặt trước để lộ cabin)
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, lv.h, BLD_D - 0.1), innerWallMat);
      w1.position.set(X_WALL1, lv.floorY + lv.h * 0.5, -0.05);
      const wStairL = new THREE.Mesh(new THREE.BoxGeometry(0.12, lv.h, BLD_D - 0.1), innerWallMat);
      wStairL.position.set(X_STAIR_L, lv.floorY + lv.h * 0.5, -0.05);
      const wStairR = new THREE.Mesh(new THREE.BoxGeometry(0.12, lv.h, BLD_D - 0.1), innerWallMat);
      wStairR.position.set(X_STAIR_R, lv.floorY + lv.h * 0.5, -0.05);
      building.add(w1, wStairL, wStairR);

      // Nội thất phòng căn hộ
      building.add(buildApartmentFurniture(lv.leftType, X_MIN + 0.12, X_WALL1 - 0.12, lv.floorY, Z_BACK, furnMats));
      if (lv.midType !== 'corridor_hero') {
        building.add(buildApartmentFurniture(lv.midType, X_WALL1 + 0.12, X_STAIR_L - 0.12, lv.floorY, Z_BACK, furnMats));
      } else {
        // Hành lang tầng 14 nơi Anh Áo Vàng đang đứng + 2 cánh cửa căn hộ nền sau + vòng sáng định vị vàng
        for (const dx of [-0.45, 1.15]) {
          const aptDoor = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.32, 0.06), furnMats.wood);
          aptDoor.position.set(dx, lv.floorY + 0.66, Z_BACK + 0.04);
          building.add(aptDoor);
        }
        const heroRing = new THREE.Mesh(
          new THREE.RingGeometry(0.32, 0.40, 28),
          new THREE.MeshBasicMaterial({ color: '#f4b41a', transparent: true, opacity: 0.72, side: THREE.DoubleSide })
        );
        heroRing.rotation.x = -Math.PI * 0.5;
        heroRing.position.set(0.25, lv.floorY + 0.012, 0.25);
        heroRing.userData.noAO = true;
        building.add(heroRing);
      }
    }

    // Cầu thang bộ zích-zắc 2 vế + tay vịn + biển EXIT xanh cho mỗi tầng (B2 -> F1 -> F12 -> F13 -> F14 -> Roof)
    const nextFloorY = li < levels.length - 1 ? levels[li + 1].floorY : ROOF_TOP_Y;
    const midY = (lv.floorY + nextFloorY) * 0.5;

    // Chiếu nghỉ giữa tầng sát tường hậu
    const halfLand = new THREE.Mesh(new THREE.BoxGeometry(X_STAIR_R - X_STAIR_L - 0.14, 0.10, 0.92), cutEdgeMat);
    halfLand.position.set(X_STAIR_MID, midY, Z_BACK + 0.52);
    building.add(halfLand);

    // Vế dưới (bên trái khoang thang, đi từ trước ra chiếu nghỉ sau)
    const stepsN = 6;
    for (let s = 0; s < stepsN; s++) {
      const u = (s + 0.5) / stepsN;
      const sy = lerp(lv.floorY, midY, u);
      const sz = lerp(0.82, Z_BACK + 0.98, u);
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.10, 0.28), cutEdgeMat);
      step.position.set(X_STAIR_L + 0.44, sy, sz);
      building.add(step);
    }
    // Vế trên (bên phải khoang thang, đi từ chiếu nghỉ sau lên sàn tầng trên)
    for (let s = 0; s < stepsN; s++) {
      const u = (s + 0.5) / stepsN;
      const sy = lerp(midY, nextFloorY, u);
      const sz = lerp(Z_BACK + 0.98, 0.82, u);
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.10, 0.28), cutEdgeMat);
      step.position.set(X_STAIR_R - 0.44, sy, sz);
      building.add(step);
    }

    // Tay vịn inox dọc 2 vế thang
    building.add(
      new THREE.Mesh(
        makeTube([
          new THREE.Vector3(X_STAIR_L + 0.72, lv.floorY + 0.46, 0.84),
          new THREE.Vector3(X_STAIR_L + 0.72, midY + 0.46, Z_BACK + 0.96),
          new THREE.Vector3(X_STAIR_R - 0.72, midY + 0.46, Z_BACK + 0.96),
          new THREE.Vector3(X_STAIR_R - 0.72, nextFloorY + 0.46, 0.84),
        ], 0.022, 16, 6).geo,
        metalMat
      )
    );

    // Biển EXIT xanh nhỏ trên tường hậu buồng thang (nâng rõ trên chiếu nghỉ)
    const exitPlaque = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.15), exitSignMat);
    exitPlaque.position.set(X_STAIR_MID, lv.floorY + 1.50, Z_BACK + 0.02);
    building.add(exitPlaque);
  }

  // ── 2. TẦNG HẦM B2 NGẬP NƯỚC: CỘT SỌC VÀNG ĐEN, ỐNG PCCC ĐỎ, 3 XE HƠI CHÌM & NƯỚC TRONG SUỐT ──
  const b2Base = new THREE.Mesh(new THREE.BoxGeometry(BLD_W, 0.14, BLD_D), cutEdgeMat);
  b2Base.position.set(0, -0.07, 0);
  building.add(b2Base);

  const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.62 });
  for (const px of [-3.6, -1.2, 1.3]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.80, 0.36), innerWallMat);
    col.position.set(px, 0.90, 0.35);
    const hazBand = new THREE.Mesh(new THREE.BoxGeometry(0.375, 0.56, 0.375), hazardMat);
    hazBand.position.set(px, 0.98, 0.35);
    building.add(col, hazBand);
  }

  // Hệ thống ống cứu hỏa đỏ chạy dọc trần hầm B2
  const b2Pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, X_STAIR_L - X_MIN - 0.3, 10), redPipeMat);
  b2Pipe.rotation.z = Math.PI * 0.5;
  b2Pipe.position.set((X_MIN + X_STAIR_L) * 0.5, 1.64, -0.35);
  building.add(b2Pipe);

  // 3 xe hơi 3D thu nhỏ đỗ ngập nước trong hầm B2
  const carSpecs = [
    { x: -4.15, z: 0.25, rotY: 0.12, color: '#64768a', tail: false },
    { x: -2.40, z: 0.20, rotY: -0.06, color: '#b84435', tail: true },
    { x: 0.10, z: 0.30, rotY: 0.08, color: '#3a6c8a', tail: false },
  ];
  for (const cs of carSpecs) {
    const car = createCar3D({
      color: cs.color,
      pos: [cs.x, 0.02, cs.z],
      rotY: cs.rotY,
      scale: 0.38,
      taillights: cs.tail,
    });
    building.add(car.group);
  }

  // Khối nước ngập B2 màu xanh ngọc trong suốt
  const B2_WATER_H = 0.88;
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: '#1d7fa0',
    roughness: 0.14,
    metalness: 0.10,
    transmission: 0.48,
    transparent: true,
    opacity: 0.46,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const b2WaterTop = new THREE.Mesh(new THREE.PlaneGeometry(X_STAIR_R - X_MIN - 0.1, BLD_D - 0.08), waterMat);
  b2WaterTop.rotation.x = -Math.PI * 0.5;
  b2WaterTop.position.set((X_MIN + X_STAIR_R) * 0.5, B2_WATER_H, 0);
  b2WaterTop.userData.noAO = true;
  const b2WaterFront = new THREE.Mesh(
    new THREE.PlaneGeometry(X_STAIR_R - X_MIN - 0.1, B2_WATER_H),
    new THREE.MeshPhysicalMaterial({
      color: '#166682',
      roughness: 0.16,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
    })
  );
  b2WaterFront.position.set((X_MIN + X_STAIR_R) * 0.5, B2_WATER_H * 0.5, Z_FRONT - 0.02);
  b2WaterFront.userData.noAO = true;
  building.add(b2WaterTop, b2WaterFront);

  // ── 3. GIẾNG THANG MÁY & CABIN THANG MÁY KẸT GIỮA CHỪNG + ĐÈN CẢNH BÁO ĐỎ ──
  const STUCK_Y = 3.85;
  for (const gx of [X_STAIR_R + 0.18, X_MAX - 0.18]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, ROOF_TOP_Y, 0.06), metalMat);
    rail.position.set(gx, ROOF_TOP_Y * 0.5, -0.35);
    building.add(rail);
  }
  for (const cx of [X_ELEV_MID - 0.16, X_ELEV_MID + 0.16]) {
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, ROOF_TOP_Y - STUCK_Y, 6), metalMat);
    cable.position.set(cx, (ROOF_TOP_Y + STUCK_Y) * 0.5 + 0.35, -0.20);
    building.add(cable);
  }

  const elevCab = new THREE.Group();
  elevCab.position.set(X_ELEV_MID, STUCK_Y, 0.0);
  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.38, 1.15), metalMat);
  const cabDoorGap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.18, 0.04), darkMetalMat);
  cabDoorGap.position.set(0, -0.04, 0.58);
  const cabWarningMat = new THREE.MeshStandardMaterial({
    color: '#fca5a5',
    emissive: '#ef4444',
    emissiveIntensity: 1.35,
  });
  const cabLed = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.10, 0.06), cabWarningMat);
  cabLed.position.set(0, 0.62, 0.59);
  elevCab.add(cabBody, cabDoorGap, cabLed);
  building.add(elevCab);

  // ── 4. SÂN THƯỢNG: SÀN MÁI, PARAPET, TUM THANG MÁI TÔN, BỒN INOX & BẠT MƯA ──
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(BLD_W + 0.16, 0.18, BLD_D + 0.16), cutEdgeMat);
  roofSlab.position.set(0, ROOF_SLAB_Y + 0.09, 0);
  building.add(roofSlab);

  const backPara = new THREE.Mesh(new THREE.BoxGeometry(BLD_W + 0.16, 0.44, 0.18), clayWallMat);
  backPara.position.set(0, ROOF_TOP_Y + 0.22, Z_BACK - 0.02);
  building.add(backPara);

  const roofBulkhead = new THREE.Mesh(new THREE.BoxGeometry(X_MAX - X_STAIR_L - 0.1, 1.48, 2.35), clayWallMat);
  roofBulkhead.position.set((X_STAIR_L + X_MAX) * 0.5, ROOF_TOP_Y + 0.74, -0.35);
  const roofMaiTon = new THREE.Mesh(new THREE.BoxGeometry(X_MAX - X_STAIR_L + 0.26, 0.07, 2.65), maiTonMat);
  roofMaiTon.position.set((X_STAIR_L + X_MAX) * 0.5, ROOF_TOP_Y + 1.52, -0.35);
  roofMaiTon.rotation.z = -0.10;
  const roofAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 1.45, 8), metalMat);
  roofAntenna.position.set(X_ELEV_MID, ROOF_TOP_Y + 2.22, -0.45);
  building.add(roofBulkhead, roofMaiTon, roofAntenna);

  const roofTank = createInoxTank3D({ pos: [-3.75, ROOF_TOP_Y, -0.35], rotY: 0.18, scale: 0.74, seed: 303 });
  const roofTarp = createRainTarp3D({ pos: [-1.15, ROOF_TOP_Y, -0.15], rotY: 0.10, scale: 0.68, seed: 202 });
  building.add(roofTank.group, roofTarp.group);

  // ── 5. TUYẾN ĐƯỜNG PHƯƠNG ÁN A (VÀNG HỔ PHÁCH) & PHƯƠNG ÁN B (ĐỎ THẪM) CHUYỂN ĐỘNG ──
  const routeAMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#d97706',
    emissiveIntensity: 0.90,
    roughness: 0.25,
    transparent: true,
    opacity: 0.86,
  });
  const routeBMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#b91c1c',
    emissiveIntensity: 0.90,
    roughness: 0.25,
    transparent: true,
    opacity: 0.86,
  });

  const routeATube = makeTube([
    new THREE.Vector3(0.25, 8.18, 0.82),
    new THREE.Vector3(1.65, 8.18, 0.82),
    new THREE.Vector3(2.85, 8.22, 0.82),
    new THREE.Vector3(2.85, 8.95, 0.35),
    new THREE.Vector3(2.85, 9.75, 0.55),
    new THREE.Vector3(1.45, 9.76, 0.20),
    new THREE.Vector3(-1.15, 9.72, -0.15),
  ], 0.048, 36, 10);
  const routeAMesh = new THREE.Mesh(routeATube.geo, routeAMat);
  routeAMesh.userData.noAO = true;
  scene.add(routeAMesh);

  const routeBTube = makeTube([
    new THREE.Vector3(0.25, 7.82, 0.82),
    new THREE.Vector3(1.85, 7.82, 0.82),
    new THREE.Vector3(2.75, 7.70, 0.82),
    new THREE.Vector3(2.75, 6.15, 0.45),
    new THREE.Vector3(2.75, 4.30, 0.82),
    new THREE.Vector3(2.75, 2.45, 0.45),
    new THREE.Vector3(2.75, 1.15, 0.82),
    new THREE.Vector3(0.85, 1.12, 0.82),
    new THREE.Vector3(-1.10, 1.12, 0.65),
  ], 0.048, 48, 10);
  const routeBMesh = new THREE.Mesh(routeBTube.geo, routeBMat);
  routeBMesh.userData.noAO = true;
  scene.add(routeBMesh);

  // Hạt xung sáng chạy dọc tuyến A và tuyến B (giữ sắc hổ phách & đỏ rõ, không cháy trắng)
  const pulseBeadA = [];
  const beadGeo = new THREE.SphereGeometry(0.082, 12, 10);
  const beadAMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 1.05 });
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Mesh(beadGeo, beadAMat);
    b.userData.noAO = true;
    scene.add(b);
    pulseBeadA.push({ mesh: b, offset: i / 8 });
  }

  const pulseBeadB = [];
  const beadBMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.05 });
  for (let i = 0; i < 10; i++) {
    const b = new THREE.Mesh(beadGeo, beadBMat);
    b.userData.noAO = true;
    scene.add(b);
    pulseBeadB.push({ mesh: b, offset: i / 10 });
  }

  // Điểm mốc tròn phát sáng nhẹ tại Rooftop A
  const nodeAMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 14, 12),
    new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#f59e0b', emissiveIntensity: 1.12 })
  );
  nodeAMesh.position.set(-1.15, ROOF_TOP_Y + 0.34, -0.15);
  nodeAMesh.userData.noAO = true;
  scene.add(nodeAMesh);

  // ── 6. MƯA BÃO 3D & HỆ CHIẾU SÁNG MÔ HÌNH FERN SẠCH SẼ ──
  const rainSys = hasRain
    ? create3DRainSystem({ xMin: -8.5, xMax: 8.5, yMin: 0.0, yMax: 12.5, zMin: -4.5, zMax: 5.5 }, 140, seedNum + 88, '#9ed8f5', 0.20)
    : null;
  if (rainSys) {
    rainSys.object.userData.noAO = true;
    scene.add(rainSys.object);
  }

  const hemi = new THREE.HemisphereLight('#a5d4ff', '#162838', isDay ? 1.05 : 0.92);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#eef6fc', isDay ? 1.75 : 1.55);
  keyLight.position.set(-10.5, 16.5, 16.0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 45;
  keyLight.shadow.camera.left = -10;
  keyLight.shadow.camera.right = 10;
  keyLight.shadow.camera.top = 13;
  keyLight.shadow.camera.bottom = -3;
  keyLight.shadow.bias = -0.0025;
  keyLight.shadow.normalBias = 0.035;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#7dd3fc', 0.78);
  rimLight.position.set(11.0, 9.5, -10.5);
  scene.add(rimLight);

  // Ánh sáng ấm cục bộ giúp nội thất các tầng, buồng thang, Hero tầng 14 & hầm B2 đọc rõ từng chi tiết
  const heroPool = new THREE.PointLight('#ffdca8', 2.4, 5.2, 1.4);
  heroPool.position.set(0.25, 8.75, 1.35);
  const aptWarm1 = new THREE.PointLight('#ffd89c', 1.4, 5.8, 1.4);
  aptWarm1.position.set(-2.6, 5.0, 1.6);
  const aptWarm2 = new THREE.PointLight('#ffd89c', 1.4, 5.8, 1.4);
  aptWarm2.position.set(-0.2, 3.2, 1.6);
  const stairFill = new THREE.PointLight('#93c5fd', 1.4, 7.5, 1.3);
  stairFill.position.set(X_STAIR_MID, 5.8, 1.8);
  const b2Pool = new THREE.PointLight('#38bdf8', 3.4, 8.5, 1.2);
  b2Pool.position.set(-1.5, 1.55, 1.65);
  const elevPool = new THREE.PointLight('#ef4444', 1.6, 3.2, 1.5);
  elevPool.position.set(X_ELEV_MID, STUCK_Y + 0.55, 1.05);
  scene.add(heroPool, aptWarm1, aptWarm2, stairFill, b2Pool, elevPool);

  enableShadows(building);
  b2WaterTop.castShadow = false;
  b2WaterFront.castShadow = false;

  const _pt = new THREE.Vector3();

  return {
    defaultCam: {
      pos: [-4.1, 7.6, 25.0],
      lookAt: [0.0, 5.75, 0.0],
      fov: 31,
    },
    defaultHero: {
      pos: [0.25, 7.54, 0.25],
      scale: 0.62,
      rotY: 0.35,
      pose: 'stand_alert',
      expr: 'focused',
      hold: 'flashlight',
      beam: false,
    },
    postfx: {
      exposure: 1.04,
      bloomStrength: 0.18,
      bloomThreshold: 1.15,
      vig: 0.34,
      grain: 0.018,
      envIntensity: 0.13,
      letterbox: 0.039,
      tintShadow: '#081826',
      tintHigh: '#ffebd0',
    },
    pins: {
      rooftop_a: [-1.15, ROOF_TOP_Y + 0.38, -0.15],
      floor_14: [0.25, 8.38, 0.25],
      basement_b2: [-1.10, 0.95, 0.55],
      elevator_stuck: [X_ELEV_MID, STUCK_Y + 0.52, 0.55],
    },
    update(_t = 0, tl = 0) {
      if (rainSys) rainSys.update(tl);
      roofTarp.update(tl);
      for (const ac of acUnits) ac.update(tl);

      for (const b of pulseBeadA) {
        const u = ((b.offset + tl * 0.28) % 1 + 1) % 1;
        routeATube.curve.getPointAt(u, _pt);
        b.mesh.position.copy(_pt);
      }
      for (const b of pulseBeadB) {
        const u = ((b.offset + tl * 0.24) % 1 + 1) % 1;
        routeBTube.curve.getPointAt(u, _pt);
        b.mesh.position.copy(_pt);
      }

      const warnPulse = 0.6 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(tl * 5.2), 2);
      cabWarningMat.emissiveIntensity = 0.75 + warnPulse * 0.65;
      elevPool.intensity = 1.0 + warnPulse * 0.9;
      nodeAMesh.scale.setScalar(0.95 + Math.sin(tl * 4.0) * 0.12);
      b2WaterTop.position.y = B2_WATER_H + Math.sin(tl * 2.2) * 0.012;
    },
  };
}

SET_3D.cutaway_3d = buildCutaway3D;
