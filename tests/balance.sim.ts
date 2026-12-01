import {
  ALL_PEN_IDS,
  PENS,
  STARTER_PEN,
  type PenId,
  type PenRarity,
} from '../src/config/pens';
import {
  chooseBotIntent,
  chooseBotTugOfWar,
  type BotArchetype,
} from '../src/engine/bot';
import { shuffleWithRng } from '../src/engine/prng';
import { createGame, resolveTugOfWar, resolveTurn } from '../src/engine/resolver';
import type { PlayerIntent, TugOfWarChoice } from '../src/engine/types';

const ARCHETYPES: readonly BotArchetype[] = ['rusher', 'blocker', 'leader_hunter'];

const COMMON_PENS = ALL_PEN_IDS.filter((id) => PENS[id].rarity === 'common' && id !== STARTER_PEN);
const RARE_PENS = ALL_PEN_IDS.filter((id) => PENS[id].rarity === 'rare');
const EPIC_PENS = ALL_PEN_IDS.filter((id) => PENS[id].rarity === 'epic');
const LEGENDARY_PENS = ALL_PEN_IDS.filter((id) => PENS[id].rarity === 'legendary');

function buildRandomValidDeck(rngState: number): { deck: PenId[]; nextState: number } {
  let state = rngState;
  const cRes = shuffleWithRng(COMMON_PENS, state);
  state = cRes.nextState;
  const rRes = shuffleWithRng(RARE_PENS, state);
  state = rRes.nextState;
  const eRes = shuffleWithRng(EPIC_PENS, state);
  state = eRes.nextState;
  const lRes = shuffleWithRng(LEGENDARY_PENS, state);
  state = lRes.nextState;

  return {
    deck: [
      STARTER_PEN,
      ...cRes.items.slice(0, 5),
      ...rRes.items.slice(0, 3),
      ...eRes.items.slice(0, 2),
      ...lRes.items.slice(0, 1),
    ],
    nextState: state,
  };
}

export interface KingmakerStat {
  uses: number;
  userWins: number;
  targetWins: number;
  thirdPartyWins: number;
}

export interface BalanceSummary {
  playerCount: number;
  matches: number;
  avgTurns: number;
  drawRate: number;
  turn20TimeoutRate: number;
  tugOfWarRate: number;
  winsBySeat: Record<number, number>;
  winsByArchetype: Record<BotArchetype, { games: number; wins: number }>;
  winsByRarity: Record<PenRarity, { usedMatches: number; wins: number }>;
  penStats: Record<PenId, { usedMatches: number; wins: number }>;
  kingmaker: {
    phong_an: KingmakerStat;
    hoan_vi: KingmakerStat;
  };
}

export interface BalanceSimOptions {
  homogeneousArchetype?: BotArchetype;
}

function getBalancedSeatArchetypes(matchIndex: number, playerCount: number): BotArchetype[] {
  const numCombos = Math.pow(ARCHETYPES.length, playerCount);
  let code = matchIndex % numCombos;
  const result: BotArchetype[] = [];
  for (let i = 0; i < playerCount; i++) {
    result.push(ARCHETYPES[code % ARCHETYPES.length]);
    code = Math.floor(code / ARCHETYPES.length);
  }
  return result;
}

