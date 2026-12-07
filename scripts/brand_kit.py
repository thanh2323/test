#!/usr/bin/env python3
"""3D Stylized Cinema Brand Kit Generator for Anh Áo Vàng Sinh Tồn.

Renders official channel Avatar (800×800 PNG) and high-CTR 16:9 survival
Thumbnails (1920×1080 JPG) directly through the deterministic Three.js 3D
Cinema Engine (`mode: '3d'`, WebGL2 ACES Filmic + GTAO + UnrealBloom +
InterVN/AntonVN fonts + 3D Hero Anh Áo Vàng).

CLI:
  python3 scripts/brand_kit.py avatar [--out brand/avatar-chinh.png]
  python3 scripts/brand_kit.py thumb <dir> --ep 01 --line1 "NGÀY 03" --line2 "TẦNG 14 MẤT ĐIỆN" [--sub "CHỈ CÒN 18% PIN"] [--out path.jpg]
"""

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RENDER_MJS = os.path.join(ROOT, 'scripts', 'render.mjs')

VALID_SETS = (
    'corridor_blackout',
    'rooftop_storm',
    'cutaway_3d',
    'basement_b2',
    'supermarket_dark',
    'flooded_street',
    'forest_camp',
    'cutaway_plan',
)

BRAND_PROPS_JS = r"""// Sân khấu 3D & Overlay thương hiệu dùng riêng cho scripts/brand_kit.py
import * as THREE from 'three';
import {
  W, H, K, PORTRAIT, c, TAU, clamp, O, F, rrect, SET_3D, PROP_3D,
} from '/engine/core/ctx.js';
import { createNightStormSkyDome, create3DRainSystem } from '/engine/3d/materials_and_fx.js';
import { createConcreteMaps } from '/engine/3d/pbr_textures.js';

function fitFontSize(text, maxW, maxSz, minSz, fontBuilder) {
  let sz = maxSz;
  while (sz > minSz) {
    c.font = fontBuilder(sz);
    if (c.measureText(text).width <= maxW) return sz;
    sz -= 4;
  }
  return minSz;
}

function drawStrokedDisplayText(text, x, y, sz, fillCol, align = 'left', strokeScale = 0.14) {
  c.save();
  c.font = F.display(sz);
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineCap = 'round';

  // Đổ bóng sâu giữ tương phản trên thumbnail thu nhỏ (168×94)
  c.save();
  c.shadowColor = 'rgba(3,7,12,0.94)';
  c.shadowBlur = 24 * K;
  c.shadowOffsetY = 8 * K;
  c.strokeStyle = '#091017';
  c.lineWidth = Math.max(10, sz * strokeScale) * K;
  c.strokeText(text, x, y);
  c.restore();

  c.strokeStyle = '#091017';
  c.lineWidth = Math.max(10, sz * strokeScale) * K;
  c.strokeText(text, x, y);
  c.fillStyle = fillCol;
  c.fillText(text, x, y);
  c.restore();
}

// 1. Sân khấu chân dung 3D cho Avatar kênh (ánh sáng rim cyan/amber điện ảnh + mưa bão 3D)
SET_3D.__brand_avatar_stage = scene => {
  scene.background = new THREE.Color('#07121c');
  scene.fog = new THREE.FogExp2('#081520', 0.055);

  const skyDome = createNightStormSkyDome();
  scene.add(skyDome);

  // Tường hậu cảnh đá phiến tối + quầng sáng bão cyan phía sau đầu tạo tương phản mạnh
  const conc = createConcreteMaps('#1b3347', 2, 2, 808);
  const backWallMat = new THREE.MeshStandardMaterial({
    map: conc.map,
    bumpMap: conc.bumpMap,
    bumpScale: 0.01,
    roughness: 0.82,
    metalness: 0.10,
  });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 0.3), backWallMat);
  backWall.position.set(0, 1.5, -2.4);
  backWall.receiveShadow = true;
  scene.add(backWall);

  for (const px of [-1.45, 1.35]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.5, 0.45), backWallMat);
    pil.position.set(px, 1.5, -2.0);
    pil.castShadow = true;
    pil.receiveShadow = true;
    scene.add(pil);
  }

  // Quầng sáng bão xanh cyan chiếu lên tường nền phía sau vai & đầu nhân vật
  const stormBackdropSpot = new THREE.PointLight('#38bdf8', 5.2, 6.5, 1.35);
  stormBackdropSpot.position.set(-0.35, 1.55, -1.45);
  scene.add(stormBackdropSpot);

  // Mưa 3D mịn phía hậu cảnh
  const rainSys = create3DRainSystem(
    { xMin: -2.4, xMax: 2.4, yMin: 0.3, yMax: 2.8, zMin: -2.0, zMax: -0.45 },
    120,
    909,
    '#7dd3fc',
    0.42
  );
  rainSys.object.userData.noAO = true;
  scene.add(rainSys.object);

  // Hệ thống ánh sáng 3 điểm + rim cyan/amber nổi bật khối 3D
  const hemi = new THREE.HemisphereLight('#7dd3fc', '#0b1622', 0.85);
  scene.add(hemi);

  // Key ấm nhẹ bên phải (cùng phía hướng đèn pin)
  const keyWarm = new THREE.DirectionalLight('#ffe4b5', 1.62);
  keyWarm.position.set(2.1, 2.3, 2.6);
  keyWarm.castShadow = true;
  keyWarm.shadow.mapSize.set(1024, 1024);
  keyWarm.shadow.bias = -0.001;
  scene.add(keyWarm);

  // Rim bão xanh lạnh gắt từ sau-trái tách rìa tóc, gò má, vai áo vàng & balo xanh rêu
  const rimCyan = new THREE.DirectionalLight('#7dd3fc', 2.65);
  rimCyan.position.set(-2.6, 2.2, -1.9);
  scene.add(rimCyan);

  // Rim phụ hổ phách nhẹ bên phải-sau cân bằng nóng-lạnh
  const rimAmber = new THREE.DirectionalLight('#ffd562', 1.25);
  rimAmber.position.set(2.5, 1.8, -1.8);
  scene.add(rimAmber);

  // Fill mềm phía trước giữ mắt & biểu cảm kiên định rõ nét
  const frontFill = new THREE.DirectionalLight('#d8ecf8', 0.74);
  frontFill.position.set(-0.55, 1.48, 3.2);
  scene.add(frontFill);

  // Hào quang đèn pin ấm phía trước-phải
  const torchGlow = new THREE.PointLight('#ffe08a', 1.75, 3.6, 1.45);
  torchGlow.position.set(0.65, 1.05, 0.85);
  scene.add(torchGlow);

  return {
    defaultCam: {
      pos: [0.10, 1.29, 1.94],
      lookAt: [0.02, 1.23, -0.02],
      fov: 34,
    },
    postfx: {
      exposure: 1.02,
      bloomStrength: 0.20,
      bloomThreshold: 1.15,
      vig: 0.22,
      grain: 0.016,
      envIntensity: 0.16,
      letterbox: 0,
      tintShadow: '#071826',
      tintHigh: '#ffebd0',
    },
    pins: { hero_head: [0, 1.52, 0] },
    update(t = 0, tl = 0) {
      rainSys.update(tl);
      if (skyDome.material?.uniforms) {
        skyDome.material.uniforms.uTime.value = t;
      }
    },
  };
};

// Đèn bổ trợ điện ảnh dùng riêng cho thumbnail 3D trong brand_kit.py (không làm đổi cảnh phim gốc)
PROP_3D.__brand_thumb_lights = opts => {
  const g = new THREE.Group();
  const pos = Array.isArray(opts?.heroPos) ? opts.heroPos : [0.96, 0, 1.85];
  // Ánh sáng ấm hắt từ đèn pin lên khuôn mặt sweat & thân áo vàng
  const faceFill = new THREE.PointLight('#ffe6b5', 2.4, 3.8, 1.35);
  faceFill.position.set(pos[0] - 0.65, 1.56, pos[2] + 0.45);
  // Rim bão xanh lạnh dạng định hướng (tránh đốm sáng tròn gắt trên tường hành lang bên phải)
  const backRim = new THREE.DirectionalLight('#7dd3fc', 1.65);
  backRim.position.set(4.5, 3.2, -3.5);
  // Hào quang đỏ bên trong khe cửa cầu thang để tôn bóng người rình rập
  const doorGlow = new THREE.PointLight('#ef4444', 3.8, 5.2, 1.3);
  doorGlow.position.set(0.75, 1.35, -7.85);
  g.add(faceFill, backRim, doorGlow);
  return { group: g };
};

// 2. Vòng tròn huy hiệu thương hiệu cho Avatar (khung tròn vàng nghệ + vạch la bàn)
O.brand_avatar_ring = () => {
  const cx = W * 0.5;
  const cy = H * 0.5;
  const rOuter = W * 0.462;
  const ringW = W * 0.024;

  c.save();
  // Lưới radar chiến thuật cực mảnh bên trong vòng tròn
  c.save();
  c.beginPath();
  c.arc(cx, cy, rOuter, 0, TAU);
  c.clip();
  c.strokeStyle = 'rgba(125,211,252,0.12)';
  c.lineWidth = Math.max(2, W * 0.002);
  c.beginPath();
  c.arc(cx, cy, W * 0.39, 0, TAU);
  c.stroke();

  const vig = c.createRadialGradient(cx, cy, W * 0.34, cx, cy, rOuter);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.78, 'rgba(5,10,16,0.18)');
  vig.addColorStop(1, 'rgba(5,10,16,0.52)');
  c.fillStyle = vig;
  c.fillRect(0, 0, W, H);
  c.restore();

  // Cắt gọn phần ngoài vòng tròn thành nền tối đồng nhất #060C12
  c.beginPath();
  c.rect(0, 0, W, H);
  c.arc(cx, cy, rOuter, 0, TAU, true);
  c.fillStyle = '#060C12';
  c.fill('evenodd');

  // Viền mực comic tối tách nền
  c.beginPath();
  c.arc(cx, cy, rOuter, 0, TAU);
  c.strokeStyle = '#091017';
  c.lineWidth = ringW + W * 0.015;
  c.stroke();

  // Vòng nhấn thương hiệu vàng nghệ #F4B41A
  const rg = c.createLinearGradient(0, 0, W, H);
  rg.addColorStop(0, '#FFD562');
  rg.addColorStop(0.5, '#F4B41A');
  rg.addColorStop(1, '#D98E0B');
  c.beginPath();
  c.arc(cx, cy, rOuter, 0, TAU);
  c.strokeStyle = rg;
  c.lineWidth = ringW;
  c.stroke();

  // Cung rim-light xanh bão mảnh ở góc trên trái
  c.beginPath();
  c.arc(cx, cy, rOuter - ringW * 0.85, Math.PI * 0.92, Math.PI * 1.48);
  c.strokeStyle = 'rgba(125,211,252,0.85)';
  c.lineWidth = Math.max(3, W * 0.0045);
  c.lineCap = 'round';
  c.stroke();

  // Dấu vạch la bàn sinh tồn ở 4 hướng trên vòng trong
  c.strokeStyle = 'rgba(255,213,98,0.72)';
  c.lineWidth = Math.max(3, W * 0.0045);
  for (const ang of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
    const r0 = rOuter - ringW * 1.05;
    const r1 = rOuter - ringW * 0.55;
    c.beginPath();
    c.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    c.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    c.stroke();
  }
  c.restore();
};

// 3. Lớp chữ & HUD báo động CTR cao cho Thumbnail 16:9 (và 9:16 nếu gọi)
O.brand_thumb_overlay = e => {
  const line1 = String(e.line1 || '').trim().toUpperCase();
  const line2 = String(e.line2 || '').trim().toUpperCase();
  const sub = String(e.sub || '').trim().toUpperCase();
  const epTag = String(e.epTag || 'ANH ÁO VÀNG').trim().toUpperCase();

  c.save();
  if (!PORTRAIT) {
    // ── 16:9 HIGH-CTR LAYOUT (1920×1080) ──
    const scrim = c.createLinearGradient(0, 0, W * 0.58, 0);
    scrim.addColorStop(0, 'rgba(4,9,15,0.92)');
    scrim.addColorStop(0.56, 'rgba(6,13,21,0.76)');
    scrim.addColorStop(0.84, 'rgba(6,13,21,0.22)');
    scrim.addColorStop(1, 'rgba(6,13,21,0)');
    c.fillStyle = scrim;
    c.fillRect(0, 0, W * 0.62, H);

    c.fillStyle = '#F4B41A';
    c.fillRect(0, 0, 14 * K, H);

    const leftX = 82 * K;
    const maxTextW = 840 * K;

    // 1. Thẻ thương hiệu góc trên trái
    c.font = F.heavy(28);
    const tagTextW = c.measureText(epTag).width;
    const pillW = Math.min(maxTextW, tagTextW + 58 * K);
    const pillH = 54 * K;
    const pillY = 66 * K;

    rrect(leftX, pillY, pillW, pillH, 10 * K);
    c.fillStyle = 'rgba(7,14,22,0.88)';
    c.fill();
    c.strokeStyle = 'rgba(244,180,26,0.68)';
    c.lineWidth = 2.5 * K;
    c.stroke();

    c.save();
    rrect(leftX, pillY, pillW, pillH, 10 * K);
    c.clip();
    c.fillStyle = '#F4B41A';
    c.fillRect(leftX, pillY, 10 * K, pillH);
    c.restore();

    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = '#FFD562';
    c.fillText(epTag, leftX + 26 * K, pillY + pillH * 0.52);

    // 2. Dòng tiêu đề 1 (chừa khoảng thoáng cho dấu tiếng Việt)
    let curY = 296 * K;
    if (line1) {
      const sz1 = fitFontSize(line1, maxTextW, 174, 84, sz => F.display(sz));
      drawStrokedDisplayText(line1, leftX, curY, sz1, '#FFD562', 'left', 0.14);
      curY += Math.round(sz1 * 1.24) * K;
    }

    // 3. Dòng tiêu đề 2
    if (line2) {
      const sz2 = fitFontSize(line2, maxTextW, 156, 78, sz => F.display(sz));
      const y2 = line1 ? curY : 380 * K;
      drawStrokedDisplayText(line2, leftX, y2, sz2, '#FFFFFF', 'left', 0.14);
      curY = y2 + Math.round(sz2 * 0.96) * K;
    }

    // 4. Hộp báo động đỏ (--sub)
    if (sub) {
      const subY = clamp(curY + 34 * K, 678 * K, 848 * K);
      const subSz = fitFontSize(sub, maxTextW - 96 * K, 48, 28, sz => F.heavy(sz));
      c.font = F.heavy(subSz);
      const sw = c.measureText(sub).width;
      const boxW = Math.min(maxTextW, sw + 94 * K);
      const boxH = 92 * K;

      c.save();
      c.shadowColor = 'rgba(239,68,68,0.48)';
      c.shadowBlur = 24 * K;
      rrect(leftX, subY, boxW, boxH, 14 * K);
      c.fillStyle = 'rgba(12,18,28,0.92)';
      c.fill();
      c.restore();

      rrect(leftX, subY, boxW, boxH, 14 * K);
      c.strokeStyle = '#EF4444';
      c.lineWidth = 4 * K;
      c.stroke();

      const dotX = leftX + 34 * K;
      const dotY = subY + boxH * 0.5;
      c.beginPath();
      c.arc(dotX, dotY, 15 * K, 0, TAU);
      c.fillStyle = 'rgba(239,68,68,0.34)';
      c.fill();
      c.beginPath();
      c.arc(dotX, dotY, 8.5 * K, 0, TAU);
      c.fillStyle = '#EF4444';
      c.fill();

      c.font = F.heavy(subSz);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = '#FECACA';
      c.fillText(sub, leftX + 62 * K, dotY + 2 * K);
    }

    c.fillStyle = 'rgba(244,180,26,0.48)';
    rrect(leftX, H - 72 * K, 160 * K, 6 * K, 3 * K);
    c.fill();
  } else {
    // Dự phòng nếu có lệnh 9:16
    const topScrim = c.createLinearGradient(0, 0, 0, H * 0.36);
    topScrim.addColorStop(0, 'rgba(4,9,15,0.94)');
    topScrim.addColorStop(0.72, 'rgba(6,13,21,0.78)');
    topScrim.addColorStop(1, 'rgba(6,13,21,0)');
    c.fillStyle = topScrim;
    c.fillRect(0, 0, W, H * 0.38);

    c.fillStyle = '#F4B41A';
    c.fillRect(0, 0, W, 12 * K);

    const cx = W * 0.5;
    const maxTextW = W - 96 * K;

    c.font = F.heavy(24);
    const tagW = Math.min(maxTextW, c.measureText(epTag).width + 52 * K);
    const tagH = 44 * K;
    const tagX = cx - tagW * 0.5;
    const tagY = 56 * K;

    rrect(tagX, tagY, tagW, tagH, 11 * K);
    c.fillStyle = 'rgba(7,14,22,0.88)';
    c.fill();
    c.strokeStyle = 'rgba(244,180,26,0.72)';
    c.lineWidth = 2.5 * K;
    c.stroke();

    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#FFD562';
    c.fillText(epTag, cx, tagY + tagH * 0.52);

    let curY = 216 * K;
    if (line1) {
      const sz1 = fitFontSize(line1, maxTextW, 138, 76, sz => F.display(sz));
      drawStrokedDisplayText(line1, cx, curY, sz1, '#FFD562', 'center', 0.14);
      curY += Math.round(sz1 * 1.15) * K;
    }
    if (line2) {
      const sz2 = fitFontSize(line2, maxTextW, 134, 72, sz => F.display(sz));
      const y2 = line1 ? curY : 320 * K;
      drawStrokedDisplayText(line2, cx, y2, sz2, '#FFFFFF', 'center', 0.14);
      curY = y2 + Math.round(sz2 * 0.72) * K;
    }
    if (sub) {
      const subY = clamp(curY + 14 * K, 466 * K, 482 * K);
      const subSz = fitFontSize(sub, maxTextW - 88 * K, 38, 24, sz => F.heavy(sz));
      c.font = F.heavy(subSz);
      const boxW = Math.min(maxTextW, c.measureText(sub).width + 86 * K);
      const boxH = 68 * K;
      const boxX = cx - boxW * 0.5;
      rrect(boxX, subY, boxW, boxH, 14 * K);
      c.fillStyle = 'rgba(9,16,25,0.92)';
      c.fill();
      c.strokeStyle = '#EF4444';
      c.lineWidth = 3.8 * K;
      c.stroke();
      c.fillStyle = '#FECACA';
      c.fillText(sub, cx, subY + boxH * 0.52);
    }
  }
  c.restore();
};
"""


