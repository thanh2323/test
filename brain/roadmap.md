> Dùng khi: xem tiến độ tổng thể các giai đoạn xây dựng và mở rộng kênh Anh Áo Vàng Sinh Tồn.

# Lộ trình Phát triển Hệ thống & Kênh

## Đợt 1A — Dựng Nền tảng & Bộ máy Sinh tồn (Đã hoàn thành)
- [x] Khởi tạo kho cô lập, font OFL, SFX CC0 Kenney, `rights/LICENSES.md`, lõi scripts TTS/Whisper/render/evidence.
- [x] Thiết lập bộ não 4 tầng (`AGENTS.md`, `brand/kenh.md`, `brain/**`, `brain_index.py`).
- [x] Xây Engine mỹ thuật Hybrid 1+3 (`engine/core/`, `atmosphere.js`, `survival_sets.js`, `hero_aovang.js`, `survival_hud.js`).
- [x] Xây `scripts/sound.py`, `scripts/qa.py`, `scripts/brand_kit.py`.
- [x] Xuất `brand/avatar-chinh.png` (800×800), mẫu thumbnail 16:9 & 9:16, và `brand/visual-lab/survival-catalog.jpg`.

## Đợt 1B — Tập Pilot Kiểm chứng (Shorts 9:16 · Tiếp theo)
- [ ] Sản xuất `videos/short-tang-14-mat-dien` (*"Ngày 03 · Mất điện toàn chung cư tầng 14"*, 50–65s) qua đủ 4 mốc duyệt.
- [ ] Kiểm định đạt `0 LỖI` từ `validate.mjs` và `qa.py`, tổng âm `-14 LUFS`, đóng dấu `evidence.py`.
- [ ] Ghi nhận góp ý Pilot vào `brain/feedback/` và tinh chỉnh tham số mặc định nếu cần.

## Đợt 2 — Mở rộng Series & Tối ưu Tăng trưởng
- [ ] Sản xuất loạt 3–5 Shorts sinh tồn đời thực + giả tưởng để đo CTR và Retention thực tế.
- [ ] Sản xuất tập Long-form `16:9` đầu tiên (6–12 phút) với cấu trúc nhiều ngày và nhiều ngã ba A/B.
- [ ] Tự động hóa kho `brain/recipes/` từ các cảnh đã kiểm chứng hiệu quả ở các tập đầu.
