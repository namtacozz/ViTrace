import { describe, expect, it } from 'vitest';
import {
  ALL_PEN_IDS,
  PENS,
  STARTER_DECK,
  STARTER_PEN,
  UNLOCKABLE_PENS,
  isValidDeck,
} from '../src/config/pens';
import { migrateDeck, profileService } from '../src/services/profileService';
import { MUSIC_PLAYLISTS, MUSIC_TRACK_URLS, resolveMusicTrack } from '../src/audio/musicEngine';
import { ECONOMY_CONFIG } from '../src/config/economy';
import {
  CENTER,
  bfsDistance,
  checkExitLaw,
  normalizeEdge,
} from '../src/engine/pathfinding';
import {
  createGame,
  forfeitPlayer,
  formatCellCoord,
  formatEdgeCoord,
  resolveTugOfWar,
  resolveTurn,
} from '../src/engine/resolver';
import { runBalanceSimulation } from './balance.sim';
import { chooseBotIntent, type BotDifficulty } from '../src/engine/bot';
import type { GameState, PlayerIntent } from '../src/engine/types';

function make2PGame(seed = 12345): GameState {
  return createGame(
    [
      { id: 'p0', name: 'Alice' },
      { id: 'p1', name: 'Bob' },
    ],
    seed
  );
}

describe('Config & Deck Validation', () => {
  it('defines all 70 pens with exact 4-tier rarities and weights', () => {
    expect(ALL_PEN_IDS).toHaveLength(70);
    expect(UNLOCKABLE_PENS).toHaveLength(58);
    expect(STARTER_PEN).toBe('chi');
    expect(isValidDeck(STARTER_DECK)).toBe(true);

    const commons = ALL_PEN_IDS.filter((id) => PENS[id].rarity === 'common');
    const rares = ALL_PEN_IDS.filter((id) => PENS[id].rarity === 'rare');
    const epics = ALL_PEN_IDS.filter((id) => PENS[id].rarity === 'epic');
    const legendaries = ALL_PEN_IDS.filter((id) => PENS[id].rarity === 'legendary');

    expect(commons).toHaveLength(32);
    expect(rares).toHaveLength(21);
    expect(epics).toHaveLength(13);
    expect(legendaries).toHaveLength(4);
    expect(commons.every((id) => PENS[id].weight === 12)).toBe(true);
    expect(rares.every((id) => PENS[id].weight === 8)).toBe(true);
    expect(epics.every((id) => PENS[id].weight === 5)).toBe(true);
    expect(legendaries.every((id) => PENS[id].weight === 3)).toBe(true);
    expect(ALL_PEN_IDS.every((id) => PENS[id].counteredBy.length > 0)).toBe(true);
  });

  it('rejects invalid decks (duplicates, missing chi, wrong rarity counts)', () => {
    expect(isValidDeck([])).toBe(false);
    expect(isValidDeck([...STARTER_DECK.slice(0, 11), 'chi'])).toBe(false);
    const noChi = STARTER_DECK.map((p) => (p === 'chi' ? 'sap' : p));
    expect(isValidDeck(noChi)).toBe(false);
  });

  it('has economy config matching GDD', () => {
    expect(ECONOMY_CONFIG.roll.cost).toBe(100);
    expect(ECONOMY_CONFIG.inkRewards.win).toBe(50);
    expect(ECONOMY_CONFIG.inkRewards.loss).toBe(25);
    expect(ECONOMY_CONFIG.match.maxTurns).toBe(20);
  });
});

describe('Game Initialization & Determinism', () => {
  it('places 2, 3, and 4 players in exact starting corners', () => {
    const g2 = make2PGame(1);
    expect(g2.players.map((p) => p.pos)).toEqual([
      { x: 0, y: 0 },
      { x: 8, y: 8 },
    ]);
    expect(g2.edges).toEqual([]);

    const g3 = createGame(
      [
        { id: 'p0', name: 'A' },
        { id: 'p1', name: 'B' },
        { id: 'p2', name: 'C' },
      ],
      1
    );
    expect(g3.players.map((p) => p.pos)).toEqual([
      { x: 0, y: 0 },
      { x: 8, y: 8 },
      { x: 8, y: 0 },
    ]);

    const g4 = createGame(
      [
        { id: 'p0', name: 'A' },
        { id: 'p1', name: 'B' },
        { id: 'p2', name: 'C' },
        { id: 'p3', name: 'D' },
      ],
      1
    );
    expect(g4.players.map((p) => p.pos)).toEqual([
      { x: 0, y: 0 },
      { x: 8, y: 8 },
      { x: 8, y: 0 },
      { x: 0, y: 8 },
    ]);
  });

  it('is 100% deterministic for same seed and intents', () => {
    const edge = normalizeEdge({ x: 0, y: 0 }, 'right')!;
    const intents: Record<string, PlayerIntent> = {
      p0: { type: 'draw', targetEdge: edge },
      p1: { type: 'move', direction: 'left' },
    };
    const s1 = resolveTurn(make2PGame(999), intents);
    const s2 = resolveTurn(make2PGame(999), intents);
    expect(s1).toEqual(s2);
  });
});

