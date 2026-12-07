> Dùng khi: kiểm tra các chỉ tiêu số học trước khi duyệt ở `validate.mjs` và `qa.py`.

# Chỉ Tiêu Định Lượng Mặc Định (QA Targets)

| Nhóm | Thông số | Ngưỡng chuẩn / Giới hạn | Ghi chú |
|---|---|---|---|
| **Hình học** | Shorts `9:16` / Long `16:9` | `1080×1920` / `1920×1080`, `30 fps` | `width`, `height` bắt buộc là số chẵn |
| **Thời lượng** | Shorts / Long-form | `45–70s` / `360–720s` (6–12 phút) | Đuôi shot cuối `>= words[-1].end + 0.35s` |
| **Nhịp cắt** | Độ dài shot tĩnh tối đa | `<= 4.0s` | Không hở giữa 2 shot quá `0.05s` |
| **Khớp thoại** | Cắt cảnh theo `words.json` | `0` lần cắt rơi vào giữa từ | Độ lệch ranh giới `> 0.08s` |
| **Ánh sáng** | Grain 35mm / Vignette | `grain <= 0.045` (max `0.05`), `vig <= 0.52` | Tuyệt đối cấm `vig > 0.55` |
| **Browser Lint** | `overflow`, `overlap`, `safezone` | `0` lỗi ở mọi shot; tương phản `>= 2:1` | Kiểm tra qua `validate.mjs` |
| **Giọng nói** | `Adam` (VieNeu-TTS v3 Turbo) | `speed=1.00`, `temp=0.62`, `takes=2` | Shorts `--shorts` khe câu `<= 0.24–0.28s` |
| **Âm thanh** | Master Loudness & Ducking | `-14 LUFS` (±1 LU), peak `<= -1.0 dBTP` | Nhạc `-20 dB` dưới giọng, khoét `230–1450 Hz` |
| **Nghiệm thu** | `validate.mjs` & `qa.py` | `0 lỗi`, `0 LỖI` | Kèm `subs.srt`, `thumbs/`, `giay-phep.md`, `van-tay.sha256` |
