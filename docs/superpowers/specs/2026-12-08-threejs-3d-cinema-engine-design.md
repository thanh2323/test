# Thiết kế Động cơ Điện ảnh 3D Stylized Cinema (Three.js · 16:9 Long-form) — Anh Áo Vàng Sinh Tồn

- **Ngày:** 2026-12-08
- **Phạm vi:** Chuyển đổi hệ thống dựng hình chính sang **Three.js WebGL2 3D Stylized Cinema** (phong cách *Fern* / *Hoog* / *Little Nightmares* / *Firewatch* 3D) mật độ chi tiết cao, chuyên biệt cho **Video dài ngang 16:9 (`1920×1080`, 6–12 phút)** — bỏ hoàn toàn luồng video Shorts 9:16.
- **Trạng thái:** Bản thiết kế chờ chủ dự án duyệt (đã kiểm chứng kỹ thuật & thị giác qua 3D Spike trên NVIDIA GTX 960M Vulkan).

---

## 1. Mục tiêu & Lý do (Intent & Why)

Sau khi kiểm chứng bản nâng cấp Canvas2D ở đợt trước và thử nghiệm 3 khung hình 3D Spike (`brand/visual-lab/spike-3d/spike-3d-{corridor,rooftop,diorama}.jpg`), hai sự thật đã được xác nhận:
1. **Canvas2D vẽ tay có trần thẩm mỹ cứng:** Hình khối phẳng 2D khó đạt cảm giác điện ảnh "waoo" như các kênh kể chuyện sinh tồn/tài liệu hiện đại triệu view.
2. **Three.js 3D trên NVIDIA GTX 960M (Vulkan WebGL2) mở ra bước nhảy hoàn toàn khác:** Đổ bóng mềm thật (`PCFSoftShadowMap`), bóng tiếp xúc góc phòng (`GTAO`), vật liệu PBR nhám/ướt phản chiếu thật, đèn pin volumetric + bụi 3D, sơ đồ cắt lớp tòa nhà 3D kiểu *Fern* — chạy thuần code tất định chỉ `0.3–1.1s/khung hình` ở `1920×1080` (0 đồng AI video credit).
3. **Nâng mật độ chi tiết (High-Detail Craft):** Bản spike đầu tiên đã đúng chất điện ảnh nhưng còn ít chi tiết bề mặt/đạo cụ và khớp tay nhân vật còn đơn giản. Bản dựng chính thức cần **mật độ chi tiết cao kiểu bối cảnh sống động (lived-in Vietnamese detail)** ở cả nhân vật 3D, kiến trúc, đạo cụ và bầu trời/đô thị xa.
4. **Tập trung 100% Video dài 16:9 (Bỏ Shorts):** Chủ dự án chốt bỏ mảng Shorts dọc `9:16`, dồn toàn lực tối ưu bố cục màn ảnh rộng `16:9` (`1920×1080` + viền điện ảnh tùy chọn) cho các tập sinh tồn dài 6–12 phút.

---

## 2. Mục tiêu, Không nằm trong phạm vi & Điều cấm

### Mục tiêu (Goals)
1. **Động cơ 3D Điện ảnh thuần code (`engine/3d/`):**
   - Pipeline WebGL2 Three.js (`three` giấy phép MIT, ghi sổ đầy đủ vào `rights/LICENSES.md`) tích hợp `EffectComposer`: `RenderPass` → `GTAOPass` (bóng tiếp xúc góc tường/đồ vật) → `UnrealBloomPass` (chỉ bloom nguồn sáng HDR `threshold >= 1.12`) → `CinemaGradeShader` (tách tông nóng–lạnh filmic, vignette dịu `<= 0.48`, chromatic aberration cực nhẹ, grain 35mm `<= 0.032`, letterbox điện ảnh tùy chọn) → `OutputPass` với `ACESFilmicToneMapping`.
   - **Tích hợp liền mạch với lớp 2D HUD (`engine/overlays/`):** Đặt một `<canvas id="hud">` 2D trong suốt đè trực tiếp trên `<canvas id="c">` WebGL2 (và gộp gọn khi chụp khung hình `render.mjs`), cho phép tái sử dụng trọn bộ HUD kính mờ, Radar, Thẻ A/B, Phụ đề điện ảnh, Thẻ Ngày và bổ sung **Callout ghim tọa độ 3D (`pin3d: [x, y, z]`)** chiếu từ không gian 3D lên màn hình 2D kiểu kênh *Fern*.
