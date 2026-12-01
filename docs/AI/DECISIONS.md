# DECISIONS.md — Nhật ký Quyết định Kiến trúc (ADR)

> Ghi lại các quyết định kỹ thuật quan trọng để tránh các phiên Agent sau vô tình đảo ngược hoặc lặp lại sai lầm cũ.

---

## ADR-001: Kiến trúc Frontend & Đồ họa Cozy Monoline Doodle
- **Ngày:** `2026-11-29`
- **Trạng thái:** Accepted
- **Bối cảnh:** Game lưới 9×9 theo lượt, cần nét mực đều tay, hỗ trợ 2 theme (`light`, `dark-obsidian`) và hiển thị sắc nét trên cả mobile và desktop.
- **Quyết định:** Dùng React + Vite + TypeScript + SVG/CSS Grid + CSS Variables theo `docs/COZYDESIGN.md`.
- **Đánh đổi / Hệ quả:** Rất dễ đổi theme, sắc nét ở mọi DPI, kiểm soát tốt accessibility; hạn chế hiệu ứng hạt 3D nặng.

## ADR-002: Đồng bộ Multiplayer Host-Authoritative + Offline/Bot Mode
- **Ngày:** `2026-11-29`
- **Trạng thái:** Accepted
- **Bối cảnh:** Cần chạy miễn phí trên Firebase Spark plan (không dùng Cloud Functions trả phí) nhưng vẫn chơi được ngay khi chưa cấu hình Firebase.
- **Quyết định:** Dùng Firebase Firestore theo mô hình Host-authoritative (chủ phòng chạy deterministic resolver), kèm `.env.example` và chế độ Offline/Bot AI + Pass & Play chạy ngay trên trình duyệt. Khi `!isFirebaseConfigured()`, giao diện hiển thị trung thực nhãn `Chơi cục bộ` / `Phòng cục bộ` và ẩn link mời.
- **Đánh đổi / Hệ quả:** Triển khai miễn phí, test được ngay không cần mạng; mức chống gian lận phụ thuộc vào độ tin cậy của chủ phòng.

## ADR-003: Các Quy tắc Giao thoa Luật Chơi (Edge Cases)
- **Ngày:** `2026-11-29`
- **Trạng thái:** Accepted
- **Bối cảnh:** GDD có một số điểm giao thoa giữa 4 tầng Vẽ, Bẫy, Cổng và Ô Tâm.
- **Quyết định:**
  1. Bút **Gôm**: nét hoặc Vạch bị đẩy ra ngoài biên hoặc làm vi phạm Luật Lối Thoát sẽ bị xóa; đẩy đè nét/Vạch khác sẽ ghi đè.
  2. **Ô Tâm (4,4)** & **Vẽ đè** *(Superseded by ADR-018)*: Cấm vẽ Keo/Bẫy/Cổng lên ô Tâm. Nét mới được phép ghi đè nét cũ. (Từ ADR-018, bẫy được phép đặt lên ô Tâm và cộng dồn lên bẫy ẩn cũ.)
  3. **Dịch chuyển Tầng 3** (Thước, Lò Xo, Cầu Vồng, Hoán Vị): Đáp xuống ô có hiệu ứng hoặc ô Tâm sẽ kích hoạt ngay.
  4. **Bút Cổng**: Mỗi người chơi tối đa 1 cặp Cổng trên sân (vẽ cặp mới xóa cặp cũ); bước vào Cổng dịch chuyển sang Cổng kia của chính cặp đó.
  5. **Bút Bẫy**: Đẩy lùi 3 ô theo đường đi ngắn nhất (BFS tránh Vạch) về góc xuất phát của nạn nhân.
- **Đánh đổi / Hệ quả:** Bộ giải luật tất định 100%, không mơ hồ khi cài đặt và kiểm thử.

## ADR-004: Tường Chuyển Thành Vạch Ở Khe Giữa Hai Ô
- **Ngày:** `2026-11-29`
- **Trạng thái:** Accepted
- **Bối cảnh:** Tường chiếm nguyên một ô làm hẹp không gian di chuyển trên lưới 9×9 và dễ gây nhầm lẫn với các nét hiệu ứng trên mặt ô.
- **Quyết định:** Mọi Tường (`Chì`, `Mực`, `Than`, `Kẻ`) được chuẩn hóa thành **Vạch (`EdgeMark`)** đặt tại khe cạnh chung giữa hai ô kề nhau (`orientation: 'h' | 'v'`), lưu kèm chủ vạch và `remainingTurns`/`maxTurns`.
- **Đánh đổi / Hệ quả:** Đường đi, Luật Lối Thoát (BFS), `Tẩy`/`Gôm`, `Lò Xo`, `Thước`, `Hóa Ảo` đều tính theo khe cạnh; giao diện hỗ trợ chọn trực tiếp khe hoặc bấm vào ô để chọn 4 cạnh quanh ô đó trên mobile.

