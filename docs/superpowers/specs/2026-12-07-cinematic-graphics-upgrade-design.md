# Thiết kế Nâng cấp Đồ họa Điện ảnh — Anh Áo Vàng Sinh Tồn (Phương án B: Cinematic Graphic Novel)

- **Ngày:** 2026-12-07
- **Phạm vi:** Đại tu toàn diện mỹ thuật của Survival Engine (`engine/`) và đồng bộ lại Brand Kit (`brand/avatar-chinh.png`, thumbnail mẫu, `survival-catalog.jpg`).
- **Trạng thái:** Bản thiết kế chờ chủ dự án duyệt (trước khi lập kế hoạch triển khai).

---

## 1. Mục tiêu & Lý do (Intent & Why)

Bộ máy dựng hình hiện tại ở Đợt 1A đã chạy ổn định, đúng bảng màu Hybrid 1+3 và có HUD/Radar rõ ràng, nhưng kết quả trên `brand/visual-lab/survival-catalog.jpg` vẫn mang cảm giác **hoạt hình vector phẳng** thay vì **phim hoạt hình điện ảnh**:
- Nhân vật còn thô khối hình học, mặt thiếu cấu trúc 3/4 và không ăn ánh sáng môi trường.
- Bề mặt bối cảnh phẳng, thiếu chất liệu đời thực, thiếu bóng góc tường (Ambient Occlusion) và thiếu tiền cảnh tách lớp.
- Camera mới zoom/pan phẳng nguyên tấm, chưa có Parallax đa lớp, chưa có độ sâu trường ảnh (DOF) khi quay cận và thiếu ánh sáng vật lý (God rays, hắt sáng tường/sàn, halation, giọt mưa bắn).

**Đích đến:** Nâng toàn bộ hình ảnh của kênh lên chuẩn **Cinematic Graphic Novel** (gần cảm giác ánh sáng & khí quyển của *Firewatch*, *Oxenfree* và truyện tranh/anime điện ảnh cel-shaded) ngay trước khi sản xuất tập Pilot đầu tiên, mà vẫn giữ 100% dựng hình tất định bằng Canvas2D thuần.

---

## 2. Mục tiêu, Không nằm trong phạm vi & Điều cấm (Goals / Non-Goals / Anti-Goals)

### Mục tiêu (Goals)
1. **Đại tu nhân vật Anh Áo Vàng (`engine/elements/hero_aovang.js`):** Tỷ lệ ~6 đầu chuẩn graphic novel, dáng áo parka có vai xuôi, cổ dựng, mũ trùm có chiều sâu, nếp gấp vải, balo có dây đai/khóa cài, bàn tay cầm đồ rõ ngón, khuôn mặt 3/4 có sống mũi/xương hàm/2 mắt chuẩn phối cảnh/tóc tách lọn bay nhẹ, và **ăn ánh sáng động theo bối cảnh** (ambient tint + bounce light + cast shadow + rim light).
2. **Bối cảnh bản địa VN có chất liệu & chiều sâu (`engine/look/textures.js` + `engine/look/world/survival_sets.js`):** Vân bề mặt thủ tục cache bằng offscreen canvas (bê tông ẩm, tường ố mưa, sàn gạch ướt, kính đọng nước, bề mặt inox), bóng góc tường AO, chi tiết đời thực VN (cục nóng điều hòa, dây điện chằng chịt, ống nước, tủ chữa cháy, mái tôn, cửa sổ cao ốc xa sáng/tối lác đác), và **nét nền hòa màu (color-held lineart)** để chủ thể bật nổi khỏi hậu cảnh.
3. **Chiều sâu ống kính điện ảnh (`engine/core/render.js`):** Hệ thống **Parallax 3 lớp (`far` / `mid` / `fg`)**, tiền cảnh tối mờ sát ống kính (khung cửa, lan can, cột, tán lá, cạnh kệ siêu thị) và **DOF làm mờ nền nhẹ** cho cảnh cận `closeup_face` hoặc shot có khai báo `dof`.
4. **Ánh sáng vật lý & Hậu kỳ màu phim (`engine/look/atmosphere.js`):** Đèn pin có quầng dội tường/sàn, tia nắng xuyên không gian (God rays), chớp bão tất định, mưa bắn bọt trên mặt sàn/nước, đốm lửa bay, halation quanh nguồn sáng (EXIT, đèn pin, lửa trại) và tách tông nóng–lạnh (cinematic split-toning).
5. **Đồng bộ Đạo cụ & Brand Kit (`engine/elements/survival_props.js`, `scripts/brand_kit.py`, `scripts/survival_catalog.py`):** Nâng chất liệu/bóng tiếp đất cho cả 8 đạo cụ sinh tồn; xuất lại `brand/avatar-chinh.png`, `brand/visual-lab/thumb-16x9-mau.jpg`, `brand/visual-lab/thumb-9x16-mau.jpg` và `brand/visual-lab/survival-catalog.jpg`.

