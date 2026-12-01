import os from 'node:os';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ALL_PEN_IDS, PENS, STARTER_PEN, type PenId, type PenRarity } from '../src/config/pens';
import { chooseBotIntent, chooseBotTugOfWar } from '../src/engine/bot';
import { shuffleWithRng } from '../src/engine/prng';
import { createGame, resolveTugOfWar, resolveTurn } from '../src/engine/resolver';
import type { PlayerIntent, TugOfWarChoice } from '../src/engine/types';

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

interface WorkerPayload {
  startIndex: number;
  count: number;
  seedOffset: number;
}

interface WorkerResult {
  matches: number;
  totalTurns: number;
  totalDraws: number;
  totalActions: number;
  tugOfWars: number;
  turn20Timeouts: number;
  winsBySeat: number[];
  penUsed: Record<string, number>;
  penWins: Record<string, number>;
}

function runChunk(startIndex: number, count: number, seedOffset: number): WorkerResult {
  const winsBySeat = [0, 0, 0, 0];
  const penUsed: Record<string, number> = {};
  const penWins: Record<string, number> = {};
  for (const id of ALL_PEN_IDS) {
    penUsed[id] = 0;
    penWins[id] = 0;
  }

  let totalTurns = 0;
  let totalDraws = 0;
  let totalActions = 0;
  let tugOfWars = 0;
  let turn20Timeouts = 0;

  for (let i = 0; i < count; i++) {
    if (startIndex === 0 && i > 0 && i % 500 === 0) {
      console.log(`[worker-0] ${i}/${count} matches...`);
    }
    const m = startIndex + i;
    let botRng = (50000 + m * 7919 + seedOffset) >>> 0;
    const players = [0, 1, 2, 3].map((idx) => {
      const dRes = buildRandomValidDeck(botRng);
      botRng = dRes.nextState;
      return {
        id: `bot_${idx}`,
        name: `Bot ${idx}`,
        isBot: true,
        deck: dRes.deck,
      };
    });

    let state = createGame(players, 1000 + m + seedOffset);
    const pensUsedInMatch = [new Set<PenId>(), new Set<PenId>(), new Set<PenId>(), new Set<PenId>()];

    while (state.status === 'playing') {
      const intents: Record<string, PlayerIntent> = {};
      for (const p of state.players) {
        if (p.eliminated) continue;
        const res = chooseBotIntent(state, p.id, botRng, 'hard');
        botRng = res.nextState;
        intents[p.id] = res.intent;
        totalActions++;
        if (res.intent.type === 'draw') {
          totalDraws++;
          pensUsedInMatch[p.seatIndex].add(p.currentPen);
        }
      }
      state = resolveTurn(state, intents);
    }

    const towReason = state.tugOfWar?.reason;
    if (state.status === 'tug_of_war') tugOfWars++;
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
    const winner = state.winnerId ? state.players.find((p) => p.id === state.winnerId) : undefined;
    if (winner) {
      winsBySeat[winner.seatIndex]++;
    }

    for (let s = 0; s < 4; s++) {
      for (const penId of pensUsedInMatch[s]) {
        penUsed[penId]++;
        if (winner && winner.seatIndex === s) {
          penWins[penId]++;
        }
      }
    }
  }

  return {
    matches: count,
    totalTurns,
    totalDraws,
    totalActions,
    tugOfWars,
    turn20Timeouts,
    winsBySeat,
    penUsed,
    penWins,
  };
}