2. **Nhân vật 3D Anh Áo Vàng Mật độ Chi tiết Cao (`engine/3d/hero_aovang_3d.js`):**
   - Giữ bất biến **3 mỏ neo IP**: Parka vàng nghệ `#E5A319`, Balo chiến thuật xanh rêu `#2D4034`, Cuộn thảm cam đất `#C8502C`.
   - **Khắc phục triệt để độ thô của bản spike:**
     - Ống tay liền khối cong mượt bằng `TubeGeometry` dọc đường cong 3D `CatmullRomCurve3` (không còn khớp cầu đứt đoạn ở khuỷu/vai), cổ tay bo chun, bàn tay có khối ngón nắm chặt dụng cụ.
     - Thân áo parka dựng bằng `LatheGeometry` + mảng nẹp khóa kéo, túi ngực/hông có nắp đổ bóng, dây rút cổ áo + khoen kim loại, mũ áo gập nhiều nếp sau gáy.
     - Balo 3D giàu chi tiết: dây đai MOLLE ngang, móc carabiner kim loại, bi-đông/bình nước treo hông, dây đai ngực có khóa cài, cuộn thảm có rãnh xốp + đầu xoắn + dây ràng đôi.
     - **Khuôn mặt 3D biểu cảm chuẩn stylized cinema (Chủ dự án đã chọn Kiểu 2):** Đầu 3D điêu khắc có khối hàm, sống mũi, hốc mắt và mái tóc xếp nhiều lọn bắt rim-light — kết hợp **bản đồ biểu cảm độ phân giải cao (`512×512` dynamic face texture) + chân mày 3D nghiêng/cau theo cảm xúc + giọt mồ hôi 3D trong suốt**, hỗ trợ đủ **6 biểu cảm (`focused`, `tense`, `sweat`, `shock`, `relieved`, `determined`)** và chớp mắt tự nhiên theo `tl`/`blinkAt`. Thiết kế theo thẩm mỹ *Spider-Verse / Stylized Vinyl Cinema* để biểu cảm sắc nét cho cận cảnh, Avatar và Thumbnail mà không bị cảm giác "búp bê nhựa kỳ dị".
     - **6 tư thế diễn xuất động 30fps:** `stand_alert`, `walk_move` (chu kỳ đánh tay + bước chân + nhịp nhún hông mượt theo thời gian `tl`), `crouch_hide`, `act_use`, `lookout_radio`, `closeup_face` (cận cảnh vai-đầu biểu cảm 3/4 cho cao trào, Avatar & Thumbnail) + vật cầm tay 3D (`flashlight` kèm SpotLight đổ bóng & chùm volumetric + bụi 3D, `radio` có ăng-ten & đèn LED nháy, `water`, `tool`, `map`, `none`).
