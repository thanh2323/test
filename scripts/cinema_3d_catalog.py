#!/usr/bin/env python3
"""3D Stylized Cinema Visual Catalog & Motion Demo Generator for Anh Áo Vàng Sinh Tồn.

Renders a 16:9 Long-form-only 3D Cinema inspection poster
(`brand/visual-lab/cinema-3d-catalog.jpg`) containing:
  - Section 01: Expressive 3D Hero (6-expression closeup strip + 6 poses showcase)
  - Section 02: All 7 High-Detail VN 3D Sets (Night & Day Firewatch + Cutaway 3D)
  - Section 03: 16:9 Long-form HUD, Choice A/B & Fern-style pin3d Callouts (0 lint)

Optionally renders the 5.0s (150 frames @ 30fps, 1920×1080) 3D motion demo clip
(`brand/visual-lab/demo-3d-motion.mp4`) via `scripts/render.mjs`.

CLI:
  python3 scripts/cinema_3d_catalog.py [--out brand/visual-lab/cinema-3d-catalog.jpg]
  python3 scripts/cinema_3d_catalog.py --demo-out brand/visual-lab/demo-3d-motion.mp4
"""

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RENDER_MJS = os.path.join(ROOT, 'scripts', 'render.mjs')
FONT_DISPLAY = os.path.join(ROOT, 'assets', 'fonts', 'Anton-Regular.ttf')
FONT_UI = os.path.join(ROOT, 'assets', 'fonts', 'Raleway-Variable.ttf')

RESAMPLE = getattr(Image, 'Resampling', Image).LANCZOS

BG_PAGE = (6, 12, 18)
BG_HEADER = (11, 21, 32)
BG_CARD = (13, 24, 36)
BORDER_CARD = (43, 71, 94)
AMBER = (244, 180, 26)
GOLD = (255, 213, 98)
CYAN = (125, 211, 252)
TEAL = (45, 212, 191)
TEXT_LIGHT = (241, 245, 249)
TEXT_MUTED = (168, 186, 204)

BRAND_SWATCHES = [
    ('#E5A319', 'PARKA'),
    ('#FFD562', 'HIGHLIGHT'),
    ('#2D4034', 'BALO'),
    ('#C8502C', 'CUỘN THẢM'),
    ('#7DD3FC', 'RIM ĐÊM'),
    ('#2DD4BF', 'ĐÈN EXIT'),
]

CATALOG_PROPS_JS = r"""// Sân khấu studio 3D sạch cho dải cận cảnh 6 biểu cảm trong cinema_3d_catalog.py
import * as THREE from 'three';
import { SET_3D } from '/engine/core/ctx.js';
import { createNightStormSkyDome } from '/engine/3d/materials_and_fx.js';
import { createConcreteMaps } from '/engine/3d/pbr_textures.js';

SET_3D.__catalog_studio = scene => {
  scene.background = new THREE.Color('#0c1b28');
  scene.fog = new THREE.FogExp2('#0c1b28', 0.045);

  const skyDome = createNightStormSkyDome();
  scene.add(skyDome);

  const conc = createConcreteMaps('#1d3448', 2, 2, 912);
  const backWall = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 5),
    new THREE.MeshStandardMaterial({ map: conc.map, roughness: 0.85, metalness: 0.08 })
  );
  backWall.position.set(0, 1.5, -1.8);
  backWall.receiveShadow = true;
  scene.add(backWall);

  const backdropGlow = new THREE.PointLight('#38bdf8', 3.6, 5.5, 1.4);
  backdropGlow.position.set(-0.35, 1.55, -1.1);
  scene.add(backdropGlow);

  const hemi = new THREE.HemisphereLight('#8dd5f7', '#0e1924', 0.92);
  const key = new THREE.DirectionalLight('#ffe8c2', 1.65);
  key.position.set(1.8, 2.4, 2.8);
  key.castShadow = true;
  const rimCyan = new THREE.DirectionalLight('#7dd3fc', 2.25);
  rimCyan.position.set(-2.4, 2.0, -1.8);
  const rimAmber = new THREE.DirectionalLight('#ffd562', 1.05);
  rimAmber.position.set(2.2, 1.6, -1.6);
  const fill = new THREE.DirectionalLight('#dbeefa', 0.72);
  fill.position.set(-0.6, 1.5, 3.0);
  scene.add(hemi, key, rimCyan, rimAmber, fill);

  return {
    defaultCam: { pos: [0.16, 1.51, 0.72], lookAt: [0.0, 1.48, 0.0], fov: 32 },
    postfx: {
      exposure: 1.02,
      bloomStrength: 0.16,
      bloomThreshold: 1.18,
      vig: 0.24,
      grain: 0.015,
      envIntensity: 0.16,
      letterbox: 0,
    },
    pins: { face: [0, 1.52, 0] },
    update(t = 0) {
      if (skyDome.material?.uniforms) skyDome.material.uniforms.uTime.value = t;
    },
  };
};
"""


def load_font(path: str, size: int, weight: int | None = None) -> ImageFont.FreeTypeFont:
    font = ImageFont.truetype(path, size)
    if weight is not None:
        try:
            font.set_variation_by_axes([weight])
        except Exception:
            pass
    return font