### Không nằm trong phạm vi (Non-Goals)
- Không thay đổi bố cục, logic dữ liệu hay vùng an toàn Shorts của HUD/Radar/Thẻ A-B (`engine/overlays/survival_hud.js`, `engine/overlays/text.js`). Chỉ được phép tinh chỉnh siêu nhẹ độ tách nền nếu cần, không phá test HUD.
- Không thêm WebGL2 shader, không dùng ảnh raster ngoài hay AI tạo video/ảnh theo credit.
- Không sửa `scripts/sound.py`, `scripts/voice.py`, `scripts/qa.py` hay `brain/rules/invariants.md`.

### Điều cấm (Anti-Goals)
- **Không bít đen / đục màu:** Mảng tối đêm vẫn giữ sắc xanh đá phiến có chi tiết (`#060C12`–`#182A38`), tuyệt đối giữ trần `grain <= 0.045`, `vignette <= 0.52`, và độ chênh sáng Ngày vs Đêm (`rooftop_storm(day)` so với `corridor_blackout(night)`) vẫn đạt `>= 35` để không vi phạm Invariant #5 và test hiện có.
- **Không làm mờ nhạt 3 mỏ neo IP:** Dù có ánh sáng hắt từ bối cảnh, người xem vẫn nhận ra ngay áo parka vàng nghệ (`#E5A319`/`#FFD562`), balo xanh rêu (`#2D4034`) và cuộn thảm cam đất (`#C8502C`), kể cả ở kích thước thumbnail nhỏ `168×94`.
- **Không phá tính tất định & tốc độ render CPU:** Cấm dùng `Math.random()`; mọi texture thủ tục phải được cache 1 lần trên offscreen canvas, tuyệt đối không tạo `ImageData` lặp từng frame.
- **Không phá tương thích ngược `scene.json`:** Toàn bộ scene cũ (không khai báo `dof`, `fg`, `light`, `godRays`…) phải chạy trơn tru và đẹp hơn tự động với cấu hình mặc định thông minh.

---

## 3. Ràng buộc Kỹ thuật & Hợp đồng Hiện hữu

- **Cô lập 100%:** Toàn bộ mã nằm trong `/home/thanh2323/duanmoi`.
- **Hợp đồng kiểm tra tĩnh (`scripts/lib/scene.mjs`):** Giữ nguyên đăng ký top-level `E.hero_aovang`, `E.prop`, `PROP.*` (8 loại), `BG_SET.*` (7 bối cảnh) và `O.*` để `checkScene()` và `validate.mjs` nhận diện chính xác.
- **Hợp đồng kiểm định trình duyệt (`engine/core/lint.js`):** Không dùng `c.fillText` trong bối cảnh (`BG_SET`) — tiếp tục vẽ chữ kiến trúc (`EXIT`, `14`, `B2`, biển hiệu) bằng đường vector để không gây báo lỗi giả cho bộ lint phụ đề/HUD.
- **Hợp đồng kiểm thử bắt buộc vượt qua:**
  - `node tests/test_engine_core.mjs`
  - `node tests/test_world_and_hero.mjs` (đủ ma trận 216 tổ hợp 6 pose × 6 expr × 6 hold, beam on/off, 7 `BG_SET` ở 16:9 & 9:16, 8 `PROP`, byte-identical determinism)
  - `node tests/test_hud_and_captions.mjs`
  - `python3 tests/test_brain.py`, `python3 tests/test_infra.py`, `python3 tests/test_sound_and_qa.py`
  - Bổ sung kiểm thử cho các tính năng đồ họa mới (Parallax 3 lớp, cache texture tất định, bounce lighting theo bối cảnh, DOF cận cảnh, 0 lỗi lint trên catalog & brand kit).