def render_engine_still(scene: dict, t: float = 0.5, no_lint: bool = True) -> Image.Image:
    """Render one frame using the real 3D Survival Engine via scripts/render.mjs --stills."""
    tmp_dir = tempfile.mkdtemp(prefix='.aav-brand-', dir=ROOT)
    try:
        scene_path = os.path.join(tmp_dir, 'scene.json')
        props_path = os.path.join(tmp_dir, 'props.js')
        stills_dir = os.path.join(tmp_dir, 'stills')
        with open(scene_path, 'w', encoding='utf-8') as f:
            json.dump(scene, f, ensure_ascii=False, indent=2)
        with open(props_path, 'w', encoding='utf-8') as f:
            f.write(BRAND_PROPS_JS)

        cmd = [
            'node', RENDER_MJS,
            scene_path,
            os.path.join(tmp_dir, 'out.mp4'),
            '--stills', str(t),
            '--dir', stills_dir,
        ]
        if no_lint:
            cmd.append('--no-lint')
        proc = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
        combined = (proc.stdout + '\n' + proc.stderr).strip()
        if proc.returncode != 0:
            raise RuntimeError(
                f'render.mjs failed (code {proc.returncode}):\n{combined}'
            )
        if not no_lint and 'Vấn đề hình ảnh:' in combined:
            raise RuntimeError(f'Browser lint failed:\n{combined}')

        still_file = os.path.join(stills_dir, f't_{t}.jpg')
        if not os.path.isfile(still_file):
            candidates = sorted(
                f for f in os.listdir(stills_dir) if f.endswith('.jpg')
            )
            if not candidates:
                raise RuntimeError(f'No still produced in {stills_dir}')
            still_file = os.path.join(stills_dir, candidates[0])

        with Image.open(still_file) as im:
            return im.convert('RGB').copy()
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def build_avatar_scene() -> dict:
    """Supersampled 1600×1600 3D scene for crisp 800×800 official channel avatar."""
    return {
        'mode': '3d',
        'width': 1600,
        'height': 1600,
        'fps': 30,
        'theme': 'night',
        'shots': [
            {
                'start': 0,
                'end': 2,
                'bg': {'set': '__brand_avatar_stage', 'time': 'night'},
                'cam': {
                    'mode': 'still',
                    'pos': [0.10, 1.29, 1.94],
                    'lookAt': [0.02, 1.23, -0.02],
                    'fov': 34,
                },
                'hero3d': {
                    'x': -0.10,
                    'y': 0.0,
                    'z': 0.0,
                    'pos': [-0.10, 0.0, 0.0],
                    'rotY': 0.68,
                    'pose': 'closeup_face',
                    'expr': 'determined',
                    'hold': 'flashlight',
                    'beam': True,
                    'beamLen': 2.6,
                    'beamRadius': 0.50,
                    'beamOpacity': 0.30,
                    'dustSeed': 808,
                },
                'postfx': {
                    'exposure': 1.02,
                    'bloomStrength': 0.20,
                    'bloomThreshold': 1.15,
                    'grain': 0.016,
                    'vig': 0.22,
                    'letterbox': 0,
                },
                'els': [
                    {'type': 'brand_avatar_ring'},
                ],
            }
        ],
    }


