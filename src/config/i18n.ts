import type { PenId } from './pens';
export type { PenId };

export type Language = 'vi' | 'en';

export function formatInk(amount: number, lang: Language): string {
  return new Intl.NumberFormat(lang === 'vi' ? 'vi-VN' : 'en-US').format(amount);
}

export type RarityKey = 'common' | 'rare' | 'epic' | 'legendary';

export interface PenTranslation {
  name: string;
  effect: string;
  rangeLabel: string;
  durationLabel: string;
  step1Hint: string;
  step2Hint?: string;
  lockActionLabel: string;
}

export interface I18nDictionary {
  app: {
    title: string;
    subtitle: string;
    ink: string;
    loading: string;
    offlineBadge: string;
    onlineBadge: string;
    close: string;
    cancel: string;
    confirm: string;
    save: string;
    saved: string;
    retry: string;
    copy: string;
    copied: string;
    back: string;
  };
  nav: {
    home: string;
    lobby: string;
    deck: string;
    roll: string;
    settings: string;
  };
  themes: {
    label: string;
    light: string;
    darkObsidian: string;
  };
  audio: {
    mute: string;
    unmute: string;
    soundOn: string;
    soundOff: string;
  };
  rarities: Record<RarityKey, string>;
  home: {
    heroTitle: string;
    heroDesc: string;
    quickBot: string;
    quickBotDesc: string;
    passAndPlay: string;
    passAndPlayDesc: string;
    createRoom: string;
    createRoomDesc: string;
    createLocalRoom: string;
    localRoomBadge: string;
    localModeHint: string;
    joinRoom: string;
    roomCodeLabel: string;
    roomCodePlaceholder: string;
    joinBtn: string;
    seatsLabel: string;
    playersCount: string;
    howToPlay: string;
    interactiveGuide: string;
    boardPreviewCaption: string;
    recentMatches: string;
    dailyGoal: string;
    dailyMatchesProgress: string;
    dailyUsedLabel: string;
    dailyRewardRuleNote: string;
    botDifficultyLabel: string;
    diffEasy: string;
    diffNormal: string;
    diffHard: string;
    botRewardNote: string;
    playNow: string;
    customize: string;
    todaySummary: string;
    rollPriceHint: string;
    enoughInkToRoll: string;
    gachaCanRollCount: string;
    gachaNeedInk: string;
    onlineSoonChip: string;
    ownedPensCount: string;
    guideDuration: string;
    dailyRemainingShort: string;
    playPassAndPlay: string;
    noRecentMatches: string;
    rule1: string;
    rule2: string;
    rule3: string;
    rule4: string;
  };
  lobby: {
    title: string;
    roomCode: string;
    copyInvite: string;
    seatsTitle: string;
    hostTag: string;
    botTag: string;
    readyTag: string;
    waitingTag: string;
    emptySeat: string;
    addBot: string;
    removeBot: string;
    readyBtn: string;
    unreadyBtn: string;
    startBtn: string;
    leaveBtn: string;
    countdownTitle: string;
    needMorePlayers: string;
    waitingReady: string;
    selectedDeck: string;
    offlineNotice: string;
    seatCountLabel: string;
    ready: string;
    unready: string;
    lobbyTipsTitle: string;
    unsavedCloseNote: string;
  };
  match: {
    turnLabel: string;
    timerLabel: string;
    centerCell: string;
    moveAction: string;
    drawAction: string;
    confirmAction: string;
    lockedAction: string;
    selectDirection: string;
    selectTarget: string;
    exitLawBlocked: string;
    centerForbidden: string;
    currentPen: string;
    noTargetNeeded: string;
    up: string;
    down: string;
    left: string;
    right: string;
    statusGlued: string;
    statusSealed: string;
    statusGhost: string;
    statusTracing: string;
    statusAfk: string;
    tugOfWarTitle: string;
    tugOfWarDesc: string;
    tugCircle: string;
    tugDot: string;
    tugLine: string;
    tugRound: string;
    tugCenterTitle: string;
    tugCenterSub: string;
    tugTurn20Title: string;
    tugTurn20Sub: string;
    tugPicking: string;
    tugReady: string;
    tugTieReplay: string;
    tugRoundWinner: string;
    youBadge: string;
    autoMovedDir: string;
    resultVictory: string;
    resultDefeat: string;
    resultDraw: string;
    inkEarned: string;
    dailyCapNote: string;
    shortMatchNote: string;
    playAgain: string;
    backToLobby: string;
    backToHome: string;
    leaveMatch: string;
    logTitle: string;
    playerLabel: string;
    botThinking: string;
    passTurnPrompt: string;
    distanceToCenter: string;
    lastTurn: string;
    defaultAutoHint: string;
    lockedWaiting: string;
    unlockChoice: string;
    leaveMatchWarning: string;
    startCorner: string;
    clickPenHint: string;
    pickEdgeHint: string;
    pickMoveHint: string;
    pickDrawHint: string;
    lockMissingMove: string;
    lockMissingDraw: string;
    autoDirHint: string;
    rookieTimerBadge: string;
    shortMatchNoInk: string;
    matchForfeited: string;
    matchLost: string;
    passHandoverTitle: string;
    passHandoverDesc: string;
    passHandoverBtn: string;
    rankingsTitle: string;
    mostUsedPen: string;
    reviewBoard: string;
    backToResult: string;
    instrPickMoveOrDraw: string;
    instrPickDrawTarget: string;
    instrLocked: string;
    instrResolving: string;
    stepUnit: string;
    cancel: string;
    skipAnimations: string;
    hideHints: string;
    rookieHints: string[];
    menuTitle: string;
    howInkCalculated: string;
    botInkShort: string;
    pvpInkShort: string;
    passModalTitle: string;
    passModalDesc: string;
    lockPickDirection: string;
    lockMissingTarget: string;
    lockReadyMove: string;
    lockReadyDraw: string;
    instrPickPortal2: string;
    instrPickDirection: string;
    stayInMatch: string;
    leaveConfirmBtn: string;
    youLeftMatch: string;
    stepLegendHint: string;
    switchOn: string;
    switchOff: string;
    rechooseBtn: string;
    lockInBtn: string;
    actionChoiceTitle: string;
    actionChoiceMoveDesc: string;
    actionChoiceDrawDesc: string;
    chatTab: string;
    logTab: string;
    chatAndLogTitle: string;
    chatPlaceholder: string;
    chatSend: string;
    chatEmpty: string;
    logEmpty: string;
    hoverCoordHint: string;
    penHeldLabel: string;
    penDeckLabel: string;
    turnTimerLabel: string;
    playerOrderLabel: string;
    viewDeckBtn: string;
    deckModalTitle: string;
    unknownPenLabel: string;
    revealedCountLabel: string;
    legendaryDrawnBanner: string;
    penCastBanner: string;
    opponentDisconnectedWarning: string;
  };
  deck: {
    title: string;
    subtitle: string;
    currentDeck: string;
    collection: string;
    requirement: string;
    validDeck: string;
    invalidDeck: string;
    saveDeck: string;
    resetStarter: string;
    inDeck: string;
    locked: string;
    lockedRollHint: string;
    filterAll: string;
    addToDeck: string;
    removeFromDeck: string;
    countFormat: string;
    noChanges: string;
    deckSaved: string;
    unsavedDeckWarning: string;
  };
  roll: {
    title: string;
    subtitle: string;
    rollOne: string;
    rollTen: string;
    rollAgain: string;
    remainingInk: string;
    costLabel: string;
    notEnoughInk: string;
    pityRare: string;
    pityLegendary: string;
    milestoneTitle: string;
    pityRareRemaining: string;
    pityLegendaryRemaining: string;
    unopenedPensCount: string;
    openingBox: string;
    ratesTitle: string;
    ratesDesc: string;
    newPenBadge: string;
    duplicateBadge: string;
    refundText: string;
    collectionProgress: string;
    playOneToEarn: string;
    recentRollsTitle: string;
    suggestedTargetTitle: string;
    detailsBtn: string;
    ratesSectionTitle: string;
    pityGuaranteedTitle: string;
    refundSectionTitle: string;
    jackpotTitle: string;
    epicRevealTitle: string;
    rareRevealTitle: string;
    commonRevealTitle: string;
    claimBtn: string;
    rollAgainOne: string;
    rollAgainTen: string;
    tenResultsTitle: string;
    skipReveal: string;
  };
  settings: {
    title: string;
    profileGroup: string;
    displayName: string;
    displayNamePlaceholder: string;
    deviceId: string;
    recoveryCode: string;
    recoveryOnlineOnly: string;
    showCode: string;
    hideCode: string;
    onboardingTitle: string;
    onboardingPrompt: string;
    chooseAvatar: string;
    startPlaying: string;
    restoreTitle: string;
    restorePlaceholder: string;
    restoreBtn: string;
    restoreSuccess: string;
    appearanceGroup: string;
    languageLabel: string;
    soundLabel: string;
    connectionGroup: string;
    firebaseConnected: string;
    firebaseOffline: string;
    statsTitle: string;
    matchesToday: string;
    totalWins: string;
    totalMatches: string;
    telemetryGroup: string;
    telemetryStoredCount: string;
    telemetryExportBtn: string;
    telemetryExported: string;
    telemetryClearBtn: string;
    telemetryCleared: string;
    telemetryLocalOnlyNote: string;
  };
  errors: {
    invalidRoomCode: string;
    roomNotFound: string;
    roomFull: string;
    networkError: string;
    invalidDeckSize: string;
    invalidRecoveryCode: string;
    connectionLost: string;
    notEnoughInkToRoll: string;
    unknownError: string;
  };
  pens: Record<PenId, PenTranslation>;
}

