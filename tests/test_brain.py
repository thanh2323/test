import glob
import os
import subprocess
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

REQUIRED_FILES = [
    'AGENTS.md',
    'brand/kenh.md',
    'brain/INDEX.md',
    'brain/decisions.md',
    'brain/roadmap.md',
    'brain/lessons/inbox.md',
    'brain/rules/invariants.md',
    'brain/rules/visual-style.md',
    'brain/rules/audio.md',
    'brain/rules/shorts-storytelling.md',
    'brain/rules/long-storytelling.md',
    'brain/rules/edit-and-motion.md',
    'brain/rules/defaults.md',
    'brain/workflow/1-ideas-script.md',
    'brain/workflow/2-voice-storyboard.md',
    'brain/workflow/3-produce-qa-learn.md',
    'brain/knowledge/content-pillars.md',
    'brain/knowledge/voice-and-tone.md',
    'brain/knowledge/youtube-monetization.md',
    'brain/knowledge/youtube-seo-titles.md',
]

FORBIDDEN = [
    'Sổ Tay Kẻ Khờ',
    'Góc Nhìn Khác',
    'Thanh Bình',
    'gocnhinkhac',
    'Noir',
]


class TestBrain(unittest.TestCase):
    def test_required_brain_files_exist(self):
        self.assertEqual(len(REQUIRED_FILES), 20)
        for rel in REQUIRED_FILES:
            path = os.path.join(ROOT, rel)
            self.assertTrue(os.path.isfile(path), f'Missing required file: {rel}')

    def test_brain_files_size_header_and_index_clean(self):
        proc = subprocess.run(
            [sys.executable, os.path.join(ROOT, 'scripts', 'brain_index.py')],
            cwd=ROOT,
            capture_output=True,
            text=True,
        )
        self.assertEqual(proc.returncode, 0, f'brain_index.py failed: {proc.stderr}')
        self.assertNotIn('CẢNH BÁO', proc.stdout, f'brain_index.py emitted warnings:\n{proc.stdout}')

        brain_files = sorted(glob.glob(os.path.join(ROOT, 'brain', '**', '*.md'), recursive=True))
        checked = 0
        for fpath in brain_files:
            rel = os.path.relpath(fpath, ROOT)
            if rel == 'brain/INDEX.md' or rel.startswith('brain/reference/'):
                continue
            checked += 1
            with open(fpath, encoding='utf-8') as f:
                lines = f.read().splitlines()
            self.assertTrue(lines and lines[0].startswith('> Dùng khi:'), f'{rel} must start with "> Dùng khi:"')
            self.assertLessEqual(len(lines), 150, f'{rel} has {len(lines)} lines (> 150)')
            size = os.path.getsize(fpath)
            self.assertLessEqual(size, 8500, f'{rel} is {size} bytes (> 8500)')
        self.assertGreaterEqual(checked, 17, f'Expected at least 17 brain markdown files, found {checked}')

    def test_no_noir_leakage_in_brain(self):
        for rel in REQUIRED_FILES:
            fpath = os.path.join(ROOT, rel)
            self.assertTrue(os.path.isfile(fpath), f'Missing file for leakage check: {rel}')
            with open(fpath, encoding='utf-8') as f:
                content = f.read()
            for token in FORBIDDEN:
                self.assertNotIn(token, content, f'Forbidden token {token!r} found in {rel}')


if __name__ == '__main__':
    unittest.main()
