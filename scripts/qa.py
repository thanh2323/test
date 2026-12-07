#!/usr/bin/env python3
"""Survival QA Suite for Anh Áo Vàng Sinh Tồn.

CLI:
  python3 scripts/qa.py <video_dir> [--mode auto|shorts|long] [--no-browser]

Writes <video_dir>/qa.md and exits 0 if 0 LỖI (non-zero if any LỖI).
"""

import argparse
import json
import math
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VALIDATE_MJS = os.path.join(ROOT, 'scripts', 'validate.mjs')

REQUIRED_FILES = [
    'final.mp4',
    'subs.srt',
    'kich-ban.md',
    'scene.json',
    'words.json',
    'direction.md',
    'storyboard.md',
    'giay-phep.md',
]

YPP_BANNED_TERMS = [
    'chết',
    'giết',
    'máu me',
    'tự tử',
    'xác chết',
]

POPUP_OVERLAY_TYPES = {
    'choice_ab',
    'inventory_popup',
    'sfx_text',
    'callout',
    'day_card',
    'subtitle_cinema',
    'captions_short',
}

MAX_STATIC_HOLD_S = 4.0
TARGET_LUFS = -14.0
LUFS_TOLERANCE = 1.5
MAX_TRUE_PEAK_DB = -1.0


def parse_fps(rate_str: str) -> float | None:
    if not rate_str or rate_str == '0/0':
        return None
    if '/' in rate_str:
        num, den = rate_str.split('/', 1)
        try:
            n, d = float(num), float(den)
            return (n / d) if d != 0 else None
        except ValueError:
            return None
    try:
        return float(rate_str)
    except ValueError:
        return None


