import json
import math
import os
import struct
import subprocess
import sys
import tempfile
import unittest
import wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOUND_PY = os.path.join(ROOT, 'scripts', 'sound.py')
QA_PY = os.path.join(ROOT, 'scripts', 'qa.py')


def write_synthetic_voice_wav(path, duration_s=6.0, sr=24000):
    """Create a realistic speech-like 24kHz mono WAV with modulated formants and pauses."""
    n = int(sr * duration_s)
    samples = []
    for i in range(n):
        t = i / sr
        # Simulate Vietnamese speech syllables with natural pauses (0.15s–2.6s, 3.1s–5.5s)
        active = (0.15 <= t <= 2.65) or (3.10 <= t <= 5.55)
        if active:
            syll = 0.5 + 0.5 * math.sin(2.0 * math.pi * 4.2 * t)
            env = 0.25 + 0.75 * syll
            f0 = 135.0 + 22.0 * math.sin(2.0 * math.pi * 1.4 * t)
            sig = (
                0.45 * math.sin(2.0 * math.pi * f0 * t)
                + 0.30 * math.sin(2.0 * math.pi * (f0 * 2.0) * t)
                + 0.18 * math.sin(2.0 * math.pi * (f0 * 3.5) * t)
                + 0.08 * math.sin(2.0 * math.pi * 680.0 * t)
            )
            val = 0.32 * env * sig
        else:
            val = 0.0
        val = max(-0.95, min(0.95, val))
        samples.append(int(val * 32767))

    with wave.open(path, 'wb') as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(struct.pack('<' + 'h' * len(samples), *samples))


def make_test_mp4(path, width=1080, height=1920, fps=30, duration_s=6.0, audio_wav=None):
    cmd = [
        'ffmpeg', '-y', '-loglevel', 'error',
        '-f', 'lavfi', '-i', f'color=c=#0d1b2a:s={width}x{height}:r={fps}:d={duration_s}',
    ]
    if audio_wav:
        cmd += ['-i', audio_wav, '-c:a', 'aac', '-b:a', '128k', '-shortest']
    else:
        cmd += ['-an']
    cmd += ['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', path]
    subprocess.run(cmd, check=True, capture_output=True, text=True)


