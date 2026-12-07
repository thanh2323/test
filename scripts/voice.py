"""Tạo giọng đọc thương mại cho Anh Áo Vàng Sinh Tồn.

Mặc định tiếng Việt: VieNeu-TTS v3 Turbo (Apache-2.0, chạy offline trên CPU, dùng thương mại sạch 100%).
Lưu ý: giọng Edge (vi-VN-*) KHÔNG được phép dùng cho video đăng kiếm tiền, chỉ dùng để nghe nháp nếu cần.

Cách dùng:
  python3 scripts/voice.py script.txt vo.wav --shorts [--voice "Adam"] [--speed 1.00] [--takes 2]
  python3 scripts/voice.py script.txt vo.wav --shorts --takes 1    # bản nháp nhanh để nghe thử
"""
import sys, os, re, asyncio, tempfile, subprocess, argparse
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
os.environ['PATH'] = os.path.join(HERE, '..', 'bin') + os.pathsep + os.environ['PATH']

ap = argparse.ArgumentParser(description='Tạo giọng đọc AI cho Anh Áo Vàng Sinh Tồn')
ap.add_argument('src', nargs='?', help='File kịch bản .txt (UTF-8)')
ap.add_argument('out', nargs='?', help='File âm thanh đầu ra (.wav hoặc .mp3)')
ap.add_argument('--voice', default='Adam', help='Giọng VieNeu (mặc định "Adam"; khác: "Hải Đăng", "Adam bựa", "Thiện Minh", "Thái Sơn")')
ap.add_argument('--engine', choices=('auto', 'vieneu', 'edge'), default='auto', help='Bộ tổng hợp giọng nói (mặc định vieneu)')
ap.add_argument('--speed', type=float, default=None, help='Tốc độ chung cả bài (VieNeu mặc định 1.00 mộc nguyên bản cho Anh Áo Vàng Sinh Tồn)')
ap.add_argument('--temp', type=float, default=0.62, help='(VieNeu) temperature (mặc định 0.62 cho tròn vành rõ chữ)')
ap.add_argument('--takes', type=int, default=2, help='(VieNeu) số bản tạo cho mỗi cụm (1 = nhanh để nghe thử)')
ap.add_argument('--gap-scale', type=float, default=0.65, help='(VieNeu) hệ số khoảng nghỉ sau mỗi cụm đọc (mặc định 0.65 cho nhịp chắc)')
ap.add_argument('--sentence-gap', type=float, default=0.25, help='(VieNeu) khoảng lặng tối thiểu sau mỗi câu trong cụm (mặc định 0.25 s)')
ap.add_argument('--shorts', action='store_true', help='(VieNeu) nhịp Shorts: cắt im lặng thừa, khe giữa câu ≤ 0,28 s, giữa đoạn ≤ 0,4 s')
ap.add_argument('--no-align', action='store_true', help='(VieNeu) không dùng Whisper căn mốc từ')
ap.add_argument('--pitch', default='+0Hz', help='Độ cao giọng cho Edge TTS (chỉ nháp)')
ap.add_argument('--pause', type=float, default=0.35, help='Khoảng nghỉ (giây) giữa các đoạn (Edge nháp)')
ap.add_argument('--list', action='store_true', help='Liệt kê các giọng khuyên dùng')
ap.add_argument('--words', help='Nơi ghi words.json (mặc định cạnh file âm thanh)')
ap.add_argument('--no-words', action='store_true', help='Không ghi words.json')
ap.add_argument('--cache', help='(VieNeu) thư mục cache cụm (mặc định .voice-cache cạnh kịch bản; "off" = tắt)')
ap.add_argument('--redo', action='append', default=[], help='(VieNeu) đọc lại cụm chứa chuỗi này dù đã có cache')
ap.add_argument('--say', help='Bảng cách đọc từ vay mượn (mặc định: say.txt cạnh kịch bản, nếu có)')
a = ap.parse_args()

engine = a.engine
if engine == 'auto':
    engine = 'edge' if a.voice.startswith('vi-VN-') else 'vieneu'

if a.list:
    print('=== Giọng thương mại VieNeu-TTS v3 Turbo (Apache-2.0) ===')
    print('  Adam        (Nam Nam  — tự nhiên, mặc định)')
    print('  Hải Đăng    (Nam Bắc  — tự nhiên, sáng rõ)')
    print('  Adam bựa    (Nam Bắc  — dí dỏm, tự nhiên)')
    print('  Thiện Minh  (Nam Bắc  — điềm tĩnh)')
    print('  Thái Sơn    (Nam Nam  — gần gũi, kể chuyện)')
    sys.exit(0)

if not a.src or not a.out:
    ap.error('Cần truyền đủ <file_kịch_bản.txt> và <file_đầu_ra.wav|.mp3> (hoặc dùng --list).')

import numpy as np
import soundfile as sf

text = open(a.src, encoding='utf-8').read().strip()
say_path = a.say or os.path.join(os.path.dirname(os.path.abspath(a.src)), 'say.txt')
SAY = []
if os.path.exists(say_path):
    from wordlib import load_say, apply_say
    SAY = load_say(say_path)
    if SAY:
        text = apply_say(text, SAY)
        print(f'Cách đọc từ {say_path}: ' + ', '.join(f'{s} → {d}' for s, d in SAY), flush=True)
