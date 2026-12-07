"""Tiện ích dùng chung cho words.json ([[start, end, word], ...]): in bảng mốc thời gian, tạo phụ đề SRT,
và bảng cách đọc từ vay mượn / tên riêng (say.txt)."""
import json
import re

SENT_END = ('.', '?', '!', '…')
PUNCT = '.,!?…:;"\'()“”'


def load_say(path):
    """Bảng cách đọc: mỗi dòng `Chữ gốc = cách đọc` (vd `IQ = ai quiu`, `KPI = cây pi ai`), phần sau # là ghi chú.
    Cụm dài được thay trước để tránh trùng cục bộ."""
    pairs = []
    for ln in open(path, encoding='utf-8'):
        ln = ln.split('#', 1)[0].strip()
        if '=' in ln:
            src, say = (s.strip() for s in ln.split('=', 1))
            if src and say:
                pairs.append((src, say))
    return sorted(pairs, key=lambda p: -len(p[0]))


def apply_say(text, pairs):
    """Thay chữ gốc bằng cách đọc trước khi đưa cho TTS."""
    for src, say in pairs:
        text = re.sub(r'(?<!\w)' + re.escape(src) + r'(?!\w)', say, text)
    return text


def restore_say(words, pairs):
    """Đổi các từ đọc theo phát âm trong words.json về chữ gốc, giữ dấu câu và mốc thời gian,
    để phụ đề và at("...") trong build.py dùng chữ gốc. Trả về (words mới, số chỗ đã đổi)."""
    def bare(tok):
        return tok.strip(PUNCT).lower()
    out, i, n_done = [], 0, 0
    while i < len(words):
        for src, say in pairs:
            S, O = say.split(), src.split()
            seg = words[i:i + len(S)]
            if len(seg) == len(S) and [bare(w[2]) for w in seg] == [s.lower() for s in S]:
                lead = seg[0][2][:len(seg[0][2]) - len(seg[0][2].lstrip(PUNCT))]
                tail = seg[-1][2][len(seg[-1][2].rstrip(PUNCT)):]
                if len(O) == len(S):
                    new = [[w[0], w[1], o] for w, o in zip(seg, O)]
                else:
                    new = [[seg[0][0], seg[-1][1], src]]
                new[0][2] = lead + new[0][2]
                new[-1][2] += tail
                out += new
                i += len(S)
                n_done += 1
                break
        else:
            out.append(words[i])
            i += 1
    return out, n_done


def save_words(words, path):
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(words, f, ensure_ascii=False)


def load_words(path):
    with open(path, 'r', encoding='utf-8') as f:
        return json.load(f)


def print_lines(words):
    """In kịch bản kèm mốc giây, mỗi câu một dòng, để đặt điểm cắt cảnh và t0."""
    line = ''
    for start, end, tok in words:
        line += f'{start:.2f}:{tok} '
        if tok.endswith(SENT_END):
            print(line)
            line = ''
    if line:
        print(line)


def cues(words, max_chars=42, max_dur=6.0):
    """Gom từ thành các khung phụ đề tối đa 2 dòng × max_chars ký tự. Mỗi câu là một khung; câu quá dài
    hoặc quá lâu được chia thành các khung dài gần bằng nhau, ưu tiên ngắt ở dấu phẩy."""
    import math
    limit = max_chars * 2
    sents, cur = [], []
    for wd in words:
        cur.append(wd)
        if wd[2].endswith(SENT_END):
            sents.append(cur)
            cur = []
    if cur:
        sents.append(cur)
    out = []
    join = lambda ws: ' '.join(w for _, _, w in ws)
    for sent in sents:
        i = 0
        while i < len(sent):
            rest = sent[i:]
            n = max(math.ceil(len(join(rest)) / limit), math.ceil((rest[-1][1] - rest[0][0]) / max_dur), 1)
            if n == 1:
                out.append([rest[0][0], rest[-1][1], join(rest)])
                break
            target, acc = len(join(rest)) / n, 0
            for k, wd in enumerate(rest[:-1]):
                acc += len(wd[2]) + 1
                if acc >= target or (wd[2].endswith((',', ';', ':')) and acc >= target * .6):
                    break
            out.append([rest[0][0], rest[k][1], join(rest[:k + 1])])
            i += k + 1
    for i, c in enumerate(out):
        nxt = out[i + 1][0] if i + 1 < len(out) else c[1] + 1.0
        c[1] = max(c[1], min(c[1] + 0.25, nxt - 0.05))
        if c[1] - c[0] < 0.8:
            c[1] = min(c[0] + 0.8, nxt - 0.05) if i + 1 < len(out) else c[0] + 0.8
    return out


def _ts(t):
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'


def wrap2(text, max_chars=42):
    """Chia một khung phụ đề dài thành 2 dòng gần bằng nhau, ngắt ở khoảng trắng."""
    if len(text) <= max_chars:
        return text
    sp = [i for i, ch in enumerate(text) if ch == ' ']
    i = min(sp, key=lambda k: abs(k - len(text) / 2))
    return text[:i] + '\n' + text[i + 1:]


def to_srt(words, max_chars=42, **kw):
    return ''.join(f'{i}\n{_ts(s)} --> {_ts(e)}\n{wrap2(text, max_chars)}\n\n'
                   for i, (s, e, text) in enumerate(cues(words, max_chars=max_chars, **kw), 1))
