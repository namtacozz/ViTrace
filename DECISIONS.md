# DECISIONS.md — Nhật ký Quyết định Kiến trúc (ADR)

> Ghi lại các quyết định kỹ thuật quan trọng để tránh các phiên Agent sau vô tình đảo ngược hoặc lặp lại sai lầm cũ.

---

## ADR-001: Kiến trúc Frontend & Đồ họa Cozy Monoline Doodle
- **Ngày:** `2026-11-29`
- **Trạng thái:** Accepted
- **Bối cảnh:** Game lưới 9×9 theo lượt, cần nét mực đều tay, hỗ trợ 3 theme (`light`, `dark`, `dark-obsidian`) và hiển thị sắc nét trên cả mobile và desktop.
- **Quyết định:** Dùng React + Vite + TypeScript + SVG/CSS Grid + CSS Variables theo `f:\AppMaking\ViT\COZYDESIGN.md`.
- **Đánh đổi / Hệ quả:** Rất dễ đổi theme, sắc nét ở mọi DPI, kiểm soát tốt accessibility; hạn chế hiệu ứng hạt 3D nặng (không cần thiết cho game chiến thuật 2D).

## ADR-002: Đồng bộ Multiplayer Host-Authoritative + Offline/Bot Mode
- **Ngày:** `2026-11-29`
- **Trạng thái:** Accepted
- **Bối cảnh:** Cần chạy miễn phí trên Firebase Spark plan (không dùng Cloud Functions trả phí) nhưng vẫn có thể chơi ngay khi chưa cấu hình Firebase.
- **Quyết định:** Dùng Firebase Firestore/RTDB theo mô hình Host-authoritative (chủ phòng chạy deterministic resolver), kèm `.env.example` và chế độ Offline/Bot AI + Pass & Play chạy ngay trên trình duyệt.
- **Đánh đổi / Hệ quả:** Triển khai miễn phí, test được ngay không cần mạng; mức chống gian lận phụ thuộc vào độ tin cậy của chủ phòng (phù hợp phạm vi MVP chơi với bạn bè).

## ADR-003: Các Quy tắc Giao thoa Luật Chơi (Edge Cases)
- **Ngày:** `2026-11-29`
- **Trạng thái:** Accepted
- **Bối cảnh:** GDD có một số điểm giao thoa giữa 4 tầng Vẽ, Bẫy, Cổng và Ô Tâm.
- **Quyết định:**
  1. Bút **Gôm**: nét bị đẩy ra ngoài biên hoặc làm vi phạm Luật Lối Thoát sẽ bị xóa; đẩy đè nét khác sẽ ghi đè.
  2. **Ô Tâm (4,4)** & **Vẽ đè**: Cấm vẽ Tường/Keo/Bẫy/Cổng lên ô Tâm. Nét mới được phép ghi đè nét cũ.
  3. **Dịch chuyển Tầng 3** (Thước, Lò Xo, Cầu Vồng, Hoán Vị): Đáp xuống ô có hiệu ứng hoặc ô Tâm sẽ kích hoạt ngay.
  4. **Bút Cổng**: Mỗi người chơi tối đa 1 cặp Cổng trên sân (vẽ cặp mới xóa cặp cũ); bước vào Cổng dịch chuyển sang Cổng kia của chính cặp đó.
  5. **Bút Bẫy**: Đẩy lùi 3 ô theo đường đi ngắn nhất (BFS tránh Tường) về góc xuất phát của nạn nhân.
- **Đánh đổi / Hệ quả:** Bộ giải luật tất định 100%, không mơ hồ khi cài đặt và kiểm thử.
