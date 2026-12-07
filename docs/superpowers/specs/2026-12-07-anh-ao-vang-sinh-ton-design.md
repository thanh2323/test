# Thiết kế Hệ thống Kênh YouTube: Anh Áo Vàng Sinh Tồn

**Ngày:** 2026-12-07  
**Thư mục dự án (cô lập hoàn toàn):** `/home/thanh2323/duanmoi`  
**Trạng thái:** Bản thiết kế chờ duyệt (trước khi lập kế hoạch triển khai)

---

## 1. Mục đích & Lý do tồn tại (Intent & The Why)

Xây dựng một **dây chuyền sản xuất video hoạt họa 2D vẽ bằng code tất định** hoàn chỉnh và tự tiến hóa cho kênh YouTube thương hiệu cá nhân **Anh Áo Vàng Sinh Tồn** tại thị trường Việt Nam.

- **Bài toán thị trường:** Khán giả đại chúng Việt Nam (14–50 tuổi) có nhu cầu giải trí cực lớn với dòng hoạt hình sinh tồn – đấu trí – tình huống hồi hộp (các tập mở đầu sinh tồn 2D của kênh mới tại VN đã chứng minh mức 300k–1,5 triệu view), nhưng đa số kênh hiện tại phụ thuộc vẽ tay chậm hoặc ghép ảnh AI công nghiệp dễ bị YouTube tắt kiếm tiền vì chính sách *Inauthentic Content*.
- **Lợi thế cốt lõi:** Tận dụng kỹ thuật **vẽ hoạt họa 2D bằng code Canvas + Playwright + FFmpeg** (đã kiểm chứng hiệu quả ở `gocnhinkhac`) kết hợp với sở trường tự nhiên của code là **HUD sinh tồn thời gian thực, Radar sơ đồ, thẻ lựa chọn A/B và ánh sáng khí quyển**. Kết quả: chi phí render 0 đồng credit, đồng nhất nhân vật 100%, tốc độ sản xuất cao và bật kiếm tiền sạch 100% (YPP).
- **Nhận diện thương hiệu cá nhân (IP):** Chiếc **áo khoác vàng nghệ + balo sinh tồn** của nhân vật **Anh Áo Vàng** cùng giọng kể miền Nam đời thường (`Adam`) tạo ra nhân vật đại diện gần gũi, dễ nhớ, tách biệt hoàn toàn khỏi tông đen Noir giọng Bắc của `gocnhinkhac`.

---

## 2. Mục tiêu, Phi mục tiêu & Điều tuyệt đối tránh

### Mục tiêu (Goals)
1. Thiết lập dự án cô lập 100% tại `/home/thanh2323/duanmoi` với kiến trúc 4 tầng tự học (`AGENTS.md` + `brain/`), thư viện mỹ thuật 2D sinh tồn (`engine/`), dây chuyền sản xuất (`scripts/`), bộ nhận diện thương hiệu (`brand/`) và kho bằng chứng bản quyền (`rights/`, `van-tay.sha256`, git nội bộ).
2. Hỗ trợ song song **Shorts 9:16 (45–70 giây)** để kéo phủ/sub nhanh và **Video dài 16:9 (6–12 phút)** để xây series sinh tồn nhiều tập và tối ưu giờ xem/AdSense.
3. Tạo phong cách thị giác đặc trưng **Atmospheric Graphic Survival** — đẹp, sáng rõ, có chiều sâu ánh sáng ở **cả cảnh Đêm kịch tính lẫn cảnh Ban ngày đời thực**.
4. Hoàn thiện và kiểm chứng toàn bộ dây chuyền từ kịch bản → giọng đọc `Adam` → hoạt họa + HUD → trộn âm `-14 LUFS` → render → QA bằng **1 tập Pilot Shorts (9:16)** ngay trong đợt dựng nền đầu tiên.

### Phi mục tiêu (Non-Goals)
- Không dùng mô hình AI tạo video theo credit (Veo, Kling, Runway, Sora) cho dây chuyền sản xuất chính.
- Không chia sẻ hay liên kết runtime với `/home/thanh2323/gocnhinkhac` sau khi khởi tạo (hai kênh cô lập tuyệt đối).
- Không làm hoạt hình thiếu nhi (*Made for Kids*) làm mất quảng cáo cá nhân hóa và tắt bình luận.
- Không đẩy git lên remote hoặc tự động đăng tải lên YouTube.

