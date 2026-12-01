import { PENS, type PenId } from '../config/pens';
import {
  ALL_DIRECTIONS,
  BOARD_SIZE,
  CENTER,
  bfsDistance,
  coordKey,
  coordsEqual,
  directionBetween,
  edgeDistanceFromCell,
  edgeKey,
  edgesEqual,
  findShortestPath,
  getEdgeAdjacentCells,
  getEliminatedPlayerCells,
  getShortestPathDirections,
  isEdgeBlocked,
  isEdgeInBounds,
  isInBounds,
  manhattan,
  normalizeEdge,
  stepInDirection,
} from './pathfinding';
import { nextFloat, nextInt } from './prng';
import {
  TRAP_MARK_TYPES,
  canPlaceTrapAt,
  checkPermanentExitLaw,
  getCompaEdges,
  getKeEdges,
  getMucEdges,
  getPhanEdges,
  isPermanentDuration,
  getThanEdges,
  isForbiddenOnCenter,
} from './resolver';
import type {
  Coord,
  Direction,
  DrawIntent,
  EdgeCoord,
  EdgeMark,
  GameState,
  PlayerId,
  PlayerIntent,
  PlayerState,
  TugOfWarChoice,
} from './types';

export type BotArchetype = 'rusher' | 'blocker' | 'leader_hunter';
export type BotDifficulty = 'easy' | 'normal' | 'hard';

const RUSHER_PENS = new Set<PenId>([
  'cau_vong',
  'giay_can',
  'hoa_ao',
  'gian_lan',
  'mui_ten',
  'dong_ho_cat',
  'da_quang',
  'buoc_nhay',
  'xuyen_giay',
  'la_chan',
  'giai_an',
  'den_pin',
  'tham_bay',
  'cua_cat',
  'gio_thoi',
  'nam_cham',
  'chi_kim',
  'but_xanh',
  'hao_quang',
  'but_gay',
  'si_vi',
  'thuc_thoi',
  'thay_boi',
  'tinh_ban',
]);
const BLOCKER_PENS = new Set<PenId>([
  'chi',
  'muc',
  'than',
  'ke',
  'keo',
  'bay',
  'bang',
  'sap',
  'compa',
  'ho_muc',
  'muc_tran',
  'guong',
  'dai_tay',
  'but_xoa_tuong',
  'but_xoa',
  'phan',
  'bun_lay',
  'gai_nhon',
  'neo_muc',
  'cat_lun',
  'but_sat',
  'xieng_xich',
  'min_muc',
  'luoi_thep',
  'thien_thach',
  'phong_an',
  'nghen_muc',
  'but_do',
  'but_den',
  'cam_ung',
  'but_he',
  'tai_xiu',
  'but_neon',
  'but_tuong',
  'benh_dich',
  'loc_xoay',
  'thu_dien',
  'ma_luong',
  'sao_chep',
  'mat_do',
  're_muc',
  'lo_xo',
]);

function getValidCellsInRange(origin: Coord, range: number, allowCenter: boolean): Coord[] {
  const cells: Coord[] = [];
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      const c = { x, y };
      if (!allowCenter && coordsEqual(c, CENTER)) continue;
      if (manhattan(origin, c) <= range) {
        cells.push(c);
      }
    }
  }
  return cells;
}

function getValidEdgesInRange(origin: Coord, range: number): EdgeCoord[] {
  const edges: EdgeCoord[] = [];
  for (let y = 0; y < BOARD_SIZE - 1; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      const e: EdgeCoord = { x, y, orientation: 'h' };
      if (edgeDistanceFromCell(origin, e) <= range) {
        edges.push(e);
      }
    }
  }
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE - 1; x++) {
      const e: EdgeCoord = { x, y, orientation: 'v' };
      if (edgeDistanceFromCell(origin, e) <= range) {
        edges.push(e);
      }
    }
  }
  return edges;
}

interface LeaderInfo {
  leader: PlayerState | null;
  leaderDist: number;
  secondBestDist: number;
  activeCount: number;
}

function findLeaderOpponent(
  state: GameState,
  botId: PlayerId,
  rngState: number
): { info: LeaderInfo; nextState: number } {
  const elimCells = getEliminatedPlayerCells(state.players);
  const candidates: { player: PlayerState; dist: number }[] = [];
  let activeCount = 0;

  for (const opp of state.players) {
    if (opp.eliminated) continue;
    activeCount++;
    if (opp.id === botId) continue;
    const d = bfsDistance(opp.pos, CENTER, state.edges, { blockedCells: elimCells });
    const effective = Number.isFinite(d) ? d : manhattan(opp.pos, CENTER);
    candidates.push({ player: opp, dist: effective });
  }

  if (candidates.length === 0) {
    return {
      info: { leader: null, leaderDist: Infinity, secondBestDist: Infinity, activeCount },
      nextState: rngState,
    };
  }

  candidates.sort((a, b) => a.dist - b.dist);
  const leaderDist = candidates[0].dist;
  const secondBestDist = candidates.length > 1 ? candidates[1].dist : Infinity;
  const tied = candidates.filter((c) => c.dist === leaderDist);

  let stateRng = rngState;
  let picked = tied[0].player;
  if (tied.length > 1) {
    const pickRes = nextInt(stateRng, tied.length);
    stateRng = pickRes.nextState;
    picked = tied[pickRes.value].player;
  }

  return {
    info: { leader: picked, leaderDist, secondBestDist, activeCount },
    nextState: stateRng,
  };
}

function isCellOccupiedByOther(
  players: readonly PlayerState[],
  pos: Coord,
  excludeId: PlayerId,
  allowCenterStack = false
): boolean {
  return players.some((p) => {
    if (p.id === excludeId || !coordsEqual(p.pos, pos)) return false;
    if (allowCenterStack && !p.eliminated && coordsEqual(pos, CENTER)) return false;
    return true;
  });
}

function getPathEdgeKeys(start: Coord, path: readonly Coord[] | null): Set<string> {
  const keys = new Set<string>();
  if (!path || path.length === 0) return keys;
  let prev = start;
  for (const curr of path) {
    const dir = directionBetween(prev, curr);
    if (dir) {
      const edge = normalizeEdge(prev, dir);
      if (edge) keys.add(edgeKey(edge));
    }
    prev = curr;
  }
  return keys;
}

