import { doc, getDoc, setDoc } from 'firebase/firestore';
import { ECONOMY_CONFIG } from '../config/economy';
import type { RarityKey } from '../config/i18n';
import {
  ALL_PEN_IDS,
  DECK_SIZE,
  DECK_STRUCTURE,
  PENS,
  STARTER_DECK,
  STARTER_PEN,
  type PenId,
} from '../config/pens';
import { ensureSignedIn, getDb, isFirebaseConfigured, sha256Hex } from './firebase';
import type { WinReason } from '../engine/types';

export { ALL_PEN_IDS, STARTER_DECK };

export type AvatarId = 'ink_drop' | 'pencil' | 'crown' | 'star' | 'cat' | 'leaf';

export const AVATAR_IDS: AvatarId[] = ['ink_drop', 'pencil', 'crown', 'star', 'cat', 'leaf'];

export interface RecentMatchRecord {
  id: string;
  mode: string;
  won: boolean;
  forfeited?: boolean;
  players: number;
  turns: number;
  inkEarned: number;
  at: number;
}

export interface RollHistoryRecord {
  penId: PenId;
  isNew: boolean;
  refund: number;
  at: number;
}

export interface LastPlayConfig {
  mode: 'bot' | 'pass_and_play';
  playerCount: 2 | 3 | 4;
  difficulty: 'easy' | 'normal' | 'hard';
}

export interface PlayerProfile {
  deviceId: string;
  recoveryCode: string;
  displayName: string;
  avatarId: AvatarId;
  hasOnboarded: boolean;
  skipAnimations: boolean;
  skipTutorialHints: boolean;
  lastPlayConfig: LastPlayConfig;
  ink: number;
  collection: PenId[];
  deck: PenId[];
  pityRare: number;
  pityEpic: number;
  pityLegendary: number;
  dailyMatchesDate: string;
  dailyMatchesCount: number;
  totalMatches: number;
  totalWins: number;
  recentMatches: RecentMatchRecord[];
  rollHistory: RollHistoryRecord[];
  updatedAt: number;
}

export interface DeckValidationResult {
  valid: boolean;
  counts: Record<RarityKey, number>;
  total: number;
  reason?: string;
}

export interface RollResult {
  penId: PenId;
  rarity: RarityKey;
  isNew: boolean;
  refundInk: number;
  profile: PlayerProfile;
}

export interface MatchRewardResult {
  inkEarned: number;
  capped: boolean;
  tooShort: boolean;
  profile: PlayerProfile;
}

export interface CloudProfileMeta {
  username?: string;
  authProvider?: 'password' | 'google' | 'anonymous';
  email?: string;
}

const PROFILE_STORAGE_KEY = 'vitrace_player_profile_v1';
const INITIAL_INK = 500;
const LEGENDARY_SOFT_PITY_START = 65;
const LEGENDARY_SOFT_PITY_STEP = 0.05;

function todayString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateId(prefix: string, length: number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = prefix;
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function generateRecoveryCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const seg = () => {
    let s = '';
    for (let i = 0; i < 4; i++) {
      s += chars[Math.floor(Math.random() * chars.length)];
    }
    return s;
  };
  return `VT-${seg()}-${seg()}-${seg()}-${seg()}`;
}

function createDefaultProfile(): PlayerProfile {
  const deviceId = generateId('VT-', 10);
  const recoveryCode = generateRecoveryCode();
  return {
    deviceId,
    recoveryCode,
    displayName: `Người chơi ${deviceId.slice(-4)}`,
    avatarId: 'ink_drop',
    hasOnboarded: false,
    skipAnimations: false,
    skipTutorialHints: false,
    lastPlayConfig: { mode: 'bot', playerCount: 2, difficulty: 'easy' },
    ink: INITIAL_INK,
    collection: [...STARTER_DECK],
    deck: [...STARTER_DECK],
    pityRare: 0,
    pityEpic: 0,
    pityLegendary: 0,
    dailyMatchesDate: todayString(),
    dailyMatchesCount: 0,
    totalMatches: 0,
    totalWins: 0,
    recentMatches: [],
    rollHistory: [],
    updatedAt: Date.now(),
  };
}