3. **Kho 7 Bối cảnh 3D Việt Nam Mật độ Chi tiết Cao (`engine/3d/sets/`):**
   Mỗi bối cảnh được tách thành module riêng gọn gàng (tránh một file khổng lồ), sử dụng vật liệu PBR FBM (`pbr_textures.js`: albedo + bump + roughness + emissive maps) và chi tiết đời sống Việt Nam dày đặc:
   - **`corridor_blackout` (Hành lang chung cư tầng 14 mất điện):** Tường bê tông ẩm, sàn gạch ướt phản chiếu FBM, cửa căn hộ số `1401–1403` có cửa sắt xếp VN + tay nắm + thảm chùi chân/dép bỏ vội, bảng thông báo dán giấy cảnh báo, hộp công tơ điện & bó ống cáp trần, tủ chữa cháy có cuộn vòi đỏ sau kính, đèn tuýp tắt + mảng trần bung dây, xô nhựa đổ nước/hành lý bỏ lại, cửa sổ bão mưa xiên nhìn ra cao ốc 3D, cửa thoát hiểm hé mở lộ bậc thang bê tông + lan can + ánh đỏ rợn + bóng người + biển `EXIT` sắc nét.
   - **`rooftop_storm` (Sân thượng tầng 20 sau bão · *Firewatch* 3D):** Sàn bê tông nứt có vũng nước, tường lan can + hàng rào sắt, **tum cầu thang mái tôn sóng VN**, cục nóng điều hòa có cánh quạt & ống đồng bảo ôn, dây phơi quần áo bay nhẹ trong gió, **bồn nước Inox 3D chi tiết cao** (vành gân, nắp, ống thông hơi, van khóa PVC, khối kê chân thép, vết ố rỉ), tấm bạt xanh có nếp nhăn thật (`PlaneGeometry` dịch đỉnh 3D) đọng nước phản chiếu trời + 4 gạch đỏ + dây buộc, thùng nhựa đựng bình nước 20L/5L & bộ đàm, **đường chân trời TP.HCM 3D nhiều tầng khối** (tháp giật cấp, ban công nhô 3D, cục nóng, tháp nước, ăng-ten, mặt đường ngập lấp lánh xa phía dưới, bầu trời *Firewatch* + tia God rays chéo).
   - **`cutaway_3d` (Sơ đồ Cắt lớp Chung cư 3D Kiểu *Fern*):** Khối chung cư 4 tầng + sân thượng + hầm B2 cắt mặt tiền sạch theo thẩm mỹ mô hình kiến trúc matte của *Fern*, tường ngoài có cửa sổ lõm + ban công + ống thoát nước + ăng-ten, từng tầng có nội thất thu nhỏ (phòng ngủ, bàn, tủ lạnh, thang máy kẹt giữa giếng với cáp treo & đèn đỏ, cầu thang bộ zích-zắc có lan can & biển EXIT xanh), hầm B2 ngập nước trong suốt với xe hơi chìm + cột sọc vàng-đen + ống cứu hỏa, nhân vật Anh Áo Vàng thu nhỏ trên tầng 14, ống tuyến đường 3D phát sáng động (vàng A lên sân thượng / đỏ B xuống B2) và **nhãn 3D callout** chiếu trực tiếp vào từng khu vực.
   - **`basement_b2` (Hầm xe B2 ngập nước):** Cột bê tông sọc vàng-đen bám bẩn, biển `B2`, ống cứu hỏa đỏ + máng cáp trần, hàng xe hơi 3D đỗ chìm trong sương mù hầm với đèn báo khẩn cấp đỏ/vàng xoay phản chiếu trên sàn ngập nước, chốt kiểm soát/barie.
   - **`supermarket_dark` (Siêu thị bỏ hoang mất điện):** Dãy kệ siêu thị 3D sâu nhiều lối đi xếp đầy hộp/chai/thùng hàng nhiều kích cỡ + hàng rơi vãi dưới sàn, tủ đông kính mờ tỏa hơi lạnh, xe đẩy siêu thị 3D nằm nghiêng, biển số dãy treo trần, ánh bão xiên từ ô cửa kính cao.
   - **`flooded_street` (Phố nhà ống VN ngập lụt):** Dãy nhà ống VN 3–4 tầng có mái tôn nghiêng, chuồng cọp/lan can sắt, cục nóng điều hòa, biển hộp dọc, cột điện bê tông & bó dây điện võng 3D, mặt nước ngập phản chiếu nhà phố, xe máy/biển báo ngập nửa thân, mảnh rác trôi nhẹ.
   - **`forest_camp` (Trại rừng cao nguyên đêm):** Địa hình đồi 3D nhấp nhô có đá rêu & thân thông nhiều tầng lớp vào sương mù, lều chữ A có dây căng & nếp vải, lửa trại 3D với củi/đá quây + ánh lửa lập lòe + tàn lửa 3D bay lên, balo mở + nồi nhôm sinh tồn, ánh trăng chiếu xuyên tán thông.