def hex_to_rgb(hx: str) -> tuple[int, int, int]:
    h = hx.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def build_catalog_scene() -> tuple[dict, list[dict]]:
    """Build one 16:9 3D scene for 6 expressions, 6 poses, 7 VN 3D sets, and 4 HUD/pin3d showcases."""
    shots = []
    meta = []

    def add_shot(
        section: str,
        title: str,
        subtitle: str,
        bg: dict,
        cam: dict | None = None,
        hero3d: dict | bool | None = None,
        props3d: list | None = None,
        els: list | None = None,
        postfx: dict | None = None,
        dur: float = 1.2,
    ):
        idx = len(shots)
        start = shots[-1]['end'] if shots else 0.0
        end = round(start + dur, 2)
        sh = {
            'id': f'cat_{idx:02d}_{section}',
            'start': start,
            'end': end,
            'trans': 'cut',
            'bg': bg,
            'els': els or [],
        }
        if cam is not None:
            sh['cam'] = cam
        if hero3d is not None:
            sh['hero3d'] = hero3d
        if props3d:
            sh['props3d'] = props3d
        if postfx is not None:
            sh['postfx'] = postfx
        shots.append(sh)
        meta.append({
            't': round(start + 0.7, 2),
            'section': section,
            'title': title,
            'subtitle': subtitle,
        })

    # ── SECTION 1A: 6 EXPRESSIONS CLOSEUP STRIP ──────────────────────────────
    expr_specs = [
        ('focused', '1. focused', 'Tập trung · Ánh nhìn thẳng'),
        ('tense', '2. tense', 'Căng thẳng · Nhíu mày 3D'),
        ('sweat', '3. sweat', 'Lo lắng · Giọt mồ hôi 3D'),
        ('shock', '4. shock', 'Sửng sốt · Đồng tử mở to'),
        ('relieved', '5. relieved', 'Nhẹ nhõm · Thở phào'),
        ('determined', '6. determined', 'Quyết tâm · Sẵn sàng'),
    ]
    for expr_id, title, sub in expr_specs:
        add_shot(
            'exprs',
            title,
            sub,
            {'set': '__catalog_studio', 'time': 'night'},
            cam={'mode': 'still', 'pos': [0.18, 1.50, 0.74], 'lookAt': [0.0, 1.48, 0.0], 'fov': 32},
            hero3d={
                'x': 0.0,
                'y': 0.0,
                'z': 0.0,
                'pos': [0.0, 0.0, 0.0],
                'rotY': 0.10,
                'pose': 'closeup_face',
                'expr': expr_id,
                'hold': 'none',
                'beam': False,
            },
            postfx={'letterbox': 0, 'vig': 0.22, 'grain': 0.015},
        )

    # ── SECTION 1B: 6 HERO POSES (TUBE SLEEVES, MOLLE PACK, BEDROLL, 6 HOLDS) ─
    add_shot(
        'poses',
        '1. stand_alert · flashlight',
        'corridor_blackout · Đèn pin volumetric & hạt bụi 3D',
        {'set': 'corridor_blackout', 'time': 'night', 'rain': True},
        cam={'mode': 'still', 'pos': [-0.08, 1.32, 3.25], 'lookAt': [-0.62, 1.04, 1.40], 'fov': 42},
        hero3d={
            'x': -0.78, 'y': 0.0, 'z': 1.50,
            'pos': [-0.78, 0.0, 1.50], 'rotY': 0.52,
            'pose': 'stand_alert', 'expr': 'sweat', 'hold': 'flashlight',
            'beam': True, 'beamLen': 6.0, 'beamRadius': 0.95, 'beamOpacity': 0.24,
        },
        postfx={'letterbox': 0, 'vig': 0.30, 'grain': 0.018},
    )
    add_shot(
        'poses',
        '2. walk_move · radio',
        'flooded_street (dusk) · Đánh tay & bước sải vỉa hè ngập',
        {'set': 'flooded_street', 'time': 'dusk', 'rain': True},
        cam={'mode': 'still', 'pos': [0.35, 1.58, 3.48], 'lookAt': [1.38, 1.32, 1.75], 'fov': 42},
        hero3d={
            'x': 1.48, 'y': 0.36, 'z': 1.85,
            'pos': [1.48, 0.36, 1.85], 'rotY': -0.58,
            'pose': 'walk_move', 'expr': 'determined', 'hold': 'radio', 'actionAt': 0.1,
        },
        postfx={'letterbox': 0, 'vig': 0.26, 'grain': 0.018},
    )
    add_shot(
        'poses',
        '3. crouch_hide · flashlight',
        'basement_b2 · Hạ trọng tâm, đế giày bám sàn, ánh đèn khẩn cấp',
        {'set': 'basement_b2', 'time': 'night'},
        cam={'mode': 'still', 'pos': [-0.05, 1.18, 3.45], 'lookAt': [-1.05, 0.80, 1.75], 'fov': 42},
        hero3d={
            'x': -1.12, 'y': 0.0, 'z': 1.85,
            'pos': [-1.12, 0.0, 1.85], 'rotY': 0.56,
            'pose': 'crouch_hide', 'expr': 'tense', 'hold': 'flashlight',
            'beam': True, 'beamLen': 6.2, 'beamRadius': 0.95, 'beamOpacity': 0.24,
        },
        postfx={'letterbox': 0, 'vig': 0.32, 'grain': 0.018},
    )
    add_shot(
        'poses',
        '4. act_use · tool',
        'supermarket_dark · Ống tay TubeGeometry cong gập & xà beng',
        {'set': 'supermarket_dark', 'time': 'night'},
        cam={'mode': 'still', 'pos': [-0.30, 1.34, 3.45], 'lookAt': [0.68, 1.05, 1.85], 'fov': 42},
        hero3d={
            'x': 0.72, 'y': 0.0, 'z': 1.92,
            'pos': [0.72, 0.0, 1.92], 'rotY': -0.52,
            'pose': 'act_use', 'expr': 'focused', 'hold': 'tool', 'actionAt': 0.1,
        },
        postfx={'letterbox': 0, 'vig': 0.30, 'grain': 0.018},
    )
    add_shot(
        'poses',
        '5. lookout_radio · BACK 3/4',
        'Balo #2D4034 · Dây MOLLE · Carabiner · Bi-đông · Cuộn thảm #C8502C',
        {'set': 'rooftop_storm', 'time': 'day'},
        cam={'mode': 'still', 'pos': [-1.52, 1.44, 2.48], 'lookAt': [-0.78, 1.16, 1.08], 'fov': 38},
        hero3d={
            'x': -0.78, 'y': 0.0, 'z': 1.08,
            'pos': [-0.78, 0.0, 1.08], 'rotY': 2.65,
            'pose': 'lookout_radio', 'expr': 'determined', 'hold': 'radio', 'actionAt': 0.1,
        },
        postfx={'letterbox': 0, 'vig': 0.22, 'grain': 0.016},
    )
    add_shot(
        'poses',
        '6. closeup_face · map',
        'Cận trung cảnh · Dây rút cổ áo · Bản đồ sinh tồn cầm 2 tay',
        {'set': '__catalog_studio', 'time': 'night'},
        cam={'mode': 'still', 'pos': [0.34, 1.32, 1.42], 'lookAt': [0.0, 1.24, 0.05], 'fov': 34},
        hero3d={
            'x': 0.0, 'y': 0.0, 'z': 0.0,
            'pos': [0.0, 0.0, 0.0], 'rotY': 0.24,
            'pose': 'closeup_face', 'expr': 'shock', 'hold': 'map', 'beam': False,
        },
        postfx={'letterbox': 0, 'vig': 0.22, 'grain': 0.015},
    )

    # ── SECTION 2: ALL 7 HIGH-DETAIL VN 3D SETS (8 CARDS) ────────────────────
    set_specs = [
        (
            'corridor_blackout · NIGHT',
            'Hành lang tầng 14 · Cửa EXIT #2DD4BF · Mưa bão & bóng rình rập',
            {'set': 'corridor_blackout', 'time': 'night', 'rain': True, 'lightning': True},
            {'letterbox': 0, 'vig': 0.34, 'grain': 0.018},
        ),
        (
            'rooftop_storm · DAY',
            'Sân thượng tầng 20 · Bồn Inox · Bạt hứng mưa · Trời Firewatch 3D',
            {'set': 'rooftop_storm', 'time': 'day'},
            {'letterbox': 0, 'vig': 0.24, 'grain': 0.016},
        ),
        (
            'rooftop_storm · NIGHT',
            'Sân thượng bão đêm · Đèn tòa nhà & chớp sét · Mưa rào 3D',
            {'set': 'rooftop_storm', 'time': 'night', 'rain': True, 'lightning': True},
            {'letterbox': 0, 'vig': 0.34, 'grain': 0.018},
        ),
        (
            'cutaway_3d · TACTICAL',
            'Mặt cắt chung cư kiểu Fern · 4 tầng + thang máy + tuyến A/B phát sáng',
            {'set': 'cutaway_3d', 'time': 'night', 'rain': True},
            {'letterbox': 0, 'vig': 0.30, 'grain': 0.016},
        ),
        (
            'basement_b2 · NIGHT',
            'Hầm xe B2 ngập nước · Đèn khẩn cấp xoay · Ô tô & gợn sóng 3D',
            {'set': 'basement_b2', 'time': 'night', 'rain': True},
            {'letterbox': 0, 'vig': 0.34, 'grain': 0.018},
        ),
        (
            'supermarket_dark · NIGHT',
            'Siêu thị tối đèn · Kệ hàng InstancedMesh · Tủ mát & xe đẩy lật',
            {'set': 'supermarket_dark', 'time': 'night', 'rain': True},
            {'letterbox': 0, 'vig': 0.34, 'grain': 0.018},
        ),
        (
            'flooded_street · DAY',
            'Phố nhà ống VN ngập lụt · Cột điện · Xe máy & dòng nước phản chiếu',
            {'set': 'flooded_street', 'time': 'day', 'rain': True},
            {'letterbox': 0, 'vig': 0.26, 'grain': 0.016},
        ),
        (
            'forest_camp · NIGHT',
            'Trại rừng thông cao nguyên · Lều sáng đèn · Lửa trại & tia trăng',
            {'set': 'forest_camp', 'time': 'night'},
            {'letterbox': 0, 'vig': 0.32, 'grain': 0.016},
        ),
    ]
    for title, sub, bg, pfx in set_specs:
        add_shot('sets', title, sub, bg, postfx=pfx)

    # ── SECTION 3: 16:9 CINEMA HUD, CHOICE A/B & FERN PIN3D CALLOUTS (0 LINT) ─
    add_shot(
        'hud16',
        '3.1 · 16:9 NIGHT · HUD + RADAR + CHOICE A/B + PIN3D + SFX',
        'Hành lang tầng 14 · Kính mờ #F4B41A · Thẻ A/B nằm gọn trên cinema_bars 42px',
        {'set': 'corridor_blackout', 'time': 'night', 'rain': True},
        els=[
            {
                'type': 'hud_panel',
                'day': 3,
                'time': '22:15',
                'location': 'CHUNG CƯ TẦNG 14 · MẤT ĐIỆN',
                'stats': [
                    {'label': 'NƯỚC', 'val': [38, 34], 'color': '#38BDF8'},
                    {'label': 'PIN ĐÈN', 'val': [22, 18], 'color': '#EF4444'},
                    {'label': 'THỂ LỰC', 'val': 72, 'color': '#22C55E'},
                ],
            },
            {
                'type': 'radar_map',
                'title': 'RADAR · TẦNG 14',
                'player': [0.42, 0.50],
                'threats': [{'x': 0.82, 'y': 0.50, 'label': 'TIẾNG ĐỘNG'}],
            },
            {
                'type': 'callout',
                'pinName': 'exit_door',
                'bx': 1210,
                'by': 285,
                'title': 'CỬA THOÁT HIỂM B',
                'text': 'Phát hiện bóng người sau khe cửa',
                'tone': 'red',
            },
            {'type': 'sfx_text', 'text': 'CỘP... CỘP...', 'x': 1420, 'y': 500, 'tone': 'red', 'size': 42, 'rot': -0.06},
            {
                'type': 'choice_ab',
                'countdown': 5,
                'a': {'title': 'Lên sân thượng hứng nước mưa', 'sub': 'An toàn hơn · Mất 30% thể lực leo 6 tầng'},
                'b': {'title': 'Xuống hầm xe tìm thùng nước', 'sub': 'Đủ nước 5 ngày · Qua cầu thang có tiếng động'},
            },
            {'type': 'cinema_bars', 'h': 42},
        ],
        dur=2.0,
    )

    add_shot(
        'hud16',
        '3.2 · 16:9 TACTICAL · CUTAWAY 3D + 3 PIN3D CALLOUTS KIỂU FERN',
        'Chiếu tọa độ 3D thật (rooftop_a, floor_14, basement_b2) qua projectWorldToScreen',
        {'set': 'cutaway_3d', 'time': 'night', 'rain': True},
        cam={
            'mode': 'orbit',
            'center': [0.0, 5.75, 0.0],
            'startAngle': -0.22,
            'angle': 0.28,
            'radiusFrom': 24.8,
            'radiusTo': 24.0,
            'yFrom': 7.8,
            'yTo': 8.2,
            'fov': 31,
        },
        els=[
            {
                'type': 'hud_panel',
                'day': 3,
                'time': '22:18',
                'location': 'SƠ ĐỒ TÒA NHÀ · CHỌN LỐI',
                'stats': [
                    {'label': 'NƯỚC', 'val': 34, 'color': '#38BDF8'},
                    {'label': 'PIN ĐÈN', 'val': 18, 'color': '#EF4444'},
                    {'label': 'THỂ LỰC', 'val': 72, 'color': '#22C55E'},
                ],
            },
            {
                'type': 'callout',
                'pinName': 'rooftop_a',
                'bx': 1460,
                'by': 95,
                'title': 'PHƯƠNG ÁN A · SÂN THƯỢNG',
                'text': 'Hứng nước mưa · Lộ trình an toàn hơn',
                'tone': 'amber',
            },
            {
                'type': 'callout',
                'pinName': 'floor_14',
                'bx': 48,
                'by': 430,
                'title': 'VỊ TRÍ HIỆN TẠI · TẦNG 14',
                'text': 'Thang máy kẹt · Hành lang mất điện',
                'tone': 'cyan',
            },
            {
                'type': 'callout',
                'pinName': 'basement_b2',
                'bx': 1460,
                'by': 690,
                'title': 'PHƯƠNG ÁN B · HẦM XE B2',
                'text': 'Ngập 1.8m · Nhiều vật tư nhưng rủi ro cao',
                'tone': 'red',
            },
            {
                'type': 'subtitle_cinema',
                'text': '“Cùng một tòa nhà, nhưng hướng đi lên và hướng đi xuống quyết định 72 giờ kế tiếp.”',
                'y': 982,
            },
            {'type': 'cinema_bars', 'h': 42},
        ],
        dur=2.0,
    )

    add_shot(
        'hud16',
        '3.3 · 16:9 DAY · FIREWATCH 3D + INVENTORY + PIN3D + SUBTITLE',
        'Sân thượng sau bão · Bồn Inox · Chỉ số nước tăng 82% · Phụ đề điện ảnh',
        {'set': 'rooftop_storm', 'time': 'day'},
        els=[
            {
                'type': 'hud_panel',
                'day': 5,
                'time': '11:30',
                'location': 'SÂN THƯỢNG TẦNG 20 · SAU BÃO',
                'stats': [
                    {'label': 'NƯỚC', 'val': [64, 82], 'color': '#38BDF8'},
                    {'label': 'PIN ĐÈN', 'val': 65, 'color': '#F4B41A'},
                    {'label': 'THỂ LỰC', 'val': 58, 'color': '#22C55E'},
                ],
            },
            {
                'type': 'inventory_popup',
                'title': 'VẬT TƯ THU ĐƯỢC',
                'x': 46,
                'y': 274,
                'items': [
                    {'name': 'Nước mưa lọc sạch', 'delta': '+12L', 'tone': 'green'},
                    {'name': 'Pin bộ đàm', 'delta': '-5%', 'tone': 'red'},
                ],
            },
            {
                'type': 'callout',
                'pinName': 'inox_tank',
                'bx': 1280,
                'by': 145,
                'title': 'BỒN INOX 1.000 LÍT',
                'text': 'Đã cạn đáy · Chuyển sang hứng bạt mưa',
                'tone': 'amber',
            },
            {
                'type': 'subtitle_cinema',
                'text': '“Hứng được 12 lít nước mưa. Nhưng bộ đàm vừa bắt được tín hiệu từ tòa bên cạnh...”',
                'y': 982,
            },
            {'type': 'cinema_bars', 'h': 42},
        ],
        dur=2.0,
    )

    add_shot(
        'hud16',
        '3.4 · 16:9 B2 NIGHT · PIN3D + RADAR + CHOICE A/B (PICKED A)',
        'Hầm xe B2 ngập nước · Bám điểm đèn khẩn cấp & trạng thái chốt phương án A',
        {'set': 'basement_b2', 'time': 'night', 'rain': True},
        els=[
            {
                'type': 'hud_panel',
                'day': 4,
                'time': '01:40',
                'location': 'HẦM XE B2 · NGẬP 1.8M',
                'stats': [
                    {'label': 'NƯỚC', 'val': 30, 'color': '#38BDF8'},
                    {'label': 'PIN ĐÈN', 'val': [18, 14], 'color': '#EF4444'},
                    {'label': 'THỂ LỰC', 'val': 64, 'color': '#22C55E'},
                ],
            },
            {
                'type': 'radar_map',
                'title': 'RADAR · HẦM B2',
                'player': [0.38, 0.54],
                'threats': [{'x': 0.78, 'y': 0.44, 'label': 'LỐI BỊ CHẶN'}],
            },
            {
                'type': 'callout',
                'pinName': 'emergency_beacon',
                'bx': 1150,
                'by': 160,
                'title': 'ĐÈN KHẨN CẤP KHU B2',
                'text': 'Chớp xoay 360° · Nguồn điện dự phòng sắp cạn',
                'tone': 'cyan',
            },
            {
                'type': 'choice_ab',
                'countdown': 5,
                'pick': 'a',
                'pickAt': 0.4,
                'a': {'title': 'Leo lên nóc xe quan sát lối thoát', 'sub': 'Tránh nước ngập · Tiết kiệm 15% pin', 'pct': 74},
                'b': {'title': 'Lội thẳng về phía buồng bảo vệ', 'sub': 'Nước ngập sâu · Có nguy cơ chập điện', 'pct': 26},
            },
            {'type': 'cinema_bars', 'h': 42},
        ],
        dur=2.0,
    )

    scene = {
        'mode': '3d',
        'width': 1920,
        'height': 1080,
        'fps': 30,
        'theme': 'night',
        'shots': shots,
    }
    return scene, meta


