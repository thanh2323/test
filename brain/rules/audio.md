> Dùng khi: tạo giọng đọc với `voice.py`, khai báo `mood` trong scene, hoặc trộn âm với `sound.py`.

# Luật Giọng Đọc & Âm Thanh Sinh Tồn

## 1. Giọng đọc thương hiệu (`scripts/voice.py`)
- **Engine bắt buộc cho bản phát hành:** **VieNeu-TTS v3 Turbo** (Apache-2.0 offline, thương mại sạch) + Whisper thuần căn `words.json` + bảng đọc từ vay mượn `say.txt`. Tuyệt đối không dùng Edge TTS để xuất bản.
- **Giọng mặc định:** **`Adam`** (Nam · Miền Nam · Tự nhiên, đời thường, nhịp gọn).
- **Thông số mặc định:**
  - *Video dài 16:9:* `speed=1.00`, `temp=0.62`, `takes=2`, `gap-scale=0.65`, `sentence-gap=0.25`. Giọng mộc tự nhiên, chỉ lọc ù `highpass=f=55`, không bóp compressor nặng hay đẩy EQ chói.
  - *Shorts 9:16 (`--shorts`):* `sentence_gap=0.18`, rút khe im lặng giữa câu `<= 0.24s` (trần kỹ thuật `0.28s`), giữa đoạn `<= 0.40s`, tốc độ `1.00` (hoặc `1.04` khi cần đẩy nhịp).

## 2. Nhạc nền Procedural 3 Trạng Thái (`scripts/sound.py`)
Mỗi shot khai báo `mood` để sinh nhạc sạch 100% Content ID:
- **`prep` (chuẩn bị / ban ngày):** Hợp âm guitar/synth ấm nhẹ, nhịp đều tạo cảm giác lên kế hoạch & khám phá.
- **`tension` (đêm / tìm kiếm):** Bass pulse thấp, pad khí quyển lạnh, nhịp đồng hồ sinh tồn nhẹ.
- **`alert` (biến cố / lựa chọn A-B):** Nhịp tim trầm + pulse nhanh hơn, có khoảng ngắt lặng (`silenceDrop`) ngay trước cú chốt A/B.

## 3. Tách lớp, Ambience & Kho SFX
- **Mix chuẩn YouTube:** Khoét dải tần giọng nói `230–1450 Hz` trên nhạc nền + sidechain ducking theo biên độ giọng `Adam`; tổng mức nhạc khoảng `-20 dB` dưới giọng; xuất master **`-14 LUFS`**.
- **Ambience theo `bg.set`:** Mưa bão ngoài kính, gió sân thượng, tiếng ù hành lang mất điện, tiếng nước chảy/rừng cây.
- **Kho SFX CC0 Kenney + tổng hợp:** `flashlight` (tách đèn pin), `step` (bước chân), `creak` (mở cửa cót két), `radio` (bộ đàm rè), `hud_warn` (bíp cảnh báo HUD), `choice_pop` (bật thẻ A/B), `item_get` (nhặt đồ), `knock` / `boom` (tiếng gõ, va đập).