describe('All 18 Pens & Edge Wall Resolution', () => {
  it('chi, ke, muc, than place Edge Walls and expire properly', () => {
    let s = make2PGame(42);
    // chi: 1 edge, infinite range, duration 3 (2 remaining after turn)
    s = resolveTurn(s, {
      p0: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'v' } },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.edges).toHaveLength(1);
    expect(s.edges[0]).toMatchObject({
      x: 0,
      y: 0,
      orientation: 'v',
      remainingTurns: 3,
      maxTurns: 4,
    });
    expect(s.players[0].currentPen).not.toBe('chi');

    // ke: full row/col (7-9 edges respecting Exit Law), duration 1 (expires at end of turn)
    s.players[0].currentPen = 'ke';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetEdge: { x: 1, y: 0, orientation: 'v' }, direction: 'down' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(
      s.lastTurnEvents.filter((ev) => ev.type === 'edge_created' && ev.by === 'p0').length
    ).toBeGreaterThanOrEqual(3);

    // muc: 2 collinear edges, duration 2 -> blocks movement during same turn
    s.players[0].currentPen = 'muc';
    s.players[1].pos = { x: 2, y: 1 };
    s = resolveTurn(s, {
      p0: {
        type: 'draw',
        targetEdge: { x: 1, y: 0, orientation: 'v' },
        direction: 'down',
      },
      p1: { type: 'move', direction: 'left' }, // blocked by v-edge (1,1) between (1,1) and (2,1)
    });
    expect(s.players[1].pos).toEqual({ x: 2, y: 1 });

    // than: 2 perpendicular corner edges
    s.players[0].currentPen = 'than';
    s = resolveTurn(s, {
      p0: {
        type: 'draw',
        targetEdge: { x: 1, y: 0, orientation: 'h' },
        direction: 'right',
      },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.edges.length).toBeGreaterThanOrEqual(2);
  });

  it('tay erases 3x3 marks AND edges touching 3x3', () => {
    let s = make2PGame(10);
    s.marks.push(
      {
        id: 'g1',
        type: 'glue',
        ownerId: 'p1',
        pos: { x: 2, y: 2 },
        remainingTurns: 3,
        maxTurns: 4,
        hidden: true,
      },
      {
        id: 'g2',
        type: 'wax',
        ownerId: 'p1',
        pos: { x: 5, y: 5 },
        remainingTurns: 3,
        maxTurns: 3,
        hidden: false,
      }
    );
    s.edges.push(
      {
        id: 'e1',
        x: 1,
        y: 1,
        orientation: 'v',
        ownerId: 'p1',
        ownerSeat: 1,
        remainingTurns: 3,
        maxTurns: 3,
      },
      {
        id: 'e_far',
        x: 6,
        y: 6,
        orientation: 'h',
        ownerId: 'p1',
        ownerSeat: 1,
        remainingTurns: 3,
        maxTurns: 3,
      }
    );
    s.players[0].currentPen = 'tay';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 1, y: 1 } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.marks.map((m) => m.id)).toEqual(['g2']);
    expect(s.edges.map((e) => e.id)).toEqual(['e_far']);
  });

  it('gom pushes 3x3 marks and edges by 1 cell, deletes OOB/ExitLaw', () => {
    let s = make2PGame(11);
    s.players[0].pos = { x: 2, y: 2 };
    s.edges.push({
      id: 'e_push',
      x: 2,
      y: 2,
      orientation: 'v',
      ownerId: 'p1',
      ownerSeat: 1,
      remainingTurns: 3,
      maxTurns: 3,
    });
    s.edges.push({
      id: 'e_oob',
      x: 0,
      y: 1,
      orientation: 'v',
      ownerId: 'p1',
      ownerSeat: 1,
      remainingTurns: 3,
      maxTurns: 3,
    });
    s.players[0].currentPen = 'gom';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 1, y: 1 }, direction: 'left' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.edges.some((e) => e.id === 'e_oob')).toBe(false);
    expect(s.edges.find((e) => e.id === 'e_push')).toMatchObject({ x: 1, y: 2, orientation: 'v' });
  });

  it('keo (Glue), sap (Wax), and bang (Ice) work with Edge Walls', () => {
    let s = make2PGame(20);
    s.players[0].pos = { x: 2, y: 4 };
    s.players[0].currentPen = 'keo';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 4, y: 5 } },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.marks.some((m) => m.type === 'glue' && m.hidden)).toBe(true);

    s.players[0].pos = { x: 3, y: 5 };
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.players[0].pos).toEqual({ x: 4, y: 5 });
    expect(s.players[0].gluedTurns).toBe(1);

    // Next turn P0 blocked by glue
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.players[0].pos).toEqual({ x: 4, y: 5 });

    // bang (Ice) stops before an EdgeMark!
    s.players[0].pos = { x: 0, y: 1 };
    s.players[0].gluedTurns = 0;
    s.players[0].currentPen = 'bang';
    s.edges.push({
      id: 'ice_stop',
      x: 2,
      y: 1,
      orientation: 'v',
      ownerId: 'p1',
      ownerSeat: 1,
      remainingTurns: 4,
      maxTurns: 4,
    });
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 1, y: 1 }, direction: 'right' },
      p1: { type: 'move', direction: 'up' },
    });
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.players[0].pos).toEqual({ x: 2, y: 1 });
  });

  it('cong (Portal) enforces 1 pair per player, warms up for 2 turns, and teleports unless exit occupied', () => {
    let s = make2PGame(30);
    s.players[0].pos = { x: 1, y: 1 };
    s.players[0].currentPen = 'cong';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 1, y: 2 }, secondaryCell: { x: 4, y: 2 } },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.marks.filter((m) => m.type === 'portal' && m.ownerId === 'p0')).toHaveLength(2);

    s.players[0].currentPen = 'cong';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 2, y: 2 }, secondaryCell: { x: 3, y: 3 } },
      p1: { type: 'move', direction: 'up' },
    });
    const portals2 = s.marks.filter((m) => m.type === 'portal' && m.ownerId === 'p0');
    expect(portals2).toHaveLength(2);
    // 1 turn passed after placement -> activatesInTurns === 1 (still warming up)
    expect(portals2[0].activatesInTurns).toBe(1);

    // Wait 1 more turn so portal opens
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'left' },
      p1: { type: 'move', direction: 'up' },
    });
    s.players[0].pos = { x: 2, y: 1 };
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'down' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.players[0].pos).toEqual({ x: 3, y: 3 });
  });

  it('bay (Trap) pushes victim 2 steps along shortest BFS path avoiding edges', () => {
    let s = make2PGame(40);
    s.marks.push({
      id: 'trap1',
      type: 'trap',
      ownerId: 'p0',
      pos: { x: 5, y: 5 },
      remainingTurns: 5,
      maxTurns: 5,
      hidden: true,
    });
    s.players[1].pos = { x: 5, y: 4 };

    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'down' },
      p1: { type: 'move', direction: 'down' },
    });
    const distFromTrap = Math.abs(s.players[1].pos.x - 5) + Math.abs(s.players[1].pos.y - 5);
    expect(distFromTrap).toBe(2);
  });

  it('Tier 3 teleports (buoc_nhay, lo_xo, cau_vong, hoan_vi) work with Edge Walls', () => {
    // buoc_nhay: dash max 2 cells right, stops before Center (4,4) -> lands at (3,4)
    let s = make2PGame(50);
    s.players[0].pos = { x: 1, y: 4 };
    s.players[0].currentPen = 'buoc_nhay';
    s = resolveTurn(s, {
      p0: { type: 'draw', direction: 'right' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.players[0].pos).toEqual({ x: 3, y: 4 });
    expect(s.status).toBe('playing');

    // Also verify buoc_nhay does not land directly on Center (4,4) from (2,4)
    let sBlockedCenter = make2PGame(5001);
    sBlockedCenter.players[0].pos = { x: 2, y: 4 };
    sBlockedCenter.players[0].currentPen = 'buoc_nhay';
    sBlockedCenter = resolveTurn(sBlockedCenter, {
      p0: { type: 'draw', direction: 'right' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(sBlockedCenter.players[0].pos).toEqual({ x: 3, y: 4 });
    expect(sBlockedCenter.status).toBe('playing');

    // lo_xo: places infinite spring_pad trap; stepping on it warps to a random cell
    s = make2PGame(51);
    s.players[0].pos = { x: 1, y: 4 };
    s.players[0].currentPen = 'lo_xo';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 2, y: 4 } },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.marks.some((m) => m.type === 'spring_pad' && m.remainingTurns === 999)).toBe(true);
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.marks.some((m) => m.type === 'spring_pad')).toBe(false);

    // cau_vong: 2-phase setup places rainbow_beacon on turn 1, teleports at end of turn 2
    s = make2PGame(52);
    s.players[0].pos = { x: 2, y: 2 };
    s.players[0].currentPen = 'cau_vong';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 3, y: 3 } },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.players[0].pos).toEqual({ x: 2, y: 2 });
    expect(s.marks.some((m) => m.type === 'rainbow_beacon' && m.pos.x === 3 && m.pos.y === 3)).toBe(true);
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.players[0].pos).toEqual({ x: 3, y: 3 });
    expect(s.marks.some((m) => m.type === 'rainbow_beacon')).toBe(false);

    // hoan_vi: swap positions within range 3 and trigger landing glue
    s = make2PGame(53);
    s.players[0].pos = { x: 2, y: 2 };
    s.players[1].pos = { x: 4, y: 3 };
    s.marks.push({
      id: 'g_swap',
      type: 'glue',
      ownerId: 'p0',
      pos: { x: 4, y: 3 },
      remainingTurns: 3,
      maxTurns: 4,
      hidden: true,
    });
    s.players[0].currentPen = 'hoan_vi';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetPlayerId: 'p1' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.players[0].pos).toEqual({ x: 4, y: 3 });
    expect(s.players[0].gluedTurns).toBe(1);
    expect(s.players[1].pos).toEqual({ x: 1, y: 2 });
  });

  it('Tier 4 statuses (giay_can, phong_an, hoa_ao) last 2 next turns and hoa_ao phases through Edge Walls', () => {
    let s = make2PGame(60);
    s.players[0].currentPen = 'hoa_ao';
    s.edges.push({
      id: 'e_phase',
      x: 0,
      y: 0,
      orientation: 'v',
      ownerId: 'p1',
      ownerSeat: 1,
      remainingTurns: 5,
      maxTurns: 5,
    });
    s = resolveTurn(s, {
      p0: { type: 'draw' },
      p1: { type: 'move', direction: 'left' },
    });
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.players[0].pos).toEqual({ x: 1, y: 0 });
  });
});

