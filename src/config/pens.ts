export type PenRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type PenTier = 1 | 2 | 3 | 4;
export type PenTargetType =
  | 'cell'
  | 'direction'
  | 'cell_and_direction'
  | 'edge'
  | 'edge_and_direction'
  | 'edge_path'
  | 'two_cells'
  | 'player_and_action'
  | 'none'
  | 'player';
export type MarkType =
  | 'glue'
  | 'wax'
  | 'ice'
  | 'portal'
  | 'trap'
  | 'arrow'
  | 'sinkhole'
  | 'mud'
  | 'spike'
  | 'quicksand'
  | 'mine'
  | 'rainbow_beacon'
  | 'meteor_zone'
  | 'steel_net'
  | 'clown_box'
  | 'taixiu'
  | 'red_zone'
  | 'green_zone'
  | 'black_zone'
  | 'void_dot'
  | 'spring_pad';

export type PenId =
  // 32 Common
  | 'chi'
  | 'muc'
  | 'keo'
  | 'tay'
  | 'than'
  | 'ke'
  | 'sap'
  | 'phan'
  | 'bun_lay'
  | 'den_pin'
  | 'cua_cat'
  | 'gio_thoi'
  | 'la_chan'
  | 'gai_nhon'
  | 'tham_bay'
  | 'cat_lun'
  | 'phong_an'
  | 'nghen_muc'
  | 'chi_kim'
  | 'but_do'
  | 'but_xanh'
  | 'but_den'
  | 'hao_quang'
  | 'but_gay'
  | 'cam_ung'
  | 'lo_xo'
  | 'dong_ho_cat'
  | 'xuyen_giay'
  | 'gian_lan'
  | 'tai_xiu'
  | 'tinh_ban'
  | 'min_muc'
  // 21 Rare
  | 'gom'
  | 'giai_an'
  | 'bang'
  | 'giay_can'
  | 'bay'
  | 'compa'
  | 'mui_ten'
  | 'neo_muc'
  | 'nam_cham'
  | 'but_sat'
  | 'buoc_nhay'
  | 'da_quang'
  | 'but_he'
  | 'but_xoa'
  | 'but_neon'
  | 'but_tuong'
  | 'thay_boi'
  | 'benh_dich'
  | 'si_vi'
  | 'guong'
  | 'thuc_thoi'
  // 13 Epic
  | 'hoan_vi'
  | 'hoa_ao'
  | 'ho_muc'
  | 'xieng_xich'
  | 'luoi_thep'
  | 'but_xoa_tuong'
  | 'muc_tran'
  | 'thien_thach'
  | 'mat_do'
  | 'loc_xoay'
  | 'thu_dien'
  | 'ma_luong'
  | 'sao_chep'
  // 4 Legendary
  | 'cau_vong'
  | 'cong'
  | 'dai_tay'
  | 're_muc';

export interface PenDefinition {
  id: PenId;
  rarity: PenRarity;
  tier: PenTier;
  /** Manhattan distance from player; 0 = self, Infinity = whole board */
  range: number;
  /** Duration in turns; 0 = instant */
  duration: number;
  /** Draw weight inside a 12-pen deck */
  weight: number;
  targetType: PenTargetType;
  markType?: MarkType;
  isEdgeWall?: boolean;
  hidden?: boolean;
  /** Pens that directly counter or neutralize this pen's effect */
  counteredBy: PenId[];
}

export const DECK_STRUCTURE: Record<PenRarity, number> = {
  common: 6,
  rare: 3,
  epic: 2,
  legendary: 1,
};

export const DECK_SIZE = 12;
export const STARTER_PEN: PenId = 'chi';

export const RARITY_WEIGHTS: Record<PenRarity, number> = {
  common: 12,
  rare: 8,
  epic: 5,
  legendary: 3,
};