export function runBalanceSimulation(
  matches = 200,
  playerCount = 4,
  options: BalanceSimOptions = {}
): BalanceSummary {
  const winsBySeat: Record<number, number> = {};
  for (let s = 0; s < playerCount; s++) winsBySeat[s] = 0;

  const winsByArchetype: Record<BotArchetype, { games: number; wins: number }> = {
    rusher: { games: 0, wins: 0 },
    blocker: { games: 0, wins: 0 },
    leader_hunter: { games: 0, wins: 0 },
  };

  const penStats = {} as Record<PenId, { usedMatches: number; wins: number }>;
  for (const id of ALL_PEN_IDS) {
    penStats[id] = { usedMatches: 0, wins: 0 };
  }

  const kingmaker = {
    phong_an: { uses: 0, userWins: 0, targetWins: 0, thirdPartyWins: 0 },
    hoan_vi: { uses: 0, userWins: 0, targetWins: 0, thirdPartyWins: 0 },
  };

  let totalTurns = 0;
  let totalActions = 0;
  let totalDraws = 0;
  let turn20Timeouts = 0;
  let tugOfWars = 0;

  for (let m = 0; m < matches; m++) {
    let botRng = (50000 + m * 7919 + playerCount * 104729) >>> 0;
    const seatArchetypes: BotArchetype[] = options.homogeneousArchetype
      ? Array.from({ length: playerCount }, () => options.homogeneousArchetype!)
      : getBalancedSeatArchetypes(m, playerCount);
    const players = Array.from({ length: playerCount }, (_, idx) => {
      const arch = seatArchetypes[idx];
      winsByArchetype[arch].games += 1;
      const dRes = buildRandomValidDeck(botRng);
      botRng = dRes.nextState;
      return {
        id: `bot_${idx}`,
        name: `Bot ${idx}`,
        isBot: true,
        deck: dRes.deck,
      };
    });

    let state = createGame(players, 1000 + m + playerCount * 100000);
    const pensUsedInMatch = new Map<string, Set<PenId>>();
    for (const p of state.players) pensUsedInMatch.set(p.id, new Set<PenId>());

    const kmEvents: Array<{ pen: 'phong_an' | 'hoan_vi'; userId: string; targetId: string }> = [];

    while (state.status === 'playing') {
      const intents: Record<string, PlayerIntent> = {};
      for (const p of state.players) {
        if (p.eliminated) continue;
        const arch = seatArchetypes[p.seatIndex];
        const res = chooseBotIntent(state, p.id, botRng, arch);
        botRng = res.nextState;
        intents[p.id] = res.intent;
        totalActions++;
        if (res.intent.type === 'draw') {
          totalDraws++;
          pensUsedInMatch.get(p.id)?.add(p.currentPen);
          if (
            (p.currentPen === 'phong_an' || p.currentPen === 'hoan_vi') &&
            res.intent.targetPlayerId
          ) {
            kmEvents.push({
              pen: p.currentPen,
              userId: p.id,
              targetId: res.intent.targetPlayerId,
            });
          }
        }
      }
      state = resolveTurn(state, intents);
    }

    const towReason = state.tugOfWar?.reason;
    if (state.status === 'tug_of_war') {
      tugOfWars++;
    }
    if (
      state.winReason === 'turn_limit' ||
      (state.status === 'tug_of_war' && towReason === 'turn_limit_tie')
    ) {
      turn20Timeouts++;
    }

    while (state.status === 'tug_of_war' && state.tugOfWar) {
      const choices: Record<string, TugOfWarChoice> = {};
      for (const pid of state.tugOfWar.contenders) {
        const res = chooseBotTugOfWar(botRng);
        botRng = res.nextState;
        choices[pid] = res.choice;
      }
      state = resolveTugOfWar(state, choices);
    }

    totalTurns += state.turn;
    const winnerId = state.winnerId;
    if (winnerId) {
      const winner = state.players.find((p) => p.id === winnerId);
      if (winner) {
        winsBySeat[winner.seatIndex] = (winsBySeat[winner.seatIndex] ?? 0) + 1;
        winsByArchetype[seatArchetypes[winner.seatIndex]].wins += 1;
      }
    }

    for (const [pid, usedSet] of pensUsedInMatch.entries()) {
      for (const penId of usedSet) {
        penStats[penId].usedMatches += 1;
        if (pid === winnerId) {
          penStats[penId].wins += 1;
        }
      }
    }

    if (winnerId) {
      for (const ev of kmEvents) {
        const stat = kingmaker[ev.pen];
        stat.uses += 1;
        if (winnerId === ev.userId) stat.userWins += 1;
        else if (winnerId === ev.targetId) stat.targetWins += 1;
        else stat.thirdPartyWins += 1;
      }
    }
  }

  const winsByRarity: Record<PenRarity, { usedMatches: number; wins: number }> = {
    common: { usedMatches: 0, wins: 0 },
    rare: { usedMatches: 0, wins: 0 },
    epic: { usedMatches: 0, wins: 0 },
    legendary: { usedMatches: 0, wins: 0 },
  };
  for (const id of ALL_PEN_IDS) {
    const stat = penStats[id];
    const r = PENS[id].rarity;
    winsByRarity[r].usedMatches += stat.usedMatches;
    winsByRarity[r].wins += stat.wins;
  }

  return {
    playerCount,
    matches,
    avgTurns: Number((totalTurns / matches).toFixed(2)),
    drawRate: totalActions > 0 ? Number(((totalDraws / totalActions) * 100).toFixed(2)) : 0,
    turn20TimeoutRate: Number(((turn20Timeouts / matches) * 100).toFixed(2)),
    tugOfWarRate: Number(((tugOfWars / matches) * 100).toFixed(2)),
    winsBySeat,
    winsByArchetype,
    winsByRarity,
    penStats,
    kingmaker,
  };
}