4. **Hệ thống Máy quay Điện ảnh 3D (`engine/3d/camera_rig.js`):**
   - Hỗ trợ đầy đủ các chế độ máy quay 3D tất định theo `tl`: `over_shoulder_push` (lướt chậm qua vai), `dolly` (tiến/lùi dọc hành lang), `orbit` (quay mượt quanh sơ đồ `cutaway_3d` hoặc nhân vật), `handheld_tense` (rung tay căng thẳng kiểu phim tài liệu), `low_angle_hero`, `keys` (nội suy vị trí `pos` + điểm nhìn `lookAt` + `fov` theo keyframe).
5. **Đồng bộ Pipeline Render, Brand Kit & Tài liệu (16:9 Only):**
   - Nâng cấp `scripts/render.mjs` & `scripts/lib/scene.mjs` hỗ trợ mượt chế độ WebGL2 GPU (NVIDIA Vulkan + NVENC làm ưu tiên khi `--gpu auto`, vẫn hỗ trợ CPU SwiftShader khi `--gpu off`) và chụp khung hình gộp hoàn hảo `WebGL2 + HUD 2D`.
   - Thêm gói `three` vào `package.json` và khai báo đầy đủ giấy phép `MIT` vào `rights/LICENSES.md`.
   - Cập nhật `scripts/brand_kit.py` (tập trung **Avatar 800×800** + **Thumbnail 16:9 1920×1080** từ engine 3D; bỏ luồng Shorts `thumb-short` khỏi showcase mặc định) và tạo **3D Cinema Visual Showcase** (`brand/visual-lab/cinema-3d-catalog.jpg`) trưng bày toàn bộ 7 bối cảnh 3D + cận cảnh nhân vật 3D + HUD 16:9 + callout ghim 3D.
   - Cập nhật tài liệu dự án (`brand/kenh.md`, `brain/decisions.md`, `brain/roadmap.md`, `brain/rules/visual-style.md`, `brain/INDEX.md`) phản ánh quyết định **3D Stylized Cinema 16:9 Long-form Only (bỏ Shorts)** — không sửa `brain/rules/invariants.md` (giữ nguyên luật bất biến: thuần code tất định 0 đồng AI video credit, chỉ chủ dự án sửa invariants).

### Không nằm trong phạm vi (Non-Goals)
- Không làm định dạng Shorts dọc `9:16` mới, không tối ưu safe-zone Shorts cho các cảnh 3D.
- Không mua hay tải các gói mô hình `.glb`/texture có bản quyền mờ ám ngoài dự án — toàn bộ hình khối 3D và texture PBR đều được sinh tất định bằng code trong `engine/3d/`.
- Không thay đổi pipeline giọng đọc `Adam` (`voice.py`), trộn âm (`sound.py`), `qa.py`, hay `evidence.py`.

### Điều cấm (Anti-Goals)
- **Không để ánh sáng môi trường (`RoomEnvironment`) làm bạc màu/cháy sáng:** Giữ `scene.environmentIntensity` thấp có kiểm soát (`0.08–0.14` cảnh đêm/diorama, `0.22–0.28` cảnh ngày) và `bloomThreshold >= 1.12` để nhân vật và tường không bao giờ phát sáng giả.
- **Không dùng hình khối trụ/hộp trơn cho cảnh quan & nhân vật:** Mọi cảnh 3D bắt buộc có lớp chi tiết đời thực (prop storytelling, kiến trúc phụ, vật liệu PBR FBM có bump/roughness) và cánh tay nhân vật cong liền khối.
- **Không dùng `Math.random()`:** Toàn bộ cây cối, tòa nhà, hạt bụi, mưa, texture FBM đều dùng PRNG tất định `rng(hash(...))` để render lặp lại khớp chính xác từng frame.
- **Không bít đen mất chi tiết & không vỡ tốc độ render:** Cảnh đêm vẫn giữ chi tiết xanh đá phiến/bóng tiếp xúc rõ ràng; tốc độ render GPU GTX 960M mục tiêu `<= 1.2s/khung hình` ở 1080p khi render chuỗi (reuse `WebGLRenderer`, `EffectComposer`, textures & scene meshes giữa các frame trong cùng shot, tuyệt đối không dựng lại scene mỗi frame!).

