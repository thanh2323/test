# Anh Áo Vàng Sinh Tồn — 3D Stylized Cinema Video Pipeline

Hệ thống sản xuất video hoạt họa sinh tồn **3D Stylized Cinema (16:9 Long-form, `1920×1080`, 30fps)** dựng hoàn toàn bằng code tất định (**Three.js WebGL2 + Playwright Chromium + FFmpeg**) kết hợp giọng đọc tiếng Việt miền Nam **`Adam`** (**VieNeu-TTS v3 Turbo** offline, thương mại sạch YPP 100%).

---

## 1. Kiến trúc & Điểm nổi bật

- **Động cơ 3D thuần code (`engine/3d/`):** WebGL2 `EffectComposer` (`PCFSoftShadowMap`, bóng tiếp xúc `GTAO`, `UnrealBloomPass`, `CinemaGradeShader` tông màu phim + `ACESFilmicToneMapping`), chạy tăng tốc phần cứng GPU (Vulkan + NVENC) hoặc tự fallback CPU SwiftShader.
- **Nhân vật đại diện IP — Anh Áo Vàng (`engine/3d/hero_aovang_3d.js`):**
  - 3 mỏ neo nhận diện bất biến: **Áo parka vàng nghệ `#E5A319`**, **Balo MOLLE xanh rêu `#2D4034`**, **Cuộn thảm xốp cam đất `#C8502C`**.
  - Ống tay `TubeGeometry` cong liền khối, khuôn mặt 3D 6 biểu cảm (`focused`, `tense`, `sweat`, `shock`, `relieved`, `determined`) + chớp mắt + giọt mồ hôi 3D, 6 tư thế động (`stand_alert`, `walk_move`, `crouch_hide`, `act_use`, `lookout_radio`, `closeup_face`) và 6 vật cầm tay (`flashlight`, `radio`, `water`, `tool`, `map`, `none`).
- **7 Bối cảnh 3D bản địa Việt Nam (`engine/3d/sets/`):**
  1. `corridor_blackout` — Hành lang chung cư tầng 14 mất điện (cửa sắt xếp, tủ PCCC, sàn ướt phản chiếu, cửa EXIT hé mở)
  2. `rooftop_storm` — Sân thượng tầng 20 (*Firewatch* 3D nắng vàng / bão đêm, bồn Inox, tum mái tôn, bạt hứng mưa, đường chân trời TP.HCM)
  3. `cutaway_3d` — Sơ đồ cắt lớp chung cư 3D kiểu *Fern* + nhãn callout ghim tọa độ 3D (`pin3d`)
  4. `basement_b2` — Hầm xe B2 ngập nước + đèn khẩn cấp xoay + ô tô 3D chìm
  5. `supermarket_dark` — Siêu thị bỏ hoang mất điện + kệ hàng `InstancedMesh` + tủ đông + xe đẩy
  6. `flooded_street` — Phố nhà ống VN ngập lụt (*mái tôn*, *chuồng cọp*, cột điện dây võng, xe máy ngập)
  7. `forest_camp` — Trại rừng cao nguyên đêm (địa hình FBM, rừng thông, lều chữ A, lửa trại & tàn lửa 3D)
- **Lớp HUD & Callout 2D (`engine/overlays/`):** Kính mờ `rgba(7,14,22,0.76)`, thanh chỉ số sinh tồn nội suy động, Radar, Thẻ lựa chọn A/B, Thẻ chuyển ngày và **Callout ghim tọa độ 3D (`pin3d` / `pinName`)** bám theo camera 3D.
- **Âm thanh & Kiểm định sạch YPP:** Giọng miền Nam **`Adam`** offline (`VieNeu-TTS v3 Turbo`, Apache-2.0), nhạc nền procedural 3 trạng thái (`prep` / `tension` / `alert`) + SFX CC0 Kenney trộn chuẩn **`-14 LUFS`** (`scripts/sound.py`), tự động kiểm định chất lượng (`scripts/validate.mjs`, `scripts/qa.py`) và đóng dấu vân tay SHA-256 (`scripts/evidence.py`).

---