function formatSummary(s: BalanceSummary): string {
  const lines: string[] = [];
  lines.push(`=== ${s.playerCount}P Simulation (${s.matches} matches) ===`);
  lines.push(
    `Avg Turns: ${s.avgTurns} | Draw%: ${s.drawRate}% | Turn20 Timeout%: ${s.turn20TimeoutRate}% | TugOfWar%: ${s.tugOfWarRate}%`
  );
  const seatStr = Object.entries(s.winsBySeat)
    .map(([seat, wins]) => `Seat${seat}=${((wins / s.matches) * 100).toFixed(2)}%`)
    .join(', ');
  lines.push(`Seat Win%: ${seatStr}`);

  const archStr = (Object.keys(s.winsByArchetype) as BotArchetype[])
    .map((a) => {
      const { games, wins } = s.winsByArchetype[a];
      return `${a}=${games > 0 ? ((wins / games) * 100).toFixed(2) : '0.00'}%`;
    })
    .join(', ');
  lines.push(`Archetype Win%: ${archStr}`);

  const tierStr = (['common', 'rare', 'epic', 'legendary'] as const)
    .map((r) => {
      const { usedMatches, wins } = s.winsByRarity[r];
      return `${r}=${usedMatches > 0 ? ((wins / usedMatches) * 100).toFixed(2) : '0.00'}%(${usedMatches})`;
    })
    .join(', ');
  lines.push(`Tier Win% (usedMatches): ${tierStr}`);

  const penStr = ALL_PEN_IDS.map((id) => {
    const { usedMatches, wins } = s.penStats[id];
    const rate = usedMatches > 0 ? ((wins / usedMatches) * 100).toFixed(1) : '0.0';
    return `${id}:${rate}%(${usedMatches})`;
  }).join(' | ');
  lines.push(`Pen Win% (usedMatches): ${penStr}`);

  for (const pen of ['phong_an', 'hoan_vi'] as const) {
    const km = s.kingmaker[pen];
    if (km.uses > 0) {
      lines.push(
        `Kingmaker [${pen}] uses=${km.uses}: user=${((km.userWins / km.uses) * 100).toFixed(1)}%, target=${((km.targetWins / km.uses) * 100).toFixed(1)}%, 3rdParty=${((km.thirdPartyWins / km.uses) * 100).toFixed(1)}%`
      );
    }
  }
  return lines.join('\n');
}

const isMain =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes('balance.sim');

if (isMain) {
  for (const pCount of [2, 3, 4]) {
    const summary = runBalanceSimulation(20000, pCount);
    console.log(formatSummary(summary));
    console.log('');
  }
  for (const arch of ARCHETYPES) {
    const summary = runBalanceSimulation(20000, 4, { homogeneousArchetype: arch });
    console.log(`=== Homogeneous 4P [${arch}] ===`);
    console.log(formatSummary(summary));
    console.log('');
  }
}
