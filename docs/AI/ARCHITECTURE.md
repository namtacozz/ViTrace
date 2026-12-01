# ARCHITECTURE.md — Bản đồ Kiến trúc Mã nguồn ViTrace

## 1. Cấu trúc Thư mục Thực tế

```text
ViTrace/
├── .github/workflows/ci.yml           # GitHub Actions CI (npm test, tsc --noEmit, npm run build)
├── CONTRIBUTING.md                    # Hướng dẫn đóng góp, ranh giới kiến trúc & cổng kiểm tra
├── vite.config.ts                     # Cấu hình Vite + manualChunks (vendor-react, vendor-firebase, game-engine, game-config)
├── public/
│   └── logo.png                       # Logo ViTrace chính thức (icon, favicon, Home hero)
├── docs/
│   ├── GDD.md                         # Game Design Document (đã cập nhật Vạch ở khe)
│   ├── FIREBASE_SETUP.md              # Hướng dẫn cấu hình Firebase (Auth Email/Google, Firestore, Rules)
│   └── AI/                            # Bộ nhớ dự án cho AI Agent (tài liệu này)
├── src/
│   ├── App.tsx                        # Điều hướng chính (Home + lazy-load Lobby, Match, Deck, Roll qua Suspense) + OnboardingModal + AuthModal
│   ├── main.tsx                       # Entry point React
│   ├── config/                        # Cấu hình tĩnh (ZERO DOM / React / Firebase)
│   │   ├── pens.ts                    # 70 Bút (32/21/13/4), ma trận counteredBy, PenTargetType, Bộ khởi đầu
│   │   ├── economy.ts                 # Thưởng Mực (50/25 & Bot 15/8), giá Roll 100, hoàn trùng 20/50/120/200, Pity 10/30/80, lượt 60s, heartbeat/disconnect
│   │   └── i18n.ts                    # Từ điển song ngữ vi / en cho toàn bộ 70 Bút, Auth, Lobby Bot, Telemetry
│   ├── engine/                        # Lõi luật tất định (ZERO DOM / React / Firebase)
│   │   ├── types.ts                   # GameState (hasBots), PlayerState (trail, anchoredTurns), EdgeMark, BoardMark, LastTurnAction
│   │   ├── prng.ts                    # Mulberry32 seeded PRNG
│   │   ├── pathfinding.ts             # 9x9 BFS theo khe, normalizeEdge, isEdgeBlocked, checkExitLaw, checkPermanentExitLaw
│   │   ├── resolver.ts                # createGame, matchHasBots, resolveTurn (70 Bút, 2-phase setup, anchor/cleanse), resolveTugOfWar, forfeitPlayer
│   │   └── bot.ts                     # chooseBotIntent, chooseBotTugOfWar (dùng cho cả ghế Bot ở Sảnh Chờ và tests/balance.sim.ts)
│   ├── audio/
│   │   ├── soundEngine.ts             # Web Audio API procedural SFX (Master Gain + Compressor, volume, vibrate)
│   │   └── musicEngine.ts             # BGM theo theme (light/dark-obsidian) & scene (home/match), crossfade 800ms & ducking
│   ├── services/
│   │   ├── firebase.ts                # Khởi tạo Firebase an toàn (isFirebaseConfigured, createGoogleAuthProvider)
│   │   ├── authService.ts             # Firebase Auth Username+Password (@vitrace.app + usernames/{name}) & Google Sign-In
│   │   ├── profileService.ts          # Đồng bộ hồ sơ người chơi (Guest/Auth), Mực (theo hasBots + last_standing), Bộ 12 Bút, Pity, Avatar, recentMatches
│   │   ├── roomService.ts             # Phòng mã 5 ký tự (Firebase Host-authoritative + LocalStorage fallback), Commit-Reveal lượt & Giằng Co, heartbeat 20s / hostStale 45s / forfeit 90s
│   │   └── telemetryService.ts        # Telemetry 10 sự kiện S6 lưu localStorage (vitrace_telemetry_v1, ring buffer 1000, xuất JSON, 0 Firestore)
│   ├── styles/
│   │   └── tokens.css                 # 2 theme Cozy + Auth/Counter/Aura utility classes + animations
│   ├── components/
│   │   ├── common/
│   │   │   ├── PenVisuals.tsx         # PenIcon (52 bút), PenEffectMiniGrid (5x5), AvatarIcon (6 linh vật)
│   │   │   └── RaritySparkles.tsx     # Ngôi sao 4 cánh lấp lánh trên thẻ Epic & Legendary
│   │   ├── gacha/
│   │   │   ├── GachaCinematicCanvas.tsx # Canvas 2D 60fps hiệu ứng sao băng, fake-out sét nứt, nổ theo 4 bậc + nút Bỏ qua
│   │   │   └── GachaRevealOverlay.tsx # Sân khấu nổ hũ toàn màn hình (Roll x1 & lưới 5x2 Roll x10)
│   │   ├── match/
│   │   │   └── MatchVfxOverlay.tsx    # Banner báo bốc Bút Huyền Thoại & Callout thi triển bút
│   │   ├── layout/
│   │   │   ├── ThemeContext.tsx       # State theme, lang, muted, profile, authUser
│   │   │   └── AppShell.tsx           # Topbar một hàng (Logo, Auth/Profile, Mực, Theme, VI/EN, Cài đặt, Âm thanh)
│   │   ├── board/
│   │   │   ├── GameBoard.tsx          # Bàn cờ 9x9, Vạch ở khe, MarkDoodleIcon cho toàn bộ bẫy/dấu mới, ghost preview
│   │   │   └── BoardCastCanvas.tsx    # Canvas 2D 60fps VFX thi triển bút (vòng cung dịch chuyển, thiên thạch, tia lăng kính)
│   │   ├── hud/
│   │   │   ├── ActionChoiceModal.tsx  # Modal chọn Đi / Vẽ đầu lượt
│   │   │   ├── ChatLogPanel.tsx       # Nhật ký lượt (hover tô sáng bàn cờ) & Trò chuyện trong trận
│   │   │   ├── CornerPlayerCard.tsx   # Thẻ 4 người chơi ở 4 góc quanh bàn cờ
│   │   │   └── MatchHud.tsx           # TopBar (đồng hồ 60s), bảng điều khiển Chốt / Chọn Lại
│   │   └── modals/
│   │       ├── AuthModal.tsx          # Đăng nhập / Đăng ký bằng Username+Password hoặc Google Gmail
│   │       ├── OnboardingModal.tsx    # Nhập tên + chọn linh vật lần đầu
│   │       ├── GuideModal.tsx         # Hướng dẫn tương tác 60 giây (4 bước)
│   │       ├── SettingsModal.tsx      # Tài khoản, Avatar, Thống kê, Telemetry Playtest (Xuất JSON / Xóa), Đăng xuất
│   │       ├── TugOfWarModal.tsx      # Giằng Co 5 giây (Vòng / Chấm / Gạch) với trạng thái committed trước khi reveal
│   │       └── MatchResultModal.tsx   # Kết quả trận, Mực nhận được (theo hasBots), Chơi lại
│   └── pages/
│       ├── HomePage.tsx               # Home Hub (chọn 2P/3P/4P, Tạo phòng, Vào phòng mã 5 ký tự)
│       ├── LobbyPage.tsx              # Sảnh chờ (mã 5 ký tự, sao chép mã/link, thêm/xóa Bot & chọn độ khó, Ready, Deck preview)
│       ├── MatchPage.tsx
│       ├── DeckPage.tsx               # Hộp Bút 70 cây + modal chi tiết kèm chip "Khắc chế bởi"
│       └── RollPage.tsx               # Gacha 4 bậc (71.5%/20.5%/6.8%/1.2%) + Reel + Cinematic Overlay
└── tests/
    ├── resolver.test.ts               # 61 unit tests (70 Bút, Vạch ở khe, 2-phase, anchor/cleanse, checkPermanentExitLaw)
    ├── reward.test.ts                 # 8 unit tests thưởng Mực theo GameState.hasBots, last_standing & bất biến H2/H3 (60s, duplicateRefund <= +120)
    ├── firestore.rules.test.ts        # 11 tests bảo mật Firestore Rules + Commit-Reveal tugChoices (chạy trên Emulator)
    └── balance.sim.ts                 # Mô phỏng hàng loạt trận Bot kiểm tra cân bằng 70 Bút
```

