# Bản quyền & Quyền sử dụng tài nguyên — Anh Áo Vàng Sinh Tồn

Mọi thành phần dùng cho video xuất bản trên kênh **Anh Áo Vàng Sinh Tồn** (`@AnhAoVangSinhTon`) bắt buộc phải có giấy phép **cho phép sử dụng thương mại sạch 100%** (bật kiếm tiền YouTube/Shorts/Long-form).

## 1. Thành phần sở hữu & giấy phép mở
- **Engine & Mã nguồn dựng hình 2D (`engine/`, `scripts/`):** Mã nguồn đồ họa Canvas 2D tất định xây mới hoàn toàn cho phong cách *Atmospheric Graphic Survival (Hybrid 1+3)*, nhân vật **Anh Áo Vàng**, hệ thống HUD/Radar/Thẻ A-B thuộc quyền sở hữu của dự án (100% nguyên bản).
- **Bộ font chữ (`assets/fonts/`):** **Inter** (Vietnamese/Latin WOFF2), **Anton** (`Anton-Regular.ttf`) và **Raleway** (`Raleway-Variable.ttf`) — đều theo giấy phép **SIL Open Font License 1.1 (OFL)**, dùng thương mại miễn phí, hỗ trợ đầy đủ dấu tiếng Việt.
- **Giọng đọc AI tiếng Việt thương mại:** **VieNeu-TTS v3 Turbo** (giấy phép **Apache-2.0**, chạy cục bộ CPU/ONNX, được phép dùng thương mại), mặc định giọng **`Adam`** (Nam · Miền Nam).
  - *Lưu ý nghiêm ngặt:* **KHÔNG dùng Microsoft Edge TTS (`edge-tts`) cho video đăng kiếm tiền** (chỉ dùng nghe nháp nội bộ nếu cần).
- **Hiệu ứng âm thanh (`assets/sfx/kenney/`):** Bộ âm thanh **Kenney** (giấy phép **CC0** — phạm vi công cộng, dùng thương mại không cần ghi công) kết hợp hiệu ứng âm thanh tổng hợp bằng code (`scripts/sound.py`).
- **Nhạc nền (`assets/music/`):** Nhạc tổng hợp procedural 3 trạng thái (`prep`, `tension`, `alert`) bằng code trong `scripts/sound.py` (100% nguyên bản) hoặc nhạc từ **YouTube Audio Library** (ưu tiên mục không cần ghi công; nếu cần ghi công phải ghi rõ vào mô tả video).
- **Công cụ hệ thống & Thư viện đồ họa:** Playwright (Apache-2.0), Three.js (MIT), FFmpeg (LGPL/GPL), faster-whisper (MIT).

## 2. Quy tắc lưu vết cho từng video
- Mỗi video khi xuất bản phải lưu bảng kê tài nguyên và giấy phép trong `videos/<tập>/giay-phep.md` và mã kiểm chứng SHA-256 trong `videos/<tập>/van-tay.sha256` (tạo bằng `python3 scripts/evidence.py <tập>`).
- Nếu dùng ảnh/nhạc bên ngoài: chỉ nhận **Public Domain / CC0 / CC BY** (ghi tên tác giả + giấy phép trong mô tả video). **Tuyệt đối không dùng** tài nguyên `CC BY-NC`, `ND`, nội dung dính watermark hoặc tư liệu không rõ nguồn gốc.
- **An toàn YPP:** Tuyệt đối không có máu me (gore), bạo lực trực diện hoặc từ ngữ kích hoạt trong tiêu đề, thumbnail và 30 giây đầu.
