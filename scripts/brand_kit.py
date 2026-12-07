#!/usr/bin/env python3
"""Brand Kit Generator for Anh Áo Vàng Sinh Tồn.

Renders official channel Avatar (800×800 PNG) and high-CTR survival Thumbnails
(1920×1080 16:9 & 1080×1920 9:16) directly through the deterministic Survival
Engine (Canvas + Playwright + InterVN/AntonVN fonts + Hybrid 1+3 lighting).

CLI:
  python3 scripts/brand_kit.py avatar [--out brand/avatar-chinh.png]
  python3 scripts/brand_kit.py thumb <dir> --ep 01 --line1 "NGÀY 03" --line2 "TẦNG 14 MẤT ĐIỆN" [--sub "CHỈ CÒN 18% PIN"] [--out path.jpg]
  python3 scripts/brand_kit.py thumb-short <dir> --ep 01 --line1 "TẦNG 14" --line2 "MẤT ĐIỆN" [--sub "CHỌN A HAY B?"] [--out path.jpg]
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
    'basement_b2',
    'supermarket_dark',
    'rooftop_storm',
    'flooded_street',
    'forest_camp',
    'cutaway_plan',
)

BRAND_PROPS_JS = r"""// Overlay thương hiệu tạm thời dùng riêng cho scripts/brand_kit.py
import {
  W, H, K, PORTRAIT, c, TAU, clamp, E, O, F, rrect,
} from '/engine/core/ctx.js';
import { drawRain } from '/engine/look/atmosphere.js';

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

  // Đổ bóng sâu tạo chiều sâu nổi bật trên màn hình nhỏ (168x94)
  c.save();
  c.shadowColor = 'rgba(3,7,12,0.92)';
  c.shadowBlur = 22 * K;
  c.shadowOffsetY = 8 * K;
  c.strokeStyle = '#091017';
  c.lineWidth = Math.max(10, sz * strokeScale) * K;
  c.strokeText(text, x, y);
  c.restore();

  // Viền comic sắc nét + lõi chữ tương phản cao
  c.strokeStyle = '#091017';
  c.lineWidth = Math.max(10, sz * strokeScale) * K;
  c.strokeText(text, x, y);
  c.fillStyle = fillCol;
  c.fillText(text, x, y);
  c.restore();
}

// 1. Nền khí quyển bão đêm cho Avatar 800x800 (render 1600x1600 supersampled)
E.brand_avatar_bg = (_e, _t, tl) => {
  const cx = W * 0.5;
  const cy = H * 0.5;

  // Nền đá phiến sâu Hybrid 1+3
  const bg = c.createRadialGradient(cx * 0.88, cy * 0.78, W * 0.04, cx, cy, W * 0.74);
  bg.addColorStop(0, '#224259');
  bg.addColorStop(0.45, '#112333');
  bg.addColorStop(1, '#050B11');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);

  // Vầng ánh bão xanh lạnh phía sau tạo rim-light sắc nét cho áo vàng & tóc
  c.save();
  c.globalCompositeOperation = 'screen';
  const rimHalo = c.createRadialGradient(W * 0.34, H * 0.38, W * 0.02, W * 0.36, H * 0.42, W * 0.46);
  rimHalo.addColorStop(0, 'rgba(125,211,252,0.44)');
  rimHalo.addColorStop(0.45, 'rgba(56,189,248,0.16)');
  rimHalo.addColorStop(1, 'rgba(56,189,248,0)');
  c.fillStyle = rimHalo;
  c.fillRect(0, 0, W, H);

  // Ánh sáng đèn pin ấm phía bên phải cân bằng nóng-lạnh
  const warmGlow = c.createRadialGradient(W * 0.82, H * 0.68, W * 0.02, W * 0.82, H * 0.68, W * 0.42);
  warmGlow.addColorStop(0, 'rgba(255,232,138,0.34)');
  warmGlow.addColorStop(0.55, 'rgba(244,180,26,0.12)');
  warmGlow.addColorStop(1, 'rgba(244,180,26,0)');
  c.fillStyle = warmGlow;
  c.fillRect(0, 0, W, H);
  c.restore();

  // Vòng lưới radar chiến thuật cực mảnh phía hậu cảnh
  c.save();
  c.strokeStyle = 'rgba(125,211,252,0.11)';
  c.lineWidth = Math.max(2, W * 0.0022);
  for (const frac of [0.28, 0.39]) {
    c.beginPath();
    c.arc(cx, cy, W * frac, 0, TAU);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(cx - W * 0.44, cy); c.lineTo(cx - W * 0.33, cy);
  c.moveTo(cx + W * 0.33, cy); c.lineTo(cx + W * 0.44, cy);
  c.moveTo(cx, cy - W * 0.44); c.lineTo(cx, cy - W * 0.33);
  c.stroke();
  c.restore();

  // Mưa bão xiên mịn mang chất sinh tồn
  drawRain(0, 0, W, H, tl || 0.8, 68, -0.24, { seed: 'avatar-storm', alpha: 0.42 });
};