## ADR-005: Thanh Hành động Ở Đáy Thay Cho Modal Che Bàn Cờ
- **Ngày:** `2026-11-29`
- **Trạng thái:** Superseded by ADR-008
- **Bối cảnh:** Modal chọn Đi/Vẽ ở đầu lượt che khuất bàn cờ 9×9 khi người chơi cần quan sát vị trí đối thủ và vạch tường.
- **Quyết định:** Bỏ modal che bàn cờ; đặt thanh `[Đi]` / `[Vẽ]` song song ở đáy màn hình kèm khung người chơi 2 bên trên desktop để bàn cờ 9×9 luôn hiển thị 100%.
- **Đánh đổi / Hệ quả:** Người chơi quan sát liên tục được trạng thái bàn cờ trong suốt 10 giây suy nghĩ.

## ADR-006: Phân Định Thắng Thua Ở Lượt 20 Bằng Giằng Co (Không Hòa Trận)
- **Ngày:** `2026-11-30`
- **Trạng thái:** Accepted
- **Bối cảnh:** Khi hết 20 lượt mà chưa ai chạm ô Tâm (4,4) và có từ 2 người chơi trở lên cùng khoảng cách BFS ngắn nhất tới Tâm, cần cơ chế phân thắng bại dứt khoát khớp GDD §3.6.
- **Quyết định:** Mọi trường hợp hòa ở lượt 20 (`turn_limit_tie`) cũng như hòa khi cùng chạm Tâm (`center_tie`) đều chuyển sang **Giằng Co (`tug_of_war`)** tối đa 3 lần (Vòng > Chấm > Gạch > Vòng), sau 3 lần vẫn hòa thì chọn ngẫu nhiên theo seed trận để luôn có duy nhất 1 người thắng.
- **Đánh đổi / Hệ quả:** Không có kết quả hòa trận; mọi ván đấu đều phân định rõ người thắng và thưởng Mực tương ứng.

## ADR-007: Chỉ Giữ 2 Theme (Kem Sữa & Đá Đen), Gỡ Ca Cao Đêm
- **Ngày:** `2026-11-30`
- **Trạng thái:** Accepted
- **Bối cảnh:** Duy trì 3 theme gây phân mảnh kiểm thử thị giác và làm nút chuyển theme chiếm diện tích trên thanh trên mobile.
- **Quyết định:** Gỡ hoàn toàn theme `Ca Cao Đêm` (`dark`), chỉ giữ 2 theme `Kem Sữa` (`light`) và `Đá Đen` (`dark-obsidian`). Lần mở đầu tiên chọn theo `prefers-color-scheme` của hệ điều hành; người dùng cũ từng lưu `dark` được tự động chuyển sang `dark-obsidian`. Nút chuyển theme trên thanh trên dùng công tắc một chạm (biểu tượng mặt trời/mặt trăng) và tắt transition màu trong 1 khung hình khi đổi theme để mọi thành phần đổi đồng bộ.
- **Đánh đổi / Hệ quả:** Giảm một nửa ma trận kiểm thử giao diện, loại bỏ lỗi lệch màu giữa kỳ khi chuyển theme.

## ADR-008: Bố cục Arena Giữa Màn hình, Timer 60s, ActionChoiceModal, Tọa độ Cờ vua & Bút Toàn Bản đồ
- **Ngày:** `2026-11-30`
- **Trạng thái:** Accepted (thay thế ADR-005 về vị trí chọn hành động đầu lượt)
- **Bối cảnh:** Người chơi cần đủ thời gian đọc bàn cờ và trò chuyện trong trận (60 giây/lượt), chọn rõ ràng giữa `Đi` hoặc `Vẽ` đầu lượt với khả năng `Chọn Lại`, theo dõi trực quan thẻ 4 góc, và định vị nhanh các nước đi qua tọa độ kiểu cờ vua + nhật ký/chat cạnh bàn cờ.
- **Quyết định:**
  1. **Timer 60 giây & Arena giữa màn hình:** Đặt `turnDurationSeconds = 60` với đồng hồ căn giữa ngay phía trên bàn cờ 9×9; xếp tối đa 4 `CornerPlayerCard` ở 4 góc quanh bàn cờ (hiển thị Bút đang cầm, bộ Bút và popover chi tiết khi hover/focus).
  2. **ActionChoiceModal & Bảng điều khiển trái:** Mở `ActionChoiceModal` (2 thẻ `Đi` / `Vẽ`) đè trên bàn cờ khi bắt đầu lượt; bảng điều khiển bên trái cung cấp nút `Chọn Lại` (mở lại modal) và `Chốt` cùng `ChatLogPanel` (tab Nhật ký & Trò chuyện, hỗ trợ gửi chat Realtime/LocalStorage và hover tọa độ nhật ký để tô sáng `highlightOverlay` trên `GameBoard`).
  3. **Tọa độ cờ vua & Bút toàn bản đồ:** Hiển thị trục `A..I` (trên/dưới) và `1..9` (trái/phải) quanh lưới 9×9; mở rộng tầm 11 Bút (`chi`, `muc`, `keo`, `tay`, `than`, `ke`, `sap`, `gom`, `bang`, `cong`, `bay`) thành `Infinity` (toàn bản đồ) và gắn `affected` (`cells`, `edges`, `coordLabel`) vào `LastTurnAction`.