---

## 2. Ranh giới Kiến trúc Bất khả Xâm phạm

1. **`src/engine/` & `src/config/`:** Tuyệt đối **KHÔNG** import `react`, `react-dom`, `firebase`, `window`, hay `document`. Mọi hàm phải thuần tất định để chạy độc lập trong Vitest và dễ dàng chuyển sang server/Cloud Functions sau này.
2. **`src/styles/` & UI:** Mọi màu sắc phải đi qua CSS variables trong `tokens.css`. Tuyệt đối không `#000000`, không `box-shadow` có blur, không em-dash (`—`) trong chuỗi hiển thị.

---

## 3. Mô hình Dữ liệu Trọng tâm

### Vạch ở khe (`EdgeMark`) vs Nét trên ô (`BoardMark`)
- **Khe ngang (`orientation: 'h'`):** Khe giữa `(x, y)` và `(x, y+1)` với `x ∈ [0..8]`, `y ∈ [0..7]`.
- **Khe dọc (`orientation: 'v'`):** Khe giữa `(x, y)` và `(x+1, y)` với `x ∈ [0..7]`, `y ∈ [0..8]`.
- `normalizeEdge(cell, side)` chuyển đổi cạnh của một ô bất kỳ thành `EdgeCoord` chuẩn hóa.
- Tường (`chi`, `ke`, `muc`, `than`) nằm trong `gameState.edges` (`EdgeMark[]`).
- Hiệu ứng mặt ô (`glue`, `wax`, `ice`, `portal`, `trap`) nằm trong `gameState.marks` (`BoardMark[]`).

