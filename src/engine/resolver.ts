import { ECONOMY_CONFIG } from '../config/economy';
import {
  PENS,
  STARTER_DECK,
  STARTER_PEN,
  isValidDeck,
  type MarkType,
  type PenId,
} from '../config/pens';
import {
  ALL_DIRECTIONS,
  BOARD_SIZE,
  CENTER,
  bfsDistance,
  checkExitLaw,
  coordKey,
  coordsEqual,
  edgeDistanceFromCell,
  edgesEqual,
  edgesShareVertex,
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
import { nextFloat, nextInt, normalizeSeed, shuffleWithRng } from './prng';
import type {
  AffectedArea,
  BoardMark,
  Coord,
  CreateGamePlayerInput,
  Direction,
  DrawIntent,
  EdgeCoord,
  EdgeMark,
  GameState,
  LastTurnAction,
  MoveIntent,
  PlayerId,
  PlayerIntent,
  PlayerState,
  TugOfWarChoice,
  TurnEvent,
} from './types';

const STARTING_CORNERS: readonly Coord[] = [
  { x: 0, y: 0 }, // P0
  { x: 8, y: 8 }, // P1
  { x: 8, y: 0 }, // P2
  { x: 0, y: 8 }, // P3
];

export const TRAP_MARK_TYPES: ReadonlySet<MarkType> = new Set([
  'glue',
  'wax',
  'ice',
  'trap',
  'mud',
  'spike',
  'quicksand',
  'mine',
  'sinkhole',
  'steel_net',
  'clown_box',
  'taixiu',
  'red_zone',
  'green_zone',
  'black_zone',
  'arrow',
  'spring_pad',
]);

export function isPermanentDuration(duration: number): boolean {
  return !Number.isFinite(duration) || duration >= 999;
}

export function checkPermanentExitLaw(
  edges: readonly EdgeMark[],
  players: readonly PlayerState[],
  removedCells?: readonly Coord[]
): boolean {
  const permanentEdges = edges.filter((e) => isPermanentDuration(e.remainingTurns));
  if (permanentEdges.length === 0) return true;
  return checkExitLaw(permanentEdges, players, removedCells);
}

export function canPlaceTrapAt(
  state: Pick<GameState, 'players' | 'marks' | 'removedCells'>,
  pos: Coord
): boolean {
  if (!isInBounds(pos)) return false;
  if ((state.removedCells ?? []).some((c) => coordsEqual(c, pos))) return false;
  if (state.players.some((p) => !p.eliminated && coordsEqual(p.pos, pos))) return false;
  // Cannot place on a cell that already has a visible (revealed) mark/trap; stacking onto hidden traps is allowed
  if (state.marks.some((m) => coordsEqual(m.pos, pos) && !m.hidden)) return false;
  return true;
}

export function isForbiddenOnCenter(markType: MarkType): boolean {
  return (
    markType === 'portal' ||
    markType === 'rainbow_beacon' ||
    markType === 'meteor_zone' ||
    markType === 'void_dot'
  );
}

function isRemovedCell(state: GameState, pos: Coord): boolean {
  return (state.removedCells ?? []).some((c) => coordsEqual(c, pos));
}

function findRandomEmptyCell(state: GameState, excludeCenter = true): Coord | null {
  const candidates: Coord[] = [];
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      const c = { x, y };
      if (excludeCenter && coordsEqual(c, CENTER)) continue;
      if (isRemovedCell(state, c)) continue;
      if (state.marks.some((m) => coordsEqual(m.pos, c))) continue;
      if (state.players.some((p) => !p.eliminated && coordsEqual(p.pos, c))) continue;
      candidates.push(c);
    }
  }
  if (candidates.length === 0) return null;
  const res = nextInt(state.rngState, candidates.length);
  state.rngState = res.nextState;
  return candidates[res.value];
}

function pushPlayerToward(
  player: PlayerState,
  target: Coord,
  steps: number,
  state: GameState,
  events: TurnEvent[],
  reason: 'trap' | 'effect' | 'sinkhole' = 'effect'
): Coord {
  const blockedCells = getEliminatedPlayerCells(state.players, state.removedCells);
  const path = findShortestPath(player.pos, target, state.edges, { blockedCells });
  let dest = { ...player.pos };
  if (path && path.length > 0) {
    const maxSteps = Math.min(steps, path.length);
    for (let i = 0; i < maxSteps; i++) {
      const step = path[i];
      if (isOccupiedByOtherPlayer(state.players, step, player.id) || isRemovedCell(state, step)) {
        break;
      }
      dest = { ...step };
    }
  }
  if (!coordsEqual(player.pos, dest)) {
    const from = { ...player.pos };
    player.pos = dest;
    events.push({
      type: 'player_moved',
      playerId: player.id,
      from,
      to: { ...dest },
      reason,
    });
  }
  return dest;
}

function directionAwayFrom(from: Coord, target: Coord): Direction {
  const dx = target.x - from.x;
  const dy = target.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'down' : 'up';
}

const COL_LABELS = 'ABCDEFGHI';

/** Formats a board cell into chess-like coordinates (columns A-I for x=0..8, rows 1-9 for y=0..8). */
export function formatCellCoord(coord: Coord): string {
  const col = COL_LABELS[coord.x] ?? String(coord.x);
  return `${col}${coord.y + 1}`;
}

/** Formats an edge coordinate as its two adjacent cells (e.g. 'A1-B1' or 'A1-A2'). */
export function formatEdgeCoord(edge: EdgeCoord): string {
  const [c1, c2] = getEdgeAdjacentCells(edge);
  return `${formatCellCoord(c1)}-${formatCellCoord(c2)}`;
}

function get3x3Cells(center: Coord): Coord[] {
  const cells: Coord[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const c = { x: center.x + dx, y: center.y + dy };
      if (isInBounds(c)) cells.push(c);
    }
  }
  return cells;
}

export function getCompaEdges(cell: Coord, openDir: Direction = 'right'): EdgeCoord[] {
  const edges: EdgeCoord[] = [];
  for (const dir of ALL_DIRECTIONS) {
    if (dir === openDir) continue;
    const e = normalizeEdge(cell, dir);
    if (e) edges.push(e);
  }
  return edges;
}

export function getPhanEdges(cell: Coord, dir: Direction = 'right'): EdgeCoord[] {
  const flankDirs: readonly Direction[] =
    dir === 'up' || dir === 'down' ? ['left', 'right'] : ['up', 'down'];
  const edges: EdgeCoord[] = [];
  for (const d of flankDirs) {
    const e = normalizeEdge(cell, d);
    if (e) edges.push(e);
  }
  return edges;
}

export function getRaoTreEdges(origin: EdgeCoord, dir?: Direction): EdgeCoord[] {
  if (origin.orientation === 'h') {
    const dx = dir === 'left' ? -1 : 1;
    return [0, 1].map((i) => ({
      x: origin.x + i * dx,
      y: origin.y,
      orientation: 'h',
    }));
  }
  const dy = dir === 'up' ? -1 : 1;
  return [0, 1].map((i) => ({
    x: origin.x,
    y: origin.y + i * dy,
    orientation: 'v',
  }));
}

export function getMucTranCells(
  target: Coord,
  dir: Direction = 'right',
  players: readonly PlayerState[] = []
): Coord[] {
  const isCol = dir === 'up' || dir === 'down';
  const cells: Coord[] = [];
  for (let i = 0; i < BOARD_SIZE; i++) {
    const c: Coord = isCol ? { x: target.x, y: i } : { x: i, y: target.y };
    if (coordsEqual(c, CENTER)) continue;
    if (players.some((p) => !p.eliminated && coordsEqual(p.pos, c))) continue;
    cells.push(c);
  }
  return cells;
}

/** Computes the cells and edges affected by a draw intent for board highlighting & log formatting. */
export function getDrawAffectedArea(
  penId: PenId,
  originPos: Coord,
  intent: DrawIntent,
  resolvedEndPos?: Coord,
  targetPlayerPos?: Coord,
  portalCells?: Coord[]
): AffectedArea {
  switch (penId) {
    case 'chi':
    case 'but_sat':
    case 'cua_cat': {
      const edge = intent.targetEdge;
      if (edge && isEdgeInBounds(edge)) {
        return { cells: [], edges: [{ ...edge }], coordLabel: formatEdgeCoord(edge) };
      }
      return { cells: [], edges: [] };
    }
    case 'ke': {
      const origin = intent.targetEdge;
      if (origin && isEdgeInBounds(origin)) {
        const edges = getKeEdges(origin, intent.direction).filter(isEdgeInBounds);
        return { cells: [], edges, coordLabel: formatEdgeCoord(origin) };
      }
      return { cells: [], edges: [] };
    }
    case 'muc': {
      const origin = intent.targetEdge;
      if (origin && isEdgeInBounds(origin)) {
        const edges = getMucEdges(origin, intent.direction).filter(isEdgeInBounds);
        return { cells: [], edges, coordLabel: formatEdgeCoord(origin) };
      }
      return { cells: [], edges: [] };
    }
    case 'but_tuong': {
      const edges = (intent.customEdges ?? []).filter(isEdgeInBounds);
      return {
        cells: [],
        edges,
        coordLabel: edges.length > 0 ? formatEdgeCoord(edges[0]) : formatCellCoord(originPos),
      };
    }
    case 'but_neon': {
      const start = intent.targetCell;
      const dir = intent.direction ?? 'right';
      if (start && isInBounds(start)) {
        const cells: Coord[] = [];
        for (let i = 0; i < BOARD_SIZE; i++) {
          const c = stepInDirection(start, dir, i);
          if (!isInBounds(c)) break;
          cells.push(c);
        }
        return { cells, edges: [], coordLabel: formatCellCoord(start) };
      }
      return { cells: [], edges: [] };
    }
    case 'than': {
      const origin = intent.targetEdge;
      if (origin && isEdgeInBounds(origin)) {
        const edges = getThanEdges(origin, intent.direction ?? 'right').filter(isEdgeInBounds);
        return { cells: [], edges, coordLabel: formatEdgeCoord(origin) };
      }
      return { cells: [], edges: [] };
    }
    case 'phan': {
      const center = intent.targetCell;
      if (center && isInBounds(center)) {
        const edges = getPhanEdges(center, intent.direction ?? 'right');
        return { cells: [{ ...center }], edges, coordLabel: formatCellCoord(center) };
      }
      return { cells: [], edges: [] };
    }
    case 'compa': {
      const center = intent.targetCell;
      if (center && isInBounds(center)) {
        const edges = getCompaEdges(center, intent.direction ?? 'right');
        return { cells: [{ ...center }], edges, coordLabel: formatCellCoord(center) };
      }
      return { cells: [], edges: [] };
    }
    case 'tay':
    case 'gom':
    case 'thien_thach': {
      const center = intent.targetCell;
      if (center && isInBounds(center)) {
        return { cells: get3x3Cells(center), edges: [], coordLabel: formatCellCoord(center) };
      }
      return { cells: [], edges: [] };
    }
    case 'sao_chep': {
      const src = intent.targetCell;
      const dst = intent.secondaryCell;
      const cells: Coord[] = [];
      if (src && isInBounds(src)) cells.push(...get3x3Cells(src));
      if (dst && isInBounds(dst)) cells.push(...get3x3Cells(dst));
      return {
        cells,
        edges: [],
        coordLabel: src && dst ? `${formatCellCoord(src)}->${formatCellCoord(dst)}` : undefined,
      };
    }
    case 'keo':
    case 'sap':
    case 'bay':
    case 'mui_ten':
    case 'ho_muc':
    case 'luoi_thep':
    case 'bun_lay':
    case 'gai_nhon':
    case 'cat_lun':
    case 'min_muc':
    case 'cau_vong':
    case 'ma_luong':
    case 'but_he':
    case 'tai_xiu':
    case 'but_do':
    case 'but_xanh':
    case 'but_den':
    case 'cam_ung':
    case 'gio_thoi':
    case 'lo_xo':
    case 'tham_bay': {
      const target = intent.targetCell;
      if (target && isInBounds(target)) {
        return { cells: [{ ...target }], edges: [], coordLabel: formatCellCoord(target) };
      }
      return { cells: [], edges: [] };
    }
    case 'bang':
    case 'but_xoa': {
      const start = intent.targetCell;
      const dir = intent.direction ?? 'right';
      if (start && isInBounds(start)) {
        const cells: Coord[] = [];
        for (let i = 0; i < 3; i++) {
          const c = stepInDirection(start, dir, i);
          if (isInBounds(c)) cells.push(c);
        }
        return { cells, edges: [], coordLabel: formatCellCoord(start) };
      }
      return { cells: [], edges: [] };
    }
    case 'muc_tran': {
      const target = intent.targetCell;
      if (target && isInBounds(target)) {
        const cells = getMucTranCells(target, intent.direction ?? 'right');
        return { cells, edges: [], coordLabel: formatCellCoord(target) };
      }
      return { cells: [], edges: [] };
    }
    case 'cong': {
      if (portalCells && portalCells.length >= 2) {
        return {
          cells: portalCells.map((c) => ({ ...c })),
          edges: [],
          coordLabel: `${formatCellCoord(portalCells[0])}-${formatCellCoord(portalCells[1])}`,
        };
      }
      const far = intent.targetCell;
      if (far && isInBounds(far)) {
        return { cells: [{ ...far }], edges: [], coordLabel: formatCellCoord(far) };
      }
      return { cells: [], edges: [] };
    }
    case 'buoc_nhay':
    case 'but_gay':
    case 'xuyen_giay':
    case 'thuc_thoi':
    case 'chi_kim': {
      const end = resolvedEndPos ?? originPos;
      if (coordsEqual(originPos, end)) {
        return { cells: [{ ...originPos }], edges: [], coordLabel: formatCellCoord(originPos) };
      }
      return {
        cells: [{ ...originPos }, { ...end }],
        edges: [],
        coordLabel: `${formatCellCoord(originPos)}->${formatCellCoord(end)}`,
      };
    }
    case 'hoan_vi': {
      if (targetPlayerPos) {
        return {
          cells: [{ ...originPos }, { ...targetPlayerPos }],
          edges: [],
          coordLabel: `${formatCellCoord(originPos)}<->${formatCellCoord(targetPlayerPos)}`,
        };
      }
      return { cells: [{ ...originPos }], edges: [], coordLabel: formatCellCoord(originPos) };
    }
    case 'phong_an':
    case 'nghen_muc':
    case 'but_xoa_tuong':
    case 'mat_do':
    case 'neo_muc':
    case 'thay_boi':
    case 'tinh_ban': {
      if (targetPlayerPos) {
        return {
          cells: [{ ...targetPlayerPos }],
          edges: [],
          coordLabel: formatCellCoord(targetPlayerPos),
        };
      }
      return { cells: [], edges: [] };
    }
    case 'giay_can':
    case 'hoa_ao':
    case 'da_quang':
    case 'dong_ho_cat':
    case 'guong':
    case 'dai_tay':
    case 'gian_lan':
    case 'den_pin':
    case 'giai_an':
    case 'la_chan':
    case 'xieng_xich':
    case 'nam_cham':
    case 'hao_quang':
    case 'benh_dich':
    case 'si_vi':
    case 'loc_xoay':
    case 'thu_dien':
    case 're_muc':
      return { cells: [{ ...originPos }], edges: [], coordLabel: formatCellCoord(originPos) };
  }
}

export function matchHasBots(state: Pick<GameState, 'hasBots' | 'players'>): boolean {
  return typeof state.hasBots === 'boolean'
    ? state.hasBots
    : state.players.some((p) => p.isBot);
}