def build_motion_demo_scene() -> dict:
    """Build the 5.0s (150 frames @ 30fps, 1920×1080) 3D motion demo scene."""
    return {
        'mode': '3d',
        'width': 1920,
        'height': 1080,
        'fps': 30,
        'theme': 'night',
        'shots': [
            {
                'id': 'demo_corridor',
                'start': 0.0,
                'end': 2.5,
                'trans': 'cut',
                'bg': {'set': 'corridor_blackout', 'time': 'night', 'rain': True, 'lightning': True},
                'cam': {'mode': 'over_shoulder_push', 'speed': 0.22},
                'els': [
                    {
                        'type': 'hud_panel',
                        'day': 3,
                        'time': '22:15',
                        'location': 'CHUNG CƯ TẦNG 14 · MẤT ĐIỆN',
                        'stats': [
                            {'label': 'NƯỚC', 'val': [38, 34], 'color': '#38BDF8'},
                            {'label': 'PIN ĐÈN', 'val': [22, 18], 'color': '#EF4444'},
                            {'label': 'THỂ LỰC', 'val': 72, 'color': '#22C55E'},
                        ],
                    },
                    {
                        'type': 'radar_map',
                        'title': 'RADAR · TẦNG 14',
                        'player': [0.42, 0.50],
                        'threats': [{'x': 0.82, 'y': 0.50, 'label': 'TIẾNG ĐỘNG'}],
                    },
                    {'type': 'cinema_bars', 'h': 42},
                ],
            },
            {
                'id': 'demo_cutaway',
                'start': 2.5,
                'end': 5.0,
                'trans': 'fade',
                'transDur': 0.38,
                'bg': {'set': 'cutaway_3d', 'time': 'night', 'rain': True},
                'cam': {
                    'mode': 'orbit',
                    'center': [0.0, 5.75, 0.0],
                    'startAngle': -0.26,
                    'angle': 0.48,
                    'radiusFrom': 25.2,
                    'radiusTo': 22.8,
                    'yFrom': 7.6,
                    'yTo': 8.3,
                    'fov': 31,
                },
                'els': [
                    {
                        'type': 'hud_panel',
                        'day': 3,
                        'time': '22:18',
                        'location': 'SƠ ĐỒ TÒA NHÀ · CHỌN LỐI',
                        'stats': [
                            {'label': 'NƯỚC', 'val': 34, 'color': '#38BDF8'},
                            {'label': 'PIN ĐÈN', 'val': 18, 'color': '#EF4444'},
                            {'label': 'THỂ LỰC', 'val': 72, 'color': '#22C55E'},
                        ],
                    },
                    {
                        'type': 'callout',
                        'pinName': 'rooftop_a',
                        'bx': 1460,
                        'by': 95,
                        'title': 'PHƯƠNG ÁN A · SÂN THƯỢNG',
                        'text': 'Hứng nước mưa · Lộ trình an toàn hơn',
                        'tone': 'amber',
                    },
                    {
                        'type': 'callout',
                        'pinName': 'floor_14',
                        'bx': 48,
                        'by': 430,
                        'title': 'VỊ TRÍ HIỆN TẠI · TẦNG 14',
                        'text': 'Thang máy kẹt · Chỉ còn 18% pin',
                        'tone': 'cyan',
                    },
                    {
                        'type': 'callout',
                        'pinName': 'basement_b2',
                        'bx': 1460,
                        'by': 690,
                        'title': 'PHƯƠNG ÁN B · HẦM XE B2',
                        'text': 'Ngập 1.8m · Rủi ro cao nhưng nhiều nước',
                        'tone': 'red',
                    },
                    {'type': 'cinema_bars', 'h': 42},
                ],
            },
        ],
    }