---

## 4. Các phương án đã cân nhắc (Approaches)

1. **Phương án A — Chỉ nâng Ánh sáng, Chất liệu & Parallax (giữ dáng nhân vật cũ):** Làm nhanh, ít chạm code, nhưng tạo sự lệch đẳng cấp rõ rệt giữa bối cảnh giàu chi tiết và nhân vật khối đơn giản.
2. **Phương án B — Đại tu toàn diện chuẩn Cinematic Graphic Novel trên Canvas2D thuần *(Chủ dự án đã chọn)*:** Nâng đồng bộ cả nhân vật, đạo cụ, 7 bối cảnh 3 lớp Parallax, ánh sáng vật lý và hậu kỳ màu phim với offscreen texture cache. Đạt bước nhảy chất lượng điện ảnh lớn nhất mà vẫn giữ tốc độ CPU/GPU nhanh và tính tất định tuyệt đối theo pixel.
3. **Phương án C — WebGL2 Post-Processing Shader 2.5D:** Hiệu ứng quang học thật nhất nhưng dễ chậm gấp 3–5 lần khi `render.mjs` rơi về CPU fallback và dễ sai lệch pixel giữa các môi trường headless.

---

## 5. Thiết kế Kiến trúc Chi tiết (Phương án B)

### 5.1. `engine/look/textures.js` (Module mới — Kho chất liệu thủ tục có Cache)
Cung cấp các pattern/tile offscreen canvas tạo một lần duy nhất bằng PRNG tất định `rng(hash(...))` và lưu trong `Map`:
- `getConcretePattern(variant)` (`'night' | 'day' | 'dusk' | 'b2'`): vân bê tông/vữa tường + vết ố nước mưa loang dọc mềm, dùng vẽ phủ ở `globalAlpha` thấp (`0.10–0.20`).
- `getWetFloorPattern(variant)`: vân gạch/nhựa đường ẩm nhẹ có gợn phản sáng tinh tế.
- `getRainGlassOverlay(seed)`: lớp giọt nước đọng & vệt nước trượt dọc kính cho cửa sổ bão.
- `getOrganicFogTile(seed)`: tile mây/sương hữu cơ mềm dùng cho khói, sương đêm và mây *Firewatch*.
- Export thêm `clearTextureCache()` phục vụ kiểm thử nếu cần; tuyệt đối không chạy vòng lặp pixel mới trên từng frame.

### 5.2. `engine/core/render.js` (Pipeline Parallax 3 lớp + DOF cận cảnh)
Mở rộng `renderShot(sh, t)` theo đúng thứ tự điện ảnh nhưng giữ tương thích 100% với `BG_SET`:
- Thêm registry `BG_LAYERS` trong `engine/core/ctx.js` (mỗi bối cảnh có thể cung cấp `{ far, mid, fg }`, đồng thời vẫn đăng ký `BG_SET.<name>` để gọi đầy đủ 3 lớp khi cần gọi trực tiếp từ test/props).
- **Áp dụng Parallax khi máy quay dịch chuyển (`cam.x`, `cam.y`, `cam.zoom`, `cam.rot`):**
  - **Lớp Far (`0.48×` pan, zoom dịu `lerp(1, cam.zoom, 0.72)`):** Bầu trời, mây, đường chân trời, tòa nhà xa, dãy núi rừng.
  - **Lớp Mid (`1.0×` cam đầy đủ):** Kiến trúc chính (tường, sàn, cửa, kệ, sân thượng), bóng góc tường AO, `drawShotAtmosphere` (spill, godRays, beam, dust, mist), và toàn bộ World Elements `E.*` (nhân vật, đạo cụ).
  - **Lớp Foreground (`1.32×` pan, zoom `lerp(1, cam.zoom, 1.12)`):** Khung tiền cảnh tối/mờ tạo độ sâu ống kính (cạnh tường, khung cửa, cột hầm B2, tán cây rừng, đầu kệ siêu thị, lan can sân thượng). Bật mặc định khi `bg.fg !== false` (tự động tắt trên `cutaway_plan` để giữ sạch sơ đồ).
