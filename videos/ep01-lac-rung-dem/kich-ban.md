# Kịch Bản Tập 01 (Pilot Long-form 16:9 · 3D Stylized Cinema)

- **Mã tập (slug):** `ep01-lac-rung-dem`
- **Tiêu đề chính thức:** `Đừng Đi Thẳng Khi Lạc Trong Rừng Đêm`
- **Định dạng:** `1920×1080` (16:9 Long-form, 30fps, `mode: "3d"`, `postfx.letterbox: 0.039` / `cinema_bars: 42px`, phụ đề mềm `subs.srt`)
- **Thời lượng mục tiêu:** `~6 phút 20 giây – 7 phút 00 giây` (~980 từ lời thoại giọng miền Nam **`Adam`**)
- **Trụ cột nội dung:** Đời thực & Sinh tồn thực chiến VN (60%) — Sạch YPP 100% (không máu me, không bạo lực, không từ khóa cấm).
- **Bối cảnh 3D chủ đạo:** `forest_camp` (rừng thông cao nguyên sương mù, ánh trăng, địa hình đồi FBM, lều chữ A, lửa trại + tàn lửa 3D) kèm góc quay đa dạng (`over_shoulder_push`, `dolly`, `orbit`, `handheld_tense`, `low_angle_hero`, `keys`) và `props3d` động theo từng hồi (dựng trại, nhóm lửa, chấm đỏ Radar, nhãn ghim 3D `pin3d`).

---

## Diễn biến Chỉ số HUD (`hud_panel` · mảng `stats` dùng khóa `color`)

| Mốc thời gian | Đồng hồ | Địa điểm | NƯỚC (`#38BDF8`) | PIN ĐÈN (`#F4B41A`/`#EF4444`) | THÂN NHIỆT (`#22C55E`/`#EF4444`) |
|---|---|---|---|---|---|
| Cold Open (0:00–0:30) | `19:42` | `RỪNG THÔNG CAO NGUYÊN · MẤT PHƯƠNG HƯỚNG` | `35%` | `10%` *(đỏ)* | `78%` |
| Hồi 1 · 17:10 (0:30–1:15) | `17:10` | `LỐI MÒN RỪNG THÔNG · CHIỀU TÀ` | `60%` | `24%` *(đỏ)* | `94%` |
| Hồi 1 · 18:50 (1:15–2:00) | `18:50` | `SƯỜN RỪNG TỐI · ĐỘ ẨM TĂNG CAO` | `45%` | `12%` *(đỏ)* | `82%` |
| Hồi 2 · 19:50 (2:00–3:30) | `19:50` | `GÒ ĐẤT CAO · SƯƠNG MÙ DÀY (14°C)` | `35%` | `10%` *(đỏ)* | `72%` |
| Hồi 3 · 21:05 (3:30–4:45) | `21:05` | `TRẠI TẠM TRÊN GÒ CAO · ĐÃ NHÓM LỬA` | `30%` | `9%` *(đỏ)* | `86%` *(tăng)* |
| Hồi 4 · 01:15 (4:45–5:45) | `01:15` | `RỪNG ĐÊM 11°C · TIẾNG ĐỘNG NGOÀI RÌA` | `26%` | `8%` *(đỏ)* | `84%` |
| Hồi 4 · 05:45 (5:45–6:40) | `05:45` | `BÌNH MINH CAO NGUYÊN · ĐỊNH HƯỚNG THOÁT RỪNG` | `22%` | `7%` *(đỏ)* | `90%` |

---

## Dàn Ý Chi Tiết Theo 4 Hồi

### 0:00–0:30 · COLD OPEN (Mở thẳng vào nghịch lý — Không chào hỏi)
- **Hình ảnh 3D:** `forest_camp` (chưa bật lều/lửa — rừng đêm sương dày, `cam: over_shoulder_push`). Anh Áo Vàng (`stand_alert`, `expr: tense`, `hold: flashlight`) rọi đèn pin vào một thân cây thông có vết xước vỏ quen thuộc.
- **HUD / Overlay:** `hud_panel` hiện `19:42 · PIN 10%!`; `callout` (`pin3d`) chỉ vào thân cây: `"DẤU VỎ CÂY · ĐI QUA LẦN THỨ 3"`.
- **SFX / Mood:** `tension` + gió rừng rít nhẹ + tiếng bước chân trên lá thông khô.
- **Chuyển cảnh:** `day_card` (`"2 TIẾNG TRƯỚC · 17:10 · RỪNG THÔNG CAO NGUYÊN"`) đưa khán giả về thời điểm bắt đầu lạc.

### 0:30–2:00 · HỒI 1 — Cú Sập Tối & Nghịch Lý "Đi Thẳng Hóa Đi Vòng Tròn"
- **Hình ảnh 3D:** Chuyển từ ánh hoàng hôn dịu (`dusk`, `cam: dolly`) sang sập tối nhanh dưới tán thông dày (`night`, `cam: handheld_tense`). Anh Áo Vàng (`walk_move`, `hold: map` rồi chuyển `flashlight`) kiểm tra điện thoại mất sóng.
- **Cảnh phân tích 3D (nhịp 1:15–1:50):** Góc máy bay cao từ trên nhìn xuống (`cam: orbit`, góc cao kiểu *Fern*) cho thấy quầng đèn pin nhỏ bé của Anh Áo Vàng thực chất đang uốn cong dần thành một vòng cung khép kín giữa rừng thông.
- **HUD / Overlay:** `callout` (`pin3d`): `"LỆCH BƯỚC CHÂN ~2–3% · KHÔNG CÓ MỐC XA"` → `"QUỸ ĐẠO CONG SAU 15 PHÚT"`; `inventory_popup`: `"-12% Pin đèn"`, `"Nhiệt độ rơi: 14°C"`.
- **Kiến thức thật:** Giải thích ngắn gọn thí nghiệm viện Max Planck: khi mất điểm mốc ở chân trời, não bộ bị sai lệch cảm nhận phương hướng + hai chân bước không đều tuyệt đối nên càng cố đi thẳng lại càng quay về chỗ cũ.