---

## 3. Kiến trúc Kỹ thuật Chi tiết

### 3.1. Cấu trúc Thư mục & Mô-đun
```
engine/
  index.html                 # Hỗ trợ cả canvas WebGL2 (#c3d) + canvas 2D (#c) + importmap 'three'
  main.js                    # Khởi tạo lõi 2D + nạp engine/3d/renderer3d.js khi scene.mode === '3d' (mặc định mới cho 16:9)
  3d/
    renderer3d.js            # Quản lý WebGLRenderer, EffectComposer (RenderPass + GTAOPass + UnrealBloomPass + CinemaGradeShader + OutputPass), cache Scene theo shotId, projectToScreen() cho 3D HUD pins
    pbr_textures.js          # Bộ sinh texture PBR FBM có cache (concrete, wetTile, brushedMetal, fabricBump, rainGlass, cityFacade, exitSign, stencils, hazardStripes, corrugatedIron, bark/moss)
    materials_and_fx.js      # Volumetric Fresnel light cone shader, Firewatch sky dome shader, 3D dust motes, 3D rain, 3D embers, lightning flash controller
    hero_aovang_3d.js        # Nhân vật Anh Áo Vàng 3D chi tiết cao (TubeGeometry sleeves, sculpted hair/hood, MOLLE pack + coiled bedroll, 6 animated poses, 6 held props)
    props_3d.js              # Thư viện đạo cụ 3D chi tiết cao tái sử dụng across sets (inoxTank3D, rainTarp3D, waterJugs3D, acUnit3D, fireCabinet3D, apartmentDoorVN, car3D, streetPoleVN, campfire3D, tent3D)
    camera_rig.js            # 6 chế độ camera 3D tất định (still, over_shoulder_push, dolly, orbit, handheld_tense, keys)
    sets/
      index.js               # Registry SET_3D (7 bối cảnh 3D)
      corridor_blackout.js   # Hành lang tầng 14 mật độ chi tiết cao
      rooftop_storm.js       # Sân thượng tầng 20 Firewatch 3D + đô thị TP.HCM chi tiết
      cutaway_3d.js          # Sơ đồ cắt lớp tòa nhà 3D kiểu Fern + đường dẫn động + điểm ghim pin3d
      basement_b2.js         # Hầm xe B2 ngập nước + xe hơi 3D + đèn xoay khẩn cấp
      supermarket_dark.js    # Siêu thị mất điện + kệ hàng 3D + tủ đông + xe đẩy
      flooded_street.js      # Phố nhà ống VN ngập lụt + mái tôn + dây điện + phản chiếu nước
      forest_camp.js         # Trại rừng cao nguyên + địa hình 3D + lửa trại & tàn lửa
```

### 3.2. Thiết kế Hiệu năng & Tái sử dụng theo Shot (Quan trọng cho Video dài 6–12 phút!)
Khác với bản spike dựng lại toàn bộ `THREE.Scene` cho mỗi lần gọi, `renderer3d.js` áp dụng kiến trúc **Build-Once-Per-Shot, Animate-Per-Frame**:
- Mỗi shot `sh` dựng `THREE.Scene` + meshes + materials **đúng 1 lần** khi chuyển sang shot mới (và tái sử dụng toàn bộ `CanvasTexture` PBR từ cache toàn cục `pbr_textures.js`).
- Mỗi frame (`t` tăng `1/30s`) chỉ gọi `shotRig.update(t, tl)` để cập nhật:
  - Ma trận camera 3D (`camera_rig.js`)
  - Khung xương/cử động nhân vật (`heroRig.update(tl)`: nhịp thở, bước đi, góc quét đèn pin, nhấp nháy LED bộ đàm)
  - Hạt mưa 3D, hạt bụi 3D, tàn lửa bay, gợn sóng mặt nước, nhịp sáng đèn EXIT/đèn khẩn cấp/chớp bão
  - Sau đó chạy `composer.render()` (~`15–45ms/frame` trên GTX 960M sau khi scene đã nạp sẵn -> nhanh gấp **20–30 lần** so với dựng lại scene!).