- **DOF cận cảnh (Optional Optical Backdrop Blur):**
  - Kích hoạt khi `sh.dof` được cấu hình (vd `{ blur: 4.5 }`) HOẶC tự động kích hoạt ở mức nhẹ (`blur: 3.5 * K`) khi trong `sh.els` có `hero_aovang` với `pose === 'closeup_face'` và `sh.dof !== false`.
  - Cơ chế: vẽ Lớp Far + Lớp Mid nền (không gồm `E.*`) vào buffer offscreen riêng (`bgCanvas`), vẽ lại lên canvas chính với `c.filter = 'blur(...px)'` (rồi reset ngay `c.filter = 'none'`), sau đó vẽ sắc nét `E.*`, ánh sáng cận và Lớp Foreground lên trên. Giữ 100% tất định trong Chromium.

### 5.3. `engine/look/atmosphere.js` (Ánh sáng vật lý, Thời tiết & Màu phim)
Giữ nguyên 6 hàm export cũ và nâng cấp chất lượng + thêm helper mới:
- **Nâng cấp `drawFlashlightBeam`:** Thêm lõi tia sáng hội tụ + tia tán xạ mềm + tùy chọn **vệt sáng dội ở cuối tia** (`splash`, tạo cảm giác đèn chiếu trúng tường/cửa) và vệt chói ngang mảnh kiểu ống kính điện ảnh ở đầu đèn.
- **Nâng cấp `drawRain`:** Thêm lớp mưa xa/gần có độ mờ khác nhau và tùy chọn `splashes` (các vòng gợn & tia nước nhỏ bắn tung tất định tại độ cao sàn/mặt nước `splashY`).
- **Thêm các hàm ánh sáng/khí quyển mới (export đầy đủ trên `window.ENGINE.atmo`):**
  - `drawGodRays(opts)`: dải tia nắng xiên xuyên khí quyển cho cảnh `day`/`dusk` (trời *Firewatch*) và luồng ánh sáng xuyên cửa sổ cao cho cảnh trong nhà.
  - `drawLightningFlash(tl, opts)`: chớp bão tất định theo chu kỳ bất đối xứng (ví dụ loé kép nhanh ở một vài nhịp trong cảnh bão), chỉ sáng nhẹ nền cửa sổ/bầu trời để tăng kịch tính mà không gây chớp gắt quá mức.
  - `drawHalation(x, y, r, color, alpha)`: quầng loe sáng màng phim (halation) bao quanh đèn EXIT `#2DD4BF`, đầu đèn pin `#FFE88A`, lửa trại `#FF8A3D`, đèn cảnh báo `#EF4444`.
  - `drawAmbientOcclusion(x0, y0, x1, y1, depth, alpha)`: đổ bóng mềm tiếp xúc dọc chân tường, góc trần và dưới gầm vật thể.
  - `drawEmbers(x, y, w, h, tl, opts)`: tàn lửa trôi lên cho `forest_camp` hoặc hạt ẩm lơ lửng cho `night`/`freeze`.
- **Nâng cấp `applyAtmospherePostFX`:**
  - Giữ cứng trần bất biến: `grain <= 0.045`, `vig <= 0.52`.
  - Thêm **Cinematic Split-Toning** nhẹ theo `T.time` (phủ `soft-light` biên độ thấp `0.06–0.09`: kéo vùng tối sang xanh điện ảnh `#0B2236` và nâng nhẹ vùng sáng ấm `#FBD38D` / `#FFE8B3`), giúp mọi khung hình hòa màu như được chỉnh màu DaVinci Resolve nhẹ.

