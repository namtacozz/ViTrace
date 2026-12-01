import type { MarkType, PenId } from '../config/pens';

export interface Coord {
  x: number;
  y: number;
}

export type Direction = 'up' | 'down' | 'left' | 'right';
export type PlayerId = string;
export type EdgeOrientation = 'h' | 'v';

export interface EdgeCoord {
  x: number;
  y: number;
  orientation: EdgeOrientation;
}

export interface EdgeMark {
  id: string;
  x: number;
  y: number;
  orientation: EdgeOrientation;
  ownerId: PlayerId;
  ownerSeat: number;
  remainingTurns: number;
  maxTurns: number;
}

export interface BoardMark {
  id: string;
  type: MarkType;
  ownerId: PlayerId;
  pos: Coord;
  remainingTurns: number;
  maxTurns: number;
  hidden: boolean;
  /** Shared pair identifier for Portal marks */
  pairId?: string;
  /** Push direction for Arrow (mui_ten) marks */
  direction?: Direction;
  /** Turns remaining until mark activates (e.g. cong 2-turn warmup) */
  activatesInTurns?: number;
}

export interface PlayerState {
  id: PlayerId;
  seatIndex: number;
  name: string;
  isBot: boolean;
  pos: Coord;
  startCorner: Coord;
  /** Up to last 3 positions before current pos */
  trail: Coord[];
  deck: PenId[];
  currentPen: PenId;
  eliminated: boolean;
  forfeited?: boolean;
  consecutiveAfk: number;
  gluedTurns: number;
  gluedJustApplied?: boolean;
  sealedTurns: number;
  sealedJustApplied?: boolean;
  immuneTurns: number;
  immuneJustApplied?: boolean;
  phaseTurns: number;
  phaseJustApplied?: boolean;
  mirrorTurns?: number;
  mirrorJustApplied?: boolean;
  anchoredTurns?: number;
  anchoredJustApplied?: boolean;
  canMoveAndDraw?: boolean;
  canMoveAndDrawJustApplied?: boolean;
  silencedTurns?: number;
  silencedJustApplied?: boolean;
  stunnedTurns?: number;
  stunnedJustApplied?: boolean;
  drawOnlyTurns?: number;
  drawOnlyJustApplied?: boolean;
  swiftMoveTurns?: number;
  swiftMoveJustApplied?: boolean;
  bonusMoveTurns?: number;
  bonusMoveJustApplied?: boolean;
  autoAdvanceTurns?: number;
  autoAdvanceJustApplied?: boolean;
  recoilDir?: Direction;
  recoilTurns?: number;
  recoilJustApplied?: boolean;
}

export interface MoveIntent {
  type: 'move';
  direction: Direction;
}

export interface DrawIntent {
  type: 'draw';
  targetCell?: Coord;
  secondaryCell?: Coord;
  targetEdge?: EdgeCoord;
  direction?: Direction;
  targetPlayerId?: PlayerId;
  dashSteps?: 1 | 2;
  predictedAction?: 'move' | 'draw';
  customEdges?: EdgeCoord[];
  /** Optional move direction in the same turn when gian_lan (canMoveAndDraw) is active */
  secondaryMove?: Direction;
  /** Optional nested draw parameters when mat_do immediately casts the copied pen */
  copiedIntent?: Omit<DrawIntent, 'type' | 'copiedIntent'>;
}

export interface AutoIntent {
  type: 'auto';
}

export type PlayerIntent = MoveIntent | DrawIntent | AutoIntent;

export type TugOfWarChoice = 'circle' | 'dot' | 'line';
export type GameStatus = 'playing' | 'tug_of_war' | 'finished';
export type WinReason = 'center' | 'last_standing' | 'turn_limit' | 'tug_of_war';

