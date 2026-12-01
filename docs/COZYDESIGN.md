---
name: ViT-Cozy-Monoline-Doodle
version: 2.1.0
description: Hệ thiết kế Cozy Monoline Doodle / Kawaii Bento cho web, app và HUD game. Có light mode (Milk Cream) và hai dark mode (Cocoa Night và Obsidian Graphite).
modes: [light, dark, dark-obsidian]

colors:
  light:
    canvas: "#FAF2E6"
    rail: "#EED7B8"
    surface-card: "#FFFDF8"
    surface-input: "#FFF9F0"
    surface-band: "#F6E7D2"
    surface-active: "#EEF7E6"
    surface-threshold: "#FFF3D6"
    surface-danger: "#FDE6E9"
    surface-info: "#E8F3FD"
    ink-primary: "#342923"
    ink-secondary: "#66554A"
    ink-muted: "#7A6658"
    ink-on-accent: "#342923"
    border: "#342923"
    border-subtle: "#CBB59B"
    focus-ring: "#7AB8E8"
    accent-honey: "#F7CA63"
    accent-honey-hover: "#FAD67F"
    accent-honey-pressed: "#E6B548"
    accent-matcha: "#7DB36B"
    accent-matcha-soft: "#BFE4B0"
    accent-sky: "#7AB8E8"
    accent-sky-soft: "#CBE6FB"
    accent-peach: "#F2A679"
    accent-peach-soft: "#FDE9DA"
    accent-coral: "#E46B7A"
    accent-coral-soft: "#F7B4BE"
    accent-lavender: "#B9A4E0"
    accent-lavender-soft: "#E6DDF7"
    mascot-butter: "#FFF9CC"
    mascot-caramel: "#D9A47B"
  dark:
    canvas: "#231A15"
    rail: "#2E221B"
    surface-card: "#33261E"
    surface-input: "#3B2D24"
    surface-band: "#3F3027"
    surface-active: "#2B3A27"
    surface-threshold: "#4A3B1E"
    surface-danger: "#4A2830"
    surface-info: "#243645"
    ink-primary: "#F6E9D6"
    ink-secondary: "#D3BFA6"
    ink-muted: "#B39E88"
    ink-on-accent: "#2A1F19"
    border: "#E9D5B8"
    border-subtle: "#5A4636"
    focus-ring: "#86BFEA"
    accent-honey: "#F2C14E"
    accent-honey-hover: "#F7CE70"
    accent-honey-pressed: "#D9A93A"
    accent-matcha: "#8FC47C"
    accent-matcha-soft: "#3E5A35"
    accent-sky: "#86BFEA"
    accent-sky-soft: "#2F4A60"
    accent-peach: "#F0A070"
    accent-peach-soft: "#5A3D2B"
    accent-coral: "#EE7C8A"
    accent-coral-soft: "#6A3540"
    accent-lavender: "#C3B0E8"
    accent-lavender-soft: "#443A5E"
    mascot-butter: "#F3E7A8"
    mascot-caramel: "#C48E66"
  dark-obsidian:
    canvas: "#181818"
    rail: "#1E1E1E"
    surface-card: "#212121"
    surface-input: "#1A1A1A"
    surface-band: "#1C1C1C"
    surface-hover: "#2A2A2A"
    surface-active: "#223125"
    surface-threshold: "#2A251B"
    surface-danger: "#352024"
    surface-info: "#1E2A34"
    ink-primary: "#E6E6E6"
    ink-secondary: "#9A9A9A"
    ink-muted: "#6E6E6E"
    ink-on-accent: "#DFC070"
    border: "#323232"
    border-active: "#454545"
    border-subtle: "#2B2B2B"
    focus-ring: "#6FA4CC"
    accent-honey: "#332C1E"
    accent-honey-hover: "#3F3624"
    accent-honey-pressed: "#2B2519"
    accent-honey-border: "#635432"
    accent-matcha: "#6CA872"
    accent-matcha-soft: "#223125"
    accent-sky: "#6FA4CC"
    accent-sky-soft: "#1E2A34"
    accent-peach: "#C98E6B"
    accent-peach-soft: "#2E241E"
    accent-coral: "#D47884"
    accent-coral-soft: "#352024"
    accent-lavender: "#A998CF"
    accent-lavender-soft: "#2A2536"
    mascot-butter: "#E8D79A"
    mascot-caramel: "#B88662"

