# PROJECT_STATUS.md — Hiện trạng Dự án ViTrace

- **Cập nhật lần cuối:** `2026-12-01`
- **Nhánh Git:** `main`
- **Trạng thái Build / Test:**
  - `npm test`: **PASS** (**69/69** passed: `tests/resolver.test.ts` **61/61** + `tests/reward.test.ts` **8/8**; `tests/firestore.rules.test.ts` 11/11 skipped khi không có Firebase Emulator)
  - `tests/firestore.rules.test.ts` (trên Firebase Firestore Emulator): **PASS** (**11/11** passed, bao gồm kiểm tra Commit-Reveal `tugChoices`)
  - `npx tsc --noEmit`: **PASS** (0 lỗi)
  - `npm run build`: **PASS** (87 modules, 0 circular chunk; tách `vendor-react` 223.22 kB, `vendor-firebase` 515.07 kB, `index` 144.51 kB, `MatchPage` 137.24 kB, `game-engine` 79.72 kB, `game-config` 72.77 kB, `RollPage` 42.71 kB, `DeckPage` 17.58 kB, `LobbyPage` 13.62 kB vào `dist/`)
  - **GitHub Actions CI & Open-Source:** Đã bổ sung `.github/workflows/ci.yml` (`npm test`, `tsc --noEmit`, `npm run build`) và `CONTRIBUTING.md`.
  - Kiểm tra `DESIGN_RULES.md` & Mobile Playwright (`375×667` và `360×740`): **PASS** (0 `#000000`, 0 `box-shadow` có blur, 0 em-dash trong chuỗi UI, 0 tràn ngang, nút tương tác >= 44px, `Chốt` vừa khít viewport không cần cuộn)
  - **Bộ 70 Cây Bút (32 Thường / 21 Hiếm / 13 Sử Thi / 4 Huyền Thoại):** Đã hoàn tất đại tu cân bằng, counterplay & UX (ADR-015), đợt tối ưu Gacha/Audio/VFX/Hộp Bút/Rules (ADR-016), Luật Lối Thoát chỉ cho Vạch vô hạn + Cộng dồn Bẫy ẩn (ADR-018), Bot Sảnh Chờ + Thưởng Mực theo `hasBots` + Commit-Reveal Giằng Co + Telemetry 10 sự kiện S6 (ADR-019), và HOTFIX H1–H5 đồng bộ 60s, hoàn trả Huyền thoại `200`, Guide/Onboarding/ActionChoiceModal (ADR-020). Mô phỏng 4.000 ván 4 Bot Khó sau ADR-018: `AvgTurns 11.75 | Draw% 37.43% | T20% 2.48% | TugOfWar% 21.80% | Seats 24.02%–26.15%`.
  - **Firebase Hosting (`vitrace-3d2f0`):** Live tại `https://vitrace-3d2f0.web.app` (đã deploy đồng bộ `hosting` + `firestore.rules` ngày `2026-12-01`).

---

## 1. Chi tiết Bộ Test Hiện có (`69` Unit Tests + `11` Firestore Rules Tests)

