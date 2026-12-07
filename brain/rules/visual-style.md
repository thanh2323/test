> Dùng khi: thiết kế mỹ thuật, viết `direction.md`, `props.js`, `build.py` hoặc chỉnh `engine/`.

# Luật Mỹ Thuật: 3D Stylized Cinema (16:9 Long-form · Three.js WebGL2)

- **Ảnh & Video kiểm chuẩn 3D:** `brand/visual-lab/cinema-3d-catalog.jpg`, `brand/visual-lab/thumb-16x9-mau.jpg`, `brand/visual-lab/demo-3d-motion.mp4`.

## 1. Nhân vật 3D Anh Áo Vàng (`engine/3d/hero_aovang_3d.js`)
- **Hình khối Stylized Vinyl Cinema & 3 mỏ neo IP bất biến:**
  - Áo khoác parka vàng nghệ `#E5A319` / `#FFD562` (cổ đứng có dây rút, nẹp khóa kéo, túi ngực & túi hông), ống tay `TubeGeometry` liền khối bằng parallel transport không xoắn mép, cổ tay bo chun khớp ngón nắm đạo cụ.
  - Balo sinh tồn xanh rêu `#2D4034` có 4 dải MOLLE, móc carabiner kim loại và bi-đông bên hông; cuộn thảm cam đất `#C8502C` họa tiết xoắn ốc gắn đỉnh balo.
  - Khuôn mặt stylized `512×512` cached (chỉ vẽ lại khi đổi biểu cảm hoặc chớp mắt `blinkAt`) kèm sống mũi điêu khắc, chân mày 3D và giọt mồ hôi vật lý (`sweat` / `shock`).
- **Bộ diễn xuất chuẩn:**
  - *6 tư thế (`pose`):* `stand_alert`, `walk_move`, `crouch_hide`, `act_use`, `lookout_radio`, `closeup_face`.
  - *6 biểu cảm (`expr`):* `focused`, `tense`, `sweat`, `shock`, `relieved`, `determined` (+ `actionAt`).
  - *6 vật cầm tay (`hold`):* `flashlight` (kèm `SpotLight` đổ bóng + nón volumetric + hạt bụi 3D), `radio`, `water`, `tool`, `map`, `none`.
  - *Lưu ý ghi đè vị trí:* Khi tùy chỉnh `hero3d` trên các set có `defaultHero`, luôn khai báo tường minh cả `x, y, z` cùng `pos`.

## 2. Pipeline WebGL2, Ánh sáng 2 Thế giới & Máy quay 3D
- **Kết xuất (`engine/3d/renderer3d.js`):** Khai báo `"mode": "3d"` ở root scene (hoặc từng shot). Chạy theo mô hình *Build-Once-Per-Shot, Animate-Per-Frame*, chia sẻ kết cấu PBR procedural (`pbr_textures.js`, `userData.shared = true`), chuỗi hậu kỳ `RenderPass → GTAOPass → UnrealBloomPass (threshold >= 1.12) → CinemaGradeShader → OutputPass`.
- **Ánh sáng 2 thế giới:**
  - *Đêm / Bão (`night`):* Nền đá phiến sâu `#060C12` → `#223B4D`, rim bão `#7DD3FC`, đèn pin vàng ấm `#FFE88A`, đèn EXIT `#2DD4BF`, cảnh báo `#EF4444`, mưa 3D, sấm chớp tất định (`deterministicLightning`) và sàn ướt phản chiếu.
  - *Ban ngày / Chiều (`day` | `dusk`):* Vòm trời *Firewatch 3D* (`#234B6E` → `#4B869E` → `#F7D294`), rim nắng `#FFE099`, tia sáng volumetric (`godRays`) và chi tiết bản địa VN.
- **7 chế độ máy quay (`camera_rig.js`):** `still`, `over_shoulder_push`, `dolly`, `orbit`, `handheld_tense`, `low_angle_hero`, `keys`.
- **Giới hạn hậu kỳ bất biến:** `grain <= 0.045` (trần `0.05`), `vig <= 0.52`, `letterbox: 0.039` (hoặc tắt `letterbox: 0` khi dùng `cinema_bars` `42px` / xuất Avatar & Thumbnail).

## 3. Kho 7 Bối cảnh 3D VN, Đạo cụ 3D & Overlay 16:9
- **7 bối cảnh trong `engine/3d/sets/`:** `corridor_blackout`, `rooftop_storm`, `cutaway_3d` (mặt cắt chung cư kiểu *Fern* 4 tầng + hầm B2 + tuyến A/B phát sáng), `basement_b2`, `supermarket_dark`, `flooded_street`, `forest_camp`.
- **12 đạo cụ `PROP_3D.*` (`props_3d.js`):** `inox_tank_3d`, `rain_tarp_3d`, `water_jugs_3d`, `ac_unit_3d`, `fire_cabinet_3d`, `apartment_door_vn`, `car_3d`, `street_pole_vn`, `campfire_3d`, `tent_3d`, `danger_shadow_3d`, `survival_crate_3d`.
- **HUD kính mờ & Chú thích `pin3d` (`16:9`):** Nền `rgba(7,14,22,0.78)` có thanh nhấn `#F4B41A`; `callout` hỗ trợ `pinName` / `pin3d` tự chiếu tọa độ 3D (`_project3D`) bám theo chuyển động máy quay; `choice_ab` nằm gọn trên dải `cinema_bars` `42px`.