def render_batch_stills(scene: dict, times: list[float], props_js: str | None = None, run_lint: bool = True) -> tuple[list[Image.Image], str]:
    """Render all requested timestamps in a single Chromium run via scripts/render.mjs --stills."""
    tmp_dir = tempfile.mkdtemp(prefix='.aav-cat3d-', dir=ROOT)
    try:
        scene_path = os.path.join(tmp_dir, 'scene.json')
        stills_dir = os.path.join(tmp_dir, 'stills')
        with open(scene_path, 'w', encoding='utf-8') as f:
            json.dump(scene, f, ensure_ascii=False, indent=2)
        if props_js:
            with open(os.path.join(tmp_dir, 'props.js'), 'w', encoding='utf-8') as f:
                f.write(props_js)

        stills_arg = ','.join(str(t) for t in times)
        cmd = [
            'node', RENDER_MJS,
            scene_path,
            os.path.join(tmp_dir, 'out.mp4'),
            '--stills', stills_arg,
            '--dir', stills_dir,
        ]
        if not run_lint:
            cmd.append('--no-lint')
        proc = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
        combined = (proc.stdout + '\n' + proc.stderr).strip()
        if proc.returncode != 0:
            raise RuntimeError(f'render.mjs failed (code {proc.returncode}):\n{combined}')

        images = []
        for t in times:
            p = os.path.join(stills_dir, f't_{t}.jpg')
            if not os.path.isfile(p):
                t_str = str(int(t)) if float(t).is_integer() else str(t)
                p = os.path.join(stills_dir, f't_{t_str}.jpg')
            if not os.path.isfile(p):
                raise RuntimeError(f'Missing still for t={t} in {stills_dir}')
            with Image.open(p) as im:
                images.append(im.convert('RGB').copy())
        return images, combined
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def render_motion_demo(out_mp4: str) -> dict:
    """Render the 5.0s 30fps 1920×1080 3D motion demo via scripts/render.mjs."""
    out_abs = os.path.abspath(out_mp4)
    os.makedirs(os.path.dirname(out_abs), exist_ok=True)
    scene = build_motion_demo_scene()

    tmp_dir = tempfile.mkdtemp(prefix='.aav-demo3d-', dir='/tmp')
    try:
        scene_path = os.path.join(tmp_dir, 'scene.json')
        with open(scene_path, 'w', encoding='utf-8') as f:
            json.dump(scene, f, ensure_ascii=False, indent=2)

        cmd = ['node', RENDER_MJS, scene_path, out_abs]
        proc = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
        combined = (proc.stdout + '\n' + proc.stderr).strip()
        if proc.returncode != 0:
            raise RuntimeError(f'Demo render failed (code {proc.returncode}):\n{combined}')
        if 'Vấn đề hình ảnh:' in combined:
            raise RuntimeError(f'Demo scene reported browser lint issues:\n{combined}')
        return {'path': out_abs, 'log': combined}
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def draw_section_heading(draw: ImageDraw.ImageDraw, x: int, y: int, num: str, title: str, right_note: str, inner_w: int):
    f_num = load_font(FONT_DISPLAY, 32)
    f_title = load_font(FONT_DISPLAY, 32)
    f_note = load_font(FONT_UI, 20, weight=700)

    draw.rounded_rectangle([x, y + 2, x + 54, y + 40], radius=6, fill=AMBER)
    draw.text((x + 27, y + 20), num, font=f_num, fill=(9, 16, 23), anchor='mm')
    draw.text((x + 70, y + 21), title, font=f_title, fill=TEXT_LIGHT, anchor='lm')
    draw.text((x + inner_w, y + 22), right_note, font=f_note, fill=CYAN, anchor='rm')
    draw.line([(x, y + 48), (x + inner_w, y + 48)], fill=(35, 58, 78), width=2)