function normalizeProfile(raw: Partial<PlayerProfile>): PlayerProfile {
  const base = createDefaultProfile();
  const today = todayString();
  const sameDay = raw.dailyMatchesDate === today;

  const collectionSet = new Set<PenId>(
    Array.isArray(raw.collection)
      ? raw.collection.filter((id): id is PenId => id in PENS)
      : STARTER_DECK
  );
  for (const starter of STARTER_DECK) {
    collectionSet.add(starter);
  }

  const deck = Array.isArray(raw.deck)
    ? raw.deck.filter((id): id is PenId => collectionSet.has(id))
    : [...STARTER_DECK];

  const avatarId: AvatarId =
    typeof raw.avatarId === 'string' && AVATAR_IDS.includes(raw.avatarId as AvatarId)
      ? (raw.avatarId as AvatarId)
      : 'ink_drop';

  const recentMatches: RecentMatchRecord[] = Array.isArray(raw.recentMatches)
    ? raw.recentMatches
        .filter(
          (m): m is RecentMatchRecord =>
            Boolean(m) && typeof m.id === 'string' && typeof m.at === 'number'
        )
        .slice(0, 5)
    : [];

  const rollHistory: RollHistoryRecord[] = Array.isArray(raw.rollHistory)
    ? raw.rollHistory
        .filter(
          (r): r is RollHistoryRecord =>
            Boolean(r) && typeof r.penId === 'string' && r.penId in PENS && typeof r.at === 'number'
        )
        .slice(0, 5)
    : [];

  const rawConfig = raw.lastPlayConfig;
  const lastPlayConfig: LastPlayConfig = {
    mode:
      rawConfig && (rawConfig.mode === 'bot' || rawConfig.mode === 'pass_and_play')
        ? rawConfig.mode
        : 'bot',
    playerCount:
      rawConfig && (rawConfig.playerCount === 2 || rawConfig.playerCount === 3 || rawConfig.playerCount === 4)
        ? rawConfig.playerCount
        : 2,
    difficulty:
      rawConfig &&
      (rawConfig.difficulty === 'easy' || rawConfig.difficulty === 'normal' || rawConfig.difficulty === 'hard')
        ? rawConfig.difficulty
        : (typeof raw.totalMatches === 'number' && raw.totalMatches < 3 ? 'easy' : 'normal'),
  };

  const normalizedCollection = Array.from(collectionSet);
  const migratedDeck = migrateDeck(deck, normalizedCollection);

  return {
    deviceId: typeof raw.deviceId === 'string' && raw.deviceId ? raw.deviceId : base.deviceId,
    recoveryCode:
      typeof raw.recoveryCode === 'string' && raw.recoveryCode ? raw.recoveryCode : base.recoveryCode,
    displayName:
      typeof raw.displayName === 'string' && raw.displayName.trim()
        ? raw.displayName.trim().slice(0, 24)
        : base.displayName,
    avatarId,
    hasOnboarded: typeof raw.hasOnboarded === 'boolean' ? raw.hasOnboarded : true,
    skipAnimations: typeof raw.skipAnimations === 'boolean' ? raw.skipAnimations : false,
    skipTutorialHints: typeof raw.skipTutorialHints === 'boolean' ? raw.skipTutorialHints : false,
    lastPlayConfig,
    ink: typeof raw.ink === 'number' && Number.isFinite(raw.ink) ? Math.max(0, Math.floor(raw.ink)) : base.ink,
    collection: normalizedCollection,
    deck: migratedDeck,
    pityRare: typeof raw.pityRare === 'number' ? Math.max(0, Math.floor(raw.pityRare)) : 0,
    pityEpic: typeof raw.pityEpic === 'number' ? Math.max(0, Math.floor(raw.pityEpic)) : 0,
    pityLegendary: typeof raw.pityLegendary === 'number' ? Math.max(0, Math.floor(raw.pityLegendary)) : 0,
    dailyMatchesDate: today,
    dailyMatchesCount: sameDay && typeof raw.dailyMatchesCount === 'number' ? raw.dailyMatchesCount : 0,
    totalMatches: typeof raw.totalMatches === 'number' ? Math.max(0, raw.totalMatches) : 0,
    totalWins: typeof raw.totalWins === 'number' ? Math.max(0, raw.totalWins) : 0,
    recentMatches,
    rollHistory,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
  };
}