function getPathCellKeys(path: readonly Coord[] | null): Set<string> {
  const keys = new Set<string>();
  if (!path) return keys;
  for (const c of path) {
    keys.add(coordKey(c));
  }
  return keys;
}

function edgeTouches3x3(edge: EdgeCoord, center: Coord): boolean {
  const [c1, c2] = getEdgeAdjacentCells(edge);
  return (
    (Math.abs(c1.x - center.x) <= 1 && Math.abs(c1.y - center.y) <= 1) ||
    (Math.abs(c2.x - center.x) <= 1 && Math.abs(c2.y - center.y) <= 1)
  );
}

function cellIn3x3(pos: Coord, center: Coord): boolean {
  return Math.abs(pos.x - center.x) <= 1 && Math.abs(pos.y - center.y) <= 1;
}

function isCellPublicHazard(state: GameState, bot: PlayerState, pos: Coord): boolean {
  if (coordsEqual(pos, CENTER)) return false;
  if (bot.immuneTurns > 0 && !bot.immuneJustApplied) return false;
  return state.marks.some(
    (m) =>
      !m.hidden &&
      coordsEqual(m.pos, pos) &&
      (m.type === 'mud' ||
        m.type === 'quicksand' ||
        m.type === 'spike' ||
        m.type === 'mine' ||
        m.type === 'meteor_zone' ||
        (m.type === 'glue' && m.ownerId !== bot.id))
  );
}

