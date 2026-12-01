import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/firebase', () => ({
  auth: null,
  isFirebaseConfigured: false,
  getDb: () => null,
  ensureSignedIn: async () => null,
  sha256Hex: async (input: string) => `mock_${input}`,
}));

import { ECONOMY_CONFIG } from '../src/config/economy';
import { ALL_PEN_IDS, PENS, type PenRarity } from '../src/config/pens';
import { createGame, matchHasBots } from '../src/engine/resolver';
import { profileService } from '../src/services/profileService';
import { roomService } from '../src/services/roomService';

describe('S2/S5(d) Match Ink Rewards & Bot Detection', () => {
  beforeEach(() => {
    // Reset in-memory cached profile so daily cap & ink start clean each test
    (profileService as unknown as { cached: unknown }).cached = null;
  });

  it('(a) 2P with 1 Bot in online mode sets hasBots=true and awards +15 win / +8 loss', () => {
    const state = createGame(
      [
        { id: 'p0', name: 'Alice', isBot: false },
        { id: 'bot-1', name: 'Bot', isBot: true },
      ],
      12345
    );

    expect(state.hasBots).toBe(true);
    expect(matchHasBots(state)).toBe(true);

    const winRes = profileService.recordMatchReward({
      won: true,
      turnsPlayed: 6,
      mode: 'online',
      players: 2,
      hasBots: matchHasBots(state),
      winReason: 'center',
    });
    expect(winRes.inkEarned).toBe(15);

    const lossRes = profileService.recordMatchReward({
      won: false,
      turnsPlayed: 6,
      mode: 'online',
      players: 2,
      hasBots: matchHasBots(state),
      winReason: 'center',
    });
    expect(lossRes.inkEarned).toBe(8);
  });

  it('(b) 4P with 1 Bot in online mode sets hasBots=true and awards +15 win / +8 loss', () => {
    const state = createGame(
      [
        { id: 'p0', name: 'Alice', isBot: false },
        { id: 'p1', name: 'Bob', isBot: false },
        { id: 'p2', name: 'Charlie', isBot: false },
        { id: 'bot-1', name: 'Bot', isBot: true },
      ],
      54321
    );

    expect(state.hasBots).toBe(true);
    expect(matchHasBots(state)).toBe(true);

    const winRes = profileService.recordMatchReward({
      won: true,
      turnsPlayed: 8,
      mode: 'online',
      players: 4,
      hasBots: matchHasBots(state),
      winReason: 'center',
    });
    expect(winRes.inkEarned).toBe(15);

    const lossRes = profileService.recordMatchReward({
      won: false,
      turnsPlayed: 8,
      mode: 'online',
      players: 4,
      hasBots: matchHasBots(state),
      winReason: 'center',
    });
    expect(lossRes.inkEarned).toBe(8);
  });

  it('(c) 4P without Bot in online mode sets hasBots=false and awards +50 win / +25 loss', () => {
    const state = createGame(
      [
        { id: 'p0', name: 'Alice', isBot: false },
        { id: 'p1', name: 'Bob', isBot: false },
        { id: 'p2', name: 'Charlie', isBot: false },
        { id: 'p3', name: 'Dave', isBot: false },
      ],
      99999
    );

    expect(state.hasBots).toBe(false);
    expect(matchHasBots(state)).toBe(false);

    const winRes = profileService.recordMatchReward({
      won: true,
      turnsPlayed: 10,
      mode: 'online',
      players: 4,
      hasBots: matchHasBots(state),
      winReason: 'center',
    });
    expect(winRes.inkEarned).toBe(50);

    const lossRes = profileService.recordMatchReward({
      won: false,
      turnsPlayed: 10,
      mode: 'online',
      players: 4,
      hasBots: matchHasBots(state),
      winReason: 'center',
    });
    expect(lossRes.inkEarned).toBe(25);
  });

  it('(d) Bot added then removed via removeBot before createGame sets hasBots=false and awards +50 / +25', async () => {
    const hostProfile = profileService.getProfile();
    const room = await roomService.createRoom({
      mode: 'online',
      maxPlayers: 2,
      hostProfile,
    });

    const added = await roomService.addBot(room.code);
    expect(added).toBe(true);

    const removed = await roomService.removeBot(room.code, 1);
    expect(removed).toBe(true);

    const guestProfile = {
      ...hostProfile,
      deviceId: 'guest-dev-1',
      displayName: 'Guest',
    };
    const joinRes = await roomService.joinRoom(room.code, guestProfile);
    expect(joinRes.ok).toBe(true);
    const latest = joinRes.room ?? null;
    expect(latest).not.toBeNull();
    const activeSeats = latest!.seats.filter((s): s is NonNullable<typeof s> => s !== null);
    expect(activeSeats.length).toBe(2);

    const state = createGame(
      activeSeats.map((s) => ({
        id: s.playerId,
        name: s.displayName,
        isBot: s.isBot,
        deck: s.deck,
      })),
      latest!.seed
    );

    expect(state.hasBots).toBe(false);
    expect(matchHasBots(state)).toBe(false);

    const winRes = profileService.recordMatchReward({
      won: true,
      turnsPlayed: 7,
      mode: 'online',
      players: 2,
      hasBots: matchHasBots(state),
      winReason: 'center',
    });
    expect(winRes.inkEarned).toBe(50);

    const lossRes = profileService.recordMatchReward({
      won: false,
      turnsPlayed: 7,
      mode: 'online',
      players: 2,
      hasBots: matchHasBots(state),
      winReason: 'center',
    });
    expect(lossRes.inkEarned).toBe(25);
  });

  it('(e) last_standing win at turn 2 (<5 turns) awards +50 (no bot) / +15 (hasBots), forfeited awards 0', () => {
    const humanWin = profileService.recordMatchReward({
      won: true,
      turnsPlayed: 2,
      mode: 'online',
      players: 2,
      hasBots: false,
      winReason: 'last_standing',
    });
    expect(humanWin.inkEarned).toBe(50);
    expect(humanWin.tooShort).toBe(false);

    const botWin = profileService.recordMatchReward({
      won: true,
      turnsPlayed: 2,
      mode: 'online',
      players: 2,
      hasBots: true,
      winReason: 'last_standing',
    });
    expect(botWin.inkEarned).toBe(15);
    expect(botWin.tooShort).toBe(false);

    const forfeitWin = profileService.recordMatchReward({
      won: true,
      forfeited: true,
      turnsPlayed: 2,
      mode: 'online',
      players: 2,
      hasBots: false,
      winReason: 'last_standing',
    });
    expect(forfeitWin.inkEarned).toBe(0);
  });
});

