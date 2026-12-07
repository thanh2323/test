import os
import subprocess
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FORBIDDEN = [
    'gocnhinkhac',
    'Sổ Tay Kẻ Khờ',
    'Góc Nhìn Khác',
    'Thanh Bình',
    '.gnk-',
    'gnk_tts_',
]


class TestInfra(unittest.TestCase):
    def test_assets_and_licenses_present(self):
        required_paths = [
            os.path.join(ROOT, 'rights', 'LICENSES.md'),
            os.path.join(ROOT, 'assets', 'music', 'README.md'),
            os.path.join(ROOT, 'assets', 'fonts', 'inter-vietnamese-800-normal.woff2'),
            os.path.join(ROOT, 'assets', 'fonts', 'Anton-Regular.ttf'),
            os.path.join(ROOT, 'assets', 'sfx', 'kenney'),
        ]
        for path in required_paths:
            self.assertTrue(os.path.exists(path), f'Missing required asset/license path: {path}')
        kenney_entries = os.listdir(os.path.join(ROOT, 'assets', 'sfx', 'kenney'))
        self.assertGreater(len(kenney_entries), 0, 'assets/sfx/kenney/ should not be empty')

    def test_no_gocnhinkhac_leakage_in_scripts(self):
        scripts_dir = os.path.join(ROOT, 'scripts')
        self.assertTrue(os.path.isdir(scripts_dir), 'scripts/ directory does not exist')
        checked = 0
        for base, _, files in os.walk(scripts_dir):
            for fname in sorted(files):
                if not fname.endswith(('.py', '.js', '.mjs')):
                    continue
                checked += 1
                fpath = os.path.join(base, fname)
                with open(fpath, encoding='utf-8') as f:
                    content = f.read()
                for token in FORBIDDEN:
                    self.assertNotIn(token, content, f'Forbidden token {token!r} found in {fpath}')
        self.assertGreaterEqual(checked, 9, f'Expected at least 9 script files, found {checked}')

    def test_voice_cli_defaults_to_adam(self):
        voice_py = os.path.join(ROOT, 'scripts', 'voice.py')
        self.assertTrue(os.path.isfile(voice_py), 'Missing scripts/voice.py')
        with open(voice_py, encoding='utf-8') as f:
            src = f.read()
        self.assertIn("default='Adam'", src)

        proc = subprocess.run(
            [sys.executable, voice_py, '--list'],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=True,
        )
        self.assertIn('Adam', proc.stdout)

    def test_subtitles_and_evidence_cli(self):
        subtitles_py = os.path.join(ROOT, 'scripts', 'subtitles.py')
        evidence_py = os.path.join(ROOT, 'scripts', 'evidence.py')
        self.assertTrue(os.path.isfile(subtitles_py), 'Missing scripts/subtitles.py')
        self.assertTrue(os.path.isfile(evidence_py), 'Missing scripts/evidence.py')

        with tempfile.TemporaryDirectory() as td:
            words_path = os.path.join(td, 'words.json')
            srt_path = os.path.join(td, 'subs.srt')
            with open(words_path, 'w', encoding='utf-8') as f:
                f.write('[[0.0, 0.35, "Ngày"], [0.36, 0.80, "ba."]]')

            subprocess.run(
                [sys.executable, subtitles_py, words_path, srt_path],
                cwd=ROOT,
                capture_output=True,
                text=True,
                check=True,
            )
            with open(srt_path, encoding='utf-8') as f:
                srt = f.read()
            self.assertIn('00:00:00,000 --> ', srt)
            self.assertIn('Ngày ba.', srt)

            # Verify evidence.py fingerprint generation in an isolated temp root
            sys.path.insert(0, os.path.join(ROOT, 'scripts'))
            try:
                import evidence
                old_root = evidence.ROOT
                evidence.ROOT = td
                try:
                    slug_dir = os.path.join(td, 'pilot-test')
                    os.makedirs(slug_dir, exist_ok=True)
                    with open(os.path.join(slug_dir, 'sample.txt'), 'w', encoding='utf-8') as f:
                        f.write('anh-ao-vang')
                    for cache_dir in ('.render-cache', '.voice-cache', '.aav-cache', '.aav-render-tmp'):
                        cpath = os.path.join(slug_dir, cache_dir)
                        os.makedirs(cpath, exist_ok=True)
                        with open(os.path.join(cpath, 'ephemeral.bin'), 'w', encoding='utf-8') as f:
                            f.write('cached')
                    evidence.run('pilot-test')
                    fp = os.path.join(slug_dir, 'van-tay.sha256')
                    self.assertTrue(os.path.isfile(fp))
                    with open(fp, encoding='utf-8') as f:
                        fp_text = f.read()
                    self.assertIn('sample.txt', fp_text)
                    self.assertNotIn('.render-cache', fp_text)
                    self.assertNotIn('.voice-cache', fp_text)
                    self.assertNotIn('.aav-cache', fp_text)
                    self.assertNotIn('.aav-render-tmp', fp_text)
                finally:
                    evidence.ROOT = old_root
            finally:
                sys.path.pop(0)


if __name__ == '__main__':
    unittest.main()
