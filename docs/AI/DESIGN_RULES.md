# DESIGN_RULES.md — Quy chuẩn Đồ họa ViT Cozy Monoline Doodle cho ViTrace

> Tài liệu chuẩn đầy đủ nằm tại `docs/COZYDESIGN.md`. Dưới đây là các quy tắc bắt buộc áp dụng riêng cho ViTrace.

## 1. Quy tắc Cấm (Tuyệt đối không vi phạm)
- **KHÔNG** dùng màu đen thuần `#000000`.
- **KHÔNG** dùng `box-shadow` có blur (chỉ dùng dải hai tông hoặc offset cứng `0 3px 0 var(--line-soft)`).
- **KHÔNG** dùng ký tự em-dash (`—`) trong bất kỳ chuỗi văn bản UI hiển thị nào.
- **KHÔNG** viết hex màu trực tiếp trong component `.tsx` — luôn dùng token từ `src/styles/tokens.css`.
- **KHÔNG** hiển thị con số đè lên ô/vạch trên bàn cờ để báo thời lượng; dùng độ mờ dần (`remainingTurns / maxTurns`) và nhịp nhấp nháy nhẹ ở lượt cuối (`.cozy-edge-expiring`).

## 2. Phân màu Ngữ nghĩa & Độ hiếm
- **Thường (Common):** Nền/badge trung tính (`.cozy-badge--common` dùng `--band` / `--line-soft`).
- **Hiếm (Rare):** Xanh trời (`.cozy-badge--rare` dùng `--sky-soft` / `--sky`).
- **Sử thi (Epic):** Cam hổ phách (`.cozy-badge--epic`, `.cozy-tier-card--epic` dùng `--epic-soft` / `--epic`).
- **Huyền thoại (Legendary):** Tím oải hương (`.cozy-badge--legendary` dùng `--lav-soft` / `--lav`) kèm viền cầu vồng gradient (`.cozy-legendary-rainbow`). Mọi hiệu ứng phát sáng (glow) đều dùng gradient hoặc Canvas, tuyệt đối không dùng `box-shadow` có blur.
- **Thông tin phụ (Tầm, Thời lượng):** Trung tính `.cozy-tag-info`.
- **Đang chọn / Hợp lệ / Trong bộ:** Xanh trà (`.cozy-card--selected` dùng `--matcha-soft` / `--matcha`).
- **Hành động chính & Ô Tâm:** Vàng mật ong (`--honey`, `--threshold`).

## 3. Nhận diện 4 Người chơi (Thân thiện mù màu)
- **P0:** Coral (`--p0-color`) + Hình tròn
- **P1:** Sky (`--p1-color`) + Hình vuông
- **P2:** Matcha (`--p2-color`) + Hình tam giác
- **P3:** Lavender (`--p3-color`) + Ngôi sao

## 4. Tương phản & Mobile
- Chữ phụ `--ink-2` và `--ink-3` đạt tương phản tối thiểu `4.5:1` trên cả 2 theme (`light` Kem Sữa, `dark-obsidian` Đá Đen).
- Mọi nút bấm tối thiểu `44px` vùng chạm; trên `<768px` dùng bố cục xếp dọc tự co giãn và modal dạng bảng trượt / toàn màn hình.
