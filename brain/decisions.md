> Dùng khi: kiểm tra các quyết định kiến trúc, thương hiệu và kỹ thuật đã được chủ dự án chốt.

# Nhật ký Quyết định Dự án

| Ngày | Hạng mục | Quyết định đã chốt | Lý do & Phạm vi |
|---|---|---|---|
| 2026-12-07 | Kiến trúc tổng thể | Clean Core + Purpose-Built Survival Engine trong `/home/thanh2323/duanmoi` | Cô lập 100%, không nợ kỹ thuật phong cách tối đơn sắc cũ, HUD/Radar là tính năng hạng nhất. |
| 2026-12-07 | Tên kênh & IP | **Anh Áo Vàng Sinh Tồn** (`@AnhAoVangSinhTon`), parka `#E5A319`/`#FFD562`, balo `#2D4034`, cuộn thảm `#C8502C` | Tạo nhân vật đại diện dễ nhớ trên mọi tập Long-form, Avatar và Thumbnail. |
| 2026-12-08 | Phong cách hình ảnh 3D | **3D Stylized Cinema** (Three.js WebGL2 `mode: '3d'`, ACES Filmic + GTAO + UnrealBloom, PBR procedural, nhân vật 3D biểu cảm 6 cảm xúc) | Nâng tầm chiều sâu điện ảnh, góc máy `camera_rig.js`, ánh sáng volumetric và sơ đồ `cutaway_3d` + `pin3d` kiểu *Fern*, vẫn giữ 3 mỏ neo màu & ánh sáng Đêm/Ban ngày *Firewatch*. |
| 2026-12-07 | Giọng đọc thương hiệu | **`Adam`** (VieNeu-TTS v3 Turbo, Apache-2.0 offline, `speed=1.00`, `temp=0.62`, `takes=2`) | Giọng Nam miền Nam đời thường, 0 đồng credit, thương mại sạch YPP 100%. |
| 2026-12-07 | Tỷ lệ nội dung | 60% Đời thực & Thảm họa VN / 40% Giả tưởng & Thảm họa lớn sạch YPP | Cân bằng view ổn định xanh tiền (60%) và cú nổ viral series (40%). |
| 2026-12-08 | Định dạng 16:9 Long-form Only | Bỏ qua Shorts `9:16`, tập trung 100% **Video dài `16:9`** (`1920×1080`, 6–12 phút, `30 fps`), dùng `cinema_bars` `42px` + phụ đề mềm `subs.srt` (`--max-chars 42`) | Tối đa hóa chất lượng kể chuyện dài hơi, giữ trải nghiệm điện ảnh sạch và tối ưu doanh thu/thời lượng xem. |
| 2026-12-08 | Quy trình & Pilot | 3 chặng sản xuất, 4 mốc duyệt người thật; **Pilot đầu tiên là tập Long-form `16:9` (6–12 phút) dựng trên `mode: '3d'`** | Kiểm chứng trọn vẹn dây chuyền 3D Cinema từ kịch bản đến `validate.mjs`, `sound.py`, `qa.py` và `evidence.py`. |
