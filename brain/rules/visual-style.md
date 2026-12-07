> Dùng khi: thiết kế mỹ thuật, viết `direction.md`, `props.js`, `build.py` hoặc chỉnh `engine/`.

# Luật Mỹ Thuật: Atmospheric Graphic Survival (Hybrid 1+3 · Cinematic Graphic Novel)

- **Ảnh tham chiếu chuẩn:** Cảnh Đêm `docs/superpowers/specs/ref/hybrid-1-3-dem.png`; Cảnh Ban ngày `docs/superpowers/specs/ref/hybrid-1-3-ngay.png`.

## 1. Nhân vật thương hiệu Anh Áo Vàng (`hero_aovang.js`)
- **Tỷ lệ & Nét:** Nhân vật 2D cel-shaded ~5,5–6 đầu; nét viền comic tối `#091017` (`4–5px` đường bao ngoài, `2,5–3,5px` chi tiết mặt/nếp gấp ở chuẩn 1920px theo hệ số `K`); tô 2–3 mảng sáng–trung–tối tách bạch; mặt 3/4 rõ mắt/chân mày/mồ hôi ở cả toàn cảnh lẫn cận cảnh.
- **Ba mỏ neo IP bất biến:** Parka vàng nghệ `#E5A319` / `#FFD562`, balo xanh rêu `#2D4034`, cuộn thảm cam đất `#C8502C`.
- **Viền sáng ngược & Ánh sáng phản xạ động (`rimColor`, `e.light`):** Viền rim `2,5–3px` bám nguồn sáng cảnh; `hero_aovang.js` tự suy dẫn ánh sáng hắt mặt trước theo `bg.time` và đèn pin, có thể tinh chỉnh qua `e.light: { bounceColor, bounceStrength, ambientTint, shadowDir }`.
- **Bộ diễn xuất chuẩn:**
  - *6 tư thế (`pose`):* `stand_alert`, `walk_move`, `crouch_hide`, `act_use`, `closeup_face`, `wide_silhouette`.
  - *6 biểu cảm (`expr`):* `focused`, `tense`, `sweat`, `shock`, `relieved`, `determined` (+ chớp mắt tự nhiên & `actionAt`).
  - *Vật cầm tay (`held`):* `flashlight`, `radio`, `water`, `tool`, `map`, `none`.

## 2. Thế giới ánh sáng, Khí quyển & Độ sâu (`bg.time`, `sh.atmo`, `sh.dof`)
- **Đêm / Bão (`night`):** Nền xanh đá phiến sâu `#060C12` → `#223B4D`, rim `#7DD3FC`, luồng đèn pin vàng ấm `#FFE88A` có hạt bụi & halation, đèn EXIT `#2DD4BF`, cảnh báo `#EF4444`, mưa xiên & phản chiếu sàn ướt.
- **Ban ngày / Chiều (`day` | `dusk`):** Bầu trời *Firewatch* `#234B6E` → `#4B869E` → `#F7D294`, rim `#FFE099`, chi tiết bản địa VN (bồn Inox, ban công chung cư, mái tôn, đường ngập).
- **Nét nền hòa màu & Parallax 3 lớp (`BG_LAYERS`, `bg.fg`):** Kiến trúc hậu/trung cảnh dùng nét hòa màu theo tông cảnh (`ARCHITECTURAL_INKS`) để giữ mực `#091017` làm nổi nhân vật; tách 3 mặt phẳng chuyển động (`far` `0.48×`, `mid` `1.0×`, `fg` `1.32×`) kèm vân bề mặt procedural (`textures.js`) và bóng tiếp xúc mềm AO. Đặt `bg.fg: false` để tắt lớp tiền cảnh ở từng shot.
- **Tự động xóa phông cận cảnh (`sh.dof`):** Khi shot có `hero_aovang` tư thế `closeup_face` đang hiện, `render.js` tự làm mờ hậu cảnh + lớp khí quyển (`3.5 * K` px), giữ nhân vật & HUD sắc nét; ghi đè bằng `sh.dof: false` hoặc `sh.dof: { blur: 0..14 }`.
- **Trợ lực khí quyển & Hậu kỳ (`sh.atmo`, `postfx`):** Hỗ trợ `atmo.godRays` (tia nắng/trăng), `atmo.lightning` (chớp sét đồng bộ), `atmo.embers` (tàn lửa/bào tử bay), `drawHalation` và split-toning phim (`postfx.grade`, tắt bằng `grade: false`). Giữ `grain <= 0.045` (trần `0.05`) và `vig <= 0.52`.

## 3. Kho bối cảnh & HUD kính mờ
- **7 set trong `survival_sets.js`:** Đêm/trong nhà (`corridor_blackout`, `basement_b2`, `supermarket_dark`), Ngày/ngoài trời (`rooftop_storm`, `flooded_street`, `forest_camp`), Chiến thuật (`cutaway_plan`). Tập có đạo cụ riêng bổ sung qua `videos/<tập>/props.js`.
- **HUD kính mờ:** Nền `rgba(7,14,22,0.76)`, viền mảnh có thanh nhấn vàng `#F4B41A` bên trái, thanh chỉ số bo góc phát sáng nhẹ.