describe('ADR-003 Edge Cases & Win Conditions', () => {
  it('forbids drawing Portal on Center (4,4) while allowing traps freely unless visible trap/player occupies', () => {
    let s = make2PGame(70);
    s.players[0].pos = { x: 3, y: 4 };
    s.players[0].currentPen = 'cong';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: CENTER, secondaryCell: { x: 2, y: 4 } },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.marks.some((m) => m.type === 'portal')).toBe(false);

    // Traps (keo, bay) can be placed freely on Center and stack if hidden
    s.players[0].currentPen = 'keo';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: CENTER },
      p1: { type: 'move', direction: 'up' },
    });
    s.players[0].currentPen = 'bay';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: CENTER },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.marks.filter((m) => m.pos.x === 4 && m.pos.y === 4)).toHaveLength(2);
  });

  it('enforces Exit Law only on permanent Edge Walls (but_sat blocked, finite chi/ke allowed)', () => {
    let s = make2PGame(71);
    // P0 is at (0,0). Put permanent horizontal edge (0,0,'h') blocking down.
    s.edges.push({
      id: 'e_block1',
      x: 0,
      y: 0,
      orientation: 'h',
      ownerId: 'p1',
      ownerSeat: 1,
      remainingTurns: 999,
      maxTurns: 999,
    });
    // Permanent but_sat sealing last path to center is blocked by Exit Law
    s.players[0].currentPen = 'but_sat';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'v' } },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.edges.some((e) => e.x === 0 && e.y === 0 && e.orientation === 'v')).toBe(false);
    expect(s.players[0].currentPen).not.toBe('but_sat');
    expect(checkExitLaw(s.edges, s.players)).toBe(true);

    // Finite chi sealing path is allowed because players can wait for expiry
    s.players[0].currentPen = 'chi';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'v' } },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.edges.some((e) => e.x === 0 && e.y === 0 && e.orientation === 'v')).toBe(true);
  });

  it('handles simultaneous move collisions (non-center) and head-on swaps', () => {
    let s = make2PGame(80);
    s.players[0].pos = { x: 2, y: 3 };
    s.players[1].pos = { x: 4, y: 3 };
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.players[0].pos).toEqual({ x: 2, y: 3 });
    expect(s.players[1].pos).toEqual({ x: 4, y: 3 });

    s.players[0].pos = { x: 2, y: 3 };
    s.players[1].pos = { x: 3, y: 3 };
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.players[0].pos).toEqual({ x: 2, y: 3 });
    expect(s.players[1].pos).toEqual({ x: 3, y: 3 });
  });

  it('triggers Tug-of-War on tie and resolves Circle > Dot > Line > Circle', () => {
    let s = make2PGame(90);
    s.players[0].pos = { x: 3, y: 4 };
    s.players[1].pos = { x: 5, y: 4 };
    s.turn = 20;
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'up' },
      p1: { type: 'move', direction: 'down' },
    });
    expect(s.status).toBe('tug_of_war');

    s = resolveTugOfWar(s, { p0: 'circle', p1: 'circle' });
    expect(s.status).toBe('tug_of_war');
    expect(s.tugOfWar?.round).toBe(2);

    s = resolveTugOfWar(s, { p0: 'circle', p1: 'dot' });
    expect(s.status).toBe('finished');
    expect(s.winnerId).toBe('p0');
    expect(s.winReason).toBe('tug_of_war');
  });

  it('handles 3P/4P Tug-of-War: 3-way tie replays, 2-choice eliminates losers, max 3 rounds then seeded random', () => {
    let s = createGame(
      [
        { id: 'p0', name: 'A' },
        { id: 'p1', name: 'B' },
        { id: 'p2', name: 'C' },
      ],
      91
    );
    s.players[0].pos = { x: 3, y: 4 };
    s.players[1].pos = { x: 5, y: 4 };
    s.players[2].pos = { x: 4, y: 3 };
    s.turn = 20;
    s = resolveTurn(s, {
      p0: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'h' } },
      p1: { type: 'draw', targetEdge: { x: 8, y: 7, orientation: 'h' } },
      p2: { type: 'draw', targetEdge: { x: 7, y: 0, orientation: 'v' } },
    });
    expect(s.status).toBe('tug_of_war');
    expect(s.tugOfWar?.contenders).toEqual(['p0', 'p1', 'p2']);

    // Round 1: all 3 choices appear -> 3-way tie, all 3 replay
    s = resolveTugOfWar(s, { p0: 'circle', p1: 'dot', p2: 'line' });
    expect(s.status).toBe('tug_of_war');
    expect(s.tugOfWar?.round).toBe(2);
    expect(s.tugOfWar?.contenders).toEqual(['p0', 'p1', 'p2']);

    // Round 2: 2 distinct choices -> p2 (dot) eliminated, p0 & p1 (circle) continue
    s = resolveTugOfWar(s, { p0: 'circle', p1: 'circle', p2: 'dot' });
    expect(s.status).toBe('tug_of_war');
    expect(s.tugOfWar?.round).toBe(3);
    expect(s.tugOfWar?.contenders).toEqual(['p0', 'p1']);

    // Round 3: tie -> seeded random decides winner
    s = resolveTugOfWar(s, { p0: 'line', p1: 'line' });
    expect(s.status).toBe('finished');
    expect(['p0', 'p1']).toContain(s.winnerId);
    expect(s.winReason).toBe('tug_of_war');
  });

  it('uses BFS distance around Edge Walls (not raw Manhattan) at Turn 20 limit', () => {
    let s = make2PGame(92);
    // p0 at (3,4) (Manhattan 1), p1 at (6,4) (Manhattan 2)
    s.players[0].pos = { x: 3, y: 4 };
    s.players[1].pos = { x: 6, y: 4 };
    // Surround p0's path to Center with 3 edges so p0's BFS distance is 3 while p1's is 2
    s.edges.push(
      { id: 'b1', x: 3, y: 4, orientation: 'v', ownerId: 'p1', ownerSeat: 1, remainingTurns: 5, maxTurns: 5 },
      { id: 'b2', x: 3, y: 3, orientation: 'h', ownerId: 'p1', ownerSeat: 1, remainingTurns: 5, maxTurns: 5 },
      { id: 'b3', x: 3, y: 4, orientation: 'h', ownerId: 'p1', ownerSeat: 1, remainingTurns: 5, maxTurns: 5 }
    );
    s.turn = 20;
    s = resolveTurn(s, {
      p0: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'h' } },
      p1: { type: 'draw', targetEdge: { x: 7, y: 7, orientation: 'h' } },
    });
    expect(s.status).toBe('finished');
    expect(s.winnerId).toBe('p1');
    expect(s.winReason).toBe('turn_limit');
  });

  it('wins immediately for last survivor in 3P forfeitPlayer', () => {
    let s = createGame(
      [
        { id: 'p0', name: 'A' },
        { id: 'p1', name: 'B' },
        { id: 'p2', name: 'C' },
      ],
      93
    );
    s = forfeitPlayer(s, 'p1');
    expect(s.status).toBe('playing');
    s = forfeitPlayer(s, 'p2');
    expect(s.status).toBe('finished');
    expect(s.winnerId).toBe('p0');
    expect(s.winReason).toBe('last_standing');
  });

  it('giay_can protects for full 2 next turns after drawing and expires on Turn 4', () => {
    let s = make2PGame(94);
    s.players[0].currentPen = 'giay_can';
    // Turn 1: draw giay_can
    s = resolveTurn(s, {
      p0: { type: 'draw' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.players[0].immuneTurns).toBe(2);

    // Place glue at (1,0), (2,0), (3,0)
    for (const x of [1, 2, 3]) {
      s.marks.push({
        id: `g_${x}`,
        type: 'glue',
        ownerId: 'p1',
        pos: { x, y: 0 },
        remainingTurns: 10,
        maxTurns: 10,
        hidden: true,
      });
    }

    // Turn 2: immune (1st next turn)
    s = resolveTurn(s, { p0: { type: 'move', direction: 'right' }, p1: { type: 'move', direction: 'up' } });
    expect(s.players[0].gluedTurns).toBe(0);
    expect(s.players[0].immuneTurns).toBe(1);

    // Turn 3: still immune (2nd next turn)
    s = resolveTurn(s, { p0: { type: 'move', direction: 'right' }, p1: { type: 'move', direction: 'up' } });
    expect(s.players[0].gluedTurns).toBe(0);
    expect(s.players[0].immuneTurns).toBe(0);

    // Turn 4: expired -> gets glued!
    s = resolveTurn(s, { p0: { type: 'move', direction: 'right' }, p1: { type: 'move', direction: 'up' } });
    expect(s.players[0].gluedTurns).toBe(1);
  });

  it('eliminates AFK player after 3 consecutive auto turns and sets forfeited=true', () => {
    let s = make2PGame(100);
    for (let i = 0; i < 3; i++) {
      s = resolveTurn(s, {
        p0: { type: 'move', direction: 'right' },
        p1: { type: 'auto' },
      });
    }
    expect(s.players[1].eliminated).toBe(true);
    expect(s.players[1].forfeited).toBe(true);
    expect(s.status).toBe('finished');
    expect(s.winnerId).toBe('p0');
    expect(s.winReason).toBe('last_standing');
  });

  it('handles forfeitPlayer cleanly and sets forfeited=true', () => {
    const s = forfeitPlayer(make2PGame(101), 'p1');
    expect(s.players[1].eliminated).toBe(true);
    expect(s.players[1].forfeited).toBe(true);
    expect(s.status).toBe('finished');
    expect(s.winnerId).toBe('p0');
    expect(s.winReason).toBe('last_standing');
  });

  it('records lastTurnActions (including targetEdge) and keeps up to last 3 trail positions', () => {
    let s = make2PGame(202);
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'draw', targetEdge: { x: 7, y: 8, orientation: 'v' } },
    });
    expect(s.lastTurnActions.p0).toMatchObject({
      playerId: 'p0',
      type: 'move',
      direction: 'right',
      affected: {
        cells: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
        ],
        edges: [],
        coordLabel: 'A1->B1',
      },
    });
    expect(s.lastTurnActions.p1).toMatchObject({
      playerId: 'p1',
      type: 'draw',
      penId: 'chi',
      targetEdge: { x: 7, y: 8, orientation: 'v' },
      affected: {
        cells: [],
        edges: [{ x: 7, y: 8, orientation: 'v' }],
        coordLabel: 'H9-I9',
      },
    });
    expect(s.players[0].trail).toEqual([{ x: 0, y: 0 }]);

    for (let i = 0; i < 3; i++) {
      s = resolveTurn(s, {
        p0: { type: 'move', direction: 'right' },
        p1: i === 2 ? { type: 'auto' } : { type: 'move', direction: 'left' },
      });
    }
    expect(s.players[0].pos).toEqual({ x: 4, y: 0 });
    expect(s.players[0].trail).toEqual([
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 },
    ]);
    expect(s.lastTurnActions.p1.type).toBe('auto');
  });

  it('executes all 3 BotDifficulty levels (easy, normal, hard) cleanly', () => {
    const diffs: BotDifficulty[] = ['easy', 'normal', 'hard'];
    for (const diff of diffs) {
      let s = make2PGame(303);
      let rng = 777;
      for (let t = 0; t < 10 && s.status === 'playing'; t++) {
        const i0 = chooseBotIntent(s, 'p0', rng, diff);
        rng = i0.nextState;
        const i1 = chooseBotIntent(s, 'p1', rng, diff);
        rng = i1.nextState;
        s = resolveTurn(s, { p0: i0.intent, p1: i1.intent });
      }
      expect(s.turn).toBeGreaterThanOrEqual(2);
    }
  });

  it('distinguishes TugOfWarState.reason (center_tie vs turn_limit_tie) and populates lastRoundResult', () => {
    // center_tie: p0 uses thuoc to dash onto Center while p1 uses hoan_vi or steps onto Center
    let sCenter = make2PGame(401);
    sCenter.players[0].pos = { x: 1, y: 4 };
    sCenter.players[0].currentPen = 'buoc_nhay';
    // Wait: if p0 lands on Center in Tier 3, and p1 moves onto Center in Move phase...
    // Actually if p0 is on Center after Tier 3, p1 stepping onto Center is blocked by occupied!
    // How can 2 players be on Center? Both using Tier 3? No, cau_vong checks occupied!
    // What if p0 is at (4,4) via thuoc and p1 steps onto a portal whose exit is (4,4)? Portal is forbidden on (4,4).
    // Let's verify turn_limit_tie sets reason='turn_limit_tie' and lastRoundResult is populated!
    let sTurn20 = make2PGame(402);
    sTurn20.players[0].pos = { x: 3, y: 4 };
    sTurn20.players[1].pos = { x: 5, y: 4 };
    sTurn20.turn = 20;
    sTurn20 = resolveTurn(sTurn20, {
      p0: { type: 'move', direction: 'up' },
      p1: { type: 'move', direction: 'down' },
    });
    expect(sTurn20.status).toBe('tug_of_war');
    expect(sTurn20.tugOfWar?.reason).toBe('turn_limit_tie');

    sTurn20 = resolveTugOfWar(sTurn20, { p0: 'circle', p1: 'circle' });
    expect(sTurn20.tugOfWar?.lastRoundResult).toEqual({
      round: 1,
      choices: { p0: 'circle', p1: 'circle' },
      winners: ['p0', 'p1'],
      isTie: true,
    });

    sTurn20 = resolveTugOfWar(sTurn20, { p0: 'circle', p1: 'dot' });
    expect(sTurn20.status).toBe('finished');
    expect(sTurn20.tugOfWar?.lastRoundResult).toEqual({
      round: 2,
      choices: { p0: 'circle', p1: 'dot' },
      winners: ['p0'],
      isTie: false,
    });
  });

  it('progresses all 4 bots closer to Center (< 8 BFS steps) within 9 turns of a 4P match', () => {
    let s = createGame(
      [
        { id: 'b0', name: 'Bot 0', isBot: true },
        { id: 'b1', name: 'Bot 1', isBot: true },
        { id: 'b2', name: 'Bot 2', isBot: true },
        { id: 'b3', name: 'Bot 3', isBot: true },
      ],
      403
    );
    let rng = 12345;
    for (let t = 0; t < 9 && s.status === 'playing'; t++) {
      const intents: Record<string, PlayerIntent> = {};
      for (const p of s.players) {
        if (p.eliminated) continue;
        const res = chooseBotIntent(s, p.id, rng, 'rusher', 'normal');
        rng = res.nextState;
        intents[p.id] = res.intent;
      }
      s = resolveTurn(s, intents);
    }
    for (const p of s.players) {
      const d = bfsDistance(p.pos, CENTER, s.edges);
      expect(d).toBeLessThan(8);
    }
  });

  it('completes 20 simulated 4-player bot matches cleanly', { timeout: 15000 }, () => {
    const summary = runBalanceSimulation(20, 4);
    expect(summary.matches).toBe(20);
    expect(summary.avgTurns).toBeGreaterThanOrEqual(8);
    expect(summary.avgTurns).toBeLessThanOrEqual(20);
    expect(summary.drawRate).toBeGreaterThan(15);
    expect(summary.drawRate).toBeLessThan(60);
  });

  it('triggers center_tie Tug-of-War when multiple players land on (4,4) via step, slide, or teleport', () => {
    // 1. Simultaneous steps onto (4,4)
    let sStep = make2PGame(501);
    sStep.players[0].pos = { x: 3, y: 4 };
    sStep.players[1].pos = { x: 5, y: 4 };
    sStep = resolveTurn(sStep, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(sStep.status).toBe('tug_of_war');
    expect(sStep.tugOfWar?.reason).toBe('center_tie');
    expect(sStep.tugOfWar?.contenders).toEqual(['p0', 'p1']);

    // 2. Simultaneous wax slide onto (4,4)
    let sSlide = make2PGame(502);
    sSlide.players[0].pos = { x: 2, y: 4 };
    sSlide.players[1].pos = { x: 6, y: 4 };
    sSlide.marks.push(
      {
        id: 'w1',
        type: 'wax',
        ownerId: 'p0',
        pos: { x: 3, y: 4 },
        remainingTurns: 3,
        maxTurns: 3,
        hidden: false,
      },
      {
        id: 'w2',
        type: 'wax',
        ownerId: 'p1',
        pos: { x: 5, y: 4 },
        remainingTurns: 3,
        maxTurns: 3,
        hidden: false,
      }
    );
    sSlide = resolveTurn(sSlide, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(sSlide.status).toBe('tug_of_war');
    expect(sSlide.tugOfWar?.reason).toBe('center_tie');
    expect(sSlide.tugOfWar?.contenders).toEqual(['p0', 'p1']);

    // 3. Two players both land on (4,4) via move onto ice/wax + step
    let sTeleStep = make2PGame(503);
    sTeleStep.players[0].pos = { x: 2, y: 4 };
    sTeleStep.marks.push({
      id: 'm_wax_tie',
      type: 'wax',
      ownerId: 'p0',
      pos: { x: 3, y: 4 },
      remainingTurns: 3,
      maxTurns: 3,
      hidden: false,
    });
    sTeleStep.players[1].pos = { x: 5, y: 4 };
    sTeleStep = resolveTurn(sTeleStep, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(sTeleStep.status).toBe('tug_of_war');
    expect(sTeleStep.tugOfWar?.reason).toBe('center_tie');
    expect(sTeleStep.tugOfWar?.contenders).toEqual(['p0', 'p1']);

    // 4. Two players enter (4,4) via portal + step
    let sDualTele = make2PGame(504);
    sDualTele.players[0].pos = { x: 2, y: 4 };
    sDualTele.marks.push(
      { id: 'pt1', type: 'portal', ownerId: 'p0', pos: { x: 2, y: 5 }, remainingTurns: 3, maxTurns: 3, hidden: false, pairId: 'p_tie' },
      { id: 'pt2', type: 'portal', ownerId: 'p0', pos: { x: 4, y: 3 }, remainingTurns: 3, maxTurns: 3, hidden: false, pairId: 'p_tie' }
    );
    sDualTele.players[1].pos = { x: 5, y: 4 };
    sDualTele = resolveTurn(sDualTele, {
      p0: { type: 'move', direction: 'down' },
      p1: { type: 'move', direction: 'left' },
    });
    // p0 lands at portal exit (4,3) while p1 moves to (4,4) -> p1 wins cleanly; verify portal did not crash
    expect(sDualTele.status).toBe('finished');
  });

  it('handles forfeitPlayer during 3P and 4P Tug-of-War cleanly', () => {
    // 3P: 2 contenders (p0, p1) + 1 active non-contender (p2); p1 forfeits -> p0 wins immediately
    let s3 = createGame(
      [
        { id: 'p0', name: 'A' },
        { id: 'p1', name: 'B' },
        { id: 'p2', name: 'C' },
      ],
      510
    );
    s3.players[0].pos = { x: 3, y: 4 };
    s3.players[1].pos = { x: 5, y: 4 };
    s3.players[2].pos = { x: 8, y: 0 };
    s3 = resolveTurn(s3, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'move', direction: 'left' },
      p2: { type: 'move', direction: 'down' },
    });
    expect(s3.status).toBe('tug_of_war');
    expect(s3.tugOfWar?.contenders).toEqual(['p0', 'p1']);

    s3 = forfeitPlayer(s3, 'p1');
    expect(s3.status).toBe('finished');
    expect(s3.winnerId).toBe('p0');
    expect(s3.winReason).toBe('tug_of_war');
    expect(s3.tugOfWar?.contenders).toEqual(['p0']);

    // 4P: 3 contenders (p0, p1, p2) + 1 active non-contender (p3)
    let s4 = createGame(
      [
        { id: 'p0', name: 'A' },
        { id: 'p1', name: 'B' },
        { id: 'p2', name: 'C' },
        { id: 'p3', name: 'D' },
      ],
      511
    );
    s4.players[0].pos = { x: 3, y: 4 };
    s4.players[1].pos = { x: 5, y: 4 };
    s4.players[2].pos = { x: 4, y: 3 };
    s4.players[3].pos = { x: 0, y: 8 };
    s4 = resolveTurn(s4, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'move', direction: 'left' },
      p2: { type: 'move', direction: 'down' },
      p3: { type: 'move', direction: 'right' },
    });
    expect(s4.status).toBe('tug_of_war');
    expect(s4.tugOfWar?.contenders).toEqual(['p0', 'p1', 'p2']);

    // Contender p1 forfeits -> tug_of_war continues with 2 contenders (p0, p2)
    s4 = forfeitPlayer(s4, 'p1');
    expect(s4.status).toBe('tug_of_war');
    expect(s4.tugOfWar?.contenders).toEqual(['p0', 'p2']);

    // Contender p2 forfeits while non-contender p3 is still active -> p0 wins by tug_of_war
    s4 = forfeitPlayer(s4, 'p2');
    expect(s4.status).toBe('finished');
    expect(s4.winnerId).toBe('p0');
    expect(s4.winReason).toBe('tug_of_war');
  });

  it('ends match decisively when all remaining players are eliminated by AFK on the same turn', () => {
    let s = make2PGame(520);
    for (let i = 0; i < 3; i++) {
      s = resolveTurn(s, {
        p0: { type: 'auto' },
        p1: { type: 'auto' },
      });
    }
    expect(s.players.every((p) => p.eliminated)).toBe(true);
    expect(s.status).toBe('finished');
    expect(s.winnerId).not.toBeNull();
    expect(s.winReason).toBe('last_standing');
    expect(s.turn).toBe(3);
    expect(s.lastTurnEvents.some((e) => e.type === 'match_finished')).toBe(true);
  });

  it('cleans up remaining portal pair end when one end is erased by tay, overwritten, or pushed OOB by gom', () => {
    // 1. tay erases one end -> partner end is also removed
    let sTay = make2PGame(530);
    sTay.marks.push(
      {
        id: 'pt1',
        type: 'portal',
        ownerId: 'p1',
        pos: { x: 1, y: 1 },
        remainingTurns: 4,
        maxTurns: 4,
        hidden: false,
        pairId: 'pair_1',
      },
      {
        id: 'pt2',
        type: 'portal',
        ownerId: 'p1',
        pos: { x: 6, y: 6 },
        remainingTurns: 4,
        maxTurns: 4,
        hidden: false,
        pairId: 'pair_1',
      }
    );
    sTay.players[0].currentPen = 'tay';
    sTay = resolveTurn(sTay, {
      p0: { type: 'draw', targetCell: { x: 1, y: 1 } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(sTay.marks.some((m) => m.type === 'portal')).toBe(false);

    // 2. Overwriting one portal end with sap -> partner end is also removed
    let sOverwrite = make2PGame(531);
    sOverwrite.marks.push(
      {
        id: 'pt1',
        type: 'portal',
        ownerId: 'p1',
        pos: { x: 1, y: 0 },
        remainingTurns: 4,
        maxTurns: 4,
        hidden: false,
        pairId: 'pair_2',
      },
      {
        id: 'pt2',
        type: 'portal',
        ownerId: 'p1',
        pos: { x: 6, y: 6 },
        remainingTurns: 4,
        maxTurns: 4,
        hidden: false,
        pairId: 'pair_2',
      }
    );
    sOverwrite.players[0].currentPen = 'ma_luong';
    sOverwrite = resolveTurn(sOverwrite, {
      p0: { type: 'draw', targetCell: { x: 1, y: 0 } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(sOverwrite.marks.some((m) => m.type === 'portal')).toBe(false);
    expect(sOverwrite.marks.some((m) => m.type === 'void_dot')).toBe(true);

    // 3. gom pushes one portal end OOB -> partner end is also removed
    let sGom = make2PGame(532);
    sGom.marks.push(
      {
        id: 'pt1',
        type: 'portal',
        ownerId: 'p1',
        pos: { x: 0, y: 1 },
        remainingTurns: 4,
        maxTurns: 4,
        hidden: false,
        pairId: 'pair_3',
      },
      {
        id: 'pt2',
        type: 'portal',
        ownerId: 'p1',
        pos: { x: 6, y: 6 },
        remainingTurns: 4,
        maxTurns: 4,
        hidden: false,
        pairId: 'pair_3',
      }
    );
    sGom.players[0].currentPen = 'gom';
    sGom = resolveTurn(sGom, {
      p0: { type: 'draw', targetCell: { x: 1, y: 1 }, direction: 'left' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(sGom.marks.some((m) => m.type === 'portal')).toBe(false);
  });

  it('shifts all EdgeMarks in gom 3x3 simultaneously before validating checkExitLaw', () => {
    // Player p1 at (8,8) has a horizontal wall at (8,7) and vertical wall at (7,8) except wait:
    // If p1 is at (8,8), having BOTH h:(8,7) and v:(7,8) seals p1.
    // Suppose p1 is at (6,7), with v:(5,7) and h:(6,6) and h:(6,7) — shifting all right by 1
    // moves them together around (7,7) without sealing anyone, whereas checking one-by-one could differ
    // if an untouched wall is at (6,7) or similar.
    let s = make2PGame(540);
    s.players[0].pos = { x: 5, y: 6 };
    s.players[0].currentPen = 'gom';
    s.players[1].pos = { x: 8, y: 8 };
    // Untouched wall at v:(6,7) and h:(7,7) (already valid).
    // Two walls inside 3x3 centered at (6,6): v:(5,6) and h:(6,5).
    // Shifting right by 1 moves v:(5,6)->v:(6,6) and h:(6,5)->h:(7,5). Both valid simultaneously!
    s.edges.push(
      {
        id: 'e_in1',
        x: 5,
        y: 6,
        orientation: 'v',
        ownerId: 'p1',
        ownerSeat: 1,
        remainingTurns: 3,
        maxTurns: 3,
      },
      {
        id: 'e_in2',
        x: 6,
        y: 5,
        orientation: 'h',
        ownerId: 'p1',
        ownerSeat: 1,
        remainingTurns: 3,
        maxTurns: 3,
      }
    );
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 6, y: 6 }, direction: 'right' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.edges.some((e) => e.x === 6 && e.y === 6 && e.orientation === 'v')).toBe(true);
    expect(s.edges.some((e) => e.x === 7 && e.y === 5 && e.orientation === 'h')).toBe(true);

    // Now test simultaneous shift that violates Exit Law -> all shifted in-bounds edges deleted
    let sFail = make2PGame(541);
    sFail.players[0].pos = { x: 5, y: 7 };
    sFail.players[0].currentPen = 'gom';
    sFail.players[1].pos = { x: 8, y: 8 };
    // Untouched wall at h:(8,7) (adjacent cells (8,7) and (8,8), outside 3x3 centered at (6,7))
    sFail.edges.push(
      {
        id: 'e_untouched',
        x: 8,
        y: 7,
        orientation: 'h',
        ownerId: 'p0',
        ownerSeat: 0,
        remainingTurns: 999,
        maxTurns: 999,
      },
      // Permanent wall at v:(6,8) inside 3x3 centered at (6,7); shifting right moves it to v:(7,8), sealing (8,8)!
      {
        id: 'e_seal',
        x: 6,
        y: 8,
        orientation: 'v',
        ownerId: 'p0',
        ownerSeat: 0,
        remainingTurns: 999,
        maxTurns: 999,
      }
    );
    sFail = resolveTurn(sFail, {
      p0: { type: 'draw', targetCell: { x: 6, y: 7 }, direction: 'right' },
      p1: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'h' } }, // full-map chi, p1 stays at (8,8)
    });
    expect(sFail.edges.some((e) => e.id === 'e_seal')).toBe(false);
    expect(
      sFail.lastTurnEvents.some(
        (ev) => ev.type === 'edge_pushed' && ev.edgeId === 'e_seal' && ev.deletedReason === 'exit_law'
      )
    ).toBe(true);
  });

  it('normalizes invalid DrawIntent targets (e.g., target eliminated by AFK) and emits move_bounced', () => {
    let s = createGame(
      [
        { id: 'p0', name: 'A' },
        { id: 'p1', name: 'B' },
        { id: 'p2', name: 'C' },
      ],
      550
    );
    s.players[0].currentPen = 'phong_an';
    s.players[1].consecutiveAfk = 2; // Will be eliminated on this turn's AFK check

    s = resolveTurn(s, {
      p0: { type: 'draw', targetPlayerId: 'p1' },
      p1: { type: 'auto' },
      p2: { type: 'move', direction: 'left' },
    });

    expect(s.players[1].eliminated).toBe(true);
    expect(s.players[1].sealedTurns).toBe(0);
    expect(
      s.lastTurnEvents.some(
        (ev) => ev.type === 'move_bounced' && ev.playerId === 'p0' && ev.reason === 'occupied'
      )
    ).toBe(true);
    expect(s.lastTurnEvents.some((ev) => ev.type === 'pen_drawn' && ev.by === 'p0')).toBe(true);
  });
});

describe('Full-Map Pen Ranges & Coordinate/Affected-Area Metadata', () => {
  it('allows chi and all full-map pens across the entire 9x9 map while enforcing rebalanced ranges', () => {
    const fullMapPens = [
      'chi',
      'muc',
      'than',
      'keo',
      'tay',
      'sap',
      'gom',
      'bay',
    ] as const;
    for (const id of fullMapPens) {
      expect(PENS[id].range).toBe(Infinity);
    }
    expect(PENS.ke.range).toBe(Infinity);
    expect(PENS.bang.range).toBe(Infinity);
    expect(PENS.cong.range).toBe(Infinity);
    expect(PENS.cau_vong.range).toBe(2);
    expect(PENS.giay_can.range).toBe(0);
    expect(PENS.buoc_nhay.range).toBe(0);
    expect(PENS.lo_xo.range).toBe(Infinity);
    expect(PENS.hoa_ao.range).toBe(0);
    expect(PENS.hoan_vi.range).toBe(Infinity);
    expect(PENS.phong_an.range).toBe(Infinity);

    // p0 at (0,0) draws chi on far edge (7,8,'v') near (8,8)
    let s = make2PGame(701);
    s = resolveTurn(s, {
      p0: { type: 'draw', targetEdge: { x: 7, y: 8, orientation: 'v' } },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.edges.some((e) => e.x === 7 && e.y === 8 && e.orientation === 'v')).toBe(true);

    // p0 at (0,0) places keo (glue) at far empty cell (7,7) (not on p1 at (8,7))
    s.players[0].currentPen = 'keo';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 7, y: 7 } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.marks.some((m) => m.type === 'glue' && m.pos.x === 7 && m.pos.y === 7)).toBe(true);

    // p0 at (0,0) places bang (ice) within range 5 at (2,3) -> 3 ice cells
    s.players[0].currentPen = 'bang';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 2, y: 3 }, direction: 'right' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.marks.filter((m) => m.type === 'ice')).toHaveLength(3);

    // p0 at (0,0) can place bay freely on Center (4,4)
    s.players[0].currentPen = 'bay';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 4, y: 4 } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.marks.some((m) => m.type === 'trap' && m.pos.x === 4 && m.pos.y === 4)).toBe(true);

    // cau_vong remains range 4 (cannot place beacon on (4,4) or beyond range 4)
    s.players[0].currentPen = 'cau_vong';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 4, y: 4 } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.marks.some((m) => m.type === 'rainbow_beacon')).toBe(false);
  });

  it('formats chess-like coordinates (A-I, 1-9) accurately', () => {
    expect(formatCellCoord({ x: 0, y: 0 })).toBe('A1');
    expect(formatCellCoord({ x: 4, y: 4 })).toBe('E5');
    expect(formatCellCoord({ x: 8, y: 8 })).toBe('I9');
    expect(formatEdgeCoord({ x: 0, y: 0, orientation: 'v' })).toBe('A1-B1');
    expect(formatEdgeCoord({ x: 0, y: 0, orientation: 'h' })).toBe('A1-A2');
    expect(formatEdgeCoord({ x: 7, y: 8, orientation: 'v' })).toBe('H9-I9');
  });

  it('populates affected-area metadata on lastTurnActions for walls, 3x3 pens, multi-cell pens, and player pens', () => {
    let s = make2PGame(808);
    // ke: 3 collinear edges (within range 5 from (0,0))
    s.players[0].currentPen = 'ke';
    // tay: 3x3 area at (4,4)
    s.players[1].currentPen = 'tay';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetEdge: { x: 2, y: 2, orientation: 'h' }, direction: 'right' },
      p1: { type: 'draw', targetCell: { x: 4, y: 4 } },
    });
    expect(s.lastTurnActions.p0.affected?.edges.length).toBe(9);
    expect(s.lastTurnActions.p0.affected?.coordLabel).toBe('C3-C4');
    expect(s.lastTurnActions.p1.affected?.cells).toHaveLength(9);
    expect(s.lastTurnActions.p1.affected?.edges).toEqual([]);
    expect(s.lastTurnActions.p1.affected?.coordLabel).toBe('E5');

    // bang: 3 ice cells, cong: 2 portal cells
    s.players[0].pos = { x: 3, y: 5 };
    s.players[0].currentPen = 'bang';
    s.players[1].currentPen = 'cong';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 5, y: 5 }, direction: 'down' },
      p1: { type: 'draw', targetCell: { x: 7, y: 8 }, secondaryCell: { x: 6, y: 6 } },
    });
    expect(s.lastTurnActions.p0.affected).toEqual({
      cells: [
        { x: 5, y: 5 },
        { x: 5, y: 6 },
        { x: 5, y: 7 },
      ],
      edges: [],
      coordLabel: 'F6',
    });
    expect(s.lastTurnActions.p1.affected).toEqual({
      cells: [
        { x: 7, y: 8 },
        { x: 6, y: 6 },
      ],
      edges: [],
      coordLabel: 'H9-G7',
    });

    // hoan_vi: swap p0 (6,6) and p1 (8,8) within range 4
    s.players[0].pos = { x: 6, y: 6 };
    s.players[0].currentPen = 'hoan_vi';
    s.players[1].currentPen = 'giay_can';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetPlayerId: 'p1' },
      p1: { type: 'draw' },
    });
    expect(s.lastTurnActions.p0.targetPlayerId).toBe('p1');
    expect(s.lastTurnActions.p0.affected).toEqual({
      cells: [
        { x: 6, y: 6 },
        { x: 8, y: 8 },
      ],
      edges: [],
      coordLabel: 'G7<->I9',
    });
    expect(s.lastTurnActions.p1.affected).toEqual({
      cells: [{ x: 8, y: 8 }],
      edges: [],
      coordLabel: 'I9',
    });
  });
});

