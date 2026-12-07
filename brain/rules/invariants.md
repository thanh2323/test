> Dùng khi: kiểm tra ranh giới bất biến trước khi thiết kế tính năng, viết kịch bản hay xuất bản video.

# Luật Bất Di Bất Dịch (Invariants)

> **Quyền hạn:** Chỉ chủ dự án được phép sửa đổi file này. Mọi AI agent chỉ đọc và tuân thủ tuyệt đối.

1. **Cô lập dự án 100%:** Toàn bộ mã nguồn, tài sản, kịch bản, kết xuất và bằng chứng nằm gói gọn trong `/home/thanh2323/duanmoi`. Cấm đọc, ghi, import hoặc liên kết runtime tới dự án khác.
2. **Không AI tạo video theo credit:** Cấm dùng Veo, Kling, Runway, Sora cho dây chuyền chính; hình ảnh phải sinh tất định từ code `engine/`.
3. **Thương mại sạch & YPP 100%:**
   - Chỉ dùng tài sản mở/sở hữu hợp lệ (`OFL`, `CC0`, `Apache-2.0`, code nguyên bản) và ghi sổ đầy đủ vào `rights/LICENSES.md` + `videos/<tập>/giay-phep.md`.
   - **Cấm tuyệt đối** dùng `edge-tts` (`vi-VN-*`) cho bản xuất bản kiếm tiền; bản phát hành bắt buộc dùng VieNeu-TTS v3 Turbo offline (mặc định **`Adam`**).
   - **Cấm tuyệt đối** máu me (gore), xác chết ghê rợn, tự hại, vũ khí bạo lực cận cảnh hay từ kích hoạt (*chết, giết, máu me*) ở tiêu đề, thumbnail và 30 giây đầu.
4. **Không làm Made for Kids:** Kênh phục vụ khán giả đại chúng 14–50 tuổi để giữ quảng cáo cá nhân hóa và tính năng bình luận.
5. **Bản sắc thị giác & Nhịp tối thiểu:** Không dùng nền tối bít đơn sắc (`vignette > 0.55`); không có shot tĩnh đứng im quá `4.0 giây`.
6. **Bốn mốc duyệt & Không tự đẩy mạng:** Dừng chờ chủ dự án duyệt đủ 4 mốc, đóng dấu `evidence.py` (`van-tay.sha256`), không `git push`, không tự đăng YouTube.