export function createGame(playersInput: CreateGamePlayerInput[], seed: number): GameState {
  if (playersInput.length < 2 || playersInput.length > 4) {
    throw new Error(`ViTrace requires 2 to 4 players, got ${playersInput.length}`);
  }

  const normalized = normalizeSeed(seed);
  const players: PlayerState[] = playersInput.map((input, idx) => {
    const corner = STARTING_CORNERS[idx];
    const deck = input.deck && isValidDeck(input.deck) ? [...input.deck] : [...STARTER_DECK];
    return {
      id: input.id,
      seatIndex: idx,
      name: input.name,
      isBot: Boolean(input.isBot),
      pos: { ...corner },
      startCorner: { ...corner },
      trail: [],
      deck,
      currentPen: STARTER_PEN,
      eliminated: false,
      consecutiveAfk: 0,
      gluedTurns: 0,
      sealedTurns: 0,
      immuneTurns: 0,
      phaseTurns: 0,
    };
  });

  return {
    seed: normalized,
    rngState: normalized,
    turn: 1,
    status: 'playing',
    hasBots: players.some((p) => p.isBot),
    players,
    marks: [],
    edges: [],
    winnerId: null,
    winReason: null,
    lastTurnEvents: [],
    lastTurnActions: {},
  };
}

export function drawNextPen(
  deck: readonly PenId[],
  usedPen: PenId,
  rngState: number
): { nextPen: PenId; nextState: number } {
  const candidates = deck.filter((id) => id !== usedPen);
  if (candidates.length === 0) {
    return { nextPen: usedPen, nextState: rngState };
  }

  let totalWeight = 0;
  for (const id of candidates) {
    totalWeight += PENS[id].weight;
  }

  const { value, nextState } = nextFloat(rngState);
  let roll = value * totalWeight;
  for (const id of candidates) {
    roll -= PENS[id].weight;
    if (roll <= 0) {
      return { nextPen: id, nextState };
    }
  }
  return { nextPen: candidates[candidates.length - 1], nextState };
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    players: state.players.map((p) => ({
      ...p,
      pos: { ...p.pos },
      startCorner: { ...p.startCorner },
      trail: (p.trail ?? []).map((c) => ({ ...c })),
      deck: [...p.deck],
    })),
    marks: state.marks.map((m) => ({
      ...m,
      pos: { ...m.pos },
    })),
    edges: (state.edges ?? []).map((e) => ({ ...e })),
    tugOfWar: state.tugOfWar
      ? {
          ...state.tugOfWar,
          contenders: [...state.tugOfWar.contenders],
          history: state.tugOfWar.history.map((h) => ({
            round: h.round,
            choices: { ...h.choices },
          })),
          ...(state.tugOfWar.lastRoundResult
            ? {
                lastRoundResult: {
                  ...state.tugOfWar.lastRoundResult,
                  choices: { ...state.tugOfWar.lastRoundResult.choices },
                  winners: [...state.tugOfWar.lastRoundResult.winners],
                },
              }
            : {}),
        }
      : undefined,
    lastTurnEvents: [],
    lastTurnActions: { ...(state.lastTurnActions ?? {}) },
  };
}

function findMarkAt(marks: readonly BoardMark[], pos: Coord): BoardMark | undefined {
  return marks.find((m) => coordsEqual(m.pos, pos));
}

function isOccupiedByOtherPlayer(
  players: readonly PlayerState[],
  pos: Coord,
  excludePlayerId?: PlayerId,
  allowCenterStack = false
): boolean {
  return players.some((p) => {
    if (p.id === excludePlayerId || !coordsEqual(p.pos, pos)) return false;
    if (allowCenterStack && !p.eliminated && coordsEqual(pos, CENTER)) return false;
    return true;
  });
}

function isPlayerImmune(player: PlayerState): boolean {
  const immuneActive = player.immuneTurns > 0 && !player.immuneJustApplied;
  const phaseActive = player.phaseTurns > 0 && !player.phaseJustApplied;
  return immuneActive || phaseActive;
}

function isPlayerPhasing(player: PlayerState): boolean {
  return player.phaseTurns > 0 && !player.phaseJustApplied;
}

function isPlayerMirrorActive(player: PlayerState): boolean {
  return Boolean(player.mirrorTurns && player.mirrorTurns > 0 && !player.mirrorJustApplied);
}

function isPlayerAnchored(player: PlayerState): boolean {
  return Boolean(player.anchoredTurns && player.anchoredTurns > 0 && !player.anchoredJustApplied);
}

const OPPOSITE_DIRECTION: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

function removeMarksAt(marks: BoardMark[], pos: Coord): BoardMark[] {
  return marks.filter((m) => !coordsEqual(m.pos, pos));
}

function removeEdgeAt(edges: EdgeMark[], edge: EdgeCoord): EdgeMark[] {
  return edges.filter((e) => !edgesEqual(e, edge));
}

function cleanupOrphanedPortals(
  state: GameState,
  events: TurnEvent[],
  by: PlayerId,
  ignorePairId?: string
): void {
  const counts = new Map<string, number>();
  for (const m of state.marks) {
    if (m.type === 'portal' && m.pairId) {
      counts.set(m.pairId, (counts.get(m.pairId) ?? 0) + 1);
    }
  }

  const kept: BoardMark[] = [];
  for (const m of state.marks) {
    if (
      m.type === 'portal' &&
      m.pairId &&
      m.pairId !== ignorePairId &&
      (counts.get(m.pairId) ?? 0) < 2
    ) {
      events.push({
        type: 'mark_erased',
        by,
        markId: m.id,
        pos: { ...m.pos },
        markType: m.type,
      });
    } else {
      kept.push(m);
    }
  }
  state.marks = kept;
}

function placeMark(
  state: GameState,
  events: TurnEvent[],
  by: PlayerId,
  pos: Coord,
  type: MarkType,
  duration: number,
  hidden: boolean,
  pairId?: string,
  direction?: Direction
): void {
  // Keep existing hidden traps so newly placed traps stack on top of hidden traps
  const overwrittenVisible = state.marks.filter((m) => coordsEqual(m.pos, pos) && !m.hidden);
  state.marks = state.marks.filter((m) => !(coordsEqual(m.pos, pos) && !m.hidden));
  for (const old of overwrittenVisible) {
    if (old.type === 'portal' && old.pairId && old.pairId !== pairId) {
      cleanupOrphanedPortals(state, events, by, pairId);
      break;
    }
  }
  const safeDuration = Number.isFinite(duration) ? duration : 999;
  const effectiveHidden = hidden && !(state.revealTurns && state.revealTurns > 0);
  const mark: BoardMark = {
    id: `m_${state.turn}_${by}_${pos.x}_${pos.y}_${state.marks.length}_${type}`,
    type,
    ownerId: by,
    pos: { ...pos },
    remainingTurns: safeDuration,
    maxTurns: safeDuration,
    hidden: effectiveHidden,
    ...(pairId ? { pairId } : {}),
    ...(direction ? { direction } : {}),
  };
  state.marks.push(mark);
  events.push({ type: 'mark_created', by, mark: { ...mark, pos: { ...mark.pos } } });
}

function placeEdge(
  state: GameState,
  events: TurnEvent[],
  player: PlayerState,
  coord: EdgeCoord,
  duration: number
): void {
  const safeDuration = Number.isFinite(duration) ? duration : 999;
  state.edges = removeEdgeAt(state.edges, coord);
  const edge: EdgeMark = {
    id: `e_${state.turn}_${player.id}_${coord.orientation}_${coord.x}_${coord.y}_${state.edges.length}`,
    x: coord.x,
    y: coord.y,
    orientation: coord.orientation,
    ownerId: player.id,
    ownerSeat: player.seatIndex,
    remainingTurns: safeDuration,
    maxTurns: safeDuration,
  };
  state.edges.push(edge);
  events.push({ type: 'edge_created', by: player.id, edge: { ...edge } });
}

export function getKeEdges(origin: EdgeCoord, _dir?: Direction): EdgeCoord[] {
  if (origin.orientation === 'h') {
    return Array.from({ length: BOARD_SIZE }, (_, x) => ({
      x,
      y: origin.y,
      orientation: 'h' as const,
    }));
  }
  return Array.from({ length: BOARD_SIZE }, (_, y) => ({
    x: origin.x,
    y,
    orientation: 'v' as const,
  }));
}

export function getMucEdges(origin: EdgeCoord, dir?: Direction): EdgeCoord[] {
  if (origin.orientation === 'h') {
    const dx = dir === 'left' ? -1 : 1;
    return [0, 1].map((i) => ({
      x: origin.x + i * dx,
      y: origin.y,
      orientation: 'h',
    }));
  }
  const dy = dir === 'up' ? -1 : 1;
  return [0, 1].map((i) => ({
    x: origin.x,
    y: origin.y + i * dy,
    orientation: 'v',
  }));
}

export function getThanEdges(origin: EdgeCoord, dir: Direction = 'right'): EdgeCoord[] {
  if (origin.orientation === 'h') {
    let second: EdgeCoord;
    switch (dir) {
      case 'right':
        second = { x: origin.x, y: origin.y + 1, orientation: 'v' };
        break;
      case 'left':
        second = { x: origin.x - 1, y: origin.y + 1, orientation: 'v' };
        break;
      case 'down':
        second = { x: origin.x, y: origin.y, orientation: 'v' };
        break;
      case 'up':
        second = { x: origin.x - 1, y: origin.y, orientation: 'v' };
        break;
    }
    return [origin, second];
  }

  let second: EdgeCoord;
  switch (dir) {
    case 'down':
      second = { x: origin.x + 1, y: origin.y, orientation: 'h' };
      break;
    case 'up':
      second = { x: origin.x + 1, y: origin.y - 1, orientation: 'h' };
      break;
    case 'right':
      second = { x: origin.x, y: origin.y, orientation: 'h' };
      break;
    case 'left':
      second = { x: origin.x, y: origin.y - 1, orientation: 'h' };
      break;
  }
  return [origin, second];
}

function edgeTouches3x3(edge: EdgeCoord, center: Coord): boolean {
  const [c1, c2] = getEdgeAdjacentCells(edge);
  const inBox = (c: Coord) =>
    Math.abs(c.x - center.x) <= 1 && Math.abs(c.y - center.y) <= 1;
  return inBox(c1) || inBox(c2);
}

const STATUS_FIRST_MARK_TYPES: ReadonlySet<MarkType> = new Set([
  'glue',
  'mud',
  'quicksand',
  'black_zone',
  'spike',
  'mine',
  'clown_box',
]);

function triggerLandingEffect(
  player: PlayerState,
  moveDir: Direction | null,
  state: GameState,
  events: TurnEvent[],
  depth = 0
): void {
  if (depth > 18) return;

  const startPos = { ...player.pos };
  const marksAtPos = state.marks.filter((m) => coordsEqual(m.pos, startPos));
  if (marksAtPos.length === 0) return;

  // Trigger in-place status traps before displacement traps so stacked hidden traps both take effect
  const orderedMarks = [...marksAtPos].sort((a, b) => {
    const aFirst = STATUS_FIRST_MARK_TYPES.has(a.type) ? 0 : 1;
    const bFirst = STATUS_FIRST_MARK_TYPES.has(b.type) ? 0 : 1;
    return aFirst - bFirst;
  });

  for (const mark of orderedMarks) {
    if (!state.marks.some((m) => m.id === mark.id)) continue;
    if (!coordsEqual(player.pos, startPos)) break;
    applySingleLandingMark(mark, player, moveDir, state, events, depth);
  }
}