### A. `tests/resolver.test.ts` (56 tests)
1. Khởi tạo trận 2P/3P/4P đúng góc xuất phát và Bút Chì khởi đầu.
2. Luật Đi cơ bản và va chạm cùng ô / đổi chỗ bật lại.
3. Vạch ở khe (`chi`, `ke`): chặn bước Đi qua khe và tự hết hạn.
4. Bút `muc`: đặt 3 Vạch thẳng hàng ở khe.
5. Bút `than`: đặt 2 Vạch tạo góc ở khe.
6. Bút `tay`: xóa nét trên ô và Vạch ở khe trong vùng 3×3.
7. Bút `gom`: đẩy nét & Vạch trong 3×3 đi 1 ô, xóa nét/vạch ra ngoài biên hoặc vi phạm Luật Lối Thoát.
8. Bút `keo` (ẩn, mất quyền Đi lượt sau) & `sap` (trượt thêm 1 ô).
9. Bút `bang` (trượt hết vệt, dừng trước Vạch) & `bay` (đẩy lùi 3 ô theo BFS về góc xuất phát).
10. Bút `cong` (tối đa 1 cặp/người, vẽ mới xóa cũ, ra ở cổng còn lại).
11. Bút `thuoc` (lao tối đa 3 ô, dừng trước Vạch) & `lo_xo` (nhảy 2 ô vượt qua 1 Vạch).
12. Bút `cau_vong` (bay tới ô trống, bỏ qua Vạch, kích hoạt hiệu ứng ô đáp).
13. Bút `hoan_vi` (đổi chỗ với đối thủ).
14. Bút `giay_can` (miễn nhiễm hiệu ứng ô 2 lượt kế).
15. Bút `hoa_ao` (đi xuyên Vạch 2 lượt kế).
16. Bút `phong_an` (khóa Đi đối thủ 2 lượt kế).
17. Luật Lối Thoát (`checkExitLaw`): chặn đặt Vạch làm kín đường tới Tâm của bất kỳ người chơi đang hoạt động nào (bỏ qua người đã bị loại, coi ô người bị loại là vật cản).
18. Bốc Bút mới có trọng số (10/6/3) từ 11 Bút còn lại, không trùng liền kề.
19. Giằng Co 2 người (Vòng > Chấm > Gạch, hòa đấu lại tối đa 3 vòng).
20. Giằng Co 3–4 người (cả 3 loại hoặc giống nhau -> hòa; 2 loại -> loại phe thua, người còn lại thắng hoặc đấu tiếp).
21. Hết 20 lượt: người có `bfsDistance` vòng Vạch gần Tâm nhất thắng.
22. `forfeitPlayer`: người còn lại duy nhất thắng ngay lập tức.
23. AFK 3 lượt liên tiếp -> bị loại, đứng yên làm vật cản.
24. `lastTurnActions` và `trail` (lưu tối đa 3 vị trí trước đó).
25. Bot AI (`rusher`, `blocker`, `leader_hunter`) chạy trọn trận không lỗi.
26. `center_tie` tại `(4,4)`: miễn trừ ô Tâm khỏi va chạm bật lại để nhiều người cùng đáp `(4,4)` (kể cả trượt/dịch chuyển) kích hoạt Giằng Co.
27. `forfeitPlayer` trong lúc `tug_of_war` (3P/4P): loại khỏi `contenders` và trao thắng ngay khi còn 1 người.
28. Loại toàn bộ người chơi do AFK (`activeAfterAfk.length === 0`): kết thúc trận ngay với người thắng tất định thay vì treo tới lượt 20.
29. Xóa/đè/đẩy mất 1 đầu Cổng `cong`: tự động dọn đầu Cổng còn lại tránh cổng chết.
30. Bút `gom`: dịch chuyển đồng thời toàn bộ `EdgeMark` trong vùng 3×3 rồi mới kiểm tra `checkExitLaw`.
31. Chuẩn hóa `DrawIntent` có mục tiêu không hợp lệ (ví dụ mục tiêu vừa bị loại do AFK đầu lượt) thành sự kiện `move_bounced` rõ ràng.
32–34. Các test bổ sung bao phủ edge-case `gom`, `tay`/`cong`, và `tug_of_war` forfeit đa người chơi.
35–40. Bộ test mở rộng 52 Bút (22 Thường / 15 Hiếm / 10 Sử thi / 5 Huyền thoại + `counteredBy`), cơ chế 2 pha `cau_vong` (kèm khắc chế bằng `tay`) & `thien_thach`, hiệu ứng neo `neo_muc` chặn `lo_xo`/`thuoc`, giải ấn `giai_an`, cắt vạch `cua_cat`, và smoke test Bot qua toàn bộ 52 Bút.

### B. `tests/firestore.rules.test.ts` (11 tests trên Firebase Firestore Emulator)
1. Người ngoài không thể liệt kê (`list`) danh sách `rooms` hoặc `players`.
2. Đối thủ không thể đọc `intents` khi `revealed == false`, không thể ghi đè `intents` của người khác, và không thể sửa `commitHash`/`turn`/`playerId` hoặc đảo `revealed` từ `true` về `false` (reveal-lock + `salt` verification).
3. Chỉ cho phép `create` trong `players` khi phòng đang `waiting`; Host chỉ được `update` dòng có `isBot == true`; ép `lastSeen == request.time`.
4. Chặn chiếm đoạt `recoveryIndex/{hash}` (`ownerUid` phải khớp `request.auth.uid` và kiểm tra hợp lệ với user-doc).
5. Người ngoài không thể đọc `users/{otherUid}`; khi `create` chỉ chấp nhận đúng 12 Bút khởi đầu trong `collection` và `deck` chỉ chứa Bút thuộc `collection`.
6. Chủ tài khoản không thể tự tăng `ink > +120` trong một lần ghi.
7. Bổ sung kiểm tra `tugChoices/${round}_${playerId}`, `RoomSeat` transaction `joinRoom`, và các ràng buộc bảo mật Online hardening (`11/11` passed trên Emulator).

---

## 2. Kết quả Mô phỏng Cân bằng Mới nhất (`70` Bút, sau ADR-018)

- **Mô phỏng 4.000 ván 4P Bot Khó (70 Bút: 32 Thường / 21 Hiếm / 13 Sử Thi / 4 Huyền Thoại):**
  - **Chỉ số ván:** `AvgTurns 11.75` | `Draw% 37.43%` | `T20% 2.48%` | `TugOfWar% 21.80%`
  - **Tỉ lệ thắng theo góc (Seats):** `24.02%–26.15%` (cân bằng giữa 4 góc xuất phát)
  - **Tỉ lệ thắng theo bậc độ hiếm:** **Common** `20.37%`, **Rare** `19.02%`, **Epic** `17.05%`, **Legendary** `19.20%` (phẳng, không có lạm phát pay-to-win)

