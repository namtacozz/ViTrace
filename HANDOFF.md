# HANDOFF.md — Trạng thái Làm việc Xuyên Phiên

> Cập nhật file này ở cuối mỗi phiên làm việc dài hoặc trước khi chuyển giao cho Agent/nhánh khác.

- **Cập nhật lần cuối:** `2026-11-29`
- **Nhánh hiện tại:** `main`
- **Trạng thái Build / Test:** `CHƯA KHỞI TẠO CODE (đang ở pha khởi tạo Harness & chuẩn bị Swarm thực thi)`

## 1. Mục tiêu Hiện tại
- Khởi tạo dự án ViTrace theo `docs/GDD.md` và `f:\AppMaking\ViT\COZYDESIGN.md` bằng `/swarm`.

## 2. Đã Hoàn thành
- [x] Khảo sát `docs/GDD.md` và `f:\AppMaking\ViT\COZYDESIGN.md`.
- [x] Chốt toàn bộ đặc tả kỹ thuật, edge case luật chơi, đồ họa Cozy và mô hình Firebase/Offline.
- [x] Khởi tạo Harness (`AGENTS.md`, `HANDOFF.md`, `DECISIONS.md`, `.gitignore`).

## 3. Đang Dang dở / Chặn (Blockers)
- [ ] Chưa có `package.json` và mã nguồn `src/` — sẽ triển khai ngay qua `/swarm`.

## 4. Bước Tiếp theo (Next Actions)
1. Khởi tạo scaffold Vite + React + TypeScript + Vitest và copy logo vào `public/logo.png`.
2. Chia việc song song cho Swarm: `engine` (lõi luật + test), `design-ui` (tokens + AppShell + i18n + audio), `pages-match` (bàn cờ 9x9 + HUD + màn trận), `pages-meta` (Home, Lobby, Deck, Roll, Firebase/Offline services), và `verifier` (kiểm tra build, test, trình duyệt).

## 5. Lưu ý Ngữ cảnh Quan trọng
- Logo gốc nằm tại: `C:/Users/Vit/.gemini/antigravity/brain/70524793-6888-41ca-9329-fcab6a8e36f4/.user_uploaded/media_1795957268927_5cbfb397.png`.
- Hệ thiết kế chuẩn nằm tại: `f:\AppMaking\ViT\COZYDESIGN.md`.
- Không dùng em-dash (`—`) trong bất kỳ chuỗi UI hiển thị nào cho người dùng.