function applySingleLandingMark(
  mark: BoardMark,
  player: PlayerState,
  moveDir: Direction | null,
  state: GameState,
  events: TurnEvent[],
  depth: number
): void {
  // Portal triggers regardless of surface immunity (only when activated)
  if (mark.type === 'portal' && mark.pairId) {
    if (mark.activatesInTurns && mark.activatesInTurns > 0) {
      return;
    }
    const partner = state.marks.find((m) => m.pairId === mark.pairId && m.id !== mark.id);
    if (partner) {
      if (
        isOccupiedByOtherPlayer(state.players, partner.pos, player.id) ||
        isRemovedCell(state, partner.pos)
      ) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...partner.pos },
          reason: 'portal_blocked',
        });
      } else {
        const from = { ...player.pos };
        player.pos = { ...partner.pos };
        events.push({
          type: 'player_moved',
          playerId: player.id,
          from,
          to: { ...player.pos },
          reason: 'portal',
        });
      }
    }
    return;
  }

  if (isPlayerImmune(player)) return;

  if (mark.type === 'glue') {
    mark.hidden = false;
    player.gluedTurns = Math.max(player.gluedTurns, 1);
    player.gluedJustApplied = true;
    events.push({
      type: 'glue_triggered',
      victimId: player.id,
      glueOwnerId: mark.ownerId,
      pos: { ...player.pos },
    });
    events.push({
      type: 'status_applied',
      by: mark.ownerId,
      targetId: player.id,
      status: 'glued',
      turns: 1,
    });
    return;
  }

  if (mark.type === 'mud' || mark.type === 'quicksand') {
    const pos = { ...player.pos };
    const ownerId = mark.ownerId;
    state.marks = state.marks.filter((m) => m.id !== mark.id);
    player.gluedTurns = Math.max(player.gluedTurns, 1);
    player.gluedJustApplied = true;
    events.push({
      type: 'glue_triggered',
      victimId: player.id,
      glueOwnerId: ownerId,
      pos,
    });
    events.push({
      type: 'status_applied',
      by: ownerId,
      targetId: player.id,
      status: 'glued',
      turns: 1,
    });
    return;
  }

  if (mark.type === 'spike' || mark.type === 'mine') {
    const trapPos = { ...player.pos };
    const trapOwnerId = mark.ownerId;
    state.marks = state.marks.filter((m) => m.id !== mark.id);

    let pushedTo = { ...player.pos };
    let pushed = false;
    if (moveDir) {
      const oppDir = OPPOSITE_DIRECTION[moveDir];
      const maxPush = mark.type === 'mine' ? 2 : 1;
      for (let step = 0; step < maxPush; step++) {
        const next = stepInDirection(pushedTo, oppDir, 1);
        if (
          isInBounds(next) &&
          (!isEdgeBlocked(state.edges, pushedTo, oppDir) || isPlayerPhasing(player)) &&
          !isOccupiedByOtherPlayer(state.players, next, player.id)
        ) {
          pushedTo = next;
          pushed = true;
        } else {
          break;
        }
      }
    }
    if (!pushed) {
      const eliminatedCells = getEliminatedPlayerCells(state.players);
      const pathToCorner = findShortestPath(player.pos, player.startCorner, state.edges, {
        blockedCells: eliminatedCells,
      });
      if (
        pathToCorner &&
        pathToCorner.length > 0 &&
        !isOccupiedByOtherPlayer(state.players, pathToCorner[0], player.id)
      ) {
        pushedTo = { ...pathToCorner[0] };
      }
    }

    if (!coordsEqual(player.pos, pushedTo)) {
      const from = { ...player.pos };
      player.pos = pushedTo;
      events.push({
        type: 'player_moved',
        playerId: player.id,
        from,
        to: { ...pushedTo },
        reason: 'trap',
      });
    }
    events.push({
      type: 'trap_triggered',
      victimId: player.id,
      trapOwnerId,
      trapPos,
      pushedTo: { ...pushedTo },
    });
    return;
  }

  if (mark.type === 'trap') {
    const trapPos = { ...player.pos };
    const trapOwnerId = mark.ownerId;
    state.marks = state.marks.filter((m) => m.id !== mark.id);

    const eliminatedCells = getEliminatedPlayerCells(state.players);
    const pathToCorner = findShortestPath(player.pos, player.startCorner, state.edges, {
      blockedCells: eliminatedCells,
    });

    let pushedTo = { ...player.pos };
    if (pathToCorner && pathToCorner.length > 0) {
      const maxSteps = Math.min(2, pathToCorner.length);
      for (let i = 0; i < maxSteps; i++) {
        const step = pathToCorner[i];
        if (isOccupiedByOtherPlayer(state.players, step, player.id)) {
          break;
        }
        pushedTo = { ...step };
      }
    }

    if (!coordsEqual(player.pos, pushedTo)) {
      const from = { ...player.pos };
      player.pos = pushedTo;
      events.push({
        type: 'player_moved',
        playerId: player.id,
        from,
        to: { ...pushedTo },
        reason: 'trap',
      });
    }
    events.push({
      type: 'trap_triggered',
      victimId: player.id,
      trapOwnerId,
      trapPos,
      pushedTo: { ...pushedTo },
    });
    return;
  }

  if (mark.type === 'ice' && moveDir) {
    let steps = 0;
    while (steps < 18) {
      const currentMark = findMarkAt(state.marks, player.pos);
      if (!currentMark || currentMark.type !== 'ice') {
        triggerLandingEffect(player, moveDir, state, events, depth + 1);
        break;
      }
      const next = stepInDirection(player.pos, moveDir, 1);
      if (
        !isInBounds(next) ||
        (isEdgeBlocked(state.edges, player.pos, moveDir) && !isPlayerPhasing(player)) ||
        isOccupiedByOtherPlayer(state.players, next, player.id, true)
      ) {
        break;
      }
      const from = { ...player.pos };
      player.pos = next;
      events.push({
        type: 'player_moved',
        playerId: player.id,
        from,
        to: { ...next },
        reason: 'ice',
      });
      steps++;
    }
    return;
  }

  if (mark.type === 'wax' && moveDir) {
    const next = stepInDirection(player.pos, moveDir, 1);
    if (
      isInBounds(next) &&
      (!isEdgeBlocked(state.edges, player.pos, moveDir) || isPlayerPhasing(player)) &&
      !isOccupiedByOtherPlayer(state.players, next, player.id, true)
    ) {
      const from = { ...player.pos };
      player.pos = next;
      events.push({
        type: 'player_moved',
        playerId: player.id,
        from,
        to: { ...next },
        reason: 'wax',
      });
      triggerLandingEffect(player, moveDir, state, events, depth + 1);
    }
    return;
  }

  if (mark.type === 'arrow' && mark.direction) {
    const pushDir = mark.direction;
    const next = stepInDirection(player.pos, pushDir, 1);
    if (
      isInBounds(next) &&
      (!isEdgeBlocked(state.edges, player.pos, pushDir) || isPlayerPhasing(player)) &&
      !isOccupiedByOtherPlayer(state.players, next, player.id, true)
    ) {
      const from = { ...player.pos };
      player.pos = next;
      events.push({
        type: 'player_moved',
        playerId: player.id,
        from,
        to: { ...next },
        reason: 'arrow',
      });
      triggerLandingEffect(player, pushDir, state, events, depth + 1);
    }
    return;
  }

  if (mark.type === 'sinkhole') {
    const pos = { ...player.pos };
    const ownerId = mark.ownerId;
    const respawn = findRandomEmptyCell(state, true);
    state.marks = state.marks.filter((m) => m.id !== mark.id);
    if (respawn) {
      state.marks.push({
        ...mark,
        pos: respawn,
        hidden: true,
      });
    }

    const returnedTo = pushPlayerToward(player, player.startCorner, 2, state, events, 'sinkhole');

    events.push({
      type: 'sinkhole_triggered',
      victimId: player.id,
      ownerId,
      pos,
      returnedTo,
    });
    return;
  }

  if (mark.type === 'steel_net') {
    const pos = { ...player.pos };
    const owner = state.players.find((p) => p.id === mark.ownerId && !p.eliminated);
    state.marks = state.marks.filter((m) => m.id !== mark.id);
    if (owner && owner.id !== player.id) {
      const dirToVictim = directionAwayFrom(owner.pos, pos);
      const candidates: Direction[] = [
        dirToVictim,
        ...ALL_DIRECTIONS.filter((d) => d !== dirToVictim),
      ];
      let dest: Coord | null = null;
      for (const d of candidates) {
        const c = stepInDirection(owner.pos, d, 1);
        if (
          isInBounds(c) &&
          !isRemovedCell(state, c) &&
          !isOccupiedByOtherPlayer(state.players, c, player.id)
        ) {
          dest = c;
          break;
        }
      }
      if (dest) {
        const from = { ...player.pos };
        player.pos = dest;
        events.push({
          type: 'teleport',
          playerId: player.id,
          pen: 'luoi_thep',
          from,
          to: dest,
        });
      }
    }
    return;
  }

  if (mark.type === 'red_zone') {
    state.marks = state.marks.filter((m) => m.id !== mark.id);
    pushPlayerToward(player, player.startCorner, 2, state, events, 'effect');
    return;
  }

  if (mark.type === 'green_zone') {
    state.marks = state.marks.filter((m) => m.id !== mark.id);
    pushPlayerToward(player, CENTER, 1, state, events, 'effect');
    return;
  }

  if (mark.type === 'black_zone') {
    const ownerId = mark.ownerId;
    state.marks = state.marks.filter((m) => m.id !== mark.id);
    player.stunnedTurns = Math.max(player.stunnedTurns ?? 0, 1);
    player.stunnedJustApplied = true;
    events.push({
      type: 'status_applied',
      by: ownerId,
      targetId: player.id,
      status: 'stunned',
      turns: 1,
    });
    return;
  }

  if (mark.type === 'taixiu') {
    state.marks = state.marks.filter((m) => m.id !== mark.id);
    const roll = nextInt(state.rngState, 2);
    state.rngState = roll.nextState;
    if (roll.value === 0) {
      pushPlayerToward(player, CENTER, 1, state, events, 'effect');
    } else {
      pushPlayerToward(player, player.startCorner, 2, state, events, 'effect');
    }
    return;
  }

  if (mark.type === 'spring_pad') {
    state.marks = state.marks.filter((m) => m.id !== mark.id);
    const dest = findRandomEmptyCell(state, true);
    if (dest) {
      const from = { ...player.pos };
      player.pos = dest;
      events.push({ type: 'teleport', playerId: player.id, pen: 'lo_xo', from, to: dest });
    }
  }
}

