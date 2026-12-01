# AGENTS.md — Quy ước Kiến trúc & Bộ nhớ Dự án ViTrace

> File này được Antigravity tự động nạp khi mở workspace. Mọi agent phải đọc `docs/AI/` trước khi làm việc.

## 1. Tổng quan Dự án
- **Tên dự án:** ViTrace (Tranh Tâm)
- **Tech Stack:** React + Vite + TypeScript + SVG/CSS Grid + Web Audio API + Firebase (Firestore Host-authoritative + Offline/Local) + Vitest
- **Mục tiêu cốt lõi:** Web game chiến thuật theo lượt 2–4 người trên lưới 9×9, đua về ô Tâm bằng 70 cây Bút (Vạch ở khe `EdgeMark`), đồ họa ViT Cozy Monoline Doodle v2.1.0 (2 theme Kem Sữa & Đá Đen, song ngữ Việt – Anh).

## 2. Bộ nhớ AI & Quy trình Tự động Cập nhật (`docs/AI/`)
- **Trước khi bắt đầu bất kỳ task nào:** Đọc theo thứ tự:
  1. [docs/AI/README.md](./docs/AI/README.md)
  2. [docs/AI/PROJECT_STATUS.md](./docs/AI/PROJECT_STATUS.md)
  3. [docs/AI/ARCHITECTURE.md](./docs/AI/ARCHITECTURE.md)
  4. [docs/AI/DECISIONS.md](./docs/AI/DECISIONS.md) và [docs/AI/DESIGN_RULES.md](./docs/AI/DESIGN_RULES.md)
- **Sau khi hoàn tất task (Bắt buộc):** Tự động cập nhật `docs/AI/PROJECT_STATUS.md` (tiến độ mới, kết quả test/build, việc tiếp theo), cập nhật `docs/AI/ARCHITECTURE.md` nếu đổi cấu trúc file, và ghi thêm ADR vào `docs/AI/DECISIONS.md` nếu có quyết định kiến trúc mới.

## 3. Ranh giới Kiến trúc (Bất khả xâm phạm)
- `src/engine/` & `src/config/`: Thuần logic tất định (`EdgeMark`, BFS Luật Lối Thoát, PRNG, Bot AI). **ZERO DOM / ZERO React / ZERO Firebase.**
- `src/styles/`: Token màu sắc và component theo `docs/COZYDESIGN.md` và `docs/AI/DESIGN_RULES.md`. Cấm màu hex trực tiếp trong component, cấm `box-shadow` có blur, cấm `#000000`, cấm em-dash (`—`) trong chuỗi UI hiển thị.
- `src/services/`: Giao tiếp Firebase (cấu hình qua `.env`, có fallback Offline/LocalStorage khi thiếu `.env`).

## 4. Lệnh Chuẩn (Verification Gates)
Mọi thay đổi code bắt buộc vượt qua các cổng sau trước khi báo hoàn tất:
```bash
npm test
npx tsc --noEmit
npm run build
```

## 5. Git & Đồ thị AST
- Cập nhật bản đồ AST bằng `graphify update .` (nếu có `graphify-out/`).
- Không sửa trực tiếp trên `main` với thay đổi rủi ro cao; tạo nhánh hoặc dùng `git worktree` / swarm `share` workspace.