---

## 3. Kiểm toán Bảo mật Firestore & Hạn mức Gói Spark

- **Bảo vệ cứng bởi Rules + Commit-Reveal + Online Hardening:**
  - `recoveryCode` (16 ký tự) không lưu trên `users/{uid}`, chỉ tra bằng `getDoc` qua `recoveryIndex/{sha256}`; chặn ghi đè `ownerUid` và xác thực đối chiếu user-doc (`recoveryIndex` user-doc validation) để chống chiếm đoạt mã.
  - `intents` dùng Commit-Reveal (`commitHash` trước, `revealed: true` một chiều sau), reveal-lock + xác thực `salt`, khóa bất biến `commitHash`/`turn`/`playerId`, chặn đối thủ đọc trước hoặc ghi đè.
  - `RoomSeat` transaction `joinRoom`: cấp ghế nguyên tử qua transaction khi vào phòng.
  - `tugChoices/${round}_${playerId}`: áp dụng Commit-Reveal (`commitHash` trước, `revealed: true` một chiều sau, kèm `salt` + grace timer 2500ms) và tách theo từng vòng/người chơi, kết hợp `resolvingTugKeyRef` ở client để chống race / xử lý trùng lặp.
  - `onAuthStateChanged` sync: đồng bộ trạng thái phiên đăng nhập Firebase Auth nhất quán.
  - `players` tách thành subcollection, chỉ cho phép `list` với thành viên phòng, `create` khi phòng `waiting`, Host chỉ sửa được Bot (`isBot == true`), và ép `lastSeen == request.time` (`heartbeat` 20s + `visibilitychange`, cảnh báo mất kết nối 30s, tự động chuyển Host sau 45s, Host xử thua sau 90s).
  - `users/{uid}` khi `create` chỉ được sở hữu đúng 12 Bút khởi đầu và `deck` phải nằm trong `collection`.
  - Ghi kết quả lượt bằng `runTransaction` kiểm tra `currentTurn === expectedTurn` (`src/services/roomService.ts`) và lưu `lastTurnIntentsJson` để các client xác minh tất định (`lastTurnIntentsJson` deterministic verification).
- **Giới hạn cố hữu của Gói Spark (không có Cloud Functions):**
  - Dù `firestore.rules` chặn tăng `ink > +120` trong một lần ghi, **gói Spark không có Cloud Functions nên không thể ngăn chặn hoàn toàn việc client gọi nhiều lần cập nhật (`multi-update`) để tích lũy Mực bất hợp pháp**. Việc khóa triệt để kinh tế Mực đòi hỏi chuyển sang Cloud Functions / server-authoritative.
  - `seed` và `matchStateJson` (chứa `marks` Keo/Bẫy ẩn) nằm trên `rooms/{code}` để Host chạy `resolveTurn`, nên máy của Host có thể inspect nếu mở DevTools; bù lại mọi client đều tự chạy lại `resolveTurn` (`src/pages/MatchPage.tsx`) để phát hiện nếu Host gian lận sửa kết quả.
- **Đo đạc thực tế chi phí Spark trên Emulator (`scripts/measure-spark-reads.ts`, 50.000 reads/ngày, 20.000 writes/ngày):**
  - 1 trận 4P, 12 lượt (~4 phút, bao gồm `onSnapshot(players)` của 4 người chơi khi heartbeat mỗi 20s): **326 reads, 183 writes** → Sức chứa gói Spark: **153 trận/ngày (theo reads), 109 trận/ngày (theo writes)**.

---

## 4. Việc Cần Làm Tiếp (Cần Hạ tầng Ngoài / Người Thật)
1. **Thử kín 3–5 người thật:** [docs/AI/PLAYTEST_SCRIPT.md](./PLAYTEST_SCRIPT.md) đã sẵn sàng kèm Telemetry cục bộ 10 sự kiện S6 và nút xuất JSON trong `Cài đặt` (`SettingsModal`).
2. **Hạ tầng Firebase Console (ngoài repo):** Bật **Anonymous Sign-In** (hiện đang trả về `auth/admin-restricted-operation` cho khách chưa đăng nhập), bật **App Check**, và cấu hình Firestore TTL cho field `expiresAt`. (`firestore.rules` và `hosting` đã deploy đồng bộ ngày `2026-12-01`).
3. **Theo dõi cân bằng thực tế:** Tiếp tục thu thập JSON Telemetry từ playtest người thật để đánh giá tỉ lệ thắng/bị lãng phí của Bộ 70 Bút và hiệu ứng Kingmaker 4P.