function resolveDrawForPlayer(
  player: PlayerState,
  intent: DrawIntent,
  state: GameState,
  events: TurnEvent[],
  resolvedIntents?: Map<PlayerId, MoveIntent | DrawIntent>
): boolean | void {
  const pen = PENS[player.currentPen];

  switch (pen.id) {
    case 'tay': {
      const center = intent.targetCell;
      if (!center || !isInBounds(center) || manhattan(player.pos, center) > pen.range) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: center ? { ...center } : { ...player.pos },
          reason: 'oob',
        });
        return;
      }

      const keptMarks: BoardMark[] = [];
      for (const m of state.marks) {
        if (Math.abs(m.pos.x - center.x) <= 1 && Math.abs(m.pos.y - center.y) <= 1) {
          events.push({
            type: 'mark_erased',
            by: player.id,
            markId: m.id,
            pos: { ...m.pos },
            markType: m.type,
          });
        } else {
          keptMarks.push(m);
        }
      }
      state.marks = keptMarks;
      cleanupOrphanedPortals(state, events, player.id);

      const keptEdges: EdgeMark[] = [];
      for (const e of state.edges) {
        if (edgeTouches3x3(e, center)) {
          events.push({
            type: 'edge_erased',
            by: player.id,
            edgeId: e.id,
            edge: { x: e.x, y: e.y, orientation: e.orientation },
          });
        } else {
          keptEdges.push(e);
        }
      }
      state.edges = keptEdges;
      return;
    }

    case 'gom': {
      const center = intent.targetCell;
      const dir = intent.direction;
      if (!center || !dir || !isInBounds(center) || manhattan(player.pos, center) > pen.range) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: center ? { ...center } : { ...player.pos },
          reason: 'oob',
        });
        return;
      }

      // Push cell marks in 3x3
      const marksToPush: BoardMark[] = [];
      const untouchedMarks: BoardMark[] = [];
      for (const m of state.marks) {
        if (Math.abs(m.pos.x - center.x) <= 1 && Math.abs(m.pos.y - center.y) <= 1) {
          marksToPush.push(m);
        } else {
          untouchedMarks.push(m);
        }
      }

      let currentMarks = [...untouchedMarks];
      for (const m of marksToPush) {
        const newPos = stepInDirection(m.pos, dir, 1);
        if (!isInBounds(newPos)) {
          events.push({
            type: 'mark_pushed',
            by: player.id,
            markId: m.id,
            from: { ...m.pos },
            to: null,
            deletedReason: 'oob',
          });
          continue;
        }
        if (coordsEqual(newPos, CENTER) && isForbiddenOnCenter(m.type)) {
          events.push({
            type: 'mark_pushed',
            by: player.id,
            markId: m.id,
            from: { ...m.pos },
            to: null,
            deletedReason: 'center_forbidden',
          });
          continue;
        }

        const movedMark: BoardMark = { ...m, pos: newPos };
        currentMarks = [...removeMarksAt(currentMarks, newPos), movedMark];
        events.push({
          type: 'mark_pushed',
          by: player.id,
          markId: m.id,
          from: { ...m.pos },
          to: { ...newPos },
        });
      }
      state.marks = currentMarks;
      cleanupOrphanedPortals(state, events, player.id);

      // Push edges touching 3x3 simultaneously, then validate Exit Law
      const edgesToPush: EdgeMark[] = [];
      const untouchedEdges: EdgeMark[] = [];
      for (const e of state.edges) {
        if (edgeTouches3x3(e, center)) {
          edgesToPush.push(e);
        } else {
          untouchedEdges.push(e);
        }
      }

      const delta = stepInDirection({ x: 0, y: 0 }, dir, 1);
      const shiftedInBounds: Array<{
        movedEdge: EdgeMark;
        fromCoord: EdgeCoord;
        newCoord: EdgeCoord;
      }> = [];

      for (const e of edgesToPush) {
        const fromCoord: EdgeCoord = { x: e.x, y: e.y, orientation: e.orientation };
        const newCoord: EdgeCoord = {
          x: e.x + delta.x,
          y: e.y + delta.y,
          orientation: e.orientation,
        };

        if (!isEdgeInBounds(newCoord)) {
          events.push({
            type: 'edge_pushed',
            by: player.id,
            edgeId: e.id,
            from: fromCoord,
            to: null,
            deletedReason: 'oob',
          });
          continue;
        }

        shiftedInBounds.push({
          movedEdge: { ...e, x: newCoord.x, y: newCoord.y },
          fromCoord,
          newCoord,
        });
      }

      if (shiftedInBounds.length > 0) {
        let combinedEdges = [...untouchedEdges];
        for (const item of shiftedInBounds) {
          combinedEdges = [...removeEdgeAt(combinedEdges, item.newCoord), item.movedEdge];
        }

        if (checkPermanentExitLaw(combinedEdges, state.players, state.removedCells)) {
          state.edges = combinedEdges;
          for (const item of shiftedInBounds) {
            events.push({
              type: 'edge_pushed',
              by: player.id,
              edgeId: item.movedEdge.id,
              from: item.fromCoord,
              to: item.newCoord,
            });
          }
        } else {
          state.edges = untouchedEdges;
          for (const item of shiftedInBounds) {
            events.push({
              type: 'edge_pushed',
              by: player.id,
              edgeId: item.movedEdge.id,
              from: item.fromCoord,
              to: null,
              deletedReason: 'exit_law',
            });
          }
        }
      } else {
        state.edges = untouchedEdges;
      }
      return;
    }

    case 'chi':
    case 'but_sat': {
      const target = intent.targetEdge;
      if (
        !target ||
        !isEdgeInBounds(target) ||
        edgeDistanceFromCell(player.pos, target) > pen.range
      ) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? getEdgeAdjacentCells(target)[0] : { ...player.pos },
          reason: 'oob',
        });
        return;
      }

      const candidateEdges: EdgeMark[] = [
        ...removeEdgeAt(state.edges, target),
        {
          id: 'temp_edge',
          x: target.x,
          y: target.y,
          orientation: target.orientation,
          ownerId: player.id,
          ownerSeat: player.seatIndex,
          remainingTurns: pen.duration,
          maxTurns: pen.duration,
        },
      ];
      if (
        isPermanentDuration(pen.duration) &&
        !checkPermanentExitLaw(candidateEdges, state.players, state.removedCells)
      ) {
        events.push({
          type: 'draw_blocked_exit_law',
          by: player.id,
          pen: pen.id,
          pos: getEdgeAdjacentCells(target)[0],
        });
        return;
      }
      placeEdge(state, events, player, target, pen.duration);
      return;
    }

    case 'ke':
    case 'muc': {
      const origin = intent.targetEdge;
      if (
        !origin ||
        !isEdgeInBounds(origin) ||
        edgeDistanceFromCell(player.pos, origin) > pen.range
      ) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: origin ? getEdgeAdjacentCells(origin)[0] : { ...player.pos },
          reason: 'oob',
        });
        return;
      }

      const rawCoords =
        pen.id === 'ke'
          ? getKeEdges(origin, intent.direction)
          : getMucEdges(origin, intent.direction);
      let coords = rawCoords.filter(isEdgeInBounds);
      if (coords.length === 0) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: getEdgeAdjacentCells(origin)[0],
          reason: 'oob',
        });
        return;
      }

      const buildCandidate = (list: EdgeCoord[]) => {
        let candidateEdges = [...state.edges];
        for (const c of list) {
          candidateEdges = [
            ...removeEdgeAt(candidateEdges, c),
            {
              id: `temp_${c.orientation}_${c.x}_${c.y}`,
              x: c.x,
              y: c.y,
              orientation: c.orientation,
              ownerId: player.id,
              ownerSeat: player.seatIndex,
              remainingTurns: pen.duration,
              maxTurns: pen.duration,
            },
          ];
        }
        return candidateEdges;
      };

      const candidateEdges = buildCandidate(coords);
      if (
        isPermanentDuration(pen.duration) &&
        !checkPermanentExitLaw(candidateEdges, state.players, state.removedCells)
      ) {
        events.push({
          type: 'draw_blocked_exit_law',
          by: player.id,
          pen: pen.id,
          pos: getEdgeAdjacentCells(origin)[0],
        });
        return;
      }
      for (const c of coords) {
        placeEdge(state, events, player, c, pen.duration);
      }
      return;
    }

    case 'than': {
      const origin = intent.targetEdge;
      if (
        !origin ||
        !isEdgeInBounds(origin) ||
        edgeDistanceFromCell(player.pos, origin) > pen.range
      ) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: origin ? getEdgeAdjacentCells(origin)[0] : { ...player.pos },
          reason: 'oob',
        });
        return;
      }

      const coords = getThanEdges(origin, intent.direction ?? 'right').filter(isEdgeInBounds);
      if (coords.length === 0) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: getEdgeAdjacentCells(origin)[0],
          reason: 'oob',
        });
        return;
      }

      let candidateEdges = [...state.edges];
      for (const c of coords) {
        candidateEdges = [
          ...removeEdgeAt(candidateEdges, c),
          {
            id: `temp_${c.orientation}_${c.x}_${c.y}`,
            x: c.x,
            y: c.y,
            orientation: c.orientation,
            ownerId: player.id,
            ownerSeat: player.seatIndex,
            remainingTurns: pen.duration,
            maxTurns: pen.duration,
          },
        ];
      }
      if (
        isPermanentDuration(pen.duration) &&
        !checkPermanentExitLaw(candidateEdges, state.players, state.removedCells)
      ) {
        events.push({
          type: 'draw_blocked_exit_law',
          by: player.id,
          pen: pen.id,
          pos: getEdgeAdjacentCells(origin)[0],
        });
        return;
      }
      for (const c of coords) {
        placeEdge(state, events, player, c, pen.duration);
      }
      return;
    }

    case 'keo': {
      const target = intent.targetCell;
      if (!target || manhattan(player.pos, target) > pen.range || !canPlaceTrapAt(state, target)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? { ...target } : { ...player.pos },
          reason: target && isInBounds(target) ? 'occupied' : 'oob',
        });
        return;
      }
      placeMark(state, events, player.id, target, 'glue', pen.duration, true);
      return;
    }

    case 'sap': {
      const target = intent.targetCell;
      if (!target || manhattan(player.pos, target) > pen.range || !canPlaceTrapAt(state, target)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? { ...target } : { ...player.pos },
          reason: target && isInBounds(target) ? 'occupied' : 'oob',
        });
        return;
      }
      placeMark(state, events, player.id, target, 'wax', pen.duration, false);
      return;
    }

    case 'bang': {
      const start = intent.targetCell;
      const dir = intent.direction ?? 'right';
      if (!start || !isInBounds(start) || manhattan(player.pos, start) > pen.range) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: start ? { ...start } : { ...player.pos },
          reason: 'oob',
        });
        return;
      }
      for (let i = 0; i < 3; i++) {
        const c = stepInDirection(start, dir, i);
        if (canPlaceTrapAt(state, c)) {
          placeMark(state, events, player.id, c, 'ice', pen.duration, false);
        }
      }
      return false;
    }

    case 'bay': {
      const target = intent.targetCell;
      if (!target || manhattan(player.pos, target) > pen.range || !canPlaceTrapAt(state, target)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? { ...target } : { ...player.pos },
          reason: target && isInBounds(target) ? 'occupied' : 'oob',
        });
        return;
      }
      placeMark(state, events, player.id, target, 'trap', pen.duration, true);
      return;
    }

    case 'cong': {
      const cellA = intent.targetCell;
      let cellB = intent.secondaryCell;
      if (!cellB && cellA && intent.direction) {
        cellB = stepInDirection(cellA, intent.direction, 1);
      }
      const isValidPortalCell = (c: Coord | undefined): c is Coord =>
        Boolean(
          c &&
            isInBounds(c) &&
            !coordsEqual(c, CENTER) &&
            !isRemovedCell(state, c) &&
            !state.marks.some((m) => coordsEqual(m.pos, c)) &&
            !state.players.some((p) => !p.eliminated && coordsEqual(p.pos, c))
        );
      if (!isValidPortalCell(cellA) || !isValidPortalCell(cellB) || coordsEqual(cellA, cellB)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: cellA ? { ...cellA } : { ...player.pos },
          reason: 'oob',
        });
        return;
      }

      // Max 1 pair per player on board (remove old pair)
      state.marks = state.marks.filter((m) => !(m.type === 'portal' && m.ownerId === player.id));

      const pairId = `portal_${state.turn}_${player.id}`;
      placeMark(state, events, player.id, cellA, 'portal', pen.duration, false, pairId);
      placeMark(state, events, player.id, cellB, 'portal', pen.duration, false, pairId);
      for (const m of state.marks) {
        if (m.pairId === pairId) {
          m.activatesInTurns = 2;
        }
      }
      return;
    }

    case 'lo_xo': {
      const target = intent.targetCell;
      if (!target || !canPlaceTrapAt(state, target)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? { ...target } : { ...player.pos },
          reason: target && isInBounds(target) ? 'occupied' : 'oob',
        });
        return false;
      }
      placeMark(state, events, player.id, target, 'spring_pad', pen.duration, false);
      return false;
    }

    case 'cau_vong': {
      if (isPlayerAnchored(player)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...player.pos },
          reason: 'sealed',
        });
        return false;
      }
      const target = intent.targetCell;
      if (
        !target ||
        !isInBounds(target) ||
        coordsEqual(target, CENTER) ||
        manhattan(player.pos, target) > pen.range
      ) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? { ...target } : { ...player.pos },
          reason: 'oob',
        });
        return false;
      }
      placeMark(state, events, player.id, target, 'rainbow_beacon', pen.duration, false);
      return false;
    }

    case 'hoan_vi': {
      if (isPlayerAnchored(player)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...player.pos },
          reason: 'sealed',
        });
        return false;
      }
      const targetPlayer = state.players.find(
        (p) => p.id === intent.targetPlayerId && !p.eliminated && p.id !== player.id
      );
      if (!targetPlayer) {
        const rawTarget = state.players.find((p) => p.id === intent.targetPlayerId);
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: rawTarget ? { ...rawTarget.pos } : { ...player.pos },
          reason: rawTarget ? 'occupied' : 'oob',
        });
        return false;
      }
      if (manhattan(player.pos, targetPlayer.pos) > pen.range) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...targetPlayer.pos },
          reason: 'oob',
        });
        return false;
      }
      if (isPlayerImmune(targetPlayer)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...targetPlayer.pos },
          reason: 'immune',
        });
        return false;
      }
      if (isPlayerAnchored(targetPlayer)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...targetPlayer.pos },
          reason: 'sealed',
        });
        return false;
      }
      if (isPlayerMirrorActive(targetPlayer)) {
        events.push({
          type: 'mirror_reflected',
          by: targetPlayer.id,
          casterId: player.id,
          pen: 'hoan_vi',
        });
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...targetPlayer.pos },
          reason: 'mirror',
        });
        return false;
      }

      const posA = { ...player.pos };
      const posB = { ...targetPlayer.pos };
      player.pos = posB;
      targetPlayer.pos = posA;

      events.push({ type: 'teleport', playerId: player.id, pen: 'hoan_vi', from: posA, to: posB });
      events.push({
        type: 'teleport',
        playerId: targetPlayer.id,
        pen: 'hoan_vi',
        from: posB,
        to: posA,
      });

      triggerLandingEffect(player, null, state, events);
      triggerLandingEffect(targetPlayer, null, state, events);
      // Recoil on caster: glued 1 turn after global swap
      if (!isPlayerImmune(player)) {
        player.gluedTurns = Math.max(player.gluedTurns, 1);
        player.gluedJustApplied = true;
        events.push({
          type: 'status_applied',
          by: player.id,
          targetId: player.id,
          status: 'glued',
          turns: 1,
        });
      }
      return false;
    }

    case 'giay_can':
    case 'la_chan': {
      player.immuneTurns = Math.max(player.immuneTurns, pen.duration);
      player.immuneJustApplied = true;
      events.push({
        type: 'status_applied',
        by: player.id,
        targetId: player.id,
        status: 'immune',
        turns: pen.duration,
      });
      return false;
    }

    case 'phong_an': {
      const targetPlayer = state.players.find(
        (p) => p.id === intent.targetPlayerId && !p.eliminated && p.id !== player.id
      );
      if (!targetPlayer) {
        const rawTarget = state.players.find((p) => p.id === intent.targetPlayerId);
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: rawTarget ? { ...rawTarget.pos } : { ...player.pos },
          reason: rawTarget ? 'occupied' : 'oob',
        });
        return false;
      }
      if (isPlayerImmune(targetPlayer)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...targetPlayer.pos },
          reason: 'immune',
        });
        return false;
      }
      const sealDuration = pen.duration;
      if (isPlayerMirrorActive(targetPlayer)) {
        events.push({
          type: 'mirror_reflected',
          by: targetPlayer.id,
          casterId: player.id,
          pen: 'phong_an',
        });
        if (!isPlayerImmune(player)) {
          player.sealedTurns = sealDuration;
          player.sealedJustApplied = true;
          events.push({
            type: 'status_applied',
            by: targetPlayer.id,
            targetId: player.id,
            status: 'sealed',
            turns: sealDuration,
          });
        }
        return false;
      }
      targetPlayer.sealedTurns = sealDuration;
      targetPlayer.sealedJustApplied = true;
      events.push({
        type: 'status_applied',
        by: player.id,
        targetId: targetPlayer.id,
        status: 'sealed',
        turns: sealDuration,
      });
      return false;
    }

    case 'hoa_ao': {
      if (isPlayerAnchored(player)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...player.pos },
          reason: 'sealed',
        });
        return false;
      }
      player.phaseTurns = Math.max(player.phaseTurns, pen.duration);
      player.phaseJustApplied = true;
      events.push({
        type: 'status_applied',
        by: player.id,
        targetId: player.id,
        status: 'phase',
        turns: pen.duration,
      });
      return false;
    }

    case 'xuyen_giay': {
      if (isPlayerAnchored(player)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...player.pos },
          reason: 'sealed',
        });
        return false;
      }
      const dir = intent.direction ?? 'right';
      const next = stepInDirection(player.pos, dir, 1);
      if (
        !isInBounds(next) ||
        isRemovedCell(state, next) ||
        isOccupiedByOtherPlayer(state.players, next, player.id, true) ||
        (coordsEqual(next, CENTER) && isEdgeBlocked(state.edges, player.pos, dir))
      ) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: next,
          reason: !isInBounds(next) || isRemovedCell(state, next)
            ? 'oob'
            : coordsEqual(next, CENTER)
              ? 'wall'
              : 'occupied',
        });
        return false;
      }
      const from = { ...player.pos };
      player.pos = next;
      events.push({ type: 'teleport', playerId: player.id, pen: 'xuyen_giay', from, to: next });
      triggerLandingEffect(player, dir, state, events);
      return false;
    }

    case 'da_quang': {
      let count = 0;
      for (const m of state.marks) {
        if (m.hidden) {
          m.hidden = false;
          count++;
        }
      }
      state.revealTurns = pen.duration;
      state.revealJustApplied = true;
      events.push({ type: 'marks_revealed', by: player.id, count });
      events.push({
        type: 'status_applied',
        by: player.id,
        targetId: player.id,
        status: 'reveal',
        turns: pen.duration,
      });
      return false;
    }

    case 'compa': {
      const center = intent.targetCell;
      if (!center || !isInBounds(center) || manhattan(player.pos, center) > pen.range) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: center ? { ...center } : { ...player.pos },
          reason: 'oob',
        });
        return false;
      }
      const coords = getCompaEdges(center, intent.direction ?? 'right');
      if (coords.length === 0) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...center },
          reason: 'oob',
        });
        return false;
      }
      let candidateEdges = [...state.edges];
      for (const c of coords) {
        candidateEdges = [
          ...removeEdgeAt(candidateEdges, c),
          {
            id: `temp_${c.orientation}_${c.x}_${c.y}`,
            x: c.x,
            y: c.y,
            orientation: c.orientation,
            ownerId: player.id,
            ownerSeat: player.seatIndex,
            remainingTurns: pen.duration,
            maxTurns: pen.duration,
          },
        ];
      }
      if (
        isPermanentDuration(pen.duration) &&
        !checkPermanentExitLaw(candidateEdges, state.players, state.removedCells)
      ) {
        events.push({
          type: 'draw_blocked_exit_law',
          by: player.id,
          pen: pen.id,
          pos: { ...center },
        });
        return false;
      }
      for (const c of coords) {
        placeEdge(state, events, player, c, pen.duration);
      }
      return false;
    }

    case 'luoi_thep': {
      const target = intent.targetCell;
      if (!target || manhattan(player.pos, target) > pen.range || !canPlaceTrapAt(state, target)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? { ...target } : { ...player.pos },
          reason: target && isInBounds(target) ? 'occupied' : 'oob',
        });
        return false;
      }
      placeMark(state, events, player.id, target, 'steel_net', pen.duration, true);
      return false;
    }

    case 'mui_ten': {
      const target = intent.targetCell;
      if (!target || manhattan(player.pos, target) > pen.range || !canPlaceTrapAt(state, target)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? { ...target } : { ...player.pos },
          reason: target && isInBounds(target) ? 'occupied' : 'oob',
        });
        return false;
      }
      placeMark(
        state,
        events,
        player.id,
        target,
        'arrow',
        pen.duration,
        false,
        undefined,
        intent.direction ?? 'right'
      );
      return false;
    }

    case 'dong_ho_cat': {
      for (const e of state.edges) {
        if (e.ownerId === player.id) {
          e.remainingTurns += 2;
          e.maxTurns = Math.max(e.maxTurns, e.remainingTurns);
        }
      }
      for (const m of state.marks) {
        if (m.ownerId === player.id) {
          m.remainingTurns += 2;
          m.maxTurns = Math.max(m.maxTurns, m.remainingTurns);
        }
      }
      return false;
    }

    case 'but_xoa_tuong': {
      const targetPlayer = state.players.find(
        (p) => p.id === intent.targetPlayerId && !p.eliminated && p.id !== player.id
      );
      if (!targetPlayer) {
        const rawTarget = state.players.find((p) => p.id === intent.targetPlayerId);
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: rawTarget ? { ...rawTarget.pos } : { ...player.pos },
          reason: rawTarget ? 'occupied' : 'oob',
        });
        return false;
      }
      const victim = isPlayerMirrorActive(targetPlayer) ? player : targetPlayer;
      if (victim.id === player.id) {
        events.push({
          type: 'mirror_reflected',
          by: targetPlayer.id,
          casterId: player.id,
          pen: 'but_xoa_tuong',
        });
      }
      const keptEdges: EdgeMark[] = [];
      for (const e of state.edges) {
        if (e.ownerId === victim.id) {
          events.push({
            type: 'edge_erased',
            by: player.id,
            edgeId: e.id,
            edge: { x: e.x, y: e.y, orientation: e.orientation },
          });
        } else {
          keptEdges.push(e);
        }
      }
      state.edges = keptEdges;
      return false;
    }

    case 'guong': {
      player.mirrorTurns = pen.duration;
      player.mirrorJustApplied = true;
      events.push({
        type: 'status_applied',
        by: player.id,
        targetId: player.id,
        status: 'mirror',
        turns: pen.duration,
      });
      return false;
    }

    case 'dai_tay': {
      for (const m of state.marks) {
        events.push({
          type: 'mark_erased',
          by: player.id,
          markId: m.id,
          pos: { ...m.pos },
          markType: m.type,
        });
      }
      for (const e of state.edges) {
        events.push({
          type: 'edge_erased',
          by: player.id,
          edgeId: e.id,
          edge: { x: e.x, y: e.y, orientation: e.orientation },
        });
      }
      state.marks = [];
      state.edges = [];
      return false;
    }

    case 'ho_muc': {
      const target = intent.targetCell;
      if (!target || manhattan(player.pos, target) > pen.range || !canPlaceTrapAt(state, target)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? { ...target } : { ...player.pos },
          reason: target && isInBounds(target) ? 'occupied' : 'oob',
        });
        return false;
      }
      placeMark(state, events, player.id, target, 'sinkhole', pen.duration, true);
      return false;
    }

    case 'gian_lan': {
      player.canMoveAndDraw = true;
      player.canMoveAndDrawJustApplied = true;
      events.push({
        type: 'status_applied',
        by: player.id,
        targetId: player.id,
        status: 'move_and_draw',
        turns: pen.duration,
      });
      return false;
    }

    case 'ma_luong': {
      const target = intent.targetCell;
      if (
        !target ||
        !isInBounds(target) ||
        coordsEqual(target, CENTER) ||
        isRemovedCell(state, target) ||
        state.players.some((p) => !p.eliminated && coordsEqual(p.pos, target))
      ) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? { ...target } : { ...player.pos },
          reason: 'oob',
        });
        return false;
      }
      placeMark(state, events, player.id, target, 'void_dot', pen.duration, false);
      return false;
    }

    case 'mat_do': {
      const targetPlayer = state.players.find(
        (p) => p.id === intent.targetPlayerId && !p.eliminated && p.id !== player.id
      );
      if (!targetPlayer) {
        const rawTarget = state.players.find((p) => p.id === intent.targetPlayerId);
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: rawTarget ? { ...rawTarget.pos } : { ...player.pos },
          reason: rawTarget ? 'occupied' : 'oob',
        });
        return false;
      }
      if (isPlayerMirrorActive(targetPlayer)) {
        events.push({
          type: 'mirror_reflected',
          by: targetPlayer.id,
          casterId: player.id,
          pen: 'mat_do',
        });
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...targetPlayer.pos },
          reason: 'mirror',
        });
        return false;
      }
      const copiedPen = targetPlayer.currentPen;
      events.push({
        type: 'pen_copied',
        by: player.id,
        targetId: targetPlayer.id,
        copiedPen,
      });
      if (intent.copiedIntent && copiedPen !== 'mat_do') {
        player.currentPen = copiedPen;
        const skip = resolveDrawForPlayer(
          player,
          { type: 'draw', ...intent.copiedIntent },
          state,
          events,
          resolvedIntents
        );
        player.currentPen = 'mat_do';
        return skip;
      }
      if (copiedPen !== 'mat_do') {
        player.currentPen = copiedPen;
        return true;
      }
      return false;
    }

    case 'sao_chep': {
      const src = intent.targetCell;
      const dst = intent.secondaryCell;
      if (!src || !dst || !isInBounds(src) || !isInBounds(dst)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: src ? { ...src } : { ...player.pos },
          reason: 'oob',
        });
        return false;
      }
      const dx = dst.x - src.x;
      const dy = dst.y - src.y;
      const srcCells = get3x3Cells(src);
      const srcCellSet = new Set(srcCells.map(coordKey));

      // Copy marks inside 3x3 src to 3x3 dst
      const srcMarks = state.marks.filter((m) => srcCellSet.has(coordKey(m.pos)));
      for (const m of srcMarks) {
        const destPos = { x: m.pos.x + dx, y: m.pos.y + dy };
        if (!isInBounds(destPos) || isRemovedCell(state, destPos)) continue;
        if (coordsEqual(destPos, CENTER) && isForbiddenOnCenter(m.type)) continue;
        placeMark(
          state,
          events,
          player.id,
          destPos,
          m.type,
          Math.max(1, m.remainingTurns),
          m.hidden,
          m.pairId ? `${m.pairId}_copy_${state.turn}` : undefined,
          m.direction
        );
      }

      // Copy edges whose both adjacent cells are in srcCells
      const srcEdges = state.edges.filter((e) => {
        const [c1, c2] = getEdgeAdjacentCells(e);
        return srcCellSet.has(coordKey(c1)) && srcCellSet.has(coordKey(c2));
      });
      if (srcEdges.length > 0) {
        let candidateEdges = [...state.edges];
        const newCoords: Array<{ coord: EdgeCoord; dur: number }> = [];
        for (const e of srcEdges) {
          const nc: EdgeCoord = { x: e.x + dx, y: e.y + dy, orientation: e.orientation };
          if (!isEdgeInBounds(nc)) continue;
          newCoords.push({ coord: nc, dur: e.remainingTurns });
          candidateEdges = [
            ...removeEdgeAt(candidateEdges, nc),
            {
              id: `temp_${nc.orientation}_${nc.x}_${nc.y}`,
              x: nc.x,
              y: nc.y,
              orientation: nc.orientation,
              ownerId: player.id,
              ownerSeat: player.seatIndex,
              remainingTurns: e.remainingTurns,
              maxTurns: e.maxTurns,
            },
          ];
        }
        if (checkPermanentExitLaw(candidateEdges, state.players, state.removedCells)) {
          for (const item of newCoords) {
            placeEdge(state, events, player, item.coord, item.dur);
          }
        }
      }
      return false;
    }

    case 'muc_tran': {
      const target = intent.targetCell;
      if (!target || !isInBounds(target) || manhattan(player.pos, target) > pen.range) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? { ...target } : { ...player.pos },
          reason: 'oob',
        });
        return false;
      }
      const cells = getMucTranCells(target, intent.direction ?? 'right', state.players);
      for (const c of cells) {
        if (canPlaceTrapAt(state, c)) {
          placeMark(state, events, player.id, c, 'glue', pen.duration, false);
        }
      }
      return false;
    }

    case 'phan': {
      const center = intent.targetCell;
      if (!center || !isInBounds(center) || manhattan(player.pos, center) > pen.range) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: center ? { ...center } : { ...player.pos },
          reason: 'oob',
        });
        return false;
      }
      const coords = getPhanEdges(center, intent.direction ?? 'right');
      if (coords.length === 0) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...center },
          reason: 'oob',
        });
        return false;
      }
      let candidateEdges = [...state.edges];
      for (const c of coords) {
        candidateEdges = [
          ...removeEdgeAt(candidateEdges, c),
          {
            id: `temp_${c.orientation}_${c.x}_${c.y}`,
            x: c.x,
            y: c.y,
            orientation: c.orientation,
            ownerId: player.id,
            ownerSeat: player.seatIndex,
            remainingTurns: pen.duration,
            maxTurns: pen.duration,
          },
        ];
      }
      if (
        isPermanentDuration(pen.duration) &&
        !checkPermanentExitLaw(candidateEdges, state.players, state.removedCells)
      ) {
        events.push({
          type: 'draw_blocked_exit_law',
          by: player.id,
          pen: pen.id,
          pos: { ...center },
        });
        return false;
      }
      for (const c of coords) {
        placeEdge(state, events, player, c, pen.duration);
      }
      return false;
    }

    case 'bun_lay':
    case 'gai_nhon':
    case 'cat_lun':
    case 'min_muc': {
      const target = intent.targetCell;
      if (!target || manhattan(player.pos, target) > pen.range || !canPlaceTrapAt(state, target)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? { ...target } : { ...player.pos },
          reason: target && isInBounds(target) ? 'occupied' : 'oob',
        });
        return false;
      }
      const markType: MarkType = pen.markType ?? 'mud';
      placeMark(state, events, player.id, target, markType, pen.duration, false);
      return false;
    }

    case 'den_pin': {
      // Reveal all hidden traps in the 8 surrounding cells around self (3x3)
      let count = 0;
      for (const m of state.marks) {
        if (
          m.hidden &&
          Math.abs(m.pos.x - player.pos.x) <= 1 &&
          Math.abs(m.pos.y - player.pos.y) <= 1
        ) {
          m.hidden = false;
          count++;
        }
      }
      events.push({ type: 'marks_revealed', by: player.id, count });
      return false;
    }

    case 'cua_cat': {
      const target = intent.targetEdge;
      if (
        !target ||
        !isEdgeInBounds(target) ||
        edgeDistanceFromCell(player.pos, target) > pen.range
      ) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? getEdgeAdjacentCells(target)[0] : { ...player.pos },
          reason: 'oob',
        });
        return false;
      }
      const keptEdges: EdgeMark[] = [];
      for (const e of state.edges) {
        if (edgesEqual(e, target)) {
          events.push({
            type: 'edge_erased',
            by: player.id,
            edgeId: e.id,
            edge: { x: e.x, y: e.y, orientation: e.orientation },
          });
        } else {
          keptEdges.push(e);
        }
      }
      state.edges = keptEdges;
      return false;
    }

    case 'giai_an': {
      player.gluedTurns = 0;
      player.gluedJustApplied = false;
      player.sealedTurns = 0;
      player.sealedJustApplied = false;
      player.anchoredTurns = 0;
      player.anchoredJustApplied = false;
      player.silencedTurns = 0;
      player.silencedJustApplied = false;
      player.stunnedTurns = 0;
      player.stunnedJustApplied = false;
      player.drawOnlyTurns = 0;
      player.drawOnlyJustApplied = false;
      events.push({
        type: 'status_applied',
        by: player.id,
        targetId: player.id,
        status: 'cleanse',
        turns: 0,
      });
      return false;
    }

    case 'gio_thoi': {
      const target = intent.targetCell;
      if (!target || !isInBounds(target) || manhattan(player.pos, target) > pen.range) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? { ...target } : { ...player.pos },
          reason: 'oob',
        });
        return false;
      }
      const dir = coordsEqual(target, player.pos)
        ? (intent.direction ?? 'right')
        : directionAwayFrom(player.pos, target);

      const targetPlayer = state.players.find(
        (p) => !p.eliminated && p.id !== player.id && coordsEqual(p.pos, target)
      );
      if (targetPlayer && !isPlayerImmune(targetPlayer) && !isPlayerAnchored(targetPlayer)) {
        const dest = stepInDirection(targetPlayer.pos, dir, 1);
        if (
          isInBounds(dest) &&
          !isRemovedCell(state, dest) &&
          (!isEdgeBlocked(state.edges, targetPlayer.pos, dir) || isPlayerPhasing(targetPlayer)) &&
          !isOccupiedByOtherPlayer(state.players, dest, targetPlayer.id, true)
        ) {
          const from = { ...targetPlayer.pos };
          targetPlayer.pos = dest;
          events.push({
            type: 'player_moved',
            playerId: targetPlayer.id,
            from,
            to: dest,
            reason: 'effect',
          });
          triggerLandingEffect(targetPlayer, dir, state, events);
        }
      }

      const mark = findMarkAt(state.marks, target);
      if (mark) {
        state.marks = state.marks.filter((m) => m.id !== mark.id);
        const newPos = stepInDirection(mark.pos, dir, 1);
        if (!isInBounds(newPos) || isRemovedCell(state, newPos)) {
          events.push({
            type: 'mark_pushed',
            by: player.id,
            markId: mark.id,
            from: { ...mark.pos },
            to: null,
            deletedReason: 'oob',
          });
        } else if (coordsEqual(newPos, CENTER) && isForbiddenOnCenter(mark.type)) {
          events.push({
            type: 'mark_pushed',
            by: player.id,
            markId: mark.id,
            from: { ...mark.pos },
            to: null,
            deletedReason: 'center_forbidden',
          });
        } else {
          state.marks = [...removeMarksAt(state.marks, newPos), { ...mark, pos: newPos }];
          events.push({
            type: 'mark_pushed',
            by: player.id,
            markId: mark.id,
            from: { ...mark.pos },
            to: { ...newPos },
          });
        }
        cleanupOrphanedPortals(state, events, player.id);
      }
      return false;
    }

    case 'tham_bay': {
      const target = intent.targetCell;
      if (!target || !isInBounds(target)) return false;
      let count = 0;
      for (const m of state.marks) {
        if (m.hidden && coordsEqual(m.pos, target)) {
          m.hidden = false;
          count++;
        }
      }
      events.push({ type: 'marks_revealed', by: player.id, count });
      return false;
    }

    case 'neo_muc': {
      const targetPlayer = state.players.find(
        (p) => p.id === intent.targetPlayerId && !p.eliminated && p.id !== player.id
      );
      if (!targetPlayer) {
        const rawTarget = state.players.find((p) => p.id === intent.targetPlayerId);
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: rawTarget ? { ...rawTarget.pos } : { ...player.pos },
          reason: rawTarget ? 'occupied' : 'oob',
        });
        return false;
      }
      if (isPlayerImmune(targetPlayer)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...targetPlayer.pos },
          reason: 'immune',
        });
        return false;
      }
      const victim = isPlayerMirrorActive(targetPlayer) ? player : targetPlayer;
      if (victim.id === player.id) {
        events.push({
          type: 'mirror_reflected',
          by: targetPlayer.id,
          casterId: player.id,
          pen: 'neo_muc',
        });
        if (isPlayerImmune(player)) return false;
      }
      victim.anchoredTurns = pen.duration;
      victim.anchoredJustApplied = true;
      victim.drawOnlyTurns = pen.duration;
      victim.drawOnlyJustApplied = true;
      events.push({
        type: 'status_applied',
        by: player.id,
        targetId: victim.id,
        status: 'anchored',
        turns: pen.duration,
      });
      events.push({
        type: 'status_applied',
        by: player.id,
        targetId: victim.id,
        status: 'draw_only',
        turns: pen.duration,
      });
      return false;
    }

    case 'xieng_xich': {
      for (const p of state.players) {
        if (p.eliminated) continue;
        if (p.id !== player.id && isPlayerImmune(p)) continue;
        p.sealedTurns = Math.max(p.sealedTurns, pen.duration);
        p.sealedJustApplied = true;
        p.anchoredTurns = Math.max(p.anchoredTurns ?? 0, pen.duration);
        p.anchoredJustApplied = true;
        events.push({
          type: 'status_applied',
          by: player.id,
          targetId: p.id,
          status: 'sealed',
          turns: pen.duration,
        });
      }
      return false;
    }

    case 'nghen_muc': {
      const targetPlayer = state.players.find(
        (p) => p.id === intent.targetPlayerId && !p.eliminated && p.id !== player.id
      );
      if (!targetPlayer) return false;
      if (isPlayerImmune(targetPlayer)) return false;
      const victim = isPlayerMirrorActive(targetPlayer) ? player : targetPlayer;
      if (victim.id === player.id && isPlayerImmune(player)) return false;
      victim.silencedTurns = Math.max(victim.silencedTurns ?? 0, pen.duration);
      victim.silencedJustApplied = true;
      events.push({
        type: 'status_applied',
        by: player.id,
        targetId: victim.id,
        status: 'silenced',
        turns: pen.duration,
      });
      return false;
    }

    case 'chi_kim': {
      const dir = intent.direction ?? 'right';
      const next = stepInDirection(player.pos, dir, 1);
      if (
        isInBounds(next) &&
        !isRemovedCell(state, next) &&
        (!isEdgeBlocked(state.edges, player.pos, dir) || isPlayerPhasing(player)) &&
        !isOccupiedByOtherPlayer(state.players, next, player.id, true)
      ) {
        const from = { ...player.pos };
        player.pos = next;
        events.push({ type: 'player_moved', playerId: player.id, from, to: next, reason: 'step' });
        triggerLandingEffect(player, dir, state, events);
      }
      player.recoilDir = OPPOSITE_DIRECTION[dir];
      player.recoilTurns = 1;
      player.recoilJustApplied = true;
      events.push({
        type: 'status_applied',
        by: player.id,
        targetId: player.id,
        status: 'auto_advance',
        turns: 1,
      });
      return false;
    }

    case 'but_do':
    case 'but_xanh':
    case 'but_den':
    case 'but_he':
    case 'tai_xiu': {
      const target = intent.targetCell;
      if (!target || manhattan(player.pos, target) > pen.range || !canPlaceTrapAt(state, target)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? { ...target } : { ...player.pos },
          reason: target && isInBounds(target) ? 'occupied' : 'oob',
        });
        return false;
      }
      if (pen.markType) {
        placeMark(state, events, player.id, target, pen.markType, pen.duration, Boolean(pen.hidden));
      }
      return false;
    }

    case 'hao_quang': {
      player.immuneTurns = Math.max(player.immuneTurns, 1);
      player.immuneJustApplied = true;
      events.push({
        type: 'status_applied',
        by: player.id,
        targetId: player.id,
        status: 'immune',
        turns: 1,
      });
      for (const op of state.players) {
        if (op.eliminated || op.id === player.id || isPlayerImmune(op) || isPlayerMirrorActive(op)) continue;
        pushPlayerToward(op, player.pos, 1, state, events, 'effect');
        op.silencedTurns = Math.max(op.silencedTurns ?? 0, 1);
        op.silencedJustApplied = true;
        events.push({
          type: 'status_applied',
          by: player.id,
          targetId: op.id,
          status: 'silenced',
          turns: 1,
        });
      }
      return false;
    }

    case 'benh_dich': {
      for (const op of state.players) {
        if (op.eliminated || op.id === player.id || isPlayerImmune(op) || isPlayerMirrorActive(op)) continue;
        const dir = directionAwayFrom(player.pos, op.pos);
        const dest = stepInDirection(op.pos, dir, 1);
        if (
          isInBounds(dest) &&
          !isRemovedCell(state, dest) &&
          (!isEdgeBlocked(state.edges, op.pos, dir) || isPlayerPhasing(op)) &&
          !isOccupiedByOtherPlayer(state.players, dest, op.id, true)
        ) {
          const from = { ...op.pos };
          op.pos = dest;
          events.push({ type: 'player_moved', playerId: op.id, from, to: dest, reason: 'effect' });
          triggerLandingEffect(op, dir, state, events);
        }
      }
      return false;
    }

    case 'but_gay': {
      if (isPlayerAnchored(player)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...player.pos },
          reason: 'sealed',
        });
        return false;
      }
      const target = intent.targetCell;
      if (
        !target ||
        !isInBounds(target) ||
        coordsEqual(target, CENTER) ||
        Math.abs(target.x - player.pos.x) !== 1 ||
        Math.abs(target.y - player.pos.y) !== 1 ||
        isRemovedCell(state, target) ||
        isOccupiedByOtherPlayer(state.players, target, player.id, true)
      ) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? { ...target } : { ...player.pos },
          reason: 'oob',
        });
        return false;
      }
      const dx = target.x - player.pos.x;
      const dy = target.y - player.pos.y;
      const horizDir: Direction = dx > 0 ? 'right' : 'left';
      const vertDir: Direction = dy > 0 ? 'down' : 'up';
      const canRouteViaHoriz =
        !isEdgeBlocked(state.edges, player.pos, horizDir) &&
        !isEdgeBlocked(state.edges, stepInDirection(player.pos, horizDir, 1), vertDir);
      const canRouteViaVert =
        !isEdgeBlocked(state.edges, player.pos, vertDir) &&
        !isEdgeBlocked(state.edges, stepInDirection(player.pos, vertDir, 1), horizDir);
      if (!isPlayerPhasing(player) && !canRouteViaHoriz && !canRouteViaVert) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...target },
          reason: 'wall',
        });
        return false;
      }
      const from = { ...player.pos };
      player.pos = { ...target };
      events.push({ type: 'teleport', playerId: player.id, pen: 'but_gay', from, to: { ...target } });
      triggerLandingEffect(player, null, state, events);
      // Pen snaps after diagonal leap: silenced 1 turn
      player.silencedTurns = Math.max(player.silencedTurns ?? 0, 1);
      player.silencedJustApplied = true;
      events.push({
        type: 'status_applied',
        by: player.id,
        targetId: player.id,
        status: 'silenced',
        turns: 1,
      });
      return false;
    }

    case 'cam_ung': {
      const target = intent.targetCell;
      const mark = target
        ? findMarkAt(state.marks, target)
        : state.marks.find((m) => m.type !== 'portal' && m.type !== 'rainbow_beacon');
      if (!mark) return false;

      // If any player is standing on the mark, trigger it immediately; otherwise detonate/consume it
      const occupant = state.players.find((p) => !p.eliminated && coordsEqual(p.pos, mark.pos));
      if (occupant) {
        triggerLandingEffect(occupant, null, state, events);
      } else if (mark.type === 'clown_box' || mark.type === 'mine') {
        state.marks = state.marks.filter((m) => m.id !== mark.id);
        for (const p of state.players) {
          if (p.eliminated || isPlayerImmune(p)) continue;
          if (manhattan(p.pos, mark.pos) <= 1) {
            const dir = directionAwayFrom(mark.pos, p.pos);
            const dest = stepInDirection(p.pos, dir, 1);
            if (
              isInBounds(dest) &&
              !isRemovedCell(state, dest) &&
              (!isEdgeBlocked(state.edges, p.pos, dir) || isPlayerPhasing(p)) &&
              !isOccupiedByOtherPlayer(state.players, dest, p.id, true)
            ) {
              const from = { ...p.pos };
              p.pos = dest;
              events.push({ type: 'player_moved', playerId: p.id, from, to: dest, reason: 'trap' });
            }
          }
        }
      } else {
        state.marks = state.marks.filter((m) => m.id !== mark.id);
        events.push({
          type: 'mark_erased',
          by: player.id,
          markId: mark.id,
          pos: { ...mark.pos },
          markType: mark.type,
        });
      }
      return false;
    }

    case 'but_xoa': {
      const start = intent.targetCell;
      const dir = intent.direction ?? 'right';
      if (!start || !isInBounds(start)) return false;
      const cells: Coord[] = [];
      for (let i = 0; i < 3; i++) {
        const c = stepInDirection(start, dir, i);
        if (isInBounds(c)) cells.push(c);
      }
      const cellSet = new Set(cells.map(coordKey));
      const keptMarks: BoardMark[] = [];
      for (const m of state.marks) {
        if (cellSet.has(coordKey(m.pos))) {
          events.push({
            type: 'mark_erased',
            by: player.id,
            markId: m.id,
            pos: { ...m.pos },
            markType: m.type,
          });
        } else {
          keptMarks.push(m);
        }
      }
      state.marks = keptMarks;
      cleanupOrphanedPortals(state, events, player.id);

      const keptEdges: EdgeMark[] = [];
      for (const e of state.edges) {
        const [c1, c2] = getEdgeAdjacentCells(e);
        if (cellSet.has(coordKey(c1)) || cellSet.has(coordKey(c2))) {
          events.push({
            type: 'edge_erased',
            by: player.id,
            edgeId: e.id,
            edge: { x: e.x, y: e.y, orientation: e.orientation },
          });
        } else {
          keptEdges.push(e);
        }
      }
      state.edges = keptEdges;
      return false;
    }

    case 'but_neon': {
      const start = intent.targetCell;
      const dir = intent.direction ?? 'right';
      if (!start || !isInBounds(start)) return false;
      const coords: EdgeCoord[] = [];
      for (let i = 0; i < BOARD_SIZE; i++) {
        const c = stepInDirection(start, dir, i);
        if (!isInBounds(c)) break;
        if (dir === 'up' || dir === 'down') {
          const leftE = normalizeEdge(c, 'left');
          const rightE = normalizeEdge(c, 'right');
          if (leftE) coords.push(leftE);
          if (rightE) coords.push(rightE);
        } else {
          const upE = normalizeEdge(c, 'up');
          const downE = normalizeEdge(c, 'down');
          if (upE) coords.push(upE);
          if (downE) coords.push(downE);
        }
      }
      let candidateEdges = [...state.edges];
      for (const c of coords) {
        candidateEdges = [
          ...removeEdgeAt(candidateEdges, c),
          {
            id: `temp_${c.orientation}_${c.x}_${c.y}`,
            x: c.x,
            y: c.y,
            orientation: c.orientation,
            ownerId: player.id,
            ownerSeat: player.seatIndex,
            remainingTurns: pen.duration,
            maxTurns: pen.duration,
          },
        ];
      }
      if (
        isPermanentDuration(pen.duration) &&
        !checkPermanentExitLaw(candidateEdges, state.players, state.removedCells)
      ) {
        events.push({
          type: 'draw_blocked_exit_law',
          by: player.id,
          pen: pen.id,
          pos: { ...start },
        });
        return false;
      }
      for (const c of coords) {
        placeEdge(state, events, player, c, pen.duration);
      }
      return false;
    }

    case 'but_tuong': {
      const rawEdges = (intent.customEdges ?? []).filter(isEdgeInBounds).slice(0, 4);
      if (rawEdges.length === 0) return false;
      // First edge must touch player.pos; no duplicates
      if (edgeDistanceFromCell(player.pos, rawEdges[0]) > 0) return false;
      const unique: EdgeCoord[] = [];
      for (const e of rawEdges) {
        if (unique.some((u) => edgesEqual(u, e))) continue;
        if (unique.length > 0 && !edgesShareVertex(unique[unique.length - 1], e)) break;
        unique.push(e);
      }
      let candidateEdges = [...state.edges];
      for (const c of unique) {
        candidateEdges = [
          ...removeEdgeAt(candidateEdges, c),
          {
            id: `temp_${c.orientation}_${c.x}_${c.y}`,
            x: c.x,
            y: c.y,
            orientation: c.orientation,
            ownerId: player.id,
            ownerSeat: player.seatIndex,
            remainingTurns: pen.duration,
            maxTurns: pen.duration,
          },
        ];
      }
      if (
        isPermanentDuration(pen.duration) &&
        !checkPermanentExitLaw(candidateEdges, state.players, state.removedCells)
      ) {
        events.push({
          type: 'draw_blocked_exit_law',
          by: player.id,
          pen: pen.id,
          pos: { ...player.pos },
        });
        return false;
      }
      for (const c of unique) {
        placeEdge(state, events, player, c, pen.duration);
      }
      return false;
    }

    case 'thay_boi': {
      const targetPlayer = state.players.find(
        (p) => p.id === intent.targetPlayerId && !p.eliminated && p.id !== player.id
      );
      if (!targetPlayer || !intent.predictedAction || !resolvedIntents) return false;
      const targetIntent = resolvedIntents.get(targetPlayer.id);
      const actual: 'move' | 'draw' = targetIntent?.type === 'draw' ? 'draw' : 'move';
      const success = actual === intent.predictedAction;
      events.push({
        type: 'prediction_result',
        by: player.id,
        targetId: targetPlayer.id,
        pen: 'thay_boi',
        success,
      });
      if (success) {
        player.bonusMoveTurns = 1;
        player.bonusMoveJustApplied = true;
        events.push({
          type: 'status_applied',
          by: player.id,
          targetId: player.id,
          status: 'bonus_move',
          turns: 1,
        });
      }
      return false;
    }

    case 'tinh_ban': {
      const targetPlayer = state.players.find(
        (p) => p.id === intent.targetPlayerId && !p.eliminated && p.id !== player.id
      );
      if (!targetPlayer || !intent.predictedAction) return false;
      state.pendingPredictions = [
        ...(state.pendingPredictions ?? []),
        {
          id: `pred_${state.turn}_${player.id}`,
          casterId: player.id,
          targetId: targetPlayer.id,
          predictedAction: intent.predictedAction,
          resolveOnTurn: state.turn + 1,
        },
      ];
      return false;
    }

    case 'si_vi': {
      player.swiftMoveTurns = pen.duration;
      player.swiftMoveJustApplied = true;
      events.push({
        type: 'status_applied',
        by: player.id,
        targetId: player.id,
        status: 'swift_move',
        turns: pen.duration,
      });
      return false;
    }

    case 'loc_xoay': {
      const cw = intent.direction === 'right';
      const rotatedMarks: BoardMark[] = [];
      for (const m of state.marks) {
        const nx = cw ? BOARD_SIZE - 1 - m.pos.y : m.pos.y;
        const ny = cw ? m.pos.x : BOARD_SIZE - 1 - m.pos.x;
        const np = { x: nx, y: ny };
        if (isRemovedCell(state, np)) continue;
        if (coordsEqual(np, CENTER) && isForbiddenOnCenter(m.type)) continue;
        rotatedMarks.push({ ...m, pos: np });
      }
      state.marks = rotatedMarks;
      cleanupOrphanedPortals(state, events, player.id);
      return false;
    }

    case 'thu_dien': {
      state.blackoutTurns = pen.duration;
      state.blackoutJustApplied = true;
      state.blackoutCasterId = player.id;
      state.revealTurns = Math.max(state.revealTurns ?? 0, 1);
      state.revealJustApplied = true;
      events.push({
        type: 'status_applied',
        by: player.id,
        targetId: player.id,
        status: 'blackout',
        turns: pen.duration,
      });
      return false;
    }

    case 'thuc_thoi': {
      if (isPlayerAnchored(player)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...player.pos },
          reason: 'sealed',
        });
        return false;
      }
      const dest = findRandomEmptyCell(state, true);
      if (dest) {
        const from = { ...player.pos };
        player.pos = dest;
        events.push({ type: 'teleport', playerId: player.id, pen: 'thuc_thoi', from, to: dest });
        triggerLandingEffect(player, null, state, events);
      }
      return false;
    }

    case 're_muc': {
      // Collect valid empty cells for marks (not CENTER, not removedCells)
      const cellPool: Coord[] = [];
      for (let y = 0; y < BOARD_SIZE; y++) {
        for (let x = 0; x < BOARD_SIZE; x++) {
          const c = { x, y };
          if (coordsEqual(c, CENTER) || isRemovedCell(state, c)) continue;
          cellPool.push(c);
        }
      }
      const shuffledCells = shuffleWithRng(cellPool, state.rngState);
      state.rngState = shuffledCells.nextState;

      const newMarks: BoardMark[] = [];
      for (let i = 0; i < state.marks.length && i < shuffledCells.items.length; i++) {
        newMarks.push({ ...state.marks[i], pos: shuffledCells.items[i] });
      }
      state.marks = newMarks;

      // Shuffle edges onto random non-overlapping edges preserving Exit Law
      if (state.edges.length > 0) {
        const edgePool: EdgeCoord[] = [];
        for (let y = 0; y < BOARD_SIZE; y++) {
          for (let x = 0; x < BOARD_SIZE; x++) {
            if (y < BOARD_SIZE - 1) edgePool.push({ x, y, orientation: 'h' });
            if (x < BOARD_SIZE - 1) edgePool.push({ x, y, orientation: 'v' });
          }
        }
        const shuffledEdges = shuffleWithRng(edgePool, state.rngState);
        state.rngState = shuffledEdges.nextState;
        const placed: EdgeMark[] = [];
        let cursor = 0;
        for (const oldEdge of state.edges) {
          while (cursor < shuffledEdges.items.length) {
            const candidate = shuffledEdges.items[cursor++];
            const nextEdge: EdgeMark = {
              ...oldEdge,
              x: candidate.x,
              y: candidate.y,
              orientation: candidate.orientation,
            };
            const testEdges = [...placed, nextEdge];
            if (checkPermanentExitLaw(testEdges, state.players, state.removedCells)) {
              placed.push(nextEdge);
              break;
            }
          }
        }
        state.edges = placed;
      }

      // Caster gains 1-turn immunity so shuffled traps don't backfire on self
      player.immuneTurns = Math.max(player.immuneTurns, 1);
      player.immuneJustApplied = true;

      // Trigger marks that landed directly on an active player
      for (const p of state.players) {
        if (!p.eliminated) {
          triggerLandingEffect(p, null, state, events);
        }
      }
      return false;
    }

    case 'nam_cham': {
      for (const op of state.players) {
        if (op.eliminated || op.id === player.id) continue;
        if (isPlayerImmune(op) || isPlayerAnchored(op) || isPlayerMirrorActive(op)) continue;
        pushPlayerToward(op, player.pos, 2, state, events, 'effect');
        op.gluedTurns = Math.max(op.gluedTurns, 1);
        op.gluedJustApplied = true;
        events.push({
          type: 'status_applied',
          by: player.id,
          targetId: op.id,
          status: 'glued',
          turns: 1,
        });
      }
      return false;
    }

    case 'buoc_nhay': {
      if (isPlayerAnchored(player)) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: { ...player.pos },
          reason: 'sealed',
        });
        return false;
      }
      const dir = intent.direction ?? 'right';
      let dest = { ...player.pos };
      let firstBlockReason: 'oob' | 'wall' | 'occupied' | null = null;
      let midCell: Coord | null = null;
      for (let i = 1; i <= 2; i++) {
        const next = stepInDirection(dest, dir, 1);
        if (!isInBounds(next) || coordsEqual(next, CENTER) || isRemovedCell(state, next)) {
          if (i === 1) firstBlockReason = 'oob';
          break;
        }
        if (isEdgeBlocked(state.edges, dest, dir) && !isPlayerPhasing(player)) {
          if (i === 1) firstBlockReason = 'wall';
          break;
        }
        if (isOccupiedByOtherPlayer(state.players, next, player.id, false)) {
          if (i === 1) firstBlockReason = 'occupied';
          break;
        }
        if (i === 1) midCell = next;
        dest = next;
      }
      if (!coordsEqual(player.pos, dest)) {
        const from = { ...player.pos };
        // Check intermediate cell hazards if leaping 2 cells
        if (midCell && !coordsEqual(midCell, dest)) {
          const midMark = findMarkAt(state.marks, midCell);
          if (
            midMark &&
            (midMark.type === 'glue' ||
              midMark.type === 'mud' ||
              midMark.type === 'quicksand' ||
              midMark.type === 'trap' ||
              midMark.type === 'spike' ||
              midMark.type === 'mine' ||
              midMark.type === 'sinkhole' ||
              midMark.type === 'steel_net' ||
              midMark.type === 'black_zone')
          ) {
            player.pos = midCell;
            events.push({
              type: 'teleport',
              playerId: player.id,
              pen: 'buoc_nhay',
              from,
              to: { ...midCell },
            });
            triggerLandingEffect(player, dir, state, events);
            return false;
          }
        }
        player.pos = dest;
        events.push({
          type: 'teleport',
          playerId: player.id,
          pen: 'buoc_nhay',
          from,
          to: { ...dest },
        });
        triggerLandingEffect(player, dir, state, events);
      } else if (firstBlockReason) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: stepInDirection(player.pos, dir, 1),
          reason: firstBlockReason,
        });
      }
      return false;
    }

    case 'thien_thach': {
      const target = intent.targetCell;
      if (
        !target ||
        !isInBounds(target) ||
        coordsEqual(target, CENTER) ||
        manhattan(player.pos, target) > pen.range
      ) {
        events.push({
          type: 'move_bounced',
          playerId: player.id,
          attempted: target ? { ...target } : { ...player.pos },
          reason: 'oob',
        });
        return false;
      }
      placeMark(state, events, player.id, target, 'meteor_zone', pen.duration, false);
      return false;
    }
  }
  return false;
}