typography:
  display: { fontFamily: "Nunito, Quicksand, Segoe UI, sans-serif", fontSize: "28px", fontWeight: 800, lineHeight: 1.2 }
  title: { fontFamily: "Nunito, Segoe UI, sans-serif", fontSize: "19px", fontWeight: 700, lineHeight: 1.3 }
  ui: { fontFamily: "Nunito, Segoe UI, sans-serif", fontSize: "13px", fontWeight: 600, lineHeight: 1.5 }
  body: { fontFamily: "Nunito, Segoe UI, sans-serif", fontSize: "15px", fontWeight: 500, lineHeight: 1.6 }
  caption: { fontFamily: "Nunito, Segoe UI, sans-serif", fontSize: "12px", fontWeight: 600, lineHeight: 1.4 }
  mono: { fontFamily: "Cascadia Mono, Consolas, monospace", fontSize: "12px", lineHeight: 1.5 }
  hud-number: { fontFamily: "Nunito, Segoe UI, sans-serif", fontSize: "20px", fontWeight: 800, fontVariantNumeric: "tabular-nums" }

radii:
  card: 18px
  tile: 14px
  button: 11px
  input: 11px
  pill: 999px
  badge: 12px
  tooltip: 10px
  modal: 22px
  hud-slot: 14px

strokes:
  card: 2.5px
  active-card: 3px
  button: 2px
  input: 2px
  divider: 2px
  icon: 2.2px
  mascot: 2.6px
  hud: 3px

spacing: { 1: 4px, 2: 8px, 3: 12px, 4: 16px, 5: 20px, 6: 24px, 8: 32px, 10: 40px, 12: 48px }

motion:
  fast: 120ms
  base: 180ms
  slow: 280ms
  ease-out: "cubic-bezier(0.22, 1, 0.36, 1)"
  ease-bounce: "cubic-bezier(0.34, 1.56, 0.64, 1)"

layout:
  rail-width: 96px
  content-max: 1200px
  grid-gap: 16px
  touch-target-min: 44px
  hud-safe-margin: 24px
---

# ViT Cozy Monoline Doodle

## 1. Tinh thần thiết kế

Giao diện giống một cuốn sổ tay vẽ tay ấm áp: giấy kem, nét mực nâu espresso đều tay, màu pastel phẳng như bút lông. Chiều sâu đến từ **độ dày nét viền** và **dải màu phẳng hai tông**, không đến từ bóng mờ.

Ba nguyên tắc cốt lõi:

1. **Một nét mực duy nhất.** Mọi viền, icon, tiêu đề dùng cùng màu `border`/`ink-primary`. Không pha thêm màu viền khác trừ `border-subtle` cho đường chia phụ.
2. **Phẳng nhưng có xúc giác.** Nút và thẻ có thể bấm "lún" bằng dịch chuyển 2px, không có bóng đổ.
3. **Mỗi màn hình một điểm nhấn.** Chỉ một thành phần dùng Honey Gold đậm (hành động chính) hoặc một mascot. Phần còn lại giữ yên tĩnh.

## 2. Vai trò màu

Luôn dùng token ngữ nghĩa, không dùng hex trực tiếp trong component.

| Vai trò | Token | Ghi chú |
|---|---|---|
| Nền chính | `canvas` | Vùng làm việc |
| Thanh điều hướng | `rail` | Rail trái 96px, cách canvas bằng nét `2.5px` |
| Thẻ, panel | `surface-card` | Luôn có viền `border` |
| Ô nhập | `surface-input` | Nhạt hơn card một bậc |
| Dải nhấn | `surface-band` | Header thẻ, hàng chẵn bảng, vùng phụ |
| Chữ chính | `ink-primary` | Tiêu đề, nhãn, icon |
| Chữ phụ | `ink-secondary` | Mô tả |
| Chữ mờ | `ink-muted` | Gợi ý, placeholder. Đã đậm hơn bản cũ để đạt tương phản AA |
| Hành động chính | `accent-honey` | Nút chính, mục đang chọn |
| Thành công / đang chạy | `accent-matcha` | Trạng thái tốt |
| Thông tin / sẵn sàng | `accent-sky` | Trung tính, hướng dẫn |
| Cảnh báo / chạm ngưỡng | `accent-peach` + `accent-honey` | Sắp đạt giới hạn |
| Lỗi / nguy hiểm | `accent-coral` | Lỗi, mất máu, xóa |
| Hiếm / đặc biệt | `accent-lavender` | Vật phẩm hiếm, premium, phép thuật |