### Điều tuyệt đối tránh (Anti-Goals — thất bại dù chạy đúng kỹ thuật)
1. **Dính vàng tiền / vi phạm YPP:** Tuyệt đối không có máu me (gore), xác chết ghê rợn, tự hại, vũ khí bạo lực cận cảnh hay từ ngữ kích hoạt (*chết, giết, máu me*) trong tiêu đề, thumbnail và 30 giây đầu. Kịch tính đến từ *thiếu nước/pin, bóng tối, tiếng động lạ, đếm ngược thời gian và đấu trí*.
2. **Bị "Noir hóa" giống `gocnhinkhac`:** Không dùng nền đen bít bùng (`vig > 0.55`), không cấm SFX sinh tồn/HUD, không giảng triết lý tâm lý tối tăm.
3. **Slide tĩnh đọc chữ:** Không có shot nào đứng im > 4 giây; mọi thông số HUD và diễn xuất nhân vật phải phản ứng trực tiếp theo lời thoại (`words.json`).

---

## 3. Ràng buộc kỹ thuật & môi trường

- **Môi trường cục bộ:** Linux, Node.js v22, Playwright (Chromium headless), FFmpeg (tự dò NVENC/x264), Python 3.10+, **VieNeu-TTS v3 Turbo** (Apache-2.0 offline, thương mại sạch), `faster-whisper` (CPU `int8` cho căn mốc từ `words.json`), `numpy`, `scipy`, `soundfile`, `opencv-python`.
- **Chi phí vận hành:** 0 đồng/video cho render hình ảnh, TTS và nhạc nền procedural.
- **Độ phân giải & khung hình:** 30 fps; `1920×1080` (16:9 Long-form) và `1080×1920` (9:16 Shorts). Có chế độ `--draft` (độ phân giải thấp để duyệt nhịp nhanh) và `--stills` (xuất ảnh tĩnh kiểm tra bố cục).
- **Bản quyền & YPP:** 100% tài sản sạch (code tự vẽ, font OFL Inter/Anton, SFX Kenney CC0, nhạc tổng hợp procedural hoặc track thương mại sạch có ghi sổ `rights/LICENSES.md`). Giữ toàn bộ file nguồn trong `videos/<tập>/`, đóng vân tay `van-tay.sha256` và commit git cục bộ.

---

## 4. Phương án kiến trúc đã cân nhắc & Lựa chọn

| Phương án | Mô tả | Đánh đổi | Quyết định |
| :--- | :--- | :--- | :--- |
| **1. Fast Fork** | Copy nguyên `gocnhinkhac` rồi sửa đè dần các file Noir thành Survival. | Nhanh lúc đầu nhưng dính dày đặc luật/hiệu ứng Noir cũ trong `render.js`, `qa.py`, `sound.py`, dễ xung đột ngầm. | Loại |
| **2. Clean Core + Purpose-Built Survival Engine** | Cô lập hoàn toàn trong `duanmoi`. Kế thừa sạch lớp hạ tầng kỹ thuật (`render.mjs` + chunk-cache, `vieneu_voice.py`, `subtitles.py`, `evidence.py`, `brain_index.py`, lõi `engine/core/`). Xây mới 100% Engine Mỹ thuật Survival, HUD/Radar/A-B state-driven, Sound Survival, QA Survival, Brand Kit và Bộ não `brain/`. | Tốn công thiết kế phần nền đợt đầu hơn Phương án 1, nhưng sạch 100% không nợ kỹ thuật Noir, HUD/Radar thành tính năng hạng nhất và cực nhanh khi ra hàng loạt tập. | **ĐÃ CHỌN** |
| **3. Chuyển sang Remotion / React** | Bỏ pipeline Canvas/Playwright, xây mới trên stack khác. | Nặng dependency, mất sự quen thuộc và đồng bộ với các script Python kiểm định Whisper/QA/evidence sẵn có. | Loại |

---

## 5. Bản sắc Thương hiệu, Nội dung & Kể chuyện

### 5.1. Nhận diện kênh
- **Tên kênh:** **Anh Áo Vàng Sinh Tồn** (`@AnhAoVangSinhTon`, `#AnhAoVangSinhTon`)
- **Nhân vật đại diện (IP):** **Anh Áo Vàng** — thanh niên Việt Nam thực dụng, bình tĩnh, mặc **áo khoác parka vàng nghệ (`#F4B41A`)**, đeo **balo sinh tồn xanh rêu (`#2D4034`) có cuộn thảm cam đất (`#C8502C`)** phía trên. Đây là mỏ neo thị giác bất biến trên mọi video, avatar và thumbnail.
- **Ngôi kể & Tông giọng** *(đề xuất mặc định của hệ thống, chủ dự án có thể chỉnh sau Pilot)*:
  - Ngôi thứ nhất nhập vai nhật ký sinh tồn (*"Ngày thứ ba, 22 giờ 15..."*), luân phiên gọi thẳng người xem vào tình huống (*"Nếu là bạn, bạn chọn A hay B?"*).
  - Tông thực tế, gọn gàng, nhịp căng thẳng rõ ràng nhưng xen chút dí dỏm tỉnh táo để xem cuốn và dễ đồng cảm đại chúng.