### 5.4. `engine/elements/hero_aovang.js` (Đại tu Nhân vật chuẩn Graphic Novel)
Giữ nguyên 100% chữ ký tham số `E.hero_aovang` (`pose` 6 loại, `expr` 6 loại, `hold` 6 loại, `facing`, `beam`, `actionAt`, `blinkAt`, `rimColor`), bổ sung tùy chọn mở rộng `light` (tự động suy ra từ `T.time`, `hold`, `beam` nếu không truyền).
- **Giải phẫu & Phom dáng (~6 đầu):**
  - **Thân áo parka (`#E5A319` / `#FFD562` / `#B97B0C`):** Dựng bằng đường cong Bezier có vai xuôi tự nhiên, cổ áo dựng kín gió có mặt trong tối màu, mũ trùm nhiều lớp gập sau gáy, nẹp che khóa kéo, túi ngực + túi hông có nắp đổ bóng, đường gấp vải động theo tư thế cúi/bước đi và vạt áo rung nhẹ theo gió.
  - **Tay & Bàn tay:** Không vẽ bằng 1 nét thẳng `lineCap='round'`; vẽ từng khối bắp tay – nếp khuỷu – cổ tay bo chun – bàn tay có ngón cái & khối ngón nắm chặt đúng từng món đồ (`flashlight`, `radio`, `water`, `tool`, `map`).
  - **Quần & Giày boot:** Ống quần chiến thuật có nếp gấp đầu gối, túi hộp đùi bên hông và giày boot có mũi bo, dây buộc, đế rãnh rõ.
  - **Balo xanh rêu (`#2D4034`) & Cuộn thảm cam đất (`#C8502C`):** Nâng chi tiết nắp gập trên, dây đai nén ngang, khóa cài kim loại tối, túi lưới hông, đầu cuộn thảm có vòng xoắn nhiều lớp và bóng tiếp xúc giữa balo với lưng áo.
- **Khuôn mặt 3/4 Graphic Novel:**
  - Đường viền mặt có trán, hốc mắt, sống mũi, gò má và góc xương hàm rõ nét (không còn hình trứng).
  - **Phối cảnh 2 mắt 3/4:** Mắt gần sắc nét có mi trên đậm, tròng mắt nâu tối + đốm bắt sáng; mắt xa thu hẹp nhẹ khuất sau sống mũi đúng giải phẫu 3/4 (tránh cảm giác "1 mắt").
  - **Mái tóc đen xanh navy (`#121B26`):** Tách thành các lọn mái và tóc gáy có lớp highlight xanh lam trầm + viền sáng ngược `rimCol` sắc nét; lọn tóc mái lay nhẹ theo gió ở cảnh ngoài trời/bão.
  - **6 biểu cảm giàu sắc thái:** Giữ đủ `focused`, `tense`, `sweat`, `shock`, `relieved`, `determined` nhưng tinh tế hơn (thêm nếp nhăn gian mày, độ mở con ngươi, bóng dưới mí khi căng thẳng, giọt mồ hôi trong suốt có phản sáng, miệng mở có chiều sâu ở `shock`).
- **Ánh sáng động bám trên nhân vật (Scene-Aware Shading):**
  - **Bóng tiếp đất + bóng đổ hướng nguồn sáng:** Bóng mềm dưới gót giày + bóng đổ nghiêng mảnh theo hướng ánh sáng chính.
  - **Bounce light (ánh hắt ngược):**
    - Khi cầm `flashlight` đang bật vào `night`/`dusk`: phủ lớp ánh vàng ấm `#FFE88A` (chế độ `screen` / `soft-light` đã clip trong hình nhân vật) hắt từ phía tay cầm đèn ngược lên cằm, gò má, cổ áo và mặt trước parka.
    - Khi ở bối cảnh `night` có nguồn phụ (vd `light.bounceColor` hoặc mặc định xanh lạnh `#7DD3FC` / EXIT `#2DD4BF`): ánh nhẹ dọc viền trước/sau để nhân vật "nằm trong không gian" thay vì bị dán lên nền.
    - Khi ở bối cảnh `day` / `dusk`: bóng đổ chéo rõ ranh giới cel-shading + mảng sáng vàng nắng *Firewatch* trên vai/trán/ngực.