export function resolveTurn(
  prevState: GameState,
  intents: Record<PlayerId, PlayerIntent>
): GameState {
  if (prevState.status !== 'playing') {
    return prevState;
  }

  const state = cloneState(prevState);
  const events: TurnEvent[] = [];
  const lastTurnActions: Record<PlayerId, LastTurnAction> = {};
  const startPositions = new Map<PlayerId, Coord>(
    state.players.map((p) => [p.id, { ...p.pos }])
  );
  const resolvedIntents = new Map<PlayerId, MoveIntent | DrawIntent>();

  // 0. Handle AFK / AutoIntent & eliminations
  const eliminatedCells = getEliminatedPlayerCells(state.players);
  const eliminatedThisTurn: PlayerState[] = [];
  for (const player of state.players) {
    if (player.eliminated) continue;
    const rawIntent = intents[player.id] ?? { type: 'auto' };

    if (rawIntent.type === 'auto') {
      player.consecutiveAfk += 1;
      if (player.consecutiveAfk >= ECONOMY_CONFIG.match.maxConsecutiveAfkTurns) {
        player.eliminated = true;
        player.forfeited = true;
        eliminatedCells.add(coordKey(player.pos));
        eliminatedThisTurn.push(player);
        events.push({ type: 'player_eliminated', playerId: player.id, reason: 'afk' });
        lastTurnActions[player.id] = {
          playerId: player.id,
          type: 'forfeit',
          affected: {
            cells: [{ ...player.pos }],
            edges: [],
            coordLabel: formatCellCoord(player.pos),
          },
        };
        continue;
      }

      const dirs = getShortestPathDirections(player.pos, CENTER, state.edges, {
        blockedCells: eliminatedCells,
      });
      let chosenDir: Direction = 'right';
      if (dirs.length > 0) {
        const res = nextInt(state.rngState, dirs.length);
        state.rngState = res.nextState;
        chosenDir = dirs[res.value];
      }
      resolvedIntents.set(player.id, { type: 'move', direction: chosenDir });
      lastTurnActions[player.id] = {
        playerId: player.id,
        type: 'auto',
        direction: chosenDir,
      };
    } else {
      player.consecutiveAfk = 0;
      resolvedIntents.set(player.id, rawIntent);
      if (rawIntent.type === 'move') {
        lastTurnActions[player.id] = {
          playerId: player.id,
          type: 'move',
          direction: rawIntent.direction,
        };
      } else {
        lastTurnActions[player.id] = {
          playerId: player.id,
          type: 'draw',
          penId: player.currentPen,
          ...(rawIntent.direction ? { direction: rawIntent.direction } : {}),
          ...(rawIntent.targetCell ? { target: { ...rawIntent.targetCell } } : {}),
          ...(rawIntent.targetEdge ? { targetEdge: { ...rawIntent.targetEdge } } : {}),
          ...(rawIntent.targetPlayerId ? { targetPlayerId: rawIntent.targetPlayerId } : {}),
        };
      }
    }
  }

  // Check last-standing win after AFK eliminations
  const activeAfterAfk = state.players.filter((p) => !p.eliminated);
  if (activeAfterAfk.length === 1) {
    state.status = 'finished';
    state.winnerId = activeAfterAfk[0].id;
    state.winReason = 'last_standing';
    events.push({
      type: 'match_finished',
      winnerId: activeAfterAfk[0].id,
      reason: 'last_standing',
    });
    state.lastTurnEvents = events;
    state.lastTurnActions = lastTurnActions;
    return state;
  }
  if (activeAfterAfk.length === 0) {
    const candidates = eliminatedThisTurn.length > 0 ? eliminatedThisTurn : state.players;
    let bestDist = Infinity;
    const scored = candidates.map((p) => {
      const bfs = bfsDistance(p.pos, CENTER, state.edges);
      const dist = Number.isFinite(bfs) ? bfs : manhattan(p.pos, CENTER);
      if (dist < bestDist) bestDist = dist;
      return { player: p, dist };
    });
    const closest = scored.filter((s) => s.dist === bestDist).map((s) => s.player);
    let winner = closest[0];
    if (closest.length > 1) {
      const res = nextInt(state.rngState, closest.length);
      state.rngState = res.nextState;
      winner = closest[res.value];
    }
    state.status = 'finished';
    state.winnerId = winner.id;
    state.winReason = 'last_standing';
    events.push({
      type: 'match_finished',
      winnerId: winner.id,
      reason: 'last_standing',
    });
    state.lastTurnEvents = events;
    state.lastTurnActions = lastTurnActions;
    return state;
  }

  // 1. Resolve Draw phase (Tier 1 -> Tier 2 -> Tier 3 -> Tier 4)
  const drawers = activeAfterAfk.filter((p) => {
    if (resolvedIntents.get(p.id)?.type !== 'draw') return false;
    // Bút Giải (giai_an) can be cast even while silenced or stunned
    if (p.currentPen === 'giai_an') return true;
    if (p.stunnedTurns && p.stunnedTurns > 0 && !p.stunnedJustApplied) return false;
    if (p.silencedTurns && p.silencedTurns > 0 && !p.silencedJustApplied) return false;
    return true;
  });
  const skipPenDraw = new Set<PlayerId>();
  const executedDrawers = new Set<PlayerId>();
  for (const tier of [1, 2, 3, 4] as const) {
    const tierDrawers = drawers.filter(
      (p) => !executedDrawers.has(p.id) && PENS[p.currentPen].tier === tier
    );
    if (tierDrawers.length === 0) continue;

    const shuffled = shuffleWithRng(tierDrawers, state.rngState);
    state.rngState = shuffled.nextState;

    for (const player of shuffled.items) {
      executedDrawers.add(player.id);
      const intent = resolvedIntents.get(player.id) as DrawIntent;
      const shouldSkip = resolveDrawForPlayer(player, intent, state, events, resolvedIntents);
      if (shouldSkip === true) skipPenDraw.add(player.id);
    }
  }

  // Draw new pens for everyone who chose Draw (except mat_do keeping copied pen)
  for (const player of drawers) {
    if (skipPenDraw.has(player.id)) continue;
    const usedPen = player.currentPen;
    const { nextPen, nextState } = drawNextPen(player.deck, usedPen, state.rngState);
    state.rngState = nextState;
    player.currentPen = nextPen;
    events.push({ type: 'pen_drawn', by: player.id, usedPen, nextPen });
  }

  // 1.5. Recoil from chi_kim (launch back 2 cells opposite to last step)
  for (const p of activeAfterAfk) {
    if (
      p.recoilTurns &&
      p.recoilTurns > 0 &&
      !p.recoilJustApplied &&
      p.recoilDir &&
      !(p.stunnedTurns && p.stunnedTurns > 0 && !p.stunnedJustApplied) &&
      !(p.gluedTurns > 0 && !p.gluedJustApplied) &&
      !(p.sealedTurns > 0 && !p.sealedJustApplied)
    ) {
      const dir = p.recoilDir;
      for (let step = 0; step < 2; step++) {
        const next = stepInDirection(p.pos, dir, 1);
        if (
          !isInBounds(next) ||
          isRemovedCell(state, next) ||
          (isEdgeBlocked(state.edges, p.pos, dir) && !isPlayerPhasing(p)) ||
          isOccupiedByOtherPlayer(state.players, next, p.id, true)
        ) {
          break;
        }
        const from = { ...p.pos };
        p.pos = next;
        events.push({ type: 'player_moved', playerId: p.id, from, to: next, reason: 'effect' });
      }
      triggerLandingEffect(p, dir, state, events);
      p.recoilDir = undefined;
    }
  }

  // 2. Resolve Move phase (Simultaneous; includes gian_lan secondaryMove)
  const moverEntries: Array<{ player: PlayerState; dir: Direction }> = [];
  for (const p of activeAfterAfk) {
    if (p.stunnedTurns && p.stunnedTurns > 0 && !p.stunnedJustApplied) continue;
    if (p.drawOnlyTurns && p.drawOnlyTurns > 0 && !p.drawOnlyJustApplied) {
      if (resolvedIntents.get(p.id)?.type === 'move') {
        events.push({
          type: 'move_bounced',
          playerId: p.id,
          attempted: { ...p.pos },
          reason: 'sealed',
        });
      }
      continue;
    }
    const intent = resolvedIntents.get(p.id);
    if (!intent) continue;
    if (intent.type === 'move') {
      moverEntries.push({ player: p, dir: intent.direction });
    } else if (
      intent.type === 'draw' &&
      intent.secondaryMove &&
      p.canMoveAndDraw &&
      !p.canMoveAndDrawJustApplied
    ) {
      moverEntries.push({ player: p, dir: intent.secondaryMove });
    }
  }
  interface MoveAttempt {
    player: PlayerState;
    dir: Direction;
    target: Coord;
    bounced: boolean;
  }

  const attempts = new Map<PlayerId, MoveAttempt>();
  for (const { player, dir } of moverEntries) {
    const target = stepInDirection(player.pos, dir, 1);

    if (player.sealedTurns > 0 && !player.sealedJustApplied) {
      events.push({ type: 'move_bounced', playerId: player.id, attempted: target, reason: 'sealed' });
      attempts.set(player.id, { player, dir, target, bounced: true });
      continue;
    }
    if (player.gluedTurns > 0 && !player.gluedJustApplied) {
      events.push({ type: 'move_bounced', playerId: player.id, attempted: target, reason: 'glued' });
      attempts.set(player.id, { player, dir, target, bounced: true });
      continue;
    }
    if (!isInBounds(target) || isRemovedCell(state, target)) {
      events.push({ type: 'move_bounced', playerId: player.id, attempted: target, reason: 'oob' });
      attempts.set(player.id, { player, dir, target, bounced: true });
      continue;
    }
    if (isEdgeBlocked(state.edges, player.pos, dir) && !isPlayerPhasing(player)) {
      events.push({ type: 'move_bounced', playerId: player.id, attempted: target, reason: 'wall' });
      attempts.set(player.id, { player, dir, target, bounced: true });
      continue;
    }

    attempts.set(player.id, { player, dir, target, bounced: false });
  }

  // Detect head-on swaps
  const activeAttempts = [...attempts.values()].filter((a) => !a.bounced);
  for (let i = 0; i < activeAttempts.length; i++) {
    for (let j = i + 1; j < activeAttempts.length; j++) {
      const a = activeAttempts[i];
      const b = activeAttempts[j];
      if (coordsEqual(a.target, b.player.pos) && coordsEqual(b.target, a.player.pos)) {
        a.bounced = true;
        b.bounced = true;
        events.push({ type: 'move_bounced', playerId: a.player.id, attempted: a.target, reason: 'swap' });
        events.push({ type: 'move_bounced', playerId: b.player.id, attempted: b.target, reason: 'swap' });
      }
    }
  }

  // Detect same-target collisions (exempt CENTER so center_tie can trigger)
  const centerKey = coordKey(CENTER);
  const targetGroups = new Map<string, MoveAttempt[]>();
  for (const a of attempts.values()) {
    if (a.bounced) continue;
    const k = coordKey(a.target);
    const group = targetGroups.get(k) ?? [];
    group.push(a);
    targetGroups.set(k, group);
  }
  for (const [key, group] of targetGroups.entries()) {
    if (key === centerKey) continue;
    if (group.length > 1) {
      for (const a of group) {
        a.bounced = true;
        events.push({
          type: 'move_bounced',
          playerId: a.player.id,
          attempted: a.target,
          reason: 'collision',
        });
      }
    }
  }

  // Iteratively bounce movers aiming at stationary/eliminated/bounced players
  let changed = true;
  while (changed) {
    changed = false;
    const stationaryCells = new Set<string>();
    for (const p of state.players) {
      const att = attempts.get(p.id);
      if (p.eliminated || !att || att.bounced) {
        if (!p.eliminated && coordsEqual(p.pos, CENTER)) continue;
        stationaryCells.add(coordKey(p.pos));
      }
    }

    for (const a of attempts.values()) {
      if (a.bounced) continue;
      if (stationaryCells.has(coordKey(a.target))) {
        a.bounced = true;
        changed = true;
        events.push({
          type: 'move_bounced',
          playerId: a.player.id,
          attempted: a.target,
          reason: 'occupied',
        });
      }
    }
  }

  // Apply valid steps
  const steppedMovers: MoveAttempt[] = [];
  for (const a of attempts.values()) {
    if (a.bounced) continue;
    const from = { ...a.player.pos };
    a.player.pos = { ...a.target };
    events.push({
      type: 'player_moved',
      playerId: a.player.id,
      from,
      to: { ...a.player.pos },
      reason: 'step',
    });
    steppedMovers.push(a);
  }

  // Trigger cell effects for movers who stepped (+ bonus 2nd step for si_vi / thay_boi / tinh_ban)
  for (const a of steppedMovers) {
    triggerLandingEffect(a.player, a.dir, state, events);
    const hasBonus =
      (a.player.swiftMoveTurns && a.player.swiftMoveTurns > 0 && !a.player.swiftMoveJustApplied) ||
      (a.player.bonusMoveTurns && a.player.bonusMoveTurns > 0 && !a.player.bonusMoveJustApplied);
    if (hasBonus && !coordsEqual(a.player.pos, CENTER) && !isPlayerAnchored(a.player)) {
      const next = stepInDirection(a.player.pos, a.dir, 1);
      if (
        isInBounds(next) &&
        !isRemovedCell(state, next) &&
        (!isEdgeBlocked(state.edges, a.player.pos, a.dir) || isPlayerPhasing(a.player)) &&
        !isOccupiedByOtherPlayer(state.players, next, a.player.id, true)
      ) {
        const from = { ...a.player.pos };
        a.player.pos = next;
        events.push({
          type: 'player_moved',
          playerId: a.player.id,
          from,
          to: next,
          reason: 'step',
        });
        triggerLandingEffect(a.player, a.dir, state, events);
      }
    }
  }

  // Trigger clown_box (but_he) proximity scare (range <= 1)
  const clownBoxes = state.marks.filter((m) => m.type === 'clown_box');
  for (const box of clownBoxes) {
    if (!state.marks.some((m) => m.id === box.id)) continue;
    const nearby = state.players.filter(
      (p) => !p.eliminated && !isPlayerImmune(p) && manhattan(p.pos, box.pos) <= 1
    );
    if (nearby.length > 0) {
      state.marks = state.marks.filter((m) => m.id !== box.id);
      for (const victim of nearby) {
        const dir = coordsEqual(victim.pos, box.pos)
          ? directionAwayFrom(victim.startCorner, box.pos)
          : directionAwayFrom(box.pos, victim.pos);
        const dest = stepInDirection(victim.pos, dir, 1);
        if (
          isInBounds(dest) &&
          !isRemovedCell(state, dest) &&
          (!isEdgeBlocked(state.edges, victim.pos, dir) || isPlayerPhasing(victim)) &&
          !isOccupiedByOtherPlayer(state.players, dest, victim.id, true)
        ) {
          const from = { ...victim.pos };
          victim.pos = dest;
          events.push({ type: 'player_moved', playerId: victim.id, from, to: dest, reason: 'trap' });
        }
      }
    }
  }

  // 2.5. Resolve 2-phase setup marks (meteor_zone & rainbow_beacon) right before expiry
  const expiringMeteors = state.marks.filter(
    (m) => m.type === 'meteor_zone' && m.remainingTurns === 1
  );
  for (const zone of expiringMeteors) {
    if (!state.marks.some((m) => m.id === zone.id)) continue;

    // Erase all marks in 3x3 around meteor_zone (including meteor_zone itself)
    const keptMarks: BoardMark[] = [];
    for (const m of state.marks) {
      if (Math.abs(m.pos.x - zone.pos.x) <= 1 && Math.abs(m.pos.y - zone.pos.y) <= 1) {
        events.push({
          type: 'mark_erased',
          by: zone.ownerId,
          markId: m.id,
          pos: { ...m.pos },
          markType: m.type,
        });
      } else {
        keptMarks.push(m);
      }
    }
    state.marks = keptMarks;
    cleanupOrphanedPortals(state, events, zone.ownerId);

    // Erase all edges touching 3x3
    const keptEdges: EdgeMark[] = [];
    for (const e of state.edges) {
      if (edgeTouches3x3(e, zone.pos)) {
        events.push({
          type: 'edge_erased',
          by: zone.ownerId,
          edgeId: e.id,
          edge: { x: e.x, y: e.y, orientation: e.orientation },
        });
      } else {
        keptEdges.push(e);
      }
    }
    state.edges = keptEdges;

    // Push any non-immune opponent inside 3x3 1 cell away from CENTER (if unobstructed)
    for (const p of state.players) {
      if (p.eliminated || p.id === zone.ownerId || isPlayerImmune(p)) continue;
      if (Math.abs(p.pos.x - zone.pos.x) > 1 || Math.abs(p.pos.y - zone.pos.y) > 1) continue;

      const curCenterDist = manhattan(p.pos, CENTER);
      const pushDirs = [...ALL_DIRECTIONS]
        .map((dir) => ({ dir, next: stepInDirection(p.pos, dir, 1) }))
        .filter(({ next }) => isInBounds(next) && manhattan(next, CENTER) > curCenterDist)
        .sort((a, b) => manhattan(b.next, CENTER) - manhattan(a.next, CENTER));

      for (const { dir, next } of pushDirs) {
        if (
          (!isEdgeBlocked(state.edges, p.pos, dir) || isPlayerPhasing(p)) &&
          !isOccupiedByOtherPlayer(state.players, next, p.id)
        ) {
          const from = { ...p.pos };
          p.pos = next;
          events.push({
            type: 'player_moved',
            playerId: p.id,
            from,
            to: { ...next },
            reason: 'trap',
          });
          break;
        }
      }
      p.gluedTurns = Math.max(p.gluedTurns, 1);
      p.gluedJustApplied = true;
      events.push({
        type: 'status_applied',
        by: zone.ownerId,
        targetId: p.id,
        status: 'glued',
        turns: 1,
      });
    }
  }

  const expiringBeacons = state.marks.filter(
    (m) => m.type === 'rainbow_beacon' && m.remainingTurns === 1
  );
  for (const beacon of expiringBeacons) {
    if (!state.marks.some((m) => m.id === beacon.id)) continue;
    state.marks = state.marks.filter((m) => m.id !== beacon.id);

    const owner = state.players.find((p) => p.id === beacon.ownerId);
    if (
      owner &&
      !owner.eliminated &&
      !isPlayerAnchored(owner) &&
      !isOccupiedByOtherPlayer(state.players, beacon.pos, owner.id)
    ) {
      const from = { ...owner.pos };
      owner.pos = { ...beacon.pos };
      events.push({
        type: 'teleport',
        playerId: owner.id,
        pen: 'cau_vong',
        from,
        to: { ...beacon.pos },
      });
    }
  }

  // Resolve expiring void_dot marks (ma_luong): remove cell from board if Exit Law holds
  const expiringVoids = state.marks.filter(
    (m) => m.type === 'void_dot' && m.remainingTurns === 1
  );
  for (const dot of expiringVoids) {
    if (!state.marks.some((m) => m.id === dot.id)) continue;
    state.marks = state.marks.filter((m) => m.id !== dot.id);
    if (
      !coordsEqual(dot.pos, CENTER) &&
      !isRemovedCell(state, dot.pos) &&
      !state.players.some((p) => !p.eliminated && coordsEqual(p.pos, dot.pos))
    ) {
      const nextRemoved = [...(state.removedCells ?? []), { ...dot.pos }];
      if (checkPermanentExitLaw(state.edges, state.players, nextRemoved)) {
        state.removedCells = nextRemoved;
        events.push({ type: 'cell_removed', by: dot.ownerId, pos: { ...dot.pos } });
      }
    }
  }

  // Resolve tinh_ban pending predictions scheduled for this turn
  if (state.pendingPredictions && state.pendingPredictions.length > 0) {
    const remainingPreds = [];
    for (const pred of state.pendingPredictions) {
      if (pred.resolveOnTurn === state.turn) {
        const caster = state.players.find((p) => p.id === pred.casterId && !p.eliminated);
        const target = state.players.find((p) => p.id === pred.targetId && !p.eliminated);
        if (caster && target) {
          const targetIntent = resolvedIntents.get(target.id);
          const actual: 'move' | 'draw' = targetIntent?.type === 'draw' ? 'draw' : 'move';
          const success = actual === pred.predictedAction;
          events.push({
            type: 'prediction_result',
            by: caster.id,
            targetId: target.id,
            pen: 'tinh_ban',
            success,
          });
          if (success) {
            pushPlayerToward(caster, CENTER, 1, state, events, 'effect');
          } else if (!isPlayerImmune(caster)) {
            caster.stunnedTurns = Math.max(caster.stunnedTurns ?? 0, 1);
            caster.stunnedJustApplied = true;
            events.push({
              type: 'status_applied',
              by: caster.id,
              targetId: caster.id,
              status: 'stunned',
              turns: 1,
            });
          }
        }
      } else {
        remainingPreds.push(pred);
      }
    }
    state.pendingPredictions = remainingPreds;
  }

  // 3. Expire marks, edges, and statuses
  state.marks = state.marks
    .map((m) => ({
      ...m,
      remainingTurns: m.remainingTurns >= 999 ? m.remainingTurns : m.remainingTurns - 1,
      ...(m.activatesInTurns && m.activatesInTurns > 0
        ? { activatesInTurns: m.activatesInTurns - 1 }
        : {}),
    }))
    .filter((m) => m.remainingTurns > 0);

  state.edges = state.edges
    .map((e) => ({
      ...e,
      remainingTurns: e.remainingTurns >= 999 ? e.remainingTurns : e.remainingTurns - 1,
    }))
    .filter((e) => e.remainingTurns > 0);

  for (const p of state.players) {
    if (p.gluedJustApplied) {
      p.gluedJustApplied = false;
    } else if (p.gluedTurns > 0) {
      p.gluedTurns -= 1;
    }

    if (p.sealedJustApplied) {
      p.sealedJustApplied = false;
    } else if (p.sealedTurns > 0) {
      p.sealedTurns -= 1;
    }

    if (p.immuneJustApplied) {
      p.immuneJustApplied = false;
    } else if (p.immuneTurns > 0) {
      p.immuneTurns -= 1;
    }

    if (p.phaseJustApplied) {
      p.phaseJustApplied = false;
    } else if (p.phaseTurns > 0) {
      p.phaseTurns -= 1;
    }

    if (p.mirrorJustApplied) {
      p.mirrorJustApplied = false;
    } else if (p.mirrorTurns && p.mirrorTurns > 0) {
      p.mirrorTurns -= 1;
    }

    if (p.anchoredJustApplied) {
      p.anchoredJustApplied = false;
    } else if (p.anchoredTurns && p.anchoredTurns > 0) {
      p.anchoredTurns -= 1;
    }

    if (p.canMoveAndDrawJustApplied) {
      p.canMoveAndDrawJustApplied = false;
    } else if (p.canMoveAndDraw) {
      p.canMoveAndDraw = false;
    }

    if (p.silencedJustApplied) {
      p.silencedJustApplied = false;
    } else if (p.silencedTurns && p.silencedTurns > 0) {
      p.silencedTurns -= 1;
    }

    if (p.stunnedJustApplied) {
      p.stunnedJustApplied = false;
    } else if (p.stunnedTurns && p.stunnedTurns > 0) {
      p.stunnedTurns -= 1;
    }

    if (p.drawOnlyJustApplied) {
      p.drawOnlyJustApplied = false;
    } else if (p.drawOnlyTurns && p.drawOnlyTurns > 0) {
      p.drawOnlyTurns -= 1;
    }

    if (p.swiftMoveJustApplied) {
      p.swiftMoveJustApplied = false;
    } else if (p.swiftMoveTurns && p.swiftMoveTurns > 0) {
      p.swiftMoveTurns -= 1;
    }

    if (p.bonusMoveJustApplied) {
      p.bonusMoveJustApplied = false;
    } else if (p.bonusMoveTurns && p.bonusMoveTurns > 0) {
      p.bonusMoveTurns -= 1;
    }

    if (p.autoAdvanceJustApplied) {
      p.autoAdvanceJustApplied = false;
    } else if (p.autoAdvanceTurns && p.autoAdvanceTurns > 0) {
      p.autoAdvanceTurns -= 1;
    }

    if (p.recoilJustApplied) {
      p.recoilJustApplied = false;
    } else if (p.recoilTurns && p.recoilTurns > 0) {
      p.recoilTurns -= 1;
    }
  }

  if (state.revealJustApplied) {
    state.revealJustApplied = false;
  } else if (state.revealTurns && state.revealTurns > 0) {
    state.revealTurns -= 1;
  }

  if (state.blackoutJustApplied) {
    state.blackoutJustApplied = false;
  } else if (state.blackoutTurns && state.blackoutTurns > 0) {
    state.blackoutTurns -= 1;
    if (state.blackoutTurns === 0) {
      state.blackoutCasterId = undefined;
    }
  }

  // 4. Check win conditions
  const activeAtEnd = state.players.filter((p) => !p.eliminated);
  const centerPlayers = activeAtEnd.filter((p) => coordsEqual(p.pos, CENTER));

  if (centerPlayers.length === 1) {
    state.status = 'finished';
    state.winnerId = centerPlayers[0].id;
    state.winReason = 'center';
    events.push({ type: 'match_finished', winnerId: centerPlayers[0].id, reason: 'center' });
  } else if (centerPlayers.length > 1) {
    const contenders = centerPlayers.map((p) => p.id);
    state.status = 'tug_of_war';
    state.tugOfWar = {
      contenders,
      round: 1,
      maxRounds: ECONOMY_CONFIG.match.maxTugOfWarRounds,
      reason: 'center_tie',
      history: [],
    };
    events.push({ type: 'tug_of_war_started', contenders, reason: 'center_tie' });
  } else if (state.turn >= ECONOMY_CONFIG.match.maxTurns) {
    const elimCells = getEliminatedPlayerCells(state.players);
    let bestDist = Infinity;
    const scored = activeAtEnd.map((p) => {
      const bfs = bfsDistance(p.pos, CENTER, state.edges, { blockedCells: elimCells });
      const dist = Number.isFinite(bfs) ? bfs : manhattan(p.pos, CENTER);
      if (dist < bestDist) bestDist = dist;
      return { player: p, dist };
    });
    const closest = scored.filter((s) => s.dist === bestDist).map((s) => s.player);

    if (closest.length === 1) {
      state.status = 'finished';
      state.winnerId = closest[0].id;
      state.winReason = 'turn_limit';
      events.push({ type: 'match_finished', winnerId: closest[0].id, reason: 'turn_limit' });
    } else {
      const contenders = closest.map((p) => p.id);
      state.status = 'tug_of_war';
      state.tugOfWar = {
        contenders,
        round: 1,
        maxRounds: ECONOMY_CONFIG.match.maxTugOfWarRounds,
        reason: 'turn_limit_tie',
        history: [],
      };
      events.push({ type: 'tug_of_war_started', contenders, reason: 'turn_limit_tie' });
    }
  } else {
    state.turn += 1;
  }

  // Update movement trails (up to last 3 positions before current pos)
  for (const p of state.players) {
    const prevPos = startPositions.get(p.id);
    if (prevPos && !coordsEqual(p.pos, prevPos)) {
      p.trail = [...p.trail, prevPos].slice(-3);
    }
  }

  // Populate affected-area & coordinate metadata on lastTurnActions
  for (const p of state.players) {
    const action = lastTurnActions[p.id];
    if (!action || action.affected) continue;
    const startPos = startPositions.get(p.id) ?? p.pos;

    if (action.type === 'move' || action.type === 'auto') {
      const moved = !coordsEqual(startPos, p.pos);
      action.affected = {
        cells: moved ? [{ ...startPos }, { ...p.pos }] : [{ ...startPos }],
        edges: [],
        coordLabel: moved
          ? `${formatCellCoord(startPos)}->${formatCellCoord(p.pos)}`
          : formatCellCoord(startPos),
      };
    } else if (action.type === 'draw' && action.penId) {
      const targetPlayerStart = action.targetPlayerId
        ? startPositions.get(action.targetPlayerId)
        : undefined;
      const portalCells =
        action.penId === 'cong'
          ? events
              .filter(
                (ev): ev is Extract<TurnEvent, { type: 'mark_created' }> =>
                  ev.type === 'mark_created' && ev.by === p.id && ev.mark.type === 'portal'
              )
              .map((ev) => ev.mark.pos)
          : undefined;
      action.affected = getDrawAffectedArea(
        action.penId,
        startPos,
        {
          type: 'draw',
          direction: action.direction,
          targetCell: action.target,
          targetEdge: action.targetEdge,
          targetPlayerId: action.targetPlayerId,
        },
        p.pos,
        targetPlayerStart,
        portalCells
      );
    }
  }

  state.lastTurnEvents = events;
  state.lastTurnActions = lastTurnActions;
  return state;
}