elif a.say:
    ap.error(f'Không thấy file cách đọc: {a.say}')
raw_text = text
if engine != 'vieneu':
    from vieneu_voice import strip_marks
    text = strip_marks(text)
if a.speed is None:
    a.speed = 1.00
if not text:
    print('File kịch bản trống:', a.src, file=sys.stderr)
    sys.exit(1)


def keep_spelling(words):
    if not SAY:
        return words
    from wordlib import restore_say
    words, n = restore_say(words, SAY)
    if n:
        print(f'Đã đổi {n} chỗ trong words.json về chữ gốc', flush=True)
    return words


def with_punct(marks, text):
    toks = text.split()
    core = lambda s: re.sub(r'^\W+|\W+$', '', s).lower()
    out, j = [], 0
    for s, e, w in marks:
        hit = next((k for k in range(j, min(j + 8, len(toks))) if core(toks[k]) == core(w)), None)
        if hit is None:
            out.append([s, e, w])
            continue
        j = hit + 1
        lead, trail = re.match(r'^\W*', toks[hit]).group(0), re.search(r'\W*$', toks[hit]).group(0)
        out.append([s, e, lead + w + trail])
    return out


def run_edge():
    import edge_tts
    from wordlib import save_words, print_lines
    rate_pct = round((a.speed - 1.0) * 100)
    rate_str = f'{rate_pct:+d}%'
    paras = [p.strip() for p in re.split(r'\n\s*\n+', text) if p.strip()]
    sr = 24000
    chunks, words = [], []

    async def synth_all():
        with tempfile.TemporaryDirectory(prefix='aav_tts_') as td:
            for idx, para in enumerate(paras):
                clean = re.sub(r'\s+', ' ', para)
                mp3_path = os.path.join(td, f'p{idx}.mp3')
                base = sum(len(ch) for ch in chunks) / sr
                for attempt in range(8):
                    try:
                        comm = edge_tts.Communicate(clean, voice=a.voice, rate=rate_str, pitch=a.pitch, boundary='WordBoundary')
                        marks = []
                        with open(mp3_path, 'wb') as fh:
                            async for ev in comm.stream():
                                if ev['type'] == 'audio':
                                    fh.write(ev['data'])
                                elif ev['type'] == 'WordBoundary':
                                    marks.append([round(base + ev['offset'] / 1e7, 2), round(base + (ev['offset'] + ev['duration']) / 1e7, 2), ev['text']])
                        break
                    except Exception:
                        if attempt == 7:
                            raise
                        await asyncio.sleep(min(2 * (attempt + 1), 8))
                words.extend(with_punct(marks, clean))
                pcm = subprocess.run(
                    ['ffmpeg', '-loglevel', 'error', '-i', mp3_path, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'],
                    capture_output=True, check=True
                ).stdout
                chunks.append(np.frombuffer(pcm, np.float32))
                if idx < len(paras) - 1:
                    chunks.append(np.zeros(int(sr * a.pause), dtype=np.float32))

    asyncio.run(synth_all())
    full = np.concatenate(chunks)
    sf.write(a.out, full, sr)
    print(f'Đã tạo {a.out} ({len(full) / sr:.1f}s, giọng nháp Edge {a.voice})')
    if not a.no_words:
        wpath = a.words or os.path.join(os.path.dirname(os.path.abspath(a.out)), 'words.json')
        words = keep_spelling(words)
        save_words(words, wpath)
        print(f'Đã ghi {wpath} ({len(words)} từ)')
        print_lines(words)


def run_vieneu():
    from vieneu_voice import synth
    from wordlib import save_words, print_lines
    audio, sr, words = synth(
        raw_text, voice=a.voice, speed=a.speed, gap_scale=a.gap_scale, takes=a.takes,
        temperature=a.temp, sentence_gap=0.18 if a.shorts else a.sentence_gap, tight=a.shorts,
        align=not a.no_align, log=lambda m: print(m, flush=True), redo=a.redo,
        cache_dir=None if a.cache == 'off' else (a.cache or os.path.join(os.path.dirname(os.path.abspath(a.src)), '.voice-cache'))
    )
    sf.write(a.out if not a.out.lower().endswith('.mp3') else a.out[:-4] + '.wav', audio, sr)
    if a.out.lower().endswith('.mp3'):
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', a.out[:-4] + '.wav', '-b:a', '192k', a.out], check=True)
    print(f'Đã tạo {a.out} ({len(audio) / sr:.1f}s, giọng VieNeu "{a.voice}")')
    if not a.no_words:
        wpath = a.words or os.path.join(os.path.dirname(os.path.abspath(a.out)), 'words.json')
        words = keep_spelling(words)
        save_words(words, wpath)
        print(f'Đã ghi {wpath} ({len(words)} từ)')
        print_lines(words)


if engine == 'vieneu':
    run_vieneu()
else:
    print('CẢNH BÁO: Giọng Edge không được cấp phép thương mại, chỉ dùng để nghe nháp!', flush=True)
    run_edge()