### Trạng thái nghiệp vụ

| Trạng thái | Badge | Nền thẻ | Chữ |
|---|---|---|---|
| `Đang mở` (Running) | `accent-matcha-soft` | `surface-active` | `ink-primary` |
| `Sẵn sàng` (Ready) | `accent-sky-soft` | `surface-card` | `ink-primary` |
| `Đã chạm ngưỡng` (Threshold) | `accent-honey` / `accent-coral-soft` | `surface-threshold` | `ink-primary` |
| `Lỗi` (Error) | `accent-coral-soft` | `surface-danger` | `ink-primary` |
| `Tạm dừng` (Paused) | `surface-band` | `surface-card` | `ink-secondary` |

Không để màu là tín hiệu duy nhất. Mỗi trạng thái đi kèm icon hoặc chữ.

## 3. Light và Dark mode

Cozy hỗ trợ hai biến thể dark mode (không dùng đen thuần `#000000` hay xám xanh `#0f172a`/`#1e293b`):

- **Cocoa Night (`data-theme="dark"`)**: nền ca cao ấm `#231A15`, nét mực kem `#E9D5B8`, giữ nguyên độ dày nét để cảm giác vẽ tay không đổi; hợp game và minh họa giàu sắc ấm.
- **Obsidian Graphite (`data-theme="dark-obsidian"`)**: nền đen than trung tính `#181818`, thẻ `#212121`, viền trầm `#323232` (`#454545` khi đang chọn), nút nhấn hổ phách trầm `#332C1E` kèm chữ `#DFC070` và viền `#635432` để không gây chói mắt; ưu tiên cho ứng dụng desktop, công cụ tiện ích và màn hình làm việc dài giờ.

Quy tắc chuyển mode:

- Giữ nguyên cấu trúc, bán kính, độ dày nét. Chỉ đổi giá trị token.
- Các màu `*-soft` trong dark mode chuyển thành **tông tối bão hòa thấp**, không dùng pastel sáng trên nền tối.
- Chữ trên nút accent trong **Cocoa Night** luôn dùng `ink-on-accent` (nâu đậm) vì accent vẫn là màu sáng; còn trong **Obsidian Graphite**, chữ dùng vàng ấm dịu `#DFC070` trên nền nhấn trầm `#332C1E`.
- Mascot giảm nhẹ độ sáng (`mascot-butter` dịu hơn) để không chói.
- Tôn trọng `prefers-color-scheme`, cho phép người dùng ghi đè bằng `data-theme="light|dark|dark-obsidian"`.
- Chuyển mode bằng `transition: background-color 180ms, border-color 180ms, color 180ms`. Không animate toàn trang.

```css
:root {
  --canvas: #FAF2E6; --rail: #EED7B8; --card: #FFFDF8; --input: #FFF9F0; --band: #F6E7D2;
  --ink: #342923; --ink-2: #66554A; --ink-3: #7A6658; --on-accent: #342923;
  --line: #342923; --line-soft: #CBB59B; --focus: #7AB8E8;
  --honey: #F7CA63; --honey-hover: #FAD67F; --honey-press: #E6B548;
  --matcha: #7DB36B; --matcha-soft: #BFE4B0; --sky: #7AB8E8; --sky-soft: #CBE6FB;
  --peach: #F2A679; --peach-soft: #FDE9DA; --coral: #E46B7A; --coral-soft: #F7B4BE;
  --lav: #B9A4E0; --lav-soft: #E6DDF7;
  --active: #EEF7E6; --threshold: #FFF3D6; --danger: #FDE6E9; --info: #E8F3FD;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { /* giá trị dark bên dưới */ }
}
:root[data-theme="dark"], :root:not([data-theme="light"]).dark-auto {
  --canvas: #231A15; --rail: #2E221B; --card: #33261E; --input: #3B2D24; --band: #3F3027;
  --ink: #F6E9D6; --ink-2: #D3BFA6; --ink-3: #B39E88; --on-accent: #2A1F19;
  --line: #E9D5B8; --line-soft: #5A4636; --focus: #86BFEA;
  --honey: #F2C14E; --honey-hover: #F7CE70; --honey-press: #D9A93A;
  --matcha: #8FC47C; --matcha-soft: #3E5A35; --sky: #86BFEA; --sky-soft: #2F4A60;
  --peach: #F0A070; --peach-soft: #5A3D2B; --coral: #EE7C8A; --coral-soft: #6A3540;
  --lav: #C3B0E8; --lav-soft: #443A5E;
  --active: #2B3A27; --threshold: #4A3B1E; --danger: #4A2830; --info: #243645;
}
:root[data-theme="dark-obsidian"] {
  --canvas: #181818; --rail: #1E1E1E; --card: #212121; --input: #1A1A1A; --band: #1C1C1C;
  --hover: #2A2A2A;
  --ink: #E6E6E6; --ink-2: #9A9A9A; --ink-3: #6E6E6E; --on-accent: #DFC070;
  --line: #323232; --line-active: #454545; --line-soft: #2B2B2B; --focus: #6FA4CC;
  --honey: #332C1E; --honey-hover: #3F3624; --honey-press: #2B2519; --honey-line: #635432;
  --matcha: #6CA872; --matcha-soft: #223125; --sky: #6FA4CC; --sky-soft: #1E2A34;
  --peach: #C98E6B; --peach-soft: #2E241E; --coral: #D47884; --coral-soft: #352024;
  --lav: #A998CF; --lav-soft: #2A2536;
  --active: #223125; --threshold: #2A251B; --danger: #352024; --info: #1E2A34;
}
```

