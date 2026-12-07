> Dùng khi: lên cấu trúc, viết kịch bản và chia hồi cho Video dài 16:9 (6–12 phút).

# Luật Kể Chuyện Video Dài 16:9 (6–12 Phút)

## 1. Mở đầu 30 giây & Luật chơi
- **0–30s (Cold Open):** Cắt thẳng tới tình huống nguy kịch nhất của tập (mất điện hoàn toàn, nước dâng sát mép cửa, nhiệt độ tụt sâu), nêu nhanh luật chơi và chỉ số xuất phát rồi quay về **`Ngày 01`** bằng thẻ `day_card`.
- **Ngôi kể nhật ký:** Mở mỗi mốc bằng nhật ký thời gian thực (*"Ngày 01, 21 giờ 40..."*) để tạo cảm giác theo dõi hành trình sinh tồn liên tục.

## 2. Nhịp biến cố 90–120 giây & Ngã ba A/B
- **Mỗi 90–120 giây phải có 1 biến cố mới:** Hết nước sạch, pin đèn yếu, mất sóng bộ đàm, phát hiện vật phẩm tiếp tế hoặc xuất hiện dấu hiệu lạ ngoài bóng tối.
- **Phản hồi trực quan trên HUD:** Mỗi biến cố bắt buộc cập nhật `hud_panel`, `radar_map` hoặc bật `inventory_popup` (`+12L Nước mưa`, `-1 Pin dự phòng`) để khán giả nhìn thấy hệ quả ngay lập tức.
- **Tối thiểu 1–2 ngã ba A/B mỗi tập:** Dùng `choice_ab` tại điểm bước ngoặt trước khi chuyển sang hồi tiếp theo để kéo bình luận và giữ watch-time.
- **Xen kẽ Đêm ↔ Ngày & Mặt cắt chiến thuật:** Đan xen cảnh đêm căng thẳng (`night`) với cảnh ban ngày thu gom/chế tạo (`day`) và đoạn 3–5 giây dùng `cutaway_plan` vạch lộ trình thoát hiểm.

## 3. Hiển thị khung hình điện ảnh 16:9
- Bật **`cinema_bars`** mảnh `42px` trên/dưới để tạo chất điện ảnh gọn gàng.
- **Không burn-in toàn bộ lời thoại** lên video dài; phụ đề đầy đủ nằm ở track mềm `subs.srt` (`--max-chars 42`). Chỉ dùng `subtitle_cinema` ở câu nhấn đắt giá hoặc thẻ chuyển Ngày/Hồi.