export function validateDeck(deck: PenId[], ownedCollection?: PenId[]): DeckValidationResult {
  const unique = new Set<PenId>();
  const counts: Record<RarityKey, number> = { common: 0, rare: 0, epic: 0, legendary: 0 };
  const ownedSet = ownedCollection ? new Set(ownedCollection) : null;

  for (const penId of deck) {
    if (!(penId in PENS)) {
      return { valid: false, counts, total: deck.length, reason: 'invalid_pen' };
    }
    if (ownedSet && !ownedSet.has(penId)) {
      return { valid: false, counts, total: deck.length, reason: 'not_owned' };
    }
    if (unique.has(penId)) {
      return { valid: false, counts, total: deck.length, reason: 'duplicate_pen' };
    }
    unique.add(penId);
    counts[PENS[penId].rarity] += 1;
  }

  if (!unique.has(STARTER_PEN)) {
    return { valid: false, counts, total: unique.size, reason: 'missing_chi' };
  }

  const valid =
    unique.size === DECK_SIZE &&
    counts.common === DECK_STRUCTURE.common &&
    counts.rare === DECK_STRUCTURE.rare &&
    counts.epic === DECK_STRUCTURE.epic &&
    counts.legendary === DECK_STRUCTURE.legendary;

  return {
    valid,
    counts,
    total: unique.size,
    reason: valid ? undefined : 'invalid_structure',
  };
}

export function migrateDeck(deck: PenId[], ownedCollection: PenId[]): PenId[] {
  const ownedSet = new Set<PenId>([...STARTER_DECK, ...ownedCollection.filter((id) => id in PENS)]);
  const ownedList = Array.from(ownedSet);

  if (validateDeck(deck, ownedList).valid) {
    return [...deck];
  }

  const chosen = new Set<PenId>();
  const counts: Record<RarityKey, number> = { common: 0, rare: 0, epic: 0, legendary: 0 };

  const tryAdd = (penId: PenId): boolean => {
    if (!(penId in PENS) || !ownedSet.has(penId) || chosen.has(penId)) return false;
    const rarity = PENS[penId].rarity;
    if (counts[rarity] >= DECK_STRUCTURE[rarity]) return false;
    chosen.add(penId);
    counts[rarity] += 1;
    return true;
  };

  // Always guarantee starter pen ('chi') is included first
  tryAdd(STARTER_PEN);

  // Preserve valid pens from existing deck up to the 4-tier quotas
  for (const penId of deck) {
    tryAdd(penId);
  }

  // Fill remaining quotas from owned collection, then starter deck
  for (const penId of ownedList) {
    tryAdd(penId);
  }
  for (const penId of STARTER_DECK) {
    tryAdd(penId);
  }

  const result = Array.from(chosen);
  return validateDeck(result, ownedList).valid ? result : [...STARTER_DECK];
}

class ProfileService {
  private cached: PlayerProfile | null = null;
  private listeners = new Set<(profile: PlayerProfile) => void>();