- **Cận cảnh (`closeup_face`) & Toàn cảnh (`wide_silhouette`):**
  - `closeup_face`: Bố cục chuẩn điện ảnh (vai, cổ áo dựng, quai balo, khuôn mặt chi tiết cao, có chiều sâu nếp áo và ánh đèn hắt rõ rệt trên da mặt).
  - `wide_silhouette`: Tỷ lệ thanh thoát, vẫn giữ rõ 3 mỏ neo màu và viền sáng ngược sắc lẹm nổi bật giữa bối cảnh rộng.

### 5.5. `engine/look/world/survival_sets.js` (Nâng cấp cả 7 Bối cảnh sang 3 Lớp Điện ảnh)
Áp dụng thống nhất trên toàn bộ 7 bối cảnh:
- **Nét nền hòa màu (Color-Held Lineart):** Kiến trúc nền dùng đường viền mảnh hơn nhân vật (`1.8–2.8 * K`) với tông đậm cùng họ màu nền (thay vì đen đặc `#091017` dày 4px) để tạo độ sâu không khí và nhường độ tương phản cao nhất cho Anh Áo Vàng.
- **Chi tiết điện ảnh theo từng set:**
  1. **`corridor_blackout`:** Tường bê tông phủ texture ẩm + bóng góc trần/sàn AO; hộp đèn tuýp tắt trên trần + đường ống kỹ thuật + hộp cứu hỏa đỏ mờ bên tường; cửa sổ bão có kính đọng mưa, chớp bão nhẹ phía xa và lớp nhà cao tầng có độ sâu; khe cầu thang hé mở tỏa hơi sáng ấm tương phản đèn EXIT `#2DD4BF` có halation + vệt phản chiếu sàn gạch ướt; tiền cảnh (`fg`) khung tường/cửa tối mờ hai rìa.
  2. **`basement_b2`:** Cột bê tông có vân xước + sọc phản quang vàng-đen bám bụi; hệ thống ống cứu hỏa đỏ & máng cáp trần nhà; bóng dáng 2–3 xe hơi đỗ chìm trong sương hầm với viền kính phản sáng; đèn khẩn cấp đỏ/vàng có halation + vũng nước đọng phản chiếu dưới sàn; tiền cảnh (`fg`) cạnh cột bê tông tối mờ.
  3. **`supermarket_dark`:** Dãy kệ siêu thị sâu nhiều lớp có hình bóng hộp/chai lọ đa dạng + vài món rơi vãi dưới sàn; tủ đông kính mờ tỏa hơi lạnh; biển đánh số dãy treo trần dạng vector; luồng sáng bão xiên từ cửa sổ trên cao (God rays lạnh); tiền cảnh (`fg`) góc kệ hàng/tay đẩy xe hàng mờ.
  4. **`rooftop_storm`:** Bầu trời *Firewatch* chia lớp mây mềm + mặt trời có vầng hào quang & **God rays chéo** (khi `day`/`dusk`); đường chân trời TP.HCM 3 lớp chiều sâu giảm dần tương phản theo sương mù (tòa nhà có lưới cửa sổ lác đác đèn vàng, ăng-ten, bồn nước xa); sân thượng có bề mặt bê tông nứt/vết rêu mưa, lan can sắt, bồn Inox sáng bóng có đường ống cấp nước; khi `night`/mưa có vũng nước phản chiếu và giọt mưa bắn sàn; tiền cảnh (`fg`) góc lan can/cột ăng-ten tối mờ.
  5. **`flooded_street`:** Phố nhà ống VN nhiều tầng đặc trưng với mái tôn nghiêng, khung sắt ban công, cục nóng máy lạnh, biển hộp dọc tối giản (không dùng `fillText`), cột điện & bó dây điện võng xuống; mặt nước ngập có gợn sóng động và **phản chiếu đảo ngược** hình bóng nhà phố + cột đèn; God rays mù mưa; tiền cảnh (`fg`) mép mái hiên/cột điện mờ.
  6. **`forest_camp`:** 4 lớp núi rừng thông cao nguyên mờ dần theo chiều sâu khí quyển; bầu trời sao/trăng có ánh sáng xuyên tán cây; lều chữ A xanh rêu có dây chằng, nếp vải và bóng tiếp đất; lửa trại nhiều lớp + halation cam ấm + tàn lửa bay lên (`drawEmbers`) + quầng ánh lửa hắt lên thân cây & đá xung quanh; tiền cảnh (`fg`) cành lá thông tối mờ ở hai góc trên/dưới.
  7. **`cutaway_plan`:** Sơ đồ mặt cắt chiến thuật nâng cấp độ sắc nét kiểu bản vẽ phim điệp viên/sinh tồn: lưới nền phát sáng cực nhẹ, đổ bóng chiều sâu từng phòng, ký hiệu cầu thang/thang máy/ống kỹ thuật rõ ràng, nhịp xung radar mượt (`fg` tắt mặc định).

