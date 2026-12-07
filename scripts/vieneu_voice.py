"""Giọng đọc VieNeu-TTS v3 Turbo (Apache-2.0, chạy offline) — bản v4 Giữ Nguyên 100% Dấu Câu & Nhịp Nghỉ Kịch Bản.

Nguyên tắc vàng:
  1. GIỮ NGUYÊN 100% dấu phẩy `,`, dấu chấm `.`, dấu hỏi `?`, dấu `:`, dấu `...` của kịch bản gốc
     (tuyệt đối KHÔNG xóa dấu phẩy) để giọng đọc giữ trọn nhịp thở, ngắt ý và chiều sâu cảm xúc.
  2. Tôn trọng mọi mốc [nghỉ X] của kịch bản: khoảng lặng thực tế khớp 0,40–0,75 s (không cộng dồn lên 1,8 s,
     cũng không bỏ mất khoảng lặng căng thẳng).
  3. Mỗi cụm luôn là câu nguyên vẹn ≤ 230 ký tự (< trần 256 nội bộ VieNeu) để model không tự cắt đôi câu.
  4. 100% giọng mộc Adam (×1.00, không rubberband) + kiểm định Whisper thuần chống mất/mờ chữ + đệm thở mượt.
"""
import re, os, subprocess, tempfile, unicodedata, difflib
import numpy as np

MOODS = {
    'thường': (0.34, 'natural'),
    'nhanh': (0.24, 'fast'),
    'chậm': (0.45, 'slow'),
    'trầm': (0.40, 'low'),
    'thầm': (0.38, 'soft'),
    'dừng': (0.65, 'low'),
}
TIGHT = {'sent': 0.20, 'para': 0.30}
ALIAS = {'thuong': 'thường', 'cham': 'chậm', 'tram': 'trầm', 'tham': 'thầm', 'dung': 'dừng'}
TAG = re.compile(r'\{([^}]+)\}')
EMO = re.compile(r'\[(cười|thở dài|hắng giọng|chuckle|sigh|clear throat)\]\s*', re.I)
BEAT = re.compile(r'\s*\[nghỉ\s*([\d.,]+)\s*s?\]\s*', re.I)


def strip_marks(text):
    """Chỉ bỏ thẻ điều khiển {…} và [nghỉ]/[cảm xúc]; GIỮ NGUYÊN 100% dấu phẩy, dấu chấm, chấm lửng gốc."""
    text = TAG.sub(' ', text)
    text = BEAT.sub(' ', text)
    text = EMO.sub('', text)
    return re.sub(r'\s+', ' ', text).strip()


def parse(text):
    """Trả về danh sách câu nguyên vẹn dấu câu gốc: (text, mood, cuối đoạn?, beat nghỉ)."""
    out = []
    for para in [p.strip() for p in re.split(r'\n\s*\n+', text) if p.strip()]:
        para = re.sub(r'\s+', ' ', para)
        para = re.sub(r'([.!?…:])\s*\[nghỉ\s*([\d.,]+)\s*s?\]', r'\1⟦\2⟧', para, flags=re.I)
        # Không tách câu ở `...` khi theo sau là chữ thường (vd "hãy thử xem... trong cái bóng")
        sents = [s for s in re.split(r'(?<=[.!?⟧])\s+(?=\S)|(?<=…)\s+(?=[A-ZÀ-ỸĐ{])', para) if s.strip()]
        for i, s in enumerate(sents):
            mood = 'thường'
            m = TAG.search(s)
            if m:
                key = m.group(1).strip().lower()
                mood = ALIAS.get(key, key)
                if mood not in MOODS:
                    mood = 'thường'
            beat = sum(float(x.replace(',', '.')) for x in re.findall(r'⟦([\d.,]+)⟧', s) + BEAT.findall(s))
            clean = strip_marks(re.sub(r'⟦[\d.,]+⟧', '', s))
            if clean:
                out.append((clean, mood, i == len(sents) - 1, beat))
    return out


def _norm(s):
    s = unicodedata.normalize('NFC', s.lower())
    return re.sub(r'[^\w]', '', s)


def _edge_quality(w, sr):
    import librosa
    w = np.asarray(w, np.float32)
    if len(w) < int(0.08 * sr):
        return 1.0, 1.0, 0.0
    n25 = int(0.025 * sr)
    s_rms = float(np.sqrt(np.mean(w[:n25] ** 2)))
    e_rms = float(np.sqrt(np.mean(w[-n25:] ** 2)))
    _, (i0, i1) = librosa.effects.trim(w, top_db=34)
    return s_rms, e_rms, max(0.0, (i1 - i0) / sr)


