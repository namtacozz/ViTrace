# PLAYTEST_SCRIPT.md — Kịch bản Thử nghiệm Kín (3–5 Người chơi thật)

> Mục tiêu: Kiểm chứng các giả định thiết kế trong `docs/GDD.md §9` với người chơi mới trước khi mở rộng Online.

---

## 1. Chuẩn bị phiên Playtest

- **Số lượng:** 3–5 người chơi (chưa từng đọc luật ViTrace trước đó).
- **Thiết bị:** Tối thiểu 2 điện thoại (mobile portrait) và 1–2 máy tính (desktop).
- **Hình thức:**
  - Nhóm A: Chơi 1 trận 2P/3P/4P với Bot bằng cách tạo phòng ở Trang chủ rồi bấm `+ Thêm Bot vào chỗ trống` trong Sảnh Chờ (có thể chọn độ khó Dễ / Thường / Khó) để làm quen.
  - Nhóm B: Chơi 1–2 trận đối kháng trực tiếp (Online Room bằng mã 5 ký tự / link mời).
- **Công cụ ghi nhận (Telemetry cục bộ):** Game tự động lưu tối đa `1000` sự kiện S6 vào `localStorage` (`vitrace_telemetry_v1`, không gửi lên server). Sau phiên chơi, mở **Cài đặt** (`SettingsModal`) → mục **Dữ liệu Playtest** → bấm **Xuất JSON** để tải tệp `vitrace-telemetry-YYYYMMDD-HHmm.json` phục vụ phân tích.

---

## 2. Nhiệm vụ của Người chơi & Điểm Quan sát

### Giai đoạn 1: Onboarding & Trang chủ (2 phút)
- **Nhiệm vụ:** Mở game lần đầu, đặt tên, chọn avatar, xem `Hướng dẫn` (tùy chọn).
- **Quan sát:**
  - Người chơi có hiểu ngay mục tiêu **"Đua về ô Tâm (4,4)"** từ bản xem trước 9×9 không?
  - Có gặp khó khăn khi tạo phòng 2P/3P/4P, thêm Bot vào ghế trống ở Sảnh Chờ, hoặc nhập mã 5 ký tự để vào phòng không?

### Giai đoạn 2: Trận đấu thực tế (5–10 phút)
- **Nhiệm vụ:** Chơi ít nhất 1 trận đầy đủ đến khi thắng/thua (hoặc hết 20 lượt).
- **Điểm cần quan sát bắt buộc:**
  1. **Tần suất chọn Vẽ vs Đi:** Người chơi bắt đầu chọn **Vẽ** từ lượt thứ mấy? Tỉ lệ lượt Vẽ có đạt ~30–40% không?
  2. **Bút bị lãng phí (Wasted Pen):** Cây Bút nào người chơi hay chọn Vẽ nhưng bị mất tác dụng (ví dụ: Vẽ nhầm chỗ không chặn được đối thủ, hoặc Bút bị hủy do hết giờ)?
  3. **Hiểu Vạch ở khe (`EdgeMark`) & Luật Lối Thoát (ADR-018):**
     - Người chơi có nhận ra Vạch nằm ở khe giữa hai ô (không chiếm cả ô) không?
     - Trên mobile, thao tác chạm khe hoặc chạm ô để chọn 4 cạnh có bị trượt tay không? Nút `Chốt` / `Chọn Lại` có nằm gọn trong màn hình mà không cần cuộn không?
     - Người chơi có phân biệt được Vạch có thời hạn (đặt tự do) với Vạch vô hạn (`Bút Sắt`, `Compa`, bị chặn nếu bịt kín mọi đường về Tâm) không?
  4. **Áp lực đồng hồ 60 giây:**
     - 60 giây có đủ để đọc Bút mới + chọn mục tiêu cho Bút phức tạp (`Mực`, `Cổng`, `Gôm`) và đổi ý bằng `Chọn Lại` không?
     - Tần suất bị auto-move do hết giờ là bao nhiêu?

### Giai đoạn 3: Hộp Bút 70 Cây & Roll Mực (3 phút)
- **Nhiệm vụ:** Vào `Gacha` mở 1–2 hộp (nếu đủ 100 Mực) và vào `Hộp Bút` (70 cây Bút: `32 Thường / 21 Hiếm / 13 Sử thi / 4 Huyền thoại`) thử đổi 1 cây Bút trong Bộ 12.
- **Quan sát:**
  - Người chơi có hiểu cơ cấu cố định `6 Thường / 3 Hiếm / 2 Sử thi / 1 Huyền thoại` không?
  - Mini-grid 5×5 và chip `Khắc chế bởi` trên thẻ Bút có giúp hiểu tầm đánh và cách khắc chế không?

---

## 3. Câu hỏi Phỏng vấn sau Trận (Debrief)

1. Khoảnh khắc nào trong trận khiến bạn thấy thú vị hoặc bất ngờ nhất?
2. Có cây Bút nào bạn cầm lên mà không hiểu nó làm gì không?
3. Đồng hồ 60 giây là vừa, quá nhanh, hay quá chậm?
4. Nếu thua vì Giằng Co (Vòng / Chấm / Gạch) ở ô Tâm hoặc hết 20 lượt, bạn thấy hợp lý hay ức chế?
5. Bạn có muốn bấm **Chơi lại** ngay sau trận không? Tại sao?
