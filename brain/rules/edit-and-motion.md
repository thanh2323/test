> Dùng khi: dựng `storyboard.md`, viết `build.py` / `scene.json` để cấu hình máy quay, chuyển cảnh và HUD động.

# Luật Cắt Cảnh, Máy Quay & HUD Động

## 1. Pipeline 5 lớp & Nhịp chuyển động
1. **5 lớp vẽ cố định trong `render.js`:** (1) Nền & Kiến trúc → (2) Nguồn sáng & Khí quyển → (3) Nhân vật & Đạo cụ → (4) Hậu kỳ ánh sáng nhẹ → (5) Lớp HUD & Overlay.
2. **Không shot tĩnh > 4 giây:** Mọi shot phải có ít nhất một chuyển động máy quay, diễn xuất (`actionAt`), ánh sáng đèn pin/mưa hoặc biến thiên HUD.
3. **Nhịp khung hình:** `30 fps` cho kết xuất; `stepFps` hỗ trợ `12 fps` (chất hoạt họa vẽ tay) hoặc `30 fps` mượt tùy cảnh.

## 2. Máy quay, Chuyển cảnh & Cắt theo `words.json`
- **7 chế độ máy quay:** `still`, `breathe`, `push_stop`, `handheld_tense`, `shake`, `cuts`, `keys`.
- **5 kiểu chuyển cảnh (`trans`):** `cut`, `fade`, `dip`, `whip`, `flash_light`.
- **Cấm cắt giữa từ:** Mốc `sh.start` / `sh.end` chỉ đặt ở khoảng lặng giữa hai từ trong `words.json` (lệch tối thiểu `> 0.08s` ngoài ranh giới từ).

## 3. HUD chạy theo dữ liệu & Vùng an toàn
- **Nội suy HUD (`hud_panel`):** Hỗ trợ cặp giá trị `[đầu, cuối]` (vd: `water: [34, 28]`), tự nhấp nháy đỏ khi `< 25%` và gắn mũi tên tăng/giảm (`▲` / `▼`).
- **Radar & Tương tác:** `radar_map` xoay nón tầm nhìn và nháy chấm cảnh báo theo `t`; `actionAt` kích hoạt động tác nhân vật đúng mốc nói.
- **Vùng an toàn theo tỷ lệ:**
  - *Shorts `9:16`:* `hud_panel` co gọn ở vùng trên cùng; `captions_short` nằm trong `y = 1260..1440`; `choice_ab` xếp dọc gọn tránh cột nút Like/Comment bên phải và mô tả đáy.
  - *Long `16:9`:* `choice_ab` 2 cột ngang nằm gọn trên dải `cinema_bars` dưới (`42px`).