- **Đánh đổi / Hệ quả:** Nhịp ván chậm rãi và chiến thuật hơn nhờ 60s + toàn bản đồ; người chơi có thể bấm `Chọn Lại` bất cứ lúc nào trước khi `Chốt` để đổi ý giữa `Đi` và `Vẽ`.

## ADR-009: Mở rộng 30 Bút / 4 Bậc Độ hiếm (`epic`) & Di trú Bộ Bút (`migrateDeck`)
- **Ngày:** `2026-11-30`
- **Trạng thái:** Accepted
- **Bối cảnh:** Bộ 18 Bút với 3 bậc (`6/4/2`) khiến nhóm Hiếm/Huyền thoại nhanh bão hòa sau vài lượt Gacha; cần bổ sung bậc **Sử thi (`epic`)** và 12 Bút mới (tổng 30 Bút: 10 Thường, 9 Hiếm, 7 Sử thi, 4 Huyền thoại) cùng 5 điều chỉnh cân bằng (`cau_vong` không đáp Tâm, `giay_can` chặn `phong_an`, `bay` đẩy 4 ô, `bang` dài 4 ô, `phong_an` 1 lượt ở 3–4P).
- **Quyết định:**
  1. **Cơ cấu Bộ 12 mới (`DECK_STRUCTURE`):** `6 Thường / 3 Hiếm / 2 Sử thi / 1 Huyền thoại`; `RARITY_WEIGHTS` trong trận `{ common: 10, rare: 6, epic: 5, legendary: 4 }` *(draw weights superseded by `12/8/5/3` in `src/config/pens.ts`)*.
  2. **Kinh tế Gacha 4 bậc:** Tỉ lệ ra `58% / 28% / 11% / 3%`, bảo hiểm `10` (Hiếm+), `25` (Sử thi+, lưu `pityEpic`), `60` (Huyền thoại), hoàn Mực trùng `20 / 50 / 100 / 200`.
  3. **Di trú tự động (`migrateDeck` trong `profileService.ts`):** Hồ sơ người chơi cũ lưu bộ `6/4/2` trong `localStorage` hoặc Firestore được tự động chuẩn hóa về bộ hợp lệ `6/3/2/1` ngay khi nạp, giữ nguyên Bút đã sở hữu và đảm bảo `isValidDeck` luôn thỏa mãn.
- **Đánh đổi / Hệ quả:** Mọi tài khoản cũ chuyển sang hệ 30 Bút mượt mà không bị khóa màn hình Hộp Bút; tỉ lệ thắng theo bậc trong mô phỏng 4P tăng dần hợp lý từ Common (`21.04%`) đến Legendary (`27.76%`).

## ADR-010: Giao diện Home Hub Một Màn Hình & Modal Toàn Màn Hình
- **Ngày:** `2026-11-30`
- **Trạng thái:** Superseded by ADR-011
- **Bối cảnh:** Thanh điều hướng bên trái (desktop) và thanh tab dưới đáy (mobile) chiếm diện tích màn hình và phân mảnh luồng vào trận; người chơi cần một màn hình Home Hub tập trung ngay vào nút `Chơi ngay` cùng 3 ô `Gacha` / `Hộp Bút` / `Hướng dẫn`.
- **Quyết định:**
  1. **Gỡ bỏ Sidebar & Bottom Tab Bar (`AppShell.tsx`, `tokens.css`):** Chỉ giữ thanh Topbar một hàng phía trên (Logo + `ViTrace` bên trái; `Mực`, Đổi Theme, `VI`/`EN`, Cài đặt nằm bên trái Âm thanh ở bên phải; ẩn khi đang trong trận).
  2. **Home Hub 2 Cột (`HomePage.tsx`) & Modal Toàn Màn Hình (`App.tsx`):** Cột trái hiển thị bàn cờ xem trước 9×9; cột phải hiển thị Hero (`Đua về ô Tâm bằng 30 cây Bút`, `Chơi ngay` + `Tùy chỉnh`, chip `Chơi online: sắp ra mắt`), 3 ô (`Gacha` viền `--epic`, `Hộp Bút`, `Hướng dẫn`), và thanh `Hôm nay` một dòng. Mở `Gacha` hoặc `Hộp Bút` trong `.cozy-fullscreen-modal` có nút `Đóng (×)` và phím `Escape`.
- **Đánh đổi / Hệ quả:** Màn hình Home vừa khít viewport desktop (`1280×800`) không cuộn dọc và không tràn ngang trên mobile (`375×812`).

