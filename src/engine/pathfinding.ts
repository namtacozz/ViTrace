import type { Coord, Direction, EdgeCoord, EdgeMark, PlayerState } from './types';

export const BOARD_SIZE = 9;
export const CENTER: Coord = { x: 4, y: 4 };
export const ALL_DIRECTIONS: readonly Direction[] = ['up', 'down', 'left', 'right'];

const DIR_DELTAS: Record<Direction, Coord> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function coordKey(c: Coord): string {
  return `${c.x},${c.y}`;
}

export function isInBounds(c: Coord): boolean {
  return c.x >= 0 && c.x < BOARD_SIZE && c.y >= 0 && c.y < BOARD_SIZE;
}

export function coordsEqual(a: Coord, b: Coord): boolean {
  return a.x === b.x && a.y === b.y;
}

export function manhattan(a: Coord, b: Coord): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function stepInDirection(c: Coord, dir: Direction, steps = 1): Coord {
  const d = DIR_DELTAS[dir];
  return { x: c.x + d.x * steps, y: c.y + d.y * steps };
}

export function directionBetween(from: Coord, to: Coord): Direction | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy < 0) return 'up';
  if (dx === 0 && dy > 0) return 'down';
  if (dy === 0 && dx < 0) return 'left';
  if (dy === 0 && dx > 0) return 'right';
  return null;
}

export function isEdgeInBounds(e: EdgeCoord): boolean {
  if (e.orientation === 'h') {
    return e.x >= 0 && e.x < BOARD_SIZE && e.y >= 0 && e.y < BOARD_SIZE - 1;
  }
  return e.x >= 0 && e.x < BOARD_SIZE - 1 && e.y >= 0 && e.y < BOARD_SIZE;
}

export function edgesEqual(a: EdgeCoord, b: EdgeCoord): boolean {
  return a.x === b.x && a.y === b.y && a.orientation === b.orientation;
}

export function edgesShareVertex(a: EdgeCoord, b: EdgeCoord): boolean {
  const ptsA: Array<[number, number]> =
    a.orientation === 'h'
      ? [
          [a.x, a.y + 1],
          [a.x + 1, a.y + 1],
        ]
      : [
          [a.x + 1, a.y],
          [a.x + 1, a.y + 1],
        ];
  const ptsB: Array<[number, number]> =
    b.orientation === 'h'
      ? [
          [b.x, b.y + 1],
          [b.x + 1, b.y + 1],
        ]
      : [
          [b.x + 1, b.y],
          [b.x + 1, b.y + 1],
        ];
  return ptsA.some(([ax, ay]) => ptsB.some(([bx, by]) => ax === bx && ay === by));
}

export function edgeKey(e: EdgeCoord): string {
  return `${e.orientation}:${e.x},${e.y}`;
}

/**
 * Normalizes a (cell, side) pair into a canonical EdgeCoord.
 * 'h' at (x, y) is the horizontal gap between (x, y) and (x, y+1).
 * 'v' at (x, y) is the vertical gap between (x, y) and (x+1, y).
 */
export function normalizeEdge(cell: Coord, side: Direction): EdgeCoord | null {
  let edge: EdgeCoord;
  switch (side) {
    case 'up':
      edge = { x: cell.x, y: cell.y - 1, orientation: 'h' };
      break;
    case 'down':
      edge = { x: cell.x, y: cell.y, orientation: 'h' };
      break;
    case 'left':
      edge = { x: cell.x - 1, y: cell.y, orientation: 'v' };
      break;
    case 'right':
      edge = { x: cell.x, y: cell.y, orientation: 'v' };
      break;
  }
  return isEdgeInBounds(edge) ? edge : null;
}

/**
 * Returns the two cells adjacent to an EdgeCoord.
 */
export function getEdgeAdjacentCells(edge: EdgeCoord): [Coord, Coord] {
  if (edge.orientation === 'h') {
    return [
      { x: edge.x, y: edge.y },
      { x: edge.x, y: edge.y + 1 },
    ];
  }
  return [
    { x: edge.x, y: edge.y },
    { x: edge.x + 1, y: edge.y },
  ];
}

/**
 * Minimum Manhattan distance from `cell` to either cell bordering `edge`.
 */
export function edgeDistanceFromCell(cell: Coord, edge: EdgeCoord): number {
  const [c1, c2] = getEdgeAdjacentCells(edge);
  return Math.min(manhattan(cell, c1), manhattan(cell, c2));
}

export function isEdgeBlocked(
  edges: readonly EdgeMark[],
  from: Coord,
  dir: Direction
): boolean {
  const edge = normalizeEdge(from, dir);
  if (!edge) return false;
  return edges.some(
    (e) => e.x === edge.x && e.y === edge.y && e.orientation === edge.orientation
  );
}

export function getEliminatedPlayerCells(
  players: readonly PlayerState[],
  removedCells?: readonly Coord[]
): Set<string> {
  const set = new Set<string>();
  for (const p of players) {
    if (p.eliminated) {
      set.add(coordKey(p.pos));
    }
  }
  if (removedCells) {
    for (const c of removedCells) {
      set.add(coordKey(c));
    }
  }
  return set;
}