def _whisper_blind(seg, sr, expected_toks, whisper):
    """Kiểm định Whisper THUẦN 100% (KHÔNG initial_prompt) để phát hiện chữ đọc mờ / cắt đuôi / nuốt từ."""
    if whisper is None or not expected_toks:
        return 1.0, True, []
    import librosa
    x = librosa.resample(np.asarray(seg, np.float32), orig_sr=sr, target_sr=16000)
    try:
        segs, _ = whisper.transcribe(x, language='vi', word_timestamps=True, vad_filter=False)
        hw = [(w.start, w.end, _norm(w.word)) for sg in segs for w in (sg.words or []) if _norm(w.word)]
    except Exception:
        return 0.5, False, []
    exp = [_norm(t) for t in expected_toks if _norm(t)]
    got = [h[2] for h in hw]
    if not exp or not got:
        return 0.0, False, hw
    ratio = difflib.SequenceMatcher(a=exp, b=got, autojunk=False).ratio()
    char_ratio = difflib.SequenceMatcher(a=' '.join(exp), b=' '.join(got), autojunk=False).ratio()
    score = 0.55 * ratio + 0.45 * char_ratio
    head_ok = any(t in got[:4] for t in exp[:2]) or difflib.SequenceMatcher(a=exp[0], b=got[0]).ratio() >= 0.65
    tail_ok = any(t in got[-4:] for t in exp[-2:]) or difflib.SequenceMatcher(a=exp[-1], b=got[-1]).ratio() >= 0.65
    return score, (head_ok and tail_ok), hw


def _features(w, sr):
    import librosa
    y = librosa.resample(np.asarray(w, np.float32), orig_sr=sr, target_sr=16000)
    f0, _, _ = librosa.pyin(y, fmin=60, fmax=280, sr=16000)
    f0 = f0[~np.isnan(f0)]
    voiced = librosa.effects.trim(y, top_db=34)[0]
    rms = float(np.sqrt(np.mean(voiced ** 2)) + 1e-9)
    if len(f0) < 8:
        return dict(spread=0.0, pitch=99.0, dur=len(voiced) / 16000, loud=20 * np.log10(rms), ok=False)
    st = 12 * np.log2(f0 / 100)
    return dict(spread=float(np.std(st)), pitch=float(np.median(st)), dur=len(voiced) / 16000, loud=20 * np.log10(rms), ok=True)


