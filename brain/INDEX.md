> Dùng khi: tìm file cần mở cho bài toán đang làm. Chỉ mở đúng file cần, không mở cả thư mục.

# Mục lục bộ não Anh Áo Vàng Sinh Tồn

Tự sinh bằng `python3 scripts/brain_index.py`, đừng sửa tay.

## Quy tắc đã duyệt

| File | Dùng khi | KB |
|---|---|---|
| `brain/rules/audio.md` | tạo giọng đọc với `voice.py`, khai báo `mood` trong scene, hoặc trộn âm với `sound.py`. | 2.3 |
| `brain/rules/defaults.md` | kiểm tra các chỉ tiêu số học trước khi duyệt ở `validate.mjs` và `qa.py`. | 1.4 |
| `brain/rules/edit-and-motion.md` | dựng `storyboard.md`, viết `build.py` / `scene.json` để cấu hình máy quay, chuyển cảnh và HUD động. | 1.9 |
| `brain/rules/invariants.md` | kiểm tra ranh giới bất biến trước khi thiết kế tính năng, viết kịch bản hay xuất bản video. | 1.8 |
| `brain/rules/long-storytelling.md` | lên cấu trúc, viết kịch bản và chia hồi cho Video dài 16:9 (6–12 phút). | 2.0 |
| `brain/rules/shorts-storytelling.md` | lên ý tưởng, viết kịch bản và dàn cảnh cho video Shorts 9:16 (45–70 giây). | 1.9 |
| `brain/rules/visual-style.md` | thiết kế mỹ thuật, viết `direction.md`, `props.js`, `build.py` hoặc chỉnh `engine/`. | 2.5 |

## Quy trình từng bước

| File | Dùng khi | KB |
|---|---|---|
| `brain/workflow/1-ideas-script.md` | bắt đầu tập mới từ chọn ý tưởng, rà rào chắn YPP cho tới hoàn thiện `kich-ban.md`, `script.txt` và `say.txt`. | 1.7 |
| `brain/workflow/2-voice-storyboard.md` | tạo giọng đọc `Adam`, xuất phụ đề, chỉ đạo hình ảnh `direction.md`, lập `storyboard.md` và xuất ảnh tĩnh `--stills`. | 2.1 |
| `brain/workflow/3-produce-qa-learn.md` | build `scene.json`, kiểm định `validate.mjs`, trộn âm `sound.py`, render `final.mp4`, chấm `qa.py`, đóng dấu `evidence.py` và rút bài học. | 2.0 |

## Kiến thức nền

| File | Dùng khi | KB |
|---|---|---|
| `brain/knowledge/content-pillars.md` | chọn đề tài tập mới theo tỷ lệ 60/40 và lấy ý tưởng khởi đầu cho Shorts hoặc Long-form. | 2.7 |
| `brain/knowledge/voice-and-tone.md` | viết `script.txt` và `say.txt` để giọng miền Nam `Adam` đọc tự nhiên, cuốn hút và khớp nhịp cắt. | 2.2 |
| `brain/knowledge/youtube-monetization.md` | rà soát kịch bản, tiêu đề, thumbnail và nguồn tài sản để đảm bảo bật kiếm tiền sạch 100% (YPP). | 1.9 |
| `brain/knowledge/youtube-seo-titles.md` | đặt tiêu đề video, thiết kế thumbnail bằng `brand_kit.py` cho Shorts và Video dài. | 1.8 |

## Góp ý và bài học

| File | Dùng khi | KB |
|---|---|---|
| `brain/lessons/inbox.md` | ghi nhận bài học mới từ quá trình sản xuất hoặc feedback trước khi thăng hạng lên rules/. | 0.6 |

## Chung

| File | Dùng khi | KB |
|---|---|---|
| `brain/decisions.md` | kiểm tra các quyết định kiến trúc, thương hiệu và kỹ thuật đã được chủ dự án chốt. | 1.9 |
| `brain/roadmap.md` | xem tiến độ tổng thể các giai đoạn xây dựng và mở rộng kênh Anh Áo Vàng Sinh Tồn. | 1.6 |

## Không tự nạp (tầng 3, chỉ mở đúng mục cần)

- `brain/reference/`: ghi chú phân tích kênh tham chiếu & số liệu đo nội bộ (không tự nạp).
