#!/usr/bin/env python3
"""Visual Catalog Generator for Anh Áo Vàng Sinh Tồn.

Renders all 6 Hero poses, all 7 VN survival world sets (Night & Day), and both
16:9 Long-form + 9:16 Shorts HUD/Radar/Choice A-B/Captions compositions through
the real Survival Engine (`scripts/render.mjs --stills`) and composes a single
high-resolution inspection poster: `brand/visual-lab/survival-catalog.jpg`.

CLI:
  python3 scripts/survival_catalog.py [--out brand/visual-lab/survival-catalog.jpg]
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


def build_16x9_catalog_scene() -> tuple[dict, list[dict]]:
    """Build one 16:9 scene containing all 6 poses, 8 world sets, and 2 HUD showcases."""
    shots = []
    meta = []

    def add_shot(section: str, title: str, subtitle: str, bg: dict, els: list, grain: float = 0.032, vig: float = 0.36):
        idx = len(shots)
        shots.append({
            'start': idx,
            'end': idx + 1,
            'bg': bg,
            'cam': 'still',
            'postfx': {
                'grain': grain,
                'vig': vig,
            },
            'els': els,
        })
        meta.append({
            't': round(idx + 0.6, 2),
            'section': section,
            'title': title,
            'subtitle': subtitle,
        })

    # ── SECTION 1: 6 HERO POSES ──────────────────────────────────────────────
    add_shot(
        'poses',
        '1. stand_alert',
        'expr: sweat · hold: flashlight · Night Rim',
        {'set': 'corridor_blackout', 'time': 'night', 'rain': True},
        [
            {'type': 'hero_aovang', 'x': 720, 'y': 950, 's': 1.98, 'facing': 1, 'pose': 'stand_alert', 'expr': 'sweat', 'hold': 'flashlight', 'beam': True, 'beamLen': 780, 'beamAlpha': 0.42},
        ],
    )
    add_shot(
        'poses',
        '2. walk_move',
        'expr: determined · hold: radio · Dusk',
        {'set': 'flooded_street', 'time': 'dusk', 'rain': True},
        [
            {'type': 'hero_aovang', 'x': 920, 'y': 955, 's': 1.98, 'facing': 1, 'pose': 'walk_move', 'expr': 'determined', 'hold': 'radio', 'actionAt': 0.1},
        ],
    )
    add_shot(
        'poses',
        '3. crouch_hide',
        'expr: tense · hold: flashlight · B2',
        {'set': 'basement_b2', 'time': 'night'},
        [
            {'type': 'hero_aovang', 'x': 760, 'y': 965, 's': 2.08, 'facing': 1, 'pose': 'crouch_hide', 'expr': 'tense', 'hold': 'flashlight', 'beam': True, 'beamLen': 760, 'beamAlpha': 0.42},
        ],
    )
    add_shot(
        'poses',
        '4. act_use',
        'expr: focused · hold: tool · Hành động',
        {'set': 'supermarket_dark', 'time': 'night'},
        [
            {'type': 'hero_aovang', 'x': 880, 'y': 955, 's': 1.98, 'facing': 1, 'pose': 'act_use', 'expr': 'focused', 'hold': 'tool', 'actionAt': 0.1},
        ],
    )
    add_shot(
        'poses',
        '5. closeup_face',
        'expr: shock · hold: radio · Cận cảnh',
        {'set': 'corridor_blackout', 'time': 'night', 'rain': True},
        [
            {'type': 'hero_aovang', 'x': 940, 'y': 645, 's': 1.48, 'facing': 1, 'pose': 'closeup_face', 'expr': 'shock', 'hold': 'radio', 'actionAt': 0.1},
        ],
    )
    add_shot(
        'poses',
        '6. wide_silhouette',
        'expr: relieved · hold: flashlight · Toàn cảnh',
        {'set': 'rooftop_storm', 'time': 'day'},
        [
            {'type': 'hero_aovang', 'x': 860, 'y': 930, 's': 2.25, 'facing': 1, 'pose': 'wide_silhouette', 'expr': 'relieved', 'hold': 'flashlight', 'beam': True, 'beamLen': 620, 'beamAlpha': 0.24, 'rimColor': '#FFE099'},
        ],
        grain=0.022,
        vig=0.22,
    )

    # ── SECTION 2: ALL 7 VN WORLD SETS (NIGHT & DAY) ─────────────────────────
    add_shot(
        'sets',
        'corridor_blackout · NIGHT',
        'Hành lang tầng 14 · Cửa EXIT #2DD4BF · Mưa bão',
        {'set': 'corridor_blackout', 'time': 'night', 'rain': True},
        [
            {'type': 'prop', 'kind': 'danger_shadow', 'x': 1152, 'y': 742, 's': 0.85},
            {'type': 'hero_aovang', 'x': 620, 'y': 905, 's': 1.38, 'facing': 1, 'pose': 'stand_alert', 'expr': 'sweat', 'hold': 'flashlight', 'beam': True},
        ],
    )
    add_shot(
        'sets',
        'basement_b2 · NIGHT',
        'Hầm xe B2 · Cột sọc vàng-đen · Đèn khẩn cấp',
        {'set': 'basement_b2', 'time': 'night'},
        [
            {'type': 'prop', 'kind': 'battery_pack', 'x': 1340, 'y': 870, 's': 0.95},
            {'type': 'prop', 'kind': 'door_lock', 'x': 1560, 'y': 620, 's': 0.9},
            {'type': 'hero_aovang', 'x': 590, 'y': 915, 's': 1.42, 'facing': 1, 'pose': 'crouch_hide', 'expr': 'tense', 'hold': 'flashlight', 'beam': True},
        ],
    )
    add_shot(
        'sets',
        'supermarket_dark · NIGHT',
        'Siêu thị tối đèn · Kệ hàng phối cảnh · Tủ lạnh',
        {'set': 'supermarket_dark', 'time': 'night'},
        [
            {'type': 'prop', 'kind': 'backpack_open', 'x': 1230, 'y': 900, 's': 0.95},
            {'type': 'hero_aovang', 'x': 680, 'y': 905, 's': 1.38, 'facing': 1, 'pose': 'act_use', 'expr': 'focused', 'hold': 'flashlight', 'beam': True},
        ],
    )
    add_shot(
        'sets',
        'rooftop_storm · DAY',
        'Sân thượng VN sau bão · Bồn Inox · Trời Firewatch',
        {'set': 'rooftop_storm', 'time': 'day'},
        [
            {'type': 'prop', 'kind': 'rain_tarp', 'x': 1030, 'y': 840, 's': 0.95},
            {'type': 'prop', 'kind': 'water_jugs', 'x': 1210, 'y': 865, 's': 0.95},
            {'type': 'hero_aovang', 'x': 660, 'y': 900, 's': 1.38, 'facing': 1, 'pose': 'stand_alert', 'expr': 'focused', 'hold': 'radio', 'rimColor': '#FFE099'},
        ],
        grain=0.022,
        vig=0.22,
    )
    add_shot(
        'sets',
        'rooftop_storm · NIGHT',
        'Sân thượng trong bão đêm · Mưa nặng hạt',
        {'set': 'rooftop_storm', 'time': 'night', 'rain': True},
        [
            {'type': 'prop', 'kind': 'rain_tarp', 'x': 1030, 'y': 840, 's': 0.95},
            {'type': 'hero_aovang', 'x': 620, 'y': 900, 's': 1.38, 'facing': 1, 'pose': 'stand_alert', 'expr': 'tense', 'hold': 'flashlight', 'beam': True},
        ],
    )
    add_shot(
        'sets',
        'flooded_street · DAY',
        'Đường phố VN ngập lụt · Nhà ống · Cột điện',
        {'set': 'flooded_street', 'time': 'day'},
        [
            {'type': 'hero_aovang', 'x': 640, 'y': 915, 's': 1.35, 'facing': 1, 'pose': 'walk_move', 'expr': 'determined', 'hold': 'water', 'rimColor': '#FFE099'},
        ],
        grain=0.024,
        vig=0.22,
    )
    add_shot(
        'sets',
        'forest_camp · NIGHT',
        'Trại rừng cao nguyên · Lều xanh rêu · Lửa trại',
        {'set': 'forest_camp', 'time': 'night'},
        [
            {'type': 'prop', 'kind': 'backpack_open', 'x': 1140, 'y': 910, 's': 0.88},
            {'type': 'hero_aovang', 'x': 580, 'y': 915, 's': 1.34, 'facing': 1, 'pose': 'stand_alert', 'expr': 'focused', 'hold': 'map'},
        ],
    )
    add_shot(
        'sets',
        'cutaway_plan · TACTICAL',
        'Sơ đồ mặt cắt 3 tầng + sân thượng + hầm B2',
        {'set': 'cutaway_plan', 'time': 'night'},
        [],
        grain=0.024,
        vig=0.28,
    )

    # ── SECTION 3A: 16:9 LONG-FORM HUD / RADAR / CHOICE A-B / CINEMA ────────
    add_shot(
        'hud16',
        '16:9 NIGHT · HUD + RADAR + A/B + SFX',
        'Kính mờ rgba(7,14,22,0.78) · #F4B41A · PIN 18%! · Cinema bars',
        {'set': 'corridor_blackout', 'time': 'night', 'rain': True},
        [
            {'type': 'hero_aovang', 'x': 610, 'y': 878, 's': 1.34, 'facing': 1, 'pose': 'stand_alert', 'expr': 'sweat', 'hold': 'flashlight', 'beam': True, 'beamLen': 720, 'beamAlpha': 0.42},
            {'type': 'sfx_text', 'text': 'CỘP... CỘP...', 'x': 1340, 'y': 442, 'tone': 'red', 'size': 44, 'rot': -0.06},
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
                'threats': [{'x': 0.82, 'y': 0.50}],
            },
            {
                'type': 'choice_ab',
                'countdown': 5,
                'a': {'title': 'Lên sân thượng hứng nước mưa', 'sub': 'An toàn hơn · Mất 30% thể lực leo 6 tầng'},
                'b': {'title': 'Xuống hầm xe tìm thùng nước', 'sub': 'Đủ nước 5 ngày · Phải đi qua cầu thang có tiếng động'},
            },
            {'type': 'cinema_bars', 'h': 42},
        ],
    )

    add_shot(
        'hud16',
        '16:9 DAY · HUD + CALLOUT + SUBTITLE',
        'Trời Firewatch · Chỉ số tăng 82% (+18%) · Chú thích kỹ thuật & phụ đề',
        {'set': 'rooftop_storm', 'time': 'day'},
        [
            {'type': 'prop', 'kind': 'rain_tarp', 'x': 1030, 'y': 845, 's': 0.96},
            {'type': 'prop', 'kind': 'water_jugs', 'x': 1215, 'y': 868, 's': 0.94},
            {'type': 'hero_aovang', 'x': 640, 'y': 895, 's': 1.36, 'facing': 1, 'pose': 'stand_alert', 'expr': 'focused', 'hold': 'radio', 'rimColor': '#FFE099'},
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
                'type': 'callout',
                'ax': 1480,
                'ay': 722,
                'bx': 1030,
                'by': 550,
                'title': 'MỰC NƯỚC NGẬP: 1.8M',
                'text': 'Không thể đi bộ ra đường',
                'tone': 'amber',
            },
            {
                'type': 'subtitle_cinema',
                'text': '“Hứng được 12 lít nước mưa. Nhưng bộ đàm vừa bắt được tín hiệu từ tòa bên cạnh...”',
                'y': 982,
            },
            {'type': 'cinema_bars', 'h': 42},
        ],
        grain=0.024,
        vig=0.22,
    )

    scene = {
        'width': 1920,
        'height': 1080,
        'fps': 30,
        'theme': 'night',
        'shots': shots,
    }
    return scene, meta


def build_9x16_catalog_scene() -> tuple[dict, list[dict]]:
    """Build one 9:16 Shorts scene showing compact HUD, Inventory, Captions, and Choice A/B."""
    words = [
        [0.05, 0.35, 'Tầng'],
        [0.36, 0.62, '14'],
        [0.63, 0.92, 'mất'],
        [0.93, 1.25, 'điện'],
        [1.26, 1.65, 'hoàn'],
        [1.66, 1.98, 'toàn!'],
    ]
    scene = {
        'width': 1080,
        'height': 1920,
        'fps': 30,
        'theme': 'night',
        'words': words,
        'shots': [
            {
                'start': 0,
                'end': 2,
                'bg': {'set': 'corridor_blackout', 'time': 'night', 'rain': True},
                'cam': 'still',
                'postfx': {
                    'grain': 0.032,
                    'vig': 0.36,
                },
                'els': [
                    {'type': 'hero_aovang', 'x': 330, 'y': 1230, 's': 1.48, 'facing': 1, 'pose': 'stand_alert', 'expr': 'sweat', 'hold': 'flashlight', 'beam': True, 'beamLen': 560, 'beamAlpha': 0.42},
                    {
                        'type': 'hud_panel',
                        'day': 3,
                        'time': '22:15',
                        'location': 'TẦNG 14 · MẤT ĐIỆN',
                        'stats': [
                            {'label': 'NƯỚC', 'val': [38, 34], 'color': '#38BDF8'},
                            {'label': 'PIN', 'val': [22, 18], 'color': '#EF4444'},
                            {'label': 'LỰC', 'val': 72, 'color': '#22C55E'},
                        ],
                    },
                    {
                        'type': 'inventory_popup',
                        'title': 'BALO SINH TỒN',
                        'y': 378,
                        'items': [
                            {'name': 'Đèn pin dự phòng', 'delta': '+1', 'tone': 'green'},
                            {'name': 'Pin đèn chính', 'delta': '-12%', 'tone': 'red'},
                        ],
                    },
                    {
                        'type': 'captions_short',
                        'bandY': [1270, 1450],
                        'maxWords': 5,
                    },
                ],
            },
            {
                'start': 2,
                'end': 4,
                'bg': {'set': 'rooftop_storm', 'time': 'day'},
                'cam': 'still',
                'postfx': {
                    'grain': 0.024,
                    'vig': 0.22,
                },
                'els': [
                    {'type': 'prop', 'kind': 'rain_tarp', 'x': 670, 'y': 1140, 's': 0.84},
                    {'type': 'prop', 'kind': 'water_jugs', 'x': 820, 'y': 1160, 's': 0.80},
                    {'type': 'hero_aovang', 'x': 340, 'y': 1185, 's': 1.48, 'facing': 1, 'pose': 'stand_alert', 'expr': 'determined', 'hold': 'radio', 'rimColor': '#FFE099'},
                    {
                        'type': 'hud_panel',
                        'day': 5,
                        'time': '11:30',
                        'location': 'SÂN THƯỢNG TẦNG 20',
                        'stats': [
                            {'label': 'NƯỚC', 'val': [64, 82], 'color': '#38BDF8'},
                            {'label': 'PIN', 'val': 65, 'color': '#F4B41A'},
                            {'label': 'LỰC', 'val': 58, 'color': '#22C55E'},
                        ],
                    },
                    {
                        'type': 'choice_ab',
                        'countdown': 5,
                        'pick': 'a',
                        'pickAt': 0.5,
                        'a': {'title': 'Lên sân thượng hứng mưa', 'sub': 'An toàn · Mất 30% thể lực', 'pct': 68},
                        'b': {'title': 'Xuống hầm B2 tìm nước', 'sub': 'Đủ 5 ngày · Có tiếng động', 'pct': 32},
                    },
                ],
            },
        ],
    }
    meta = [
        {
            't': 0.8,
            'section': 'hud9',
            'title': '9:16 SHORTS · NIGHT (HUD + CAPTIONS)',
            'subtitle': 'Karaoke highlight · Inventory · Vùng an toàn',
        },
        {
            't': 2.8,
            'section': 'hud9',
            'title': '9:16 SHORTS · DAY (HUD + CHOICE A/B)',
            'subtitle': 'Thẻ A/B xếp dọc · Không chạm UI Shorts',
        },
    ]
    return scene, meta


def render_batch_stills(scene: dict, times: list[float], run_lint: bool = True) -> tuple[list[Image.Image], str]:
    """Render all requested timestamps in a single Chromium run via scripts/render.mjs --stills."""
    tmp_dir = tempfile.mkdtemp(prefix='.aav-catalog-', dir=ROOT)
    try:
        scene_path = os.path.join(tmp_dir, 'scene.json')
        stills_dir = os.path.join(tmp_dir, 'stills')
        with open(scene_path, 'w', encoding='utf-8') as f:
            json.dump(scene, f, ensure_ascii=False, indent=2)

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
                # JS Number formatting fallback (e.g. 1.0 -> t_1.jpg)
                t_str = str(int(t)) if float(t).is_integer() else str(t)
                p = os.path.join(stills_dir, f't_{t_str}.jpg')
            if not os.path.isfile(p):
                raise RuntimeError(f'Missing still for t={t} in {stills_dir}')
            with Image.open(p) as im:
                images.append(im.convert('RGB').copy())
        return images, combined
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def draw_section_heading(draw: ImageDraw.ImageDraw, x: int, y: int, num: str, title: str, right_note: str, inner_w: int):
    f_num = load_font(FONT_DISPLAY, 32)
    f_title = load_font(FONT_DISPLAY, 32)
    f_note = load_font(FONT_UI, 20, weight=700)

    # Thanh nhấn vàng thương hiệu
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
    safe_zone_9x16: bool = False,
):
    total_h = img_h + cap_h
    draw.rounded_rectangle([x - 1, y - 1, x + w + 1, y + total_h + 1], radius=12, fill=BG_CARD, outline=BORDER_CARD, width=2)

    resized = img.resize((w, img_h), resample=RESAMPLE)
    canvas.paste(resized, (x, y))

    if safe_zone_9x16:
        # Vẽ lưới hướng dẫn vùng an toàn Shorts 9:16 (trên 10%, dưới 20%, phải 16%) rõ ràng nhưng tinh tế
        overlay = Image.new('RGBA', (w, img_h), (0, 0, 0, 0))
        od = ImageDraw.Draw(overlay)
        top_y = int(round(img_h * 0.10))
        bot_y = int(round(img_h * 0.80))
        right_x = int(round(w * 0.84))
        right_y0 = int(round(img_h * 0.45))

        # Vùng UI hệ thống YouTube Shorts phủ mờ đỏ nhạt để nhìn rõ phần an toàn
        od.rectangle([0, 0, w, top_y], fill=(239, 68, 68, 34))
        od.rectangle([0, bot_y, w, img_h], fill=(239, 68, 68, 34))
        od.rectangle([right_x, right_y0, w, bot_y], fill=(239, 68, 68, 34))

        # Đường nét đứt biên an toàn màu cyan
        def dashed_h(y_pos, x0, x1):
            for sx in range(x0, x1, 16):
                od.line([(sx, y_pos), (min(sx + 9, x1), y_pos)], fill=(125, 211, 252, 200), width=2)

        def dashed_v(x_pos, y0, y1):
            for sy in range(y0, y1, 16):
                od.line([(x_pos, sy), (x_pos, min(sy + 9, y1))], fill=(125, 211, 252, 200), width=2)

        dashed_h(top_y, 0, w)
        dashed_h(bot_y, 0, w)
        dashed_v(right_x, right_y0, bot_y)
        dashed_h(right_y0, right_x, w)

        f_sz = load_font(FONT_UI, 15, weight=800)
        od.text((12, top_y - 12), 'SHORTS TOP UI (10%)', font=f_sz, fill=(252, 165, 165, 235), anchor='lb')
        od.text((12, bot_y + 12), 'SHORTS BOTTOM UI (20% · KHÔNG ĐẶT CHỮ)', font=f_sz, fill=(252, 165, 165, 235), anchor='lt')
        od.text((w - 10, right_y0 + 12), '16%', font=f_sz, fill=(252, 165, 165, 235), anchor='rt')

        base_crop = canvas.crop((x, y, x + w, y + img_h)).convert('RGBA')
        merged = Image.alpha_composite(base_crop, overlay).convert('RGB')
        canvas.paste(merged, (x, y))

    # Dải ngăn cách ảnh & nhãn
    draw.line([(x, y + img_h), (x + w, y + img_h)], fill=BORDER_CARD, width=2)

    f_t = load_font(FONT_UI, 19 if w >= 650 else 17, weight=800)
    f_s = load_font(FONT_UI, 15 if w >= 650 else 13, weight=600)
    cy = y + img_h + cap_h // 2
    tb = draw.textbbox((0, 0), title, font=f_t)
    sb = draw.textbbox((0, 0), subtitle, font=f_s)
    tw = tb[2] - tb[0]
    sw = sb[2] - sb[0]

    if w >= 720 and (tw + sw + 52) <= w:
        draw.text((x + 16, cy), title, font=f_t, fill=GOLD, anchor='lm')
        draw.text((x + w - 16, cy), subtitle, font=f_s, fill=TEXT_MUTED, anchor='rm')
    else:
        draw.text((x + 14, y + img_h + 15), title, font=f_t, fill=GOLD, anchor='lm')
        draw.text((x + 14, y + img_h + 33), subtitle, font=f_s, fill=TEXT_MUTED, anchor='lm')


def generate_catalog(out_path: str) -> dict:
    scene16, meta16 = build_16x9_catalog_scene()
    scene9, meta9 = build_9x16_catalog_scene()

    imgs16, log16 = render_batch_stills(scene16, [m['t'] for m in meta16], run_lint=True)
    imgs9, log9 = render_batch_stills(scene9, [m['t'] for m in meta9], run_lint=True)

    # Kiểm tra chắc chắn 0 lỗi hình ảnh (lint) ở cả 16:9 và 9:16
    for label, log in (('16:9', log16), ('9:16', log9)):
        if 'Vấn đề hình ảnh:' in log:
            raise RuntimeError(f'Catalog {label} scene reported browser lint issues:\n{log}')

    # Tách nhóm ảnh
    poses_items = [(m, im) for m, im in zip(meta16, imgs16) if m['section'] == 'poses']
    sets_items = [(m, im) for m, im in zip(meta16, imgs16) if m['section'] == 'sets']
    hud16_items = [(m, im) for m, im in zip(meta16, imgs16) if m['section'] == 'hud16']
    hud9_items = list(zip(meta9, imgs9))

    # Bố cục hình học chính xác tuyệt đối 2560px ngang
    W_PAGE = 2560
    M = 60
    INNER_W = W_PAGE - 2 * M  # 2440

    HEADER_H = 180
    SEC_HEAD_H = 62

    # Section 1: 3x2 grid (6 Hero poses)
    G1 = 26
    P_W = (INNER_W - 2 * G1) // 3  # 796
    P_IMG_H = 448
    P_CAP_H = 46
    P_CARD_H = P_IMG_H + P_CAP_H  # 494
    SEC1_H = SEC_HEAD_H + P_CARD_H * 2 + 24

    # Section 2: 4x2 grid (7 World sets + Day/Night contrast)
    G2 = 24
    S_W = (INNER_W - 3 * G2) // 4  # 592
    S_IMG_H = 333
    S_CAP_H = 46
    S_CARD_H = S_IMG_H + S_CAP_H  # 379
    SEC2_H = SEC_HEAD_H + S_CARD_H * 2 + 24

    # Section 3: Left 2x stacked 16:9 (1016x572+44 = 616 each, +28 gap = 1260) | Right 2x 9:16 (684x1216+44 = 1260)
    G3 = 28
    H16_W = 1016
    H16_IMG_H = 572
    H16_CAP_H = 44
    H16_CARD_H = H16_IMG_H + H16_CAP_H  # 616
    H9_W = 684
    H9_IMG_H = 1216
    H9_CAP_H = 44
    SEC3_H = SEC_HEAD_H + H16_CARD_H * 2 + G3  # 62 + 1260 = 1322

    FOOTER_H = 66
    GAP_SEC = 42
    H_PAGE = HEADER_H + 34 + SEC1_H + GAP_SEC + SEC2_H + GAP_SEC + SEC3_H + 36 + FOOTER_H

    canvas = Image.new('RGB', (W_PAGE, H_PAGE), BG_PAGE)
    draw = ImageDraw.Draw(canvas)

    # ── HEADER BANNER ────────────────────────────────────────────────────────
    draw.rectangle([0, 0, W_PAGE, HEADER_H], fill=BG_HEADER)
    draw.rectangle([0, 0, W_PAGE, 8], fill=AMBER)
    draw.line([(0, HEADER_H), (W_PAGE, HEADER_H)], fill=BORDER_CARD, width=2)

    f_h1 = load_font(FONT_DISPLAY, 56)
    f_h2 = load_font(FONT_UI, 23, weight=700)
    f_sw = load_font(FONT_UI, 14, weight=800)
    f_hex = load_font(FONT_UI, 13, weight=700)

    draw.text((M, 66), 'ANH ÁO VÀNG SINH TỒN — SURVIVAL VISUAL CATALOG', font=f_h1, fill=GOLD, anchor='lm')
    draw.text(
        (M, 128),
        'Phong cách Atmospheric Graphic Survival (Hybrid 1+3) · Engine 2D vẽ bằng code tất định · Chuẩn 16:9 & Shorts 9:16',
        font=f_h2,
        fill=TEXT_MUTED,
        anchor='lm',
    )

    # 6 ô màu định danh thương hiệu góc phải header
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

    # ── SECTION 1: 6 HERO POSES ──────────────────────────────────────────────
    y = HEADER_H + 34
    draw_section_heading(
        draw, M, y, '01',
        '6 TƯ THẾ NHÂN VẬT ANH ÁO VÀNG (HERO IP · 3 MỎ NEO BẤT BIẾN)',
        'Áo parka #E5A319/#FFD562 · Balo #2D4034 · Cuộn thảm #C8502C',
        INNER_W,
    )
    y += SEC_HEAD_H
    for idx, (m, im) in enumerate(poses_items):
        col = idx % 3
        row = idx // 3
        cx = M + col * (P_W + G1)
        cy = y + row * (P_CARD_H + 24)
        draw_card(canvas, draw, cx, cy, P_W, P_IMG_H, P_CAP_H, im, m['title'], m['subtitle'])
    y += P_CARD_H * 2 + 24 + GAP_SEC

    # ── SECTION 2: 7 WORLD SETS (NIGHT & DAY) ────────────────────────────────
    draw_section_heading(
        draw, M, y, '02',
        '7 BỐI CẢNH SINH TỒN BẢN ĐỊA VIỆT NAM (ĐÊM BÃO & BAN NGÀY FIREWATCH)',
        'corridor · basement_b2 · supermarket · rooftop (Day/Night) · flooded · forest · cutaway',
        INNER_W,
    )
    y += SEC_HEAD_H
    for idx, (m, im) in enumerate(sets_items):
        col = idx % 4
        row = idx // 4
        cx = M + col * (S_W + G2)
        cy = y + row * (S_CARD_H + 24)
        draw_card(canvas, draw, cx, cy, S_W, S_IMG_H, S_CAP_H, im, m['title'], m['subtitle'])
    y += S_CARD_H * 2 + 24 + GAP_SEC

    # ── SECTION 3: 16:9 & 9:16 HUD / RADAR / CHOICE A-B / CAPTIONS ──────────
    draw_section_heading(
        draw, M, y, '03',
        'GIAO DIỆN HUD · RADAR · LỰA CHỌN A/B · PHỤ ĐỀ (16:9 LONG & 9:16 SHORTS)',
        'Kiểm định trực tiếp trên Survival Engine · 0 lỗi browser lint · Vùng an toàn Shorts rõ nét',
        INNER_W,
    )
    y += SEC_HEAD_H

    # Cột trái: 2 ảnh 16:9 xếp dọc
    for idx, (m, im) in enumerate(hud16_items):
        cy = y + idx * (H16_CARD_H + G3)
        draw_card(canvas, draw, M, cy, H16_W, H16_IMG_H, H16_CAP_H, im, m['title'], m['subtitle'])

    # Cột phải: 2 ảnh 9:16 xếp ngang (cùng chiều cao 1260px tuyệt đối với cột trái)
    rx0 = M + H16_W + G3
    for idx, (m, im) in enumerate(hud9_items):
        cx = rx0 + idx * (H9_W + G3)
        draw_card(
            canvas, draw, cx, y, H9_W, H9_IMG_H, H9_CAP_H, im,
            m['title'], m['subtitle'], safe_zone_9x16=True,
        )

    # ── FOOTER ───────────────────────────────────────────────────────────────
    fy = H_PAGE - FOOTER_H
    draw.rectangle([0, fy, W_PAGE, H_PAGE], fill=BG_HEADER)
    draw.line([(0, fy), (W_PAGE, fy)], fill=BORDER_CARD, width=2)
    f_foot = load_font(FONT_UI, 19, weight=700)
    draw.text(
        (M, fy + FOOTER_H // 2),
        '@AnhAoVangSinhTon · Survival Visual Catalog · 6 Poses · 7 VN World Sets · 16:9 & 9:16 HUD/Safe-Zone',
        font=f_foot,
        fill=TEXT_MUTED,
        anchor='lm',
    )
    draw.text(
        (W_PAGE - M, fy + FOOTER_H // 2),
        f'Cinematic Graphic Novel Verified · {W_PAGE}×{H_PAGE}px · 0 Browser Lint Issues',
        font=f_foot,
        fill=TEAL,
        anchor='rm',
    )

    out_abs = os.path.abspath(out_path)
    os.makedirs(os.path.dirname(out_abs), exist_ok=True)
    canvas.save(out_abs, format='JPEG', quality=93, optimize=True)
    return {'path': out_abs, 'width': W_PAGE, 'height': H_PAGE, 'tiles': len(imgs16) + len(imgs9)}


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(
        description='Tạo bảng mẫu thị giác Survival Visual Catalog (6 poses, 7 world sets, 16:9 & 9:16 HUD).'
    )
    parser.add_argument(
        '--out',
        default=os.path.join(ROOT, 'brand', 'visual-lab', 'survival-catalog.jpg'),
        help='Đường dẫn xuất file catalog JPG (mặc định: brand/visual-lab/survival-catalog.jpg)',
    )
    args = parser.parse_args(argv)
    info = generate_catalog(args.out)
    print(f"Survival Catalog {info['width']}×{info['height']} ({info['tiles']} tiles) -> {info['path']}")
    return 0


if __name__ == '__main__':
    sys.exit(main())