- Dọn dẹp gọn GPU geometry/render targets khi đổi shot để VRAM (4GB trên GTX 960M) không bao giờ bị rò rỉ khi render video dài 10 phút (~18.000 frame).

### 3.3. Gộp lớp 3D WebGL2 + 2D HUD & Callout Ghim 3D (`pin3d`)
- Canvas `#c3d` (WebGL2) vẽ khung cảnh 3D đầy đủ post-processing.
- Canvas `#c` (2D, chính là canvas mà `scripts/render.mjs` xuất ra JPEG/PNG!) vẽ nền từ `c.drawImage(glCanvas, 0, 0, W, H)` rồi vẽ đè toàn bộ lớp Overlay `O.*` (`hud_panel`, `radar_map`, `choice_ab`, `subtitle_cinema`, `day_card`, `callout`, `sfx_text`, `inventory_popup`) ở độ sắc nét 2D hoàn hảo!
- **Tính năng `pin3d` cho `O.callout`:** Khi một element `callout` trong `scene.json` khai báo `pin3d: [x, y, z]` (hoặc `pinName: 'rooftop_a' | 'floor_14' | 'basement_b2'` do bối cảnh `SET_3D` cung cấp), `renderer3d.js` chiếu tọa độ 3D đó qua `vec.project(camera)` ra tọa độ màn hình `(tx, ty)` theo từng frame để đường dẫn callout bám dính chính xác vào tầng/đồ vật khi camera 3D xoay hoặc lướt — giống hệt phong cách đồ họa tài liệu của *Fern*!
- Vì khung hình cuối cùng được tổng hợp vào đúng `<canvas id="c">` quen thuộc, toàn bộ `scripts/render.mjs`, `engine/core/lint.js` và bộ kiểm định tương phản chữ tiếp tục hoạt động mà gần như không cần đổi hợp đồng chụp ảnh!

### 3.4. Hợp đồng `scene.json` cho 3D 16:9 (Tương thích ngược `qa.py`, `sound.py` & `props.js` theo tập)
- **Giữ nguyên tương thích tuyệt đối với `scripts/qa.py` và `scripts/sound.py` *(Quyết định kỹ thuật mặc định)*:**
  - Dùng trực tiếp khóa chuẩn `sh.cam` cho các chế độ máy quay 3D (`over_shoulder_push`, `dolly`, `orbit`, `handheld_tense`, `low_angle_hero`, `keys`, `still` — đồng thời chấp nhận `sh.cam3d` làm bí danh nếu cần) để `qa.py` (`compute_static_gaps`) nhận diện chuyển động máy quay 3D mà **không cần sửa `qa.py`**.
  - `O.hud_panel` giữ nguyên lược đồ chuẩn `time` + `stats` (`water`, `battery`, `stamina`) để `survival_hud.js` và `sound.py` (`collect_sfx_events`) hoạt động 100% nguyên bản.
- **Đặt đạo cụ 3D theo từng shot & mở rộng theo tập *(Quyết định kỹ thuật mặc định)*:**
  - Expose công khai `window.ENGINE.SET_3D` và `window.ENGINE.PROP_3D` để mỗi tập có thể bổ sung bối cảnh hoặc đạo cụ 3D riêng trong `videos/<slug>/props.js`.
  - Hỗ trợ trường tùy chọn `sh.props3d: [{ kind, pos: [x,y,z], rotY, scale, ... }]` để đặt/bật/tắt/diễn hoạt đạo cụ 3D theo từng shot (bên cạnh kho đạo cụ mặc định đã bài trí sẵn trong 7 `SET_3D`), được dọn dẹp sạch trong cơ chế *Build-Once-Per-Shot*.