### 5.2. Hai nhóm trụ cột nội dung (Tỷ lệ mục tiêu 60 / 40)
1. **Trụ cột Đời thực & Thảm họa gần gũi VN (~60%):** Nuôi view đều, xanh tiền tuyệt đối, mở rộng độ tuổi 14–50.
   - *Bối cảnh:* Chung cư mất điện nhiều ngày, thành phố ngập lụt sau bão, mắc kẹt hầm xe/thang máy/siêu thị, lạc rừng/hoang đảo, hỏa hoạn/sạt lở.
   - *Giá trị cộng thêm:* Đan xen mẹo sinh tồn thực tế hợp lý (lọc nước, tiết kiệm pin, giữ nhiệt, phát tín hiệu).
2. **Trụ cột Series Giả tưởng & Thảm họa lớn (~40%):** Kéo cú nổ viral triệu view và fan cày dài tập.
   - *Bối cảnh:* 30 ngày kẹt trong trường đại học/sân bay/trung tâm thương mại, thế giới đóng băng -50°C, thành phố mất liên lạc, vùng cô lập có tiếng động lạ ngoài bóng tối.
   - *Luật an toàn YPP:* Mối đe dọa thể hiện qua bóng tối, dấu vết trên radar, tiếng động (`CỘP... CỘP...`), áp lực tài nguyên — **không máu me, không bạo lực trực diện**.

### 5.3. Cấu trúc giữ chân khán giả
- **Shorts 9:16 (45–70s):**
  - `0–3s`: Mở thẳng vào cao trào (*In-Media-Res*) + chỉ số HUD báo đỏ (vd: *Pin 18%, Nước 34%*).
  - `3–35s`: Leo thang tình huống & phân tích ngắn 2 phương án sinh tồn.
  - `35–55s`: Đưa ra **Thẻ lựa chọn A/B** kèm tỷ lệ sống sót hoặc cú twist kết thúc mở (mời người xem bình luận *"Chọn A hay B?"* hoặc dẫn sang Video dài / Tập sau).
- **Video dài 16:9 (6–12 phút):**
  - `0–30s`: Cắt thẳng khoảnh khắc nguy hiểm nhất của tập, giới thiệu luật chơi/chỉ số ban đầu rồi quay về *Ngày 01*.
  - Chia theo mốc ngày/giờ (*Ngày 01 → Ngày 03 → Ngày 07…*), cứ mỗi **90–120 giây** phải có 1 biến cố nhỏ (hết nước, hỏng đèn, mất tín hiệu, phát hiện vật phẩm) kèm thay đổi trực quan trên HUD/Balo.
  - Ít nhất **1–2 điểm ngã ba A/B** trong tập để giữ tương tác bình luận.

---

## 6. Kiến trúc Mỹ thuật 2D (`engine/` — Atmospheric Graphic Survival · Hybrid 1+3)

**Ảnh tham chiếu chuẩn đã được chủ dự án duyệt (đính kèm ngay trong repo):**
- Cảnh Đêm kịch tính: `docs/superpowers/specs/ref/hybrid-1-3-dem.png`
- Cảnh Ban ngày đời thực: `docs/superpowers/specs/ref/hybrid-1-3-ngay.png`