### Luồng Xử lý Một Lượt trong `MatchPage.tsx`
1. Đồng hồ 60 giây gắn chặt với `{ turn, secondsLeft }` (tránh race condition chuyển lượt).
2. Chủ phòng (`isHost`) tự động gửi intent của Bot qua `chooseBotIntent`.
3. Người chơi chọn `Đi` hoặc `Vẽ` từ `ActionChoiceModal` (ADR-008), chọn mục tiêu trên `GameBoard` (kiểm tra `checkPermanentExitLaw` cho Vạch vô hạn theo ADR-018) và bấm `Chốt` ở bảng điều khiển trái (hoặc `Chọn Lại` trước khi chốt).
4. Khi tất cả người chơi active đã chốt hoặc hết giờ, chủ phòng gọi `resolveTurn(gameState, intentsMap)` rồi `commitHostResolution`; nếu phát sinh Giằng Co (`tug_of_war`), `tugChoices` dùng Commit-Reveal (`commitTugChoice` -> `revealTugChoice`) kèm grace timer 2500ms (ADR-019).
5. Client chạy hoạt cảnh 3 pha (2.1s): Hiện Vạch/Nét → Bốc Bút/Trạng thái → Di chuyển/Trượt/Bẫy/Cổng.
6. Trong suốt trận online, mỗi client gửi `heartbeat` mỗi 20s + `visibilitychange`; cảnh báo mất kết nối hiện sau 30s, tự chuyển Host sau 45s (`migrateHostIfStale`), và Host tự xử thua người chơi mất kết nối quá 90s.
