# AGENTS.md — Kênh YouTube Anh Áo Vàng Sinh Tồn

> Cửa vào duy nhất cho mọi phiên AI làm việc trong `/home/thanh2323/duanmoi`.

## 1. Danh tính dự án & Cô lập tuyệt đối
- **Kênh:** **Anh Áo Vàng Sinh Tồn** (`@AnhAoVangSinhTon`) — hoạt họa 2D sinh tồn vẽ bằng code tất định (`Canvas + Playwright + FFmpeg`) với giọng kể miền Nam **`Adam`** (VieNeu-TTS v3 Turbo offline).
- **Cô lập 100%:** Mọi mã nguồn, tài nguyên, kịch bản, kết xuất và bằng chứng bản quyền nằm hoàn toàn trong `/home/thanh2323/duanmoi`. Không đọc, ghi, import, hoặc liên kết runtime tới bất kỳ thư mục dự án nào khác.
- **Không tự đẩy remote / tự upload:** Chỉ commit git cục bộ khi được yêu cầu; không `git push`, không tự đăng YouTube.

## 2. Cơ chế nạp ngữ cảnh 4 tầng (tiết kiệm token)
1. **Tầng 0 (Luôn đọc đầu phiên):** `AGENTS.md` + `brand/kenh.md` + `brain/INDEX.md`.
2. **Tầng 1 (Luật nền khi đụng quy trình/kỹ thuật):** Mở đúng file cần trong `brain/rules/` theo dòng `Dùng khi:` ở `brain/INDEX.md`.
3. **Tầng 2 (Theo chặng việc):** Chỉ mở file tương ứng trong `brain/workflow/`, `brain/knowledge/`, hoặc `videos/<slug>/`.
4. **Tầng 3 (Tham khảo thụ động):** `brain/reference/` chỉ mở khi có nhiệm vụ đối chiếu cụ thể. Không quét mù cả thư mục `brain/`.

## 3. Quy tắc tự học & Thăng hạng bài học
- Mọi góp ý sau khi xem/nghe bản nháp hoặc số liệu YouTube Studio được ghi vào `brain/feedback/<slug>.md`.
- Bài học mới rút ra được ghi ngay vào `brain/lessons/inbox.md` theo mẫu ngắn (Bối cảnh → Vấn đề → Cách sửa → Kiểm chứng).
- Khi một bài học lặp lại >= 2 lần hoặc đã kiểm chứng qua 1 tập thực tế, đề xuất chủ dự án duyệt để thăng hạng vào `brain/rules/*.md` và chạy `python3 scripts/brain_index.py`.
- `brain/rules/invariants.md` là luật bất biến — **chỉ chủ dự án được phép sửa đổi**.

## 4. Bốn mốc dừng bắt buộc chờ chủ dự án duyệt (Human-in-the-Loop)
1. **Mốc #1 — Ý tưởng & Góc tiếp cận:** Duyệt chủ đề từ 2 trụ cột và rà soát rào chắn YPP trước khi viết dài.
2. **Mốc #2 — Kịch bản & Thoại (`kich-ban.md`, `script.txt`):** Duyệt nội dung, nhịp giữ chân và thẻ lựa chọn A/B trước khi tạo giọng.
3. **Mốc #3 — Giọng đọc `Adam` & Dàn cảnh (`vo.wav`, `direction.md`, `storyboard.md`, `--stills`):** Nghe giọng và xem 3–5 ảnh tĩnh trước khi render full.
4. **Mốc #4 — Bản hoàn chỉnh (`final.mp4`, `qa.md`, `thumbs/`):** Nghe/xem bản cuối và đóng dấu `evidence.py` trước khi lưu trữ.