## 2. Cấu trúc thư mục

```text
.
├── AGENTS.md                 # Quy tắc làm việc & cơ chế nạp ngữ cảnh 4 tầng cho AI
├── brand/                    # Bản sắc kênh, avatar 3D, thumbnail mẫu & catalog 3D
├── brain/                    # Bộ não 4 tầng (rules/, workflow/, knowledge/, lessons/)
├── docs/superpowers/         # Tài liệu thiết kế (specs/) & kế hoạch triển khai (plans/)
├── engine/
│   ├── 3d/                   # Động cơ Three.js 3D (pbr_textures, hero, props, camera, renderer, sets/)
│   ├── core/                 # Lõi ngữ cảnh, chuyển cảnh, máy quay & trình kiểm định lint.js
│   ├── look/ & elements/     # Lớp 2D tương thích ngược
│   └── overlays/             # HUD kính mờ, Radar, Choice A/B, Callout pin3d, phụ đề
├── assets/                   # Font OFL (InterVN, Anton, Raleway) & SFX CC0 Kenney
├── rights/LICENSES.md        # Sổ bản quyền thương mại sạch 100%
├── scripts/                  # Pipeline CLI (voice, subtitles, sound, validate, render, qa, brand_kit, evidence)
├── tests/                    # 6 bộ kiểm thử tự động (JS Playwright WebGL2 + Python)
└── videos/<slug>/            # Từng tập video (kich-ban.md, script.txt, say.txt, build.py, scene.json...)
```

---

## 3. Yêu cầu hệ thống & Cài đặt

### Yêu cầu
- **OS:** Linux (khuyến nghị có GPU hỗ trợ Vulkan/NVENC như NVIDIA GTX để render 3D nhanh; vẫn chạy được CPU SwiftShader với `--gpu off`).
- **Node.js:** `>= 20` (đã kiểm chứng trên `v22.x`).
- **Python:** `>= 3.10`.
- **FFmpeg:** đã cài sẵn trong `PATH`.

### Cài đặt
```bash
# 1. Cài thư viện Node (Playwright + Three.js)
npm install
npx playwright install chromium

# 2. Cài thư viện Python phục vụ giọng đọc, âm thanh, ảnh và QA
pip install pillow numpy scipy soundfile faster-whisper vieneu-tts
```
> *Lưu ý:* Mô hình giọng `Adam` (VieNeu-TTS v3 Turbo) và Whisper sẽ tự tải cache cục bộ ở lần chạy đầu tiên; các lần sau chạy offline 100%.

---

## 4. Quy trình sản xuất 1 tập Video 16:9 (3 Chặng · 4 Mốc duyệt)

Thay `<slug>` bằng mã tập (ví dụ `ep01-lac-rung-dem`):

### Chặng 1 — Ý tưởng & Kịch bản (Mốc duyệt #1 & #2)
1. Tạo thư mục `videos/<slug>/` và chuẩn bị 3 file:
   - `kich-ban.md` — Dàn ý 4 hồi, mốc HUD, ngã ba A/B, bối cảnh 3D và SFX.
   - `script.txt` — Lời thoại thuần tiếng Việt viết riêng cho giọng **`Adam`** (câu ngắn 8–18 từ, rõ dấu câu, sạch YPP).
   - `say.txt` — Bảng phiên âm từ vay mượn theo định dạng `Chữ gốc = cách đọc` (vd: `GPS = gi pi ét`).

### Chặng 2 — Giọng đọc `Adam`, Phụ đề & Dàn cảnh (Mốc duyệt #3)
```bash
# 1. Tạo giọng Adam offline + căn mốc từng từ (words.json)
python3 scripts/voice.py videos/<slug>/script.txt videos/<slug>/vo.wav

# (Nếu muốn đọc lại 1 đoạn cụ thể sau khi sửa dấu câu)
python3 scripts/voice.py videos/<slug>/script.txt videos/<slug>/vo.wav --redo "cụm từ cần đọc lại"

# 2. Xuất phụ đề mềm chuẩn YouTube Long-form 16:9
python3 scripts/subtitles.py videos/<slug>/words.json videos/<slug>/subs.srt --max-chars 42

# 3. Viết direction.md, storyboard.md, build.py -> sinh scene.json rồi xuất ảnh tĩnh kiểm tra
python3 videos/<slug>/build.py
node scripts/render.mjs videos/<slug>/scene.json videos/<slug>/preview.mp4 \
  --stills 2,35,120,240 --dir videos/<slug>/stills
```