function beatsChoice(a: TugOfWarChoice, b: TugOfWarChoice): boolean {
  return (
    (a === 'circle' && b === 'dot') ||
    (a === 'dot' && b === 'line') ||
    (a === 'line' && b === 'circle')
  );
}

export function resolveTugOfWar(
  prevState: GameState,
  choices: Record<PlayerId, TugOfWarChoice>
): GameState {
  if (prevState.status !== 'tug_of_war' || !prevState.tugOfWar) {
    return prevState;
  }

  const state = cloneState(prevState);
  const tow = state.tugOfWar!;
  const events: TurnEvent[] = [];

  const roundChoices: Record<PlayerId, TugOfWarChoice> = {};
  const allChoices: TugOfWarChoice[] = ['circle', 'dot', 'line'];
  for (const pid of tow.contenders) {
    if (choices[pid]) {
      roundChoices[pid] = choices[pid];
    } else {
      const res = nextInt(state.rngState, 3);
      state.rngState = res.nextState;
      roundChoices[pid] = allChoices[res.value];
    }
  }

  tow.history.push({ round: tow.round, choices: roundChoices });

  const unique = [...new Set(Object.values(roundChoices))];
  let nextContenders = [...tow.contenders];
  const isTie = unique.length !== 2;

  if (unique.length === 2) {
    const [c1, c2] = unique;
    const winningChoice = beatsChoice(c1, c2) ? c1 : c2;
    nextContenders = tow.contenders.filter((pid) => roundChoices[pid] === winningChoice);
  }

  tow.lastRoundResult = {
    round: tow.round,
    choices: roundChoices,
    winners: [...nextContenders],
    isTie,
  };

  if (nextContenders.length === 1) {
    state.status = 'finished';
    state.winnerId = nextContenders[0];
    state.winReason = 'tug_of_war';
    events.push({ type: 'match_finished', winnerId: nextContenders[0], reason: 'tug_of_war' });
  } else if (tow.round >= tow.maxRounds) {
    const res = nextInt(state.rngState, nextContenders.length);
    state.rngState = res.nextState;
    const winnerId = nextContenders[res.value];
    state.status = 'finished';
    state.winnerId = winnerId;
    state.winReason = 'tug_of_war';
    events.push({ type: 'match_finished', winnerId, reason: 'tug_of_war' });
  } else {
    tow.contenders = nextContenders;
    tow.round += 1;
  }

  state.lastTurnEvents = events;
  return state;
}