def format_ep_tag(ep: str, short_mode: bool = False) -> str:
    raw = str(ep or '').strip()
    if raw.isdigit():
        raw = raw.zfill(2)
    if short_mode:
        return f'ANH ÁO VÀNG · SHORTS #{raw}' if raw else 'ANH ÁO VÀNG · SHORTS'
    return f'ANH ÁO VÀNG · TẬP {raw}' if raw else 'ANH ÁO VÀNG SINH TỒN'


def normalize_set_name(world_set: str) -> str:
    if world_set == 'cutaway_plan':
        return 'cutaway_3d'
    return world_set


def build_thumb_16x9_scene(
    ep: str,
    line1: str,
    line2: str,
    sub: str = '',
    world_set: str = 'corridor_blackout',
    world_time: str = 'night',
    expr: str = 'sweat',
    hold: str = 'flashlight',
) -> dict:
    set_name = normalize_set_name(world_set)
    is_day = world_time == 'day'

    cam = {'mode': 'still'}
    hero3d = {
        'pose': 'stand_alert',
        'expr': expr,
        'hold': hold,
        'beam': hold == 'flashlight',
        'beamLen': 8.2,
        'beamRadius': 1.12,
        'beamOpacity': 0.26 if not is_day else 0.14,
        'dustSeed': f'thumb16-{ep}',
    }
    props3d = []

    if set_name == 'corridor_blackout':
        # Ghi đè x/y/z rõ ràng vì defaultHero của corridor_blackout dùng x, z
        # Đặt máy quay nhìn chéo qua cửa EXIT hé mở & bóng rình rập ở giữa-phải, Hero đứng gọn bên phải hướng đèn về phía mối nguy
        cam = {
            'mode': 'still',
            'pos': [-0.66, 1.44, 3.88],
            'lookAt': [0.18, 1.24, -4.60],
            'fov': 46,
        }
        hero3d.update({
            'x': 0.94,
            'y': 0.0,
            'z': 1.32,
            'pos': [0.94, 0.0, 1.32],
            'rotY': -1.42,
            'pose': 'stand_alert',
            'beamLen': 7.8,
            'beamRadius': 1.02,
            'beamOpacity': 0.30 if not is_day else 0.14,
        })
        props3d.extend([
            {
                'kind': 'danger_shadow_3d',
                'pos': [0.76, 0.0, -7.42],
                'rotY': -0.28,
                'eyeColor': '#ef4444',
                'scale': 1.06,
            },
            {
                'kind': '__brand_thumb_lights',
                'heroPos': [0.94, 0.0, 1.32],
            },
        ])
    elif set_name == 'rooftop_storm':
        cam = {
            'mode': 'still',
            'pos': [-1.75, 1.58, 4.10],
            'lookAt': [0.40, 1.32, -3.50],
            'fov': 46,
        }
        hero3d.update({
            'x': 0.95,
            'y': 0.0,
            'z': 1.45,
            'pos': [0.95, 0.0, 1.45],
            'rotY': -0.82,
            'pose': 'lookout_radio' if hold == 'radio' else 'stand_alert',
        })

    els = [
        {
            'type': 'brand_thumb_overlay',
            'epTag': format_ep_tag(ep, short_mode=False),
            'line1': line1,
            'line2': line2,
            'sub': sub,
        }
    ]

    return {
        'mode': '3d',
        'width': 1920,
        'height': 1080,
        'fps': 30,
        'theme': 'day' if is_day else 'night',
        'shots': [
            {
                'start': 0,
                'end': 2,
                'bg': {
                    'set': set_name,
                    'time': world_time,
                    'rain': not is_day,
                    'lightning': not is_day,
                },
                'cam': cam,
                'hero3d': hero3d,
                'props3d': props3d,
                'postfx': {
                    'exposure': 1.06 if not is_day else 1.0,
                    'bloomStrength': 0.22,
                    'bloomThreshold': 1.15,
                    'grain': 0.020,
                    'vig': 0.34 if not is_day else 0.20,
                    'letterbox': 0,
                },
                'els': els,
            }
        ],
    }