export const PENS: Record<PenId, PenDefinition> = {
  // ── 32 COMMON ─────────────────────────────────────────────────────────────
  chi: {
    id: 'chi',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 4,
    weight: 12,
    targetType: 'edge',
    isEdgeWall: true,
    counteredBy: ['tay', 'gom', 'cua_cat', 'but_xoa', 'but_xoa_tuong'],
  },
  muc: {
    id: 'muc',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 2,
    weight: 12,
    targetType: 'edge_and_direction',
    isEdgeWall: true,
    counteredBy: ['tay', 'gom', 'but_xoa', 'but_xoa_tuong', 'dai_tay'],
  },
  keo: {
    id: 'keo',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: Infinity,
    weight: 12,
    targetType: 'cell',
    markType: 'glue',
    hidden: true,
    counteredBy: ['giai_an', 'la_chan', 'den_pin', 'tay'],
  },
  tay: {
    id: 'tay',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 0,
    weight: 12,
    targetType: 'cell',
    counteredBy: ['but_sat', 'phong_an', 'nghen_muc'],
  },
  than: {
    id: 'than',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 2,
    weight: 12,
    targetType: 'edge_and_direction',
    isEdgeWall: true,
    counteredBy: ['gom', 'but_xoa', 'but_xoa_tuong', 'dai_tay'],
  },
  ke: {
    id: 'ke',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 1,
    weight: 12,
    targetType: 'edge',
    isEdgeWall: true,
    counteredBy: ['tay', 'gom', 'but_xoa', 'but_xoa_tuong', 'dai_tay'],
  },
  sap: {
    id: 'sap',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 3,
    weight: 12,
    targetType: 'cell',
    markType: 'wax',
    counteredBy: ['giai_an', 'tay', 'la_chan'],
  },
  phan: {
    id: 'phan',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 2,
    weight: 12,
    targetType: 'cell_and_direction',
    isEdgeWall: true,
    counteredBy: ['gom', 'but_xoa', 'but_xoa_tuong', 'dai_tay'],
  },
  bun_lay: {
    id: 'bun_lay',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: Infinity,
    weight: 12,
    targetType: 'cell',
    markType: 'mud',
    counteredBy: ['tay', 'giai_an', 'la_chan', 'xuyen_giay'],
  },
  den_pin: {
    id: 'den_pin',
    rarity: 'common',
    tier: 1,
    range: 0,
    duration: 0,
    weight: 12,
    targetType: 'none',
    counteredBy: ['keo', 'bay', 'thu_dien'],
  },
  cua_cat: {
    id: 'cua_cat',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 0,
    weight: 12,
    targetType: 'edge',
    counteredBy: ['phong_an', 'nghen_muc', 'guong'],
  },
  gio_thoi: {
    id: 'gio_thoi',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 0,
    weight: 12,
    targetType: 'cell',
    counteredBy: ['neo_muc', 'la_chan', 'guong'],
  },
  la_chan: {
    id: 'la_chan',
    rarity: 'common',
    tier: 1,
    range: 0,
    duration: 1,
    weight: 12,
    targetType: 'none',
    counteredBy: ['phong_an', 'nghen_muc', 'but_xoa_tuong'],
  },
  gai_nhon: {
    id: 'gai_nhon',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: Infinity,
    weight: 12,
    targetType: 'cell',
    markType: 'spike',
    counteredBy: ['tay', 'la_chan', 'giai_an', 'but_xoa'],
  },
  tham_bay: {
    id: 'tham_bay',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 0,
    weight: 12,
    targetType: 'cell',
    counteredBy: ['phong_an', 'nghen_muc'],
  },
  cat_lun: {
    id: 'cat_lun',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: Infinity,
    weight: 12,
    targetType: 'cell',
    markType: 'quicksand',
    counteredBy: ['tay', 'giai_an', 'la_chan'],
  },
  phong_an: {
    id: 'phong_an',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 1,
    weight: 12,
    targetType: 'player',
    counteredBy: ['giai_an', 'guong', 'la_chan'],
  },
  nghen_muc: {
    id: 'nghen_muc',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 1,
    weight: 12,
    targetType: 'player',
    counteredBy: ['giai_an', 'guong', 'la_chan'],
  },
  chi_kim: {
    id: 'chi_kim',
    rarity: 'common',
    tier: 1,
    range: 0,
    duration: 1,
    weight: 12,
    targetType: 'direction',
    counteredBy: ['chi', 'neo_muc', 'xieng_xich'],
  },
  but_do: {
    id: 'but_do',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 3,
    weight: 12,
    targetType: 'cell',
    markType: 'red_zone',
    counteredBy: ['tay', 'la_chan', 'giai_an', 'but_xoa'],
  },
  but_xanh: {
    id: 'but_xanh',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 3,
    weight: 12,
    targetType: 'cell',
    markType: 'green_zone',
    counteredBy: ['tay', 'gio_thoi', 'but_xoa'],
  },
  but_den: {
    id: 'but_den',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 3,
    weight: 12,
    targetType: 'cell',
    markType: 'black_zone',
    counteredBy: ['tay', 'la_chan', 'giai_an', 'but_xoa'],
  },
  hao_quang: {
    id: 'hao_quang',
    rarity: 'common',
    tier: 1,
    range: 0,
    duration: 0,
    weight: 12,
    targetType: 'none',
    counteredBy: ['la_chan', 'guong', 'chi'],
  },
  but_gay: {
    id: 'but_gay',
    rarity: 'common',
    tier: 1,
    range: 2,
    duration: 0,
    weight: 12,
    targetType: 'cell',
    counteredBy: ['neo_muc', 'xieng_xich', 'but_den'],
  },
  cam_ung: {
    id: 'cam_ung',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 0,
    weight: 12,
    targetType: 'cell',
    counteredBy: ['la_chan', 'giai_an', 'tay'],
  },
  lo_xo: {
    id: 'lo_xo',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: Infinity,
    weight: 12,
    targetType: 'cell',
    markType: 'spring_pad',
    counteredBy: ['tay', 'but_xoa', 'la_chan'],
  },
  dong_ho_cat: {
    id: 'dong_ho_cat',
    rarity: 'common',
    tier: 1,
    range: 0,
    duration: 0,
    weight: 12,
    targetType: 'none',
    counteredBy: ['phong_an', 'nghen_muc'],
  },
  xuyen_giay: {
    id: 'xuyen_giay',
    rarity: 'common',
    tier: 1,
    range: 0,
    duration: 0,
    weight: 12,
    targetType: 'direction',
    counteredBy: ['neo_muc', 'xieng_xich', 'but_den'],
  },
  gian_lan: {
    id: 'gian_lan',
    rarity: 'common',
    tier: 1,
    range: 0,
    duration: 1,
    weight: 12,
    targetType: 'none',
    counteredBy: ['phong_an', 'nghen_muc', 'but_den'],
  },
  tai_xiu: {
    id: 'tai_xiu',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 4,
    weight: 12,
    targetType: 'cell',
    markType: 'taixiu',
    counteredBy: ['tay', 'la_chan', 'but_xoa'],
  },
  tinh_ban: {
    id: 'tinh_ban',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: 1,
    weight: 12,
    targetType: 'player_and_action',
    counteredBy: ['phong_an', 'nghen_muc', 'but_den'],
  },
  min_muc: {
    id: 'min_muc',
    rarity: 'common',
    tier: 1,
    range: Infinity,
    duration: Infinity,
    weight: 12,
    targetType: 'cell',
    markType: 'mine',
    hidden: false,
    counteredBy: ['tay', 'la_chan', 'giai_an', 'but_xoa'],
  },

  // ── 21 RARE ───────────────────────────────────────────────────────────────
  gom: {
    id: 'gom',
    rarity: 'rare',
    tier: 2,
    range: Infinity,
    duration: 0,
    weight: 8,
    targetType: 'cell_and_direction',
    counteredBy: ['but_sat', 'phong_an', 'nghen_muc'],
  },
  giai_an: {
    id: 'giai_an',
    rarity: 'rare',
    tier: 2,
    range: 0,
    duration: 0,
    weight: 8,
    targetType: 'none',
    counteredBy: ['chi', 'ke'],
  },
  bang: {
    id: 'bang',
    rarity: 'rare',
    tier: 2,
    range: Infinity,
    duration: 3,
    weight: 8,
    targetType: 'cell_and_direction',
    markType: 'ice',
    counteredBy: ['tay', 'gom', 'la_chan', 'but_xoa'],
  },
  giay_can: {
    id: 'giay_can',
    rarity: 'rare',
    tier: 2,
    range: 0,
    duration: 2,
    weight: 8,
    targetType: 'none',
    counteredBy: ['phong_an', 'nghen_muc', 'guong'],
  },
  bay: {
    id: 'bay',
    rarity: 'rare',
    tier: 2,
    range: Infinity,
    duration: 4,
    weight: 8,
    targetType: 'cell',
    markType: 'trap',
    hidden: true,
    counteredBy: ['den_pin', 'tham_bay', 'giai_an', 'la_chan', 'tay'],
  },
  compa: {
    id: 'compa',
    rarity: 'rare',
    tier: 2,
    range: Infinity,
    duration: Infinity,
    weight: 8,
    targetType: 'cell_and_direction',
    isEdgeWall: true,
    counteredBy: ['gom', 'but_xoa', 'but_xoa_tuong', 'dai_tay'],
  },
  mui_ten: {
    id: 'mui_ten',
    rarity: 'rare',
    tier: 2,
    range: Infinity,
    duration: Infinity,
    weight: 8,
    targetType: 'cell_and_direction',
    markType: 'arrow',
    counteredBy: ['tay', 'la_chan', 'but_xoa'],
  },
  neo_muc: {
    id: 'neo_muc',
    rarity: 'rare',
    tier: 2,
    range: Infinity,
    duration: 2,
    weight: 8,
    targetType: 'player',
    counteredBy: ['giai_an', 'la_chan', 'guong'],
  },
  nam_cham: {
    id: 'nam_cham',
    rarity: 'rare',
    tier: 2,
    range: Infinity,
    duration: 0,
    weight: 8,
    targetType: 'none',
    counteredBy: ['la_chan', 'guong', 'neo_muc'],
  },
  but_sat: {
    id: 'but_sat',
    rarity: 'rare',
    tier: 2,
    range: Infinity,
    duration: Infinity,
    weight: 8,
    targetType: 'edge',
    isEdgeWall: true,
    counteredBy: ['cua_cat', 'but_xoa', 'but_xoa_tuong', 'dai_tay'],
  },
  buoc_nhay: {
    id: 'buoc_nhay',
    rarity: 'rare',
    tier: 2,
    range: 0,
    duration: 0,
    weight: 8,
    targetType: 'direction',
    counteredBy: ['neo_muc', 'xieng_xich', 'keo'],
  },
  da_quang: {
    id: 'da_quang',
    rarity: 'rare',
    tier: 2,
    range: 0,
    duration: 2,
    weight: 8,
    targetType: 'none',
    counteredBy: ['phong_an', 'nghen_muc', 'thu_dien'],
  },
  but_he: {
    id: 'but_he',
    rarity: 'rare',
    tier: 2,
    range: Infinity,
    duration: 4,
    weight: 8,
    targetType: 'cell',
    markType: 'clown_box',
    hidden: true,
    counteredBy: ['den_pin', 'tham_bay', 'la_chan', 'tay', 'but_xoa'],
  },
  but_xoa: {
    id: 'but_xoa',
    rarity: 'rare',
    tier: 2,
    range: Infinity,
    duration: 0,
    weight: 8,
    targetType: 'cell_and_direction',
    counteredBy: ['phong_an', 'nghen_muc'],
  },
  but_neon: {
    id: 'but_neon',
    rarity: 'rare',
    tier: 2,
    range: Infinity,
    duration: 2,
    weight: 8,
    targetType: 'cell_and_direction',
    isEdgeWall: true,
    counteredBy: ['gom', 'but_xoa', 'but_xoa_tuong', 'dai_tay'],
  },
  but_tuong: {
    id: 'but_tuong',
    rarity: 'rare',
    tier: 2,
    range: 1,
    duration: 3,
    weight: 8,
    targetType: 'edge_path',
    isEdgeWall: true,
    counteredBy: ['gom', 'but_xoa', 'but_xoa_tuong', 'dai_tay'],
  },
  thay_boi: {
    id: 'thay_boi',
    rarity: 'rare',
    tier: 2,
    range: Infinity,
    duration: 1,
    weight: 8,
    targetType: 'player_and_action',
    counteredBy: ['phong_an', 'nghen_muc', 'hoa_ao'],
  },
  benh_dich: {
    id: 'benh_dich',
    rarity: 'rare',
    tier: 2,
    range: 0,
    duration: 0,
    weight: 8,
    targetType: 'none',
    counteredBy: ['la_chan', 'guong', 'neo_muc'],
  },
  si_vi: {
    id: 'si_vi',
    rarity: 'rare',
    tier: 2,
    range: 0,
    duration: 2,
    weight: 8,
    targetType: 'none',
    counteredBy: ['neo_muc', 'xieng_xich', 'but_den'],
  },
  guong: {
    id: 'guong',
    rarity: 'rare',
    tier: 2,
    range: 0,
    duration: 1,
    weight: 8,
    targetType: 'none',
    counteredBy: ['phong_an', 'nghen_muc'],
  },
  thuc_thoi: {
    id: 'thuc_thoi',
    rarity: 'rare',
    tier: 2,
    range: 0,
    duration: 0,
    weight: 8,
    targetType: 'none',
    counteredBy: ['neo_muc', 'xieng_xich', 'phong_an'],
  },

  // ── 13 EPIC ───────────────────────────────────────────────────────────────
  hoan_vi: {
    id: 'hoan_vi',
    rarity: 'epic',
    tier: 3,
    range: Infinity,
    duration: 0,
    weight: 5,
    targetType: 'player',
    counteredBy: ['la_chan', 'guong', 'phong_an'],
  },
  hoa_ao: {
    id: 'hoa_ao',
    rarity: 'epic',
    tier: 3,
    range: 0,
    duration: 2,
    weight: 5,
    targetType: 'none',
    counteredBy: ['phong_an', 'nghen_muc'],
  },
  ho_muc: {
    id: 'ho_muc',
    rarity: 'epic',
    tier: 3,
    range: Infinity,
    duration: Infinity,
    weight: 5,
    targetType: 'cell',
    markType: 'sinkhole',
    hidden: true,
    counteredBy: ['den_pin', 'tham_bay', 'la_chan', 'giai_an', 'tay'],
  },
  xieng_xich: {
    id: 'xieng_xich',
    rarity: 'epic',
    tier: 3,
    range: 0,
    duration: 3,
    weight: 5,
    targetType: 'none',
    counteredBy: ['giai_an', 'la_chan', 'guong'],
  },
  luoi_thep: {
    id: 'luoi_thep',
    rarity: 'epic',
    tier: 3,
    range: Infinity,
    duration: 4,
    weight: 5,
    targetType: 'cell',
    markType: 'steel_net',
    hidden: true,
    counteredBy: ['den_pin', 'tham_bay', 'la_chan', 'giai_an', 'tay'],
  },
  but_xoa_tuong: {
    id: 'but_xoa_tuong',
    rarity: 'epic',
    tier: 3,
    range: Infinity,
    duration: 0,
    weight: 5,
    targetType: 'player',
    counteredBy: ['phong_an', 'nghen_muc', 'guong'],
  },
  muc_tran: {
    id: 'muc_tran',
    rarity: 'epic',
    tier: 3,
    range: Infinity,
    duration: 4,
    weight: 5,
    targetType: 'cell_and_direction',
    markType: 'glue',
    counteredBy: ['giai_an', 'la_chan', 'but_xoa', 'dai_tay'],
  },
  thien_thach: {
    id: 'thien_thach',
    rarity: 'epic',
    tier: 3,
    range: Infinity,
    duration: 2,
    weight: 5,
    targetType: 'cell',
    markType: 'meteor_zone',
    counteredBy: ['la_chan', 'gio_thoi', 'but_xoa', 'dai_tay'],
  },
  mat_do: {
    id: 'mat_do',
    rarity: 'epic',
    tier: 3,
    range: Infinity,
    duration: 0,
    weight: 5,
    targetType: 'player',
    counteredBy: ['phong_an', 'nghen_muc', 'guong'],
  },
  loc_xoay: {
    id: 'loc_xoay',
    rarity: 'epic',
    tier: 3,
    range: 0,
    duration: 0,
    weight: 5,
    targetType: 'direction',
    counteredBy: ['phong_an', 'nghen_muc', 'dai_tay'],
  },
  thu_dien: {
    id: 'thu_dien',
    rarity: 'epic',
    tier: 3,
    range: 0,
    duration: 2,
    weight: 5,
    targetType: 'none',
    counteredBy: ['da_quang', 'den_pin', 'giai_an'],
  },
  ma_luong: {
    id: 'ma_luong',
    rarity: 'epic',
    tier: 3,
    range: Infinity,
    duration: 2,
    weight: 5,
    targetType: 'cell',
    markType: 'void_dot',
    counteredBy: ['tay', 'but_xoa', 'dai_tay', 'gio_thoi'],
  },
  sao_chep: {
    id: 'sao_chep',
    rarity: 'epic',
    tier: 3,
    range: Infinity,
    duration: 0,
    weight: 5,
    targetType: 'two_cells',
    counteredBy: ['phong_an', 'nghen_muc', 'dai_tay'],
  },

  // ── 4 LEGENDARY ───────────────────────────────────────────────────────────
  cau_vong: {
    id: 'cau_vong',
    rarity: 'legendary',
    tier: 4,
    range: 2,
    duration: 2,
    weight: 3,
    targetType: 'cell',
    markType: 'rainbow_beacon',
    counteredBy: ['tay', 'but_xoa', 'dai_tay', 're_muc'],
  },
  cong: {
    id: 'cong',
    rarity: 'legendary',
    tier: 4,
    range: Infinity,
    duration: Infinity,
    weight: 3,
    targetType: 'two_cells',
    markType: 'portal',
    counteredBy: ['tay', 'but_xoa', 'dai_tay', 're_muc'],
  },
  dai_tay: {
    id: 'dai_tay',
    rarity: 'legendary',
    tier: 4,
    range: 0,
    duration: 0,
    weight: 3,
    targetType: 'none',
    counteredBy: ['phong_an', 'nghen_muc'],
  },
  re_muc: {
    id: 're_muc',
    rarity: 'legendary',
    tier: 4,
    range: 0,
    duration: 0,
    weight: 3,
    targetType: 'none',
    counteredBy: ['phong_an', 'nghen_muc'],
  },
};