const vi: I18nDictionary = {
  app: {
    title: 'ViTrace',
    subtitle: 'Tranh Tâm',
    ink: 'Mực',
    loading: 'Đang tải...',
    offlineBadge: 'Cục bộ',
    onlineBadge: 'Trực tuyến',
    close: 'Đóng',
    cancel: 'Hủy',
    confirm: 'Xác nhận',
    save: 'Lưu thay đổi',
    saved: 'Đã lưu',
    retry: 'Thử lại',
    copy: 'Sao chép',
    copied: 'Đã sao chép',
    back: 'Quay lại',
  },
  nav: {
    home: 'Trang chủ',
    lobby: 'Phòng chơi',
    deck: 'Hộp Bút',
    roll: 'Gacha',
    settings: 'Cài đặt',
  },
  themes: {
    label: 'Giao diện',
    light: 'Kem Sữa',
    darkObsidian: 'Đá Đen',
  },
  audio: {
    mute: 'Tắt tiếng',
    unmute: 'Bật tiếng',
    soundOn: 'Âm thanh: Bật',
    soundOff: 'Âm thanh: Tắt',
  },
  rarities: {
    common: 'Thường',
    rare: 'Hiếm',
    epic: 'Sử thi',
    legendary: 'Huyền thoại',
  },
  home: {
    heroTitle: 'Đua về ô Tâm bằng {count} cây Bút',
    heroDesc: 'Mỗi lượt chọn Đi hoặc Vẽ đồng thời. Đọc ý đối thủ, giữ lối thoát và chạm ô Tâm trước.',
    quickBot: 'Đấu với Bot',
    quickBotDesc: 'Luyện tập ngay không cần mạng với 1 đến 3 Bot thông minh.',
    passAndPlay: 'Chơi chung máy',
    passAndPlayDesc: '2 đến 4 người luân phiên chọn lệnh bí mật trên cùng thiết bị.',
    createRoom: 'Tạo phòng online',
    createRoomDesc: 'Sinh mã 5 ký tự để mời bạn bè cùng thi đấu.',
    createLocalRoom: 'Chơi cục bộ',
    localRoomBadge: 'Phòng cục bộ',
    localModeHint: 'Chơi trên thiết bị này với Bot hoặc chuyền tay',
    joinRoom: 'Vào phòng bằng mã',
    roomCodeLabel: 'Mã phòng (5 ký tự)',
    roomCodePlaceholder: 'Ví dụ: A7K2M',
    joinBtn: 'Vào phòng',
    seatsLabel: 'Số người chơi',
    playersCount: 'người',
    howToPlay: 'Luật chơi nhanh',
    interactiveGuide: 'Hướng dẫn',
    boardPreviewCaption: 'Bàn cờ 9×9: xuất phát từ góc, chạm ô Tâm trước để thắng',
    recentMatches: 'Trận gần đây',
    dailyGoal: 'Thưởng Mực hôm nay',
    dailyMatchesProgress: 'Thưởng Mực hôm nay: còn {left}/12 trận',
    dailyUsedLabel: 'Đã dùng {used}/12 trận thưởng hôm nay (còn {left})',
    dailyRewardRuleNote: 'Tính các trận từ 5 lượt trở lên (gồm cả đấu Bot)',
    botDifficultyLabel: 'Độ khó Bot',
    diffEasy: 'Dễ',
    diffNormal: 'Thường',
    diffHard: 'Khó',
    botRewardNote: 'Đấu Bot: +15 thắng / +8 thua | Đấu người: +50 thắng / +25 thua',
    playNow: 'Chơi ngay',
    customize: 'Tùy chỉnh',
    todaySummary: 'Hôm nay',
    rollPriceHint: 'Cần {cost} Mực, bạn có {ink}',
    enoughInkToRoll: 'Đủ Mực để Roll',
    gachaCanRollCount: 'Có thể Roll {count} lần',
    gachaNeedInk: 'Cần thêm {need} Mực',
    onlineSoonChip: 'Chơi online: sắp ra mắt',
    ownedPensCount: '{owned}/{total} Bút',
    guideDuration: '60 giây',
    dailyRemainingShort: 'Đã nhận {used}/{cap} trận thưởng',
    playPassAndPlay: 'Chơi chung máy',
    noRecentMatches: 'Chưa có trận đấu nào. Hãy thử 1 trận với Bot!',
    rule1: 'Lưới 9×9, xuất phát từ góc và chạy đua về ô Tâm.',
    rule2: 'Mỗi lượt có 60 giây chọn Đi (4 hướng) hoặc Vẽ (dùng Bút đang cầm).',
    rule3: 'Chỉ vạch vĩnh viễn (Bút Sắt, Compa) và xóa ô mới bị chặn nếu bịt kín mọi đường về Tâm; vạch có thời hạn đặt tự do.',
    rule4: 'Chỉ Vẽ mới bốc Bút mới từ 11 Bút còn lại trong Bộ 12.',
  },
  lobby: {
    title: 'Sảnh chờ',
    roomCode: 'Mã phòng',
    copyInvite: 'Chép link mời',
    seatsTitle: 'Danh sách chỗ ngồi',
    hostTag: 'Chủ phòng',
    botTag: 'Bot',
    readyTag: 'Sẵn sàng',
    waitingTag: 'Đang chờ',
    emptySeat: 'Chỗ trống',
    addBot: 'Thêm Bot',
    removeBot: 'Xóa Bot',
    readyBtn: 'Sẵn sàng',
    unreadyBtn: 'Hủy sẵn sàng',
    startBtn: 'Bắt đầu trận',
    leaveBtn: 'Rời phòng',
    countdownTitle: 'Trận đấu bắt đầu sau',
    needMorePlayers: 'Cần ít nhất 2 người chơi để bắt đầu.',
    waitingReady: 'Chờ mọi người bấm Sẵn sàng.',
    selectedDeck: 'Bộ 12 Bút đang dùng',
    offlineNotice: 'Phòng chơi cục bộ trên thiết bị này.',
    seatCountLabel: 'Số chỗ',
    ready: 'Sẵn sàng',
    unready: 'Hủy sẵn sàng',
    lobbyTipsTitle: 'Mẹo & Luật tóm tắt',
    unsavedCloseNote: 'Đóng sẽ hủy thay đổi chưa xác nhận',
  },
  match: {
    turnLabel: 'Lượt',
    timerLabel: 'Thời gian',
    centerCell: 'Ô Tâm',
    moveAction: 'Đi',
    drawAction: 'Vẽ',
    confirmAction: 'Khóa lệnh',
    lockedAction: 'Đã khóa',
    selectDirection: 'Chọn hướng di chuyển',
    selectTarget: 'Chọn ô mục tiêu trên bản đồ',
    exitLawBlocked: 'Vi phạm Luật Lối Thoát',
    centerForbidden: 'Không được vẽ lên ô Tâm',
    currentPen: 'Bút đang cầm',
    noTargetNeeded: 'Bút này tự kích hoạt khi khóa lệnh',
    up: 'Lên',
    down: 'Xuống',
    left: 'Trái',
    right: 'Phải',
    statusGlued: 'Dính Keo',
    statusSealed: 'Phong Ấn',
    statusGhost: 'Hóa Ảo',
    statusTracing: 'Giấy Can',
    statusAfk: 'Bỏ cuộc',
    tugOfWarTitle: 'Giằng Co tại ô Tâm',
    tugOfWarDesc: 'Nhiều người cùng chạm đích! Chọn 1 nét trong 5 giây: Vòng thắng Chấm, Chấm thắng Gạch, Gạch thắng Vòng.',
    tugCircle: 'Vòng',
    tugDot: 'Chấm',
    tugLine: 'Gạch',
    tugRound: 'Lần {n}/3',
    tugCenterTitle: 'Cùng chạm Tâm',
    tugCenterSub: 'Nhiều người cùng đứng trên ô Tâm!',
    tugTurn20Title: 'Hết 20 lượt, hòa khoảng cách',
    tugTurn20Sub: 'Cùng khoảng cách tới Tâm, đấu Giằng Co phân thắng bại!',
    tugPicking: 'đang chọn',
    tugReady: 'đã chọn',
    tugTieReplay: 'Hòa, chọn lại (lần {n}/3)',
    tugRoundWinner: '{name} thắng lần này!',
    youBadge: 'Bạn',
    autoMovedDir: 'Hết giờ, tự đi {dir}',
    resultVictory: 'Chiến thắng!',
    resultDefeat: 'Thất bại',
    resultDraw: 'Hòa',
    inkEarned: 'Mực nhận được',
    dailyCapNote: 'Đã qua ngưỡng 12 trận/ngày (nhận 20% Mực).',
    shortMatchNote: 'Trận dưới 5 lượt không tính thưởng Mực.',
    playAgain: 'Chơi lại',
    backToLobby: 'Về sảnh',
    backToHome: 'Về trang chủ',
    leaveMatch: 'Rời trận',
    logTitle: 'Nhật ký lượt',
    playerLabel: 'Người chơi',
    botThinking: 'Bot đang suy nghĩ...',
    passTurnPrompt: 'Chuyển máy cho người chơi tiếp theo',
    distanceToCenter: 'Cách Tâm: {n} bước',
    lastTurn: 'Lượt trước',
    defaultAutoHint: 'Mặc định',
    lockedWaiting: 'Đã khóa, chờ đối thủ...',
    unlockChoice: 'Quay lại',
    leaveMatchWarning: 'Rời trận lúc này sẽ bị tính thua và nhận 0 Mực.',
    startCorner: 'Xuất phát',
    clickPenHint: 'Bấm vào bút để xem chi tiết',
    pickEdgeHint: 'Chọn khe (hoặc bấm ô để chọn 4 cạnh)',
    pickMoveHint: 'Chọn hướng đi trên bàn cờ',
    pickDrawHint: 'Chọn vị trí hoặc khe để vẽ',
    lockMissingMove: 'Chọn 1 ô hướng đi để khóa',
    lockMissingDraw: 'Chọn mục tiêu hợp lệ để khóa',
    autoDirHint: 'Hết giờ: đi {dir}',
    rookieTimerBadge: 'Tân thủ: 20s/lượt',
    shortMatchNoInk: 'Trận dưới 5 lượt chưa nhận Mực. Hãy đấu đủ 5 lượt trở lên!',
    matchForfeited: 'Bỏ cuộc',
    matchLost: 'Thất bại',
    passHandoverTitle: 'Chuyển máy cho {name}',
    passHandoverDesc: 'Bấm sẵn sàng để xem Bút và chọn lệnh bí mật.',
    passHandoverBtn: 'Tôi đã cầm máy',
    rankingsTitle: 'Bảng xếp hạng',
    mostUsedPen: 'Bút dùng nhiều nhất',
    reviewBoard: 'Xem lại trận',
    backToResult: 'Xem kết quả',
    instrPickMoveOrDraw: 'Chọn hướng để đi, hoặc bấm Vẽ',
    instrPickDrawTarget: 'Chọn khe để vẽ',
    instrLocked: 'Đã khóa, chờ đối thủ',
    instrResolving: 'Đang giải quyết lượt...',
    stepUnit: 'bước',
    cancel: 'Hủy',
    skipAnimations: 'Bỏ qua hoạt cảnh',
    hideHints: 'Tắt gợi ý',
    rookieHints: [
      'Bạn là ●, chạm vương miện trước',
      'Vẽ để chặn đường đối thủ',
      'Bút đổi sau mỗi lần Vẽ',
    ],
    menuTitle: 'Menu',
    howInkCalculated: 'Xem cách tính',
    botInkShort: '+{ink} Mực (đấu Bot)',
    pvpInkShort: '+{ink} Mực',
    passModalTitle: 'Lượt {turn} · Chuyển máy cho {name}',
    passModalDesc: 'Bàn cờ và Bút là công khai. Bấm để xem lựa chọn bí mật của bạn.',
    lockPickDirection: 'Chọn hướng để khóa',
    lockMissingTarget: 'Chọn mục tiêu để khóa',
    lockReadyMove: 'Khóa: đi {dir}',
    lockReadyDraw: 'Khóa: {action}',
    instrPickPortal2: 'Chọn ô cổng thứ hai',
    instrPickDirection: 'Chọn hướng thực hiện',
    stayInMatch: 'Ở lại',
    leaveConfirmBtn: 'Rời trận',
    youLeftMatch: 'Bạn đã rời trận',
    stepLegendHint: '◎ là số bước tới Tâm',
    switchOn: 'Bật',
    switchOff: 'Tắt',
    rechooseBtn: 'Chọn Lại',
    lockInBtn: 'Chốt',
    actionChoiceTitle: 'Chọn hành động lượt này',
    actionChoiceMoveDesc: 'Bước sang 1 ô kề hướng về Tâm',
    actionChoiceDrawDesc: 'Dùng bút hiện tại vẽ lên bàn cờ',
    chatTab: 'Trò chuyện',
    logTab: 'Nhật ký',
    chatAndLogTitle: 'Trò chuyện & Nhật ký',
    chatPlaceholder: 'Nhập tin nhắn...',
    chatSend: 'Gửi',
    chatEmpty: 'Chưa có tin nhắn nào',
    logEmpty: 'Chưa có diễn biến nào',
    hoverCoordHint: 'Rê chuột vào tọa độ để xem trên bàn cờ',
    penHeldLabel: 'Đang cầm',
    penDeckLabel: 'Bộ bút',
    turnTimerLabel: 'Thời gian lượt',
    playerOrderLabel: 'Người chơi {n}',
    viewDeckBtn: 'Xem bộ bút',
    deckModalTitle: 'Bộ bút của {name}',
    unknownPenLabel: 'Chưa lộ diện',
    revealedCountLabel: 'Đã lộ {n}/{total}',
    legendaryDrawnBanner: '{player} vừa bốc được Bút Huyền Thoại!',
    penCastBanner: '{player} thi triển {pen}',
    opponentDisconnectedWarning: '{names} đang mất kết nối (tự xử thua sau {sec}s)',
  },
  deck: {
    title: 'Hộp Bút (Bộ 12)',
    subtitle: 'Chọn đủ {common} Thường, {rare} Hiếm, {epic} Sử thi và {legendary} Huyền thoại từ bộ sưu tập.',
    currentDeck: 'Bộ đang chọn',
    collection: 'Bộ sưu tập Bút',
    requirement: 'Yêu cầu: {common} Thường / {rare} Hiếm / {epic} Sử thi / {legendary} Huyền thoại',
    validDeck: 'Bộ Bút hợp lệ',
    invalidDeck: 'Chưa đủ cơ cấu {common}/{rare}/{epic}/{legendary}',
    saveDeck: 'Lưu Bộ Bút',
    resetStarter: 'Đặt lại bộ mặc định',
    inDeck: 'Trong bộ',
    locked: 'Chưa mở khóa',
    lockedRollHint: 'Chưa mở (Roll để nhận)',
    filterAll: 'Tất cả',
    addToDeck: 'Thêm',
    removeFromDeck: 'Bỏ',
    countFormat: 'Đã chọn',
    noChanges: 'Chưa có thay đổi',
    deckSaved: 'Đã lưu Bộ Bút',
    unsavedDeckWarning: 'Bạn có thay đổi chưa lưu trong Bộ Bút. Rời trang sẽ mất thay đổi.',
  },
  roll: {
    title: 'Gacha Bút',
    subtitle: 'Dùng Mực kiếm được từ các trận đấu để mở khóa đủ 70 cây Bút.',
    rollOne: 'Roll 1 lần',
    rollTen: 'Roll ×10',
    rollAgain: 'Roll tiếp (100 Mực)',
    remainingInk: 'Mực còn lại',
    costLabel: '100 Mực',
    notEnoughInk: 'Không đủ 100 Mực',
    pityRare: 'Bảo hiểm Hiếm',
    pityLegendary: 'Bảo hiểm Huyền thoại',
    milestoneTitle: 'Mốc đảm bảo',
    pityRareRemaining: 'Còn {n} lần nữa chắc chắn có Hiếm trở lên',
    pityLegendaryRemaining: 'Còn {n} lần nữa chắc chắn có Huyền thoại',
    unopenedPensCount: '{n} Bút chưa mở',
    openingBox: 'Đang mở hộp...',
    ratesTitle: 'Tỉ lệ Roll',
    ratesDesc: 'Thường 71.5%, Hiếm 20.5%, Sử thi 6.8%, Huyền thoại 1.2%. Bút trùng hoàn 20 / 50 / 120 / 200 Mực.',
    newPenBadge: 'Bút mới!',
    duplicateBadge: 'Bút trùng',
    refundText: 'Hoàn lại Mực',
    collectionProgress: 'Tiến độ sưu tập',
    playOneToEarn: 'Chơi 1 trận để kiếm Mực',
    recentRollsTitle: 'Lịch sử Roll gần đây',
    suggestedTargetTitle: 'Mục tiêu kế tiếp',
    detailsBtn: 'Chi tiết',
    ratesSectionTitle: 'Tỉ lệ 4 tier',
    pityGuaranteedTitle: 'Mốc bảo đảm',
    refundSectionTitle: 'Hoàn Mực trùng',
    jackpotTitle: 'NỔ HŨ HUYỀN THOẠI!',
    epicRevealTitle: 'BÚT SỬ THI!',
    rareRevealTitle: 'BÚT HIẾM!',
    commonRevealTitle: 'NHẬN BÚT MỚI',
    claimBtn: 'Nhận ngay',
    rollAgainOne: 'Roll tiếp 1 lần',
    rollAgainTen: 'Roll tiếp ×10',
    tenResultsTitle: 'Kết quả Roll ×10',
    skipReveal: 'Hiện tất cả',
  },
  settings: {
    title: 'Cài đặt & Tài khoản',
    profileGroup: 'Tài khoản khách',
    displayName: 'Tên hiển thị',
    displayNamePlaceholder: 'Nhập tên của bạn',
    deviceId: 'Mã thiết bị',
    recoveryCode: 'Mã khôi phục',
    recoveryOnlineOnly: 'Chỉ dùng khi chơi online',
    showCode: 'Hiện mã',
    hideCode: 'Ẩn mã',
    onboardingTitle: 'Chào mừng tới ViTrace!',
    onboardingPrompt: 'Hãy đặt tên và chọn biểu tượng của bạn',
    chooseAvatar: 'Chọn biểu tượng',
    startPlaying: 'Bắt đầu chơi',
    restoreTitle: 'Khôi phục bằng mã',
    restorePlaceholder: 'Nhập mã khôi phục',
    restoreBtn: 'Khôi phục',
    restoreSuccess: 'Đã khôi phục dữ liệu thành công.',
    appearanceGroup: 'Hiển thị & Âm thanh',
    languageLabel: 'Ngôn ngữ',
    soundLabel: 'Hiệu ứng âm thanh',
    connectionGroup: 'Chế độ chơi mạng',
    firebaseConnected: 'Chơi online đã sẵn sàng.',
    firebaseOffline: 'Chơi online: sắp ra mắt.',
    statsTitle: 'Thống kê cá nhân',
    matchesToday: 'Trận hôm nay',
    totalWins: 'Số trận thắng',
    totalMatches: 'Tổng số trận',
    telemetryGroup: 'Dữ liệu Playtest',
    telemetryStoredCount: 'Đã lưu: {count}/{max} sự kiện',
    telemetryExportBtn: 'Xuất JSON',
    telemetryExported: 'Đã xuất tệp JSON!',
    telemetryClearBtn: 'Xóa dữ liệu',
    telemetryCleared: 'Đã xóa dữ liệu!',
    telemetryLocalOnlyNote: 'Chỉ lưu cục bộ trên trình duyệt, không tự động gửi lên máy chủ.',
  },
  errors: {
    invalidRoomCode: 'Mã phòng phải gồm đúng 5 ký tự.',
    roomNotFound: 'Không tìm thấy phòng với mã này.',
    roomFull: 'Phòng đã đầy chỗ.',
    networkError: 'Lỗi kết nối mạng. Vui lòng thử lại.',
    invalidDeckSize: 'Bộ Bút phải có đúng {common} Thường, {rare} Hiếm, {epic} Sử thi, {legendary} Huyền thoại.',
    invalidRecoveryCode: 'Mã khôi phục không hợp lệ.',
    connectionLost: 'Mất kết nối máy chủ. Đang thử kết nối lại...',
    notEnoughInkToRoll: 'Bạn cần ít nhất 100 Mực để Roll. Hãy chơi thêm trận để kiếm Mực!',
    unknownError: 'Đã xảy ra lỗi không xác định.',
  },
  pens: {
    chi: {
      name: 'Bút Chì',
      effect: 'Đặt 1 Vạch ở khe chặn đường trong 4 lượt.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '4 lượt',
      step1Hint: 'Chọn khe để đặt Vạch',
      lockActionLabel: 'đặt Vạch Chì',
    },
    muc: {
      name: 'Bút Mực',
      effect: 'Đặt 2 Vạch thẳng hàng ở bất kỳ đâu trong 2 lượt.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '2 lượt',
      step1Hint: 'Chọn khe để đặt Vạch',
      step2Hint: 'Chọn hướng kéo dài 2 Vạch',
      lockActionLabel: 'đặt 2 Vạch Mực',
    },
    keo: {
      name: 'Bút Keo',
      effect: 'Đặt 1 ô Keo ẩn vĩnh viễn. Ai bước vào mất quyền Đi lượt sau.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Vô hạn',
      step1Hint: 'Chọn ô để đặt',
      lockActionLabel: 'đặt Keo ẩn',
    },
    tay: {
      name: 'Bút Tẩy',
      effect: 'Xóa mọi nét vẽ và Vạch trong vùng 3×3.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Tức thì',
      step1Hint: 'Chọn tâm vùng 3×3',
      lockActionLabel: 'tẩy vùng 3×3',
    },
    than: {
      name: 'Bút Than',
      effect: 'Đặt 2 Vạch tạo góc chữ L trong 2 lượt.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '2 lượt',
      step1Hint: 'Chọn khe để đặt Vạch',
      step2Hint: 'Chọn hướng tạo góc',
      lockActionLabel: 'đặt 2 Vạch Than',
    },
    ke: {
      name: 'Bút Kẻ',
      effect: 'Đặt Vạch cho cả 1 hàng hoặc 1 cột trong 1 lượt (chạm 1 khe là kẻ ngay).',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '1 lượt',
      step1Hint: 'Chọn khe thuộc hàng hoặc cột cần kẻ',
      lockActionLabel: 'kẻ cả hàng/cột',
    },
    sap: {
      name: 'Bút Sáp',
      effect: 'Đặt 1 ô Trơn. Người bước vào trượt thêm 1 ô.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '3 lượt',
      step1Hint: 'Chọn ô để đặt',
      lockActionLabel: 'đặt Sáp trơn',
    },
    gom: {
      name: 'Bút Hắt Xì',
      effect: 'Đẩy mọi nét trong vùng 3×3 đi 1 ô theo hướng chọn.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Tức thì',
      step1Hint: 'Chọn tâm vùng, rồi hướng đẩy',
      step2Hint: 'Chọn hướng đẩy vùng 3×3',
      lockActionLabel: 'thổi Hắt Xì 3×3',
    },
    da_quang: {
      name: 'Bút Dạ Quang',
      effect: 'Làm lộ mọi bẫy ẩn trên bản đồ trong 2 lượt.',
      rangeLabel: 'Bản thân',
      durationLabel: '2 lượt',
      step1Hint: 'Bấm Khóa để soi toàn bản đồ',
      lockActionLabel: 'bật Dạ Quang',
    },
    phan: {
      name: 'Bút Phấn',
      effect: 'Dựng 2 Vạch song song kẹp hai bên 1 ô trong 2 lượt.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '2 lượt',
      step1Hint: 'Chọn ô để kẹp 2 Vạch song song',
      step2Hint: 'Chọn hướng kẹp ngang hoặc dọc',
      lockActionLabel: 'kẹp Vạch Phấn',
    },
    bun_lay: {
      name: 'Bút Bùn Lầy',
      effect: 'Đặt 1 ô Bùn hiện rõ vĩnh viễn. Ai bước vào bị dính chân 1 lượt rồi tan.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Vô hạn',
      step1Hint: 'Chọn ô để đặt Bùn Lầy',
      lockActionLabel: 'đặt Bùn Lầy',
    },
    den_pin: {
      name: 'Bút Đèn',
      effect: 'Soi lộ mọi bẫy ẩn trong 8 ô xung quanh bản thân.',
      rangeLabel: '3×3 quanh mình',
      durationLabel: 'Tức thì',
      step1Hint: 'Bấm Khóa để bật Bút Đèn',
      lockActionLabel: 'bật Bút Đèn',
    },
    cua_cat: {
      name: 'Bút Cưa',
      effect: 'Cắt bỏ lập tức 1 Vạch bất kỳ trên bàn cờ.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Tức thì',
      step1Hint: 'Chọn 1 Vạch cần cắt bỏ',
      lockActionLabel: 'cưa Vạch',
    },
    giai_an: {
      name: 'Bút Giải',
      effect: 'Xóa bỏ mọi hiệu ứng xấu trên bản thân; dùng được kể cả khi bị cấm Bút.',
      rangeLabel: 'Bản thân',
      durationLabel: 'Tức thì',
      step1Hint: 'Bấm Khóa để giải mọi hiệu ứng xấu',
      lockActionLabel: 'dùng Bút Giải',
    },
    gio_thoi: {
      name: 'Bút Gió Thổi',
      effect: 'Thổi đối thủ hoặc dấu ô tại ô chọn đi 1 ô theo hướng ngược so với bạn.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Tức thì',
      step1Hint: 'Chọn ô có đối thủ hoặc dấu cần thổi',
      lockActionLabel: 'thổi Gió',
    },
    la_chan: {
      name: 'Lá Chắn',
      effect: 'Miễn nhiễm hiệu ứng ô và phép khống chế trong 1 lượt kế.',
      rangeLabel: 'Bản thân',
      durationLabel: '1 lượt kế',
      step1Hint: 'Bấm Khóa để bật Lá Chắn',
      lockActionLabel: 'bật Lá Chắn',
    },
    gai_nhon: {
      name: 'Bút Gai',
      effect: 'Đặt 1 ô Gai vĩnh viễn. Ai bước vào bị đẩy lùi 1 ô rồi Gai biến mất.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Vô hạn',
      step1Hint: 'Chọn ô để đặt Bút Gai',
      lockActionLabel: 'đặt Bút Gai',
    },
    tham_bay: {
      name: 'Bút Trinh Thám',
      effect: 'Chọn 1 ô tùy ý trên bản đồ để soi lộ bẫy ẩn tại đó.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Tức thì',
      step1Hint: 'Chọn 1 ô để soi bẫy ẩn',
      lockActionLabel: 'soi Trinh Thám',
    },
    bang: {
      name: 'Bút Băng',
      effect: 'Vẽ vệt Băng 3 ô theo hướng chọn. Bước vào trượt hết vệt.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '3 lượt',
      step1Hint: 'Chọn ô đầu vệt, rồi hướng vẽ',
      step2Hint: 'Chọn hướng vẽ vệt Băng',
      lockActionLabel: 'vẽ vệt Băng',
    },
    giay_can: {
      name: 'Bút Khiên',
      effect: 'Miễn nhiễm hiệu ứng ô và Trói trong 2 lượt kế.',
      rangeLabel: 'Bản thân',
      durationLabel: '2 lượt kế',
      step1Hint: 'Bấm Khóa để bật Bút Khiên',
      lockActionLabel: 'bật Bút Khiên',
    },
    cong: {
      name: 'Bút Cổng',
      effect: 'Mở 2 Cổng ở 2 ô tùy ý (mất 2 lượt để mở), cho phép đi qua lại vĩnh viễn.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Vô hạn',
      step1Hint: 'Chọn ô đặt Cổng thứ nhất',
      step2Hint: 'Chọn ô đặt Cổng thứ hai',
      lockActionLabel: 'mở 2 Cổng',
    },
    lo_xo: {
      name: 'Bút Lò Xo',
      effect: 'Đặt 1 ô bẫy Lò Xo vĩnh viễn; người giẫm vào sẽ bay đến 1 ô ngẫu nhiên trên bản đồ.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Vô hạn',
      step1Hint: 'Chọn ô đặt bẫy Lò Xo',
      lockActionLabel: 'đặt bẫy Lò Xo',
    },
    bay: {
      name: 'Bút Bẫy',
      effect: 'Đặt 1 ô Bẫy ẩn. Đẩy lùi nạn nhân 2 ô về hướng xuất phát.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '4 lượt',
      step1Hint: 'Chọn ô để đặt',
      lockActionLabel: 'đặt Bẫy ẩn',
    },
    compa: {
      name: 'Compa',
      effect: 'Bao bọc 3 cạnh của 1 ô (chừa 1 hướng mở) vĩnh viễn.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Vô hạn',
      step1Hint: 'Chọn ô để dựng phễu Compa',
      step2Hint: 'Chọn hướng mở của phễu',
      lockActionLabel: 'dựng phễu Compa',
    },
    mui_ten: {
      name: 'Bút Mũi Tên',
      effect: 'Đặt ô Mũi Tên vĩnh viễn. Ai bước vào bị đẩy thêm 1 ô theo hướng vẽ.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Vô hạn',
      step1Hint: 'Chọn ô đặt Mũi Tên',
      step2Hint: 'Chọn hướng đẩy của Mũi Tên',
      lockActionLabel: 'đặt Mũi Tên',
    },
    dong_ho_cat: {
      name: 'Đồng Hồ Cát',
      effect: 'Tăng thêm 2 lượt tồn tại cho mọi Vạch và dấu ô của bạn.',
      rangeLabel: 'Bản thân',
      durationLabel: 'Tức thì',
      step1Hint: 'Bấm Khóa để gia hạn nét vẽ',
      lockActionLabel: 'dùng Đồng Hồ Cát',
    },
    but_xoa_tuong: {
      name: 'Bút Tư Thù',
      effect: 'Xóa sạch mọi Vạch trên bàn cờ thuộc về 1 đối thủ.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Tức thì',
      step1Hint: 'Chọn đối thủ để xóa sạch Vạch',
      lockActionLabel: 'xóa Vạch của {target}',
    },
    but_xoa: {
      name: 'Bút Xóa',
      effect: 'Xóa toàn bộ hiệu ứng, bẫy và vạch dính với 3 ô thẳng hàng được chọn.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Tức thì',
      step1Hint: 'Chọn ô đầu tiên của hàng 3 ô',
      step2Hint: 'Chọn hướng kéo dài 3 ô',
      lockActionLabel: 'xóa sạch 3 ô',
    },
    neo_muc: {
      name: 'Bút Neo',
      effect: 'Neo chân 1 đối thủ trong 2 lượt, khóa bút bay nhảy và ép chỉ được Vẽ.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '2 lượt',
      step1Hint: 'Chọn đối thủ cần Bút Neo',
      lockActionLabel: 'thả Bút Neo lên {target}',
    },
    nam_cham: {
      name: 'Bút Nam Châm',
      effect: 'Kéo toàn bộ đối thủ lại gần bạn tối đa 2 ô và dính chân 1 lượt (bị phản nếu đối thủ có Gương).',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Tức thì',
      step1Hint: 'Bấm Khóa để hút mọi đối thủ',
      lockActionLabel: 'kéo Nam Châm',
    },
    cat_lun: {
      name: 'Bút Cát Lún',
      effect: 'Đặt 1 ô Cát Lún vĩnh viễn. Ai bước vào bị giữ chân 1 lượt rồi tan.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Vô hạn',
      step1Hint: 'Chọn ô để đặt Cát Lún',
      lockActionLabel: 'đặt Cát Lún',
    },
    but_sat: {
      name: 'Bút Sắt',
      effect: 'Dựng 1 Vạch sắt tồn tại vĩnh viễn (có thể bị xóa bởi bút khác).',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Vô hạn',
      step1Hint: 'Chọn khe bất kỳ để dựng Vạch Sắt',
      lockActionLabel: 'dựng Vạch Sắt',
    },
    xuyen_giay: {
      name: 'Bút Nhọn',
      effect: 'Đi 1 ô sang ô xung quanh, bỏ qua vật cản (không thể xuyên Vạch vào thẳng Tâm).',
      rangeLabel: 'Bản thân',
      durationLabel: 'Tức thì',
      step1Hint: 'Chọn hướng đi xuyên vật cản 1 ô',
      lockActionLabel: 'dùng Bút Nhọn',
    },
    buoc_nhay: {
      name: 'Bút Nhảy',
      effect: 'Nhảy tối đa 2 ô theo hướng chọn (có thể bị cản bởi Vạch hoặc người).',
      rangeLabel: 'Bản thân',
      durationLabel: 'Tức thì',
      step1Hint: 'Chọn hướng nhảy tối đa 2 ô',
      lockActionLabel: 'dùng Bút Nhảy',
    },
    hoan_vi: {
      name: 'Bút Hoán Vị',
      effect: 'Đổi vị trí với 1 người chơi bất kỳ (bản thân bị dính chân 1 lượt sau khi đổi).',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Tức thì',
      step1Hint: 'Chọn người chơi bất kỳ để đổi chỗ',
      lockActionLabel: 'đổi chỗ với {target}',
    },
    phong_an: {
      name: 'Bút Trói',
      effect: 'Trói chân 1 đối thủ không thể Đi trong 1 lượt.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '1 lượt',
      step1Hint: 'Chọn đối thủ cần Bút Trói',
      lockActionLabel: 'trói {target}',
    },
    hoa_ao: {
      name: 'Bút Hóa Ảo',
      effect: 'Đi xuyên Vạch và miễn nhiễm mọi hiệu ứng ô trong 2 lượt kế.',
      rangeLabel: 'Bản thân',
      durationLabel: '2 lượt kế',
      step1Hint: 'Bấm Khóa để dùng Hóa Ảo',
      lockActionLabel: 'dùng Hóa Ảo',
    },
    guong: {
      name: 'Bút Gương',
      effect: 'Phản lại phép nhắm mục tiêu về người dùng trong 1 lượt kế.',
      rangeLabel: 'Bản thân',
      durationLabel: '1 lượt kế',
      step1Hint: 'Bấm Khóa để bật khiên Gương',
      lockActionLabel: 'bật khiên Gương',
    },
    dai_tay: {
      name: 'Đại Tẩy',
      effect: 'Xóa sạch toàn bộ Vạch và dấu ô trên cả bàn cờ, kể cả của bạn.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Tức thì',
      step1Hint: 'Bấm Khóa để xóa trắng bàn cờ',
      lockActionLabel: 'dùng Đại Tẩy',
    },
    ho_muc: {
      name: 'Hố Mực',
      effect: 'Đặt bẫy ẩn vĩnh viễn. Ai bước vào bị đẩy lùi 2 ô và Hố Mực nhảy sang ô trống ngẫu nhiên.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Vô hạn',
      step1Hint: 'Chọn ô đặt Hố Mực (trừ Tâm)',
      lockActionLabel: 'đặt Hố Mực',
    },
    xieng_xich: {
      name: 'Bút Xích',
      effect: 'Trói toàn bộ đối thủ lẫn bản thân trong 3 lượt không thể dùng Đi.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '3 lượt',
      step1Hint: 'Bấm Khóa để kích hoạt Bút Xích',
      lockActionLabel: 'kích hoạt Bút Xích',
    },
    min_muc: {
      name: 'Mìn Mực',
      effect: 'Đặt 1 quả Mìn lộ thiên vĩnh viễn. Ai chạm vào bị hất lùi 2 ô.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Vô hạn',
      step1Hint: 'Chọn ô đặt Mìn Mực',
      lockActionLabel: 'đặt Mìn Mực',
    },
    luoi_thep: {
      name: 'Bút Lưới',
      effect: 'Đặt bẫy ẩn 1 ô tùy ý; đối thủ giẫm vào bị kéo về ô kề cạnh bản thân.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '4 lượt',
      step1Hint: 'Chọn ô đặt Bút Lưới ẩn',
      lockActionLabel: 'đặt Bút Lưới',
    },
    cau_vong: {
      name: 'Bút Cầu Vồng',
      effect: 'Đặt Đèn Hiệu Cầu Vồng trong tầm 2 (trừ Tâm). Cuối lượt sau dịch chuyển tới đó.',
      rangeLabel: 'Tầm 2',
      durationLabel: '2 lượt',
      step1Hint: 'Chọn ô đặt Đèn Hiệu Cầu Vồng',
      lockActionLabel: 'đặt Đèn Hiệu Cầu Vồng',
    },
    gian_lan: {
      name: 'Bút Gian Lận',
      effect: 'Cho phép vừa Đi vừa Vẽ trong cùng lượt kế tiếp.',
      rangeLabel: 'Bản thân',
      durationLabel: 'Lượt kế',
      step1Hint: 'Bấm Khóa để kích hoạt Gian Lận',
      lockActionLabel: 'kích hoạt Gian Lận',
    },
    ma_luong: {
      name: 'Bút Mã Lương',
      effect: 'Chấm 1 ô trên bản đồ, sau 1 lượt ô đó sẽ biến mất khỏi bàn cờ.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '1 lượt',
      step1Hint: 'Chọn 1 ô để xóa khỏi bàn cờ sau 1 lượt',
      lockActionLabel: 'chấm Hư Không',
    },
    mat_do: {
      name: 'Bút Mắt Đỏ',
      effect: 'Sao chép cây bút đang cầm của 1 đối thủ làm bút kế tiếp của bạn.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Tức thì',
      step1Hint: 'Chọn đối thủ để sao chép bút',
      lockActionLabel: 'sao chép bút của {target}',
    },
    sao_chep: {
      name: 'Bút Sao Chép',
      effect: 'Chọn 1 vùng 3×3 rồi chọn vùng 3×3 khác để sao chép và dán toàn bộ bẫy, vạch, hiệu ứng.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Tức thì',
      step1Hint: 'Chọn tâm vùng 3×3 nguồn',
      step2Hint: 'Chọn tâm vùng 3×3 đích',
      lockActionLabel: 'sao chép vùng 3×3',
    },
    nghen_muc: {
      name: 'Bút Nghẽn Mực',
      effect: 'Ngăn chặn 1 đối thủ dùng Bút trong lượt tiếp theo.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '1 lượt',
      step1Hint: 'Chọn đối thủ để chặn dùng Bút',
      lockActionLabel: 'nghẽn mực {target}',
    },
    chi_kim: {
      name: 'Bút Chì Kim',
      effect: 'Đi về hướng được chọn 1 ô, sau lượt tiếp theo bắn ngược lại hướng vừa đi 2 ô.',
      rangeLabel: 'Bản thân',
      durationLabel: '2 lượt',
      step1Hint: 'Chọn hướng bước 1 ô',
      lockActionLabel: 'dùng Bút Chì Kim',
    },
    but_do: {
      name: 'Bút Đỏ',
      effect: 'Đặt 1 ô Đỏ; người giẫm phải bị đẩy lùi về hướng xuất phát 2 ô.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '3 lượt',
      step1Hint: 'Chọn ô đặt dấu Đỏ',
      lockActionLabel: 'đặt ô Đỏ',
    },
    but_xanh: {
      name: 'Bút Xanh',
      effect: 'Đặt 1 ô Xanh; người giẫm phải được tiến 1 ô về hướng Tâm.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '3 lượt',
      step1Hint: 'Chọn ô đặt dấu Xanh',
      lockActionLabel: 'đặt ô Xanh',
    },
    but_den: {
      name: 'Bút Đen',
      effect: 'Đặt 1 ô Đen; người giẫm phải bị choáng, không thể làm gì ở lượt tiếp theo.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '3 lượt',
      step1Hint: 'Chọn ô đặt dấu Đen',
      lockActionLabel: 'đặt ô Đen',
    },
    hao_quang: {
      name: 'Bút Hào Quang',
      effect: 'Kéo toàn bộ đối thủ tiến về phía bạn 1 ô (bị cấm Bút 1 lượt); bạn nhận Khiên 1 lượt.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '1 lượt',
      step1Hint: 'Bấm Khóa để tỏa Hào Quang',
      lockActionLabel: 'tỏa Hào Quang',
    },
    but_gay: {
      name: 'Bút Gãy',
      effect: 'Bước chéo 1 ô sang ô kề bên (không vào thẳng Tâm), sau đó bị cấm Bút 1 lượt.',
      rangeLabel: 'Tầm 2 (chéo)',
      durationLabel: 'Tức thì',
      step1Hint: 'Chọn 1 ô chéo kề bên',
      lockActionLabel: 'đi chéo',
    },
    cam_ung: {
      name: 'Bút Cảm Ứng',
      effect: 'Kích hoạt từ xa một ô bẫy đang có trên bản đồ.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Tức thì',
      step1Hint: 'Chọn 1 ô bẫy trên bản đồ',
      lockActionLabel: 'kích hoạt bẫy',
    },
    but_he: {
      name: 'Bút Hề',
      effect: 'Đặt bẫy Hộp Hề ẩn; ai tới gần trong tầm 1 ô sẽ bị dọa lùi 1 ô và bẫy biến mất.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '4 lượt',
      step1Hint: 'Chọn ô đặt Hộp Hề ẩn',
      lockActionLabel: 'đặt Hộp Hề',
    },
    tai_xiu: {
      name: 'Bút Tài Xỉu',
      effect: 'Đặt ô Tài Xỉu; giẫm vào có 50% Xanh (+1 ô về Tâm) và 50% Đỏ (lùi 2 ô).',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '4 lượt',
      step1Hint: 'Chọn ô đặt Tài Xỉu',
      lockActionLabel: 'đặt Tài Xỉu',
    },
    but_neon: {
      name: 'Bút Neon',
      effect: 'Tạo hành lang 2 vạch song song kéo dài tới hết bản đồ theo hướng chọn (2 lượt).',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '2 lượt',
      step1Hint: 'Chọn ô bắt đầu hành lang Neon',
      step2Hint: 'Chọn hướng kéo dài hành lang',
      lockActionLabel: 'vẽ đường Neon',
    },
    but_tuong: {
      name: 'Bút Tường',
      effect: 'Kéo tối đa 4 Vạch nối đuôi nhau từ khe kề bạn theo mọi hướng (3 lượt).',
      rangeLabel: 'Kề bên',
      durationLabel: '3 lượt',
      step1Hint: 'Chọn tới 4 khe nối đuôi nhau',
      lockActionLabel: 'dựng Tường 4 nét',
    },
    thay_boi: {
      name: 'Bút Thầy Bói',
      effect: 'Đoán lượt này 1 đối thủ sẽ Đi hay Vẽ; nếu đúng, lượt sau bạn được Đi thêm 1 ô.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '1 lượt',
      step1Hint: 'Chọn đối thủ và đoán Đi hoặc Vẽ',
      lockActionLabel: 'bói {target}',
    },
    tinh_ban: {
      name: 'Bút Tình Bạn',
      effect: 'Đoán lượt sau 1 đối thủ Đi hay Vẽ; nếu đúng bạn tiến thêm 1 ô, nếu sai bạn bị khóa 1 lượt.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '1 lượt',
      step1Hint: 'Chọn đối thủ và đoán hành động lượt sau',
      lockActionLabel: 'đặt cược Tình Bạn với {target}',
    },
    benh_dich: {
      name: 'Bút Bệnh Dịch',
      effect: 'Đẩy toàn bộ đối thủ lùi ra xa bạn 1 ô.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Tức thì',
      step1Hint: 'Bấm Khóa để phát tán Bệnh Dịch',
      lockActionLabel: 'phát tán Bệnh Dịch',
    },
    si_vi: {
      name: 'Bút Si Vi',
      effect: 'Trong 2 lượt tiếp theo, mỗi lần chọn Đi sẽ được đi thêm 1 ô.',
      rangeLabel: 'Bản thân',
      durationLabel: '2 lượt',
      step1Hint: 'Bấm Khóa để kích hoạt Si Vi',
      lockActionLabel: 'kích hoạt Si Vi',
    },
    loc_xoay: {
      name: 'Bút Lốc Xoáy',
      effect: 'Chọn Trái hoặc Phải để xoay toàn bộ ô bẫy/hiệu ứng trên bản đồ 90 độ.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: 'Tức thì',
      step1Hint: 'Chọn hướng xoay Trái hoặc Phải',
      lockActionLabel: 'xoay bản đồ',
    },
    thu_dien: {
      name: 'Bút Thử Điện',
      effect: 'Tắt đèn 2 lượt với đối thủ (chỉ thấy vùng 3×3 quanh mình); bạn vẫn nhìn rõ toàn bản đồ.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '2 lượt',
      step1Hint: 'Bấm Khóa để ngắt điện 2 lượt',
      lockActionLabel: 'cúp điện',
    },
    thuc_thoi: {
      name: 'Bút Thức Thời',
      effect: 'Dịch chuyển tức thời đến 1 ô trống ngẫu nhiên trên bản đồ.',
      rangeLabel: 'Bản thân',
      durationLabel: 'Tức thì',
      step1Hint: 'Bấm Khóa để dịch chuyển ngẫu nhiên',
      lockActionLabel: 'dịch chuyển Thức Thời',
    },
    re_muc: {
      name: 'Bút Rè Mực',
      effect: 'Xáo trộn toàn bộ bẫy, hiệu ứng và Vạch ngẫu nhiên trên bản đồ; bạn được Khiên miễn nhiễm 1 lượt.',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '1 lượt',
      step1Hint: 'Bấm Khóa để xáo trộn toàn bản đồ',
      lockActionLabel: 'rè mực toàn bản đồ',
    },
    muc_tran: {
      name: 'Mực Tràn',
      effect: 'Phủ Keo lên cả 1 hàng hoặc 1 cột trong 4 lượt (trừ Tâm và ô có người).',
      rangeLabel: 'Toàn bản đồ',
      durationLabel: '4 lượt',
      step1Hint: 'Chọn ô thuộc hàng hoặc cột muốn phủ',
      step2Hint: 'Chọn hướng hàng ngang hoặc cột dọc',
      lockActionLabel: 'trải Mực Tràn',
    },
    thien_thach: {
      name: 'Bút Thiên Thạch',
      effect: 'Đánh dấu vùng Thiên Thạch 3×3 (trừ Tâm). Cuối lượt sau quét sạch nét vẽ, đẩy lùi và làm choáng đối thủ 1 lượt.',
      rangeLabel: 'Tầm 5',
      durationLabel: '2 lượt',
      step1Hint: 'Chọn tâm vùng Thiên Thạch 3×3',
      lockActionLabel: 'gọi Thiên Thạch',
    },
  },
};