### 5.6. `engine/elements/survival_props.js` (Nâng cấp 8 Đạo cụ đồng bộ)
Nâng cấp toàn bộ 8 `PROP.*` (`water_jugs`, `rain_tarp`, `backpack_open`, `radio_wave`, `danger_shadow`, `door_lock`, `battery_pack`, `inox_tank`):
- Thêm bóng tiếp xúc AO mềm dưới đáy mọi vật thể đặt sàn.
- Tăng độ chi tiết chất liệu: khúc xạ mực nước & vệt bóng nhựa trên `water_jugs`; nếp gấp bạt + phản chiếu bầu trời trên vũng nước của `rain_tarp`; khóa kéo/ngăn túi/mặt kính thiết bị trên `backpack_open`; chốt kim loại xước + vết va đập trên `door_lock`; viền sáng ngược rùng rợn có halation mềm trên `danger_shadow`.
- Cân chỉnh độ dày nét đạo cụ mảnh hơn viền ngoài của nhân vật (~0.75×) để giữ thứ bậc thị giác rõ ràng.

### 5.7. Đồng bộ Brand Kit & Kiểm chứng Thị giác
- Cập nhật nhẹ `scripts/survival_catalog.py` nếu cần (tận dụng các tham số mới như `fg`, `dof`, `godRays`) và chạy lại để sinh mới `brand/visual-lab/survival-catalog.jpg`.
- Chạy lại `scripts/brand_kit.py` để sinh mới `brand/avatar-chinh.png`, `brand/visual-lab/thumb-16x9-mau.jpg`, `brand/visual-lab/thumb-9x16-mau.jpg` bằng engine đã nâng cấp, bảo đảm avatar và thumbnail ăn khớp 100% với nhân vật và ánh sáng mới.
- Sau khi chủ dự án duyệt kết quả thị giác, cập nhật tài liệu tham chiếu nội bộ (`brain/rules/visual-style.md` nếu có thêm thông số mới như `dof`, `fg`, `godRays`).

---

## 6. Phần để kỹ sư triển khai tự quyết (Left to the Builder)

- Tọa độ đường cong Bezier cụ thể của từng bộ phận nhân vật, độ cong nếp gấp vải và chi tiết phụ kiến trúc trên mỗi set.
- Kích thước tile tối ưu của từng texture trong `textures.js` (mục tiêu 256×256 hoặc 512×512) miễn đảm bảo mượt và không lặp lộ liễu.
- Tinh chỉnh chi tiết hàm `brand_kit.py` (ví dụ độ dịch chuyển vị trí hero trong avatar/thumbnail nếu phom dáng ~6 đầu mới cần căn lại vài pixel cho cân bố cục).
- Tổ chức cấu trúc file kiểm thử mới cho đồ họa điện ảnh miễn giữ nguyên và vượt qua 100% toàn bộ bộ test hiện tại.