**Định nghĩa kỹ thuật của "Hybrid 1+3" (Atmospheric Graphic Survival):**
- **Tỷ lệ & nét vẽ nhân vật (từ Phong cách 1):** Nhân vật 2D cel-shaded tỷ lệ gọn gàng (~5,5–6 đầu), nét viền comic tối `#091017` phân cấp độ dày (`4–5px` đường bao ngoài, `2,5–3,5px` chi tiết mặt/nếp gấp ở chuẩn 1920px theo hệ số `K`), tô mảng sáng–trung–tối 2–3 lớp rõ rệt (không dùng gradient bệt làm mờ khối), khuôn mặt 3/4 có mắt/chân mày/mồ hôi biểu cảm đọc rõ ở cả khung toàn lẫn khung cận.
- **Ánh sáng & khí quyển (từ Phong cách 3):** Mọi nhân vật và đạo cụ chính nhận **viền sáng ngược động (`rimColor`, nét `2,5–3px`)** bám nguồn sáng bối cảnh (xanh lạnh `#7DD3FC` ban đêm / vàng nắng `#FFE099` ban ngày), kết hợp luồng đèn pin volumetric có hạt bụi bay, quầng đèn EXIT xanh ngọc (`#2DD4BF`), mưa xiên ngoài kính, phản chiếu sàn ướt, lớp grain 35mm nhẹ (`alpha ≤ 0.045`) và vignette dịu (`≤ 0.52`, không bít đen như Noir).
- **Lớp giao diện sinh tồn (từ Phong cách 1 tinh chỉnh kiểu kính mờ Phong cách 3):** HUD bán trong suốt (`rgba(7,14,22,0.76)`), viền mảnh có thanh nhấn vàng `#F4B41A` bên trái, thanh chỉ số bo góc có ánh phát sáng nhẹ; Radar mini-map tối giản; thẻ lựa chọn A/B gọn gàng nằm ngay trên cinema bar.

### 6.1. Hệ màu & Ánh sáng 2 thế giới (Đêm ↔ Ngày)
Khác với bảng màu đơn sắc đen của `gocnhinkhac`, engine hỗ trợ hai chế độ ánh sáng có chủ đích theo `bg.time` (`night` | `day` | `dusk`):
- **Thế giới Đêm / Bão (`night`):** Nền xanh đá phiến sâu (`#060C12` → `#223B4D`), viền sáng ngược xanh lạnh (`#7DD3FC`), nón đèn pin vàng ấm (`#FFE88A`) có hạt bụi bay, đèn EXIT xanh ngọc (`#2DD4BF`), cảnh báo đỏ (`#EF4444`).
- **Thế giới Ban ngày / Sau bão (`day`):** Bầu trời chuyển sắc xanh-vàng nắng kiểu *Firewatch* (`#234B6E` → `#4B869E` → `#F7D294`), viền sáng ngược vàng nắng (`#FFE099`), nhiều lớp chiều sâu tòa nhà/rừng núi, chi tiết bản địa VN (bồn nước Inox, ban công chung cư, mái tôn, đường ngập).
- **Mỏ neo thương hiệu bất biến ở mọi chế độ:** Áo khoác parka vàng nghệ (`#E5A319` / `#FFD562`) + Balo xanh rêu (`#2D4034`) + Cuộn thảm cam (`#C8502C`).

### 6.2. Các module cốt lõi trong `engine/`
1. **`engine/core/` (Lõi tất định sạch):**
   - `ctx.js`: Khởi tạo Canvas (`1920×1080` hoặc `1080×1920`), hệ số tỷ lệ `K`, hàm toán/easing, bảng token màu `SURVIVAL_THEMES` (`night`, `day`, `storm`, `freeze`).
   - `anim.js`: Bộ easing, nội suy keyframe, nhịp bước `stepFps` (hỗ trợ 12 fps hoặc 30 fps mượt tùy loại diễn xuất).
   - `render.js`: Máy quay cảm xúc (`still`, `breathe`, `push_stop`, `handheld_tense`, `shake`, `cuts`, `keys`), chuyển cảnh (`cut`, `fade`, `dip`, `whip`, `flash_light`), pipeline vẽ 5 lớp rõ ràng: *Nền & Kiến trúc → Nguồn sáng & Khí quyển → Nhân vật & Đạo cụ → Hậu kỳ ánh sáng nhẹ (grain/bloom/vignette vừa) → Lớp HUD & Overlay*.
   - `lint.js`: Tự kiểm tra chữ tràn khung, đè HUD, độ tương phản thấp, và vùng an toàn Shorts 9:16 (tránh đè nút Like/Comment bên phải và mô tả phía dưới của YouTube Shorts).
2. **`engine/look/atmosphere.js`:**
   - Hạt bụi bay trong luồng sáng (`drawDustCone`), mưa xiên ngoài cửa kính/ngoài trời (`drawRain`), sương mờ tiền cảnh (`drawMist`), ánh đèn pin volumetric (`drawFlashlightBeam`), phản chiếu vũng nước (`drawFloorSpill`), và lớp grain 35mm tinh tế (`alpha ≤ 0.05`, không làm tối bít khung hình).
