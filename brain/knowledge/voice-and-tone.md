> Dùng khi: viết `script.txt` và `say.txt` để giọng miền Nam `Adam` đọc tự nhiên, cuốn hút và khớp nhịp cắt.

# Viết Thoại Cho Giọng Nam `Adam`

## 1. Tính cách & Ngôi kể của Anh Áo Vàng
- **Ngôi kể:** Ngôi thứ nhất nhật ký sinh tồn (*"Ngày thứ ba, 22 giờ 15..."*), đan xen tương tác trực tiếp với người xem (*"Nếu là bạn, bạn chọn A hay B?"*).
- **Tông giọng:** Thực tế, bình tĩnh, tỉnh táo nhưng gần gũi; thỉnh thoảng điểm một câu nhận xét thực dụng dí dỏm nhẹ để giảm ngộp mà không biến thành hài nhảm.
- **Từ ngữ miền Nam đại chúng:** Dùng tự nhiên các từ dễ hiểu toàn quốc (*"tụi mình", "xài", "kẹt cứng", "tính tới tính lui", "ổn áp", "tranh thủ"*); tránh tiếng lóng địa phương quá hẹp khiến khán giả miền Bắc/Trung khó hiểu.

## 2. Kỹ thuật viết câu cho VieNeu-TTS v3 Turbo
- **Câu ngắn 8–18 chữ:** Ngắt ý bằng dấu chấm `.` hoặc dấu phẩy `,` rõ ràng; VieNeu giữ nguyên dấu câu để lấy hơi tự nhiên.
- **Tránh dồn nhiều số liệu trong một hơi:** Tách thành câu gọn (ví dụ: *"Pin còn đúng 18%. Nước uống chỉ đủ tới sáng mai."*).
- **Không viết hoa toàn bộ hoặc ký hiệu lạ** trong `script.txt` (ngoài từ có trong `say.txt`); giữ nguyên chữ có dấu chuẩn tiếng Việt.
- **Thể hiện chữ tiếng Anh / viết tắt qua `say.txt`:** Ví dụ `EXIT -> éc xít`, `HUD -> hát u đê`, `B2 -> bê hai`, `pin -> pin`. File `words.json` sẽ tự động khôi phục chữ gốc để hiện phụ đề đúng chính tả.

## 3. Khung mở đầu & kết thúc gợi ý
- **Mở Shorts (0–3s):** *"Ngày thứ ba mất điện. Pin còn 18%, ngoài hành lang vừa có tiếng bước chân."*
- **Chốt Shorts A/B:** *"Phía trước tối đen, phía sau cửa khóa. Bạn chọn mở cửa A hay leo lên B? Bình luận bên dưới!"*
- **Chuyển hồi Long-form:** *"Tưởng như mọi thứ đã ổn ở ngày thứ tư... cho tới khi đồng hồ nước chạm vạch đỏ."*