## 4. Chữ

- Họ chữ ưu tiên **Nunito** hoặc **Quicksand** (đầu chữ tròn, hợp phong cách doodle), dự phòng Segoe UI.
- Đủ dấu tiếng Việt, kiểm tra dấu chồng ở cỡ 12 đến 13px.
- Dùng sentence case cho mọi nhãn. Không viết hoa toàn bộ.
- Độ dài dòng tối đa khoảng 70 ký tự cho đoạn văn.
- Số liệu (điểm, tiền, đồng hồ) dùng `tabular-nums` để không nhảy khi đổi giá trị.
- Mono chỉ dùng cho mã, log, ID. Không dùng mono cho nhãn thông thường.

| Cấp | Cỡ / đậm | Dùng cho |
|---|---|---|
| display | 28 / 800 | Tiêu đề trang, màn hình chào, tên màn game |
| title | 19 / 700 | Tiêu đề thẻ, modal |
| body | 15 / 500 | Đoạn văn, mô tả |
| ui | 13 / 600 | Nút, nhãn, tab |
| caption | 12 / 600 | Chú thích, badge |
| hud-number | 20 / 800 | Chỉ số trong HUD |

## 5. Hình khối và nét viền

- Viền thẻ `2.5px`, thẻ đang chọn `3px`, nút `2px`, ô nhập `2px`, HUD `3px`.
- Bán kính theo tầng: modal 22 > card 18 > tile 14 = HUD slot 14 > button/input 11 > tooltip 10.
- Góc luôn tròn đều. Không trộn góc vuông và góc tròn trong một nhóm.
- Đường chia phụ dùng nét đứt ngắn `2px dashed var(--line-soft)` để gợi cảm giác vẽ tay.
- Tùy chọn: tạo rung nét nhẹ bằng SVG filter `feTurbulence` (baseFrequency 0.02, scale 1.5) chỉ ở mascot và minh họa, không áp lên chữ hoặc form.

## 6. Chiều sâu (không bóng mờ)

Không dùng `box-shadow` có blur. Ba cách tạo chiều sâu hợp lệ:

1. **Dải hai tông:** header thẻ dùng `surface-band`, thân thẻ dùng `surface-card`.
2. **Chồng nét:** `box-shadow: 0 3px 0 var(--line-soft)` (offset 0 blur, màu nâu nhạt, không phải khối đen) cho nút nổi nhẹ. Khi bấm: `translateY(2px)` và bỏ bóng.
3. **Đổi độ dày nét:** hover tăng viền từ 2.5px lên 3px, bằng cách dùng `outline` hoặc `box-shadow: 0 0 0 .5px var(--line)` để không làm nhảy layout.

## 7. Khoảng cách và lưới

- Thang 4px: 4, 8, 12, 16, 20, 24, 32, 40, 48.
- Padding thẻ 16px (nhỏ) hoặc 20px (chuẩn). Khoảng cách giữa thẻ 16px.
- **Bento grid:** lưới 12 cột, thẻ chiếm 3, 4, 6 hoặc 8 cột. Mỗi hàng có tối đa một thẻ "lớn" để tránh đơn điệu.
- Mục tiêu chạm tối thiểu 44px (mobile, game touch).

