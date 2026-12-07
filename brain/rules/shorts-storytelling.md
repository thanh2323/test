> Dùng khi: lên ý tưởng, viết kịch bản và dàn cảnh cho video Shorts 9:16 (45–70 giây).

# Luật Kể Chuyện Shorts Sinh Tồn (9:16 · 45–70s)

## 1. Cấu trúc 3 nhịp bắt buộc
1. **0–3s (Hook *In-Media-Res*):** Mở thẳng vào khoảnh khắc căng thẳng nhất kèm chỉ số HUD báo đỏ nhấp nháy (vd: *Pin 18%, Nước 34%*), không chào hỏi, không dẫn nhập dài dòng.
2. **3–35s (Leo thang & Đấu trí):** Giải thích ngắn áp lực tài nguyên hoặc tiếng động lạ, cắt cảnh luân phiên hành động của Anh Áo Vàng với Radar/HUD/Callout để phân tích nhanh 2 hướng xử lý.
3. **35–70s (Thẻ lựa chọn A/B & Cú chốt):** Đưa ra **`choice_ab`** kèm tỷ lệ sống sót hoặc cú twist kết thúc mở; mời người xem bình luận *"Chọn A hay B?"* hoặc dẫn sang Video dài / Tập sau.

## 2. Nguyên tắc viết thoại & nhịp hình
- **Nhịp câu gọn:** Mỗi câu 1 ý thực dụng, hạn chế tính từ dài, tổng thời lượng đọc khoảng `45–65s` để chừa `1–3s` thở/twist cuối.
- **Khớp Lời ↔ Hình 100%:** Mọi sự kiện nhắc trong thoại (bật đèn pin, nước giảm, tiếng gõ cửa, chọn A/B) phải xuất hiện ngay trên hình tại đúng mốc giây trong `words.json`.
- **Chừa khoảng lặng chiến thuật:** Để `silenceDrop` 0.3–0.5s trước khi tiếng `choice_pop` bật thẻ A/B hoặc tiếng `knock` vang lên.

## 3. Phụ đề & Bố cục dọc 9:16
- **Phụ đề burn-in (`captions_short`):** Tự động hiện từng cụm ngắn `3–6 chữ` đồng bộ `words.json` trong dải an toàn cố định `y = 1260..1440`.
- **Tránh đè UI:** Tự ẩn hoặc đẩy gọn phụ đề khi `choice_ab` xuất hiện ở đoạn cuối; tắt `cinema_bars` trên `9:16` để tối đa diện tích dọc; vẫn xuất kèm `subs.srt` chuẩn (`--max-chars 32`).