### Chặng 3 — Kiểm định, Trộn âm, Render 1080p & Đóng dấu (Mốc duyệt #4)
```bash
# 1. Kiểm định tĩnh + kiểm định chữ/tương phản trong trình duyệt (mục tiêu 0 LỖI)
node scripts/validate.mjs videos/<slug>/scene.json

# 2. Trộn giọng Adam + nhạc nền procedural 3 trạng thái + SFX CC0 (-14 LUFS)
python3 scripts/sound.py videos/<slug>/scene.json videos/<slug>/vo.wav videos/<slug>/mix.wav

# 3. Render bản nháp kiểm tra nhịp nhanh (nửa phân giải)
node scripts/render.mjs videos/<slug>/scene.json videos/<slug>/draft.mp4 \
  --audio videos/<slug>/mix.wav --srt videos/<slug>/subs.srt --draft

# 4. Render bản phát hành 1920x1080 30fps (tự dùng GPU Vulkan + NVENC nếu có)
node scripts/render.mjs videos/<slug>/scene.json videos/<slug>/final.mp4 \
  --audio videos/<slug>/mix.wav --srt videos/<slug>/subs.srt --workers 2

# 5. Chấm điểm QA giữ chân, âm lượng & rào chắn YPP
python3 scripts/qa.py videos/<slug>/final.mp4 --scene videos/<slug>/scene.json

# 6. Tạo Thumbnail 3D 16:9 cho tập
python3 scripts/brand_kit.py thumb videos/<slug> --ep 01 \
  --line1 "RỪNG ĐÊM" --line2 "ĐỪNG ĐI THẲNG" --sub "CHỈ CÒN 10% PIN" \
  --set forest_camp --out videos/<slug>/thumb.jpg

# 7. Đóng dấu bằng chứng bản quyền SHA-256 (van-tay.sha256)
python3 scripts/evidence.py videos/<slug>
```

---

## 5. Lệnh tạo Brand Kit, Catalog 3D & Chạy Kiểm thử

### Xuất lại bộ nhận diện 3D & bảng trưng bày 24 ô
```bash
python3 scripts/brand_kit.py avatar --out brand/avatar-chinh.png
python3 scripts/brand_kit.py thumb brand/visual-lab --ep 01 \
  --line1 "NGÀY 03" --line2 "TẦNG 14 MẤT ĐIỆN" --sub "CHỈ CÒN 18% PIN" \
  --out brand/visual-lab/thumb-16x9-mau.jpg
python3 scripts/cinema_3d_catalog.py --out brand/visual-lab/cinema-3d-catalog.jpg
```

### Chạy toàn bộ 6 bộ kiểm thử tự động
```bash
node tests/test_engine_3d.mjs
node tests/test_engine_core.mjs
node tests/test_hud_and_captions.mjs
python3 tests/test_brain.py
python3 tests/test_infra.py
python3 tests/test_sound_and_qa.py
```

### Cập nhật mục lục bộ não sau khi sửa tài liệu `brain/`
```bash
python3 scripts/brain_index.py
```

---

## 6. Bản quyền & An toàn YPP

- Toàn bộ tài nguyên sử dụng đều sạch bản quyền thương mại (mã nguồn nguyên bản, **Three.js MIT**, **Playwright Apache-2.0**, **VieNeu-TTS Apache-2.0**, **Font OFL**, **Kenney SFX CC0**) — xem chi tiết tại [`rights/LICENSES.md`](rights/LICENSES.md).
- Các file video/âm thanh xuất bản nặng (`*.mp4`, `*.wav`, `.render-cache/`, `.voice-cache/`) được loại trừ khỏi Git trong `.gitignore` và đối chiếu bằng mã băm trong `van-tay.sha256`.
