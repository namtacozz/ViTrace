# AGENTS.md — Quy ước Kiến trúc & Ranh giới Dự án ViTrace

> File này được Antigravity tự động nạp khi mở workspace. Giữ ngắn gọn, cụ thể và luôn cập nhật khi kiến trúc thay đổi.

## 1. Tổng quan Dự án
- **Tên dự án:** ViTrace (Tranh Tâm)
- **Tech Stack:** React + Vite + TypeScript + SVG/CSS Grid + Web Audio API + Firebase (Firestore/RTDB, Host-authoritative) + Vitest
- **Mục tiêu cốt lõi:** Web game chiến thuật theo lượt 2–4 người trên lưới 9×9, đua về ô Tâm bằng 18 cây Bút, đồ họa ViT Cozy Monoline Doodle v2.1.0 (3 theme: Milk Cream, Cocoa Night, Obsidian Graphite; song ngữ Việt – Anh).

## 2. Ranh giới Kiến trúc (Bất khả xâm phạm)
- `src/engine/`: Thuần logic tất định (Deterministic Resolver, BFS Luật Lối Thoát, PRNG, Bot AI). **ZERO DOM / ZERO React / ZERO Firebase.** Phải chạy được độc lập trong Node/Vitest.
- `src/config/`: Dữ liệu cấu hình 18 Bút, kinh tế Mực, từ điển song ngữ `vi`/`en`. Không chứa logic xử lý DOM.
- `src/styles/`: Token màu sắc và component theo `f:\AppMaking\ViT\COZYDESIGN.md`. Cấm dùng màu hex trực tiếp trong component, cấm `box-shadow` có blur, cấm `#000000`, cấm em-dash (`—`) trong chuỗi UI hiển thị.
- `src/services/`: Giao tiếp Firebase (cấu hình qua `.env`, có fallback Offline/LocalStorage khi thiếu `.env`).
- **Chỉ đọc / Cấm sửa:** `docs/GDD.md` (tài liệu gốc chỉ tham chiếu).

## 3. Lệnh Chuẩn (Verification Gates)
Mọi thay đổi code bắt buộc vượt qua các cổng sau trước khi báo hoàn tất:
```bash
# Test (Deterministic Engine & 18 Pens)
npm test

# Typecheck & Build
npx tsc --noEmit
npm run build
```

## 4. Quy trình Làm việc & Bộ nhớ Dự án
- **Trước khi bắt đầu:** Đọc `HANDOFF.md` và cập nhật bản đồ AST bằng `graphify update .` (nếu có `graphify-out/`).
- **Quyết định kiến trúc lớn:** Ghi nhận vào `DECISIONS.md` (ADR ngắn gọn).
- **Cuối phiên làm việc dài:** Cập nhật `HANDOFF.md` (đã làm gì, đang dở gì, bước tiếp theo).
- **Git Safety:** Không sửa trực tiếp trên `main` với thay đổi rủi ro cao; tạo nhánh hoặc dùng `git worktree` / swarm `share` workspace.