export function forfeitPlayer(prevState: GameState, playerId: PlayerId): GameState {
  if (prevState.status === 'finished') return prevState;
  const state = cloneState(prevState);
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.eliminated) return state;

  player.eliminated = true;
  player.forfeited = true;
  const events: TurnEvent[] = [{ type: 'player_eliminated', playerId, reason: 'forfeit' }];

  const active = state.players.filter((p) => !p.eliminated);
  if (state.status === 'tug_of_war' && state.tugOfWar) {
    state.tugOfWar.contenders = state.tugOfWar.contenders.filter((id) => id !== playerId);
  }

  if (active.length === 1) {
    state.status = 'finished';
    state.winnerId = active[0].id;
    state.winReason = 'last_standing';
    events.push({ type: 'match_finished', winnerId: active[0].id, reason: 'last_standing' });
  } else if (state.status === 'tug_of_war' && state.tugOfWar && state.tugOfWar.contenders.length === 1) {
    const winnerId = state.tugOfWar.contenders[0];
    state.status = 'finished';
    state.winnerId = winnerId;
    state.winReason = 'tug_of_war';
    events.push({ type: 'match_finished', winnerId, reason: 'tug_of_war' });
  }

  state.lastTurnEvents = events;
  state.lastTurnActions = {
    ...(state.lastTurnActions ?? {}),
    [playerId]: {
      playerId,
      type: 'forfeit',
      affected: {
        cells: [{ ...player.pos }],
        edges: [],
        coordLabel: formatCellCoord(player.pos),
      },
    },
  };
  return state;
}