function chooseBotDrawIntent(
  state: GameState,
  bot: PlayerState,
  rngState: number,
  archetype: BotArchetype
): { intent: DrawIntent | null; nextState: number } {
  let stateRng = rngState;
  const pen = PENS[bot.currentPen];
  const elimCells = getEliminatedPlayerCells(state.players);
  const isPhasing = bot.phaseTurns > 0 && !bot.phaseJustApplied;
  const leaderRes = findLeaderOpponent(state, bot.id, stateRng);
  stateRng = leaderRes.nextState;
  const { leader, leaderDist, secondBestDist, activeCount } = leaderRes.info;

  const isAnchored = Boolean(bot.anchoredTurns && bot.anchoredTurns > 0 && !bot.anchoredJustApplied);

  if (pen.targetType === 'none') {
    if (pen.id === 'giay_can' || pen.id === 'la_chan') {
      const botPath = findShortestPath(bot.pos, CENTER, state.edges, {
        ignoreWalls: isPhasing,
        blockedCells: elimCells,
      });
      if (!botPath || botPath.length === 0) {
        return { intent: null, nextState: stateRng };
      }
      const pathCells = getPathCellKeys(botPath);
      const hasHazardOnPath = state.marks.some(
        (m) => m.type !== 'portal' && pathCells.has(coordKey(m.pos))
      );
      if (!hasHazardOnPath) {
        return { intent: null, nextState: stateRng };
      }
      return { intent: { type: 'draw' }, nextState: stateRng };
    }

    if (pen.id === 'hoa_ao') {
      const distWithWalls = bfsDistance(bot.pos, CENTER, state.edges, {
        blockedCells: elimCells,
      });
      const distNoWalls = bfsDistance(bot.pos, CENTER, [], {
        blockedCells: elimCells,
      });
      if (distNoWalls >= distWithWalls) {
        return { intent: null, nextState: stateRng };
      }
      return { intent: { type: 'draw' }, nextState: stateRng };
    }

    if (pen.id === 'da_quang' || pen.id === 'den_pin') {
      if (!state.marks.some((m) => m.hidden)) {
        return { intent: null, nextState: stateRng };
      }
      return { intent: { type: 'draw' }, nextState: stateRng };
    }

    if (pen.id === 'giai_an') {
      const hasDebuff =
        (bot.gluedTurns > 0 && !bot.gluedJustApplied) ||
        (bot.sealedTurns > 0 && !bot.sealedJustApplied) ||
        (bot.silencedTurns && bot.silencedTurns > 0 && !bot.silencedJustApplied) ||
        (bot.stunnedTurns && bot.stunnedTurns > 0 && !bot.stunnedJustApplied) ||
        (bot.drawOnlyTurns && bot.drawOnlyTurns > 0 && !bot.drawOnlyJustApplied) ||
        isAnchored;
      if (!hasDebuff) {
        return { intent: null, nextState: stateRng };
      }
      return { intent: { type: 'draw' }, nextState: stateRng };
    }

    if (pen.id === 'dong_ho_cat') {
      const hasOwn =
        state.edges.some((e) => e.ownerId === bot.id) ||
        state.marks.some((m) => m.ownerId === bot.id);
      if (!hasOwn) {
        return { intent: null, nextState: stateRng };
      }
      return { intent: { type: 'draw' }, nextState: stateRng };
    }

    if (pen.id === 'dai_tay') {
      const oppCount =
        state.edges.filter((e) => e.ownerId !== bot.id).length +
        state.marks.filter((m) => m.ownerId !== bot.id).length;
      const ownCount =
        state.edges.filter((e) => e.ownerId === bot.id).length +
        state.marks.filter((m) => m.ownerId === bot.id).length;
      if (oppCount <= ownCount) {
        return { intent: null, nextState: stateRng };
      }
      return { intent: { type: 'draw' }, nextState: stateRng };
    }

    return { intent: { type: 'draw' }, nextState: stateRng };
  }

  if (pen.targetType === 'player') {
    if (pen.id === 'but_xoa_tuong') {
      let bestTarget: PlayerState | null = null;
      let maxEdges = 0;
      for (const opp of state.players) {
        if (opp.eliminated || opp.id === bot.id) continue;
        const count = state.edges.filter((e) => e.ownerId === opp.id).length;
        if (count > maxEdges) {
          maxEdges = count;
          bestTarget = opp;
        }
      }
      if (!bestTarget) return { intent: null, nextState: stateRng };
      return { intent: { type: 'draw', targetPlayerId: bestTarget.id }, nextState: stateRng };
    }

    if (pen.id === 'mat_do') {
      const opp = state.players.find(
        (p) => !p.eliminated && p.id !== bot.id && p.currentPen !== 'chi' && p.currentPen !== 'mat_do'
      );
      if (!opp) return { intent: null, nextState: stateRng };
      return { intent: { type: 'draw', targetPlayerId: opp.id }, nextState: stateRng };
    }

    if (!leader) return { intent: null, nextState: stateRng };
    const botBfs = bfsDistance(bot.pos, CENTER, state.edges, { blockedCells: elimCells });
    const botDist = Number.isFinite(botBfs) ? botBfs : manhattan(bot.pos, CENTER);

    if (pen.id === 'hoan_vi') {
      if (isAnchored) return { intent: null, nextState: stateRng };
      if (manhattan(bot.pos, leader.pos) > pen.range) {
        return { intent: null, nextState: stateRng };
      }
      // Anti-kingmaker: only swap if gaining >= 2 steps (or leader is <= 2 steps away)
      // and in 3P/4P avoid swapping into a position still behind a 3rd party.
      const netGain = botDist - leaderDist;
      if (netGain < 2 && !(leaderDist <= 2 && netGain >= 1)) {
        return { intent: null, nextState: stateRng };
      }
      if (activeCount >= 3 && leaderDist > 3 && secondBestDist <= leaderDist) {
        return { intent: null, nextState: stateRng };
      }
    } else if (pen.id === 'phong_an') {
      // Anti-kingmaker: only seal the leader if bot is in contention and not gifting a 3rd party.
      if (botDist > leaderDist + 2 || leaderDist > 5) {
        return { intent: null, nextState: stateRng };
      }
      if (activeCount >= 3 && secondBestDist < botDist) {
        return { intent: null, nextState: stateRng };
      }
    } else if (pen.id === 'neo_muc' || pen.id === 'xieng_xich' || pen.id === 'nam_cham') {
      if (manhattan(bot.pos, leader.pos) > pen.range) {
        const inRangeOpp = state.players.find(
          (p) => !p.eliminated && p.id !== bot.id && manhattan(bot.pos, p.pos) <= pen.range
        );
        if (!inRangeOpp) return { intent: null, nextState: stateRng };
        return { intent: { type: 'draw', targetPlayerId: inRangeOpp.id }, nextState: stateRng };
      }
    }
    return { intent: { type: 'draw', targetPlayerId: leader.id }, nextState: stateRng };
  }

  if (pen.targetType === 'player_and_action') {
    if (!leader) return { intent: null, nextState: stateRng };
    return {
      intent: { type: 'draw', targetPlayerId: leader.id, predictedAction: 'move' },
      nextState: stateRng,
    };
  }

  if (pen.targetType === 'edge_path') {
    const startEdge = ALL_DIRECTIONS.map((d) => normalizeEdge(bot.pos, d)).find(
      (e): e is EdgeCoord => e !== null && isEdgeInBounds(e)
    );
    if (!startEdge) return { intent: null, nextState: stateRng };
    const pathEdges: EdgeCoord[] = [startEdge];
    const stepDir: Direction = startEdge.orientation === 'h' ? 'right' : 'down';
    for (let i = 1; i < 4; i++) {
      const next: EdgeCoord =
        startEdge.orientation === 'h'
          ? { x: startEdge.x + i, y: startEdge.y, orientation: 'h' }
          : { x: startEdge.x, y: startEdge.y + i, orientation: 'v' };
      if (!isEdgeInBounds(next)) break;
      pathEdges.push(next);
    }
    if (pathEdges.length === 0) return { intent: null, nextState: stateRng };
    const candidateEdges: EdgeMark[] = [
      ...state.edges.filter((ex) => !pathEdges.some((g) => edgesEqual(ex, g))),
      ...pathEdges.map((g, idx) => ({
        id: `bot_tuong_${idx}`,
        x: g.x,
        y: g.y,
        orientation: g.orientation,
        ownerId: bot.id,
        ownerSeat: bot.seatIndex,
        remainingTurns: pen.duration,
        maxTurns: pen.duration,
      })),
    ];
    if (
      isPermanentDuration(pen.duration) &&
      !checkPermanentExitLaw(candidateEdges, state.players, state.removedCells)
    ) {
      return { intent: null, nextState: stateRng };
    }
    void stepDir;
    return { intent: { type: 'draw', customEdges: pathEdges }, nextState: stateRng };
  }

  if (pen.targetType === 'direction') {
    if (pen.id === 'loc_xoay') {
      if (state.marks.length === 0) return { intent: null, nextState: stateRng };
      return { intent: { type: 'draw', direction: 'right' }, nextState: stateRng };
    }
    if (isAnchored) return { intent: null, nextState: stateRng };
    const currentBotDist = bfsDistance(bot.pos, CENTER, state.edges, {
      ignoreWalls: isPhasing,
      blockedCells: elimCells,
    });
    let bestDir: Direction | null = null;
    let bestDist = Infinity;
    let bestManhattan = Infinity;

    for (const dir of ALL_DIRECTIONS) {
      let dest = { ...bot.pos };
      if (pen.id === 'xuyen_giay') {
        const next = stepInDirection(bot.pos, dir, 1);
        if (
          !isInBounds(next) ||
          (state.removedCells ?? []).some((rc) => coordsEqual(rc, next)) ||
          isCellOccupiedByOther(state.players, next, bot.id, true)
        ) {
          continue;
        }
        dest = next;
      } else if (pen.id === 'chi_kim') {
        // Step 1 in dir, next turn recoil 2 in opposite dir (so pick dir whose opposite approaches CENTER)
        const next = stepInDirection(bot.pos, dir, 1);
        if (
          !isInBounds(next) ||
          (state.removedCells ?? []).some((rc) => coordsEqual(rc, next)) ||
          isEdgeBlocked(state.edges, bot.pos, dir) ||
          isCellOccupiedByOther(state.players, next, bot.id, true)
        ) {
          continue;
        }
        const opp = dir === 'up' ? 'down' : dir === 'down' ? 'up' : dir === 'left' ? 'right' : 'left';
        const recoilDest = stepInDirection(next, opp, 2);
        dest = isInBounds(recoilDest) ? recoilDest : next;
      } else {
        // buoc_nhay
        for (let i = 1; i <= 2; i++) {
          const next = stepInDirection(dest, dir, 1);
          if (!isInBounds(next) || coordsEqual(next, CENTER)) break;
          if (isEdgeBlocked(state.edges, dest, dir) && !isPhasing) break;
          if (isCellOccupiedByOther(state.players, next, bot.id, false)) break;
          dest = next;
        }
        if (coordsEqual(dest, bot.pos)) continue;
      }

      const d = bfsDistance(dest, CENTER, state.edges, {
        ignoreWalls: isPhasing,
        blockedCells: elimCells,
      });
      const m = manhattan(dest, CENTER);
      if (d < bestDist || (d === bestDist && m < bestManhattan)) {
        bestDist = d;
        bestManhattan = m;
        bestDir = dir;
      }
    }

    if (!bestDir || bestDist >= currentBotDist) {
      return { intent: null, nextState: stateRng };
    }
    return {
      intent: {
        type: 'draw',
        direction: bestDir,
      },
      nextState: stateRng,
    };
  }

  // Multi-edge Wall pens (muc, than, rao_tre)
  if (pen.targetType === 'edge_and_direction' || pen.id === 'ke') {
    const candidates = getValidEdgesInRange(bot.pos, pen.range);
    if (candidates.length === 0) return { intent: null, nextState: stateRng };

    const botDistBefore = bfsDistance(bot.pos, CENTER, state.edges, {
      blockedCells: elimCells,
    });
    const leaderPath = leader
      ? findShortestPath(leader.pos, CENTER, state.edges, { blockedCells: elimCells })
      : null;
    const leaderPathEdges = leader ? getPathEdgeKeys(leader.pos, leaderPath) : new Set<string>();
    const targetRef = leaderPath && leaderPath.length > 0 ? leaderPath[0] : CENTER;
    const firstDir =
      leader && leaderPath && leaderPath.length > 0
        ? directionBetween(leader.pos, leaderPath[0])
        : null;
    const directBlockEdge =
      leader && firstDir ? normalizeEdge(leader.pos, firstDir) : null;

    interface MultiEdgeCandidate {
      origin: EdgeCoord;
      dir: Direction;
      generated: EdgeCoord[];
      heuristic: number;
      hitsOnPath: number;
    }

    const combos: MultiEdgeCandidate[] = [];
    for (const e of candidates) {
      const dirs: readonly Direction[] =
        pen.id === 'ke'
          ? (['right'] as const)
          : pen.id === 'muc'
            ? e.orientation === 'h'
              ? (['left', 'right'] as const)
              : (['up', 'down'] as const)
            : ALL_DIRECTIONS;

      for (const dir of dirs) {
        const generated =
          pen.id === 'ke'
            ? getKeEdges(e, dir).slice(0, 8)
            : pen.id === 'muc'
              ? getMucEdges(e, dir)
              : getThanEdges(e, dir);
        if (!generated.every(isEdgeInBounds)) continue;

        let hitsOnPath = 0;
        let hitsDirect = 0;
        let minDist = Infinity;
        for (const g of generated) {
          if (leaderPathEdges.has(edgeKey(g))) hitsOnPath++;
          if (directBlockEdge && edgesEqual(g, directBlockEdge)) hitsDirect = 1;
          const [c1, c2] = getEdgeAdjacentCells(g);
          const d = Math.min(manhattan(c1, targetRef), manhattan(c2, targetRef));
          if (d < minDist) minDist = d;
        }
        const heuristic = hitsDirect * 100 + hitsOnPath * 20 - minDist;
        combos.push({ origin: e, dir, generated, heuristic, hitsOnPath });
      }
    }

    if (combos.length === 0) return { intent: null, nextState: stateRng };
    combos.sort((a, b) => b.heuristic - a.heuristic);

    let bestChoice: { origin: EdgeCoord; dir: Direction; score: number; leaderGain: number; hitsOnPath: number } | null = null;
    let validChecked = 0;
    const maxValidToScore = 6;

    for (const combo of combos) {
      const tempEdges: EdgeMark[] = [
        ...state.edges.filter((existing) => !combo.generated.some((g) => edgesEqual(existing, g))),
        ...combo.generated.map((g, idx) => ({
          id: `bot_sim_edge_${idx}`,
          x: g.x,
          y: g.y,
          orientation: g.orientation,
          ownerId: bot.id,
          ownerSeat: bot.seatIndex,
          remainingTurns: pen.duration,
          maxTurns: pen.duration,
        })),
      ];
      if (
        isPermanentDuration(pen.duration) &&
        !checkPermanentExitLaw(tempEdges, state.players, state.removedCells)
      ) {
        continue;
      }

      const leaderDistAfter = leader
        ? bfsDistance(leader.pos, CENTER, tempEdges, { blockedCells: elimCells })
        : 0;
      const leaderGain = leader ? leaderDistAfter - leaderDist : 0;
      const botDistAfter = bfsDistance(bot.pos, CENTER, tempEdges, { blockedCells: elimCells });
      const botLoss = botDistAfter - botDistBefore;
      const score = leaderGain * 10 - botLoss * 5 + combo.hitsOnPath * 2;

      if (!bestChoice || score > bestChoice.score) {
        bestChoice = {
          origin: combo.origin,
          dir: combo.dir,
          score,
          leaderGain,
          hitsOnPath: combo.hitsOnPath,
        };
      }

      validChecked++;
      if (validChecked >= maxValidToScore) break;
    }

    if (!bestChoice) return { intent: null, nextState: stateRng };
    if (leader && bestChoice.leaderGain <= 0 && bestChoice.hitsOnPath === 0) {
      return { intent: null, nextState: stateRng };
    }

    return {
      intent: {
        type: 'draw',
        targetEdge: bestChoice.origin,
        direction: bestChoice.dir,
      },
      nextState: stateRng,
    };
  }

  // Single Edge pens (chi, ke, but_bi, but_go, but_sat, cua_cat)
  if (pen.targetType === 'edge') {
    if (pen.id === 'cua_cat') {
      const oppEdges = state.edges.filter(
        (e) => e.ownerId !== bot.id && edgeDistanceFromCell(bot.pos, e) <= pen.range
      );
      if (oppEdges.length === 0) return { intent: null, nextState: stateRng };
      const botPathNoWalls = findShortestPath(bot.pos, CENTER, [], { blockedCells: elimCells });
      const idealEdges = getPathEdgeKeys(bot.pos, botPathNoWalls);
      const blocking = oppEdges.find((e) => idealEdges.has(edgeKey(e))) ?? oppEdges[0];
      return {
        intent: {
          type: 'draw',
          targetEdge: { x: blocking.x, y: blocking.y, orientation: blocking.orientation },
        },
        nextState: stateRng,
      };
    }

    const candidates = getValidEdgesInRange(bot.pos, pen.range);
    if (candidates.length === 0) return { intent: null, nextState: stateRng };

    if (leader) {
      const leaderPath = findShortestPath(leader.pos, CENTER, state.edges, {
        blockedCells: elimCells,
      });
      const targetRef = leaderPath && leaderPath.length > 0 ? leaderPath[0] : CENTER;
      const firstDir =
        leaderPath && leaderPath.length > 0 ? directionBetween(leader.pos, leaderPath[0]) : null;
      const directBlockEdge = firstDir ? normalizeEdge(leader.pos, firstDir) : null;

      const scoreEdge = (e: EdgeCoord): number => {
        if (directBlockEdge && edgesEqual(e, directBlockEdge)) return -100;
        const [c1, c2] = getEdgeAdjacentCells(e);
        return Math.min(manhattan(c1, targetRef), manhattan(c2, targetRef));
      };

      candidates.sort((a, b) => scoreEdge(a) - scoreEdge(b));
      // Slight randomization among top 2 for rusher, exact best for blocker/leader_hunter
      if (archetype === 'rusher' && candidates.length > 1) {
        const topN = Math.min(2, candidates.length);
        const res = nextInt(stateRng, topN);
        stateRng = res.nextState;
        const picked = candidates[res.value];
        candidates[res.value] = candidates[0];
        candidates[0] = picked;
      }
    } else {
      const res = nextInt(stateRng, candidates.length);
      stateRng = res.nextState;
      const picked = candidates[res.value];
      candidates[res.value] = candidates[0];
      candidates[0] = picked;
    }

    let chosenEdge: EdgeCoord | null = null;
    for (const e of candidates) {
      const tempEdges: EdgeMark[] = [
        ...state.edges.filter((existing) => !edgesEqual(existing, e)),
        {
          id: 'bot_sim_edge',
          x: e.x,
          y: e.y,
          orientation: e.orientation,
          ownerId: bot.id,
          ownerSeat: bot.seatIndex,
          remainingTurns: pen.duration,
          maxTurns: pen.duration,
        },
      ];
      if (
        !isPermanentDuration(pen.duration) ||
        checkPermanentExitLaw(tempEdges, state.players, state.removedCells)
      ) {
        chosenEdge = e;
        break;
      }
    }
    if (!chosenEdge) return { intent: null, nextState: stateRng };

    return { intent: { type: 'draw', targetEdge: chosenEdge }, nextState: stateRng };
  }

  // Cell or Cell + Direction
  const allowCenter = pen.markType ? !isForbiddenOnCenter(pen.markType) : true;
  const rawCandidates = getValidCellsInRange(bot.pos, pen.range, allowCenter);
  const isTrapPlacement =
    (pen.markType && TRAP_MARK_TYPES.has(pen.markType)) || pen.id === 'bang' || pen.id === 'muc_tran';
  const candidates = isTrapPlacement
    ? rawCandidates.filter((c) => canPlaceTrapAt(state, c))
    : rawCandidates;
  if (candidates.length === 0) return { intent: null, nextState: stateRng };

  if (pen.id === 'cau_vong') {
    if (isAnchored) return { intent: null, nextState: stateRng };
    const free = candidates.filter(
      (c) => !coordsEqual(c, CENTER) && !state.players.some((p) => coordsEqual(p.pos, c))
    );
    if (free.length === 0) return { intent: null, nextState: stateRng };
    free.sort((a, b) => manhattan(a, CENTER) - manhattan(b, CENTER));
    return { intent: { type: 'draw', targetCell: free[0] }, nextState: stateRng };
  }

  if (pen.id === 'thien_thach') {
    const valid = candidates.filter((c) => !coordsEqual(c, CENTER));
    if (valid.length === 0) return { intent: null, nextState: stateRng };
    const ref = leader ? leader.pos : CENTER;
    valid.sort((a, b) => manhattan(a, ref) - manhattan(b, ref));
    return { intent: { type: 'draw', targetCell: valid[0] }, nextState: stateRng };
  }

  if (pen.id === 'compa') {
    const ref = leader ? leader.pos : CENTER;
    const sorted = [...candidates].sort((a, b) => manhattan(a, ref) - manhattan(b, ref));
    const targetCell = sorted[0];
    if (!targetCell) return { intent: null, nextState: stateRng };
    for (const openDir of ALL_DIRECTIONS) {
      const edges = getCompaEdges(targetCell, openDir);
      if (edges.length === 0) continue;
      const tempEdges: EdgeMark[] = [
        ...state.edges.filter((ex) => !edges.some((g) => edgesEqual(ex, g))),
        ...edges.map((g, idx) => ({
          id: `bot_compa_${idx}`,
          x: g.x,
          y: g.y,
          orientation: g.orientation,
          ownerId: bot.id,
          ownerSeat: bot.seatIndex,
          remainingTurns: pen.duration,
          maxTurns: pen.duration,
        })),
      ];
      if (
        !isPermanentDuration(pen.duration) ||
        checkPermanentExitLaw(tempEdges, state.players, state.removedCells)
      ) {
        return {
          intent: { type: 'draw', targetCell, direction: openDir },
          nextState: stateRng,
        };
      }
    }
    return { intent: null, nextState: stateRng };
  }

  if (pen.id === 'phan') {
    const ref = leader ? leader.pos : CENTER;
    const sorted = [...candidates].sort((a, b) => manhattan(a, ref) - manhattan(b, ref));
    const targetCell = sorted[0];
    if (!targetCell) return { intent: null, nextState: stateRng };
    for (const dir of ['right', 'down'] as const) {
      const edges = getPhanEdges(targetCell, dir);
      if (edges.length === 0) continue;
      const tempEdges: EdgeMark[] = [
        ...state.edges.filter((ex) => !edges.some((g) => edgesEqual(ex, g))),
        ...edges.map((g, idx) => ({
          id: `bot_phan_${idx}`,
          x: g.x,
          y: g.y,
          orientation: g.orientation,
          ownerId: bot.id,
          ownerSeat: bot.seatIndex,
          remainingTurns: pen.duration,
          maxTurns: pen.duration,
        })),
      ];
      if (
        !isPermanentDuration(pen.duration) ||
        checkPermanentExitLaw(tempEdges, state.players, state.removedCells)
      ) {
        return {
          intent: { type: 'draw', targetCell, direction: dir },
          nextState: stateRng,
        };
      }
    }
    return { intent: null, nextState: stateRng };
  }

  if (pen.id === 'gio_thoi') {
    const targetMark = state.marks.find((m) => manhattan(bot.pos, m.pos) <= pen.range);
    if (!targetMark) return { intent: null, nextState: stateRng };
    const dirRes = nextInt(stateRng, ALL_DIRECTIONS.length);
    stateRng = dirRes.nextState;
    return {
      intent: {
        type: 'draw',
        targetCell: { ...targetMark.pos },
        direction: ALL_DIRECTIONS[dirRes.value],
      },
      nextState: stateRng,
    };
  }

  if (pen.id === 'muc_tran') {
    const targetCell = leader && !coordsEqual(leader.pos, CENTER) ? leader.pos : { x: 4, y: 3 };
    return {
      intent: { type: 'draw', targetCell, direction: 'right' },
      nextState: stateRng,
    };
  }

  if (pen.id === 'mui_ten') {
    const botPath = findShortestPath(bot.pos, CENTER, state.edges, {
      ignoreWalls: isPhasing,
      blockedCells: elimCells,
    });
    if (botPath && botPath.length >= 2) {
      const cell = botPath[0];
      const pushDir = directionBetween(cell, botPath[1]) ?? 'right';
      return {
        intent: { type: 'draw', targetCell: cell, direction: pushDir },
        nextState: stateRng,
      };
    }
    return { intent: null, nextState: stateRng };
  }

  if (pen.id === 'cong') {
    const botDist = bfsDistance(bot.pos, CENTER, state.edges, {
      ignoreWalls: isPhasing,
      blockedCells: elimCells,
    });
    const freeCells = candidates.filter(
      (c) =>
        !coordsEqual(c, CENTER) &&
        !(state.removedCells ?? []).some((rc) => coordsEqual(rc, c)) &&
        !state.marks.some((m) => coordsEqual(m.pos, c)) &&
        !state.players.some((p) => !p.eliminated && coordsEqual(p.pos, c))
    );
    if (freeCells.length < 2) return { intent: null, nextState: stateRng };

    freeCells.sort((a, b) => manhattan(a, bot.pos) - manhattan(b, bot.pos));
    const cellA = freeCells[0];
    const farCells = freeCells
      .filter((c) => !coordsEqual(c, cellA))
      .sort((a, b) => manhattan(a, CENTER) - manhattan(b, CENTER));
    const cellB = farCells[0];
    if (!cellB) return { intent: null, nextState: stateRng };
    const bDist = bfsDistance(cellB, CENTER, state.edges, {
      ignoreWalls: isPhasing,
      blockedCells: elimCells,
    });
    if (bDist > botDist - 2) return { intent: null, nextState: stateRng };
    return {
      intent: { type: 'draw', targetCell: cellA, secondaryCell: cellB },
      nextState: stateRng,
    };
  }

  if (pen.id === 'sao_chep') {
    const srcMark = state.marks[0];
    if (!srcMark && state.edges.length === 0) return { intent: null, nextState: stateRng };
    const src = srcMark ? srcMark.pos : getEdgeAdjacentCells(state.edges[0])[0];
    const dst = leader ? leader.pos : CENTER;
    return {
      intent: { type: 'draw', targetCell: src, secondaryCell: dst },
      nextState: stateRng,
    };
  }

  if (pen.id === 'but_gay') {
    if (isAnchored) return { intent: null, nextState: stateRng };
    const diags: Coord[] = [
      { x: bot.pos.x - 1, y: bot.pos.y - 1 },
      { x: bot.pos.x + 1, y: bot.pos.y - 1 },
      { x: bot.pos.x - 1, y: bot.pos.y + 1 },
      { x: bot.pos.x + 1, y: bot.pos.y + 1 },
    ].filter(
      (c) =>
        isInBounds(c) &&
        !coordsEqual(c, CENTER) &&
        !(state.removedCells ?? []).some((rc) => coordsEqual(rc, c)) &&
        !isCellOccupiedByOther(state.players, c, bot.id, true)
    );
    if (diags.length === 0) return { intent: null, nextState: stateRng };
    diags.sort((a, b) => manhattan(a, CENTER) - manhattan(b, CENTER));
    return { intent: { type: 'draw', targetCell: diags[0] }, nextState: stateRng };
  }

  if (pen.id === 'cam_ung') {
    const trap = state.marks.find((m) => m.type !== 'portal' && m.type !== 'rainbow_beacon');
    if (!trap) return { intent: null, nextState: stateRng };
    return { intent: { type: 'draw', targetCell: { ...trap.pos } }, nextState: stateRng };
  }

  if (pen.id === 'ma_luong') {
    const valid = candidates.filter(
      (c) =>
        !coordsEqual(c, CENTER) &&
        !(state.removedCells ?? []).some((rc) => coordsEqual(rc, c)) &&
        !state.players.some((p) => !p.eliminated && coordsEqual(p.pos, c))
    );
    if (valid.length === 0) return { intent: null, nextState: stateRng };
    const ref = leader ? leader.pos : CENTER;
    valid.sort((a, b) => manhattan(a, ref) - manhattan(b, ref));
    return { intent: { type: 'draw', targetCell: valid[0] }, nextState: stateRng };
  }

  if (pen.id === 'tay' || pen.id === 'gom') {
    const botPath = findShortestPath(bot.pos, CENTER, state.edges, {
      ignoreWalls: isPhasing,
      blockedCells: elimCells,
    });
    const botPathNoWalls = findShortestPath(bot.pos, CENTER, [], {
      blockedCells: elimCells,
    });
    const botPathCells = getPathCellKeys(botPath);
    const botIdealCells = getPathCellKeys(botPathNoWalls);
    const botIdealEdges = getPathEdgeKeys(bot.pos, botPathNoWalls);
    for (const key of getPathEdgeKeys(bot.pos, botPath)) {
      botIdealEdges.add(key);
    }

    if (pen.id === 'tay') {
      let bestCenter: Coord | null = null;
      let bestScore = 0;

      for (const center of candidates) {
        let score = 0;
        for (const e of state.edges) {
          if (!edgeTouches3x3(e, center)) continue;
          if (e.ownerId !== bot.id) {
            if (botIdealEdges.has(edgeKey(e))) {
              score += 4;
            } else {
              const [c1, c2] = getEdgeAdjacentCells(e);
              if (
                botPathCells.has(coordKey(c1)) ||
                botPathCells.has(coordKey(c2)) ||
                botIdealCells.has(coordKey(c1)) ||
                botIdealCells.has(coordKey(c2))
              ) {
                score += 2;
              } else {
                score += 0.5;
              }
            }
          } else {
            score -= 2;
          }
        }
        for (const m of state.marks) {
          if (!cellIn3x3(m.pos, center)) continue;
          if (m.type !== 'portal' && botPathCells.has(coordKey(m.pos))) {
            score += 2.5;
          } else if (m.ownerId !== bot.id && m.type !== 'portal') {
            score += 0.5;
          } else if (m.ownerId === bot.id) {
            score -= 1;
          }
        }
        if (score > bestScore) {
          bestScore = score;
          bestCenter = center;
        }
      }

      if (!bestCenter || bestScore <= 0) return { intent: null, nextState: stateRng };
      return { intent: { type: 'draw', targetCell: bestCenter }, nextState: stateRng };
    }

    // gom: push 3x3 marks & edges 1 step in dir
    let bestCenter: Coord | null = null;
    let bestDir: Direction | null = null;
    let bestScore = 0;

    for (const center of candidates) {
      const touchingEdges = state.edges.filter((e) => edgeTouches3x3(e, center));
      const innerMarks = state.marks.filter((m) => cellIn3x3(m.pos, center));
      if (touchingEdges.length === 0 && innerMarks.length === 0) continue;

      for (const dir of ALL_DIRECTIONS) {
        let score = 0;
        for (const e of touchingEdges) {
          const shifted = stepInDirection({ x: e.x, y: e.y }, dir, 1);
          const newEdge: EdgeCoord = { x: shifted.x, y: shifted.y, orientation: e.orientation };
          const wasOnPath = botIdealEdges.has(edgeKey(e));
          const landsOnPath = isEdgeInBounds(newEdge) && botIdealEdges.has(edgeKey(newEdge));

          if (e.ownerId !== bot.id) {
            if (wasOnPath && !landsOnPath) score += 4;
            else if (!wasOnPath && landsOnPath) score -= 2;
            else if (!isEdgeInBounds(newEdge)) score += 1;
          } else if (wasOnPath) {
            score += 1;
          } else {
            score -= 1;
          }
        }
        for (const m of innerMarks) {
          const newPos = stepInDirection(m.pos, dir, 1);
          const wasOnPath = botPathCells.has(coordKey(m.pos));
          const landsOnPath = isInBounds(newPos) && botPathCells.has(coordKey(newPos));
          if (m.type !== 'portal' && wasOnPath && !landsOnPath) {
            score += 2.5;
          } else if (m.type !== 'portal' && !wasOnPath && landsOnPath) {
            score -= 2;
          }
        }
        if (score > bestScore) {
          bestScore = score;
          bestCenter = center;
          bestDir = dir;
        }
      }
    }

    if (!bestCenter || !bestDir || bestScore <= 0) {
      return { intent: null, nextState: stateRng };
    }
    return {
      intent: { type: 'draw', targetCell: bestCenter, direction: bestDir },
      nextState: stateRng,
    };
  }

  let chosenCell = candidates[0];
  if (
    leader &&
    (pen.markType === 'glue' ||
      pen.markType === 'trap' ||
      pen.markType === 'ice' ||
      pen.markType === 'wax' ||
      pen.markType === 'sinkhole' ||
      pen.markType === 'mud' ||
      pen.markType === 'spike' ||
      pen.markType === 'quicksand' ||
      pen.markType === 'mine')
  ) {
    const leaderPath = findShortestPath(leader.pos, CENTER, state.edges, {
      blockedCells: elimCells,
    });
    const targetRef = leaderPath && leaderPath.length > 0 ? leaderPath[0] : CENTER;
    candidates.sort((a, b) => manhattan(a, targetRef) - manhattan(b, targetRef));
    const topN = archetype === 'leader_hunter' ? 1 : Math.min(3, candidates.length);
    const res = nextInt(stateRng, topN);
    stateRng = res.nextState;
    chosenCell = candidates[res.value];
  } else {
    const res = nextInt(stateRng, candidates.length);
    stateRng = res.nextState;
    chosenCell = candidates[res.value];
  }

  if (pen.targetType === 'cell_and_direction') {
    const dirRes = nextInt(stateRng, ALL_DIRECTIONS.length);
    stateRng = dirRes.nextState;
    return {
      intent: {
        type: 'draw',
        targetCell: chosenCell,
        direction: ALL_DIRECTIONS[dirRes.value],
      },
      nextState: stateRng,
    };
  }

  return { intent: { type: 'draw', targetCell: chosenCell }, nextState: stateRng };
}