class TestSoundAndQA(unittest.TestCase):
    def test_sound_mixer_hits_target_lufs_and_handles_unknown_set(self):
        with tempfile.TemporaryDirectory() as td:
            vo_path = os.path.join(td, 'vo.wav')
            scene_path = os.path.join(td, 'scene.json')
            mix_path = os.path.join(td, 'mix.wav')
            mix_json_path = os.path.join(td, 'mix.json')

            write_synthetic_voice_wav(vo_path, duration_s=6.0, sr=24000)
            scene = {
                'width': 1080,
                'height': 1920,
                'shots': [
                    {
                        'start': 0.0,
                        'end': 3.0,
                        'bg': {'set': 'unknown_cave'},
                        'sfx': 'flashlight',
                        'els': [
                            {'type': 'hero_aovang', 'x': 540, 'y': 1180, 's': 1.0, 'pose': 'flashlight_aim'},
                        ],
                    },
                    {
                        'start': 3.0,
                        'end': 6.0,
                        'mood': 'alert',
                        'bg': {'set': 'rooftop_storm'},
                        'sfx': 'choice_pop',
                        'els': [
                            {'type': 'hero_aovang', 'x': 540, 'y': 1180, 's': 1.0, 'pose': 'listen_alert'},
                            {'type': 'choice_ab', 'a': 'Kiểm tra cửa thang bộ', 'b': 'Giữ đèn pin tiết kiệm'},
                        ],
                    },
                ],
            }
            with open(scene_path, 'w', encoding='utf-8') as f:
                json.dump(scene, f, ensure_ascii=False, indent=2)

            proc = subprocess.run(
                [sys.executable, SOUND_PY, scene_path, vo_path, mix_path, '--mix-json', mix_json_path],
                cwd=ROOT,
                capture_output=True,
                text=True,
            )
            self.assertEqual(proc.returncode, 0, f'sound.py failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}')
            self.assertTrue(os.path.isfile(mix_path), 'mix.wav was not created')
            self.assertTrue(os.path.isfile(mix_json_path), 'mix.json was not created')

            with open(mix_json_path, encoding='utf-8') as f:
                mj = json.load(f)

            self.assertIn('integrated_lufs', mj)
            self.assertIn('true_peak_db', mj)
            self.assertIn('bed_db', mj)
            self.assertIn('amb_db', mj)
            self.assertIn('sfx_count', mj)
            self.assertIn('duration_s', mj)
            self.assertGreaterEqual(mj['integrated_lufs'], -15.5, f"LUFS too low: {mj}")
            self.assertLessEqual(mj['integrated_lufs'], -12.5, f"LUFS too high: {mj}")
            self.assertLessEqual(mj['true_peak_db'], -1.0, f"True peak too high: {mj}")
            self.assertGreaterEqual(mj['sfx_count'], 2, f"Expected >=2 SFX triggers: {mj}")
            self.assertGreaterEqual(mj['duration_s'], 5.8)

    def test_qa_catches_ypp_trigger_and_static_shot(self):
        with tempfile.TemporaryDirectory() as td:
            # Create deliverables so QA evaluates YPP and static-hold cleanly
            os.makedirs(os.path.join(td, 'thumbs'), exist_ok=True)
            with open(os.path.join(td, 'thumbs', 'thumb.png'), 'wb') as f:
                f.write(b'\x89PNG\r\n\x1a\n')
            for name, content in {
                'subs.srt': '1\n00:00:00,000 --> 00:00:02,000\nThử nghiệm.\n',
                'direction.md': '# Chỉ đạo hình ảnh\n',
                'storyboard.md': '# Storyboard\n',
                'giay-phep.md': '# Giấy phép\n',
                'kich-ban.md': (
                    '# Tiêu đề: Sống hay chết trong hầm tối\n\n'
                    'Ngày thứ nhất, 22 giờ 15. Mất điện toàn khu chung cư.\n'
                ),
            }.items():
                with open(os.path.join(td, name), 'w', encoding='utf-8') as f:
                    f.write(content)

            words = [[0.2, 0.8, 'Ngày'], [0.9, 1.5, 'thứ'], [1.6, 2.2, 'nhất']]
            with open(os.path.join(td, 'words.json'), 'w', encoding='utf-8') as f:
                json.dump(words, f, ensure_ascii=False)

            scene = {
                'width': 1080,
                'height': 1920,
                'shots': [
                    {
                        'start': 0.0,
                        'end': 5.5,
                        'bg': {'set': 'basement_b2'},
                        'els': [
                            {'type': 'hero_aovang', 'x': 540, 'y': 1180, 's': 1.0, 'pose': 'idle_alert'},
                        ],
                    }
                ],
            }
            with open(os.path.join(td, 'scene.json'), 'w', encoding='utf-8') as f:
                json.dump(scene, f, ensure_ascii=False, indent=2)

            with open(os.path.join(td, 'mix.json'), 'w', encoding='utf-8') as f:
                json.dump({
                    'integrated_lufs': -14.0,
                    'true_peak_db': -1.5,
                    'bed_db': -20.0,
                    'amb_db': -29.0,
                    'sfx_count': 1,
                    'duration_s': 5.5,
                }, f)

            make_test_mp4(os.path.join(td, 'final.mp4'), width=1080, height=1920, fps=30, duration_s=5.5)

            proc = subprocess.run(
                [sys.executable, QA_PY, td, '--no-browser'],
                cwd=ROOT,
                capture_output=True,
                text=True,
            )
            self.assertNotEqual(proc.returncode, 0, 'qa.py must exit non-zero on YPP trigger and static shot')
            qa_md_path = os.path.join(td, 'qa.md')
            self.assertTrue(os.path.isfile(qa_md_path), 'qa.md was not written')
            with open(qa_md_path, encoding='utf-8') as f:
                qa_md = f.read()

            self.assertIn('LỖI', qa_md)
            self.assertIn('YPP', qa_md)
            self.assertIn('chết', qa_md.lower())
            self.assertTrue(
                ('5.5' in qa_md or '4.0' in qa_md) and ('tĩnh' in qa_md.lower() or 'static' in qa_md.lower()),
                f'Expected static hold > 4.0s LỖI in qa.md:\n{qa_md}',
            )

    def test_qa_passes_clean_fixture(self):
        with tempfile.TemporaryDirectory() as td:
            vo_path = os.path.join(td, 'vo.wav')
            scene_path = os.path.join(td, 'scene.json')
            mix_path = os.path.join(td, 'mix.wav')
            mix_json_path = os.path.join(td, 'mix.json')

            write_synthetic_voice_wav(vo_path, duration_s=6.0, sr=24000)

            scene = {
                'width': 1080,
                'height': 1920,
                'shots': [
                    {
                        'start': 0.0,
                        'end': 3.0,
                        'mood': 'prep',
                        'bg': {'set': 'corridor_blackout'},
                        'cam': {'mode': 'breathe'},
                        'sfx': 'flashlight',
                        'els': [
                            {'type': 'hero_aovang', 'x': 540, 'y': 1180, 's': 1.0, 'pose': 'flashlight_aim', 'actionAt': 0.8},
                            {
                                'type': 'hud_panel',
                                'day': 1,
                                'time': '22:15',
                                'location': 'Hành lang tầng 8',
                                'stats': [
                                    {'label': 'Nước', 'val': [48, 42], 'color': 'cyan'},
                                    {'label': 'Pin', 'val': [65, 58], 'color': 'amber'},
                                ],
                            },
                        ],
                    },
                    {
                        'start': 3.0,
                        'end': 6.0,
                        'mood': 'tension',
                        'bg': {'set': 'basement_b2'},
                        'cam': {'mode': 'handheld_tense'},
                        'sfx': [{'kind': 'step', 'at': 0.4}, {'kind': 'choice_pop', 'at': 1.5}],
                        'els': [
                            {'type': 'hero_aovang', 'x': 540, 'y': 1180, 's': 1.0, 'pose': 'listen_alert'},
                            {'type': 'choice_ab', 't0': 1.5, 'a': 'Kiểm tra cửa thoát hiểm', 'b': 'Quay lại kho nước'},
                        ],
                    },
                ],
            }
            with open(scene_path, 'w', encoding='utf-8') as f:
                json.dump(scene, f, ensure_ascii=False, indent=2)

            # Produce real mastered mix.wav and mix.json via sound.py
            subprocess.run(
                [sys.executable, SOUND_PY, scene_path, vo_path, mix_path, '--mix-json', mix_json_path],
                cwd=ROOT,
                check=True,
                capture_output=True,
                text=True,
            )

            # Produce real 1080x1920 @ 30fps final.mp4
            make_test_mp4(os.path.join(td, 'final.mp4'), width=1080, height=1920, fps=30, duration_s=6.0, audio_wav=mix_path)

            os.makedirs(os.path.join(td, 'thumbs'), exist_ok=True)
            with open(os.path.join(td, 'thumbs', 'thumb_a.png'), 'wb') as f:
                f.write(b'\x89PNG\r\n\x1a\n')

            words = [
                [0.2, 0.7, 'Ngày'], [0.75, 1.2, 'một'], [1.3, 2.1, 'mất'], [2.15, 2.7, 'điện.'],
                [3.2, 3.8, 'Chọn'], [3.85, 4.4, 'lối'], [4.45, 5.2, 'nào?'],
            ]
            with open(os.path.join(td, 'words.json'), 'w', encoding='utf-8') as f:
                json.dump(words, f, ensure_ascii=False)

            for name, content in {
                'subs.srt': '1\n00:00:00,200 --> 00:00:02,700\nNgày một mất điện.\n',
                'direction.md': '# Chỉ đạo hình ảnh\nĐèn pin vàng ấm.\n',
                'storyboard.md': '# Storyboard\nShot 1 -> Shot 2.\n',
                'giay-phep.md': '# Giấy phép\nVieNeu-TTS Apache-2.0, Kenney CC0.\n',
                'kich-ban.md': (
                    '# Tiêu đề: 72 giờ mất điện chung cư — Bạn chọn A hay B?\n\n'
                    'Ngày thứ nhất, 22 giờ 15. Toàn khu mất điện, pin chỉ còn 65 phần trăm.\n'
                    'Nếu là bạn, chọn lối thoát hiểm hay quay lại kho nước?\n'
                ),
                'dang-tai.md': (
                    'Tiêu đề: 72 giờ mất điện chung cư — Bạn chọn A hay B?\n'
                    'Mô tả: Nhật ký sinh tồn Anh Áo Vàng.\n'
                ),
            }.items():
                with open(os.path.join(td, name), 'w', encoding='utf-8') as f:
                    f.write(content)

            proc = subprocess.run(
                [sys.executable, QA_PY, td, '--no-browser'],
                cwd=ROOT,
                capture_output=True,
                text=True,
            )
            qa_md_path = os.path.join(td, 'qa.md')
            if os.path.isfile(qa_md_path):
                with open(qa_md_path, encoding='utf-8') as f:
                    qa_md = f.read()
            else:
                qa_md = ''
            self.assertEqual(proc.returncode, 0, f'Clean fixture failed qa.py:\n{proc.stdout}\n{proc.stderr}\n{qa_md}')
            self.assertIn('0 LỖI', qa_md)

    def test_sound_all_moods_sets_sfx_and_silent_clip_safety(self):
        with tempfile.TemporaryDirectory() as td:
            # 1. Exercise all 3 moods, all 6 ambience sets, and all 9 SFX triggers in a 6s clip
            vo_path = os.path.join(td, 'vo.wav')
            scene_path = os.path.join(td, 'scene_all.json')
            mix_path = os.path.join(td, 'mix_all.wav')
            mj_path = os.path.join(td, 'mix_all.json')
            write_synthetic_voice_wav(vo_path, duration_s=6.0, sr=24000)

            scene = {
                'width': 1920,
                'height': 1080,
                'shots': [
                    {
                        'start': 0.0, 'end': 1.0, 'mood': 'prep',
                        'bg': {'set': 'corridor_blackout'},
                        'sfx': ['flashlight', {'kind': 'step', 'at': 0.5}],
                        'els': [],
                    },
                    {
                        'start': 1.0, 'end': 2.0, 'mood': 'tension',
                        'bg': {'set': 'rooftop_storm'},
                        'sfx': ['creak', {'kind': 'radio', 'at': 0.4}],
                        'els': [],
                    },
                    {
                        'start': 2.0, 'end': 3.0, 'mood': 'alert',
                        'bg': {'set': 'basement_b2'},
                        'silenceDrop': True,
                        'sfx': ['hud_warn', {'kind': 'choice_pop', 'at': 0.5}],
                        'els': [],
                    },
                    {
                        'start': 3.0, 'end': 4.0, 'mood': 'prep',
                        'bg': {'set': 'flooded_street'},
                        'sfx': 'item_get',
                        'els': [],
                    },
                    {
                        'start': 4.0, 'end': 5.0, 'mood': 'tension',
                        'bg': {'set': 'forest_camp'},
                        'sfx': 'knock',
                        'els': [],
                    },
                    {
                        'start': 5.0, 'end': 6.0, 'mood': 'alert',
                        'bg': {'set': 'supermarket_dark'},
                        'sfx': 'boom',
                        'els': [],
                    },
                ],
            }
            with open(scene_path, 'w', encoding='utf-8') as f:
                json.dump(scene, f, ensure_ascii=False)

            proc = subprocess.run(
                [sys.executable, SOUND_PY, scene_path, vo_path, mix_path, '--mix-json', mj_path],
                cwd=ROOT,
                capture_output=True,
                text=True,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            with open(mj_path, encoding='utf-8') as f:
                mj = json.load(f)
            self.assertEqual(mj['sfx_count'], 9)
            self.assertGreaterEqual(mj['integrated_lufs'], -15.5)
            self.assertLessEqual(mj['integrated_lufs'], -12.5)
            self.assertLessEqual(mj['true_peak_db'], -1.0)

            # 2. Verify short 3s silent vocal clip handles zero-energy voice without NaN/crash
            silent_vo = os.path.join(td, 'silent.wav')
            with wave.open(silent_vo, 'wb') as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(24000)
                wf.writeframes(b'\x00\x00' * (24000 * 3))
            short_scene = os.path.join(td, 'short.json')
            short_mix = os.path.join(td, 'short_mix.wav')
            short_mj = os.path.join(td, 'short_mix.json')
            with open(short_scene, 'w', encoding='utf-8') as f:
                json.dump({'width': 1080, 'height': 1920, 'shots': [{'start': 0.0, 'end': 3.0, 'els': []}]}, f)
            proc2 = subprocess.run(
                [sys.executable, SOUND_PY, short_scene, silent_vo, short_mix, '--mix-json', short_mj],
                cwd=ROOT,
                capture_output=True,
                text=True,
            )
            self.assertEqual(proc2.returncode, 0, proc2.stderr)
            with open(short_mj, encoding='utf-8') as f:
                smj = json.load(f)
            self.assertTrue(math.isfinite(smj['integrated_lufs']))
            self.assertTrue(math.isfinite(smj['true_peak_db']))

    def test_qa_static_hold_detectors_and_dang_tai_ypp(self):
        sys.path.insert(0, os.path.join(ROOT, 'scripts'))
        try:
            import qa as qa_mod
        finally:
            sys.path.pop(0)

        # 5.5s shot broken up by actionAt at 2.6s -> max gap 2.9s <= 4.0s
        g1, v1 = qa_mod.compute_static_gaps({
            'shots': [{
                'start': 0.0, 'end': 5.5, 'cam': 'still',
                'els': [{'type': 'hero_aovang', 'actionAt': 2.6}],
            }]
        })
        self.assertLessEqual(g1, 4.0)
        self.assertEqual(v1, [])

        # 5.5s shot with HUD stat interpolation [34, 28] -> continuous motion (0.0s gap)
        g2, v2 = qa_mod.compute_static_gaps({
            'shots': [{
                'start': 0.0, 'end': 5.5, 'cam': 'still',
                'els': [{'type': 'hud_panel', 'stats': [{'label': 'Nước', 'val': [34, 28]}]}],
            }]
        })
        self.assertEqual(g2, 0.0)
        self.assertEqual(v2, [])

        # 5.5s shot with mid-shot choice_ab popup at t0=2.8 -> max gap 2.8s <= 4.0s
        g3, v3 = qa_mod.compute_static_gaps({
            'shots': [{
                'start': 0.0, 'end': 5.5, 'cam': 'still',
                'els': [{'type': 'choice_ab', 't0': 2.8, 'a': 'A', 'b': 'B'}],
            }]
        })
        self.assertLessEqual(g3, 4.0)
        self.assertEqual(v3, [])

        # YPP scan catches banned terms in dang-tai.md and kich-ban.md first 30s
        with tempfile.TemporaryDirectory() as td:
            with open(os.path.join(td, 'kich-ban.md'), 'w', encoding='utf-8') as f:
                f.write('# Tiêu đề: Đêm mất điện\n\nCảnh báo có máu me ở cầu thang.\n')
            with open(os.path.join(td, 'dang-tai.md'), 'w', encoding='utf-8') as f:
                f.write('Tiêu đề: Khám phá hầm B2\nMô tả: Không nên tự tử hay mạo hiểm.\n')
            hits = qa_mod.scan_ypp_guardrails(td)
            found_terms = {h['term'] for h in hits}
            self.assertIn('máu me', found_terms)
            self.assertIn('tự tử', found_terms)

    def test_qa_flags_postfx_lighting_and_bulleted_markdown_ypp_metadata(self):
        sys.path.insert(0, os.path.join(ROOT, 'scripts'))
        try:
            import qa as qa_mod
        finally:
            sys.path.pop(0)

        # 1. check_lighting_limits must flag grain/vig inside postfx (and atmo)
        postfx_issues = qa_mod.check_lighting_limits({
            'shots': [
                {'start': 0.0, 'end': 3.0, 'postfx': {'grain': 0.09, 'vig': 0.85}},
                {'start': 3.0, 'end': 6.0, 'atmo': {'grain': 0.07, 'vig': 0.70}},
            ]
        })
        self.assertTrue(
            any('grain=0.09' in msg for msg in postfx_issues),
            f'Expected postfx grain violation, got: {postfx_issues}',
        )
        self.assertTrue(
            any('vig=0.85' in msg for msg in postfx_issues),
            f'Expected postfx vig violation, got: {postfx_issues}',
        )
        self.assertTrue(
            any('grain=0.07' in msg for msg in postfx_issues),
            f'Expected atmo grain violation, got: {postfx_issues}',
        )
        self.assertTrue(
            any('vig=0.7' in msg for msg in postfx_issues),
            f'Expected atmo vig violation, got: {postfx_issues}',
        )

        # 2. YPP scanner must catch late bulleted/bolded Markdown metadata in kich-ban.md
        with tempfile.TemporaryDirectory() as td:
            # Pad > 130 clean words before the late bulleted metadata line so it is NOT in first_30s
            clean_body = ' '.join(['hành', 'lang', 'tối', 'đèn', 'pin', 'nước', 'sạch'] * 22)
            with open(os.path.join(td, 'kich-ban.md'), 'w', encoding='utf-8') as f:
                f.write(
                    '# Tiêu đề: Đêm mất điện tầng 14\n\n'
                    f'{clean_body}\n\n'
                    '- **Tags:** sống hay chết\n'
                )
            hits = qa_mod.scan_ypp_guardrails(td)
            meta_hits = [h for h in hits if 'metadata' in h['source']]
            self.assertTrue(
                any(h['term'] == 'chết' for h in meta_hits),
                f'Expected bulleted/bolded late metadata YPP hit for "chết", got: {hits}',
            )

            # Also verify full qa.py CLI marks it as YPP LỖI
            os.makedirs(os.path.join(td, 'thumbs'), exist_ok=True)
            with open(os.path.join(td, 'thumbs', 'thumb.png'), 'wb') as f:
                f.write(b'\x89PNG\r\n\x1a\n')
            for name, content in {
                'subs.srt': '1\n00:00:00,000 --> 00:00:02,000\nThử nghiệm.\n',
                'direction.md': '# Chỉ đạo\n',
                'storyboard.md': '# Storyboard\n',
                'giay-phep.md': '# Giấy phép\n',
            }.items():
                with open(os.path.join(td, name), 'w', encoding='utf-8') as f:
                    f.write(content)
            with open(os.path.join(td, 'words.json'), 'w', encoding='utf-8') as f:
                json.dump([[0.2, 0.8, 'Đêm'], [0.9, 1.5, 'mất'], [1.6, 2.2, 'điện']], f, ensure_ascii=False)
            with open(os.path.join(td, 'scene.json'), 'w', encoding='utf-8') as f:
                json.dump({
                    'width': 1080, 'height': 1920,
                    'shots': [{
                        'start': 0.0, 'end': 3.0, 'cam': {'mode': 'breathe'},
                        'bg': {'set': 'corridor_blackout'},
                        'postfx': {'grain': 0.09, 'vig': 0.85},
                        'els': [{'type': 'hero_aovang', 'x': 540, 'y': 1180, 's': 1.0}],
                    }],
                }, f, ensure_ascii=False)
            with open(os.path.join(td, 'mix.json'), 'w', encoding='utf-8') as f:
                json.dump({
                    'integrated_lufs': -14.0, 'true_peak_db': -1.5,
                    'bed_db': -20.0, 'amb_db': -29.0, 'sfx_count': 1, 'duration_s': 3.0,
                }, f)
            make_test_mp4(os.path.join(td, 'final.mp4'), width=1080, height=1920, fps=30, duration_s=3.0)

            proc = subprocess.run(
                [sys.executable, QA_PY, td, '--no-browser'],
                cwd=ROOT, capture_output=True, text=True,
            )
            self.assertNotEqual(proc.returncode, 0, 'qa.py must exit non-zero on postfx + bulleted YPP LỖI')
            with open(os.path.join(td, 'qa.md'), encoding='utf-8') as f:
                qa_md = f.read()
            self.assertIn('LỖI', qa_md)
            self.assertIn('YPP', qa_md)
            self.assertIn('chết', qa_md.lower())
            self.assertIn('0.09', qa_md)
            self.assertIn('0.85', qa_md)

    def test_voice_carve_eq_zero_phase_attenuates_inband_without_edge_boost(self):
        import numpy as np

        sys.path.insert(0, os.path.join(ROOT, 'scripts'))
        try:
            import sound as sound_mod
        finally:
            sys.path.pop(0)

        sr = sound_mod.SR
        dur = 2.0
        n = int(sr * dur)
        t = np.arange(n, dtype=np.float32) / sr
        mid_a, mid_b = int(sr * 0.25), int(sr * 1.75)

        def measure_gain_db(freq_hz):
            sig = np.sin(2.0 * math.pi * freq_hz * t).astype(np.float32)
            stereo = np.stack([sig, sig], axis=1)
            out = sound_mod.apply_voice_carve_eq(stereo, carve_db=-4.5)
            in_rms = sound_mod.safe_rms(stereo[mid_a:mid_b])
            out_rms = sound_mod.safe_rms(out[mid_a:mid_b])
            return 20.0 * math.log10(out_rms / in_rms)

        # In-band ~600 Hz must be cleanly cut by ~3.5–5.0 dB
        g_inband = measure_gain_db(600.0)
        self.assertGreaterEqual(g_inband, -5.0, f'600 Hz over-attenuated: {g_inband:.2f} dB')
        self.assertLessEqual(g_inband, -3.5, f'600 Hz under-attenuated: {g_inband:.2f} dB')

        # Band-edge and near-band tones must NEVER boost above 0 dB
        for f_hz in (180.0, 230.0, 1450.0, 1800.0):
            g_edge = measure_gain_db(f_hz)
            self.assertLessEqual(g_edge, 0.05, f'Unexpected boost at {f_hz} Hz: {g_edge:.2f} dB')

        # Short-buffer guard must never raise ValueError
        tiny = np.zeros((32, 2), dtype=np.float32)
        out_tiny = sound_mod.apply_voice_carve_eq(tiny, carve_db=-4.5)
        self.assertEqual(out_tiny.shape, tiny.shape)

    def test_master_to_lufs_refinement_uses_out_dir_same_filesystem(self):
        from unittest import mock

        sys.path.insert(0, os.path.join(ROOT, 'scripts'))
        try:
            import sound as sound_mod
        finally:
            sys.path.pop(0)

        with tempfile.TemporaryDirectory() as td:
            raw_wav = os.path.join(td, 'raw.wav')
            write_synthetic_voice_wav(raw_wav, duration_s=3.0, sr=24000)
            custom_out_dir = os.path.join(td, 'nested_custom_out')
            out_wav = os.path.join(custom_out_dir, 'mix.wav')

            real_ntf = tempfile.NamedTemporaryFile
            real_measure = sound_mod.measure_loudnorm
            seen_dirs = []
            measure_calls = {'n': 0}

            def tracking_ntf(*args, **kwargs):
                seen_dirs.append(kwargs.get('dir'))
                return real_ntf(*args, **kwargs)

            def forced_refine_measure(path):
                measure_calls['n'] += 1
                res = real_measure(path)
                # Force call #2 (post-pass2 check) outside [-15, -13] so refinement loop executes
                if measure_calls['n'] == 2:
                    res = dict(res)
                    res['input_i'] = '-18.00'
                return res

            with mock.patch.object(sound_mod.tempfile, 'NamedTemporaryFile', side_effect=tracking_ntf), \
                 mock.patch.object(sound_mod, 'measure_loudnorm', side_effect=forced_refine_measure):
                lufs, tp = sound_mod.master_to_lufs(raw_wav, out_wav, target_lufs=-14.0, max_tp=-1.0)

            self.assertTrue(os.path.isfile(out_wav), 'out_wav was not written')
            self.assertGreaterEqual(len(seen_dirs), 1, 'Expected refinement loop to create temp file')
            for d in seen_dirs:
                self.assertEqual(
                    os.path.abspath(d or ''),
                    os.path.abspath(custom_out_dir),
                    f'Temp file dir {d!r} must match out_wav dir {custom_out_dir!r}',
                )
            self.assertTrue(math.isfinite(lufs))
            self.assertTrue(math.isfinite(tp))

    def test_qa_recognizes_3d_camera_modes_and_catches_3d_still(self):
        sys.path.insert(0, os.path.join(ROOT, 'scripts'))
        try:
            import qa as qa_mod
        finally:
            sys.path.pop(0)

        for mode in ('orbit', 'dolly', 'over_shoulder_push', 'low_angle_hero'):
            gap, viol = qa_mod.compute_static_gaps({
                'mode': '3d',
                'shots': [{'start': 0.0, 'end': 6.0, 'cam': {'mode': mode}, 'els': []}],
            })
            self.assertEqual(gap, 0.0, f'3D cam mode {mode} should have 0 static gap, got {gap}')
            self.assertEqual(viol, [], f'3D cam mode {mode} should have 0 violations, got {viol}')

            gap3d, viol3d = qa_mod.compute_static_gaps({
                'mode': '3d',
                'shots': [{'start': 0.0, 'end': 6.0, 'cam3d': {'mode': mode}, 'els': []}],
            })
            self.assertEqual(gap3d, 0.0, f'3D cam3d mode {mode} should have 0 static gap, got {gap3d}')
            self.assertEqual(viol3d, [], f'3D cam3d mode {mode} should have 0 violations, got {viol3d}')

        for keys in (
            [{'t': 0.0, 'pos': [0, 2, 6], 'lookAt': [0, 1, 0]}, {'t': 6.0, 'pos': [2, 2.5, 4], 'lookAt': [0, 1, 0]}],
            [{'t': 0.0, 'pos': {'x': 0, 'y': 2, 'z': 6}, 'lookAt': {'x': 0, 'y': 1, 'z': 0}}, {'t': 6.0, 'lookAt': {'x': 1.5, 'y': 1, 'z': 0}}],
            [{'t': 0.0, 'pos': [0, 2, 6], 'fov': 42}, {'t': 6.0, 'fov': 32}],
            [{'t': 0.0, 'pos': [0, 2, 6], 'roll': 0.0}, {'t': 6.0, 'roll': 0.15}],
        ):
            g_k, v_k = qa_mod.compute_static_gaps({
                'mode': '3d',
                'shots': [{'start': 0.0, 'end': 6.0, 'cam': {'mode': 'keys', 'keys': keys}, 'els': []}],
            })
            self.assertEqual(g_k, 0.0, f'3D keys {keys} should have 0 static gap, got {g_k}')
            self.assertEqual(v_k, [], f'3D keys {keys} should have 0 violations, got {v_k}')

        # 6.0s still shots (via cam or cam3d) and unchanged 3D keys must still be flagged
        for still_shot in (
            {'start': 0.0, 'end': 6.0, 'cam': 'still', 'els': []},
            {'start': 0.0, 'end': 6.0, 'cam3d': {'mode': 'still'}, 'els': []},
            {
                'start': 0.0,
                'end': 6.0,
                'cam': {'mode': 'keys', 'keys': [{'t': 0.0, 'pos': {'x': 0, 'y': 2, 'z': 6}, 'fov': 42}, {'t': 6.0}]},
                'els': [],
            },
        ):
            g_s, v_s = qa_mod.compute_static_gaps({'mode': '3d', 'shots': [still_shot]})
            self.assertEqual(g_s, 6.0, f'Static 6.0s shot {still_shot} must report gap=6.0, got {g_s}')
            self.assertEqual(len(v_s), 1, f'Static 6.0s shot {still_shot} must report 1 violation, got {v_s}')

    def test_no_forbidden_references_in_sound_and_qa(self):
        forbidden = ['gocnhinkhac', 'Sổ Tay Kẻ Khờ', 'Thanh Bình', 'Noir']
        for path in (SOUND_PY, QA_PY):
            self.assertTrue(os.path.isfile(path), f'Missing {path}')
            with open(path, encoding='utf-8') as f:
                text = f.read()
            for token in forbidden:
                self.assertNotIn(token, text, f'Forbidden token {token!r} found in {path}')


if __name__ == '__main__':
    unittest.main()