- **Đồng bộ thanh điện ảnh `postfx.letterbox` với vùng an toàn HUD 16:9 *(Quyết định kỹ thuật mặc định)*:**
  - Đơn vị `postfx.letterbox` là tỷ lệ chiều cao mỗi thanh trên/dưới; giá trị mặc định là `0.039` (`42px` trên/dưới ở 1080p — khớp chính xác với chiều cao `42px` của `O.cinema_bars` và khoảng đệm `54px` của `O.choice_ab` & `O.subtitle_cinema`). Khi shot có khai báo `O.cinema_bars`, `postfx.letterbox` tự động về `0` để tránh vẽ chồng 2 lớp và đảm bảo HUD/phụ đề không bao giờ chạm vạch đen.

```json
{
  "mode": "3d",
  "width": 1920,
  "height": 1080,
  "fps": 30,
  "theme": "night",
  "shots": [
    {
      "start": 0,
      "end": 6.0,
      "trans": "fade",
      "bg": { "set": "corridor_blackout", "time": "night", "rain": true, "lightning": true },
      "cam": { "mode": "over_shoulder_push", "speed": 0.18 },
      "hero3d": { "x": -0.78, "z": 1.58, "rotY": 2.78, "pose": "stand_alert", "expr": "sweat", "hold": "flashlight", "beam": true },
      "props3d": [
        { "kind": "danger_shadow_3d", "pos": [0.84, 0, -6.85], "scale": 1.0 }
      ],
      "postfx": { "letterbox": 0.039, "vig": 0.42, "grain": 0.022, "bloom": 0.32 },
      "els": [
        { "type": "hud_panel", "day": 3, "time": "22:15", "location": "CHUNG CƯ TẦNG 14 · MẤT ĐIỆN", "stats": [{ "label": "NƯỚC", "val": 34, "tone": "cyan" }, { "label": "PIN ĐÈN", "val": 18, "tone": "red" }, { "label": "THỂ LỰC", "val": 72, "tone": "green" }] },
        { "type": "choice_ab", "a": { "title": "Lên sân thượng hứng mưa", "sub": "An toàn hơn · Tốn 30% thể lực" }, "b": { "title": "Xuống hầm B2 tìm nước", "sub": "Đủ 5 ngày · Phải qua cầu thang tối" } }
      ]
    }
  ]
}
```
- Khi `scene.mode` không phải `'3d'` (các test 2D cũ), engine tự động chạy nhánh 2D cũ bình thường — **0 hồi quy**!
- Trong `scripts/lib/scene.mjs`: chấp nhận `mode: '3d'`, `cam3d`, `hero3d`, `props3d`, `pin3d`, và validate `bg.set` theo `SET_3D` cùng `props3d[].kind` theo `PROP_3D` khi `scene.mode === '3d'`.

### 3.5. Nâng cấp `scripts/render.mjs` cho WebGL2 GPU + Fallbacks
- Trong `scripts/render.mjs` và `scripts/lib/scene.mjs`:
  - Khi render `--stills` cho scene `mode: '3d'`, tự động bật `launchBrowser(true)` (Vulkan GTX 960M) nếu GPU khả dụng, fallback mượt về CPU SwiftShader nếu không.
  - Phục vụ `node_modules/three/` qua HTTP server nội bộ của `scene.mjs` (đã phục vụ mọi file trong `ROOT`) với `importmap` trong `engine/index.html`.
  - Ghi nhận `three` (MIT) trong `rights/LICENSES.md` và cập nhật `tests/test_infra.py` nếu cần.

---

## 4. Các phương án đã cân nhắc (Approaches)

