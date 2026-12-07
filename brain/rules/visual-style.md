> Dùng khi: thiết kế mỹ thuật, viết `direction.md`, `props.js`, `build.py` hoặc chỉnh `engine/`.

# Luật Mỹ Thuật: Atmospheric Graphic Survival (Hybrid 1+3)

- **Ảnh tham chiếu chuẩn:** Cảnh Đêm `docs/superpowers/specs/ref/hybrid-1-3-dem.png`; Cảnh Ban ngày `docs/superpowers/specs/ref/hybrid-1-3-ngay.png`.

## 1. Nhân vật thương hiệu Anh Áo Vàng (`hero_aovang.js`)
- **Tỷ lệ & Nét:** Nhân vật 2D cel-shaded ~5,5–6 đầu; nét viền comic tối `#091017` (`4–5px` đường bao ngoài, `2,5–3,5px` chi tiết mặt/nếp gấp ở chuẩn 1920px theo hệ số `K`); tô 2–3 mảng sáng–trung–tối tách bạch (không gradient bệt); mặt 3/4 rõ mắt/chân mày/mồ hôi ở cả toàn cảnh lẫn cận cảnh.
- **Ba mỏ neo IP bất biến:** Parka vàng nghệ `#E5A319` / `#FFD562`, balo xanh rêu `#2D4034`, cuộn thảm cam đất `#C8502C`.
- **Viền sáng ngược động (`rimColor`, `2,5–3px`):** Bám nguồn sáng của bối cảnh hiện tại.
- **Bộ diễn xuất chuẩn:**
  - *6 tư thế (`pose`):* `stand_alert`, `walk_move`, `crouch_hide`, `act_use`, `closeup_face`, `wide_silhouette`.
  - *6 biểu cảm (`expr`):* `focused`, `tense`, `sweat`, `shock`, `relieved`, `determined` (+ chớp mắt tự nhiên & `actionAt`).
  - *Vật cầm tay (`held`):* `flashlight`, `radio`, `water`, `tool`, `map`, `none`.

## 2. Hai thế giới ánh sáng (`bg.time`: `night` | `day` | `dusk`)
- **Đêm / Bão (`night`):** Nền xanh đá phiến sâu `#060C12` → `#223B4D`, rim `#7DD3FC`, luồng đèn pin vàng ấm `#FFE88A` có hạt bụi bay, đèn EXIT `#2DD4BF`, cảnh báo `#EF4444`, mưa xiên & phản chiếu sàn ướt.
- **Ban ngày / Sau bão (`day`):** Bầu trời *Firewatch* `#234B6E` → `#4B869E` → `#F7D294`, rim `#FFE099`, chiều sâu đa lớp & chi tiết bản địa VN (bồn Inox, ban công chung cư, mái tôn, đường ngập).
- **Hậu kỳ dịu:** Grain 35mm `alpha <= 0.045` (trần `0.05`); vignette `<= 0.52` (tuyệt đối không bít đen).

## 3. Kho bối cảnh & HUD kính mờ
- **7 set trong `survival_sets.js`:** Đêm/trong nhà (`corridor_blackout`, `basement_b2`, `supermarket_dark`), Ngày/ngoài trời (`rooftop_storm`, `flooded_street`, `forest_camp`), Chiến thuật (`cutaway_plan`). Tập có đạo cụ riêng bổ sung qua `videos/<tập>/props.js`.
- **HUD kính mờ:** Nền `rgba(7,14,22,0.76)`, viền mảnh có thanh nhấn vàng `#F4B41A` bên trái, thanh chỉ số bo góc phát sáng nhẹ.