3. **`engine/elements/hero_aovang.js` (Nhân vật thương hiệu Anh Áo Vàng):**
   - Tỷ lệ cân đối cel-shaded 2–3 lớp sáng tối + nét viền comic sắc gọn + viền sáng ngược động (`rimColor` tự bám ánh sáng cảnh).
   - **Bộ pose nền (6 tư thế):** `stand_alert`, `walk_move`, `crouch_hide`, `act_use`, `closeup_face`, `wide_silhouette`.
   - **Bộ biểu cảm (6 sắc thái):** `focused`, `tense`, `sweat`, `shock`, `relieved`, `determined` + chớp mắt tự nhiên + đồng bộ hành động theo mốc thời gian (`actionAt`: bật đèn pin, giơ bộ đàm, uống nước, quay đầu).
   - **Vật cầm tay (held props):** `flashlight`, `radio`, `water`, `tool`, `map`, `none`.
4. **`engine/look/world/survival_sets.js` (Kho 6 bối cảnh nền Đêm & Ngày VN + Mặt cắt sơ đồ):**
   - *Đêm/Trong nhà:* `corridor_blackout` (hành lang chung cư mất điện, cửa kính mưa bão, cửa thoát hiểm EXIT), `basement_b2` (hầm xe tối có cột bê tông & xe đậu), `supermarket_dark` (dãy kệ siêu thị tối).
   - *Ngày/Ngoài trời:* `rooftop_storm` (sân thượng chung cư có bồn nước Inox VN, thành phố ngập xa), `flooded_street` (phố ngập nước), `forest_camp` (rừng/bãi cắm trại).
   - *Chiến thuật:* `cutaway_plan` (mặt cắt nhiều tầng tối giản cho các đoạn 3–5 giây vạch kế hoạch lộ trình A/B).
   - *Mở rộng theo tập:* Hỗ trợ `S.props` nạp file `videos/<tập>/props.js` để vẽ đạo cụ/cảnh đặc thù của từng tập (giữ nguyên luật **Khớp Lời ↔ Hình 100%**).
5. **`engine/overlays/survival_hud.js` (Hệ thống HUD chạy theo dữ liệu — Hạng nhất):**
   - **`hud_panel`:** Khung kính mờ hiển thị `day`, `time`, `location` và danh sách chỉ số (`water`, `battery`, `stamina`, `health`, `temp`). Hỗ trợ nội suy mượt giữa giá trị đầu và cuối shot (vd: `water: [34, 28]`), tự nhấp nháy cảnh báo đỏ khi `< 25%` và hiện mũi tên tăng/giảm (`▲`/`▼`). Tự động co gọn bố cục khi chạy ở **9:16 Shorts** để nằm gọn trong vùng an toàn trên cùng.
   - **`radar_map`:** Bản đồ sơ đồ thu nhỏ có vị trí nhân vật, nón tầm nhìn và chấm cảnh báo nhấp nháy.
   - **`choice_ab`:** Thẻ lựa chọn A / B (ngang 2 cột ở 16:9, xếp dọc gọn trên vùng an toàn ở 9:16) kèm thanh đếm ngược hoặc hiệu ứng chọn chốt phương án.
   - **`inventory_popup`:** Thẻ bật lên nhanh khi nhặt/dùng vật phẩm (`+12L Nước mưa`, `-1 Pin dự phòng`).
   - **`callout` & `sfx_text`:** Nhãn chỉ dẫn gắn vào vật thể trong cảnh (`MỰC NƯỚC NGẬP: 1.8M`) và chữ âm thanh comic (`CỘP... CỘP...`, `TÁCH!`, `RÈ...`).
   - **`subtitle_cinema`, `captions_short` & `cinema_bars` *(quyết định đề xuất để chủ dự án xác nhận)*:**
     - **Shorts 9:16:** Tự động hiển thị phụ đề burn-in ngắn gọn (3–6 chữ/cụm) đồng bộ `words.json` qua `captions_short` trong dải an toàn cố định (`y = 1260..1440`, tránh đè UI đáy/phải YouTube Shorts), tự động ẩn hoặc đẩy gọn khi `choice_ab` xuất hiện ở cuối video; vẫn xuất kèm `subs.srt` chuẩn. Tắt cinema bar trên 9:16 để tối ưu diện tích dọc.
     - **Video dài 16:9:** Giữ khung hình điện ảnh sạch (có `cinema_bars` mảnh `42px` trên/dưới), **không burn-in toàn bộ lời thoại** (phụ đề đầy đủ nằm ở track mềm `subs.srt`), chỉ dùng `subtitle_cinema` / chữ nhấn Editorial ở câu đắt giá hoặc thẻ chuyển Ngày/Hồi.