def build_thumb_9x16_scene(
    ep: str,
    line1: str,
    line2: str,
    sub: str = '',
    world_set: str = 'corridor_blackout',
    world_time: str = 'night',
    expr: str = 'sweat',
    hold: str = 'flashlight',
) -> dict:
    set_name = normalize_set_name(world_set)
    is_day = world_time == 'day'
    els = [
        {
            'type': 'brand_thumb_overlay',
            'epTag': format_ep_tag(ep, short_mode=True),
            'line1': line1,
            'line2': line2,
            'sub': sub,
        }
    ]

    return {
        'mode': '3d',
        'width': 1080,
        'height': 1920,
        'fps': 30,
        'theme': 'day' if is_day else 'night',
        'shots': [
            {
                'start': 0,
                'end': 2,
                'bg': {
                    'set': set_name,
                    'time': world_time,
                    'rain': not is_day,
                },
                'cam': {
                    'mode': 'still',
                    'pos': [-0.65, 1.56, 4.35],
                    'lookAt': [0.05, 1.32, -4.60],
                    'fov': 52,
                },
                'hero3d': {
                    'x': -0.35,
                    'y': 0.0,
                    'z': 1.55,
                    'pos': [-0.35, 0.0, 1.55],
                    'rotY': 2.55,
                    'pose': 'stand_alert',
                    'expr': expr,
                    'hold': hold,
                    'beam': hold == 'flashlight',
                    'beamLen': 7.5,
                    'beamRadius': 1.05,
                    'beamOpacity': 0.24 if not is_day else 0.14,
                    'dustSeed': f'thumb9-{ep}',
                },
                'postfx': {
                    'grain': 0.020,
                    'vig': 0.34 if not is_day else 0.20,
                    'letterbox': 0,
                },
                'els': els,
            }
        ],
    }


