# docs/AI — Trung tâm Bộ nhớ & Điều hướng cho Agent

> **Dành cho mọi AI Agent mới tiếp nhận dự án ViTrace:**
> Đây là nguồn chân lý duy nhất về hiện trạng, kiến trúc và quyết định kỹ thuật của dự án. Đọc thư mục này trước khi đọc code hoặc lập kế hoạch.

## 1. Thứ tự đọc nhanh (60 giây)

1. **[PROJECT_STATUS.md](./PROJECT_STATUS.md)** — Game đã làm đến đâu, test/build hiện tại, những gì đang hoạt động và những việc cần làm tiếp.
2. **[ARCHITECTURE.md](./ARCHITECTURE.md)** — Bản đồ thư mục `src/`, luồng dữ liệu trận đấu, mô hình **Vạch ở khe (`EdgeMark`)**, dịch vụ Offline/Firebase.
3. **[DECISIONS.md](./DECISIONS.md)** — Các quyết định kiến trúc (ADR-001 đến ADR-020) đã chốt, không tự ý đảo ngược.
4. **[DESIGN_RULES.md](./DESIGN_RULES.md)** — Quy tắc giao diện **ViT Cozy Monoline Doodle** (tokens, màu 4 người chơi, danh sách cấm).
5. **[../GDD.md](../GDD.md)** — Tài liệu thiết kế game gốc (luật chơi, 70 cây Bút, kinh tế Mực).

## 2. Quy trình Bắt buộc khi Làm Task Mới

1. **Trước khi sửa code:**
   - Đọc `PROJECT_STATUS.md` và `ARCHITECTURE.md` để xác định đúng file sở hữu và ranh giới (`src/engine/` phải `ZERO DOM / React / Firebase`).
   - Nếu có `graphify-out/`, chạy `graphify update .` hoặc tra cứu đồ thị thay vì đọc toàn bộ codebase.
2. **Trong khi làm:**
   - Tuân thủ nghiêm ngặt ranh giới kiến trúc trong `AGENTS.md` và quy tắc màu/UI trong `DESIGN_RULES.md`.
   - Mọi thay đổi ở `src/engine/` phải có unit test trong `tests/resolver.test.ts`.
3. **Sau khi xong task (Bắt buộc trước khi báo cáo):**
   - Chạy đủ 3 cổng: `npm test`, `npx tsc --noEmit`, `npm run build`.
   - Với thay đổi UI, kiểm tra trên trình duyệt thật (0 lỗi console).
   - **Tự động cập nhật `docs/AI/`:**
     - Cập nhật `PROJECT_STATUS.md` (mục *Đã Hoàn thành*, *Trạng thái Build/Test*, *Việc Tiếp theo*).
     - Cập nhật `ARCHITECTURE.md` nếu thêm/xóa/đổi tên file hoặc đổi luồng dữ liệu.
     - Thêm ADR mới vào `DECISIONS.md` nếu có quyết định kiến trúc hoặc thay đổi luật chơi quan trọng.