def draw_card(
    canvas: Image.Image,
    draw: ImageDraw.ImageDraw,
    x: int,
    y: int,
    w: int,
    img_h: int,
    cap_h: int,
    img: Image.Image,
    title: str,
    subtitle: str,
):
    total_h = img_h + cap_h
    draw.rounded_rectangle([x - 1, y - 1, x + w + 1, y + total_h + 1], radius=12, fill=BG_CARD, outline=BORDER_CARD, width=2)

    resized = img.resize((w, img_h), resample=RESAMPLE)
    canvas.paste(resized, (x, y))

    draw.line([(x, y + img_h), (x + w, y + img_h)], fill=BORDER_CARD, width=2)

    f_t = load_font(FONT_UI, 20 if w >= 1000 else 18 if w >= 550 else 15, weight=800)
    f_s = load_font(FONT_UI, 16 if w >= 1000 else 14 if w >= 550 else 12, weight=600)
    cy = y + img_h + cap_h // 2
    tb = draw.textbbox((0, 0), title, font=f_t)
    sb = draw.textbbox((0, 0), subtitle, font=f_s)
    tw = tb[2] - tb[0]
    sw = sb[2] - sb[0]

    if w >= 720 and (tw + sw + 52) <= w:
        draw.text((x + 16, cy), title, font=f_t, fill=GOLD, anchor='lm')
        draw.text((x + w - 16, cy), subtitle, font=f_s, fill=TEXT_MUTED, anchor='rm')
    else:
        draw.text((x + 12, y + img_h + 14), title, font=f_t, fill=GOLD, anchor='lm')
        draw.text((x + 12, y + img_h + 32), subtitle, font=f_s, fill=TEXT_MUTED, anchor='lm')