## ADR-011: Đại Tu 52 Bút & Ma Trận Khắc Chế, Gacha Điện Ảnh, Firebase Auth (Username + Google) & Sảnh Thuần PvP
- **Ngày:** `2026-11-30`
- **Trạng thái:** Accepted
- **Bối cảnh:** Sau bản 30 Bút, một số Bút cơ động (`cau_vong` ~76.5% ở 4P, `thuoc` ~47.4%) quá áp đảo do thiếu cơ chế khắc chế trực diện; tỉ lệ Gacha cũ (`58%/28%/11%/3%`) làm bão hòa bộ sưu tập quá nhanh; người chơi cần tài khoản thực (Username/Password + Google Gmail) và luồng tạo/vào phòng thuần PvP bằng mã 5 ký tự thay vì chế độ Bot trên UI chính.
- **Quyết định:**
  1. **Mở rộng 52 Bút & Ma trận Khắc chế (`src/config/pens.ts`, `src/engine/resolver.ts`, `src/pages/DeckPage.tsx`):** Bổ sung 22 Bút mới (tổng 52 Bút: `22 Thường / 15 Hiếm / 10 Sử thi / 5 Huyền thoại`), gắn trường `counteredBy` cho từng Bút và hiển thị chip `Khắc chế bởi` (`cozy-counter-chip`) trong modal chi tiết Hộp Bút. Cân bằng lại các Bút mạnh (`cau_vong` thành cột sáng 2 pha có thể bị `tay` xóa, `thien_thach` 2 pha, `thuoc` tối đa 2 ô, `hoan_vi` tầm 4 bị chặn bởi `giay_can`/`guong`/`neo_muc`, `phong_an` 1 lượt, `bang` 3 ô, `bay` đẩy 2 ô, `ho_muc` đẩy 3 ô) và thêm cơ chế neo (`anchoredTurns`), giải ấn (`giai_an`), cắt vạch (`cua_cat`).
  2. **Gacha Điện Ảnh 60fps & Siết Tỉ Lệ (`src/config/economy.ts`, `GachaCinematicCanvas.tsx`, `BoardCastCanvas.tsx`):** Siết tỉ lệ ra thành `71.5% / 20.5% / 6.8% / 1.2%`, bảo hiểm `10 / 30 / 80`, hoàn trùng `20 / 50 / 120 / 300`; dựng hoạt ảnh Canvas 2D 60fps (sao băng, fake-out sét nứt, bùng nổ theo độ hiếm, nút Bỏ qua, tôn trọng `prefers-reduced-motion`) cho cả Gacha và VFX thi triển trên bàn cờ.
  3. **Xác thực Firebase (Username + Google) (`authService.ts`, `AuthModal.tsx`, `firestore.rules`, `docs/FIREBASE_SETUP.md`):** Hỗ trợ đăng ký/đăng nhập bằng Username (`^[a-zA-Z0-9_]{3,20}$` ánh xạ nội bộ `@vitrace.app`, khóa trùng qua `usernames/{normalized}`) và Google Sign-In, kèm fallback mượt khi chưa cấu hình `.env`.
  4. **Thuần PvP Lobby (`HomePage.tsx`, `LobbyPage.tsx`)** *(Superseded by ADR-019)*: Gỡ bỏ toàn bộ nút Bot/AI khỏi UI Home và Lobby (giữ `src/engine/bot.ts` cho bộ test & mô phỏng cân bằng); HomePage cung cấp bộ chọn `2P/3P/4P`, nút `Tạo phòng PvP` và ô nhập mã phòng 5 ký tự `Vào phòng`; LobbyPage hiển thị mã phòng 5 ký tự nổi bật, nút sao chép mã/link mời và ghế thuần người chơi.
- **Đánh đổi / Hệ quả:** Mô phỏng 4P (500 trận) cho tỉ lệ thắng giữa 4 bậc gần như phẳng (`Common 20.11%`, `Rare 22.46%`, `Epic 18.68%`, `Legendary 19.40%`), `cau_vong` hạ từ `76.5%` xuống `48.6%`, không còn Bút nào vượt `>55%` ở 4P; toàn bộ kiểm thử (`56` unit tests, `tsc`, `vite build`, Playwright `1280×800` 0 lỗi) đều đạt chuẩn.

---

## ADR-012: Sửa Flow Hộp Bút, Bug-Hunter Online Sync, Bot Slot Trống & Cân bằng 40.000 Ván (`2026-11-30`)
- **Bối cảnh:** Sau khi deploy Firebase Hosting, cần xử lý triệt để: (1) đóng Hộp Bút từ Sảnh bị văng về Trang chủ, (2) gỡ Mẹo & Luật ở Sảnh và cho phép Thêm Bot + chọn độ khó vào slot trống, (3) tách Bút Kẻ (`ke`) thành 3 vạch thẳng liên tiếp, (4) kiểm toán đồng bộ Online (`/bug-hunter`), và (5) nâng cấp Bot Khó + chạy cân bằng 20.000 ván × 4 Bot Khó nhiều vòng.
- **Quyết định:**
  1. `App.tsx`: Thêm `returnToLobbyAfterDeck` quay lại Sảnh khi đóng `DeckPage`, và sửa `handleExitMatch` dùng `roomService.getActivePlayerId` đúng UID Online.
  2. `LobbyPage.tsx`: Gỡ Mẹo & Luật tóm tắt, thêm nút `+ Thêm Bot vào chỗ trống`, `Xóa Bot`, và chọn độ khó Bot (`easy` / `normal` / `hard`).
  3. `ke` đổi thành 3 vạch thẳng liên tiếp (tầm `5`, `2` lượt); `muc` thành 2 vạch thẳng (toàn map, `2` lượt).
  4. **Online Sync (`/bug-hunter`):** Gắn `isBot: true` và `revealed: true` trực tiếp cho Bot intent của Host (khớp `firestore.rules` không bị từ chối quyền & giảm 1 round-trip), reset `resolvingTurnRef` khi `commitHostResolution` thất bại/abort tránh treo lượt, giữ `secondaryMove` của `ma_luong` trong `serializeIntentPayload`, giảm trễ Bot xuống `800–1900ms`.
  5. **Cân bằng 40.000 ván (`scripts/balance-20k.ts`):** Nâng cấp Bot Hard (né bẫy công khai, phá Setup 2 pha, chặn khẩn cấp, `giai_an` khi bị trói) và tinh chỉnh 2 vòng × 20.000 ván (`docs/AI/BALANCE_REPORT_52.md`): cấm `thuoc`/`lo_xo` đáp trực tiếp `(4,4)`, `hoa_ao` 1 lượt, `hoan_vi` tầm 3, `cau_vong` tầm 3, `neo_muc`/`xieng_xich` 3 lượt, `min_muc` đẩy lùi 2 ô, `thien_thach` choáng 1 lượt.