export interface PathfindingOptions {
  ignoreWalls?: boolean;
  blockedCells?: ReadonlySet<string>;
}

/**
 * BFS shortest path from `from` to `to` respecting EdgeMarks between adjacent cells.
 * Returns array of coordinates from the first step to `to` (excluding `from`).
 * Returns `[]` if `from` equals `to`. Returns `null` if unreachable.
 */
export function findShortestPath(
  from: Coord,
  to: Coord,
  edges: readonly EdgeMark[],
  options: PathfindingOptions = {}
): Coord[] | null {
  if (!isInBounds(from) || !isInBounds(to)) return null;
  if (coordsEqual(from, to)) return [];

  const edgeSet = new Set<string>();
  if (!options.ignoreWalls) {
    for (const e of edges) {
      edgeSet.add(edgeKey(e));
    }
  }

  const isStepBlocked = (curr: Coord, dir: Direction, next: Coord): boolean => {
    if (options.blockedCells?.has(coordKey(next))) return true;
    if (!options.ignoreWalls) {
      const edge = normalizeEdge(curr, dir);
      if (edge && edgeSet.has(edgeKey(edge))) return true;
    }
    return false;
  };

  const visited = new Set<string>([coordKey(from)]);
  const parent = new Map<string, Coord>();
  const queue: Coord[] = [from];
  let head = 0;

  while (head < queue.length) {
    const curr = queue[head++];
    for (const dir of ALL_DIRECTIONS) {
      const next = stepInDirection(curr, dir);
      if (!isInBounds(next)) continue;
      const nk = coordKey(next);
      if (visited.has(nk)) continue;
      if (isStepBlocked(curr, dir, next)) continue;

      visited.add(nk);
      parent.set(nk, curr);

      if (coordsEqual(next, to)) {
        const path: Coord[] = [];
        let trace: Coord | undefined = next;
        while (trace && !coordsEqual(trace, from)) {
          path.push(trace);
          trace = parent.get(coordKey(trace));
        }
        path.reverse();
        return path;
      }

      queue.push(next);
    }
  }

  return null;
}

export function bfsDistance(
  from: Coord,
  to: Coord,
  edges: readonly EdgeMark[],
  options: PathfindingOptions = {}
): number {
  const path = findShortestPath(from, to, edges, options);
  return path ? path.length : Infinity;
}

/**
 * Returns all first-step directions from `from` that lie on a shortest path to `to`.
 */
export function getShortestPathDirections(
  from: Coord,
  to: Coord,
  edges: readonly EdgeMark[],
  options: PathfindingOptions = {}
): Direction[] {
  if (coordsEqual(from, to)) return [];

  const edgeSet = new Set<string>();
  if (!options.ignoreWalls) {
    for (const e of edges) {
      edgeSet.add(edgeKey(e));
    }
  }

  // Single reverse BFS from `to` to compute exact distances to all cells
  const distMap = new Map<string, number>();
  const toKey = coordKey(to);
  if (options.blockedCells?.has(toKey)) return [];

  distMap.set(toKey, 0);
  const queue: Coord[] = [to];
  let head = 0;

  while (head < queue.length) {
    const curr = queue[head++];
    const currDist = distMap.get(coordKey(curr))!;
    for (const dir of ALL_DIRECTIONS) {
      const prev = stepInDirection(curr, dir);
      if (!isInBounds(prev)) continue;
      const pk = coordKey(prev);
      if (distMap.has(pk)) continue;
      if (options.blockedCells?.has(pk)) continue;
      if (!options.ignoreWalls) {
        // Check edge between `curr` and `prev`
        const edge = normalizeEdge(curr, dir);
        if (edge && edgeSet.has(edgeKey(edge))) continue;
      }
      distMap.set(pk, currDist + 1);
      queue.push(prev);
    }
  }

  let bestDist = Infinity;
  const candidateDirs: { dir: Direction; dist: number }[] = [];

  for (const dir of ALL_DIRECTIONS) {
    const next = stepInDirection(from, dir);
    if (!isInBounds(next)) continue;
    const nk = coordKey(next);
    if (options.blockedCells?.has(nk)) continue;
    if (!options.ignoreWalls) {
      const edge = normalizeEdge(from, dir);
      if (edge && edgeSet.has(edgeKey(edge))) continue;
    }

    const d = distMap.get(nk) ?? Infinity;
    if (d < bestDist) {
      bestDist = d;
    }
    candidateDirs.push({ dir, dist: d });
  }

  if (bestDist === Infinity) return [];
  return candidateDirs.filter((c) => c.dist === bestDist).map((c) => c.dir);
}

/**
 * Exit Law (Luật Lối Thoát):
 * Every active (non-eliminated) player must have at least one walkable path to CENTER (4,4)
 * without crossing any EdgeMark.
 */
export function checkExitLaw(
  edges: readonly EdgeMark[],
  players: readonly PlayerState[],
  removedCells?: readonly Coord[]
): boolean {
  const blockedCells = getEliminatedPlayerCells(players, removedCells);
  for (const p of players) {
    if (p.eliminated) continue;
    const path = findShortestPath(p.pos, CENTER, edges, { blockedCells });
    if (!path) return false;
  }
  return true;
}