export function chooseBotIntent(
  state: GameState,
  botId: PlayerId,
  rngState: number,
  archetypeOrDifficulty: BotArchetype | BotDifficulty = 'normal',
  difficultyArg?: BotDifficulty
): { intent: PlayerIntent; nextState: number } {
  const bot = state.players.find((p) => p.id === botId);
  if (!bot || bot.eliminated) {
    return { intent: { type: 'auto' }, nextState: rngState };
  }

  let difficulty: BotDifficulty = difficultyArg ?? 'normal';
  let archetype: BotArchetype = 'rusher';
  if (
    archetypeOrDifficulty === 'easy' ||
    archetypeOrDifficulty === 'normal' ||
    archetypeOrDifficulty === 'hard'
  ) {
    difficulty = archetypeOrDifficulty;
  } else {
    archetype = archetypeOrDifficulty;
  }

  let stateRng = rngState;
  const elimCells = getEliminatedPlayerCells(state.players, state.removedCells);
  const distToCenter = bfsDistance(bot.pos, CENTER, state.edges, {
    ignoreWalls: bot.phaseTurns > 0 && !bot.phaseJustApplied,
    blockedCells: elimCells,
  });

  if (bot.stunnedTurns && bot.stunnedTurns > 0 && !bot.stunnedJustApplied) {
    if (bot.currentPen === 'giai_an') {
      return { intent: { type: 'draw' }, nextState: stateRng };
    }
    return { intent: { type: 'move', direction: 'up' }, nextState: stateRng };
  }

  let leaderDistHard = Infinity;
  if (difficulty === 'hard') {
    const leaderRes = findLeaderOpponent(state, bot.id, stateRng);
    stateRng = leaderRes.nextState;
    leaderDistHard = leaderRes.info.leaderDist;
    const botDist = Number.isFinite(distToCenter) ? distToCenter : manhattan(bot.pos, CENTER);
    archetype = botDist <= 3 || botDist <= leaderDistHard ? 'rusher' : 'leader_hunter';
  }

  const cannotDraw =
    bot.currentPen !== 'giai_an' &&
    Boolean(bot.silencedTurns && bot.silencedTurns > 0 && !bot.silencedJustApplied);
  const cannotMove =
    (bot.gluedTurns > 0 && !bot.gluedJustApplied) ||
    (bot.sealedTurns > 0 && !bot.sealedJustApplied) ||
    Boolean(bot.drawOnlyTurns && bot.drawOnlyTurns > 0 && !bot.drawOnlyJustApplied);
  const isAnchoredHard = Boolean(bot.anchoredTurns && bot.anchoredTurns > 0 && !bot.anchoredJustApplied);

  if (!cannotMove && distToCenter <= 1) {
    const dirs = getShortestPathDirections(bot.pos, CENTER, state.edges, {
      ignoreWalls: bot.phaseTurns > 0 && !bot.phaseJustApplied,
      blockedCells: elimCells,
    });
    if (dirs.length > 0) {
      return { intent: { type: 'move', direction: dirs[0] }, nextState: stateRng };
    }
  }

  // Easy difficulty: 35% chance to take a casual valid move instead of optimal BFS
  if (!cannotMove && difficulty === 'easy') {
    const subRes = nextFloat(stateRng);
    stateRng = subRes.nextState;
    if (subRes.value < 0.35) {
      const validDirs = ALL_DIRECTIONS.filter((dir) => {
        const next = stepInDirection(bot.pos, dir, 1);
        return isInBounds(next) && !isEdgeBlocked(state.edges, bot.pos, dir);
      });
      if (validDirs.length > 0) {
        const pickRes = nextInt(stateRng, validDirs.length);
        return {
          intent: { type: 'move', direction: validDirs[pickRes.value] },
          nextState: pickRes.nextState,
        };
      }
    }
  }

  let drawProb = 0.38;
  const hasOppSetup = state.marks.some(
    (m) => m.ownerId !== bot.id && (m.type === 'rainbow_beacon' || m.type === 'meteor_zone')
  );
  if (cannotDraw) {
    drawProb = 0;
  } else if (difficulty === 'easy') {
    drawProb = 0.12;
  } else if (!cannotMove && distToCenter <= 1) {
    drawProb = 0;
  } else if (difficulty === 'hard' && bot.currentPen === 'giai_an' && (cannotMove || isAnchoredHard)) {
    drawProb = 1;
  } else if (
    difficulty === 'hard' &&
    hasOppSetup &&
    (bot.currentPen === 'tay' || bot.currentPen === 'gom' || bot.currentPen === 'dai_tay')
  ) {
    drawProb = 0.92;
  } else if (difficulty === 'hard' && leaderDistHard <= 2 && distToCenter > leaderDistHard) {
    drawProb = BLOCKER_PENS.has(bot.currentPen) || bot.currentPen === 'phong_an' || bot.currentPen === 'hoan_vi' ? 0.88 : 0.45;
  } else if (archetype === 'rusher') {
    drawProb = RUSHER_PENS.has(bot.currentPen) ? 0.63 : 0.34;
  } else if (archetype === 'blocker') {
    drawProb = BLOCKER_PENS.has(bot.currentPen) ? 0.49 : 0.36;
  } else if (archetype === 'leader_hunter') {
    if (bot.currentPen === 'phong_an' || bot.currentPen === 'hoan_vi') {
      drawProb = 0.85;
    } else {
      drawProb = RUSHER_PENS.has(bot.currentPen) ? 0.48 : 0.38;
    }
  }

  const rollRes = nextFloat(stateRng);
  stateRng = rollRes.nextState;
  const shouldDraw = cannotMove || rollRes.value < drawProb;

  if (shouldDraw) {
    const drawRes = chooseBotDrawIntent(state, bot, stateRng, archetype);
    stateRng = drawRes.nextState;
    if (drawRes.intent) {
      if (bot.canMoveAndDraw && !bot.canMoveAndDrawJustApplied && !cannotMove) {
        const moveDirs = getShortestPathDirections(bot.pos, CENTER, state.edges, {
          ignoreWalls: bot.phaseTurns > 0 && !bot.phaseJustApplied,
          blockedCells: elimCells,
        });
        if (moveDirs.length > 0) {
          drawRes.intent.secondaryMove = moveDirs[0];
        }
      }
      return { intent: drawRes.intent, nextState: stateRng };
    }
  }

  const dirs = getShortestPathDirections(bot.pos, CENTER, state.edges, {
    ignoreWalls: bot.phaseTurns > 0 && !bot.phaseJustApplied,
    blockedCells: elimCells,
  });
  if (dirs.length > 0) {
    const safeDirs =
      difficulty === 'hard'
        ? dirs.filter((d) => !isCellPublicHazard(state, bot, stepInDirection(bot.pos, d, 1)))
        : dirs;
    const pool = safeDirs.length > 0 ? safeDirs : dirs;
    const dirRes = nextInt(stateRng, pool.length);
    return {
      intent: { type: 'move', direction: pool[dirRes.value] },
      nextState: dirRes.nextState,
    };
  }

  for (const dir of ALL_DIRECTIONS) {
    const next = stepInDirection(bot.pos, dir, 1);
    if (isInBounds(next) && !isEdgeBlocked(state.edges, bot.pos, dir)) {
      return { intent: { type: 'move', direction: dir }, nextState: stateRng };
    }
  }

  return { intent: { type: 'move', direction: 'right' }, nextState: stateRng };
}

export function chooseBotTugOfWar(rngState: number): {
  choice: TugOfWarChoice;
  nextState: number;
} {
  const choices: TugOfWarChoice[] = ['circle', 'dot', 'line'];
  const res = nextInt(rngState, choices.length);
  return { choice: choices[res.value], nextState: res.nextState };
}