  public subscribe(listener: (profile: PlayerProfile) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(profile: PlayerProfile): void {
    this.listeners.forEach((fn) => fn(profile));
  }

  public getProfile(): PlayerProfile {
    if (this.cached) {
      const today = todayString();
      if (this.cached.dailyMatchesDate !== today) {
        this.cached = {
          ...this.cached,
          dailyMatchesDate: today,
          dailyMatchesCount: 0,
        };
        this.persistLocal(this.cached);
      }
      return this.cached;
    }

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
          this.cached = normalizeProfile(parsed);
          this.persistLocal(this.cached);
          return this.cached;
        }
      }
    } catch {
      // Fallback to new profile
    }

    this.cached = createDefaultProfile();
    this.persistLocal(this.cached);
    void this.syncToFirestore(this.cached);
    return this.cached;
  }

  private persistLocal(profile: PlayerProfile): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
      }
    } catch {
      // Ignore storage errors
    }
  }

  private saveProfile(profile: PlayerProfile): PlayerProfile {
    const next = { ...profile, updatedAt: Date.now() };
    this.cached = next;
    this.persistLocal(next);
    this.notify(next);
    void this.syncToFirestore(next);
    return next;
  }

  public async syncToFirestore(
    profile: PlayerProfile,
    options?: { restoredFromHash?: string }
  ): Promise<void> {
    const db = getDb();
    if (!db || !isFirebaseConfigured) return;
    const uid = await ensureSignedIn();
    if (!uid) return;
    try {
      const recoveryHash = await sha256Hex(profile.recoveryCode.trim().toUpperCase());
      const {
        recoveryCode: _omitted,
        skipAnimations: _skipAnim,
        skipTutorialHints: _skipHints,
        lastPlayConfig: _lastConfig,
        rollHistory: _rollHist,
        ...safeProfile
      } = profile;
      const remotePayload = {
        ...safeProfile,
        recoveryHash,
        ...(options?.restoredFromHash ? { restoredFromHash: options.restoredFromHash } : {}),
      };
      await setDoc(doc(db, 'users', uid), remotePayload, { merge: true });
      if (!options?.restoredFromHash) {
        const { restoredFromHash: _restoredHash, ...indexProfile } = remotePayload;
        await setDoc(
          doc(db, 'recoveryIndex', recoveryHash),
          {
            ownerUid: uid,
            profile: indexProfile,
            updatedAt: profile.updatedAt,
          },
          { merge: true }
        );
      }
    } catch (err) {
      console.warn('[ViTrace] Failed to sync profile to Firestore:', err);
    }
  }

  public async loadCloudProfile(uid: string): Promise<PlayerProfile | null> {
    const db = getDb();
    if (!db || !isFirebaseConfigured || !uid) return null;

    const local = this.getProfile();
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (!snap.exists()) {
        return null;
      }
      const remoteData = snap.data() as Partial<PlayerProfile>;
      const remote = normalizeProfile({
        ...remoteData,
        recoveryCode: local.recoveryCode,
      });
      this.cached = remote;
      this.persistLocal(remote);
      this.notify(remote);
      return remote;
    } catch (err) {
      console.warn('[ViTrace] Failed to load cloud profile:', err);
      return null;
    }
  }

  public async saveCloudProfile(uid: string, extraMeta?: CloudProfileMeta): Promise<void> {
    const db = getDb();
    if (!db || !isFirebaseConfigured || !uid) return;

    const profile = this.getProfile();
    try {
      const recoveryHash = await sha256Hex(profile.recoveryCode.trim().toUpperCase());
      const {
        recoveryCode: _omitted,
        skipAnimations: _skipAnim,
        skipTutorialHints: _skipHints,
        lastPlayConfig: _lastConfig,
        rollHistory: _rollHist,
        ...safeProfile
      } = profile;

      const metaPayload: Record<string, string> = {};
      if (extraMeta?.username) metaPayload.username = extraMeta.username;
      if (extraMeta?.authProvider) metaPayload.authProvider = extraMeta.authProvider;
      if (extraMeta?.email) metaPayload.email = extraMeta.email;

      const remotePayload = {
        ...safeProfile,
        ...metaPayload,
        recoveryHash,
      };
      await setDoc(doc(db, 'users', uid), remotePayload, { merge: true });
      await setDoc(
        doc(db, 'recoveryIndex', recoveryHash),
        {
          ownerUid: uid,
          profile: remotePayload,
          updatedAt: profile.updatedAt,
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('[ViTrace] Failed to save cloud profile:', err);
    }
  }

  public async loadFromFirestore(): Promise<PlayerProfile> {
    const local = this.getProfile();
    const db = getDb();
    if (!db || !isFirebaseConfigured) return local;
    const uid = await ensureSignedIn();
    if (!uid) return local;

    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (snap.exists()) {
        const remoteData = snap.data() as Partial<PlayerProfile>;
        const remote = normalizeProfile({
          ...remoteData,
          recoveryCode: local.recoveryCode,
        });
        if (remote.updatedAt > local.updatedAt) {
          this.cached = remote;
          this.persistLocal(remote);
          this.notify(remote);
          return remote;
        }
      } else {
        await this.syncToFirestore(local);
      }
    } catch (err) {
      console.warn('[ViTrace] Failed to load profile from Firestore:', err);
    }
    return local;
  }

  public updateDisplayName(name: string): PlayerProfile {
    const current = this.getProfile();
    const cleaned = name.trim().slice(0, 24);
    if (!cleaned) return current;
    return this.saveProfile({ ...current, displayName: cleaned });
  }

  public updateAvatar(avatarId: AvatarId): PlayerProfile {
    const current = this.getProfile();
    return this.saveProfile({ ...current, avatarId });
  }

  public completeOnboarding(displayName: string, avatarId: AvatarId): PlayerProfile {
    const current = this.getProfile();
    const cleaned = displayName.trim().slice(0, 24) || current.displayName;
    return this.saveProfile({
      ...current,
      displayName: cleaned,
      avatarId,
      hasOnboarded: true,
    });
  }

  public updatePreferences(prefs: {
    skipAnimations?: boolean;
    skipTutorialHints?: boolean;
    lastPlayConfig?: LastPlayConfig;
  }): PlayerProfile {
    const current = this.getProfile();
    return this.saveProfile({
      ...current,
      skipAnimations: prefs.skipAnimations ?? current.skipAnimations,
      skipTutorialHints: prefs.skipTutorialHints ?? current.skipTutorialHints,
      lastPlayConfig: prefs.lastPlayConfig ?? current.lastPlayConfig,
    });
  }

  public saveDeck(deck: PenId[]): { ok: boolean; profile: PlayerProfile; validation: DeckValidationResult } {
    const current = this.getProfile();
    const validation = validateDeck(deck, current.collection);
    if (!validation.valid) {
      return { ok: false, profile: current, validation };
    }
    const updated = this.saveProfile({ ...current, deck: [...deck] });
    return { ok: true, profile: updated, validation };
  }

  public resetDeckToStarter(): PlayerProfile {
    const current = this.getProfile();
    return this.saveProfile({ ...current, deck: [...STARTER_DECK] });
  }

  private computeSingleRoll(
    current: PlayerProfile
  ): { result: Omit<RollResult, 'profile'>; nextProfile: PlayerProfile } | null {
    if (current.ink < ECONOMY_CONFIG.roll.cost) {
      return null;
    }

    const nextRarePity = current.pityRare + 1;
    const nextEpicPity = (current.pityEpic ?? 0) + 1;
    const nextLegendaryPity = current.pityLegendary + 1;
    const { rates, pity } = ECONOMY_CONFIG.roll;

    const softPityBonus =
      nextLegendaryPity >= LEGENDARY_SOFT_PITY_START
        ? (nextLegendaryPity - LEGENDARY_SOFT_PITY_START + 1) * LEGENDARY_SOFT_PITY_STEP
        : 0;
    const effectiveLegendaryRate = Math.min(1, rates.legendary + softPityBonus);

    let rarity: RarityKey;
    if (nextLegendaryPity >= pity.legendaryMax) {
      rarity = 'legendary';
    } else if (nextEpicPity >= pity.epicOrHigherMax) {
      const r = Math.random();
      const legShare = effectiveLegendaryRate / (rates.epic + effectiveLegendaryRate);
      rarity = r < legShare ? 'legendary' : 'epic';
    } else if (nextRarePity >= pity.rareOrHigherMax) {
      const r = Math.random();
      const rarePlusTotal = rates.rare + rates.epic + effectiveLegendaryRate;
      if (r < effectiveLegendaryRate / rarePlusTotal) {
        rarity = 'legendary';
      } else if (r < (effectiveLegendaryRate + rates.epic) / rarePlusTotal) {
        rarity = 'epic';
      } else {
        rarity = 'rare';
      }
    } else {
      const r = Math.random();
      if (r < effectiveLegendaryRate) {
        rarity = 'legendary';
      } else {
        const remaining = Math.max(0, 1 - effectiveLegendaryRate);
        const nonLegTotal = rates.common + rates.rare + rates.epic;
        const epicCut = effectiveLegendaryRate + remaining * (rates.epic / nonLegTotal);
        const rareCut = epicCut + remaining * (rates.rare / nonLegTotal);
        if (r < epicCut) {
          rarity = 'epic';
        } else if (r < rareCut) {
          rarity = 'rare';
        } else {
          rarity = 'common';
        }
      }
    }

    const pool = ALL_PEN_IDS.filter((id) => PENS[id].rarity === rarity);
    const penId = pool[Math.floor(Math.random() * pool.length)];

    const isNew = !current.collection.includes(penId);
    const refundInk = isNew ? 0 : ECONOMY_CONFIG.roll.duplicateRefund[rarity];
    const nextCollection = isNew ? [...current.collection, penId] : current.collection;

    const nextRollHistory: RollHistoryRecord[] = [
      { penId, isNew, refund: refundInk, at: Date.now() },
      ...(current.rollHistory ?? []),
    ].slice(0, 5);

    const nextProfile: PlayerProfile = {
      ...current,
      ink: current.ink - ECONOMY_CONFIG.roll.cost + refundInk,
      collection: nextCollection,
      pityRare: rarity === 'rare' || rarity === 'epic' || rarity === 'legendary' ? 0 : nextRarePity,
      pityEpic: rarity === 'epic' || rarity === 'legendary' ? 0 : nextEpicPity,
      pityLegendary: rarity === 'legendary' ? 0 : nextLegendaryPity,
      rollHistory: nextRollHistory,
    };

    return {
      result: { penId, rarity, isNew, refundInk },
      nextProfile,
    };
  }

  public rollPen(): RollResult | null {
    const computed = this.computeSingleRoll(this.getProfile());
    if (!computed) return null;
    const updatedProfile = this.saveProfile(computed.nextProfile);
    return {
      ...computed.result,
      profile: updatedProfile,
    };
  }

  public rollMany(count: number): RollResult[] | null {
    if (!Number.isInteger(count) || count <= 0) return null;
    const current = this.getProfile();
    if (current.ink < ECONOMY_CONFIG.roll.cost * count) {
      return null;
    }

    let working = current;
    const rawResults: Array<Omit<RollResult, 'profile'>> = [];
    for (let i = 0; i < count; i += 1) {
      const step = this.computeSingleRoll(working);
      if (!step) break;
      working = step.nextProfile;
      rawResults.push(step.result);
    }

    if (rawResults.length === 0) return null;
    const saved = this.saveProfile(working);
    return rawResults.map((r) => ({ ...r, profile: saved }));
  }

  public recordMatchReward(params: {
    won: boolean;
    forfeited?: boolean;
    turnsPlayed: number;
    mode?: string;
    players?: number;
    hasBots?: boolean;
    winReason?: WinReason | null;
  }): MatchRewardResult {
    const current = this.getProfile();
    const today = todayString();
    const dailyCount = current.dailyMatchesDate === today ? current.dailyMatchesCount : 0;

    const createRecord = (inkEarned: number): RecentMatchRecord => ({
      id: `M-${Date.now().toString(36)}`,
      mode: params.mode ?? 'bot',
      won: params.won,
      forfeited: Boolean(params.forfeited),
      players: params.players ?? 2,
      turns: params.turnsPlayed,
      inkEarned,
      at: Date.now(),
    });

    const bypassMinTurns =
      params.won && !params.forfeited && params.winReason === 'last_standing';

    if (
      params.forfeited ||
      (!bypassMinTurns && params.turnsPlayed < ECONOMY_CONFIG.inkRewards.minTurnsForReward)
    ) {
      const nextRecent = [createRecord(0), ...current.recentMatches].slice(0, 5);
      const updated = this.saveProfile({
        ...current,
        dailyMatchesDate: today,
        dailyMatchesCount: dailyCount,
        totalMatches: current.totalMatches + 1,
        totalWins: current.totalWins + (params.won ? 1 : 0),
        recentMatches: nextRecent,
      });
      return {
        inkEarned: 0,
        capped: false,
        tooShort:
          !params.forfeited &&
          !bypassMinTurns &&
          params.turnsPlayed < ECONOMY_CONFIG.inkRewards.minTurnsForReward,
        profile: updated,
      };
    }

    const isBotMatch =
      typeof params.hasBots === 'boolean' ? params.hasBots : (params.mode ?? 'bot') === 'bot';
    const baseReward = params.won
      ? isBotMatch
        ? ECONOMY_CONFIG.inkRewards.botWin
        : ECONOMY_CONFIG.inkRewards.win
      : isBotMatch
        ? ECONOMY_CONFIG.inkRewards.botLoss
        : ECONOMY_CONFIG.inkRewards.loss;
    const capped = dailyCount >= ECONOMY_CONFIG.inkRewards.dailyFullRewardCap;
    const inkEarned = capped
      ? Math.floor(baseReward * ECONOMY_CONFIG.inkRewards.postCapMultiplier)
      : baseReward;

    const nextRecent = [createRecord(inkEarned), ...current.recentMatches].slice(0, 5);

    const updated = this.saveProfile({
      ...current,
      ink: current.ink + inkEarned,
      dailyMatchesDate: today,
      dailyMatchesCount: dailyCount + 1,
      totalMatches: current.totalMatches + 1,
      totalWins: current.totalWins + (params.won ? 1 : 0),
      recentMatches: nextRecent,
    });

    return {
      inkEarned,
      capped,
      tooShort: false,
      profile: updated,
    };
  }

  public async restoreByRecoveryCode(code: string): Promise<{ ok: boolean; profile?: PlayerProfile }> {
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return { ok: false };

    const db = getDb();
    if (db && isFirebaseConfigured) {
      await ensureSignedIn();
      try {
        const recoveryHash = await sha256Hex(cleaned);
        const snap = await getDoc(doc(db, 'recoveryIndex', recoveryHash));
        if (snap.exists()) {
          const indexData = snap.data() as { profile?: Partial<PlayerProfile> };
          if (indexData.profile) {
            const restored = normalizeProfile({
              ...indexData.profile,
              recoveryCode: cleaned,
            });
            await this.syncToFirestore(restored, { restoredFromHash: recoveryHash });
            const rotated: PlayerProfile = {
              ...restored,
              recoveryCode: generateRecoveryCode(),
              updatedAt: Date.now(),
            };
            this.cached = rotated;
            this.persistLocal(rotated);
            this.notify(rotated);
            await this.syncToFirestore(rotated);
            return { ok: true, profile: rotated };
          }
        }
      } catch (err) {
        console.warn('[ViTrace] Recovery lookup failed:', err);
      }
    }

    const local = this.getProfile();
    if (local.recoveryCode.toUpperCase() === cleaned) {
      return { ok: true, profile: local };
    }
    return { ok: false };
  }
}

export const profileService = new ProfileService();