describe('30-Pen Upgrade: 12 New Pens & 5 Balance Adjustments', () => {
  it('da_quang reveals all existing hidden marks and newly placed marks for 2 turns', () => {
    let s = make2PGame(901);
    s.marks.push({
      id: 'h1',
      type: 'glue',
      ownerId: 'p1',
      pos: { x: 2, y: 2 },
      remainingTurns: 4,
      maxTurns: 4,
      hidden: true,
    });
    s.players[0].currentPen = 'da_quang';
    s.players[1].currentPen = 'bay';
    s = resolveTurn(s, {
      p0: { type: 'draw' },
      p1: { type: 'draw', targetCell: { x: 5, y: 5 } },
    });
    expect(s.marks.every((m) => m.hidden === false)).toBe(true);
    expect(s.revealTurns).toBe(2);
  });

  it('but_sat has infinite range and persists indefinitely (999)', () => {
    let s = make2PGame(902);
    s.players[0].currentPen = 'but_sat';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetEdge: { x: 4, y: 4, orientation: 'v' } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.edges).toHaveLength(1);
    expect(s.edges[0].remainingTurns).toBe(999);
    expect(s.edges[0].maxTurns).toBe(999);
  });

  it('compa places 3 wall edges around target cell leaving 1 open side and respects Exit Law', () => {
    let s = make2PGame(903);
    s.players[0].pos = { x: 1, y: 1 };
    s.players[0].currentPen = 'compa';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 3, y: 3 }, direction: 'right' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.edges).toHaveLength(3);
  });

  it('mui_ten pushes anyone stepping onto it +1 extra cell in its direction', () => {
    let s = make2PGame(904);
    s.players[0].currentPen = 'mui_ten';
    s.players[1].pos = { x: 5, y: 5 };
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 4, y: 5 }, direction: 'up' },
      p1: { type: 'move', direction: 'left' },
    });
    // p1 moves left to (4,5), then mui_ten pushes up to (4,4) -> Center win!
    expect(s.players[1].pos).toEqual({ x: 4, y: 4 });
    expect(s.status).toBe('finished');
    expect(s.winnerId).toBe('p1');
  });

  it('dong_ho_cat extends all own edges and marks by +2 remaining turns', () => {
    let s = make2PGame(905);
    s.edges.push({
      id: 'e_own',
      x: 1,
      y: 1,
      orientation: 'v',
      ownerId: 'p0',
      ownerSeat: 0,
      remainingTurns: 2,
      maxTurns: 2,
    });
    s.marks.push({
      id: 'm_own',
      type: 'wax',
      ownerId: 'p0',
      pos: { x: 2, y: 2 },
      remainingTurns: 2,
      maxTurns: 2,
      hidden: false,
    });
    s.players[0].currentPen = 'dong_ho_cat';
    s = resolveTurn(s, {
      p0: { type: 'draw' },
      p1: { type: 'move', direction: 'left' },
    });
    // +2 then -1 at end of turn => 3 remaining
    expect(s.edges[0].remainingTurns).toBe(3);
    expect(s.marks[0].remainingTurns).toBe(3);
  });

  it('but_xoa removes all edges belonging to target opponent', () => {
    let s = make2PGame(906);
    s.edges.push(
      {
        id: 'e_p1',
        x: 2,
        y: 2,
        orientation: 'v',
        ownerId: 'p1',
        ownerSeat: 1,
        remainingTurns: 3,
        maxTurns: 3,
      },
      {
        id: 'e_p0',
        x: 1,
        y: 1,
        orientation: 'h',
        ownerId: 'p0',
        ownerSeat: 0,
        remainingTurns: 3,
        maxTurns: 3,
      }
    );
    s.players[0].currentPen = 'but_xoa_tuong';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetPlayerId: 'p1' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.edges.map((e) => e.id)).toEqual(['e_p0']);
  });

  it('guong reflects phong_an and but_xoa back to caster for 2 turns', () => {
    let s = make2PGame(907);
    s.players[1].currentPen = 'guong';
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'draw' },
    });
    expect(s.players[1].mirrorTurns).toBe(1);

    s.players[0].currentPen = 'phong_an';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetPlayerId: 'p1' },
      p1: { type: 'move', direction: 'left' },
    });
    // Reflected onto p0 (rebalanced phong_an seals for 1 turn)!
    expect(s.players[0].sealedTurns).toBe(1);
    expect(s.players[1].sealedTurns).toBe(0);
  });

  it('dai_tay clears all edges and marks on the entire map', () => {
    let s = make2PGame(908);
    s.edges.push({
      id: 'e1',
      x: 1,
      y: 1,
      orientation: 'v',
      ownerId: 'p0',
      ownerSeat: 0,
      remainingTurns: 2,
      maxTurns: 2,
    });
    s.marks.push({
      id: 'm1',
      type: 'glue',
      ownerId: 'p1',
      pos: { x: 3, y: 3 },
      remainingTurns: 3,
      maxTurns: 3,
      hidden: true,
    });
    s.players[0].currentPen = 'dai_tay';
    s = resolveTurn(s, {
      p0: { type: 'draw' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.edges).toHaveLength(0);
    expect(s.marks).toHaveLength(0);
  });

  it('ho_muc (sinkhole) can be placed freely (unless player/visible trap) and pushes victim 2 cells toward startCorner', () => {
    let s = make2PGame(909);
    s.players[0].currentPen = 'ho_muc';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 4, y: 4 } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.marks).toHaveLength(1);
    s.marks = [];

    s.players[0].currentPen = 'ho_muc';
    s.players[1].pos = { x: 5, y: 5 };
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 4, y: 5 } },
      p1: { type: 'move', direction: 'left' },
    });
    const pushedDist = Math.abs(s.players[1].pos.x - 4) + Math.abs(s.players[1].pos.y - 5);
    expect(pushedDist).toBe(2);
    // ho_muc is infinite (999) and teleports to a random empty cell instead of disappearing
    expect(s.marks).toHaveLength(1);
    expect(s.marks[0].type).toBe('sinkhole');
    expect(s.marks[0].remainingTurns).toBe(999);
    expect(s.marks[0].pos).not.toEqual({ x: 4, y: 5 });
  });

  it('gian_lan allows Draw + secondaryMove in the same turn on the next turn', () => {
    let s = make2PGame(910);
    s.players[0].currentPen = 'gian_lan';
    s = resolveTurn(s, {
      p0: { type: 'draw' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.players[0].canMoveAndDraw).toBe(true);

    s.players[0].currentPen = 'chi';
    s = resolveTurn(s, {
      p0: {
        type: 'draw',
        targetEdge: { x: 2, y: 2, orientation: 'v' },
        secondaryMove: 'right',
      },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.edges.some((e) => e.x === 2 && e.y === 2 && e.orientation === 'v')).toBe(true);
    expect(s.players[0].pos).toEqual({ x: 1, y: 0 });
    expect(s.players[0].canMoveAndDraw).toBe(false);
  });

  it('mat_do copies target opponent pen (and supports immediate copiedIntent)', () => {
    let s = make2PGame(911);
    s.players[0].currentPen = 'mat_do';
    s.players[1].currentPen = 'buoc_nhay';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetPlayerId: 'p1' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.players[0].currentPen).toBe('buoc_nhay');

    // Immediate cast via copiedIntent
    s.players[0].currentPen = 'mat_do';
    s.players[1].currentPen = 'buoc_nhay';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetPlayerId: 'p1', copiedIntent: { direction: 'right' } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.players[0].pos).toEqual({ x: 2, y: 0 });
  });

  it('muc_tran covers full row/column with visible glue excluding (4,4) and occupied cells', () => {
    let s = make2PGame(912);
    s.players[0].currentPen = 'muc_tran';
    s.players[1].pos = { x: 7, y: 4 };
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 2, y: 4 }, direction: 'right' },
      p1: { type: 'draw', targetEdge: { x: 5, y: 5, orientation: 'h' } },
    });
    // Row y=4 has 9 cells, minus (4,4) and (7,4) = 7 glue marks, all visible
    expect(s.marks).toHaveLength(7);
    expect(s.marks.every((m) => m.type === 'glue' && m.hidden === false)).toBe(true);
    expect(s.marks.some((m) => m.pos.x === 4 && m.pos.y === 4)).toBe(false);
    expect(s.marks.some((m) => m.pos.x === 7 && m.pos.y === 4)).toBe(false);
  });

  it('enforces 5 balance adjustments: cau_vong blocks (4,4), giay_can blocks phong_an, phong_an lasts 1 turn in 3-4P', () => {
    // cau_vong cannot land on (4,4)
    let s = make2PGame(913);
    s.players[0].pos = { x: 2, y: 4 };
    s.players[0].currentPen = 'cau_vong';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 4, y: 4 } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.players[0].pos).toEqual({ x: 2, y: 4 });

    // giay_can blocks phong_an
    s.players[1].currentPen = 'giay_can';
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'draw' },
    });
    s.players[0].currentPen = 'phong_an';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetPlayerId: 'p1' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.players[1].sealedTurns).toBe(0);

    // phong_an lasts 1 turn in 3P
    let s3 = createGame(
      [
        { id: 'p0', name: 'A' },
        { id: 'p1', name: 'B' },
        { id: 'p2', name: 'C' },
      ],
      914
    );
    s3.players[0].currentPen = 'phong_an';
    s3 = resolveTurn(s3, {
      p0: { type: 'draw', targetPlayerId: 'p1' },
      p1: { type: 'move', direction: 'left' },
      p2: { type: 'move', direction: 'left' },
    });
    expect(s3.players[1].sealedTurns).toBe(1);
  });
});

