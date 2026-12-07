# Kho nhạc thương hiệu — Anh Áo Vàng Sinh Tồn

Thư mục này dùng để lưu **nhạc nền bản quyền sạch** (tùy chọn bổ sung cho 3 trạng thái âm thanh sinh tồn):

- `calm.mp3` *(hoặc `.wav` / `.ogg`)*: Nhạc nền trạng thái **Bình yên / Ban ngày** (`mood: "calm"`) — guitar/synth ấm nhẹ, nhịp kể chuyện nhật ký sinh tồn.
- `tension.mp3` *(hoặc `.wav` / `.ogg`)*: Nhạc nền trạng thái **Căng thẳng / Đêm tối** (`mood: "tension"`) — ambient drone trầm + nhịp tim thấp không lời.
- `alert.mp3` *(hoặc `.wav` / `.ogg`)*: Nhạc nền trạng thái **Báo động / Đếm ngược A-B** (`mood: "alert"`) — pulse căng, nhịp gấp gáp không lời.

**Nguyên tắc bản quyền:** Chỉ dùng nhạc tự tổng hợp (`scripts/sound.py`), nguồn **CC0 / Public Domain**, hoặc **YouTube Audio Library** (ghi rõ tên bài & nguồn vào `rights/LICENSES.md`).

Khi chưa có file nhạc rời trong thư mục này, `scripts/sound.py` tự động tổng hợp nhạc nền procedural theo 3 trạng thái (`calm`, `tension`, `alert`) kết hợp lớp âm trường sinh tồn (`corridor_blackout`, `rooftop_storm`, `forest_camp`, v.v.) và làm chủ âm lượng ở `-14 LUFS`.
