> Dùng khi: build `scene.json`, kiểm định `validate.mjs`, trộn âm `sound.py`, render `final.mp4`, chấm `qa.py`, đóng dấu `evidence.py` và rút bài học.

# Chặng 3: Dựng Phim, QA & Tự Học

## Bước 1 — Build Scene & Kiểm định tĩnh + Browser Lint
1. Viết `videos/<slug>/build.py` (+ `videos/<slug>/props.js` nếu có đạo cụ riêng) sinh `videos/<slug>/scene.json`.
2. Kiểm tra cấu trúc scene, khớp ranh giới từ `words.json` và lint chữ/vùng an toàn trên trình duyệt:
```bash
node scripts/validate.mjs videos/<slug>/scene.json --words videos/<slug>/words.json
```
Yêu cầu đạt **`0 lỗi, 0 vấn đề hình ảnh`** trước khi trộn âm và render.

## Bước 2 — Trộn âm `-14 LUFS`, Render & Tạo Thumbnail
```bash
# 1. Tạo nhạc nền 3 trạng thái + ambience + SFX + mix giọng Adam (-14 LUFS)
python3 scripts/sound.py videos/<slug>/scene.json videos/<slug>/vo.wav videos/<slug>/mix.wav

# 2. Render nháp nhanh để soi nhịp (tùy chọn)
node scripts/render.mjs videos/<slug>/scene.json videos/<slug>/draft.mp4 --audio videos/<slug>/mix.wav --draft

# 3. Render bản chính thức 30fps
node scripts/render.mjs videos/<slug>/scene.json videos/<slug>/final.mp4 --audio videos/<slug>/mix.wav --srt videos/<slug>/subs.srt

# 4. Tạo thumbnail thương hiệu (16:9 Long-form hoặc 9:16 Shorts)
python3 scripts/brand_kit.py thumb videos/<slug>/ --ep 01 --line1 "<DÒNG 1>" --line2 "<DÒNG 2>" --sub "<CHỈ SỐ HUD>"
python3 scripts/brand_kit.py thumb-short videos/<slug>/ --ep 01 --line1 "<DÒNG 1>" --line2 "<DÒNG 2>" --sub "<CHỌN A HAY B?>"
```

## Bước 3 — QA Tự động, Đóng dấu & Tự học (Mốc duyệt #4)
```bash
python3 scripts/qa.py videos/<slug>
python3 scripts/evidence.py <slug>
```
- `qa.py` xuất `videos/<slug>/qa.md` (bắt buộc **`0 LỖI`**). `evidence.py` tạo `van-tay.sha256` kèm `giay-phep.md`.
- **Dừng — Mốc duyệt #4:** Chủ dự án xem/nghe `final.mp4` + `thumbs/` + `qa.md`.
- Ghi nhận xét vào `brain/feedback/<slug>.md`, rút bài học vào `brain/lessons/inbox.md`; nếu thăng hạng vào `brain/rules/*.md`, chạy `python3 scripts/brain_index.py`.