export type TurnEvent =
  | { type: 'mark_erased'; by: PlayerId; markId: string; pos: Coord; markType: MarkType }
  | {
      type: 'mark_pushed';
      by: PlayerId;
      markId: string;
      from: Coord;
      to: Coord | null;
      deletedReason?: 'oob' | 'exit_law' | 'center_forbidden';
    }
  | { type: 'mark_created'; by: PlayerId; mark: BoardMark }
  | { type: 'edge_created'; by: PlayerId; edge: EdgeMark }
  | { type: 'edge_erased'; by: PlayerId; edgeId: string; edge: EdgeCoord }
  | {
      type: 'edge_pushed';
      by: PlayerId;
      edgeId: string;
      from: EdgeCoord;
      to: EdgeCoord | null;
      deletedReason?: 'oob' | 'exit_law';
    }
  | { type: 'draw_blocked_exit_law'; by: PlayerId; pen: PenId; pos: Coord }
  | { type: 'pen_drawn'; by: PlayerId; usedPen: PenId; nextPen: PenId }
  | { type: 'teleport'; playerId: PlayerId; pen: PenId; from: Coord; to: Coord }
  | {
      type: 'status_applied';
      by: PlayerId;
      targetId: PlayerId;
      status:
        | 'immune'
        | 'phase'
        | 'sealed'
        | 'glued'
        | 'mirror'
        | 'move_and_draw'
        | 'reveal'
        | 'anchored'
        | 'cleanse'
        | 'silenced'
        | 'stunned'
        | 'draw_only'
        | 'swift_move'
        | 'bonus_move'
        | 'auto_advance'
        | 'blackout';
      turns: number;
    }
  | { type: 'cell_removed'; by: PlayerId; pos: Coord }
  | {
      type: 'prediction_result';
      by: PlayerId;
      targetId: PlayerId;
      pen: 'thay_boi' | 'tinh_ban';
      success: boolean;
    }
  | { type: 'marks_revealed'; by: PlayerId; count: number }
  | { type: 'mirror_reflected'; by: PlayerId; casterId: PlayerId; pen: PenId }
  | { type: 'pen_copied'; by: PlayerId; targetId: PlayerId; copiedPen: PenId }
  | {
      type: 'sinkhole_triggered';
      victimId: PlayerId;
      ownerId: PlayerId;
      pos: Coord;
      returnedTo: Coord;
    }
  | {
      type: 'player_moved';
      playerId: PlayerId;
      from: Coord;
      to: Coord;
      reason: 'step' | 'ice' | 'wax' | 'trap' | 'portal' | 'arrow' | 'sinkhole' | 'effect';
    }
  | {
      type: 'move_bounced';
      playerId: PlayerId;
      attempted: Coord;
      reason: 'wall' | 'oob' | 'occupied' | 'collision' | 'swap' | 'sealed' | 'glued' | 'portal_blocked' | 'immune' | 'mirror';
    }
  | {
      type: 'trap_triggered';
      victimId: PlayerId;
      trapOwnerId: PlayerId;
      trapPos: Coord;
      pushedTo: Coord;
    }
  | { type: 'glue_triggered'; victimId: PlayerId; glueOwnerId: PlayerId; pos: Coord }
  | { type: 'player_eliminated'; playerId: PlayerId; reason: 'afk' | 'forfeit' }
  | {
      type: 'tug_of_war_started';
      contenders: PlayerId[];
      reason: 'center_tie' | 'turn_limit_tie';
    }
  | { type: 'match_finished'; winnerId: PlayerId; reason: WinReason };

export interface TugOfWarState {
  contenders: PlayerId[];
  round: number;
  maxRounds: number;
  reason: 'center_tie' | 'turn_limit_tie';
  history: Array<{
    round: number;
    choices: Record<PlayerId, TugOfWarChoice>;
  }>;
  lastRoundResult?: {
    round: number;
    choices: Record<PlayerId, TugOfWarChoice>;
    winners: PlayerId[];
    isTie: boolean;
  };
}

export interface AffectedArea {
  cells: Coord[];
  edges: EdgeCoord[];
  /** Human-readable chess-like coordinate label (e.g. 'E5', 'A1-B1') */
  coordLabel?: string;
}

export interface LastTurnAction {
  playerId: PlayerId;
  type: 'move' | 'draw' | 'auto' | 'forfeit';
  direction?: Direction;
  penId?: PenId;
  target?: Coord;
  targetEdge?: EdgeCoord;
  targetPlayerId?: PlayerId;
  affected?: AffectedArea;
}

export interface PendingPrediction {
  id: string;
  casterId: PlayerId;
  targetId: PlayerId;
  predictedAction: 'move' | 'draw';
  resolveOnTurn: number;
}

export interface GameState {
  seed: number;
  rngState: number;
  turn: number;
  status: GameStatus;
  hasBots?: boolean;
  players: PlayerState[];
  marks: BoardMark[];
  edges: EdgeMark[];
  removedCells?: Coord[];
  tugOfWar?: TugOfWarState;
  winnerId: PlayerId | null;
  winReason: WinReason | null;
  lastTurnEvents: TurnEvent[];
  lastTurnActions: Record<PlayerId, LastTurnAction>;
  revealTurns?: number;
  revealJustApplied?: boolean;
  blackoutTurns?: number;
  blackoutJustApplied?: boolean;
  blackoutCasterId?: PlayerId;
  pendingPredictions?: PendingPrediction[];
}

export interface CreateGamePlayerInput {
  id: PlayerId;
  name: string;
  isBot?: boolean;
  deck?: PenId[];
}