---

## 7. Kiến trúc Giọng đọc & Âm thanh Sinh tồn (`scripts/voice.py`, `scripts/sound.py`)

### 7.1. Giọng đọc thương hiệu
- **Engine:** **VieNeu-TTS v3 Turbo** (chạy offline trên CPU, Apache-2.0 thương mại sạch) kế thừa bộ máy v4 giữ nguyên 100% dấu câu và kiểm định Whisper thuần (`vieneu_voice.py` + `wordlib.py` + `say.txt`).
- **Giọng mặc định đã chốt:** **`Adam`** (Nam · Miền Nam · Tự nhiên, đời thường, nhịp gọn).
- **Thông số mặc định** *(đề xuất của hệ thống, tinh chỉnh thêm sau khi nghe tập Pilot)*:
  - Video dài 16:9: `speed=1.00`, `temp=0.62`, `takes=2`, giọng mộc không bóp compressor/không đẩy EQ chói (chỉ lọc ù `highpass=f=55`).
  - Shorts 9:16: hỗ trợ cờ `--shorts` rút gọn khoảng nghỉ giữa câu (`≤ 0.24s`), tốc độ `1.00` hoặc `1.04` (thử nghiệm ở tập Pilot).

### 7.2. Nhạc nền & SFX Sinh tồn (`scripts/sound.py` bản Survival)
- **Nhạc nền procedural sạch 100% Content ID** theo 3 trạng thái căng thẳng khai báo theo shot (`mood: 'prep' | 'tension' | 'alert'`):
  - `prep` (chuẩn bị / ban ngày): hợp âm guitar/synth ấm nhẹ, nhịp đều tạo cảm giác khám phá & lên kế hoạch.
  - `tension` (đêm / tìm kiếm): bass pulse thấp, pad khí quyển lạnh, nhịp đồng hồ sinh tồn nhẹ.
  - `alert` (biến cố / lựa chọn A-B): nhịp tim trầm + pulse nhanh hơn, ngắt lặng (`silenceDrop`) ngay trước cú chốt.
- **Tách lớp sạch:** Tự động khoét dải tần giọng nói (`230–1450 Hz`) trên nhạc nền + sidechain ducking theo biên độ giọng `Adam`, tổng mức nhạc khoảng `-20 dB` dưới giọng; xuất tổng chuẩn YouTube **`-14 LUFS`**.
- **Ambience theo bối cảnh (`bg.set`):** Mưa bão ngoài kính, gió sân thượng, tiếng ù thấp hành lang mất điện, tiếng nước chảy/rừng cây.
- **Kho SFX Sinh tồn & HUD (CC0 từ Kenney + tổng hợp nhẹ):** Tách đèn pin (`flashlight`), tiếng bước chân (`step`), mở cửa cót két (`creak`), bộ đàm rè (`radio`), tiếng bíp HUD cảnh báo chỉ số (`hud_warn`), tiếng bật thẻ lựa chọn A/B (`choice_pop`), tiếng nhặt đồ (`item_get`), tiếng gõ/đập (`knock`, `boom`).

---

## 8. Cấu trúc Thư mục & Bộ não tự học (`/home/thanh2323/duanmoi`)

