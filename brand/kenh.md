# Bản sắc Thương hiệu — Anh Áo Vàng Sinh Tồn

## 1. Định danh kênh
- **Tên kênh:** Anh Áo Vàng Sinh Tồn
- **Handle & Hashtag:** `@AnhAoVangSinhTon` · `#AnhAoVangSinhTon`
- **Ngôn ngữ & Thị trường:** Tiếng Việt đại chúng (14–50 tuổi), ưu tiên bối cảnh và chi tiết đời sống Việt Nam.
- **Định dạng trọng tâm (16:9 Long-form Only):** Video dài ngang `16:9` (`1920×1080`, 6–12 phút, `30 fps`). Tạm bỏ qua Shorts `9:16` để tập trung 100% chất lượng điện ảnh 3D và chiều sâu kể chuyện dài tập.

## 2. Nhân vật đại diện bất biến (Hero IP Anchors)
- **Anh Áo Vàng:** Thanh niên Việt Nam thực dụng, bình tĩnh, quan sát kỹ và hành động có tính toán; dựng 3D Stylized Vinyl Cinema có khuôn mặt biểu cảm 6 cảm xúc và ống tay `TubeGeometry` liền khối.
- **Ba mỏ neo thị giác bắt buộc trên mọi tập, avatar và thumbnail:**
  1. **Áo khoác parka vàng nghệ:** `#E5A319` (chủ đạo) / `#FFD562` (mảng sáng highlight), thanh nhấn thương hiệu `#F4B41A`.
  2. **Balo sinh tồn xanh rêu:** `#2D4034` (dây MOLLE, khóa carabiner, bi-đông kim loại).
  3. **Cuộn thảm cam đất gắn trên balo:** `#C8502C` (vân cuộn xoắn ốc).

## 3. Phong cách Mỹ thuật: 3D Stylized Cinema (Three.js WebGL2)
- **Dựng hình & Kết xuất (`mode: '3d'`):** Three.js WebGL2 (`ACESFilmicToneMapping`, `GTAOPass`, `UnrealBloomPass`, `CinemaGradeShader`), vật liệu PBR procedural (`pbr_textures.js`), mô hình *Build-Once-Per-Shot, Animate-Per-Frame*, 7 góc máy điện ảnh (`camera_rig.js`) và mặt cắt tòa nhà 3D kiểu *Fern* (`cutaway_3d`).
- **Ánh sáng & khí quyển 2 thế giới:**
  - *Đêm / Bão (`night`):* Nền xanh đá phiến sâu (`#060C12` → `#223B4D`), rim bão `#7DD3FC`, đèn pin volumetric vàng ấm `#FFE88A` kèm hạt bụi, đèn EXIT `#2DD4BF`, mưa rào 3D và phản chiếu sàn ướt.
  - *Ban ngày / Sau bão (`day`):* Bầu trời *Firewatch 3D* (`#234B6E` → `#4B869E` → `#F7D294`), rim nắng `#FFE099`, chi tiết bản địa VN (bồn Inox, ban công nhà ống, mái tôn, đường ngập).
- **HUD sinh tồn hạng nhất:** Kính mờ `rgba(7,14,22,0.78)` có thanh nhấn `#F4B41A`, Radar sơ đồ, thẻ lựa chọn A/B nằm trên dải `cinema_bars` `42px` và chú thích bám tọa độ 3D (`pin3d` / `pinName`).

## 4. Giọng kể & Trụ cột nội dung
- **Giọng đọc thương hiệu:** **`Adam`** (Nam · Miền Nam · Tự nhiên, đời thường, VieNeu-TTS v3 Turbo offline).
- **Ngôi kể:** Ngôi thứ nhất nhật ký sinh tồn (*"Ngày thứ ba, 22 giờ 15..."*), đan xen hỏi thẳng khán giả (*"Nếu là bạn, chọn A hay B?"*).
- **Tỷ lệ nội dung 60 / 40:**
  - **60% Đời thực & Thảm họa gần gũi VN:** Mất điện chung cư, ngập lụt, kẹt hầm xe/thang máy, lạc rừng, hỏa hoạn.
  - **40% Giả tưởng & Thảm họa lớn (Sạch YPP):** 30 ngày kẹt trường đại học/sân bay, thế giới đóng băng -50°C, vùng cô lập mất liên lạc.