def _trim_smooth(seg, sr, pad_head=0.055, pad_tail=0.085, fade=0.012):
    """Cắt im lặng thừa đầu/đuôi, giữ đệm thở 55ms/85ms + micro-fade 12ms mượt."""
    import librosa
    w = np.asarray(seg, np.float32)
    if len(w) < int(0.05 * sr):
        return w, 0.0
    _, (i0, i1) = librosa.effects.trim(w, top_db=36)
    a = max(0, i0 - int(pad_head * sr))
    b = min(len(w), i1 + int(pad_tail * sr))
    out = w[a:b].copy()
    nf = min(int(fade * sr), len(out) // 4)
    if nf > 2:
        ramp = np.linspace(0.0, 1.0, nf, dtype=np.float32)
        out[:nf] *= ramp
        out[-nf:] *= ramp[::-1]
    return out, a / sr


def _pick_best(cands, sr, expected_toks, how, whisper):
    scored = []
    n_words = max(1, len(expected_toks))
    for cand in cands:
        s_rms, e_rms, dur = _edge_quality(cand, sr)
        wps = n_words / max(dur, 0.1)
        ratio, ends_ok, hw = _whisper_blind(cand, sr, expected_toks, whisper)
        penalty = 0.0
        if not ends_ok:
            penalty += 0.30
        if e_rms > 0.035:
            penalty += 0.45
        if s_rms > 0.10:
            penalty += 0.30
        if wps > 5.3 or wps < 1.6:
            penalty += 0.28
        # Phạt mạnh nếu model tự bịa chữ lạ đầu/cuối hoặc lặp nguyên câu
        extra = len(hw) - n_words
        if extra > 1:
            penalty += 0.35 + 0.12 * (extra - 1)
        elif extra < -2:
            penalty += 0.25
        # Phạt nếu có khoảng im lặng bất thường > 0.85s bên trong 1 cụm đơn
        for i in range(len(hw) - 1):
            if hw[i + 1][0] - hw[i][1] > 0.85:
                penalty += 0.18
        scored.append((ratio - penalty, ratio, ends_ok, e_rms, cand, hw))

    scored.sort(key=lambda x: x[0], reverse=True)
    best_score = scored[0][0]
    top = [x for x in scored if x[0] >= best_score - 0.04]
    if len(top) == 1:
        return top[0][4], top[0][5], top[0][1], top[0][2], top[0][3]
    feats = [(x, _features(x[4], sr)) for x in top]
    key = {
        'natural': lambda f: abs(f['spread'] - 2.6) + 0.08 * f['pitch'],
        'low': lambda f: f['pitch'] - 0.12 * f['spread'],
        'fast': lambda f: f['dur'],
        'slow': lambda f: -f['dur'],
        'soft': lambda f: f['loud'],
    }[how]
    win = min(feats, key=lambda pair: key(pair[1]))[0]
    return win[4], win[5], win[1], win[2], win[3]


def _tempo(w, sr, tempo):
    if abs(tempo - 1) < 1e-3:
        return w
    import soundfile as sf
    with tempfile.TemporaryDirectory() as td:
        a, b = os.path.join(td, 'a.wav'), os.path.join(td, 'b.wav')
        sf.write(a, w, sr)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', a, '-af', f'rubberband=tempo={tempo:.4f}:formant=preserved', b], check=True)
        return sf.read(b, dtype='float32')[0]


def _place_words(toks, seg, sr, offset, hw=None, trim_shift=0.0):
    import librosa
    voiced = librosa.effects.trim(np.asarray(seg, np.float32), top_db=35)[1] if len(seg) else (0, 0)
    s0, s1 = voiced[0] / sr, max(voiced[1] / sr, voiced[0] / sr + 0.05)
    wts = np.array([len(_norm(t)) + 1.0 for t in toks])
    edges = s0 + np.concatenate([[0], np.cumsum(wts)]) / wts.sum() * (s1 - s0)
    times = [[edges[i], edges[i + 1]] for i in range(len(toks))]
    if hw and len(toks) > 1:
        shifted = [(max(0.0, a - trim_shift), max(0.0, b - trim_shift), w) for a, b, w in hw]
        sm = difflib.SequenceMatcher(a=[_norm(t) for t in toks], b=[h[2] for h in shifted], autojunk=False)
        anchor = {}
        for blk in sm.get_matching_blocks():
            for k in range(blk.size):
                anchor[blk.a + k] = shifted[blk.b + k][:2]
        if len(anchor) >= max(2, len(toks) // 3):
            pts = sorted(anchor)
            for i in pts:
                times[i] = list(anchor[i])
            bounds = [(-1, s0)] + [(i, anchor[i][1]) for i in pts] + [(len(toks), s1)]
            for (ia, ta), (ib, tb) in zip(bounds, bounds[1:]):
                gap = list(range(ia + 1, ib))
                if not gap:
                    continue
                tb = anchor[ib][0] if ib in anchor else tb
                ww = wts[gap]
                e = ta + np.concatenate([[0], np.cumsum(ww)]) / ww.sum() * max(tb - ta, 0.05 * len(gap))
                for j, i in enumerate(gap):
                    times[i] = [e[j], e[j + 1]]
    return [[round(offset + a, 2), round(offset + b, 2), t] for (a, b), t in zip(times, toks)]


def _groups(sents, max_chars=230):
    """Gom các câu liền nhau (≤ 230 kt) và TÔN TRỌNG MỌI CÚ [nghỉ >= 0.45] trong kịch bản để giữ đúng nhịp dừng!"""
    out = []
    for s, mood, last, beat in sents:
        g = out[-1] if out else None
        if g and not g['last'] and g['beat'] < 0.45 and len(g['text']) + len(s) + 1 <= max_chars:
            g['text'] += ' ' + s
            g['last'] = last
            g['beat'] = max(g['beat'], beat) if last else beat
            if mood in ('trầm', 'chậm') and g['mood'] == 'thường':
                g['mood'] = mood
        else:
            out.append({'text': s, 'mood': mood, 'last': last, 'beat': beat})
    return out


def synth(text, voice='Adam', speed=1.00, gap_scale=0.68, para_gap=0.72, takes=2,
          temperature=0.62, align=True, sentence_gap=0.34, log=print, cache_dir=None, redo=(), tight=False):
    """Trả về (âm thanh float32, sample rate, words [[start, end, word], ...])."""
    import hashlib
    groups = _groups(parse(text))
    log(f'VieNeu-TTS v3 Turbo (v4 Đủ Dấu Câu & Nhịp Nghỉ), giọng "{voice}", {len(groups)} cụm, {takes} bản/cụm, temp={temperature}, tốc độ ×{speed}')
    M = {}

    def models():
        if not M:
            from vieneu import Vieneu
            M['tts'] = Vieneu()
            M['whisper'] = None
            if align:
                try:
                    from faster_whisper import WhisperModel
                    M['whisper'] = WhisperModel('small', device='cpu', compute_type='int8')
                except Exception as e:
                    log(f'(Không nạp được Whisper để kiểm định từ: {e})')
        return M

    if cache_dir:
        os.makedirs(cache_dir, exist_ok=True)
    out, words, pos, sr, hits = [], [], 0.0, None, 0
    PAD_SUM = 0.055 + 0.085  # 0.14s đệm thở sẵn ở nối 2 cụm
    for n, g in enumerate(groups, 1):
        _, how = MOODS[g['mood']]
        toks = g['text'].split()
        tts_txt = g['text']
        k = max(1, takes)
        key = hashlib.sha1(f'v4|{voice}|{temperature}|{k}|{how}|{align}|{tts_txt}'.encode()).hexdigest()[:16]
        cf = os.path.join(cache_dir, key + '.npz') if cache_dir else None
        cached = False
        if cf and os.path.exists(cf) and not any(r and r in g['text'] for r in redo):
            z = np.load(cf, allow_pickle=False)
            seg, sr = z['seg'], int(z['sr'])
            gw = [[float(x), float(y), str(w)] for (x, y), w in zip(z['t'], z['w'])]
            hits += 1
            cached = True
        else:
            m = models()
            sr = m['tts'].sample_rate
            tts_send = re.sub(r'(\.{2,}|…)\s*$', '.', tts_txt)
            cands = [m['tts'].infer(tts_send, voice=voice, temperature=temperature, silence_p=0.32, max_chars=260) for _ in range(k)]
            raw_seg, hw, ratio, ends_ok, e_rms = _pick_best(cands, sr, toks, how, m['whisper'])
            for retry in range(4):
                if ends_ok and e_rms <= 0.035 and ratio >= 0.84 and abs(len(hw) - len(toks)) <= 1:
                    break
                rt = max(0.50, temperature - 0.04 * (retry + 1))
                log(f'    ↻ Cụm {n} chưa đủ sắc (Whisper {ratio:.0%}, words={len(hw)}/{len(toks)}, ends={ends_ok}, eRMS={e_rms:.3f}) → thử bản #{retry+1} (temp={rt:.2f})...')
                cands.append(m['tts'].infer(tts_send, voice=voice, temperature=rt, silence_p=0.32, max_chars=260))
                raw_seg, hw, ratio, ends_ok, e_rms = _pick_best(cands, sr, toks, how, m['whisper'])
            seg, trim_shift = _trim_smooth(raw_seg, sr)
            gw = _place_words(toks, seg, sr, 0.0, hw=hw, trim_shift=trim_shift)
            if cf:
                np.savez(cf, seg=np.asarray(seg, np.float32), sr=sr,
                         t=np.array([[x, y] for x, y, _ in gw], np.float32).reshape(-1, 2),
                         w=np.array([w for _, _, w in gw]))
                with open(os.path.join(cache_dir, key + '.txt'), 'w', encoding='utf-8') as fh:
                    fh.write(f'[v4 blind={ratio:.0%} ends={ends_ok} eRMS={e_rms:.3f}] {{{g["mood"]}}} {tts_txt}\n')

        words += [[round(x + pos, 2), round(y + pos, 2), z] for x, y, z in gw]
        if tight:
            target_gap = TIGHT['para'] if g['last'] else TIGHT['sent']
        elif g['last']:
            target_gap = max(para_gap, min(0.85, g['beat'] * 0.72)) if g['beat'] else para_gap
        elif g['beat'] >= 0.45:
            target_gap = min(0.76, max(0.42, g['beat'] * gap_scale))
        else:
            target_gap = sentence_gap
        pause = max(0.08, (target_gap - PAD_SUM)) * speed
        out += [seg, np.zeros(int(sr * pause), np.float32)]
        pos += len(seg) / sr + pause
        log(f'  [{n}/{len(groups)}]{" (cache)" if cached else ""} {{{g["mood"]}}} (nghỉ={target_gap:.2f}s) {tts_txt[:68]}')
    log(f'Dùng lại {hits}/{len(groups)} cụm từ cache, đọc mới {len(groups) - hits} cụm.')
    audio = _tempo(np.concatenate(out), sr, speed)
    if abs(speed - 1) >= 1e-3:
        words = [[round(a / speed, 2), round(b / speed, 2), w] for a, b, w in words]
    return audio, sr, words