```text
/home/thanh2323/duanmoi/
├── AGENTS.md                        # Tầng 0: Cửa vào cho mọi AI (cô lập, 4 tầng nạp, quy tắc duyệt)
├── package.json                     # Phụ thuộc cục bộ (playwright), không phụ thuộc gocnhinkhac
├── docs/superpowers/specs/          # Tài liệu thiết kế (file này) & kế hoạch triển khai
├── brain/                           # Bộ não tự trưởng thành (≤ 150 dòng/file, chạy brain_index.py)
│   ├── INDEX.md
│   ├── decisions.md                 # Nhật ký mọi quyết định chủ dự án đã chốt
│   ├── roadmap.md
│   ├── rules/
│   │   ├── invariants.md            # Luật bất di bất dịch (chỉ chủ dự án sửa)
│   │   ├── visual-style.md          # Luật Atmospheric Graphic Survival 1+3 & kho asset
│   │   ├── audio.md                 # Luật giọng Adam, nhạc 3 trạng thái, SFX sinh tồn
│   │   ├── shorts-storytelling.md   # Nhịp Shorts sinh tồn 9:16 (45–70s)
│   │   ├── long-storytelling.md     # Nhịp Video dài 16:9 (6–12 phút) & series nhiều ngày
│   │   ├── edit-and-motion.md       # Nhịp cắt, máy quay, chuyển cảnh, HUD động
│   │   └── defaults.md              # Chỉ tiêu đo được cho QA
│   ├── workflow/
│   │   ├── 1-ideas-script.md
│   │   ├── 2-voice-storyboard.md
│   │   └── 3-produce-qa-learn.md
│   ├── knowledge/
│   │   ├── content-pillars.md       # 2 trụ cột Đời thực (60%) + Giả tưởng (40%) & 10 ý tưởng đầu
│   │   ├── voice-and-tone.md        # Cách viết thoại tự nhiên hợp giọng Nam Adam
│   │   ├── youtube-monetization.md  # Hàng rào xanh tiền YPP riêng cho dòng Sinh tồn
│   │   └── youtube-seo-titles.md    # Công thức Tiêu đề + Thumbnail hút đại chúng VN
│   ├── feedback/                    # Ghi nhận góp ý & số liệu YouTube Studio từng tập
│   └── lessons/inbox.md             # Bài học mới chờ thăng hạng vào rules/
├── brand/
│   ├── kenh.md                      # Bản sắc Anh Áo Vàng Sinh Tồn
│   └── avatar-chinh.png             # Avatar 800×800 sinh bằng brand_kit.py
├── assets/
│   ├── fonts/                       # Inter Vietnamese + Anton (OFL)
│   ├── sfx/kenney/                  # Kho SFX CC0
│   └── music/                       # (Tùy chọn) track thương mại sạch nếu bổ sung sau
├── engine/
│   ├── index.html
│   ├── main.js
│   ├── core/                        # ctx.js, anim.js, render.js, lint.js
│   ├── look/                        # atmosphere.js, world/survival_sets.js
│   ├── elements/                    # hero_aovang.js, survival_props.js
│   └── overlays/                    # survival_hud.js, text.js
├── scripts/
│   ├── lib/scene.mjs                # Nạp, chuẩn hóa, kiểm tra scene & lint trình duyệt
│   ├── render.mjs                   # Render 30fps có chunk-cache, --draft, --stills
│   ├── validate.mjs                 # Kiểm tra scene + khớp words.json
│   ├── vieneu_voice.py              # VieNeu-TTS v3 Turbo + Whisper thuần
│   ├── voice.py                     # CLI tạo giọng (mặc định: Adam)
│   ├── wordlib.py                   # Xử lý say.txt & words.json
│   ├── subtitles.py                 # Xuất subs.srt sạch
│   ├── sound.py                     # Nhạc sinh tồn 3 trạng thái + Ambience + SFX + -14 LUFS
│   ├── qa.py                        # Tự chấm điểm QA Sinh tồn (xuất qa.md)
│   ├── brand_kit.py                 # Sinh Avatar 800×800 & Thumbnail 16:9 / 9:16
│   ├── evidence.py                  # Đóng dấu SHA-256 & tạo giay-phep.md
│   └── brain_index.py               # Tự sinh brain/INDEX.md
├── rights/LICENSES.md               # Sổ giấy phép toàn bộ font, SFX, TTS, nhạc
└── videos/                          # Mỗi tập nằm trong videos/<slug>/ (tập Pilot đầu tiên ở đây)
```

---

## 9. Quy trình Sản xuất Chuẩn & Điểm Dừng Duyệt (Human-in-the-Loop)

Mỗi tập mới chạy qua 3 chặng gọn với **4 mốc bắt buộc dừng chờ chủ dự án duyệt**:
1. **Chặng 1 — Ý tưởng & Kịch bản (`1-ideas-script.md`):**
   - Chọn ý tưởng từ 2 trụ cột → kiểm rào chắn xanh tiền YPP → viết `kich-ban.md` + `script.txt` + `say.txt`.
   - **Mốc duyệt #1 & #2:** Duyệt ý tưởng & duyệt kịch bản.
2. **Chặng 2 — Giọng đọc & Dàn cảnh (`2-voice-storyboard.md`):**
   - Chạy `voice.py` (giọng `Adam`) → xuất `vo.wav`, `words.json`, `subs.srt`.
   - Viết `direction.md` (chỉ đạo ánh sáng đêm/ngày, diễn biến chỉ số HUD, đạo cụ riêng cần vẽ) và `storyboard.md` (khớp mốc giây từ `words.json`).
   - **Mốc duyệt #3:** Duyệt hướng hình ảnh/storyboard (có thể xuất nhanh 3–5 ảnh tĩnh `--stills`).