def probe_video(mp4_path: str) -> dict | None:
    if not os.path.isfile(mp4_path):
        return None
    cmd = [
        'ffprobe', '-v', 'error',
        '-select_streams', 'v:0',
        '-show_entries', 'stream=width,height,r_frame_rate,avg_frame_rate',
        '-show_entries', 'format=duration',
        '-of', 'json',
        mp4_path,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        return None
    try:
        data = json.loads(proc.stdout)
    except json.JSONDecodeError:
        return None
    streams = data.get('streams') or []
    if not streams:
        return None
    st = streams[0]
    fps = parse_fps(st.get('avg_frame_rate')) or parse_fps(st.get('r_frame_rate'))
    dur_raw = (data.get('format') or {}).get('duration')
    try:
        dur = float(dur_raw) if dur_raw is not None else None
    except ValueError:
        dur = None
    return {
        'width': int(st.get('width') or 0),
        'height': int(st.get('height') or 0),
        'fps': fps,
        'duration': dur,
    }


def measure_mp4_loudness(mp4_path: str) -> tuple[float | None, float | None]:
    if not os.path.isfile(mp4_path):
        return None, None
    cmd = [
        'ffmpeg', '-hide_banner', '-i', mp4_path,
        '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json',
        '-f', 'null', '-',
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        return None, None
    matches = re.findall(r'\{[^{}]*"input_i"[^{}]*\}', proc.stderr, flags=re.DOTALL)
    if not matches:
        return None, None
    try:
        info = json.loads(matches[-1])
        lufs = float(info.get('input_i'))
        tp = float(info.get('input_tp'))
        if not (math.isfinite(lufs) and math.isfinite(tp)):
            return None, None
        return round(lufs, 2), round(tp, 2)
    except (ValueError, TypeError, json.JSONDecodeError):
        return None, None


def is_interpolating_spec(spec) -> bool:
    if isinstance(spec, list) and len(spec) >= 2:
        if all(isinstance(v, (int, float)) for v in spec):
            return any(abs(float(v) - float(spec[0])) > 1e-6 for v in spec[1:])
        if all(isinstance(v, list) and len(v) >= 2 for v in spec):
            vals = [float(v[1]) for v in spec if isinstance(v[1], (int, float))]
            return len(vals) >= 2 and any(abs(v - vals[0]) > 1e-6 for v in vals[1:])
    if isinstance(spec, dict) and spec.get('from') is not None and spec.get('to') is not None:
        try:
            return abs(float(spec['to']) - float(spec['from'])) > 1e-6
        except (TypeError, ValueError):
            return False
    return False


def hud_element_interpolates(el: dict) -> bool:
    stats = el.get('stats')
    if isinstance(stats, list):
        for st in stats:
            if isinstance(st, dict) and is_interpolating_spec(st.get('val')):
                return True
    # Also support shorthand direct stat keys (e.g. water: [34, 28], battery: [50, 42])
    for key in ('water', 'battery', 'stamina', 'temp', 'health', 'food', 'oxygen', 'signal'):
        if key in el and is_interpolating_spec(el.get(key)):
            return True
    return False


def subtract_intervals(base: tuple[float, float], covers: list[tuple[float, float]]) -> list[tuple[float, float]]:
    if not covers:
        return [base]
    merged = []
    for a, b in sorted(covers):
        if b <= a:
            continue
        if merged and a <= merged[-1][1] + 1e-6:
            merged[-1] = (merged[-1][0], max(merged[-1][1], b))
        else:
            merged.append((a, b))
    uncovered = []
    cur = base[0]
    for a, b in merged:
        if a > cur + 1e-6:
            uncovered.append((cur, min(a, base[1])))
        cur = max(cur, b)
        if cur >= base[1] - 1e-6:
            break
    if cur < base[1] - 1e-6:
        uncovered.append((cur, base[1]))
    return uncovered


def _parse_vec3(v):
    if isinstance(v, (list, tuple)) and len(v) >= 3:
        try:
            return (float(v[0]), float(v[1]), float(v[2]))
        except (TypeError, ValueError):
            return None
    if isinstance(v, dict):
        try:
            return (
                float(v['x']) if v.get('x') is not None else 0.0,
                float(v['y']) if v.get('y') is not None else 0.0,
                float(v['z']) if v.get('z') is not None else 0.0,
            )
        except (TypeError, ValueError):
            return None
    return None


def _keys_segment_changed(a: dict, b: dict) -> bool:
    for f in ('x', 'y', 'zoom', 'rot'):
        default = 1.0 if f == 'zoom' else 0.0
        va = float(a[f]) if a.get(f) is not None else default
        vb = float(b[f]) if b.get(f) is not None else default
        if abs(vb - va) > 1e-4:
            return True
    for vf in ('pos', 'lookAt'):
        bv = b.get(vf)
        if bv is None:
            continue
        av = a.get(vf)
        if av is None:
            return True
        pa, pb = _parse_vec3(av), _parse_vec3(bv)
        if pa is not None and pb is not None and any(abs(pb[k] - pa[k]) > 1e-4 for k in range(3)):
            return True
    if b.get('fov') is not None:
        try:
            fb = float(b['fov'])
            fa = float(a['fov']) if a.get('fov') is not None else 42.0
            if abs(fb - fa) > 1e-4:
                return True
        except (TypeError, ValueError):
            pass
    if b.get('roll') is not None:
        try:
            rb = float(b['roll'])
            ra = float(a['roll']) if a.get('roll') is not None else float(a.get('rot', 0.0) or 0.0)
            if abs(rb - ra) > 1e-4:
                return True
        except (TypeError, ValueError):
            pass
    return False


def compute_static_gaps(scene: dict) -> tuple[float, list[dict]]:
    """Compute max static hold across all shots counting cam moves, actionAt, HUD interp, and popups."""
    shots = scene.get('shots') or []
    max_gap = 0.0
    violations = []

    for idx, sh in enumerate(shots):
        start = float(sh.get('start', 0.0))
        end = float(sh.get('end', start))
        dur = max(0.0, end - start)
        if dur <= 0.0:
            continue

        active_intervals: list[tuple[float, float]] = []
        events: list[float] = [0.0, dur]

        # 1. Camera motion analysis
        raw_cam = sh.get('cam3d') or sh.get('cam')
        if raw_cam and raw_cam != 'still':
            cfg = {'mode': raw_cam} if isinstance(raw_cam, str) else (raw_cam if isinstance(raw_cam, dict) else {})
            mode = str(cfg.get('mode') or 'still').strip().lower()
            if mode in ('breathe', 'handheld_tense', 'over_shoulder_push', 'dolly', 'orbit', 'low_angle_hero'):
                active_intervals.append((0.0, dur))
            elif mode == 'shake':
                at = max(0.0, float(cfg.get('at', 0.0)))
                sdur = float(cfg.get('dur', dur))
                active_intervals.append((at, min(dur, at + max(0.0, sdur))))
            elif mode == 'push_stop':
                s_at = max(0.0, float(cfg.get('startAt', 0.0)))
                stop_at = float(cfg.get('stopAt', cfg.get('hold', dur * 0.68)))
                active_intervals.append((s_at, min(dur, max(s_at, stop_at))))
                if 0.0 < stop_at < dur:
                    events.append(stop_at)
            elif mode == 'cuts':
                cuts = cfg.get('cuts') if isinstance(cfg.get('cuts'), list) else cfg.get('keys')
                if isinstance(cuts, list):
                    for k in cuts:
                        if isinstance(k, dict) and k.get('t') is not None:
                            kt = float(k['t'])
                            if 0.0 < kt < dur:
                                events.append(kt)
            elif mode == 'keys':
                keys = cfg.get('keys')
                if isinstance(keys, list) and len(keys) >= 2:
                    for i in range(1, len(keys)):
                        a, b = keys[i - 1], keys[i]
                        if not (isinstance(a, dict) and isinstance(b, dict)):
                            continue
                        ta = max(0.0, float(a.get('t', 0.0)))
                        tb = min(dur, float(b.get('t', dur)))
                        if tb <= ta:
                            continue
                        if _keys_segment_changed(a, b):
                            active_intervals.append((ta, tb))
                        if 0.0 < tb < dur:
                            events.append(tb)

        # 2. Elements: actionAt, HUD interpolation, overlay popups & mid-shot entries
        for el in sh.get('els') or []:
            if not isinstance(el, dict):
                continue
            etype = str(el.get('type') or '')
            t0 = max(0.0, float(el.get('t0') or 0.0))
            el_dur = el.get('dur')

            if el.get('actionAt') is not None:
                try:
                    act_t = t0 + float(el['actionAt'])
                    if 0.0 < act_t < dur:
                        events.append(act_t)
                except (TypeError, ValueError):
                    pass

            if etype == 'hud_panel' and hud_element_interpolates(el):
                span = float(el_dur) if isinstance(el_dur, (int, float)) and el_dur > 0 else max(0.0, dur - t0)
                active_intervals.append((min(dur, t0), min(dur, t0 + span)))

            if etype in POPUP_OVERLAY_TYPES:
                if 0.05 < t0 < dur - 0.05:
                    events.append(t0)
                if isinstance(el_dur, (int, float)) and el_dur > 0:
                    t_end = t0 + float(el_dur)
                    if 0.05 < t_end < dur - 0.05:
                        events.append(t_end)
                for sub_key in ('pickAt', 'revealAt', 'highlightAt'):
                    if el.get(sub_key) is not None:
                        try:
                            st = t0 + float(el[sub_key])
                            if 0.05 < st < dur - 0.05:
                                events.append(st)
                        except (TypeError, ValueError):
                            pass
            elif 0.05 < t0 < dur - 0.05:
                # Any element entering mid-shot breaks visual stasis
                events.append(t0)

        # 3. Compute static spans remaining after removing active intervals and splitting at discrete events
        uncovered = subtract_intervals((0.0, dur), active_intervals)
        ev_sorted = sorted(set(events))
        shot_max = 0.0
        worst_span = None
        for ua, ub in uncovered:
            pts = [ua] + [e for e in ev_sorted if ua < e < ub] + [ub]
            for i in range(len(pts) - 1):
                gap = pts[i + 1] - pts[i]
                if gap > shot_max:
                    shot_max = gap
                    worst_span = (start + pts[i], start + pts[i + 1])

        if shot_max > max_gap:
            max_gap = shot_max
        if shot_max > MAX_STATIC_HOLD_S + 1e-6:
            violations.append({
                'shot': idx + 1,
                'start': round(worst_span[0], 2) if worst_span else round(start, 2),
                'end': round(worst_span[1], 2) if worst_span else round(end, 2),
                'gap': round(shot_max, 2),
            })

    return round(max_gap, 2), violations


def extract_kich_ban_ypp_sections(text: str) -> tuple[str, str]:
    """Extract (title_and_metadata_text, first_30s_body_text) from kich-ban.md."""
    meta_lines = []
    body_lines = []
    meta_prefixes = (
        'tiêu đề:', 'tieu de:', 'title:', 'mô tả:', 'mo ta:', 'description:',
        'thumbnail:', 'thumb:', 'tags:', 'từ khóa:', 'tu khoa:', 'hook:', 'hashtag:',
    )
    in_frontmatter = False
    lines = text.splitlines()
    for idx, line in enumerate(lines):
        stripped = line.strip()
        if idx == 0 and stripped == '---':
            in_frontmatter = True
            continue
        if in_frontmatter:
            if stripped == '---':
                in_frontmatter = False
            else:
                meta_lines.append(line)
            continue
        cleaned = re.sub(r'^[-*•\s*_]+', '', stripped)
        cleaned = re.sub(r'^([^*_\n:]+)[*_]+:', r'\1:', cleaned)
        low = cleaned.lower()
        if stripped.startswith('#') or any(low.startswith(p) for p in meta_prefixes):
            meta_lines.append(line)
        elif stripped:
            body_lines.append(stripped)

    # First ~30 seconds of Vietnamese narration (~110 words at ~3.5 words/s)
    body_words = ' '.join(body_lines).split()
    first_30s = ' '.join(body_words[:110])
    return '\n'.join(meta_lines), first_30s


def find_ypp_terms(text: str) -> list[str]:
    if not text:
        return []
    found = []
    for term in YPP_BANNED_TERMS:
        pat = re.compile(r'(?<!\w)' + re.escape(term) + r'(?!\w)', flags=re.IGNORECASE | re.UNICODE)
        if pat.search(text):
            found.append(term)
    return found


def scan_ypp_guardrails(video_dir: str) -> list[dict]:
    """Scan kich-ban.md (title/metadata/first 30s), words.json (<=30s), and dang-tai.md."""
    hits = []

    kb_path = os.path.join(video_dir, 'kich-ban.md')
    if os.path.isfile(kb_path):
        with open(kb_path, encoding='utf-8') as f:
            kb_text = f.read()
        meta_text, first_30s_text = extract_kich_ban_ypp_sections(kb_text)
        for term in find_ypp_terms(meta_text):
            hits.append({'source': 'kich-ban.md (tiêu đề/metadata)', 'term': term})
        for term in find_ypp_terms(first_30s_text):
            hits.append({'source': 'kich-ban.md (30s đầu)', 'term': term})

    words_path = os.path.join(video_dir, 'words.json')
    if os.path.isfile(words_path):
        try:
            with open(words_path, encoding='utf-8') as f:
                words = json.load(f)
            if isinstance(words, list):
                early_tokens = [
                    str(w[2]) for w in words
                    if isinstance(w, list) and len(w) >= 3 and isinstance(w[0], (int, float)) and float(w[0]) <= 30.0
                ]
                for term in find_ypp_terms(' '.join(early_tokens)):
                    hits.append({'source': 'words.json (<=30s)', 'term': term})
        except (OSError, json.JSONDecodeError, ValueError):
            pass

    dt_path = os.path.join(video_dir, 'dang-tai.md')
    if os.path.isfile(dt_path):
        with open(dt_path, encoding='utf-8') as f:
            dt_text = f.read()
        for term in find_ypp_terms(dt_text):
            hits.append({'source': 'dang-tai.md', 'term': term})

    # Deduplicate (source, term)
    seen = set()
    unique_hits = []
    for h in hits:
        key = (h['source'], h['term'])
        if key not in seen:
            seen.add(key)
            unique_hits.append(h)
    return unique_hits


def check_lighting_limits(scene: dict) -> list[str]:
    issues = []
    for idx, sh in enumerate(scene.get('shots') or []):
        if not isinstance(sh, dict):
            continue
        for prefix, obj in (('', sh), ('atmo.', sh.get('atmo')), ('postfx.', sh.get('postfx'))):
            if not isinstance(obj, dict):
                continue
            grain = obj.get('grain')
            vig = obj.get('vig')
            if isinstance(grain, (int, float)) and grain > 0.05 + 1e-9:
                issues.append(f'shot {idx + 1}: {prefix}grain={grain} vượt trần 0.05')
            if isinstance(vig, (int, float)) and vig > 0.55 + 1e-9:
                issues.append(f'shot {idx + 1}: {prefix}vig={vig} vượt trần cấm 0.55')
    return issues


def run_validate_mjs(video_dir: str, no_browser: bool) -> dict:
    scene_path = os.path.join(video_dir, 'scene.json')
    words_path = os.path.join(video_dir, 'words.json')
    if not os.path.isfile(scene_path):
        return {'status': 'LỖI', 'detail': 'Thiếu scene.json để chạy validate.mjs', 'notes': []}

    cmd = ['node', VALIDATE_MJS, scene_path]
    if os.path.isfile(words_path):
        cmd += ['--words', words_path]
    if no_browser:
        cmd.append('--no-lint')

    proc = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    combined = (proc.stdout + '\n' + proc.stderr).strip()
    m = re.search(r'(\d+)\s+lỗi,\s+(\d+)\s+chú ý,\s+(\d+)\s+vấn đề hình ảnh', combined)
    n_err = int(m.group(1)) if m else (1 if proc.returncode != 0 else 0)
    n_warn = int(m.group(2)) if m else 0
    n_lint = int(m.group(3)) if m else 0

    notes = [ln.strip() for ln in combined.splitlines() if ln.strip()]
    if proc.returncode != 0 or n_err > 0 or (not no_browser and n_lint > 0):
        return {
            'status': 'LỖI',
            'detail': f'validate.mjs báo {n_err} lỗi, {n_warn} chú ý, {n_lint} vấn đề hình ảnh',
            'notes': notes,
        }
    if n_warn > 0:
        return {
            'status': 'CHÚ Ý',
            'detail': f'validate.mjs đạt 0 lỗi, 0 lint ({n_warn} chú ý)',
            'notes': notes,
        }
    mode_tag = 'tĩnh (--no-browser)' if no_browser else 'tĩnh + browser lint'
    return {
        'status': 'ĐẠT',
        'detail': f'validate.mjs ({mode_tag}): 0 lỗi, 0 chú ý, 0 vấn đề hình ảnh',
        'notes': [],
    }


def run_qa(video_dir: str, mode: str = 'auto', no_browser: bool = False) -> tuple[int, str]:
    video_dir = os.path.abspath(video_dir)
    slug = os.path.basename(video_dir.rstrip(os.sep)) or 'video'
    rows: list[dict] = []

    def add_row(category: str, status: str, detail: str, notes: list[str] = None):
        rows.append({
            'category': category,
            'status': status,
            'detail': detail,
            'notes': notes or [],
        })

    # 1. Required deliverable files
    missing = [f for f in REQUIRED_FILES if not os.path.isfile(os.path.join(video_dir, f))]
    thumbs_dir = os.path.join(video_dir, 'thumbs')
    thumbs_missing = not os.path.isdir(thumbs_dir)
    if thumbs_missing:
        missing.append('thumbs/')
    if missing:
        add_row('Tệp bàn giao bắt buộc', 'LỖI', f"Thiếu: {', '.join(missing)}")
    else:
        thumb_files = [
            f for f in os.listdir(thumbs_dir)
            if os.path.isfile(os.path.join(thumbs_dir, f)) and not f.startswith('.')
        ]
        if not thumb_files:
            add_row('Tệp bàn giao bắt buộc', 'CHÚ Ý', 'Đủ tệp bắt buộc nhưng thư mục thumbs/ đang trống')
        else:
            add_row('Tệp bàn giao bắt buộc', 'ĐẠT', f'Đủ 8 tệp + thumbs/ ({len(thumb_files)} ảnh)')

    # Load scene.json once for geometry/mode/static/lighting checks
    scene = None
    scene_path = os.path.join(video_dir, 'scene.json')
    if os.path.isfile(scene_path):
        try:
            with open(scene_path, encoding='utf-8') as f:
                scene = json.load(f)
        except (OSError, json.JSONDecodeError) as e:
            add_row('Cấu trúc scene.json', 'LỖI', f'Không đọc được JSON: {e}')

    # 2. validate.mjs (+ lighting limits)
    val_res = run_validate_mjs(video_dir, no_browser=no_browser)
    if scene is not None:
        light_issues = check_lighting_limits(scene)
        if light_issues:
            val_res['status'] = 'LỖI'
            val_res['detail'] += '; vượt ngưỡng ánh sáng (' + ', '.join(light_issues) + ')'
            val_res['notes'].extend(light_issues)
    add_row('Kiểm định scene (validate.mjs)', val_res['status'], val_res['detail'], val_res['notes'])

    # 3. Video dimensions & FPS (ffprobe)
    mp4_path = os.path.join(video_dir, 'final.mp4')
    probe = probe_video(mp4_path)
    resolved_mode = mode
    if resolved_mode == 'auto':
        if scene and scene.get('width') and scene.get('height'):
            resolved_mode = 'shorts' if int(scene['width']) < int(scene['height']) else 'long'
        elif probe and probe['width'] and probe['height']:
            resolved_mode = 'shorts' if probe['width'] < probe['height'] else 'long'
        else:
            resolved_mode = 'shorts'

    expected_dims = (1080, 1920) if resolved_mode == 'shorts' else (1920, 1080)
    if probe is None:
        add_row('Hình học & FPS (final.mp4)', 'LỖI', 'Không đọc được luồng video từ final.mp4 bằng ffprobe')
    else:
        w, h, fps, dur = probe['width'], probe['height'], probe['fps'], probe['duration']
        geo_errs = []
        if (w, h) != expected_dims:
            geo_errs.append(f'kích thước {w}×{h} không khớp chuẩn {resolved_mode} ({expected_dims[0]}×{expected_dims[1]})')
        if fps is None or abs(fps - 30.0) > 0.1:
            fps_txt = f'{fps:.2f}' if fps is not None else 'không rõ'
            geo_errs.append(f'fps={fps_txt} (yêu cầu 30 fps)')
        if geo_errs:
            add_row('Hình học & FPS (final.mp4)', 'LỖI', '; '.join(geo_errs))
        else:
            dur_txt = f'{dur:.2f}s' if dur is not None else 'n/a'
            add_row('Hình học & FPS (final.mp4)', 'ĐẠT', f'{w}×{h} ({resolved_mode}), {fps:.2f} fps, thời lượng {dur_txt}')

    # 4. Max static gap <= 4.0s
    if scene is None:
        add_row('Nhịp giữ chân (Static Hold <= 4.0s)', 'LỖI', 'Thiếu scene.json để đo khoảng tĩnh')
    else:
        max_gap, static_violations = compute_static_gaps(scene)
        if static_violations:
            notes = [
                f"Shot {v['shot']} ({v['start']}–{v['end']}s): đứng tĩnh {v['gap']}s > {MAX_STATIC_HOLD_S}s"
                for v in static_violations
            ]
            add_row(
                'Nhịp giữ chân (Static Hold <= 4.0s)',
                'LỖI',
                f'Phát hiện khoảng tĩnh tối đa {max_gap:.2f}s > {MAX_STATIC_HOLD_S:.1f}s ({len(static_violations)} vị trí)',
                notes,
            )
        else:
            add_row(
                'Nhịp giữ chân (Static Hold <= 4.0s)',
                'ĐẠT',
                f'Khoảng tĩnh tối đa {max_gap:.2f}s <= {MAX_STATIC_HOLD_S:.1f}s',
            )

    # 5. Audio Master Loudness (-14 LUFS ± 1.5 LU, true peak <= -1.0 dBTP)
    mix_json_path = os.path.join(video_dir, 'mix.json')
    lufs = None
    tp = None
    lufs_source = None
    if os.path.isfile(mix_json_path):
        try:
            with open(mix_json_path, encoding='utf-8') as f:
                mj = json.load(f)
            if isinstance(mj.get('integrated_lufs'), (int, float)):
                lufs = float(mj['integrated_lufs'])
            if isinstance(mj.get('true_peak_db'), (int, float)):
                tp = float(mj['true_peak_db'])
            lufs_source = 'mix.json'
        except (OSError, json.JSONDecodeError, ValueError):
            pass
    if lufs is None:
        lufs, tp = measure_mp4_loudness(mp4_path)
        lufs_source = 'final.mp4'

    if lufs is None:
        add_row('Âm lượng Master (-14 LUFS ± 1.5 LU)', 'LỖI', 'Thiếu mix.json và không đo được loudness từ final.mp4')
    else:
        lo_lufs = TARGET_LUFS - LUFS_TOLERANCE
        hi_lufs = TARGET_LUFS + LUFS_TOLERANCE
        audio_errs = []
        if not (lo_lufs <= lufs <= hi_lufs):
            audio_errs.append(f'{lufs:.2f} LUFS nằm ngoài [{lo_lufs:.1f}, {hi_lufs:.1f}] LUFS')
        if tp is not None and tp > MAX_TRUE_PEAK_DB + 1e-6:
            audio_errs.append(f'true_peak_db={tp:.2f} dBTP > {MAX_TRUE_PEAK_DB:.1f} dBTP')
        tp_txt = f', TP {tp:.2f} dBTP' if tp is not None else ''
        if audio_errs:
            add_row('Âm lượng Master (-14 LUFS ± 1.5 LU)', 'LỖI', f'({lufs_source}) ' + '; '.join(audio_errs))
        else:
            add_row('Âm lượng Master (-14 LUFS ± 1.5 LU)', 'ĐẠT', f'{lufs:.2f} LUFS{tp_txt} ({lufs_source})')

    # 6. YPP Banned-Word Guardrails
    ypp_hits = scan_ypp_guardrails(video_dir)
    if ypp_hits:
        notes = [f"Từ cấm YPP \"{h['term']}\" trong {h['source']}" for h in ypp_hits]
        terms_unique = ', '.join(sorted({h['term'] for h in ypp_hits}))
        add_row(
            'Rào chắn YPP (Từ khóa nhạy cảm)',
            'LỖI',
            f'Phát hiện từ nhạy cảm YPP: {terms_unique} ({len(ypp_hits)} vị trí)',
            notes,
        )
    else:
        add_row('Rào chắn YPP (Từ khóa nhạy cảm)', 'ĐẠT', 'Sạch từ cấm YPP ở tiêu đề, metadata, 30s đầu và dang-tai.md')

    # Tally & write qa.md
    n_err = sum(1 for r in rows if r['status'] == 'LỖI')
    n_warn = sum(1 for r in rows if r['status'] == 'CHÚ Ý')
    n_ok = sum(1 for r in rows if r['status'] == 'ĐẠT')

    md_lines = [
        f'# Báo Cáo Kiểm Định (QA) — {slug}',
        '',
        f'- **Chế độ kiểm định:** `{resolved_mode}`' + (' (`--no-browser`)' if no_browser else ' (đầy đủ browser lint)'),
        f'- **Kết luận:** **{n_err} LỖI** · {n_warn} CHÚ Ý · {n_ok} ĐẠT',
        '',
        '| Hạng mục | Trạng thái | Chi tiết |',
        '|---|---|---|',
    ]
    for r in rows:
        detail_escaped = r['detail'].replace('|', '\\|')
        md_lines.append(f"| {r['category']} | **{r['status']}** | {detail_escaped} |")

    detailed_items = [r for r in rows if r['notes']]
    if detailed_items:
        md_lines += ['', '## Chi tiết cần xử lý', '']
        for r in detailed_items:
            md_lines.append(f"### {r['category']} ({r['status']})")
            for note in r['notes']:
                md_lines.append(f'- {note}')
            md_lines.append('')

    qa_md_path = os.path.join(video_dir, 'qa.md')
    with open(qa_md_path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(md_lines).rstrip() + '\n')

    summary = f'QA {slug}: {n_err} LỖI, {n_warn} CHÚ Ý, {n_ok} ĐẠT -> {qa_md_path}'
    return (0 if n_err == 0 else 1), summary


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(
        description='Bộ kiểm định QA tự động (YPP, nhịp giữ chân, âm lượng, hình học) cho Anh Áo Vàng Sinh Tồn.'
    )
    parser.add_argument('video_dir', help='Thư mục tập video (vd: videos/tap-01)')
    parser.add_argument(
        '--mode',
        choices=('auto', 'shorts', 'long'),
        default='auto',
        help='Chế độ kiểm định tỷ lệ khung hình (mặc định: auto)',
    )
    parser.add_argument(
        '--no-browser',
        action='store_true',
        help='Bỏ qua browser lint của validate.mjs (chạy nhanh cho unit test)',
    )
    args = parser.parse_args(argv)

    if not os.path.isdir(args.video_dir):
        print(f'LỖI: Không tìm thấy thư mục {args.video_dir}', file=sys.stderr)
        return 2

    code, summary = run_qa(args.video_dir, mode=args.mode, no_browser=args.no_browser)
    print(summary)
    return code


if __name__ == '__main__':
    sys.exit(main())