### 2:00–3:30 · HỒI 2 — Hai Sai Lầm Khiến Mất Sức Nhanh Nhất & NGÃ BA A/B #1
- **Hình ảnh 3D:** Cận cảnh 3/4 (`closeup_face`, `expr: sweat`) khi Anh Áo Vàng giảm cường độ đèn pin xuống nấc mờ, rồi chuyển góc máy rộng (`low_angle_hero`) thấy sương đêm hạ xuống quanh các gốc thông.
- **HUD / Overlay:**
  - `callout` (`pin3d`) ghim vào tia đèn pin: `"ĐÈN QUÁ SÁNG → CO ĐỒNG TỬ → MÙ VÙNG RÌA"`.
  - `callout` (`pin3d`) ghim vào lớp áo parka: `"MỒ HÔI HÚT NHIỆT NHANH GẤP 25 LẦN"`.
  - `callout` (`pin3d`) nguyên tắc **S.T.O.P** (Dừng lại · Suy nghĩ · Quan sát · Lập kế hoạch).
- **NGÃ BA A/B #1 (`choice_ab`, ~3:00–3:28):** Pin còn `10%`, sương bắt đầu đặc quánh, dưới thung lũng vọng lên tiếng nước suối chảy.
  - **A:** `Dừng trên gò cao dựng trại ngay` *(Giữ thân nhiệt an toàn · Tiết kiệm 350ml nước tới sáng)*
  - **B:** `Men tiếng suối xuống thung lũng` *(Có nước uống ngay · Hứng sương lạnh & dốc trơn)*
- **SFX / Mood:** Nhịp tim trầm + tiếng suối xa + `ui_tick` khi bật thẻ `choice_ab`.

### 3:30–4:55 · HỒI 3 — Giải Mã Cái Bẫy Bờ Suối & 3 Mỏ Neo IP Cứu Mạng Qua Đêm
- **Hình ảnh 3D:** Góc máy `orbit` cao phân tích luồng không khí lạnh đổ xuống đáy thung lũng (`callout` `pin3d`: `"ĐÁY SUỐI LẠNH HƠN GÒ CAO 4–5°C"`), rồi chuyển về gò cao nơi Anh Áo Vàng (`act_use`, `hold: tool`) dựng lều chữ A (`tent_3d`), trải lớp lá thông + **cuộn thảm cam `#C8502C`**, và nhóm lửa trại (`campfire_3d` bùng sáng ấm áp với tàn lửa 3D bay lên!).
- **HUD / Overlay:**
  - `choice_ab` chốt phương án **A** (`pick: 'a'`).
  - `inventory_popup`: `"+Trại chữ A chắn gió"`, `"+Lót thảm cam cách nhiệt nền"`, `"+Lửa trại giữ ấm"`.
  - `hud_panel`: `THÂN NHIỆT` phục hồi từ `72% → 86%` (chuyển xanh `#22C55E`).
- **Kiến thức thật:** Mặt đất lạnh hút tới 70% nhiệt cơ thể (nên cuộn thảm cam + lớp lá khô cực quan trọng); chỉ xếp vòng đá khô chắn gió (không dùng đá ướt dưới suối vì đun nóng dễ nứt nổ); ngọn lửa nhỏ gọn phản xạ nhiệt vào vách lều tốt hơn đống lửa quá lớn.
- **Biến cố 2 (~4:45):** `01:15` sáng, sương dày, lửa bắt đầu liu riu — ngoài rìa bóng tối vang lên tiếng cành khô gãy gập!

### 4:55–6:35 · HỒI 4 — Tiếng Động Lúc 1 Giờ Sáng, NGÃ BA A/B #2 & Thoát Rừng Bình Minh
- **Hình ảnh 3D:** `handheld_tense` từ phía lửa trại nhìn ra rìa rừng tối (`forest_camp`, Anh Áo Vàng `crouch_hide` rồi `stand_alert`, `expr: shock` → `determined`).
- **HUD / Overlay:**
  - `sfx_text`: `"RẮC... RẮC..."` + `radar_map` hiện chấm đỏ cách 15 mét.
  - **NGÃ BA A/B #2 (`choice_ab`, ~5:05–5:30):**
    - **A:** `Dập lửa ngay để ẩn trong bóng tối` *(Giấu vị trí · Mất nguồn nhiệt & mù tầm nhìn)*
    - **B:** `Khơi lửa sáng lên & gõ nhịp kim loại` *(Xua thú hoang tự nhiên · Tốn thêm củi)*
  - Chốt **B** (`pick: 'b'`): Anh Áo Vàng thả thêm cành thông khô cho ánh lửa bừng lên, gõ đều 3 nhịp vào ca nhôm treo hông balo xanh rêu (`#2D4034`) → chấm đỏ trên `radar_map` rút xa dần vào rừng sâu.
- **Kết cảnh Bình minh (~5:50–6:35):** `day_card` (`"05:45 · BÌNH MINH CAO NGUYÊN"`), ánh sáng chuyển ấm dịu (`dusk`/`day` xuyên tán thông), Anh Áo Vàng (`lookout_radio`, `expr: relieved`) đứng trên mỏm cao xác định hướng mặt trời mọc và đường cắt thung lũng dẫn ra đường lớn.
- **Chốt tương tác:** Nhắc lại 3 nguyên tắc vàng + đặt câu hỏi bình luận A/B + câu chốt thương hiệu Anh Áo Vàng.
