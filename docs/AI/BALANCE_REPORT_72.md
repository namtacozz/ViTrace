# Báo cáo Cân bằng 72 Cây Bút (ViTrace)

## 1. Cấu hình Mô phỏng
- **Script:** `npx tsx scripts/balance-20k.ts 4000 0`
- **Số ván:** 4.000 ván (4 Bot Khó, mỗi Bot cầm bộ bài 12 bút ngẫu nhiên chuẩn tỷ lệ `6 Thường / 3 Hiếm / 2 Sử Thi / 1 Huyền Thoại`).
- **Thông số tổng quan:**
  - `AvgTurns`: 10.81 lượt/ván
  - `Draw%`: 33.20%
  - `T20%`: 0.38%
  - `TugOfWar%`: 26.22%
  - **Cân bằng 4 góc (Seats):** S0 = 23.63%, S1 = 25.45%, S2 = 24.75%, S3 = 26.17%

## 2. Tinh chỉnh đã thực hiện sau vòng 1 -> vòng 2
1. **`ke` (Bút Kẻ):** Sửa `bot.ts` cho phép đặt tối đa 8/9 vạch khi toàn hàng/cột chạm Luật Lối Thoát -> tăng từ `0% (0 lần)` lên `16.7% (932 lần)`.
2. **`cau_vong` (Bút Cầu Vồng):** Giảm tầm từ 3 -> 2 -> tỷ lệ thắng khi dùng giảm từ `39.3%` xuống `25.0%` (Spread Huyền Thoại giảm từ `27.03%` xuống `11.73%`).
3. **`cong` (Bút Cổng):** Tăng thời gian tồn tại từ 5 -> 7 lượt (vẫn giữ 2 lượt mở cổng) -> tăng từ `13.2%` lên `16.4%`.
4. **`but_gay` (Bút Gãy):** Chặn đi chéo xuyên góc tường khi cả 2 đường vuông góc đều bị khóa -> giảm từ `38.1%` xuống `36.0%`.
5. **`hao_quang` (Bút Hào Quang):** Bổ sung 1 lượt miễn nhiễm (`immune`) cho bản thân khi kéo đối thủ -> tăng từ `8.7%` lên `9.7%`.

## 3. Kết quả Theo Độ Hiếm (4.000 ván)
- **Thường (28 bút):** Avg = 19.90% | Min = 9.66% (`hao_quang`) | Max = 36.05% (`but_gay`) | Spread = 26.39%
- **Hiếm (23 bút):** Avg = 17.94% | Min = 10.00% (`tai_xiu`) | Max = 37.23% (`lo_xo`) | Spread = 27.23%
- **Sử Thi (15 bút):** Avg = 17.44% | Min = 10.69% (`luoi_thep`) | Max = 38.76% (`hoan_vi`) | Spread = 28.07%
- **Huyền Thoại (6 bút):** Avg = 16.90% | Min = 13.27% (`sao_chep`) | Max = 25.00% (`cau_vong`) | Spread = 11.73%
