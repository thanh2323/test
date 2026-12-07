> Dùng khi: xem tiến độ tổng thể các giai đoạn xây dựng và mở rộng kênh Anh Áo Vàng Sinh Tồn.

# Lộ trình Phát triển Hệ thống & Kênh

## Đợt 1A — Nền tảng & Động cơ 3D Stylized Cinema (Đã hoàn thành)
- [x] Khởi tạo kho cô lập, font OFL, SFX CC0 Kenney, `rights/LICENSES.md`, lõi scripts TTS/Whisper/render/evidence/sound/qa.
- [x] Thiết lập bộ não 4 tầng (`AGENTS.md`, `brand/kenh.md`, `brain/**`, `brain_index.py`).
- [x] Xây Engine nền & HUD kính mờ (`engine/core/`, `engine/overlays/survival_hud.js`, `text.js`, `lint.js`).
- [x] Xây trọn bộ **Three.js 3D Stylized Cinema Engine** (`engine/3d/`: `pbr_textures.js`, `materials_and_fx.js`, `props_3d.js`, `hero_aovang_3d.js`, `camera_rig.js`, `renderer3d.js` + `pin3d`, và 7 bối cảnh 3D VN chi tiết cao trong `engine/3d/sets/`).
- [x] Nâng cấp `scripts/brand_kit.py` (3D) & `scripts/cinema_3d_catalog.py`: xuất `brand/avatar-chinh.png` (3D 800×800), `brand/visual-lab/thumb-16x9-mau.jpg` (3D), `brand/visual-lab/cinema-3d-catalog.jpg` (16:9 Long-form Only) và `brand/visual-lab/demo-3d-motion.mp4` (5s @ 30fps 1080p).

## Đợt 1B — Tập Pilot Kiểm chứng (Long-form 16:9 · Bỏ qua Shorts · Tiếp theo)
- [ ] Sản xuất tập **Long-form `16:9` đầu tiên** (6–12 phút, *Mất điện chung cư tầng 14 & ngã ba sân thượng/hầm B2*, dựng trên `mode: '3d'`) qua đủ 4 mốc duyệt.
- [ ] Kiểm định đạt `0 LỖI` từ `validate.mjs` và `qa.py`, tổng âm `-14 LUFS`, `subs.srt`, đóng dấu `evidence.py`.
- [ ] Ghi nhận góp ý Pilot vào `brain/feedback/` và tinh chỉnh tham số mặc định nếu cần.

## Đợt 2 — Mở rộng Series Long-form 16:9 & Tối ưu Tăng trưởng
- [ ] Sản xuất loạt 3–5 tập Long-form `16:9` (60% đời thực VN / 40% giả tưởng sạch YPP) với cấu trúc nhiều ngày, nhiều ngã ba A/B và sơ đồ `cutaway_3d` + `pin3d`.
- [ ] Đóng gói kho `brain/recipes/` cho các góc máy 3D, dàn cảnh `props3d` và nhịp biến cố 90–120 giây đã kiểm chứng hiệu quả giữ chân khán giả.