if (process.env.VITRACE_WORKER === '1') {
  const startIndex = Number(process.env.WORKER_START ?? '0');
  const count = Number(process.env.WORKER_COUNT ?? '0');
  const seedOffset = Number(process.env.WORKER_SEED ?? '0');
  const result = runChunk(startIndex, count, seedOffset);
  process.send?.(result);
  process.exit(0);
} else {
  const totalMatches = Number(process.argv[2] ?? '20000');
  const seedOffset = Number(process.argv[3] ?? '0');
  const workerCount = Math.max(1, Math.min(os.cpus().length - 1 || 2, 8));
  const chunkSize = Math.ceil(totalMatches / workerCount);
  const thisFile = fileURLToPath(import.meta.url);

  const startedAt = Date.now();
  const promises: Promise<WorkerResult>[] = [];
  for (let w = 0; w < workerCount; w++) {
    const startIndex = w * chunkSize;
    const count = Math.min(chunkSize, totalMatches - startIndex);
    if (count <= 0) break;
    promises.push(
      new Promise((resolve, reject) => {
        const child = fork(thisFile, [], {
          env: {
            ...process.env,
            VITRACE_WORKER: '1',
            WORKER_START: String(startIndex),
            WORKER_COUNT: String(count),
            WORKER_SEED: String(seedOffset),
          },
          stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
        });
        let gotMsg = false;
        child.on('message', (msg) => {
          gotMsg = true;
          resolve(msg as WorkerResult);
        });
        child.on('error', reject);
        child.on('exit', (code) => {
          if (!gotMsg || code !== 0) reject(new Error(`Worker exited with ${code}`));
        });
      })
    );
  }

  Promise.all(promises)
    .then((parts) => {
      const agg: WorkerResult = {
        matches: 0,
        totalTurns: 0,
        totalDraws: 0,
        totalActions: 0,
        tugOfWars: 0,
        turn20Timeouts: 0,
        winsBySeat: [0, 0, 0, 0],
        penUsed: {},
        penWins: {},
      };
      for (const id of ALL_PEN_IDS) {
        agg.penUsed[id] = 0;
        agg.penWins[id] = 0;
      }

      for (const p of parts) {
        agg.matches += p.matches;
        agg.totalTurns += p.totalTurns;
        agg.totalDraws += p.totalDraws;
        agg.totalActions += p.totalActions;
        agg.tugOfWars += p.tugOfWars;
        agg.turn20Timeouts += p.turn20Timeouts;
        for (let s = 0; s < 4; s++) agg.winsBySeat[s] += p.winsBySeat[s];
        for (const id of ALL_PEN_IDS) {
          agg.penUsed[id] += p.penUsed[id] ?? 0;
          agg.penWins[id] += p.penWins[id] ?? 0;
        }
      }

      const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
      console.log(
        `=== 4P HARD BOT SIMULATION (${agg.matches} matches, ${workerCount} workers, ${elapsedSec}s) ===`
      );
      console.log(
        `AvgTurns: ${(agg.totalTurns / agg.matches).toFixed(2)} | Draw%: ${((agg.totalDraws / agg.totalActions) * 100).toFixed(2)}% | T20%: ${((agg.turn20Timeouts / agg.matches) * 100).toFixed(2)}% | TugOfWar%: ${((agg.tugOfWars / agg.matches) * 100).toFixed(2)}%`
      );
      console.log(
        `Seats: ${agg.winsBySeat.map((w, i) => `S${i}=${((w / agg.matches) * 100).toFixed(2)}%`).join(', ')}`
      );

      const rarities: PenRarity[] = ['common', 'rare', 'epic', 'legendary'];
      for (const r of rarities) {
        const list = ALL_PEN_IDS.filter((id) => PENS[id].rarity === r).map((id) => {
          const used = agg.penUsed[id];
          const wins = agg.penWins[id];
          const pct = used > 0 ? (wins / used) * 100 : 0;
          return { id, used, wins, pct };
        });
        list.sort((a, b) => b.pct - a.pct);
        const totalUsed = list.reduce((s, x) => s + x.used, 0);
        const totalWins = list.reduce((s, x) => s + x.wins, 0);
        const avgPct = totalUsed > 0 ? (totalWins / totalUsed) * 100 : 0;
        const spread = list.length > 0 ? list[0].pct - list[list.length - 1].pct : 0;
        console.log(
          `\n[${r.toUpperCase()}] Avg=${avgPct.toFixed(2)}% | Min=${list[list.length - 1]?.pct.toFixed(2)}% | Max=${list[0]?.pct.toFixed(2)}% | Spread=${spread.toFixed(2)}%`
        );
        console.log(
          list.map((x) => `${x.id}:${x.pct.toFixed(1)}%(${x.used})`).join(' | ')
        );
      }
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