def cmd_avatar(args) -> int:
    out_path = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    im = render_engine_still(build_avatar_scene(), t=0.6, no_lint=True)
    resample = getattr(Image, 'Resampling', Image).LANCZOS
    im_800 = im.resize((800, 800), resample=resample)
    im_800.save(out_path, format='PNG', optimize=True)
    print(f'Avatar 3D 800×800 -> {out_path}')
    return 0


def resolve_thumb_out(target_dir: str, out_arg: str | None, default_name: str) -> str:
    if out_arg:
        return os.path.abspath(out_arg)
    base = os.path.abspath(target_dir)
    if os.path.basename(base) == 'thumbs':
        return os.path.join(base, default_name)
    return os.path.join(base, 'thumbs', default_name)


def cmd_thumb(args, short_mode: bool = False) -> int:
    ep_slug = str(args.ep or '').strip()
    if ep_slug.isdigit():
        ep_slug = ep_slug.zfill(2)
    default_name = f'thumb-9x16-ep{ep_slug}.jpg' if short_mode else f'thumb-16x9-ep{ep_slug}.jpg'
    out_path = resolve_thumb_out(args.dir, args.out, default_name)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)

    if short_mode:
        scene = build_thumb_9x16_scene(
            ep=args.ep,
            line1=args.line1,
            line2=args.line2,
            sub=args.sub or '',
            world_set=args.set,
            world_time=args.time,
            expr=args.expr,
            hold=args.hold,
        )
    else:
        scene = build_thumb_16x9_scene(
            ep=args.ep,
            line1=args.line1,
            line2=args.line2,
            sub=args.sub or '',
            world_set=args.set,
            world_time=args.time,
            expr=args.expr,
            hold=args.hold,
        )

    im = render_engine_still(scene, t=0.6, no_lint=False)
    im.save(out_path, format='JPEG', quality=94, optimize=True)
    w, h = im.size
    print(f'Thumbnail 3D {w}×{h} -> {out_path}')
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description='Bộ tạo Avatar & Thumbnail 3D chuẩn thương hiệu Anh Áo Vàng Sinh Tồn.'
    )
    sub = parser.add_subparsers(dest='command', required=True)

    p_av = sub.add_parser('avatar', help='Xuất ảnh đại diện kênh 3D chuẩn 800×800 PNG')
    p_av.add_argument(
        '--out',
        default=os.path.join(ROOT, 'brand', 'avatar-chinh.png'),
        help='Đường dẫn xuất file PNG (mặc định: brand/avatar-chinh.png)',
    )

    for cmd_name, help_txt in (
        ('thumb', 'Xuất thumbnail video dài 16:9 3D (1920×1080 JPG)'),
        ('thumb-short', 'Xuất thumbnail dọc 9:16 3D (1080×1920 JPG)'),
    ):
        p = sub.add_parser(cmd_name, help=help_txt)
        p.add_argument('dir', help='Thư mục tập video hoặc thư mục lưu (vd: videos/tap-01)')
        p.add_argument('--ep', default='01', help='Số tập (vd: 01)')
        p.add_argument('--line1', required=True, help='Dòng tiêu đề lớn thứ nhất (vàng)')
        p.add_argument('--line2', default='', help='Dòng tiêu đề lớn thứ hai (trắng)')
        p.add_argument('--sub', default='', help='Nhãn báo động HUD phụ (vd: CHỈ CÒN 18% PIN)')
        p.add_argument('--set', dest='set', choices=VALID_SETS, default='corridor_blackout', help='Bối cảnh nền 3D')
        p.add_argument('--time', choices=('night', 'day', 'dusk'), default='night', help='Thế giới ánh sáng')
        p.add_argument('--expr', choices=('focused', 'tense', 'sweat', 'shock', 'determined', 'relieved'), default='sweat', help='Biểu cảm Anh Áo Vàng 3D')
        p.add_argument('--hold', choices=('flashlight', 'radio', 'water', 'tool', 'map', 'none'), default='flashlight', help='Vật cầm tay')
        p.add_argument('--out', default=None, help='Đường dẫn xuất file tùy chỉnh')

    return parser


def main(argv=None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.command == 'avatar':
        return cmd_avatar(args)
    if args.command == 'thumb':
        return cmd_thumb(args, short_mode=False)
    if args.command == 'thumb-short':
        return cmd_thumb(args, short_mode=True)
    return 2


if __name__ == '__main__':
    sys.exit(main())