## 8. Icon và mascot

- Icon monoline, nét `2.2px`, đầu nét tròn (`stroke-linecap: round`, `stroke-linejoin: round`), lưới 24px, không tô đặc. Được phép tô nhẹ bằng `*-soft` ở một vùng nhỏ để tạo điểm nhấn.
- Mascot: thân `mascot-butter`, chi tiết `mascot-caramel`, nét `2.6px`, mắt là hai chấm tròn, má hồng `accent-coral-soft`.
- Biểu cảm mascot gắn với trạng thái: vui (thành công), ngủ (rỗng), tròn mắt (cảnh báo), đổ mồ hôi (lỗi).
- Mascot chỉ xuất hiện ở: trạng thái rỗng, onboarding, thành tựu, màn hình tải. Không đặt ở mọi thẻ.

## 9. Component (web và app)

### Nút

| Biến thể | Nền | Viền | Chữ |
|---|---|---|---|
| Primary | `honey` | 2px `line` | `on-accent` |
| Secondary | `card` | 2px `line` | `ink` |
| Soft | `sky-soft` hoặc `matcha-soft` | 2px `line` | `ink` |
| Danger | `coral-soft` | 2px `line` | `ink` |
| Ghost | trong suốt | 2px dashed `line-soft` | `ink-2` |

Trạng thái: hover `honey-hover`; pressed `honey-press` + `translateY(2px)`; disabled giảm còn 50% và viền `line-soft`; focus ring 3px `focus` cách nút 2px. Cao 40px (chuẩn), 48px (lớn, game). Mỗi khung nhìn chỉ có một Primary.

### Ô nhập
Nền `input`, viền 2px `line-soft`; focus đổi viền sang `line` và hiện ring `focus`. Nhãn nằm trên ô, lỗi nằm dưới ô với icon và chữ. Không dùng placeholder làm nhãn.

### Thẻ
Nền `card`, viền 2.5px `line`, bán kính 18. Thẻ đang chọn: nền theo trạng thái, viền 3px. Header tùy chọn dùng `band` có đường chia nét 2px.

### Badge và pill
Bán kính 12 hoặc pill, viền 2px, chữ 12/700, tối đa 2 từ. Kèm icon 14px khi biểu thị trạng thái.

### Công tắc, checkbox, radio
Công tắc: rãnh 44x26, viền 2px, nút tròn `card`; bật thì rãnh `matcha-soft` kèm dấu tích trong nút. Checkbox bo 6px, dấu tích nét 2.5px.

### Tab và điều hướng
- **Rail trái (desktop):** nav-tile 64x64, bo 14. Tile chọn: nền `honey`, viền 3px. Nhãn 12px dưới icon.
- **Tab dưới (mobile):** 4 đến 5 mục, tile chọn có nền `honey` dạng pill.
- **Tab ngang:** gạch chân bằng nét 3px bo tròn màu `honey`.

### Modal và drawer
Bán kính 22, viền 3px, lớp phủ `rgba(52,41,35,.45)` (dark: `rgba(0,0,0,.55)`), không blur nền. Nút xác nhận nằm bên phải, hủy bên trái. Hành động nguy hiểm yêu cầu xác nhận 1 chạm rõ ràng, nêu rõ hậu quả.

### Toast
Thẻ nhỏ viền 2.5px, viền trái dày 8px theo màu trạng thái, tự đóng sau 4s, có nút đóng, không che nút chính.

### Tooltip
Nền `ink` đảo ngược (light: nền `#342923`, chữ kem; dark: nền kem, chữ nâu), bo 10, mũi tên tam giác có viền.

### Bảng
Hàng chẵn `band`, header nét dưới 2px, số căn phải, tiêu đề cột sentence case.

### Thanh tiến trình
Rãnh cao 14px, viền 2px, bo pill. Phần đầy tô màu trạng thái, có vạch chéo mảnh nhẹ ở dark mode để phân biệt không dựa vào màu.

## 10. Pattern bố cục

