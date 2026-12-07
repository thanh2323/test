#!/usr/bin/env python3
"""Tạo lại brain/INDEX.md từ dòng "> Dùng khi:" ở đầu mỗi file .md trong brain/ (trừ brain/reference/).
Chạy sau khi thêm, tách hoặc đổi tên file kiến thức:  python3 scripts/brain_index.py
Cảnh báo file vượt ngưỡng ~150 dòng / 8 KB (cần tách) và file thiếu dòng "Dùng khi"."""
import glob, os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
os.chdir(ROOT)

GROUPS = [
    ('Quy tắc đã duyệt', 'brain/rules/'),
    ('Công thức cảnh', 'brain/recipes/'),
    ('Quy trình từng bước', 'brain/workflow/'),
    ('Kiến thức nền', 'brain/knowledge/'),
    ('Góp ý và bài học', ('brain/feedback/', 'brain/lessons/')),
    ('Chung', 'brain/'),
]

rows, warn = [], []
for p in sorted(glob.glob('brain/**/*.md', recursive=True)):
    if p.startswith('brain/reference/') or p == 'brain/INDEX.md':
        continue
    with open(p, encoding='utf-8') as f:
        lines = f.read().splitlines()
    use = lines[0][len('> Dùng khi:'):].strip() if lines and lines[0].startswith('> Dùng khi:') else ''
    if not use:
        warn.append(f'thiếu "Dùng khi": {p}')
    size = os.path.getsize(p)
    if len(lines) > 150 or size > 8500:
        warn.append(f'vượt ngưỡng, nên tách: {p} ({len(lines)} dòng, {size / 1024:.1f} KB)')
    rows.append((p, use, size))

out = [
    '> Dùng khi: tìm file cần mở cho bài toán đang làm. Chỉ mở đúng file cần, không mở cả thư mục.',
    '',
    '# Mục lục bộ não Anh Áo Vàng Sinh Tồn',
    '',
    'Tự sinh bằng `python3 scripts/brain_index.py`, đừng sửa tay.',
]

done = set()
for name, pre in GROUPS:
    items = [
        r for r in rows
        if r[0] not in done and r[0].startswith(pre) and (pre != 'brain/' or r[0].count('/') == 1)
    ]
    if not items:
        continue
    out += ['', f'## {name}', '', '| File | Dùng khi | KB |', '|---|---|---|']
    for p, u, s in items:
        out.append(f'| `{p}` | {u} | {s / 1024:.1f} |')
        done.add(p)

out += [
    '',
    '## Không tự nạp (tầng 3, chỉ mở đúng mục cần)',
    '',
    '- `brain/reference/`: ghi chú phân tích kênh tham chiếu & số liệu đo nội bộ (không tự nạp).',
]

os.makedirs('brain', exist_ok=True)
with open('brain/INDEX.md', 'w', encoding='utf-8') as f:
    f.write('\n'.join(out) + '\n')
print(f'{len(rows)} file vào mục lục')
for w in warn:
    print('CẢNH BÁO:', w)