describe('HOTFIX H2/H3 Economy & Firestore Sync Invariants', () => {
  beforeEach(() => {
    (profileService as unknown as { cached: unknown }).cached = null;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps ECONOMY_CONFIG.match.turnDurationSeconds unified at 60s', () => {
    expect(ECONOMY_CONFIG.match.turnDurationSeconds).toBe(60);
  });

  it('keeps net single-roll duplicate gain <= +120 Ink for every rarity (firestore.rules ceiling)', () => {
    expect(ECONOMY_CONFIG.roll.duplicateRefund.legendary).toBe(200);
    const rarities: PenRarity[] = ['common', 'rare', 'epic', 'legendary'];
    for (const rarity of rarities) {
      const netGain = ECONOMY_CONFIG.roll.duplicateRefund[rarity] - ECONOMY_CONFIG.roll.cost;
      expect(netGain).toBeLessThanOrEqual(120);
    }
  });

  it('caps rollPen() net ink delta at +100 when hitting a duplicate Legendary', () => {
    const legendaryPool = ALL_PEN_IDS.filter((id) => PENS[id].rarity === 'legendary');
    const cauVongIdx = legendaryPool.indexOf('cau_vong');
    expect(cauVongIdx).toBeGreaterThanOrEqual(0);

    const profile = profileService.getProfile();
    const seededProfile = {
      ...profile,
      ink: 500,
      pityLegendary: ECONOMY_CONFIG.roll.pity.legendaryMax - 1,
    };
    (profileService as unknown as { cached: unknown }).cached = seededProfile;

    const pickRatio = (cauVongIdx + 0.01) / legendaryPool.length;
    vi.spyOn(Math, 'random').mockReturnValue(pickRatio);

    const result = profileService.rollPen();
    expect(result).not.toBeNull();
    expect(result!.rarity).toBe('legendary');
    expect(result!.penId).toBe('cau_vong');
    expect(result!.isNew).toBe(false);
    expect(result!.refundInk).toBe(200);
    expect(result!.profile.ink - 500).toBe(100);
    expect(result!.profile.ink - 500).toBeLessThanOrEqual(120);
  });
});