1. **Dashboard Bento:** rail trái + lưới thẻ. Hàng trên: 3 thẻ chỉ số (Đang mở, Sẵn sàng, Đã chạm ngưỡng). Hàng dưới: một thẻ biểu đồ 8 cột + một thẻ hoạt động 4 cột.
2. **Danh sách và chi tiết:** cột trái danh sách thẻ nhỏ, cột phải thẻ chi tiết có header `band`.
3. **Cài đặt:** các nhóm thẻ dọc, mỗi nhóm có tiêu đề + hàng công tắc, nút "Lưu thay đổi" dính đáy.
4. **Onboarding:** mascot lớn bên trái, bước hiện tại bên phải, chấm tiến trình 3 đến 5 bước. Chỉ dùng số bước nếu thật sự là chuỗi.
5. **Trạng thái rỗng:** mascot ngủ + một câu nói rõ việc cần làm + một nút Primary. Ví dụ: "Chưa có phiên nào. Tạo phiên đầu tiên để bắt đầu."
6. **Lỗi:** thẻ `danger`, nói rõ chuyện gì xảy ra và cách sửa, nút "Thử lại". Không xin lỗi, không mơ hồ.
7. **Bảng giá / chọn gói:** 3 thẻ, thẻ khuyến nghị có viền 3px và nền `threshold`, huy hiệu "Được chọn nhiều".
8. **Cửa hàng:** lưới ô vuông vật phẩm, viền theo độ hiếm (thường `line`, hiếm `lav`, cực hiếm `honey`).
9. **Form nhiều bước:** thanh tiến trình trên cùng, mỗi bước một thẻ, nút Quay lại (Secondary) và Tiếp tục (Primary).

## 11. HUD cho game

HUD cùng ngôn ngữ nét mực. Ưu tiên đọc nhanh trong 0.5 giây.

### Nguyên tắc
- Cách mép màn hình tối thiểu `24px` (hud-safe-margin), cộng safe-area trên thiết bị có tai thỏ.
- Mỗi góc có một nhóm thông tin: trái trên (nhân vật), phải trên (bản đồ, tiền), trái dưới (chat, nhiệm vụ), giữa dưới (thanh kỹ năng), phải dưới (hành động).
- Nền HUD bán trong suốt `card` ở 92% độ đục để đọc rõ trên mọi cảnh; không blur.
- Số liệu luôn có nét viền chữ 2px `canvas` (paint-order: stroke) để tách khỏi nền cảnh.
- Cảnh báo dùng ba lớp: màu + icon + chuyển động nhẹ.

### Thành phần HUD

| Thành phần | Mô tả |
|---|---|
| Máu | Hàng trái tim bo tròn nét 3px, đầy `coral`, nửa tim cắt chéo, rỗng chỉ còn viền. Dưới 25% thì tim nhấp nháy chậm (1.2s) |
| Năng lượng / thể lực | Thanh pill `matcha`, hồi thì có vệt sáng chạy 1 lần |
| Mana / phép | Thanh `sky`, kèm icon giọt |
| Kinh nghiệm | Thanh mảnh 8px dưới cùng chân avatar, `honey`; lên cấp thì thanh nhảy bounce 1 lần |
| Avatar | Khung tròn 56px viền 3px, vòng tiến trình cấp độ bao quanh |
| Tiền tệ | Pill `card` + icon đồng xu; số thay đổi thì đếm tăng 400ms, `+25` bay lên rồi mờ |
| Thanh kỹ năng (hotbar) | 5 đến 8 ô 56px, bo 14, viền 3px; phím tắt ở góc; ô chọn nền `honey`; hồi chiêu phủ nan quạt `ink` 40% |
| Bản đồ nhỏ | Khung tròn hoặc bo 18, viền 3px, chấm người chơi `honey`, kẻ thù `coral`, đồng minh `matcha` |
| Nhiệm vụ | Thẻ góc nhỏ: tiêu đề + tối đa 3 dòng mục tiêu có ô tích; xong thì gạch ngang chữ nhẹ |
| Hội thoại NPC | Khung dưới cùng, tên NPC trong badge `honey` chồng lên viền, chữ gõ từng ký tự 30ms, có nút bỏ qua; mũi tên nhấp nháy khi chờ |
| Thông báo vật phẩm | Toast chồng bên trái, tối đa 3, viền theo độ hiếm |
| Gợi ý tương tác | Pill nhỏ cạnh vật thể: phím + hành động ("E  Nhặt") |
| Thanh boss | Thanh dài 60% bề rộng giữa trên, bo pill, viền 3px, tên boss trên thanh, mốc pha là vạch dọc |
| Số sát thương | Chữ 800 có viền, thường `ink-on-accent` trên nền honey; chí mạng `coral` lớn hơn 1.4 lần |
| Menu tạm dừng | Modal 22 giữa màn hình, các nút dọc 48px, mascot ngủ bên cạnh |
| Màn hình tải | Mascot chạy + thanh tiến trình + một mẹo ngắn |