- **Hệ quả:** `npm test` **56/56** passed, `tsc` 0 lỗi, `npm run build` pass, trung bình 4 rank phẳng (`18.54%–20.25%`) ở 4P Hard Bot.


## ADR-013: Mở rộng 72 Cây Bút & Tái cân bằng Toàn diện
- **Bối cảnh:** Bộ 52 bút cũ có một số bút ít khác biệt (`but_go`, `but_bi`, `rao_tre`), một số bút nhảy/cổng quá mạnh khó khắc chế, và thiếu cơ chế tác động trực tiếp lên đối thủ hoặc yếu tố bất ngờ chiến thuật.
- **Quyết định:**
  1. Loại bỏ `but_go`, `but_bi`, `rao_tre`; tách `ma_luong` -> `gian_lan` (Hiếm) + `ma_luong` (Huyền Thoại, xóa ô sau 1 lượt) và `sao_chep` -> `mat_do` (Sử Thi, sao chép bút) + `sao_chep` (Huyền Thoại, sao chép vùng 3×3); đổi tên `but_xoa` cũ -> `but_xoa_tuong` (Sử Thi) để nhường ID `but_xoa` (Hiếm, xóa 3 ô thẳng hàng).
  2. Thêm 21 cây bút mới (`nghen_muc`, `chi_kim`, `but_do`, `but_xanh`, `but_den`, `hao_quang`, `but_gay`, `cam_ung`, `but_he`, `tai_xiu`, `but_xoa`, `but_neon`, `but_tuong`, `thay_boi`, `tinh_ban`, `benh_dich`, `si_vi`, `loc_xoay`, `thu_dien`, `thuc_thoi`, `re_muc`), đạt tổng **72 cây Bút** (28 Thường / 23 Hiếm / 15 Sử Thi / 6 Huyền Thoại).
  3. Cập nhật `STARTER_DECK` (`cong` -> `da_quang`), `firestore.rules` (`validPenIds()`, `collection.size() <= 72`), và dùng `remainingTurns: 999` cho `but_sat` vô hạn để đảm bảo JSON serialization an toàn trên Firestore.
- **Kết quả:** 57/57 unit test pass, mô phỏng 4.000 ván 4 Bot Khó cho thấy 4 rank phẳng (`16.9%–19.9%`) và 4 góc xuất phát cân bằng (`23.63%–26.17%`).


## ADR-014: Tinh chỉnh Bộ 70 Cây Bút & Đồng bộ Mô tả Song ngữ
- **Bối cảnh:** Sau khi kiểm tra bộ 72 bút, cần loại bỏ `but_long` và `thuoc`, đồng bộ lại tên gọi, độ hiếm, thời hạn vô hạn, và sửa đúng các hiệu ứng thực tế (`den_pin` 8 ô, `tham_bay` 1 ô bất kỳ, `giai_an` dùng được khi bị cấm bút/choáng, `chi_kim` đi 1 ô + bắn ngược 2 ô, `lo_xo` đặt bẫy `spring_pad` bay ngẫu nhiên, `nam_cham` kéo tất cả, `but_tuong` nối đuôi nhau, `ho_muc` lùi 2 ô + nhảy ô trống ngẫu nhiên, `xieng_xich` 3 lượt cả bản thân lẫn đối thủ).
- **Quyết định:** Chốt bộ **70 cây Bút** (`32 Thường / 21 Hiếm / 13 Sử Thi / 4 Huyền Thoại`), thay `thuoc` bằng `hoa_ao` trong `STARTER_DECK`, cập nhật `firestore.rules` (`collection.size() <= 70`), rà soát 100% mô tả `vi`/`en` trong `src/config/i18n.ts`.
- **Kết quả:** `npm test` (57/57 pass), `npx tsc --noEmit` (0 lỗi), `npm run build` (0 cảnh báo) và deploy Firebase thành công.