// 2. Vòng tròn định danh thương hiệu cho Avatar (khung tròn huy hiệu sắc nét cho cả vuông & tròn YouTube)
O.brand_avatar_ring = () => {
  const cx = W * 0.5;
  const cy = H * 0.5;
  const rOuter = W * 0.462;
  const ringW = W * 0.024;

  c.save();
  // Đổ bóng nhẹ bên trong vành tròn tạo chiều sâu huy hiệu
  const vig = c.createRadialGradient(cx, cy, W * 0.34, cx, cy, rOuter);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.78, 'rgba(5,10,16,0.18)');
  vig.addColorStop(1, 'rgba(5,10,16,0.52)');
  c.fillStyle = vig;
  c.beginPath();
  c.arc(cx, cy, rOuter, 0, TAU);
  c.fill();

  // Cắt gọn phần thừa ngoài vòng tròn thành nền tối đồng nhất #060C12 (đẹp ở cả khung vuông lẫn khung tròn YouTube)
  c.beginPath();
  c.rect(0, 0, W, H);
  c.arc(cx, cy, rOuter, 0, TAU, true);
  c.fillStyle = '#060C12';
  c.fill('evenodd');

  // Vòng viền mực comic tối tách nền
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

  // Cung rim-light xanh bão mảnh ở góc trên trái tạo chất Hybrid 1+3
  c.beginPath();
  c.arc(cx, cy, rOuter - ringW * 0.85, Math.PI * 0.92, Math.PI * 1.48);
  c.strokeStyle = 'rgba(125,211,252,0.82)';
  c.lineWidth = Math.max(3, W * 0.0045);
  c.lineCap = 'round';
  c.stroke();

  // Dấu vạch la bàn sinh tồn ở 4 hướng trên vòng trong
  c.strokeStyle = 'rgba(255,213,98,0.68)';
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