### Độ hiếm vật phẩm

| Bậc | Viền / nền ô | Nhận diện thêm |
|---|---|---|
| Thường | `line` / `card` | Không |
| Ít gặp | `matcha` / `matcha-soft` | Icon lá nhỏ |
| Hiếm | `sky` / `sky-soft` | Icon giọt |
| Sử thi | `lav` / `lav-soft` | Icon sao 4 cánh |
| Huyền thoại | `honey` / `threshold` | Icon vương miện + viền 3px |

### Điều khiển cảm ứng
Joystick: vòng ngoài nét đứt 3px, nút trong tròn `honey`, đường kính tối thiểu 96px. Nút hành động 64px, nút chính 80px. Khoảng cách nút tối thiểu 12px.

## 12. Chuyển động

- Thời lượng: 120ms (vi mô), 180ms (chuẩn), 280ms (modal, trang).
- Easing: `ease-out` cho xuất hiện; `ease-bounce` chỉ cho phần thưởng, lên cấp, nhận vật phẩm.
- Chuyển động đáp lại hành động của người dùng: nhấn lún, mở rộng, xác nhận. Tránh hiệu ứng tự chạy khắp nơi; chỉ một khoảnh khắc nổi bật cho mỗi màn hình.
- Bắt buộc hỗ trợ `prefers-reduced-motion`: tắt bounce, nhấp nháy, đếm số; thay bằng đổi trạng thái tức thì.
- Không nhấp nháy nhanh hơn 3 lần mỗi giây.

## 13. Trợ năng

- Chữ thường đạt tương phản 4.5:1, chữ lớn và thành phần UI 3:1. Kiểm tra cả hai mode.
- Focus nhìn thấy rõ: ring 3px `focus`, cách phần tử 2px.
- Hỗ trợ điều hướng bàn phím và tay cầm; thứ tự focus theo bố cục.
- Cỡ chữ HUD cho phép tăng 100% đến 150%; có chế độ "tương phản cao" tăng nét viền lên 3.5px.
- Chế độ mù màu: mọi trạng thái có icon hoặc họa tiết đi kèm.

## 14. Giọng văn

- Ngắn, rõ, thân thiện, dùng động từ chủ động. Nút nói đúng điều sẽ xảy ra: "Lưu thay đổi", "Bắt đầu phiên".
- Giữ một tên cho một hành động xuyên suốt luồng ("Xuất bản" thì toast là "Đã xuất bản").
- Lỗi nêu nguyên nhân và cách sửa. Không dùng lời xin lỗi.
- Không em-dash (`—`) trong chuỗi giao diện.

## 15. Quy tắc cấm (Anti-Slop)

- Không bóng đổ mờ; không khối đen lệch kiểu brutalist.
- Không em-dash (`—`) trong chuỗi giao diện hiển thị.
- Không dùng đen thuần `#000000`, xám xanh đậm (`#0f172a`, `#1e293b`), cyan neon (`#38bdf8`).
- Không gradient trang trí; nếu cần màu chuyển, dùng dải hai tông phẳng.
- Không viết hoa toàn bộ cho nhãn; không nhãn nhỏ thừa phía trên mỗi tiêu đề.
- Không biến mọi thứ thành thẻ giống hệt nhau; thay đổi kích thước theo thứ bậc thông tin.
- Giữ nguyên mọi rào chắn bảo mật và luồng xác nhận 1 chạm rõ ràng của người dùng.

## 16. Danh sách kiểm tra trước khi bàn giao

- [ ] Mọi màu lấy từ token, không hex trực tiếp.
- [ ] Hai mode hiển thị đúng, đã kiểm tra tương phản.
- [ ] Mỗi màn hình có đúng một Primary và một điểm nhấn.
- [ ] Mục tiêu chạm từ 44px, focus nhìn thấy.
- [ ] Đã xử lý `prefers-reduced-motion`.
- [ ] Trạng thái rỗng, tải, lỗi đều có thiết kế.
- [ ] HUD đọc được trên cả cảnh sáng và tối, cách mép an toàn.
- [ ] Không có em-dash, bóng mờ, đen thuần trong sản phẩm.