## ADR-015: Đại tu Cân bằng, Counterplay & UX Bộ 70 Cây Bút (`2026-12-01`)
- **Bối cảnh:** Kết quả mô phỏng 4.000 ván 4 Bot Khó phát hiện một số bút cơ động/đổi chỗ quá áp đảo (`hoa_ao 44.8%`, `hoan_vi 41.9%`, `buoc_nhay 36.6%`, `but_gay 34.3%`) trong khi nhóm kéo/xáo trộn quá yếu (`nam_cham 9.2%`, `hao_quang 11.1%`, `thu_dien 12.9%`, `but_tuong 13.1%`, `re_muc 14.5%`). Đồng thời trải nghiệm thao tác UI còn vướng ở `but_tuong` (bị `range: 1` chặn khi vẽ nét 2–4), `ke` (thừa bước chọn hướng), `cam_ung` (không lọc ô có bẫy), `two_cells` (thiếu `step2Hint`), `thu_dien` (tự tắt đèn chính mình), `999` (bị nhấp nháy sắp hết hạn), và thiếu badge đếm ngược kích hoạt cổng `cong`.
- **Quyết định:**
  1. **Cân bằng & Counterplay (`src/engine/resolver.ts`, `src/config/pens.ts`, `src/engine/bot.ts`):** `hoan_vi` gây dính chân 1 lượt cho người dùng; `hoa_ao` bị chặn bởi Neo (`neo_muc`); `xuyen_giay` không thể xuyên vạch vào thẳng Tâm `(4,4)`; `but_gay` không thể bước chéo vào thẳng Tâm và cấm Bút 1 lượt sau khi bước; `buoc_nhay` kiểm tra và kích hoạt bẫy ở ô giữa đường nhảy; `nam_cham` + `hao_quang` + `benh_dich` tôn trọng phản đòn `guong`; `nam_cham` gây dính chân 1 lượt lên mục tiêu; `hao_quang` cấp Khiên 1 lượt cho người dùng và cấm Bút 1 lượt cho đối thủ bị kéo; `thu_dien` giữ tầm nhìn toàn bản đồ cho người dùng (`blackoutCasterId`); `re_muc` cấp Khiên 1 lượt trước khi kích hoạt bẫy sau xáo trộn; `but_tuong` tăng thời hạn lên 3 lượt.
  2. **UX & Dẫn hướng (`src/components/board/GameBoard.tsx`, `src/components/hud/MatchHud.tsx`, `src/pages/MatchPage.tsx`, `src/config/i18n.ts`):** Chuyển `ke` sang `targetType: 'edge'` (1 chạm kẻ cả hàng/cột); dẫn hướng từng nét nối đuôi bằng `edgesShareVertex` cho `but_tuong`; lọc đúng ô có bẫy cho `cam_ung`; hiển thị `step2Hint` cho `two_cells` (`cong`, `sao_chep`); hiển thị ghost 3×3 đôi cho `sao_chep` và 2 vách song song cho `but_neon`; không làm mờ mark vô hạn `>= 999`; hiển thị badge `activatesInTurns` trên cổng đang khởi động.
- **Kết quả:** `npm test` (`58/58` passed), `npx tsc --noEmit` (0 lỗi), `npm run build` thành công. Mô phỏng 4.000 ván xác nhận `hoan_vi` giảm còn `31.6%` (-10.3%), `nam_cham` tăng lên `13.2%` (+4.0%), `re_muc` lên `15.8%`, các hạng mục cân bằng ổn định.


## ADR-016: Tối ưu Gacha, Audio Bus, VFX Phủ 70 Bút, Accessibility & Rules Sync (`2026-12-01`)
- **Bối cảnh:** Sau rà soát UX/Audio/Gacha/VFX toàn diện, cần sửa lộ kết quả sớm ở `RollPage`, giảm lượt ghi Firestore khi Roll ×10, tôn trọng `skipAnimations` đồng nhất, cân bằng hiệu ứng near-miss/fake-out (~25%), bổ sung Master Gain + DynamicsCompressor, báo nhẹ Bút Sử thi trong trận, phủ VFX cho các Bút toàn bản đồ/hiệu ứng mới, đảm bảo nút xoá `44px` ở Hộp Bút, đồng bộ `tests/firestore.rules.test.ts` với bộ 70 Bút và đánh số lại ADR liên tục.
- **Quyết định:**
  1. **Gacha & Profile (`profileService.ts`, `RollPage.tsx`, `GachaRevealOverlay.tsx`, `GachaCinematicCanvas.tsx`):** Thêm `rollMany(n)` chỉ lưu Firestore 1 lần; giữ `displayProfile` snapshot trong lúc quay; giảm near-miss & fake-out còn ~25%; dải cờ thắng nổi phía trên thẻ + viền Huyền thoại; hỗ trợ đầy đủ `skipAnimations` (bỏ cinematic/rung/confetti); ×10 sắp xếp từ thấp đến cao với nhịp lật dài dần (`90/220/450/600ms`), thẻ úp Sử thi/Huyền thoại có viền màu tier và từng Huyền thoại có sân khấu riêng; tối ưu canvas mobile (~40 stardust), cache gradient tia sáng và tạm dừng khi `document.hidden`; thêm `aria-live="polite"` đọc kết quả Roll.
  2. **Audio & VFX (`soundEngine.ts`, `SettingsModal.tsx`, `MatchPage.tsx`, `MatchVfxOverlay.tsx`, `BoardCastCanvas.tsx`):** Định tuyến toàn bộ Web Audio qua `masterGain -> DynamicsCompressorNode -> destination`, thêm thanh âm lượng, 3 âm (`playNewStamp`, `playInkRefund`, `playBatchSummary`), gom `vibrate` tôn trọng `muted`/`skipAnimations`. Thêm banner & highlight Sử thi khi bốc và bổ sung VFX shockwave/burst cho các Bút mới trong `BoardCastCanvas`. Quy tắc glow dùng gradient hoặc Canvas, tuyệt đối không dùng `box-shadow` blur.
  3. **Hộp Bút & Tests (`DeckPage.tsx`, `tests/firestore.rules.test.ts`, `tests/resolver.test.ts`):** Nút xoá đạt `44px × 44px`, tên Bút không bị cắt cụt; đồng bộ `STARTER_DECK` trong `tests/firestore.rules.test.ts` (`da_quang`, `hoa_ao`) và thêm test `migrateDeck` 6/4/2 + `rollMany(10)`.