// 3. Lớp chữ & HUD báo động CTR cao cho Thumbnail 16:9 và 9:16
O.brand_thumb_overlay = (e) => {
  const line1 = String(e.line1 || '').trim().toUpperCase();
  const line2 = String(e.line2 || '').trim().toUpperCase();
  const sub = String(e.sub || '').trim().toUpperCase();
  const epTag = String(e.epTag || 'ANH ÁO VÀNG').trim().toUpperCase();

  c.save();
  if (!PORTRAIT) {
    // ── 16:9 HIGH-CTR LAYOUT (1920×1080) ──
    const scrim = c.createLinearGradient(0, 0, W * 0.66, 0);
    scrim.addColorStop(0, 'rgba(4,9,15,0.92)');
    scrim.addColorStop(0.58, 'rgba(6,13,21,0.74)');
    scrim.addColorStop(0.84, 'rgba(6,13,21,0.22)');
    scrim.addColorStop(1, 'rgba(6,13,21,0)');
    c.fillStyle = scrim;
    c.fillRect(0, 0, W * 0.70, H);

    c.fillStyle = '#F4B41A';
    c.fillRect(0, 0, 14 * K, H);

    const leftX = 82 * K;
    const maxTextW = 860 * K;

    // 1. Thẻ thương hiệu tinh tế góc trên trái: ANH ÁO VÀNG · TẬP 01
    c.font = F.heavy(28);
    const tagTextW = c.measureText(epTag).width;
    const pillW = Math.min(maxTextW, tagTextW + 58 * K);
    const pillH = 54 * K;
    const pillY = 66 * K;

    rrect(leftX, pillY, pillW, pillH, 10 * K);
    c.fillStyle = 'rgba(7,14,22,0.88)';
    c.fill();
    c.strokeStyle = 'rgba(244,180,26,0.65)';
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

    // 2. Dòng tiêu đề 1 (chừa khoảng thoáng trên cho dấu tiếng Việt mũ/huyền/sắc)
    let curY = 296 * K;
    if (line1) {
      const sz1 = fitFontSize(line1, maxTextW, 174, 84, sz => F.display(sz));
      drawStrokedDisplayText(line1, leftX, curY, sz1, '#FFD562', 'left', 0.14);
      curY += Math.round(sz1 * 1.24) * K;
    }

    // 3. Dòng tiêu đề 2 (Trắng sáng #FFFFFF, tách bạch rõ dấu tiếng Việt)
    if (line2) {
      const sz2 = fitFontSize(line2, maxTextW, 156, 78, sz => F.display(sz));
      const y2 = line1 ? curY : 380 * K;
      drawStrokedDisplayText(line2, leftX, y2, sz2, '#FFFFFF', 'left', 0.14);
      curY = y2 + Math.round(sz2 * 0.96) * K;
    }

    // 4. Hộp chỉ số báo động HUD (--sub)
    if (sub) {
      const subY = clamp(curY + 34 * K, 678 * K, 848 * K);
      const subSz = fitFontSize(sub, maxTextW - 96 * K, 48, 28, sz => F.heavy(sz));
      c.font = F.heavy(subSz);
      const sw = c.measureText(sub).width;
      const boxW = Math.min(maxTextW, sw + 94 * K);
      const boxH = 92 * K;

      c.save();
      c.shadowColor = 'rgba(239,68,68,0.45)';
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
      c.fillStyle = 'rgba(239,68,68,0.32)';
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

    c.fillStyle = 'rgba(244,180,26,0.45)';
    rrect(leftX, H - 72 * K, 160 * K, 6 * K, 3 * K);
    c.fill();
  } else {
    // ── 9:16 SHORTS THUMBNAIL LAYOUT (1080×1920) ──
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

    // 1. Thẻ định danh thương hiệu phía trên (chừa thoáng tuyệt đối cho dấu tiếng Việt bên dưới)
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

    // 2. Dòng tiêu đề 1 lớn giữa khung (không chạm thẻ tag ở trên)
    let curY = 216 * K;
    if (line1) {
      const sz1 = fitFontSize(line1, maxTextW, 138, 76, sz => F.display(sz));
      drawStrokedDisplayText(line1, cx, curY, sz1, '#FFD562', 'center', 0.14);
      curY += Math.round(sz1 * 1.15) * K;
    }

    // 3. Dòng tiêu đề 2 lớn giữa khung (kết thúc cao hơn hẳn biển EXIT)
    if (line2) {
      const sz2 = fitFontSize(line2, maxTextW, 134, 72, sz => F.display(sz));
      const y2 = line1 ? curY : 320 * K;
      drawStrokedDisplayText(line2, cx, y2, sz2, '#FFFFFF', 'center', 0.14);
      curY = y2 + Math.round(sz2 * 0.72) * K;
    }

    // 4. Hộp báo động / kêu gọi A-B (--sub) nằm gọn trên biển EXIT với khoảng thở sạch
    if (sub) {
      const subY = clamp(curY + 14 * K, 466 * K, 482 * K);
      const subSz = fitFontSize(sub, maxTextW - 88 * K, 38, 24, sz => F.heavy(sz));
      c.font = F.heavy(subSz);
      const sw = c.measureText(sub).width;
      const boxW = Math.min(maxTextW, sw + 86 * K);
      const boxH = 68 * K;
      const boxX = cx - boxW * 0.5;

      c.save();
      c.shadowColor = 'rgba(244,180,26,0.42)';
      c.shadowBlur = 20 * K;
      rrect(boxX, subY, boxW, boxH, 14 * K);
      c.fillStyle = 'rgba(9,16,25,0.92)';
      c.fill();
      c.restore();

      const isAB = /CHỌN|A\s*HAY\s*B|A\/B/i.test(sub);
      rrect(boxX, subY, boxW, boxH, 14 * K);
      c.strokeStyle = isAB ? '#F4B41A' : '#EF4444';
      c.lineWidth = 3.8 * K;
      c.stroke();

      c.font = F.heavy(subSz);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = isAB ? '#FFD562' : '#FECACA';
      c.fillText(sub, cx, subY + boxH * 0.52);
    }

    const botGrad = c.createLinearGradient(0, H * 0.86, 0, H);
    botGrad.addColorStop(0, 'rgba(4,9,15,0)');
    botGrad.addColorStop(1, 'rgba(4,9,15,0.72)');
    c.fillStyle = botGrad;
    c.fillRect(0, H * 0.86, W, H * 0.14);
  }
  c.restore();
};
"""


def render_engine_still(scene: dict, t: float = 0.5, no_lint: bool = True) -> Image.Image:
    """Render one frame using the real Survival Engine via scripts/render.mjs --stills."""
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
        if proc.returncode != 0:
            raise RuntimeError(
                f'render.mjs failed (code {proc.returncode}):\n{proc.stdout}\n{proc.stderr}'
            )

        still_file = os.path.join(stills_dir, f't_{t}.jpg')
        if not os.path.isfile(still_file):
            # Fallback if JS formatted float differently (e.g. 0.5 vs 1)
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
    """Supersampled 1600×1600 scene for crisp 800×800 official channel avatar."""
    # For 1600×1600: PORTRAIT=false, K = 1600/1920 = 0.8333333333
    k = 1600.0 / 1920.0
    hero_x = round(748.0 / k, 2)
    hero_y = round(862.0 / k, 2)
    hero_s = round(2.22 / k, 3)

    return {
        'width': 1600,
        'height': 1600,
        'fps': 30,
        'theme': 'night',
        'shots': [
            {
                'start': 0,
                'end': 2,
                'bg': {'set': 'corridor_blackout', 'time': 'night'},
                'cam': 'still',
                'postfx': {
                    'grain': 0.028,
                    'vig': 0.24,
                },
                'els': [
                    {'type': 'brand_avatar_bg'},
                    {
                        'type': 'hero_aovang',
                        'x': hero_x,
                        'y': hero_y,
                        's': hero_s,
                        'facing': 1,
                        'pose': 'closeup_face',
                        'expr': 'determined',
                        'hold': 'flashlight',
                        'beam': True,
                        'beamLen': 520,
                        'beamSpread': 0.48,
                        'beamAlpha': 0.46,
                        'dustCount': 26,
                        'dustSeed': 'avatar-dust',
                        'rimColor': '#7DD3FC',
                    },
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
    els = []
    if world_set == 'corridor_blackout':
        els.append({
            'type': 'prop',
            'kind': 'danger_shadow',
            'x': 1152,
            'y': 742,
            's': 0.85,
        })
    elif world_set == 'rooftop_storm':
        els.append({'type': 'prop', 'kind': 'rain_tarp', 'x': 1020, 'y': 840, 's': 1.0})
        els.append({'type': 'prop', 'kind': 'water_jugs', 'x': 1190, 'y': 855, 's': 1.0})

    # Anh Áo Vàng lớn, nổi bật bên phải nhìn sang trái về phía cửa thoát hiểm & tiêu đề
    els.append({
        'type': 'hero_aovang',
        'x': 1575,
        'y': 1205,
        's': 2.24,
        'facing': -1,
        'pose': 'stand_alert',
        'expr': expr,
        'hold': hold,
        'beam': hold == 'flashlight',
        'beamLen': 720,
        'beamSpread': 0.36,
        'beamAlpha': 0.44 if world_time != 'day' else 0.22,
        'dustCount': 40,
        'dustSeed': f'thumb16-{ep}',
        'rimColor': '#FFE099' if world_time == 'day' else '#7DD3FC',
    })

    els.append({
        'type': 'brand_thumb_overlay',
        'epTag': format_ep_tag(ep, short_mode=False),
        'line1': line1,
        'line2': line2,
        'sub': sub,
    })

    return {
        'width': 1920,
        'height': 1080,
        'fps': 30,
        'theme': 'day' if world_time == 'day' else 'night',
        'shots': [
            {
                'start': 0,
                'end': 2,
                'bg': {
                    'set': world_set,
                    'time': world_time,
                    'rain': 'heavy' if world_time != 'day' else False,
                },
                'cam': 'still',
                'postfx': {
                    'grain': 0.032,
                    'vig': 0.38 if world_time != 'day' else 0.22,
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
    els = []
    if world_set == 'corridor_blackout':
        els.append({
            'type': 'prop',
            'kind': 'danger_shadow',
            'x': 688,
            'y': 1380,
            's': 1.0,
        })
    elif world_set == 'rooftop_storm':
        els.append({'type': 'prop', 'kind': 'rain_tarp', 'x': 690, 'y': 1460, 's': 1.0})
        els.append({'type': 'prop', 'kind': 'water_jugs', 'x': 840, 'y': 1480, 's': 1.0})

    # Anh Áo Vàng lớn ở nửa giữa-dưới hướng đèn pin sang cửa EXIT
    els.append({
        'type': 'hero_aovang',
        'x': 330,
        'y': 1660,
        's': 1.90,
        'facing': 1,
        'pose': 'stand_alert',
        'expr': expr,
        'hold': hold,
        'beam': hold == 'flashlight',
        'beamLen': 660,
        'beamSpread': 0.38,
        'beamAlpha': 0.44 if world_time != 'day' else 0.22,
        'dustCount': 38,
        'dustSeed': f'thumb9-{ep}',
        'rimColor': '#FFE099' if world_time == 'day' else '#7DD3FC',
    })

    els.append({
        'type': 'brand_thumb_overlay',
        'epTag': format_ep_tag(ep, short_mode=True),
        'line1': line1,
        'line2': line2,
        'sub': sub,
    })

    return {
        'width': 1080,
        'height': 1920,
        'fps': 30,
        'theme': 'day' if world_time == 'day' else 'night',
        'shots': [
            {
                'start': 0,
                'end': 2,
                'bg': {
                    'set': world_set,
                    'time': world_time,
                    'rain': 'heavy' if world_time != 'day' else False,
                },
                'cam': 'still',
                'postfx': {
                    'grain': 0.032,
                    'vig': 0.36 if world_time != 'day' else 0.22,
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
    print(f'Avatar 800×800 -> {out_path}')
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
    default_name = f"thumb-9x16-ep{ep_slug}.jpg" if short_mode else f"thumb-16x9-ep{ep_slug}.jpg"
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

    im = render_engine_still(scene, t=0.6, no_lint=True)
    im.save(out_path, format='JPEG', quality=94, optimize=True)
    w, h = im.size
    print(f'Thumbnail {w}×{h} -> {out_path}')
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description='Bộ tạo Avatar & Thumbnail chuẩn thương hiệu Anh Áo Vàng Sinh Tồn (Hybrid 1+3).'
    )
    sub = parser.add_subparsers(dest='command', required=True)

    p_av = sub.add_parser('avatar', help='Xuất ảnh đại diện kênh chuẩn 800×800 PNG')
    p_av.add_argument(
        '--out',
        default=os.path.join(ROOT, 'brand', 'avatar-chinh.png'),
        help='Đường dẫn xuất file PNG (mặc định: brand/avatar-chinh.png)',
    )

    for cmd_name, help_txt in (
        ('thumb', 'Xuất thumbnail video dài 16:9 (1920×1080 JPG)'),
        ('thumb-short', 'Xuất thumbnail Shorts 9:16 (1080×1920 JPG)'),
    ):
        p = sub.add_parser(cmd_name, help=help_txt)
        p.add_argument('dir', help='Thư mục tập video hoặc thư mục lưu (vd: videos/tap-01)')
        p.add_argument('--ep', default='01', help='Số tập (vd: 01)')
        p.add_argument('--line1', required=True, help='Dòng tiêu đề lớn thứ nhất (vàng)')
        p.add_argument('--line2', default='', help='Dòng tiêu đề lớn thứ hai (trắng)')
        p.add_argument('--sub', default='', help='Nhãn báo động HUD phụ (vd: CHỈ CÒN 18% PIN)')
        p.add_argument('--set', dest='set', choices=VALID_SETS, default='corridor_blackout', help='Bối cảnh nền')
        p.add_argument('--time', choices=('night', 'day', 'dusk'), default='night', help='Thế giới ánh sáng')
        p.add_argument('--expr', choices=('focused', 'tense', 'sweat', 'shock', 'determined', 'relieved'), default='sweat', help='Biểu cảm Anh Áo Vàng')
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