def generate_catalog(out_path: str) -> dict:
    scene, meta = build_catalog_scene()
    imgs, log = render_batch_stills(
        scene,
        [m['t'] for m in meta],
        props_js=CATALOG_PROPS_JS,
        run_lint=True,
    )

    if 'Vấn đề hình ảnh:' in log:
        raise RuntimeError(f'Cinema 3D catalog reported browser lint issues:\n{log}')

    expr_items = [(m, im) for m, im in zip(meta, imgs) if m['section'] == 'exprs']
    pose_items = [(m, im) for m, im in zip(meta, imgs) if m['section'] == 'poses']
    set_items = [(m, im) for m, im in zip(meta, imgs) if m['section'] == 'sets']
    hud_items = [(m, im) for m, im in zip(meta, imgs) if m['section'] == 'hud16']

    W_PAGE = 2560
    M = 60
    INNER_W = W_PAGE - 2 * M  # 2440

    HEADER_H = 180
    SEC_HEAD_H = 62

    # Section 1A: 6-expression closeup strip (6×1, 390×219 + 44 cap = 263)
    G_EXP = 20
    E_W = (INNER_W - 5 * G_EXP) // 6  # 390
    E_IMG_H = 219
    E_CAP_H = 44
    E_CARD_H = E_IMG_H + E_CAP_H  # 263

    # Section 1B: 6 Hero poses (3×2, 796×448 + 46 cap = 494)
    G1 = 26
    P_W = (INNER_W - 2 * G1) // 3  # 796
    P_IMG_H = 448
    P_CAP_H = 46
    P_CARD_H = P_IMG_H + P_CAP_H  # 494
    SEC1_H = SEC_HEAD_H + E_CARD_H + 22 + P_CARD_H * 2 + 24

    # Section 2: All 7 VN 3D sets + Day/Night contrast (4×2 = 8 tiles, 592×333 + 46 cap = 379)
    G2 = 24
    S_W = (INNER_W - 3 * G2) // 4  # 592
    S_IMG_H = 333
    S_CAP_H = 46
    S_CARD_H = S_IMG_H + S_CAP_H  # 379
    SEC2_H = SEC_HEAD_H + S_CARD_H * 2 + 24

    # Section 3: 16:9 Cinema HUD, Choice A/B & pin3d Callouts (2×2 grid, ZERO Shorts panels)
    G3 = 28
    H16_W = (INNER_W - G3) // 2  # 1206
    H16_IMG_H = 678
    H16_CAP_H = 48
    H16_CARD_H = H16_IMG_H + H16_CAP_H  # 726
    SEC3_H = SEC_HEAD_H + H16_CARD_H * 2 + 24

    FOOTER_H = 68
    GAP_SEC = 42
    H_PAGE = HEADER_H + 34 + SEC1_H + GAP_SEC + SEC2_H + GAP_SEC + SEC3_H + 36 + FOOTER_H

    canvas = Image.new('RGB', (W_PAGE, H_PAGE), BG_PAGE)
    draw = ImageDraw.Draw(canvas)

    # ── HEADER BANNER ────────────────────────────────────────────────────────
    draw.rectangle([0, 0, W_PAGE, HEADER_H], fill=BG_HEADER)
    draw.rectangle([0, 0, W_PAGE, 8], fill=AMBER)
    draw.line([(0, HEADER_H), (W_PAGE, HEADER_H)], fill=BORDER_CARD, width=2)

    f_h1 = load_font(FONT_DISPLAY, 54)
    f_h2 = load_font(FONT_UI, 22, weight=700)
    f_sw = load_font(FONT_UI, 14, weight=800)
    f_hex = load_font(FONT_UI, 13, weight=700)

    draw.text((M, 64), 'ANH ÁO VÀNG SINH TỒN — 3D STYLIZED CINEMA CATALOG', font=f_h1, fill=GOLD, anchor='lm')
    draw.text(
        (M, 126),
        'Three.js WebGL2 (ACES Filmic + GTAO + UnrealBloom) · Chuẩn 16:9 Long-form Only · Hero 3D, 7 Bối cảnh VN & pin3d Callouts',
        font=f_h2,
        fill=TEXT_MUTED,
        anchor='lm',
    )

    sw_w = 114
    sw_gap = 12
    sw_total = len(BRAND_SWATCHES) * sw_w + (len(BRAND_SWATCHES) - 1) * sw_gap
    sw_x0 = W_PAGE - M - sw_total
    for i, (hx, lbl) in enumerate(BRAND_SWATCHES):
        sx = sw_x0 + i * (sw_w + sw_gap)
        sy = 46
        draw.rounded_rectangle([sx, sy, sx + sw_w, sy + 92], radius=10, fill=BG_CARD, outline=BORDER_CARD, width=2)
        draw.rounded_rectangle([sx + 8, sy + 8, sx + sw_w - 8, sy + 44], radius=6, fill=hex_to_rgb(hx))
        draw.text((sx + sw_w // 2, sy + 60), lbl, font=f_sw, fill=TEXT_LIGHT, anchor='mm')
        draw.text((sx + sw_w // 2, sy + 78), hx, font=f_hex, fill=TEXT_MUTED, anchor='mm')

    # ── SECTION 01: EXPRESSIVE 3D HERO (6 EXPRESSIONS + 6 POSES) ─────────────
    y = HEADER_H + 34
    draw_section_heading(
        draw, M, y, '01',
        'NHÂN VẬT 3D ANH ÁO VÀNG (6 BIỂU CẢM CẬN CẢNH + 6 TƯ THẾ & BALO MOLLE)',
        'Ống tay TubeGeometry liền khối · Balo #2D4034 · Cuộn thảm #C8502C · Mặt 512×512 cached',
        INNER_W,
    )
    y += SEC_HEAD_H

    for idx, (m, im) in enumerate(expr_items):
        cx = M + idx * (E_W + G_EXP)
        draw_card(canvas, draw, cx, y, E_W, E_IMG_H, E_CAP_H, im, m['title'], m['subtitle'])
    y += E_CARD_H + 22

    for idx, (m, im) in enumerate(pose_items):
        col = idx % 3
        row = idx // 3
        cx = M + col * (P_W + G1)
        cy = y + row * (P_CARD_H + 24)
        draw_card(canvas, draw, cx, cy, P_W, P_IMG_H, P_CAP_H, im, m['title'], m['subtitle'])
    y += P_CARD_H * 2 + 24 + GAP_SEC

    # ── SECTION 02: 7 HIGH-DETAIL VN 3D SETS ─────────────────────────────────
    draw_section_heading(
        draw, M, y, '02',
        '7 BỐI CẢNH 3D BẢN ĐỊA VIỆT NAM CHI TIẾT CAO (ĐÊM BÃO · BAN NGÀY FIREWATCH · CUTAWAY 3D)',
        'corridor · rooftop (Day/Night) · cutaway_3d · basement_b2 · supermarket · flooded · forest_camp',
        INNER_W,
    )
    y += SEC_HEAD_H
    for idx, (m, im) in enumerate(set_items):
        col = idx % 4
        row = idx // 4
        cx = M + col * (S_W + G2)
        cy = y + row * (S_CARD_H + 24)
        draw_card(canvas, draw, cx, cy, S_W, S_IMG_H, S_CAP_H, im, m['title'], m['subtitle'])
    y += S_CARD_H * 2 + 24 + GAP_SEC

    # ── SECTION 03: 16:9 CINEMA HUD, CHOICE A/B & PIN3D CALLOUTS ─────────────
    draw_section_heading(
        draw, M, y, '03',
        'GIAO DIỆN 16:9 LONG-FORM · CHOICE A/B · CHÚ THÍCH PIN3D KIỂU FERN',
        '100% Ngang 16:9 (Bỏ Shorts) · Kiểm định trực tiếp trên Engine 3D · 0 lỗi browser lint',
        INNER_W,
    )
    y += SEC_HEAD_H
    for idx, (m, im) in enumerate(hud_items):
        col = idx % 2
        row = idx // 2
        cx = M + col * (H16_W + G3)
        cy = y + row * (H16_CARD_H + 24)
        draw_card(canvas, draw, cx, cy, H16_W, H16_IMG_H, H16_CAP_H, im, m['title'], m['subtitle'])

    # ── FOOTER ───────────────────────────────────────────────────────────────
    fy = H_PAGE - FOOTER_H
    draw.rectangle([0, fy, W_PAGE, H_PAGE], fill=BG_HEADER)
    draw.line([(0, fy), (W_PAGE, fy)], fill=BORDER_CARD, width=2)
    f_foot = load_font(FONT_UI, 19, weight=700)
    draw.text(
        (M, fy + FOOTER_H // 2),
        '@AnhAoVangSinhTon · 3D Stylized Cinema Catalog · 6 Expressions · 6 Poses · 7 VN 3D Sets · 16:9 Long-form HUD & pin3d',
        font=f_foot,
        fill=TEXT_MUTED,
        anchor='lm',
    )
    draw.text(
        (W_PAGE - M, fy + FOOTER_H // 2),
        f'Three.js WebGL2 Verified · {W_PAGE}×{H_PAGE}px · 0 Browser Lint Issues',
        font=f_foot,
        fill=TEAL,
        anchor='rm',
    )

    out_abs = os.path.abspath(out_path)
    os.makedirs(os.path.dirname(out_abs), exist_ok=True)
    canvas.save(out_abs, format='JPEG', quality=93, optimize=True)
    return {'path': out_abs, 'width': W_PAGE, 'height': H_PAGE, 'tiles': len(imgs)}


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(
        description='Tạo bảng mẫu thị giác 3D Stylized Cinema Catalog (16:9 Long-form Only) và demo 30fps.'
    )
    parser.add_argument(
        '--out',
        default=os.path.join(ROOT, 'brand', 'visual-lab', 'cinema-3d-catalog.jpg'),
        help='Đường dẫn xuất catalog JPG (mặc định: brand/visual-lab/cinema-3d-catalog.jpg)',
    )
    parser.add_argument(
        '--demo-out',
        default=None,
        help='Nếu truyền đường dẫn .mp4, render luôn clip demo 3D 5s @ 30fps 1920×1080',
    )
    parser.add_argument(
        '--demo-only',
        action='store_true',
        help='Chỉ render clip demo --demo-out mà không render lại ảnh catalog',
    )
    args = parser.parse_args(argv)

    if not args.demo_only:
        info = generate_catalog(args.out)
        print(f"Cinema 3D Catalog {info['width']}×{info['height']} ({info['tiles']} tiles) -> {info['path']}")

    if args.demo_out:
        demo_res = render_motion_demo(args.demo_out)
        print(f"3D Motion Demo (5.0s @ 30fps 1920×1080) -> {demo_res['path']}")

    return 0


if __name__ == '__main__':
    sys.exit(main())
