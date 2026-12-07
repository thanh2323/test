#!/usr/bin/env python3
"""Vân tay bằng chứng SHA-256 cho mọi file trong videos/<chủ-đề>/ → van-tay.sha256.
  python3 scripts/evidence.py [tên-video]
"""
import hashlib, os, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'videos')


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def run(name):
    d = os.path.join(ROOT, name)
    out = os.path.join(d, 'van-tay.sha256')
    rows = []
    for base, dirs, files in os.walk(d):
        dirs[:] = [x for x in dirs if x not in ('.render-cache', '.voice-cache') and not x.startswith('.aav-')]
        for f in sorted(files):
            p = os.path.join(base, f)
            if os.path.abspath(p) == os.path.abspath(out):
                continue
            rows.append(f'{sha(p)}  {os.path.getsize(p):>12}  {os.path.relpath(p, d)}')
    rows.sort(key=lambda r: r.split('  ', 2)[2])
    with open(out, 'w', encoding='utf-8') as f:
        f.write('# sha256  bytes  path (tạo bởi scripts/evidence.py)\n' + '\n'.join(rows) + '\n')
    print(f'{name}: {len(rows)} file → {out}')


if __name__ == '__main__':
    targets = sys.argv[1:] or sorted(x for x in os.listdir(ROOT) if os.path.isdir(os.path.join(ROOT, x)))
    for n in targets:
        run(n)
