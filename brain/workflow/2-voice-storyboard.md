> Dùng khi: tạo giọng đọc `Adam`, xuất phụ đề, chỉ đạo hình ảnh `direction.md`, lập `storyboard.md` và xuất ảnh tĩnh `--stills`.

# Chặng 2: Giọng Đọc & Dàn Cảnh

## Bước 1 — Tạo giọng `Adam`, `words.json` và `subs.srt`
Chạy trong thư mục gốc `/home/thanh2323/duanmoi` (mặc định engine **VieNeu-TTS v3 Turbo**, giọng **`Adam`**):
```bash
# Shorts 9:16 (thêm --takes 1 nếu chỉ muốn nghe nháp nhanh)
python3 scripts/voice.py videos/<slug>/script.txt videos/<slug>/vo.wav --shorts

# Video dài 16:9
python3 scripts/voice.py videos/<slug>/script.txt videos/<slug>/vo.wav
```
- Lệnh tự tạo `videos/<slug>/vo.wav` và `videos/<slug>/words.json` (có `--say` tự nạp `say.txt` cạnh `script.txt`).
- Nếu có cụm đọc chưa tự nhiên, sửa dấu câu trong `script.txt` và chạy lại với `--redo "<chuỗi>"`.
- Xuất file phụ đề mềm chuẩn YouTube:
```bash
# Shorts dùng --max-chars 32 ; Long-form dùng --max-chars 42
python3 scripts/subtitles.py videos/<slug>/words.json videos/<slug>/subs.srt --max-chars 32
```

## Bước 2 — Chỉ đạo mỹ thuật & Storyboard (Mốc duyệt #3)
1. Mở `brain/rules/visual-style.md` và `brain/rules/edit-and-motion.md`.
2. Viết `videos/<slug>/direction.md`: chỉ đạo ánh sáng (`night` | `day` | `dusk`), danh sách set (`survival_sets.js`), diễn biến chỉ số HUD (`water`, `battery`, `stamina`, `temp`) và đạo cụ cần vẽ thêm ở `props.js`.
3. Viết `videos/<slug>/storyboard.md`: chia từng shot khớp 100% mốc giây trong `words.json`, ghi rõ `pose`, `expr`, `held`, `mood` (`prep` | `tension` | `alert`), máy quay, `trans` và SFX.
4. *(Khuyến nghị trước khi render full)* Dựng sơ `build.py` → `scene.json` và xuất 3–5 ảnh tĩnh kiểm tra bố cục:
```bash
node scripts/render.mjs videos/<slug>/scene.json videos/<slug>/preview.mp4 --stills 1,12,28,45 --dir videos/<slug>/stills
```
5. **Dừng — Mốc duyệt #3:** Chủ dự án nghe `vo.wav`, duyệt `direction.md`, `storyboard.md` và ảnh `--stills`.