3. **Chặng 3 — Dựng phim, QA & Tự học (`3-produce-qa-learn.md`):**
   - Viết `build.py` (+ `props.js` nếu có đạo cụ riêng) → sinh `scene.json` → chạy `validate.mjs` (0 lỗi) → trộn âm `sound.py` (`mix.wav`, `-14 LUFS`) → render `final.mp4` + `thumbs/` → chạy `qa.py` (`qa.md`) → đóng dấu `evidence.py` (`giay-phep.md`, `van-tay.sha256`).
   - **Mốc duyệt #4:** Chủ dự án nghe/xem bản cuối; ghi nhận xét vào `brain/feedback/<tập>.md` và rút bài học vào `brain/lessons/inbox.md`.

---

## 10. Lộ trình Đợt 1 & Tập Pilot Kiểm chứng *(quyết định đề xuất để chủ dự án xác nhận)*

Để giữ đúng nguyên tắc duyệt từng mốc ở Mục 9 mà vẫn kiểm chứng thông suốt toàn hệ thống, Đợt 1 chia rõ 2 chặng:

- **Chặng 1A — Dựng Nền tảng, Engine Sinh tồn & Brand Kit (chạy liên tục, tự kiểm định):**
  1. Khởi tạo toàn bộ cấu trúc sạch trong `/home/thanh2323/duanmoi` (`git init` cục bộ, `AGENTS.md`, `brain/`, `engine/`, `scripts/`, `assets/`, `rights/LICENSES.md`).
  2. Xuất bộ nhận diện `brand/avatar-chinh.png` (800×800) + mẫu thumbnail 16:9 & 9:16 bằng `scripts/brand_kit.py`.
  3. Xuất bảng mẫu tài sản trực quan `brand/visual-lab/survival-catalog.jpg` (chụp đủ 6 pose Anh Áo Vàng + 6 bối cảnh Đêm/Ngày + HUD/Radar/A-B ở cả 16:9 và 9:16) và qua kiểm định `validate.mjs` + lint trình duyệt.
  4. **Dừng trình duyệt:** Chủ dự án xem Avatar + bảng mẫu tài sản và duyệt đề tài/kịch bản Tập Pilot Shorts #01.

- **Chặng 1B — Sản xuất Tập Pilot Shorts 9:16 (`videos/short-tang-14-mat-dien`, 50–65s) theo đúng 4 mốc duyệt của Mục 9:**
  - *Đề tài Pilot đề xuất:* **“Ngày 03 · Mất điện toàn chung cư tầng 14”** (kiểm chứng đầy đủ cả cảnh Đêm hành lang đèn pin lẫn cảnh Ngày sân thượng bồn Inox, HUD trượt chỉ số, Radar, thẻ chọn A/B, phụ đề ngắn `words.json`, giọng `Adam`, SFX + nhạc sinh tồn 3 trạng thái).
  - Dừng duyệt đúng mốc: Kịch bản → Giọng `Adam` + `--stills` → Bản cuối `final.mp4` đạt `0 LỖI` ở `qa.py`, kèm `subs.srt`, `thumbs/`, `giay-phep.md`, `van-tay.sha256`.

---

## 11. Phần giao cho người triển khai (Left to the Builder)

- Cách tổ chức chi tiết từng hàm vẽ Bézier/cel-shading bên trong `hero_aovang.js`, `survival_sets.js` và `survival_hud.js` (miễn đạt chuẩn thẩm mỹ của 2 khung hình mẫu Hybrid 1+3 đã chốt và pass browser lint).
- Cấu trúc chi tiết bên trong thuật toán tổng hợp nhạc nền procedural 3 trạng thái của `sound.py` (miễn đạt `-14 LUFS`, khoét dải giọng sạch, không vỡ tiếng).
- Quy ước cụ thể của bảng ngưỡng kiểm định chi tiết trong `qa.py` và `brain/rules/defaults.md` (tuân thủ nguyên tắc không shot tĩnh > 4s, không tràn chữ, giữ vùng an toàn 9:16).
- Cách sao chép & tinh chỉnh các file hạ tầng thuần kỹ thuật (`render.mjs`, `scene.mjs`, `vieneu_voice.py`, `wordlib.py`, `subtitles.py`, `evidence.py`, `brain_index.py`) từ `/home/thanh2323/gocnhinkhac` sang `/home/thanh2323/duanmoi` kèm dọn sạch mọi tham chiếu tới tên/quy tắc của `gocnhinkhac`.