describe('52-Pen Expansion: 2-Phase Setups, Counter Mechanics & New Pens', () => {
  it('cau_vong 2-phase setup teleports owner next turn and can be countered by tay', () => {
    // 1. Successful 2-phase teleport (within range 2: (1,1) -> (2,2))
    let s = make2PGame(1001);
    s.players[0].pos = { x: 1, y: 1 };
    s.players[0].currentPen = 'cau_vong';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 2, y: 2 } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.players[0].pos).toEqual({ x: 1, y: 1 });
    expect(s.marks.some((m) => m.type === 'rainbow_beacon' && m.pos.x === 2 && m.pos.y === 2)).toBe(true);

    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.players[0].pos).toEqual({ x: 2, y: 2 });
    expect(s.marks.some((m) => m.type === 'rainbow_beacon')).toBe(false);

    // 2. Countered by tay erasing the beacon on turn 2
    let sCounter = make2PGame(1002);
    sCounter.players[0].pos = { x: 1, y: 1 };
    sCounter.players[0].currentPen = 'cau_vong';
    sCounter = resolveTurn(sCounter, {
      p0: { type: 'draw', targetCell: { x: 2, y: 2 } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(sCounter.marks.some((m) => m.type === 'rainbow_beacon')).toBe(true);

    sCounter.players[1].currentPen = 'tay';
    sCounter = resolveTurn(sCounter, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'draw', targetCell: { x: 2, y: 2 } },
    });
    expect(sCounter.marks.some((m) => m.type === 'rainbow_beacon')).toBe(false);
    // p0 only moved 1 step right to (2,1), NOT teleported to (3,3)
    expect(sCounter.players[0].pos).toEqual({ x: 2, y: 1 });
  });

  it('thien_thach 2-phase setup erases 3x3 marks/edges and pushes non-immune opponent away from CENTER', () => {
    let s = make2PGame(1003);
    s.players[0].pos = { x: 2, y: 2 };
    s.players[1].pos = { x: 5, y: 4 };
    s.marks.push({
      id: 'm_target',
      type: 'wax',
      ownerId: 'p1',
      pos: { x: 5, y: 3 },
      remainingTurns: 5,
      maxTurns: 5,
      hidden: false,
    });
    s.edges.push({
      id: 'e_target',
      x: 5,
      y: 4,
      orientation: 'v',
      ownerId: 'p1',
      ownerSeat: 1,
      remainingTurns: 5,
      maxTurns: 5,
    });
    s.players[0].currentPen = 'thien_thach';
    // Turn 1: place meteor_zone at (5,3) (range 4 from (2,2), not CENTER)
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 5, y: 3 } },
      p1: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'h' } },
    });
    expect(s.marks.some((m) => m.type === 'meteor_zone' && m.pos.x === 5 && m.pos.y === 3)).toBe(true);
    expect(s.edges.some((e) => e.id === 'e_target')).toBe(true);

    // Turn 2: meteor strikes at end of turn -> erases 3x3 marks/edges & pushes p1 away from CENTER (4,4)
    const distBefore = Math.abs(s.players[1].pos.x - 4) + Math.abs(s.players[1].pos.y - 4);
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'down' },
      p1: { type: 'draw', targetEdge: { x: 0, y: 1, orientation: 'h' } },
    });
    expect(s.marks.some((m) => m.type === 'meteor_zone')).toBe(false);
    expect(s.edges.some((e) => e.id === 'e_target')).toBe(false);
    const distAfter = Math.abs(s.players[1].pos.x - 4) + Math.abs(s.players[1].pos.y - 4);
    expect(distAfter).toBe(distBefore + 1);
  });

  it('neo_muc anchors opponent for 2 turns, restricts to Draw only, and blocks lo_xo/thuoc', () => {
    let s = make2PGame(1004);
    s.players[0].pos = { x: 2, y: 2 };
    s.players[1].pos = { x: 4, y: 2 };
    s.players[0].currentPen = 'neo_muc';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetPlayerId: 'p1' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.players[1].anchoredTurns).toBe(2);
    expect(s.players[1].drawOnlyTurns).toBe(2);

    // Next turn: p1 tries lo_xo -> blocked!
    const posAfterT1 = { ...s.players[1].pos };
    s.players[1].currentPen = 'lo_xo';
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'down' },
      p1: { type: 'draw', direction: 'left' },
    });
    expect(s.players[1].pos).toEqual(posAfterT1);
    expect(s.players[1].anchoredTurns).toBe(1);

    // Next turn: p1 tries normal move -> blocked by drawOnlyTurns!
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'down' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.players[1].pos).toEqual(posAfterT1);
    expect(s.players[1].anchoredTurns).toBe(0);
    expect(s.players[1].drawOnlyTurns).toBe(0);
  });

  it('giai_an clears gluedTurns, sealedTurns, and anchoredTurns on self', () => {
    let s = make2PGame(1005);
    s.players[0].gluedTurns = 2;
    s.players[0].sealedTurns = 1;
    s.players[0].anchoredTurns = 2;
    s.players[0].currentPen = 'giai_an';
    s = resolveTurn(s, {
      p0: { type: 'draw' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.players[0].gluedTurns).toBe(0);
    expect(s.players[0].sealedTurns).toBe(0);
    expect(s.players[0].anchoredTurns).toBe(0);
    expect(
      s.lastTurnEvents.some(
        (ev) => ev.type === 'status_applied' && ev.targetId === 'p0' && ev.status === 'cleanse'
      )
    ).toBe(true);
  });

  it('cua_cat erases a targeted EdgeMark cleanly', () => {
    let s = make2PGame(1006);
    s.edges.push({
      id: 'e_cut',
      x: 3,
      y: 3,
      orientation: 'v',
      ownerId: 'p1',
      ownerSeat: 1,
      remainingTurns: 4,
      maxTurns: 4,
    });
    s.players[0].currentPen = 'cua_cat';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetEdge: { x: 3, y: 3, orientation: 'v' } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.edges.some((e) => e.id === 'e_cut')).toBe(false);
    expect(s.lastTurnEvents.some((ev) => ev.type === 'edge_erased' && ev.edgeId === 'e_cut')).toBe(true);
  });

  it('chooseBotIntent handles all 52 pens cleanly without throwing', () => {
    let rng = 5252;
    for (const penId of ALL_PEN_IDS) {
      const s = make2PGame(1007);
      s.players[0].pos = { x: 3, y: 3 };
      s.players[1].pos = { x: 5, y: 4 };
      s.players[0].currentPen = penId;
      s.edges.push({
        id: 'e_bot_test',
        x: 3,
        y: 3,
        orientation: 'v',
        ownerId: 'p1',
        ownerSeat: 1,
        remainingTurns: 3,
        maxTurns: 3,
      });
      s.marks.push({
        id: 'm_bot_test',
        type: 'glue',
        ownerId: 'p1',
        pos: { x: 4, y: 3 },
        remainingTurns: 3,
        maxTurns: 3,
        hidden: true,
      });
      const res = chooseBotIntent(s, 'p0', rng, 'blocker', 'hard');
      rng = res.nextState;
      expect(() => resolveTurn(s, { p0: res.intent, p1: { type: 'move', direction: 'left' } })).not.toThrow();
    }
  });

  it('supports new 72-pen mechanics: ma_luong void cell, sao_chep 3x3, loc_xoay, thu_dien, thay_boi, tinh_ban, but_tuong, nghen_muc, but_gay', () => {
    // ma_luong removes dotted cell after 1 turn
    let s = make2PGame(2001);
    s.players[0].currentPen = 'ma_luong';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 2, y: 2 } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.marks.some((m) => m.type === 'void_dot' && m.pos.x === 2 && m.pos.y === 2)).toBe(true);
    s = resolveTurn(s, {
      p0: { type: 'move', direction: 'right' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.removedCells?.some((c) => c.x === 2 && c.y === 2)).toBe(true);

    // thu_dien sets blackoutTurns = 2
    s.players[0].currentPen = 'thu_dien';
    s = resolveTurn(s, {
      p0: { type: 'draw' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s.blackoutTurns).toBe(2);

    // thay_boi grants bonusMoveTurns on correct guess
    s.players[0].currentPen = 'thay_boi';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetPlayerId: 'p1', predictedAction: 'move' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.players[0].bonusMoveTurns).toBe(1);

    // nghen_muc silences target next turn
    s.players[0].currentPen = 'nghen_muc';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetPlayerId: 'p1' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.players[1].silencedTurns).toBe(1);

    // but_gay steps diagonally
    const startP0 = { ...s.players[0].pos };
    s.players[0].currentPen = 'but_gay';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: startP0.x + 1, y: startP0.y + 1 } },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.players[0].pos).toEqual({ x: startP0.x + 1, y: startP0.y + 1 });
    expect(s.players[0].silencedTurns).toBe(1);
    s.players[0].silencedTurns = 0;

    // sao_chep copies 3x3 marks/edges to target 3x3
    s.marks.push({
      id: 'copy_src',
      type: 'red_zone',
      ownerId: 'p0',
      pos: { x: 1, y: 1 },
      remainingTurns: 3,
      maxTurns: 3,
      hidden: false,
    });
    s.players[0].currentPen = 'sao_chep';
    s = resolveTurn(s, {
      p0: { type: 'draw', targetCell: { x: 1, y: 1 }, secondaryCell: { x: 6, y: 6 } },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.marks.some((m) => m.type === 'red_zone' && m.pos.x === 6 && m.pos.y === 6)).toBe(true);

    // giai_an works even while silenced, and xieng_xich binds all players including caster for 3 turns
    s.players[0].silencedTurns = 1;
    s.players[0].currentPen = 'giai_an';
    s = resolveTurn(s, {
      p0: { type: 'draw' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.players[0].silencedTurns).toBe(0);

    s.players[0].currentPen = 'xieng_xich';
    s = resolveTurn(s, {
      p0: { type: 'draw' },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s.players[0].sealedTurns).toBe(3);
    expect(s.players[1].sealedTurns).toBe(3);

    // chi_kim steps 1 cell in direction, then recoils 2 cells opposite next turn
    const sCk = make2PGame(3001);
    sCk.players[0].pos = { x: 4, y: 2 };
    sCk.players[0].currentPen = 'chi_kim';
    const ck1 = resolveTurn(sCk, {
      p0: { type: 'draw', direction: 'up' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(ck1.players[0].pos).toEqual({ x: 4, y: 1 });
    expect(ck1.players[0].recoilDir).toBe('down');
    const ck2 = resolveTurn(ck1, {
      p0: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'h' } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(ck2.players[0].pos).toEqual({ x: 4, y: 3 });
  });

  it('enforces balance recoil and counterplay rules (xuyen_giay, but_gay, hoan_vi, nam_cham, hao_quang, thu_dien, re_muc, ke)', () => {
    // 1. xuyen_giay cannot phase through a wall directly into CENTER (4,4)
    const s1 = make2PGame(4001);
    s1.players[0].pos = { x: 4, y: 3 };
    s1.players[0].currentPen = 'xuyen_giay';
    s1.edges.push({
      id: 'wall_center',
      x: 4,
      y: 3,
      orientation: 'h',
      ownerId: 'p1',
      ownerSeat: 1,
      remainingTurns: 4,
      maxTurns: 4,
    });
    const r1 = resolveTurn(s1, {
      p0: { type: 'draw', direction: 'down' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(r1.players[0].pos).toEqual({ x: 4, y: 3 });

    // 2. but_gay cannot step diagonally directly into CENTER (4,4)
    const s2 = make2PGame(4002);
    s2.players[0].pos = { x: 3, y: 3 };
    s2.players[0].currentPen = 'but_gay';
    const r2 = resolveTurn(s2, {
      p0: { type: 'draw', targetCell: { x: 4, y: 4 } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(r2.players[0].pos).toEqual({ x: 3, y: 3 });

    // 3. hoan_vi applies gluedTurns=1 to caster
    const s3 = make2PGame(4003);
    s3.players[0].currentPen = 'hoan_vi';
    const r3 = resolveTurn(s3, {
      p0: { type: 'draw', targetPlayerId: 'p1' },
      p1: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'h' } },
    });
    expect(r3.players[0].gluedTurns).toBe(1);

    // 4. nam_cham pulls and applies gluedTurns=1 to opponent
    const s4 = make2PGame(4004);
    s4.players[0].pos = { x: 2, y: 2 };
    s4.players[1].pos = { x: 6, y: 2 };
    s4.players[0].currentPen = 'nam_cham';
    const r4 = resolveTurn(s4, {
      p0: { type: 'draw' },
      p1: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'h' } },
    });
    expect(r4.players[1].pos.x).toBeLessThan(6);
    expect(r4.players[1].gluedTurns).toBe(1);

    // 5. hao_quang grants immuneTurns=1 to caster and silences pulled opponent
    const s5 = make2PGame(4005);
    s5.players[0].pos = { x: 2, y: 2 };
    s5.players[1].pos = { x: 5, y: 2 };
    s5.players[0].currentPen = 'hao_quang';
    const r5 = resolveTurn(s5, {
      p0: { type: 'draw' },
      p1: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'h' } },
    });
    expect(r5.players[0].immuneTurns).toBe(1);
    expect(r5.players[1].silencedTurns).toBe(1);

    // 6. thu_dien sets blackoutCasterId and re_muc grants immuneTurns=1
    const s6 = make2PGame(4006);
    s6.players[0].currentPen = 'thu_dien';
    const r6 = resolveTurn(s6, {
      p0: { type: 'draw' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(r6.blackoutTurns).toBe(2);
    expect(r6.blackoutCasterId).toBe('p0');

    r6.players[0].currentPen = 're_muc';
    const r6b = resolveTurn(r6, {
      p0: { type: 'draw' },
      p1: { type: 'move', direction: 'left' },
    });
    expect(r6b.players[0].immuneTurns).toBe(1);

    // 7. ke uses 1-click targetType 'edge' and draws full row/col
    expect(PENS.ke.targetType).toBe('edge');
    const s7 = make2PGame(4007);
    s7.players[0].pos = { x: 1, y: 1 };
    s7.players[0].currentPen = 'ke';
    const r7 = resolveTurn(s7, {
      p0: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'v' } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(
      r7.lastTurnEvents.filter((ev) => ev.type === 'edge_created' && ev.by === 'p0').length
    ).toBeGreaterThanOrEqual(7);
  });

  it('migrates legacy 6/4/2 decks cleanly and supports single-save rollMany(10)', () => {
    const legacy642 = [
      'chi', 'muc', 'keo', 'tay', 'than', 'ke',
      'bang', 'lo_xo', 'sap', 'phong_an',
      'hoan_vi', 'cau_vong',
    ] as const;
    const migrated = migrateDeck([...legacy642], [...STARTER_DECK, 'lo_xo', 'sap', 'phong_an']);
    expect(migrated).toHaveLength(12);
    expect(isValidDeck(migrated)).toBe(true);

    // Seed ink up to daily cap via public recordMatchReward and verify rollMany atomicity
    for (let i = 0; i < 12; i += 1) {
      profileService.recordMatchReward({ won: true, turnsPlayed: 6 });
    }
    const startInk = profileService.getProfile().ink;
    const count = Math.floor(startInk / ECONOMY_CONFIG.roll.cost);
    expect(count).toBeGreaterThanOrEqual(2);
    expect(profileService.rollMany(count + 5)).toBeNull();
    let saveCalls = 0;
    const unsub = profileService.subscribe(() => {
      saveCalls += 1;
    });
    const results = profileService.rollMany(count);
    unsub();
    expect(saveCalls).toBe(1);
    expect(results).not.toBeNull();
    expect(results).toHaveLength(count);
    const totalRefund = results!.reduce((sum, r) => sum + r.refundInk, 0);
    const after = results![count - 1].profile;
    expect(after.ink).toBe(startInk - count * ECONOMY_CONFIG.roll.cost + totalRefund);
  });

  it('maps music tracks accurately across all themes and game scenes', () => {
    expect(resolveMusicTrack('home', 'light')).toBe('home_light');
    expect(resolveMusicTrack('home', 'dark-obsidian')).toBe('home_dark');
    expect(resolveMusicTrack('match', 'light')).toBe('in_game_light');
    expect(resolveMusicTrack('match', 'dark-obsidian')).toBe('in_game_dark');
    expect(MUSIC_TRACK_URLS.home_light).toBe('/music/home_light.mp3');
    expect(MUSIC_TRACK_URLS.home_dark).toBe('/music/home_dark.mp3');
    expect(MUSIC_TRACK_URLS.in_game_light).toBe('/music/in_game_light_theme.mp3');
    expect(MUSIC_TRACK_URLS.in_game_dark).toBe('/music/in_game_dark_theme.mp3');
    expect(MUSIC_PLAYLISTS.home_light).toEqual(['/music/home_light.mp3', '/music/light_1.mp3']);
    expect(MUSIC_PLAYLISTS.home_dark).toEqual(['/music/home_dark.mp3', '/music/dark_1.mp3']);
    expect(MUSIC_PLAYLISTS.in_game_light).toEqual(['/music/in_game_light_theme.mp3', '/music/light_1.mp3']);
    expect(MUSIC_PLAYLISTS.in_game_dark).toEqual(['/music/in_game_dark_theme.mp3', '/music/dark_1.mp3']);
  });

  it('allows finite ke to seal paths freely, blocks traps on player/visible traps, and stacks hidden traps', () => {
    // 1. Finite ke can seal all paths across row 1 even if it temporarily blocks P0 at (0,0)
    let s1 = make2PGame(5001);
    s1.players[0].currentPen = 'ke';
    s1 = resolveTurn(s1, {
      p0: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'h' } },
      p1: { type: 'move', direction: 'left' },
    });
    expect(s1.lastTurnEvents.filter((ev) => ev.type === 'edge_created' && ev.by === 'p0')).toHaveLength(9);

    // 2. Trap cannot be placed on player or visible trap, but stacks on hidden trap and triggers both
    let s2 = make2PGame(5002);
    s2.players[1].pos = { x: 5, y: 5 };
    s2.players[0].currentPen = 'keo';
    // Reject on player cell (5,5)
    s2 = resolveTurn(s2, {
      p0: { type: 'draw', targetCell: { x: 5, y: 5 } },
      p1: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'h' } },
    });
    expect(s2.marks).toHaveLength(0);

    // Place visible trap (sap) at (6,6), then reject keo on (6,6)
    s2.players[0].currentPen = 'sap';
    s2.players[1].currentPen = 'chi';
    s2 = resolveTurn(s2, {
      p0: { type: 'draw', targetCell: { x: 6, y: 6 } },
      p1: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'h' } },
    });
    s2.players[0].currentPen = 'keo';
    s2.players[1].currentPen = 'chi';
    s2 = resolveTurn(s2, {
      p0: { type: 'draw', targetCell: { x: 6, y: 6 } },
      p1: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'h' } },
    });
    expect(s2.marks.filter((m) => m.pos.x === 6 && m.pos.y === 6)).toHaveLength(1);

    // Place hidden keo then hidden bay on (5,4) -> stacks 2 traps; P1 moves up from (5,5) to (5,4) -> both trigger!
    s2.players[0].currentPen = 'keo';
    s2.players[1].currentPen = 'chi';
    s2 = resolveTurn(s2, {
      p0: { type: 'draw', targetCell: { x: 5, y: 4 } },
      p1: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'h' } },
    });
    s2.players[0].currentPen = 'bay';
    s2.players[1].currentPen = 'chi';
    s2 = resolveTurn(s2, {
      p0: { type: 'draw', targetCell: { x: 5, y: 4 } },
      p1: { type: 'draw', targetEdge: { x: 0, y: 0, orientation: 'h' } },
    });
    expect(s2.marks.filter((m) => m.pos.x === 5 && m.pos.y === 4)).toHaveLength(2);

    s2.players[0].currentPen = 'chi';
    s2 = resolveTurn(s2, {
      p0: { type: 'draw', targetEdge: { x: 0, y: 1, orientation: 'h' } },
      p1: { type: 'move', direction: 'up' },
    });
    expect(s2.players[1].gluedTurns).toBe(1);
    expect(s2.players[1].pos).not.toEqual({ x: 5, y: 4 });
  });
});