## ADR-017: Hệ thống Nhạc nền (BGM) theo Theme & Trạng thái Game (`2026-12-01`)
- **Bối cảnh:** Bổ sung 4 bản nhạc MP3 từ `assets/music/` vào game sao cho chuyển đổi mượt mà theo cả theme (`light` Kem Sữa, `dark-obsidian` Đá Đen) và trạng thái game (`home` Trang chủ/Sảnh/Roll/Hộp bút, `match` Trong trận), đồng thời tránh trùng lặp với SFX Gacha và kết thúc trận.
- **Quyết định:**
  1. Đưa 6 bản nhạc vào `public/music/` (`home_light.mp3`, `home_dark.mp3`, `in_game_light_theme.mp3`, `in_game_dark_theme.mp3`, `light_1.mp3`, `dark_1.mp3`) và thêm cache `max-age=31536000, immutable` cho `/music/**` trong `firebase.json`.
  2. Tạo `src/audio/musicEngine.ts`: 2 kênh `HTMLAudioElement` crossfade 800ms, xoay vòng playlist theo theme (`light_1.mp3` cho Kem Sữa, `dark_1.mp3` cho Đá Đen), giữ nhạc phát liên tục khi chuyển tab ra ngoài, tự mở khoá theo chính sách Autoplay ở tương tác đầu tiên, và hỗ trợ `setDuck(reason, factor)` (hạ 32% khi mở `GachaRevealOverlay`, 45% khi trận `finished`).
  3. Kết nối `App.tsx` (chọn track theo `route` + `theme`), `ThemeContext.tsx` (đồng bộ `masterMuted`), và thêm nút bật/tắt + thanh âm lượng BGM riêng trong `SettingsModal.tsx`.


## ADR-018: Luật Lối Thoát Chỉ Cho Vạch Vô Hạn & Đặt Bẫy Tự Do Cộng Dồn Bẫy Ẩn (`2026-12-01`)
- **Bối cảnh:** Luật Lối Thoát áp lên cả Vạch có thời hạn khiến `ke` và các bút vẽ vạch ngắn bị giới hạn khe chọn, giảm tính chiến thuật; đồng thời các bút bẫy bị chặn đặt trên ô Tâm và ghi đè mất bẫy ẩn cũ.
- **Quyết định:**
  1. **Luật Lối Thoát theo thời hạn (`src/engine/resolver.ts`, `src/components/board/GameBoard.tsx`, `src/engine/bot.ts`):** Thêm `isPermanentDuration` và `checkPermanentExitLaw`. Mọi bút tạo Vạch có thời hạn hữu hạn (`chi`, `ke`, `muc`, `than`, `phan`, `but_neon`, `but_tuong`) được phép đặt tự do kể cả tạm chặn kín đường về đích; chỉ Vạch vô hạn (`but_sat`, `compa`) mới kiểm tra Luật Lối Thoát.
  2. **Đặt Bẫy tự do & Cộng dồn bẫy ẩn:** Thêm `canPlaceTrapAt` cho phép đặt bẫy ở mọi ô (kể cả Tâm) miễn không đặt lên ô có player hoặc ô đã có sẵn bẫy lộ (`!m.hidden`). Khi đặt lên ô đang có bẫy ẩn (`m.hidden === true`), `placeMark` giữ lại bẫy ẩn cũ để cộng dồn, `GameBoard` hiển thị badge `×N`, và `triggerLandingEffect` kích hoạt lần lượt toàn bộ bẫy trên ô (trạng thái tại chỗ trước, dịch chuyển sau).