export const ALL_PEN_IDS: PenId[] = Object.keys(PENS) as PenId[];

export const STARTER_DECK: PenId[] = [
  'chi',
  'muc',
  'keo',
  'tay',
  'than',
  'ke',
  'bang',
  'giay_can',
  'da_quang',
  'hoa_ao',
  'hoan_vi',
  'cau_vong',
];

export const UNLOCKABLE_PENS: PenId[] = ALL_PEN_IDS.filter(
  (id) => !STARTER_DECK.includes(id)
);

export function isValidDeck(deck: PenId[]): boolean {
  if (deck.length !== DECK_SIZE) return false;
  const unique = new Set(deck);
  if (unique.size !== DECK_SIZE) return false;
  if (!unique.has(STARTER_PEN)) return false;

  const counts: Record<PenRarity, number> = {
    common: 0,
    rare: 0,
    epic: 0,
    legendary: 0,
  };
  for (const id of deck) {
    const def = PENS[id];
    if (!def) return false;
    counts[def.rarity]++;
  }
  return (
    counts.common === DECK_STRUCTURE.common &&
    counts.rare === DECK_STRUCTURE.rare &&
    counts.epic === DECK_STRUCTURE.epic &&
    counts.legendary === DECK_STRUCTURE.legendary
  );
}
