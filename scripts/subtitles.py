"""Tạo phụ đề SRT từ words.json để tải lên YouTube hoặc nhúng vào MP4.
Cách dùng:
  python3 scripts/subtitles.py words.json subs.srt [--max-chars 32] [--max-dur 6]"""
import sys, os, argparse
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wordlib import load_words, to_srt, cues

ap = argparse.ArgumentParser(description='Tạo phụ đề SRT từ words.json')
ap.add_argument('words')
ap.add_argument('out')
ap.add_argument('--max-chars', type=int, default=32, help='Số ký tự tối đa mỗi dòng, tối đa 2 dòng (mặc định 32 cho Shorts dọc; ngang dùng 42)')
ap.add_argument('--max-dur', type=float, default=6.0, help='Thời lượng tối đa mỗi khung phụ đề (giây, mặc định 6)')
a = ap.parse_args()

w = load_words(a.words)
if not w:
    print('words.json trống:', a.words, file=sys.stderr)
    sys.exit(1)
with open(a.out, 'w', encoding='utf-8') as f:
    f.write(to_srt(w, max_chars=a.max_chars, max_dur=a.max_dur))
print(f'Đã ghi {a.out} ({len(cues(w, max_chars=a.max_chars, max_dur=a.max_dur))} dòng phụ đề)')