const en: I18nDictionary = {
  app: {
    title: 'ViTrace',
    subtitle: 'Center Trace',
    ink: 'Ink',
    loading: 'Loading...',
    offlineBadge: 'Local',
    onlineBadge: 'Online',
    close: 'Close',
    cancel: 'Cancel',
    confirm: 'Confirm',
    save: 'Save changes',
    saved: 'Saved',
    retry: 'Retry',
    copy: 'Copy',
    copied: 'Copied',
    back: 'Back',
  },
  nav: {
    home: 'Home',
    lobby: 'Lobby',
    deck: 'Pen Case',
    roll: 'Gacha',
    settings: 'Settings',
  },
  themes: {
    label: 'Theme',
    light: 'Milk Cream',
    darkObsidian: 'Obsidian',
  },
  audio: {
    mute: 'Mute',
    unmute: 'Unmute',
    soundOn: 'Sound: On',
    soundOff: 'Sound: Off',
  },
  rarities: {
    common: 'Common',
    rare: 'Rare',
    epic: 'Epic',
    legendary: 'Legendary',
  },
  home: {
    heroTitle: 'Race to Center with {count} Pens',
    heroDesc: 'Choose Move or Draw simultaneously each turn. Read your rivals, keep an exit path, and claim the Center.',
    quickBot: 'Play vs Bots',
    quickBotDesc: 'Practice anytime against 1 to 3 smart Bots.',
    passAndPlay: 'Pass & Play',
    passAndPlayDesc: '2 to 4 players take turns choosing secret actions on one device.',
    createRoom: 'Create Online Room',
    createRoomDesc: 'Generate a 5-character code and invite friends.',
    createLocalRoom: 'Play Local',
    localRoomBadge: 'Local Room',
    localModeHint: 'Play on this device with Bots or Pass & Play',
    joinRoom: 'Join by Room Code',
    roomCodeLabel: 'Room code (5 characters)',
    roomCodePlaceholder: 'Example: A7K2M',
    joinBtn: 'Join Room',
    seatsLabel: 'Players',
    playersCount: 'players',
    howToPlay: 'Quick Rules',
    interactiveGuide: 'Interactive Guide',
    boardPreviewCaption: '9×9 Board: start from corners, reach the Center first to win',
    recentMatches: 'Recent Matches',
    dailyGoal: 'Daily Ink Bonus',
    dailyMatchesProgress: 'Daily Ink bonus: {left}/12 matches left',
    dailyUsedLabel: 'Daily Ink matches: {used}/12 used ({left} left)',
    dailyRewardRuleNote: 'Counts matches of 5+ turns (including vs Bots)',
    botDifficultyLabel: 'Bot Difficulty',
    diffEasy: 'Easy',
    diffNormal: 'Normal',
    diffHard: 'Hard',
    botRewardNote: 'vs Bot: +15 win / +8 loss | PvP: +50 win / +25 loss',
    playNow: 'Play Now',
    customize: 'Customize',
    todaySummary: 'Today',
    rollPriceHint: 'Need {cost} Ink, you have {ink}',
    enoughInkToRoll: 'Ready to Roll!',
    gachaCanRollCount: '{count} rolls ready',
    gachaNeedInk: 'Need {need} more Ink',
    onlineSoonChip: 'Online play: coming soon',
    ownedPensCount: '{owned}/{total} Pens',
    guideDuration: '60s',
    dailyRemainingShort: 'Claimed {used}/{cap} bonus matches',
    playPassAndPlay: 'Pass & Play',
    noRecentMatches: 'No matches played yet. Try a quick match vs Bots!',
    rule1: '9×9 grid. Start from corners and race to the Center cell.',
    rule2: 'Each turn gives 60s to pick Move (4 directions) or Draw (use current Pen).',
    rule3: 'Only permanent edges (Iron Pen, Compass) and cell removals are blocked from sealing all paths to the Center; timed edges can be placed freely.',
    rule4: 'Only Drawing draws a new Pen from the remaining 11 in your 12-Pen Deck.',
  },
  lobby: {
    title: 'Match Lobby',
    roomCode: 'Room Code',
    copyInvite: 'Copy Invite Link',
    seatsTitle: 'Player Seats',
    hostTag: 'Host',
    botTag: 'Bot',
    readyTag: 'Ready',
    waitingTag: 'Waiting',
    emptySeat: 'Open Seat',
    addBot: 'Add Bot',
    removeBot: 'Remove Bot',
    readyBtn: 'Ready',
    unreadyBtn: 'Unready',
    startBtn: 'Start Match',
    leaveBtn: 'Leave Room',
    countdownTitle: 'Match starts in',
    needMorePlayers: 'At least 2 players are required to start.',
    waitingReady: 'Waiting for all players to ready up.',
    selectedDeck: 'Active 12-Pen Deck',
    offlineNotice: 'Playing locally on this device.',
    seatCountLabel: 'Seats',
    ready: 'Ready',
    unready: 'Not Ready',
    lobbyTipsTitle: 'Quick Rules & Tips',
    unsavedCloseNote: 'Closing discards unconfirmed changes',
  },
  match: {
    turnLabel: 'Turn',
    timerLabel: 'Time',
    centerCell: 'Center',
    moveAction: 'Move',
    drawAction: 'Draw',
    confirmAction: 'Lock In',
    lockedAction: 'Locked',
    selectDirection: 'Choose move direction',
    selectTarget: 'Choose a target cell on the board',
    exitLawBlocked: 'Blocked by Exit Law',
    centerForbidden: 'Cannot draw on the Center cell',
    currentPen: 'Current Pen',
    noTargetNeeded: 'This pen activates automatically on lock-in',
    up: 'Up',
    down: 'Down',
    left: 'Left',
    right: 'Right',
    statusGlued: 'Glued',
    statusSealed: 'Sealed',
    statusGhost: 'Phased',
    statusTracing: 'Tracing',
    statusAfk: 'Forfeit',
    tugOfWarTitle: 'Center Tug-of-War',
    tugOfWarDesc: 'Multiple players reached the Center! Pick a mark in 5s: Circle beats Dot, Dot beats Line, Line beats Circle.',
    tugCircle: 'Circle',
    tugDot: 'Dot',
    tugLine: 'Line',
    tugRound: 'Round {n}/3',
    tugCenterTitle: 'Tied at Center',
    tugCenterSub: 'Multiple players reached the Center!',
    tugTurn20Title: 'Turn 20 Distance Tie',
    tugTurn20Sub: 'Equal distance to Center, settle via Tug of War!',
    tugPicking: 'picking',
    tugReady: 'ready',
    tugTieReplay: 'Tie, pick again (round {n}/3)',
    tugRoundWinner: '{name} wins this round!',
    youBadge: 'You',
    autoMovedDir: 'Timed out, auto {dir}',
    resultVictory: 'Victory!',
    resultDefeat: 'Defeat',
    resultDraw: 'Draw',
    inkEarned: 'Ink Earned',
    dailyCapNote: 'Daily 12-match cap reached (20% Ink reward).',
    shortMatchNote: 'Matches under 5 turns award no Ink.',
    playAgain: 'Play Again',
    backToLobby: 'Back to Lobby',
    backToHome: 'Back to Home',
    leaveMatch: 'Leave Match',
    logTitle: 'Turn Log',
    playerLabel: 'Player',
    botThinking: 'Bot is thinking...',
    passTurnPrompt: 'Pass device to the next player',
    distanceToCenter: '{n} steps to Center',
    lastTurn: 'Last turn',
    defaultAutoHint: 'Auto',
    lockedWaiting: 'Locked, waiting...',
    unlockChoice: 'Change',
    leaveMatchWarning: 'Leaving now counts as a forfeit with 0 Ink.',
    startCorner: 'Start',
    clickPenHint: 'Tap pen for details',
    pickEdgeHint: 'Tap a gap (or tap a cell to pick an edge)',
    pickMoveHint: 'Choose a move direction on the board',
    pickDrawHint: 'Choose a cell or gap to draw',
    lockMissingMove: 'Pick a move direction to lock in',
    lockMissingDraw: 'Pick a valid target to lock in',
    autoDirHint: 'Timeout: move {dir}',
    rookieTimerBadge: 'Rookie: 20s/turn',
    shortMatchNoInk: 'Matches under 5 turns earn no Ink. Play at least 5 turns!',
    matchForfeited: 'Forfeited',
    matchLost: 'Defeat',
    passHandoverTitle: 'Pass device to {name}',
    passHandoverDesc: 'Tap ready to view your Pen and pick your hidden action.',
    passHandoverBtn: "I'm Ready",
    rankingsTitle: 'Standings',
    mostUsedPen: 'Most used pen',
    reviewBoard: 'Review Board',
    backToResult: 'Back to Results',
    instrPickMoveOrDraw: 'Pick a direction to move, or tap Draw',
    instrPickDrawTarget: 'Pick a gap or target to draw',
    instrLocked: 'Locked, waiting for opponents',
    instrResolving: 'Resolving turn...',
    stepUnit: 'steps',
    cancel: 'Cancel',
    skipAnimations: 'Skip animations',
    hideHints: 'Hide hints',
    rookieHints: [
      'You are ●, reach the crown first',
      'Draw to block your rivals',
      'Your Pen changes after each Draw',
    ],
    menuTitle: 'Menu',
    howInkCalculated: 'How Ink is calculated',
    botInkShort: '+{ink} Ink (vs Bot)',
    pvpInkShort: '+{ink} Ink',
    passModalTitle: 'Turn {turn} · Pass to {name}',
    passModalDesc: 'Board & Pens are public. Tap to make your hidden choice.',
    lockPickDirection: 'Pick a direction to lock',
    lockMissingTarget: 'Pick a target to lock',
    lockReadyMove: 'Lock: move {dir}',
    lockReadyDraw: 'Lock: {action}',
    instrPickPortal2: 'Pick second portal cell',
    instrPickDirection: 'Pick a direction',
    stayInMatch: 'Stay',
    leaveConfirmBtn: 'Leave Match',
    youLeftMatch: 'You Left the Match',
    stepLegendHint: '◎ = steps to Center',
    switchOn: 'On',
    switchOff: 'Off',
    rechooseBtn: 'Re-choose',
    lockInBtn: 'Lock In',
    actionChoiceTitle: 'Choose Your Turn Action',
    actionChoiceMoveDesc: 'Step to an adjacent cell toward Center',
    actionChoiceDrawDesc: 'Use your current pen on the board',
    chatTab: 'Chat',
    logTab: 'Log',
    chatAndLogTitle: 'Chat & Match Log',
    chatPlaceholder: 'Type a message...',
    chatSend: 'Send',
    chatEmpty: 'No messages yet',
    logEmpty: 'No match events yet',
    hoverCoordHint: 'Hover a coordinate to highlight on board',
    penHeldLabel: 'Holding',
    penDeckLabel: 'Deck',
    turnTimerLabel: 'Turn timer',
    playerOrderLabel: 'Player {n}',
    viewDeckBtn: 'View Deck',
    deckModalTitle: "{name}'s Deck",
    unknownPenLabel: 'Unrevealed',
    revealedCountLabel: 'Revealed {n}/{total}',
    legendaryDrawnBanner: '{player} just drew a Legendary Pen!',
    penCastBanner: '{player} casts {pen}',
    opponentDisconnectedWarning: '{names} disconnected (auto-forfeit in {sec}s)',
  },
  deck: {
    title: 'Pen Case (12-Pen Deck)',
    subtitle: 'Pick exactly {common} Common, {rare} Rare, {epic} Epic, and {legendary} Legendary pens from your collection.',
    currentDeck: 'Active Deck',
    collection: 'Pen Collection',
    requirement: 'Required: {common} Common / {rare} Rare / {epic} Epic / {legendary} Legendary',
    validDeck: 'Valid Deck',
    invalidDeck: 'Must match {common}/{rare}/{epic}/{legendary} structure',
    saveDeck: 'Save Deck',
    resetStarter: 'Reset to Starter',
    inDeck: 'In Deck',
    locked: 'Locked',
    lockedRollHint: 'Locked (Roll to unlock)',
    filterAll: 'All',
    addToDeck: 'Add',
    removeFromDeck: 'Remove',
    countFormat: 'Selected',
    noChanges: 'No changes yet',
    deckSaved: 'Deck saved',
    unsavedDeckWarning: 'You have unsaved changes in your Pen Case. Leaving will discard them.',
  },
  roll: {
    title: 'Gacha',
    subtitle: 'Spend Ink earned from matches to unlock all 70 Pens.',
    rollOne: 'Roll 1x',
    rollTen: 'Roll ×10',
    rollAgain: 'Roll Again (100 Ink)',
    remainingInk: 'Remaining Ink',
    costLabel: '100 Ink',
    notEnoughInk: 'Need 100 Ink',
    pityRare: 'Rare Pity',
    pityLegendary: 'Legendary Pity',
    milestoneTitle: 'Guaranteed Milestone',
    pityRareRemaining: '{n} more rolls until guaranteed Rare or higher',
    pityLegendaryRemaining: '{n} more rolls until guaranteed Legendary',
    unopenedPensCount: '{n} Unopened Pens',
    openingBox: 'Opening...',
    ratesTitle: 'Drop Rates',
    ratesDesc: 'Common 71.5%, Rare 20.5%, Epic 6.8%, Legendary 1.2%. Duplicates refund 20 / 50 / 120 / 200 Ink.',
    newPenBadge: 'New Pen!',
    duplicateBadge: 'Duplicate',
    refundText: 'Ink Refunded',
    collectionProgress: 'Collection Progress',
    playOneToEarn: 'Play a match to earn Ink',
    recentRollsTitle: 'Recent Rolls',
    suggestedTargetTitle: 'Next Collection Target',
    detailsBtn: 'Details',
    ratesSectionTitle: '4-Tier Drop Rates',
    pityGuaranteedTitle: 'Guaranteed Pity',
    refundSectionTitle: 'Duplicate Ink Refund',
    jackpotTitle: 'LEGENDARY JACKPOT!',
    epicRevealTitle: 'EPIC PEN!',
    rareRevealTitle: 'RARE PEN!',
    commonRevealTitle: 'PEN OBTAINED',
    claimBtn: 'Claim',
    rollAgainOne: 'Roll ×1 Again',
    rollAgainTen: 'Roll ×10 Again',
    tenResultsTitle: '10x Roll Results',
    skipReveal: 'Reveal All',
  },
  settings: {
    title: 'Settings & Account',
    profileGroup: 'Guest Account',
    displayName: 'Display Name',
    displayNamePlaceholder: 'Enter your name',
    deviceId: 'Device ID',
    recoveryCode: 'Recovery Code',
    recoveryOnlineOnly: 'Used for online play only',
    showCode: 'Show Code',
    hideCode: 'Hide Code',
    onboardingTitle: 'Welcome to ViTrace!',
    onboardingPrompt: 'Set your display name and pick your emblem',
    chooseAvatar: 'Choose Emblem',
    startPlaying: 'Start Playing',
    restoreTitle: 'Restore with Code',
    restorePlaceholder: 'Enter recovery code',
    restoreBtn: 'Restore',
    restoreSuccess: 'Profile restored successfully.',
    appearanceGroup: 'Appearance & Audio',
    languageLabel: 'Language',
    soundLabel: 'Sound Effects',
    connectionGroup: 'Online Play',
    firebaseConnected: 'Online play is ready.',
    firebaseOffline: 'Online play: coming soon.',
    statsTitle: 'Personal Stats',
    matchesToday: 'Matches Today',
    totalWins: 'Total Wins',
    totalMatches: 'Total Matches',
    telemetryGroup: 'Playtest Telemetry',
    telemetryStoredCount: 'Stored: {count}/{max} events',
    telemetryExportBtn: 'Export JSON',
    telemetryExported: 'JSON exported!',
    telemetryClearBtn: 'Clear Data',
    telemetryCleared: 'Data cleared!',
    telemetryLocalOnlyNote: 'Stored locally in your browser only, never uploaded automatically.',
  },
  errors: {
    invalidRoomCode: 'Room code must be exactly 5 characters.',
    roomNotFound: 'No room found with this code.',
    roomFull: 'This room is full.',
    networkError: 'Network error. Please try again.',
    invalidDeckSize: 'Deck must contain {common} Common, {rare} Rare, {epic} Epic, and {legendary} Legendary pens.',
    invalidRecoveryCode: 'Invalid recovery code.',
    connectionLost: 'Connection lost. Attempting to reconnect...',
    notEnoughInkToRoll: 'You need at least 100 Ink to Roll. Play more matches to earn Ink!',
    unknownError: 'An unexpected error occurred.',
  },
  pens: {
    chi: {
      name: 'Pencil',
      effect: 'Place 1 Edge Wall in a gap for 4 turns.',
      rangeLabel: 'Global',
      durationLabel: '4 turns',
      step1Hint: 'Pick a gap to place wall',
      lockActionLabel: 'place Pencil wall',
    },
    muc: {
      name: 'Ink Pen',
      effect: 'Place 2 collinear Edge Walls anywhere for 2 turns.',
      rangeLabel: 'Global',
      durationLabel: '2 turns',
      step1Hint: 'Pick a gap to place wall',
      step2Hint: 'Pick direction to extend 2 walls',
      lockActionLabel: 'place 2 Ink walls',
    },
    keo: {
      name: 'Glue Pen',
      effect: 'Place 1 permanent hidden Glue cell. Stepping on it blocks next Move.',
      rangeLabel: 'Global',
      durationLabel: 'Infinite',
      step1Hint: 'Pick a cell to place',
      lockActionLabel: 'place hidden Glue',
    },
    tay: {
      name: 'Eraser',
      effect: 'Clear all marks and Edge Walls in a 3×3 area.',
      rangeLabel: 'Global',
      durationLabel: 'Instant',
      step1Hint: 'Pick center of 3×3 area',
      lockActionLabel: 'erase 3×3 area',
    },
    than: {
      name: 'Charcoal',
      effect: 'Place 2 corner Edge Walls for 2 turns.',
      rangeLabel: 'Global',
      durationLabel: '2 turns',
      step1Hint: 'Pick a gap to place wall',
      step2Hint: 'Pick corner direction',
      lockActionLabel: 'place 2 Charcoal walls',
    },
    ke: {
      name: 'Ruler Pen',
      effect: 'Draw Edge Walls across an entire row or column for 1 turn (1-click cast).',
      rangeLabel: 'Global',
      durationLabel: '1 turn',
      step1Hint: 'Pick a gap in target row or column',
      lockActionLabel: 'draw full row/column',
    },
    sap: {
      name: 'Wax Crayon',
      effect: 'Place 1 Wax cell. Stepping on it slides 1 extra cell.',
      rangeLabel: 'Global',
      durationLabel: '3 turns',
      step1Hint: 'Pick a cell to place',
      lockActionLabel: 'place Wax',
    },
    gom: {
      name: 'Sneeze Gum',
      effect: 'Push all marks in a 3×3 area by 1 cell in chosen direction.',
      rangeLabel: 'Global',
      durationLabel: 'Instant',
      step1Hint: 'Pick center, then push direction',
      step2Hint: 'Pick push direction for 3×3 area',
      lockActionLabel: 'sneeze 3×3 marks',
    },
    da_quang: {
      name: 'Highlighter',
      effect: 'Reveal all hidden traps across the board for 2 turns.',
      rangeLabel: 'Self',
      durationLabel: '2 turns',
      step1Hint: 'Lock in to reveal hidden traps',
      lockActionLabel: 'use Highlighter',
    },
    phan: {
      name: 'Chalk',
      effect: 'Draw 2 parallel Edge Walls flanking a target cell for 2 turns.',
      rangeLabel: 'Global',
      durationLabel: '2 turns',
      step1Hint: 'Pick a cell to flank with 2 walls',
      step2Hint: 'Pick horizontal or vertical flank',
      lockActionLabel: 'place Chalk walls',
    },
    bun_lay: {
      name: 'Mud Pen',
      effect: 'Place 1 permanent visible Mud cell. Stepping on it glues victim 1 turn then clears.',
      rangeLabel: 'Global',
      durationLabel: 'Infinite',
      step1Hint: 'Pick a cell to place Mud',
      lockActionLabel: 'place Mud',
    },
    den_pin: {
      name: 'Lamp Pen',
      effect: 'Reveal all hidden traps in the 8 surrounding cells around you.',
      rangeLabel: '3×3 around self',
      durationLabel: 'Instant',
      step1Hint: 'Lock in to shine Lamp Pen',
      lockActionLabel: 'use Lamp Pen',
    },
    cua_cat: {
      name: 'Saw Pen',
      effect: 'Cut and remove any 1 Edge Wall on the board immediately.',
      rangeLabel: 'Global',
      durationLabel: 'Instant',
      step1Hint: 'Pick an Edge Wall to cut',
      lockActionLabel: 'cut Edge Wall',
    },
    giai_an: {
      name: 'Relief Pen',
      effect: 'Remove all negative effects on yourself; usable even while silenced or stunned.',
      rangeLabel: 'Self',
      durationLabel: 'Instant',
      step1Hint: 'Lock in to cleanse all debuffs',
      lockActionLabel: 'use Relief Pen',
    },
    gio_thoi: {
      name: 'Gust Pen',
      effect: 'Blow an opponent or mark at target cell 1 cell away from your direction.',
      rangeLabel: 'Global',
      durationLabel: 'Instant',
      step1Hint: 'Pick cell with target to blow away',
      lockActionLabel: 'cast Gust',
    },
    la_chan: {
      name: 'Shield Pen',
      effect: 'Gain immunity to cell effects and debuffs for 1 next turn.',
      rangeLabel: 'Self',
      durationLabel: '1 next turn',
      step1Hint: 'Lock in to raise Shield',
      lockActionLabel: 'raise Shield',
    },
    gai_nhon: {
      name: 'Thorn Pen',
      effect: 'Place 1 permanent Spike cell. Stepping on it pushes victim back 1 cell then clears.',
      rangeLabel: 'Global',
      durationLabel: 'Infinite',
      step1Hint: 'Pick a cell to place Spike',
      lockActionLabel: 'place Spike',
    },
    tham_bay: {
      name: 'Detective Pen',
      effect: 'Pick any 1 cell on the board to reveal hidden traps there.',
      rangeLabel: 'Global',
      durationLabel: 'Instant',
      step1Hint: 'Pick any cell to inspect',
      lockActionLabel: 'inspect cell',
    },
    bang: {
      name: 'Ice Pen',
      effect: 'Draw a 3-cell Ice trail. Stepping on it slides to the end.',
      rangeLabel: 'Global',
      durationLabel: '3 turns',
      step1Hint: 'Pick start cell, then direction',
      step2Hint: 'Pick direction for Ice trail',
      lockActionLabel: 'draw Ice trail',
    },
    giay_can: {
      name: 'Shield Paper',
      effect: 'Immune to cell effects and Bind for 2 next turns.',
      rangeLabel: 'Self',
      durationLabel: '2 next turns',
      step1Hint: 'Lock in to use Shield Paper',
      lockActionLabel: 'use Shield Paper',
    },
    cong: {
      name: 'Portal Pen',
      effect: 'Open 2 permanent Portals at any 2 cells (2-turn warmup before two-way travel).',
      rangeLabel: 'Global',
      durationLabel: 'Infinite',
      step1Hint: 'Pick first Portal cell',
      step2Hint: 'Pick second Portal cell',
      lockActionLabel: 'open 2 Portals',
    },
    lo_xo: {
      name: 'Spring Pen',
      effect: 'Place a permanent Spring Pad; anyone stepping on it bounces to a random cell.',
      rangeLabel: 'Global',
      durationLabel: 'Infinite',
      step1Hint: 'Pick a cell for Spring Pad',
      lockActionLabel: 'place Spring Pad',
    },
    bay: {
      name: 'Trap Pen',
      effect: 'Place 1 hidden Trap. Pushes victim 2 steps toward their start.',
      rangeLabel: 'Global',
      durationLabel: '4 turns',
      step1Hint: 'Pick a cell to place',
      lockActionLabel: 'place hidden Trap',
    },
    compa: {
      name: 'Compass',
      effect: 'Surround 3 sides of a cell permanently (leaving 1 side open).',
      rangeLabel: 'Global',
      durationLabel: 'Infinite',
      step1Hint: 'Pick a cell to funnel',
      step2Hint: 'Pick the open side',
      lockActionLabel: 'draw Compass funnel',
    },
    mui_ten: {
      name: 'Arrow Pen',
      effect: 'Place a permanent Arrow mark. Stepping on it pushes +1 cell.',
      rangeLabel: 'Global',
      durationLabel: 'Infinite',
      step1Hint: 'Pick a cell for Arrow mark',
      step2Hint: 'Pick push direction',
      lockActionLabel: 'place Arrow',
    },
    dong_ho_cat: {
      name: 'Hourglass',
      effect: 'Add +2 remaining turns to all your active Edge Walls and marks.',
      rangeLabel: 'Self',
      durationLabel: 'Instant',
      step1Hint: 'Lock in to extend your marks',
      lockActionLabel: 'use Hourglass',
    },
    but_xoa_tuong: {
      name: 'Grudge Pen',
      effect: 'Erase all Edge Walls belonging to 1 target opponent.',
      rangeLabel: 'Global',
      durationLabel: 'Instant',
      step1Hint: 'Pick an opponent to clear walls',
      lockActionLabel: 'erase {target} walls',
    },
    but_xoa: {
      name: 'Eraser Pen',
      effect: 'Clear all effects, traps, and touching edges along 3 collinear cells.',
      rangeLabel: 'Global',
      durationLabel: 'Instant',
      step1Hint: 'Pick starting cell of 3-cell line',
      step2Hint: 'Pick line direction',
      lockActionLabel: 'erase 3-cell line',
    },
    neo_muc: {
      name: 'Anchor Pen',
      effect: 'Anchor 1 opponent for 2 turns, locking mobility pens and restricting to Draw only.',
      rangeLabel: 'Global',
      durationLabel: '2 turns',
      step1Hint: 'Pick an opponent to anchor',
      lockActionLabel: 'anchor {target}',
    },
    nam_cham: {
      name: 'Magnet Pen',
      effect: 'Pull ALL opponents up to 2 cells closer and glue them 1 turn (reflected by Mirror).',
      rangeLabel: 'Global',
      durationLabel: 'Instant',
      step1Hint: 'Lock in to pull all opponents',
      lockActionLabel: 'cast Magnet',
    },
    cat_lun: {
      name: 'Quicksand Pen',
      effect: 'Place 1 permanent Quicksand cell. Stepping on it glues victim 1 turn then clears.',
      rangeLabel: 'Global',
      durationLabel: 'Infinite',
      step1Hint: 'Pick a cell for Quicksand',
      lockActionLabel: 'place Quicksand',
    },
    but_sat: {
      name: 'Iron Pen',
      effect: 'Place 1 permanent Iron Edge Wall anywhere (can still be erased).',
      rangeLabel: 'Global',
      durationLabel: 'Infinite',
      step1Hint: 'Pick any gap for Iron wall',
      lockActionLabel: 'place Iron wall',
    },
    xuyen_giay: {
      name: 'Sharp Pen',
      effect: 'Move 1 cell in any adjacent direction, ignoring walls (cannot phase through walls into Center).',
      rangeLabel: 'Self',
      durationLabel: 'Instant',
      step1Hint: 'Pick direction to step 1 cell through walls',
      lockActionLabel: 'use Sharp Pen',
    },
    buoc_nhay: {
      name: 'Jump Pen',
      effect: 'Jump up to 2 cells in chosen direction (can be blocked by walls or players).',
      rangeLabel: 'Self',
      durationLabel: 'Instant',
      step1Hint: 'Pick direction to jump up to 2 cells',
      lockActionLabel: 'jump 2 cells',
    },
    hoan_vi: {
      name: 'Swap Pen',
      effect: 'Swap positions with any chosen player (you are glued 1 turn after swapping).',
      rangeLabel: 'Global',
      durationLabel: 'Instant',
      step1Hint: 'Pick any player to swap',
      lockActionLabel: 'swap with {target}',
    },
    phong_an: {
      name: 'Bind Pen',
      effect: 'Prevent 1 opponent from Moving for 1 turn.',
      rangeLabel: 'Global',
      durationLabel: '1 turn',
      step1Hint: 'Pick an opponent to bind',
      lockActionLabel: 'bind {target}',
    },
    hoa_ao: {
      name: 'Phantom Pen',
      effect: 'Walk through Edge Walls and ignore all cell effects for 2 next turns.',
      rangeLabel: 'Self',
      durationLabel: '2 next turns',
      step1Hint: 'Lock in to use Phantom Pen',
      lockActionLabel: 'use Phantom Pen',
    },
    guong: {
      name: 'Mirror Pen',
      effect: 'Reflect targeted spells back to caster for 1 next turn.',
      rangeLabel: 'Self',
      durationLabel: '1 next turn',
      step1Hint: 'Lock in to raise Mirror shield',
      lockActionLabel: 'use Mirror shield',
    },
    dai_tay: {
      name: 'Mega Eraser',
      effect: 'Clear ALL Edge Walls and marks across the entire map.',
      rangeLabel: 'Global',
      durationLabel: 'Instant',
      step1Hint: 'Lock in to wipe the board',
      lockActionLabel: 'use Mega Eraser',
    },
    ho_muc: {
      name: 'Inkwell Trap',
      effect: 'Place a permanent hidden trap. Victim is pushed back 2 cells and trap warps to an empty cell.',
      rangeLabel: 'Global',
      durationLabel: 'Infinite',
      step1Hint: 'Pick a cell (except Center)',
      lockActionLabel: 'place Inkwell Trap',
    },
    xieng_xich: {
      name: 'Chain Pen',
      effect: 'Bind ALL opponents AND yourself for 3 turns (cannot Move).',
      rangeLabel: 'Global',
      durationLabel: '3 turns',
      step1Hint: 'Lock in to bind everyone for 3 turns',
      lockActionLabel: 'cast Chain Pen',
    },
    min_muc: {
      name: 'Ink Mine',
      effect: 'Place a permanent visible Ink Mine. Blasts victims back 2 cells on contact.',
      rangeLabel: 'Global',
      durationLabel: 'Infinite',
      step1Hint: 'Pick a cell for Ink Mine',
      lockActionLabel: 'place Ink Mine',
    },
    luoi_thep: {
      name: 'Net Pen',
      effect: 'Place a hidden Net trap anywhere; victim stepping on it is warped adjacent to you.',
      rangeLabel: 'Global',
      durationLabel: '4 turns',
      step1Hint: 'Pick a cell for hidden Net',
      lockActionLabel: 'place Net trap',
    },
    cau_vong: {
      name: 'Rainbow Pen',
      effect: 'Place a Rainbow Beacon within range 2 (not Center). Warps you there at end of next turn.',
      rangeLabel: 'Range 2',
      durationLabel: '2 turns',
      step1Hint: 'Pick a cell for Rainbow Beacon',
      lockActionLabel: 'place Rainbow Beacon',
    },
    gian_lan: {
      name: 'Cheat Pen',
      effect: 'Allows you to Move AND Draw in the same next turn.',
      rangeLabel: 'Self',
      durationLabel: 'Next turn',
      step1Hint: 'Lock in to activate Cheat Pen',
      lockActionLabel: 'activate Cheat Pen',
    },
    ma_luong: {
      name: 'Magic Brush',
      effect: 'Dot 1 cell on the board; after 1 turn that cell is removed from the map.',
      rangeLabel: 'Global',
      durationLabel: '1 turn',
      step1Hint: 'Pick 1 cell to remove next turn',
      lockActionLabel: 'dot Void Cell',
    },
    mat_do: {
      name: 'Red-Eye Pen',
      effect: "Copy 1 opponent's currently held pen as your next pen.",
      rangeLabel: 'Global',
      durationLabel: 'Instant',
      step1Hint: 'Pick an opponent to copy',
      lockActionLabel: 'copy {target} pen',
    },
    sao_chep: {
      name: 'Copycat Pen',
      effect: 'Select a 3×3 region, then paste all traps, walls, and cell effects into another 3×3 region.',
      rangeLabel: 'Global',
      durationLabel: 'Instant',
      step1Hint: 'Pick source 3×3 center',
      step2Hint: 'Pick destination 3×3 center',
      lockActionLabel: 'copy-paste 3×3',
    },
    nghen_muc: {
      name: 'Ink Clog Pen',
      effect: 'Block 1 opponent from using Draw/Pens on their next turn.',
      rangeLabel: 'Global',
      durationLabel: '1 turn',
      step1Hint: 'Pick an opponent to silence',
      lockActionLabel: 'clog {target} ink',
    },
    chi_kim: {
      name: 'Mechanical Pencil',
      effect: 'Step 1 cell in chosen direction, then recoil 2 cells opposite on next turn.',
      rangeLabel: 'Self',
      durationLabel: '2 turns',
      step1Hint: 'Pick direction to step 1 cell',
      lockActionLabel: 'use Mechanical Pencil',
    },
    but_do: {
      name: 'Red Pen',
      effect: 'Place a Red cell; stepping on it pushes the victim 2 cells toward start.',
      rangeLabel: 'Global',
      durationLabel: '3 turns',
      step1Hint: 'Pick a cell for Red mark',
      lockActionLabel: 'place Red mark',
    },
    but_xanh: {
      name: 'Green Pen',
      effect: 'Place a Green cell; stepping on it advances the player 1 cell toward Center.',
      rangeLabel: 'Global',
      durationLabel: '3 turns',
      step1Hint: 'Pick a cell for Green mark',
      lockActionLabel: 'place Green mark',
    },
    but_den: {
      name: 'Black Pen',
      effect: 'Place a Black cell; stepping on it stuns the victim for their next turn.',
      rangeLabel: 'Global',
      durationLabel: '3 turns',
      step1Hint: 'Pick a cell for Black mark',
      lockActionLabel: 'place Black mark',
    },
    hao_quang: {
      name: 'Halo Pen',
      effect: 'Pull every opponent 1 cell toward you (silenced 1 turn); you gain Shield for 1 turn.',
      rangeLabel: 'Global',
      durationLabel: '1 turn',
      step1Hint: 'Lock in to pull all opponents',
      lockActionLabel: 'cast Halo',
    },
    but_gay: {
      name: 'Broken Pen',
      effect: 'Step 1 cell diagonally to an adjacent diagonal cell (not directly into Center), then silenced 1 turn.',
      rangeLabel: 'Diagonal',
      durationLabel: 'Instant',
      step1Hint: 'Pick an adjacent diagonal cell',
      lockActionLabel: 'step diagonally',
    },
    cam_ung: {
      name: 'Touch Pen',
      effect: 'Remotely trigger a trap mark on the board.',
      rangeLabel: 'Global',
      durationLabel: 'Instant',
      step1Hint: 'Pick a trap mark to trigger',
      lockActionLabel: 'trigger trap',
    },
    but_he: {
      name: 'Clown Pen',
      effect: 'Place a hidden Clown Box; anyone within 1 cell is scared 1 cell away and it vanishes.',
      rangeLabel: 'Global',
      durationLabel: '4 turns',
      step1Hint: 'Pick a cell for hidden Clown Box',
      lockActionLabel: 'place Clown Box',
    },
    tai_xiu: {
      name: 'Dice Pen',
      effect: 'Place a Dice cell: 50% Green (+1 toward Center) or 50% Red (back 2 cells).',
      rangeLabel: 'Global',
      durationLabel: '4 turns',
      step1Hint: 'Pick a cell for Dice mark',
      lockActionLabel: 'place Dice mark',
    },
    but_neon: {
      name: 'Neon Pen',
      effect: 'Draw a 2-wall corridor along the chosen direction to the board edge (2 turns).',
      rangeLabel: 'Global',
      durationLabel: '2 turns',
      step1Hint: 'Pick start cell of Neon corridor',
      step2Hint: 'Pick corridor direction',
      lockActionLabel: 'draw Neon corridor',
    },
    but_tuong: {
      name: 'Wall Pen',
      effect: 'Freehand draw up to 4 connected Edge Walls starting adjacent to you (3 turns).',
      rangeLabel: 'Adjacent',
      durationLabel: '3 turns',
      step1Hint: 'Pick up to 4 connected gaps',
      lockActionLabel: 'draw 4-wall path',
    },
    thay_boi: {
      name: 'Fortune Pen',
      effect: 'Guess if an opponent Moves or Draws THIS turn; if right, gain +1 Move next turn.',
      rangeLabel: 'Global',
      durationLabel: '1 turn',
      step1Hint: 'Pick opponent and guess Move or Draw',
      lockActionLabel: 'divine {target}',
    },
    tinh_ban: {
      name: 'Friendship Pen',
      effect: 'Guess opponent action NEXT turn: right = +1 step toward Center; wrong = stunned 1 turn.',
      rangeLabel: 'Global',
      durationLabel: '1 turn',
      step1Hint: 'Pick opponent and predict next turn',
      lockActionLabel: 'bet Friendship with {target}',
    },
    benh_dich: {
      name: 'Plague Pen',
      effect: 'Push every opponent 1 cell away from you.',
      rangeLabel: 'Global',
      durationLabel: 'Instant',
      step1Hint: 'Lock in to repel all opponents',
      lockActionLabel: 'unleash Plague',
    },
    si_vi: {
      name: 'Swift Pen',
      effect: 'For the next 2 turns, choosing Move advances +1 extra cell.',
      rangeLabel: 'Self',
      durationLabel: '2 turns',
      step1Hint: 'Lock in for +1 Move speed',
      lockActionLabel: 'activate Swift Pen',
    },
    loc_xoay: {
      name: 'Tornado Pen',
      effect: 'Choose Left or Right to rotate all trap/effect marks on the board 90 degrees.',
      rangeLabel: 'Global',
      durationLabel: 'Instant',
      step1Hint: 'Pick Left (CCW) or Right (CW)',
      lockActionLabel: 'spin the board',
    },
    thu_dien: {
      name: 'Voltage Pen',
      effect: 'Blackout opponents for 2 turns (3×3 vision only); you keep full board vision.',
      rangeLabel: 'Global',
      durationLabel: '2 turns',
      step1Hint: 'Lock in to trigger Blackout',
      lockActionLabel: 'cut the lights',
    },
    thuc_thoi: {
      name: 'Instant Pen',
      effect: 'Teleport to a random unoccupied cell on the board.',
      rangeLabel: 'Self',
      durationLabel: 'Instant',
      step1Hint: 'Lock in to teleport randomly',
      lockActionLabel: 'instant teleport',
    },
    re_muc: {
      name: 'Ink Scatter Pen',
      effect: 'Randomly shuffle all traps, effects, and walls across the board; gain Shield for 1 turn.',
      rangeLabel: 'Global',
      durationLabel: '1 turn',
      step1Hint: 'Lock in to scatter everything',
      lockActionLabel: 'scatter ink',
    },
    muc_tran: {
      name: 'Ink Flood',
      effect: 'Coat an entire row or column with Glue for 4 turns (except Center).',
      rangeLabel: 'Global',
      durationLabel: '4 turns',
      step1Hint: 'Pick a cell on the target row or column',
      step2Hint: 'Pick row or column direction',
      lockActionLabel: 'unleash Ink Flood',
    },
    thien_thach: {
      name: 'Meteor Pen',
      effect: 'Mark a 3×3 Meteor Zone (not Center). Next turn end wipes marks/walls, pushes rivals, and glues 1 turn.',
      rangeLabel: 'Range 5',
      durationLabel: '2 turns',
      step1Hint: 'Pick center of 3×3 Meteor Zone',
      lockActionLabel: 'call Meteor',
    },
  },
};

export const DICTIONARIES: Record<Language, I18nDictionary> = { vi, en };

export function getDict(lang: Language): I18nDictionary {
  return DICTIONARIES[lang] ?? DICTIONARIES.vi;
}