## ADR-019: Giữ Bot ở Sảnh Chờ, Thưởng Mực Theo Trạng thái Trận, Commit-Reveal Giằng Co & Ngưỡng Mất Kết Nối Spark (`2026-12-01`)
- **Trạng thái:** Accepted
- **Bối cảnh:** Cần chốt kiến trúc Bot ở Sảnh Chờ (thay vì thuần PvP ở ADR-011 mục 4), chặn gian lận đọc trước lựa chọn Giằng Co (`tugChoices`), xử lý thưởng Mực công bằng khi đối thủ bỏ cuộc sớm (`last_standing`), tối ưu hạn mức Firebase Spark (đặc biệt là reads từ heartbeat), và bổ sung Telemetry cục bộ phục vụ playtest kín.
- **Quyết định:**
  1. **Bot ở Sảnh Chờ (chính thức):** Chủ phòng được thêm/xóa Bot vào các ghế trống trong `LobbyPage.tsx` và chọn độ khó `easy` / `normal` / `hard`.
  2. **Thưởng Mực theo trạng thái trận (`GameState.hasBots`):** `createGame` gắn `hasBots = players.some(p => p.isBot)` (không suy từ `room.mode`), `profileService.recordMatchReward` áp dụng mức `botWin: 15` / `botLoss: 8` khi `hasBots === true`. Trường hợp thắng `last_standing` do đối thủ bỏ cuộc/mất kết nối vẫn nhận thưởng dù `< 5` lượt.
  3. **Commit-Reveal Giằng Co & Ngưỡng Mất Kết Nối Spark:** `tugChoices` áp dụng Commit-Reveal (`commitTugChoice`, `revealTugChoice`, `submitBotTugChoice`) kèm grace timer 2500ms để đợi reveal trước khi phân giải; `heartbeat` 20s + `visibilitychange`, cảnh báo mất kết nối 30s, đổi Host 45s (`firestore.rules` `45000`), và Host tự xử thua người chơi mất kết nối 90s.
  4. **Telemetry cục bộ (`telemetryService.ts`):** Ghi nhận 10 sự kiện playtest S6 vào `localStorage` (`vitrace_telemetry_v1`, ring buffer 1000 sự kiện, 0 Firestore writes), kèm mục xuất JSON & xóa dữ liệu trong `SettingsModal.tsx`.

## ADR-020: HOTFIX H1–H5 — Đồng bộ Cấu hình 60s, Hoàn trả Trùng Huyền thoại Tương thích Spark Rules & Sửa UX Hướng dẫn/Onboarding/Thẻ Bút (`2026-12-01`)
- **Trạng thái:** Accepted
- **Bối cảnh:** Kiểm toán trước phát hành phát hiện 5 lỗi UX/đồng bộ dữ liệu: (H1) `GuideModal.tsx` in nguyên placeholder `{common}`, nói nhầm `10 giây` / `18 cây Bút` / `6/4/2`; (H2) `ECONOMY_CONFIG.match.turnDurationSeconds` vẫn ghi `10` trong khi `MatchPage.tsx` chạy `60s` và vẫn bật cờ `isRookieTimer`; (H3) `duplicateRefund.legendary = 300` khiến 1 lần `rollPen()` trúng trùng Huyền thoại tăng ròng `+200 Mực`, vượt trần `+120` trong `firestore.rules:96` và gây lỗi đồng bộ Spark; (H4) `OnboardingModal.tsx` không xóa sẵn tên mặc định tiếng Việt `Người chơi ...`; (H5) `ActionChoiceModal.tsx` chưa hiện mô tả công dụng Bút đang cầm trên thẻ `Vẽ`.
- **Quyết định & Đánh đổi:**
  1. **Hạ `duplicateRefund.legendary` từ `300` xuống `200` (`economy.ts`, `i18n.ts`):** Giữ nguyên trần chống bơm Mực `<= +120` mỗi lần ghi trong `firestore.rules` (gói Spark không Cloud Functions), giúp 1 lần quay trúng trùng Huyền thoại tăng ròng `+100 Mực` (gấp 2× giá Roll) và đồng bộ Firestore thành công không bị `PERMISSION_DENIED`.
  2. **Thống nhất `turnDurationSeconds: 60` (`economy.ts`, `MatchPage.tsx`):** `MatchPage.tsx` đọc trực tiếp từ `ECONOMY_CONFIG.match.turnDurationSeconds` và gỡ `isRookieTimer` để không hiển thị badge `Tân thủ: 20s/lượt` sai lệch.
  3. **Sửa UX H1/H4/H5:** `GuideModal.tsx` đọc động từ `ECONOMY_CONFIG` & `DECK_STRUCTURE`/`ALL_PEN_IDS` (`6 Thường / 3 Hiếm / 2 Sử thi / 1 Huyền thoại`, `70 Bút`, `60 giây`, luật Vạch ở khe ADR-018, nút Đóng `>= 44px`); `OnboardingModal.tsx` xóa sẵn cả `Player ` và `Người chơi `; `ActionChoiceModal.tsx` hiển thị `penT.effect` trên thẻ `Vẽ` (giới hạn 3 dòng chống tràn mobile).