1. **Tiếp tục tinh chỉnh Canvas2D:** Bị chặn bởi trần thẩm mỹ hình học 2D, dù thêm hiệu ứng vẫn mang cảm giác hoạt hình Flash phẳng — đã loại sau khi kiểm chứng thực tế.
2. **2.5D Tranh minh họa tĩnh + Parallax:** Đẹp nhanh nhưng cần nới luật thuần code và tạo bộ ảnh minh họa cho từng tập.
3. **Three.js 3D Stylized Cinema thuần code 16:9 Long-form *(Chủ dự án đã chọn & xác nhận qua Spike)*:** Thuần code 100%, 0 đồng credit AI, chạy phần cứng trên GTX 960M (~`0.3–1.1s` frame đầu, ~`20–45ms` frame tiếp theo), đạt chất điện ảnh kiểu *Fern / Little Nightmares / Firewatch 3D*, nay bổ sung mật độ chi tiết cao cho nhân vật và cả 7 bối cảnh VN.

---

## 5. Tiêu chuẩn Kiểm chứng & Đầu ra Bàn giao

1. **Bộ kiểm thử tự động mới (`tests/test_engine_3d.mjs`):**
   - Kiểm chứng WebGL2 khởi tạo sạch không lỗi console/shader trên cả 7 `SET_3D` ở `1920×1080`.
   - Kiểm chứng tất cả 6 tư thế & 6 đạo cụ cầm tay của `hero_aovang_3d.js`, chuyển động khác biệt giữa `t = 0.0` và `t = 1.5` (chứng minh animation 30fps chạy thật), và tính tất định lặp lại trên cùng `t`.
   - Kiểm chứng `camera_rig.js` thay đổi góc nhìn mượt across `t`, và `pin3d` chiếu chính xác tọa độ 3D lên callout 2D với `0` lỗi `lintScene`.
   - Kiểm chứng tốc độ frame tiếp theo trong cùng shot (Build-Once-Per-Shot cache) và `0` `Math.random(` trong toàn bộ `engine/3d/`.
   - Giữ xanh toàn bộ các bộ test hiện có (`test_brain.py`, `test_infra.py`, `test_sound_and_qa.py`, `test_hud_and_captions.mjs`, `test_engine_core.mjs`).
2. **Đầu ra thị giác bắt buộc soi duyệt thực tế bằng mắt:**
   - `brand/visual-lab/cinema-3d-catalog.jpg`: Bảng trưng bày độ phân giải cao gồm **tất cả 7 bối cảnh 3D mật độ chi tiết cao** + cận cảnh nhân vật Anh Áo Vàng 3D + bố cục 16:9 HUD/Choice A-B/3D Callout Pins (kiểm định `0` lỗi lint).
   - `brand/avatar-chinh.png` (800×800) & `brand/visual-lab/thumb-16x9-mau.jpg` (1920×1080) được dựng mới hoàn toàn bằng động cơ 3D điện ảnh.
   - 1 clip thử nghiệm ngắn (~5 giây 30fps `brand/visual-lab/demo-3d-motion.mp4`) chứng minh chuyển động camera 3D dolly/orbit, đèn pin quét + bụi bay + mưa 3D chạy mượt thực tế trên dây chuyền `render.mjs`.
3. **Đồng bộ Tài liệu Chiến lược (Long-form 16:9 Only):**
   - Cập nhật `brand/kenh.md`, `brain/decisions.md`, `brain/roadmap.md`, `brain/rules/visual-style.md`, `rights/LICENSES.md`, và chạy `python3 scripts/brain_index.py`.

---

## 6. Phần để kỹ sư triển khai tự quyết (Left to the Builder)

- Thông số tọa độ chi tiết từng món nội thất/đạo cụ phụ trong mỗi file `engine/3d/sets/*.js` miễn mật độ chi tiết đạt chuẩn "lived-in Vietnamese cinema" và qua kiểm tra hình ảnh thực tế.
- Độ phân giải chi tiết từng procedural `CanvasTexture` (`512×512` vs `1024×1024`) để cân bằng độ sắc nét với bộ nhớ 4GB VRAM trên GTX 960M.
- Cấu trúc chi tiết các animation curve của `hero_aovang_3d.js` và các điểm neo `pinName` mặc định của từng `SET_3D`.
