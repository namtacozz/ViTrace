# BALANCE_REPORT_52.md — Báo cáo Cân bằng 52 Bút (40.000 Ván × 4 Bot Khó)

- **Ngày thực hiện:** `2026-11-30`
- **Cấu hình:** 4 Bot AI độ khó `hard`, mỗi ván mỗi Bot cầm ngẫu nhiên `12` bút từ bộ `52` Bút đúng cơ cấu `6 Thường / 3 Hiếm / 2 Sử thi / 1 Huyền thoại` (`STARTER_PEN = chi`).
- **Script:** `scripts/balance-20k.ts` (đa tiến trình 3 workers).

---

## 1. Tổng hợp So sánh Vòng 1 vs Vòng 2 (mỗi vòng 20.000 ván)

| Chỉ số | Vòng 1 (20.000 ván) | Vòng 2 (20.000 ván) |
|---|---|---|
| Thời gian chạy | `239.25s` | `249.82s` |
| Độ dài trung bình | `10.66` lượt | `10.75` lượt |
| Tỉ lệ Vẽ | `28.47%` | `28.42%` |
| Hết 20 lượt (T20) | `0.27%` | `0.34%` |
| Tỉ lệ Giằng Co | `29.90%` | `29.80%` |
| Tỉ lệ thắng theo góc (`S0/S1/S2/S3`) | `23.73% / 26.03% / 24.45% / 25.79%` | `24.12% / 25.41% / 25.30% / 25.17%` |

### Tỉ lệ thắng trung bình & Biên độ theo Rank

| Rank | Vòng 1 Avg (Spread) | Vòng 2 Avg (Spread) | Đánh giá |
|---|---|---|---|
| **Common (22 Bút)** | `20.10%` (`12.5% – 29.7%`, Spread `17.18%`) | `20.25%` (`13.6% – 24.2%`, Spread `10.59%`) | Rất đồng đều |
| **Rare (15 Bút)** | `18.91%` (`12.2% – 39.7%`, Spread `27.41%`) | `18.54%` (`12.0% – 36.2%`, Spread `24.25%`) | Giảm độ lệch `lo_xo` |
| **Epic (10 Bút)** | `19.47%` (`11.7% – 39.5%`, Spread `27.84%`) | `18.70%` (`12.7% – 36.9%`, Spread `24.18%`) | Giảm độ lệch `thuoc`, `hoa_ao`, `hoan_vi` |
| **Legendary (5 Bút)** | `19.01%` (`13.6% – 37.7%`, Spread `24.09%`) | `18.71%` (`13.3% – 31.2%`, Spread `17.90%`) | `cau_vong` giảm từ `37.7%` → `31.2%` |

---

## 2. Các Tinh chỉnh Cân bằng Đã Áp dụng giữa Vòng 1 → Vòng 2

1. **`thuoc` (Epic) & `lo_xo` (Rare):** Cấm đáp trực tiếp vào ô Tâm `(4,4)` (bắt buộc dừng trước Tâm hoặc bước vào Tâm bằng lượt Đi/Setup để đối thủ có 1 nhịp phản công); `lo_xo` bị chặn nếu cả 2 khe phía trước đều có tường.
2. **`hoa_ao` (Epic):** Giảm thời lượng xuyên tường từ `2` lượt xuống `1` lượt.
3. **`hoan_vi` (Epic):** Giảm tầm đổi chỗ từ `4` xuống `3` ô.
4. **`cau_vong` (Legendary):** Giữ cơ chế Setup 2 pha (`rainbow_beacon`) và giảm tầm đặt từ `4` xuống `3` ô.
5. **`thien_thach` (Legendary):** Thêm hiệu ứng làm choáng (`gluedTurns = 1`) cho đối thủ trong vùng 3×3 khi thiên thạch rơi.
6. **`neo_muc` (Rare) & `xieng_xich` (Epic):** Tăng thời lượng Neo lên `3` lượt; `xieng_xich` khóa thêm `1` lượt Đi (`gluedTurns = 1`).
7. **`min_muc` (Epic):** Tăng lực hất lùi từ `1` lên `2` ô.
8. **`but_bi` (Common):** Tăng tầm đặt từ `1` lên `2` ô; **`muc_tran` (Legendary):** tăng thời lượng lên `4` lượt.
9. **`ke` (Common) vs `muc` (Common):** Tách rõ `ke` thành **3 vạch thẳng liên tiếp** (tầm `5`, `2` lượt) và `muc` thành **2 vạch thẳng liên tiếp** (toàn map, `2` lượt).

---

## 3. Chi tiết Tỉ lệ Thắng 52 Bút ở Vòng 2 (`wins / usedMatches`)

- **Common (22):** `chi` `24.2%`, `giai_an` `23.2%`, `than` `21.1%`, `den_pin` `20.9%`, `tham_bay` `20.4%`, `gom` `19.1%`, `rao_tre` `18.4%`, `ke` `18.2%`, `muc` `18.0%`, `gio_thoi` `17.0%`, `la_chan` `16.7%`, `tay` `16.2%`, `da_quang` `16.2%`, `cua_cat` `15.7%`, `phan` `15.2%`, `but_bi` `14.8%`, `but_go` `14.5%`, `keo` `14.1%`, `bun_lay` `14.1%`, `gai_nhon` `14.1%`, `sap` `13.6%`, `but_long` `13.6%`.
- **Rare (15):** `xuyen_giay` `36.2%`, `buoc_nhay` `35.4%`, `lo_xo` `34.8%`, `cong` `24.0%`, `giay_can` `17.3%`, `mui_ten` `17.0%`, `compa` `16.1%`, `but_sat` `15.8%`, `dong_ho_cat` `14.7%`, `bay` `14.5%`, `but_xoa` `14.2%`, `bang` `13.9%`, `cat_lun` `13.2%`, `nam_cham` `13.0%`, `neo_muc` `12.0%`.
- **Epic (10):** `hoan_vi` `36.9%`, `hoa_ao` `36.0%`, `thuoc` `33.3%`, `phong_an` `17.4%`, `luoi_thep` `16.3%`, `ho_muc` `14.9%`, `xieng_xich` `14.2%`, `dai_tay` `14.2%`, `min_muc` `13.4%`, `guong` `12.7%`.
- **Legendary (5):** `cau_vong` `31.2%`, `ma_luong` `18.0%`, `thien_thach` `16.9%`, `muc_tran` `14.1%`, `sao_chep` `13.3%`.
