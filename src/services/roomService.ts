import { onAuthStateChanged } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { PenId } from '../config/i18n';
import { auth, ensureSignedIn, getDb, isFirebaseConfigured, sha256Hex } from './firebase';
import type { PlayerProfile } from './profileService';
import { STARTER_DECK } from './profileService';

export type RoomMode = 'bot' | 'pass_and_play' | 'online';
export type RoomStatus = 'waiting' | 'countdown' | 'playing' | 'finished';
export type MoveDirection = 'up' | 'down' | 'left' | 'right';
export type TugChoice = 'circle' | 'dot' | 'line';
export type BotDifficulty = 'easy' | 'normal' | 'hard';

export interface RoomCoord {
  x: number;
  y: number;
}

export interface RoomTurnIntent {
  playerId: string;
  seatIndex: number;
  turn: number;
  type: 'move' | 'draw';
  direction?: MoveDirection;
  target?: RoomCoord;
  secondaryCell?: RoomCoord;
  targetEdge?: { x: number; y: number; orientation: 'h' | 'v' };
  customEdges?: Array<{ x: number; y: number; orientation: 'h' | 'v' }>;
  dashSteps?: 1 | 2;
  predictedAction?: 'move' | 'draw';
  targetPlayerId?: string;
  secondaryMove?: MoveDirection;
  submittedAt: number;
  commitHash?: string;
  intentJson?: string;
  salt?: string;
  revealed?: boolean;
  isBot?: boolean;
}

export interface RoomSeat {
  seatIndex: number;
  playerId: string;
  displayName: string;
  isBot: boolean;
  isHost: boolean;
  ready: boolean;
  deck: PenId[];
  connected: boolean;
  lastSeen?: number;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  playerColorIndex: number;
  text: string;
  createdAt: number;
}

export interface RoomData {
  code: string;
  mode: RoomMode;
  status: RoomStatus;
  maxPlayers: 2 | 3 | 4;
  hostId: string;
  seed: number;
  countdownEndsAt: number | null;
  seats: (RoomSeat | null)[];
  currentTurn: number;
  intents: Record<string, RoomTurnIntent>;
  tugChoices: Record<string, TugChoice>;
  tugChoiceMeta?: Record<
    string,
    {
      playerId: string;
      round: number;
      committed: boolean;
      revealed: boolean;
      commitHash?: string;
      choice?: TugChoice;
      salt?: string;
      isBot?: boolean;
    }
  >;
  matchStateJson: string | null;
  lastTurnIntentsJson?: string | null;
  isOfflineFallback: boolean;
  botDifficulty?: BotDifficulty;
  expiresAt: number;
  createdAt: number;
  updatedAt: number;
}

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BOT_NAMES = ['Cáo', 'Mèo', 'Gấu', 'Thỏ'];
const ROOM_TTL_MS = 24 * 60 * 60 * 1000;
export const HEARTBEAT_INTERVAL_MS = 20_000;
export const DISCONNECT_WARNING_MS = 30_000;
export const HOST_STALE_MS = 45_000;
export const DISCONNECT_FORFEIT_MS = 90_000;
const LOCAL_ROOMS_STORAGE_KEY = 'vitrace_local_rooms_v1';
const LOCAL_CHAT_STORAGE_PREFIX = 'vitrace_local_chat_v1_';
const MAX_CHAT_MESSAGES = 100;
const MAX_CHAT_TEXT_LENGTH = 300;

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return code;
}

export function isPlayerStale(
  seat: RoomSeat | null,
  now = Date.now(),
  thresholdMs = HOST_STALE_MS
): boolean {
  if (!seat || seat.isBot) return false;
  if (!seat.lastSeen) return false;
  return now - seat.lastSeen > thresholdMs;
}

function toMillis(val: unknown): number | undefined {
  if (typeof val === 'number') return val;
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return undefined;
}

function normalizeSeat(raw: RoomSeat | (Omit<RoomSeat, 'lastSeen'> & { lastSeen?: unknown })): RoomSeat {
  return {
    ...raw,
    lastSeen: toMillis(raw.lastSeen),
  };
}

function getPreferredLanguage(explicit?: 'vi' | 'en'): 'vi' | 'en' {
  if (explicit === 'vi' || explicit === 'en') return explicit;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem('vitrace_language');
      if (saved === 'en' || saved === 'vi') return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'vi';
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const result: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      (result as Record<string, unknown>)[k] = v;
    }
  }
  return result;
}

export function serializeIntentPayload(intent: RoomTurnIntent): string {
  return JSON.stringify({
    turn: intent.turn,
    type: intent.type,
    direction: intent.direction,
    target: intent.target,
    secondaryCell: intent.secondaryCell,
    targetEdge: intent.targetEdge,
    customEdges: intent.customEdges,
    dashSteps: intent.dashSteps,
    predictedAction: intent.predictedAction,
    targetPlayerId: intent.targetPlayerId,
    secondaryMove: intent.secondaryMove,
  });
}

interface StoredPendingIntent {
  intent: RoomTurnIntent;
  salt: string;
  commitHash: string;
}

interface StoredPendingTugChoice {
  playerId: string;
  round: number;
  choice: TugChoice;
  salt: string;
  commitHash: string;
}

class RoomService {
  private localRooms = new Map<string, RoomData>();
  private localListeners = new Map<string, Set<(room: RoomData | null) => void>>();
  private localChatMessages = new Map<string, ChatMessage[]>();
  private localChatListeners = new Map<string, Set<(messages: ChatMessage[]) => void>>();
  private countdownTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private pendingIntents = new Map<string, StoredPendingIntent>();
  private pendingTugChoices = new Map<string, StoredPendingTugChoice>();

  constructor() {
    this.cleanExpiredLocalRooms();
  }

  private cleanExpiredLocalRooms(): void {
    const now = Date.now();
    for (const [code, room] of this.localRooms.entries()) {
      if (room.expiresAt && room.expiresAt < now) {
        this.localRooms.delete(code);
      }
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(LOCAL_ROOMS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, RoomData>;
          const kept: Record<string, RoomData> = {};
          for (const [code, room] of Object.entries(parsed)) {
            if (room && (!room.expiresAt || room.expiresAt >= now)) {
              kept[code] = room;
            }
          }
          window.localStorage.setItem(LOCAL_ROOMS_STORAGE_KEY, JSON.stringify(kept));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  private emitLocal(code: string): void {
    const room = this.localRooms.get(code) ?? null;
    const listeners = this.localListeners.get(code);
    if (listeners) {
      listeners.forEach((fn) => fn(room ? { ...room, seats: [...room.seats] } : null));
    }
  }

  private getRoomRef(code: string) {
    const db = getDb();
    if (!db) return null;
    return doc(db, 'rooms', code.toUpperCase());
  }

  private async resolvePlayerId(fallbackDeviceId: string, useOnline: boolean): Promise<string> {
    if (!useOnline) return fallbackDeviceId;
    const uid = await ensureSignedIn();
    return uid ?? fallbackDeviceId;
  }

  public getActivePlayerId(fallbackDeviceId: string, useOnline = isFirebaseConfigured): string {
    if (!useOnline) return fallbackDeviceId;
    return auth?.currentUser?.uid ?? fallbackDeviceId;
  }

  public subscribeAuthUid(listener: (uid: string | null) => void): () => void {
    if (!auth || !isFirebaseConfigured) {
      listener(null);
      return () => {};
    }
    listener(auth.currentUser?.uid ?? null);
    return onAuthStateChanged(auth, (user) => {
      listener(user?.uid ?? null);
    });
  }

  public async createRoom(params: {
    mode: RoomMode;
    maxPlayers: 2 | 3 | 4;
    hostProfile: PlayerProfile;
    botCount?: number;
    botDifficulty?: BotDifficulty;
    language?: 'vi' | 'en';
  }): Promise<RoomData> {
    this.cleanExpiredLocalRooms();
    const code = generateRoomCode();
    const db = getDb();
    const useOnline = params.mode === 'online' && isFirebaseConfigured && db !== null;
    const hostId = await this.resolvePlayerId(params.hostProfile.deviceId, useOnline);
    const now = Date.now();
    const seats: (RoomSeat | null)[] = Array.from({ length: params.maxPlayers }, () => null);
    const lang = getPreferredLanguage(params.language);
    const playerLabel = lang === 'en' ? 'Player' : 'Người chơi';

    seats[0] = {
      seatIndex: 0,
      playerId: hostId,
      displayName: params.hostProfile.displayName,
      isBot: false,
      isHost: true,
      ready: true,
      deck: [...params.hostProfile.deck],
      connected: true,
      lastSeen: now,
    };

    if (params.mode === 'bot') {
      const botsToAdd = Math.min(params.maxPlayers - 1, params.botCount ?? params.maxPlayers - 1);
      for (let i = 1; i <= botsToAdd; i++) {
        seats[i] = {
          seatIndex: i,
          playerId: `bot-${code}-${i}`,
          displayName: `Bot ${BOT_NAMES[i % BOT_NAMES.length]}`,
          isBot: true,
          isHost: false,
          ready: true,
          deck: [...STARTER_DECK],
          connected: true,
          lastSeen: now,
        };
      }
    } else if (params.mode === 'pass_and_play') {
      for (let i = 1; i < params.maxPlayers; i++) {
        seats[i] = {
          seatIndex: i,
          playerId: `local-p${i + 1}`,
          displayName: `${playerLabel} ${i + 1}`,
          isBot: false,
          isHost: false,
          ready: true,
          deck: [...STARTER_DECK],
          connected: true,
          lastSeen: now,
        };
      }
    }

    const room: RoomData = {
      code,
      mode: params.mode,
      status: 'waiting',
      maxPlayers: params.maxPlayers,
      hostId,
      seed: Math.floor(Math.random() * 2147483647) + 1,
      countdownEndsAt: null,
      seats,
      currentTurn: 1,
      intents: {},
      tugChoices: {},
      matchStateJson: null,
      lastTurnIntentsJson: null,
      isOfflineFallback: params.mode === 'online' && !useOnline,
      botDifficulty:
        params.botDifficulty ?? (params.hostProfile.totalMatches < 3 ? 'easy' : 'normal'),
      expiresAt: now + ROOM_TTL_MS,
      createdAt: now,
      updatedAt: now,
    };

    if (useOnline && db) {
      const ref = doc(db, 'rooms', code);
      await setDoc(ref, room);
      const hostSeat = seats[0];
      if (hostSeat) {
        await setDoc(doc(db, 'rooms', code, 'players', hostSeat.playerId), {
          ...hostSeat,
          lastSeen: serverTimestamp(),
        });
      }
      return room;
    }

    this.localRooms.set(code, room);
    this.emitLocal(code);
    return room;
  }

  public async joinRoom(
    rawCode: string,
    profile: PlayerProfile
  ): Promise<{ ok: boolean; room?: RoomData; error?: 'invalid_code' | 'not_found' | 'room_full' }> {
    const code = rawCode.trim().toUpperCase();
    if (code.length !== 5) {
      return { ok: false, error: 'invalid_code' };
    }

    const db = getDb();
    if (isFirebaseConfigured && db) {
      const uid = await this.resolvePlayerId(profile.deviceId, true);
      const ref = doc(db, 'rooms', code);
      const myPlayerRef = doc(db, 'rooms', code, 'players', uid);

      return await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          return { ok: false as const, error: 'not_found' as const };
        }
        const room = snap.data() as RoomData;
        const myPlayerSnap = await tx.get(myPlayerRef);

        const roomSeats: (RoomSeat | null)[] = Array.from(
          { length: room.maxPlayers },
          (_, idx) => (room.seats[idx] ? normalizeSeat(room.seats[idx]!) : null)
        );

        const existingSeatIdx = roomSeats.findIndex((s) => s?.playerId === uid);
        if (myPlayerSnap.exists() || existingSeatIdx !== -1) {
          const existingSeat = myPlayerSnap.exists()
            ? normalizeSeat(myPlayerSnap.data() as RoomSeat)
            : roomSeats[existingSeatIdx]!;
          tx.set(
            myPlayerRef,
            { ...existingSeat, connected: true, lastSeen: serverTimestamp() },
            { merge: true }
          );
          if (existingSeat.seatIndex >= 0 && existingSeat.seatIndex < roomSeats.length) {
            roomSeats[existingSeat.seatIndex] = {
              ...existingSeat,
              connected: true,
              lastSeen: Date.now(),
            };
          }
          return { ok: true as const, room: { ...room, seats: roomSeats } };
        }

        if (room.status !== 'waiting') {
          return { ok: false as const, error: 'room_full' as const };
        }
        const openIdx = roomSeats.findIndex((s) => s === null);
        if (openIdx === -1) {
          return { ok: false as const, error: 'room_full' as const };
        }
        const now = Date.now();
        const newSeat: RoomSeat = {
          seatIndex: openIdx,
          playerId: uid,
          displayName: profile.displayName,
          isBot: false,
          isHost: false,
          ready: false,
          deck: [...profile.deck],
          connected: true,
          lastSeen: now,
        };
        const nextSeats = [...roomSeats];
        nextSeats[openIdx] = newSeat;
        tx.set(myPlayerRef, { ...newSeat, lastSeen: serverTimestamp() });
        tx.update(ref, {
          seats: nextSeats,
          updatedAt: serverTimestamp(),
        });
        return { ok: true as const, room: { ...room, seats: nextSeats } };
      });
    }

    const local = this.localRooms.get(code);
    if (!local) {
      return { ok: false, error: 'not_found' };
    }
    const existing = local.seats.findIndex((s) => s?.playerId === profile.deviceId);
    if (existing !== -1) {
      return { ok: true, room: local };
    }
    if (local.status !== 'waiting') {
      return { ok: false, error: 'room_full' };
    }
    const openIdx = local.seats.findIndex((s) => s === null);
    if (openIdx === -1) {
      return { ok: false, error: 'room_full' };
    }
    const nextSeats = [...local.seats];
    nextSeats[openIdx] = {
      seatIndex: openIdx,
      playerId: profile.deviceId,
      displayName: profile.displayName,
      isBot: false,
      isHost: false,
      ready: false,
      deck: [...profile.deck],
      connected: true,
      lastSeen: Date.now(),
    };
    const updated: RoomData = { ...local, seats: nextSeats, updatedAt: Date.now() };
    this.localRooms.set(code, updated);
    this.emitLocal(code);
    return { ok: true, room: updated };
  }

  public subscribeRoom(code: string, listener: (room: RoomData | null) => void): () => void {
    const upper = code.trim().toUpperCase();
    const localRoom = this.localRooms.get(upper);
    const db = getDb();

    if (!localRoom && isFirebaseConfigured && db) {
      let latestRoom: RoomData | null = null;
      let latestPlayers: Map<string, RoomSeat> = new Map();
      let latestIntents: Record<string, RoomTurnIntent> = {};
      let latestTugChoiceDocs: Array<{
        playerId: string;
        round?: number;
        committed: boolean;
        revealed: boolean;
        commitHash?: string;
        choice?: TugChoice;
        salt?: string;
        isBot?: boolean;
      }> = [];
      let subscribedTurn: number | null = null;
      let unsubIntents: Unsubscribe | null = null;

      const emitCombined = () => {
        if (!latestRoom) {
          listener(null);
          return;
        }
        const seats: (RoomSeat | null)[] = Array.from({ length: latestRoom.maxPlayers }, () => null);
        if (latestPlayers.size > 0) {
          latestPlayers.forEach((seat) => {
            if (seat.seatIndex >= 0 && seat.seatIndex < latestRoom!.maxPlayers) {
              seats[seat.seatIndex] = {
                ...seat,
                isHost: seat.playerId === latestRoom!.hostId,
              };
            }
          });
        } else {
          for (let i = 0; i < latestRoom.seats.length && i < seats.length; i++) {
            seats[i] = latestRoom.seats[i] ? normalizeSeat(latestRoom.seats[i]!) : null;
          }
        }

        let activeTugRound: number | null = null;
        if (latestRoom.matchStateJson) {
          try {
            const parsed = JSON.parse(latestRoom.matchStateJson) as {
              status?: string;
              tugOfWar?: { round?: number } | null;
            };
            if (parsed.status === 'tug_of_war' && typeof parsed.tugOfWar?.round === 'number') {
              activeTugRound = parsed.tugOfWar.round;
            }
          } catch {
            // Ignore JSON parse errors
          }
        }

        const filteredTugChoices: Record<string, TugChoice> = {};
        const tugChoiceMeta: NonNullable<RoomData['tugChoiceMeta']> = {};
        if (activeTugRound !== null) {
          for (const entry of latestTugChoiceDocs) {
            if (entry.round === activeTugRound) {
              tugChoiceMeta[entry.playerId] = {
                playerId: entry.playerId,
                round: entry.round,
                committed: entry.committed,
                revealed: entry.revealed,
                commitHash: entry.commitHash,
                choice: entry.choice,
                salt: entry.salt,
                isBot: entry.isBot,
              };
              if (entry.revealed === true && entry.choice) {
                filteredTugChoices[entry.playerId] = entry.choice;
              }
            }
          }
        }

        listener({
          ...latestRoom,
          seats,
          intents: Object.keys(latestIntents).length > 0 ? latestIntents : latestRoom.intents,
          tugChoices:
            activeTugRound !== null
              ? Object.keys(filteredTugChoices).length > 0
                ? filteredTugChoices
                : latestRoom.tugChoices
              : {},
          tugChoiceMeta: activeTugRound !== null ? tugChoiceMeta : {},
        });
      };

      const resubscribeIntents = (turn: number) => {
        if (subscribedTurn === turn) return;
        subscribedTurn = turn;
        if (unsubIntents) {
          unsubIntents();
          unsubIntents = null;
        }
        latestIntents = {};
        const intentsQuery = query(
          collection(db, 'rooms', upper, 'intents'),
          where('turn', '==', turn)
        );
        unsubIntents = onSnapshot(intentsQuery, (snap) => {
          const next: Record<string, RoomTurnIntent> = {};
          snap.forEach((d) => {
            const intent = d.data() as RoomTurnIntent;
            next[intent.playerId] = intent;
          });
          latestIntents = next;
          emitCombined();
        });
      };

      const unsubRoom: Unsubscribe = onSnapshot(doc(db, 'rooms', upper), (snap) => {
        latestRoom = snap.exists() ? (snap.data() as RoomData) : null;
        if (latestRoom) {
          resubscribeIntents(latestRoom.currentTurn);
        } else if (unsubIntents) {
          unsubIntents();
          unsubIntents = null;
          subscribedTurn = null;
          latestIntents = {};
        }
        emitCombined();
      });

      const unsubPlayers: Unsubscribe = onSnapshot(
        collection(db, 'rooms', upper, 'players'),
        (snap) => {
          const next = new Map<string, RoomSeat>();
          snap.forEach((d) => {
            const seat = normalizeSeat(d.data() as RoomSeat);
            next.set(seat.playerId, seat);
          });
          latestPlayers = next;
          emitCombined();
        }
      );

      const unsubTugChoices: Unsubscribe = onSnapshot(
        collection(db, 'rooms', upper, 'tugChoices'),
        (snap) => {
          const next: typeof latestTugChoiceDocs = [];
          snap.forEach((d) => {
            const data = d.data() as {
              playerId?: string;
              round?: number;
              revealed?: boolean;
              commitHash?: string;
              choice?: TugChoice;
              salt?: string;
              isBot?: boolean;
            };
            if (data.playerId) {
              const isRevealed = data.revealed === true;
              next.push({
                playerId: data.playerId,
                round: data.round,
                committed: Boolean(data.commitHash) || isRevealed,
                revealed: isRevealed,
                commitHash: data.commitHash,
                choice: isRevealed ? data.choice : undefined,
                salt: isRevealed ? data.salt : undefined,
                isBot: data.isBot,
              });
            }
          });
          latestTugChoiceDocs = next;
          emitCombined();
        }
      );

      return () => {
        unsubRoom();
        unsubPlayers();
        unsubTugChoices();
        if (unsubIntents) {
          unsubIntents();
        }
      };
    }

    let set = this.localListeners.get(upper);
    if (!set) {
      set = new Set();
      this.localListeners.set(upper, set);
    }
    set.add(listener);
    listener(localRoom ?? null);

    return () => {
      set?.delete(listener);
    };
  }

  private async getRoom(code: string): Promise<RoomData | null> {
    const upper = code.trim().toUpperCase();
    const local = this.localRooms.get(upper);
    if (local) return local;
    const db = getDb();
    if (db && isFirebaseConfigured) {
      const snap = await getDoc(doc(db, 'rooms', upper));
      if (!snap.exists()) return null;
      const room = snap.data() as RoomData;
      const playersSnap = await getDocs(collection(db, 'rooms', upper, 'players'));
      if (!playersSnap.empty) {
        const seats: (RoomSeat | null)[] = Array.from({ length: room.maxPlayers }, () => null);
        playersSnap.forEach((d) => {
          const s = normalizeSeat(d.data() as RoomSeat);
          if (s.seatIndex >= 0 && s.seatIndex < room.maxPlayers) {
            seats[s.seatIndex] = s;
          }
        });
        return { ...room, seats };
      }
      return room;
    }
    return null;
  }

  private async patchRoom(code: string, patch: Partial<RoomData>): Promise<void> {
    const upper = code.trim().toUpperCase();
    const nextPatch = { ...patch, updatedAt: Date.now() };
    const local = this.localRooms.get(upper);
    if (local) {
      this.localRooms.set(upper, { ...local, ...nextPatch });
      this.emitLocal(upper);
      return;
    }
    const ref = this.getRoomRef(upper);
    if (ref && isFirebaseConfigured) {
      await updateDoc(ref, nextPatch);
    }
  }

  public async heartbeat(code: string, playerId: string): Promise<void> {
    const upper = code.trim().toUpperCase();
    const now = Date.now();
    const local = this.localRooms.get(upper);
    if (local) {
      const nextSeats = local.seats.map((s) =>
        s && s.playerId === playerId ? { ...s, connected: true, lastSeen: now } : s
      );
      this.localRooms.set(upper, { ...local, seats: nextSeats, updatedAt: now });
      return;
    }
    const db = getDb();
    if (db && isFirebaseConfigured) {
      try {
        await updateDoc(doc(db, 'rooms', upper, 'players', playerId), {
          connected: true,
          lastSeen: serverTimestamp(),
        });
      } catch {
        // Ignore heartbeat failure if player already left
      }
    }
  }

  public async migrateHostIfStale(
    code: string,
    candidatePlayerId: string,
    cachedRoom?: RoomData | null
  ): Promise<boolean> {
    const room = cachedRoom ?? (await this.getRoom(code));
    if (!room || room.hostId === candidatePlayerId) return false;

    const hostSeat = room.seats.find((s) => s?.playerId === room.hostId) ?? null;
    if (hostSeat && !isPlayerStale(hostSeat)) return false;

    const candidate = room.seats.find((s) => s?.playerId === candidatePlayerId && !s.isBot);
    if (!candidate) return false;

    const upper = code.trim().toUpperCase();
    const local = this.localRooms.get(upper);
    if (local) {
      const nextSeats = local.seats.map((s) =>
        s ? { ...s, isHost: s.playerId === candidatePlayerId } : null
      );
      await this.patchRoom(upper, { hostId: candidatePlayerId, seats: nextSeats });
      return true;
    }

    const db = getDb();
    if (db && isFirebaseConfigured) {
      try {
        await updateDoc(doc(db, 'rooms', upper), {
          hostId: candidatePlayerId,
          updatedAt: Date.now(),
        });
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  public async addBot(code: string): Promise<boolean> {
    const room = await this.getRoom(code);
    if (!room || room.status !== 'waiting') return false;
    const openIdx = room.seats.findIndex((s) => s === null);
    if (openIdx === -1) return false;

    const botSeat: RoomSeat = {
      seatIndex: openIdx,
      playerId: `bot-${room.code}-${openIdx}-${Date.now().toString().slice(-3)}`,
      displayName: `Bot ${BOT_NAMES[openIdx % BOT_NAMES.length]}`,
      isBot: true,
      isHost: false,
      ready: true,
      deck: [...STARTER_DECK],
      connected: true,
      lastSeen: Date.now(),
    };

    const upper = code.trim().toUpperCase();
    const db = getDb();
    const nextSeats = [...room.seats];
    nextSeats[openIdx] = botSeat;
    if (!this.localRooms.has(upper) && db && isFirebaseConfigured) {
      await setDoc(doc(db, 'rooms', upper, 'players', botSeat.playerId), {
        ...botSeat,
        lastSeen: serverTimestamp(),
      });
      await updateDoc(doc(db, 'rooms', upper), {
        seats: nextSeats,
        updatedAt: serverTimestamp(),
      });
      return true;
    }

    await this.patchRoom(code, { seats: nextSeats });
    return true;
  }

  public async removeBot(code: string, seatIndex: number): Promise<boolean> {
    const room = await this.getRoom(code);
    if (!room || room.status !== 'waiting') return false;
    const seat = room.seats[seatIndex];
    if (!seat || !seat.isBot) return false;

    const upper = code.trim().toUpperCase();
    const db = getDb();
    const nextSeats = [...room.seats];
    nextSeats[seatIndex] = null;
    if (!this.localRooms.has(upper) && db && isFirebaseConfigured) {
      await deleteDoc(doc(db, 'rooms', upper, 'players', seat.playerId));
      await updateDoc(doc(db, 'rooms', upper), {
        seats: nextSeats,
        updatedAt: serverTimestamp(),
      });
      return true;
    }

    await this.patchRoom(code, { seats: nextSeats });
    return true;
  }

  public async setSeatCount(code: string, maxPlayers: 2 | 3 | 4): Promise<RoomData | null> {
    const room = await this.getRoom(code);
    if (!room || room.status !== 'waiting') return null;

    const nextSeats: (RoomSeat | null)[] = Array.from({ length: maxPlayers }, (_, idx) => {
      const existing = room.seats[idx] ?? null;
      return existing ? { ...existing, seatIndex: idx } : null;
    });

    await this.patchRoom(code, { maxPlayers, seats: nextSeats });
    return this.getRoom(code);
  }

  public async setBotDifficulty(code: string, difficulty: BotDifficulty): Promise<void> {
    const room = await this.getRoom(code);
    if (!room || room.status !== 'waiting') return;
    await this.patchRoom(code, { botDifficulty: difficulty });
  }

  public async toggleReady(code: string, playerId: string): Promise<void> {
    const room = await this.getRoom(code);
    if (!room || room.status !== 'waiting') return;

    const upper = code.trim().toUpperCase();
    const db = getDb();
    if (!this.localRooms.has(upper) && db && isFirebaseConfigured) {
      const target = room.seats.find((s) => s?.playerId === playerId);
      if (target && !target.isHost) {
        await updateDoc(doc(db, 'rooms', upper, 'players', playerId), {
          ready: !target.ready,
          lastSeen: serverTimestamp(),
        });
      }
      return;
    }

    const nextSeats = room.seats.map((s) =>
      s && s.playerId === playerId && !s.isHost ? { ...s, ready: !s.ready } : s
    );
    await this.patchRoom(code, { seats: nextSeats });
  }

  public async updateSeatDeck(code: string, playerId: string, deck: PenId[]): Promise<void> {
    const room = await this.getRoom(code);
    if (!room || room.status !== 'waiting') return;

    const upper = code.trim().toUpperCase();
    const db = getDb();
    if (!this.localRooms.has(upper) && db && isFirebaseConfigured) {
      await updateDoc(doc(db, 'rooms', upper, 'players', playerId), {
        deck: [...deck],
        lastSeen: serverTimestamp(),
      });
      return;
    }

    const nextSeats = room.seats.map((s) =>
      s && s.playerId === playerId ? { ...s, deck: [...deck] } : s
    );
    await this.patchRoom(code, { seats: nextSeats });
  }

  public async startMatch(code: string, skipCountdown = false): Promise<boolean> {
    const room = await this.getRoom(code);
    if (!room || room.status !== 'waiting') return false;

    const activeSeats = room.seats.filter((s): s is RoomSeat => s !== null);
    if (activeSeats.length < 2) return false;
    if (!activeSeats.every((s) => s.ready || s.isHost || s.isBot)) return false;

    if (skipCountdown) {
      await this.patchRoom(code, {
        status: 'playing',
        countdownEndsAt: null,
        currentTurn: 1,
        intents: {},
        tugChoices: {},
        matchStateJson: null,
        lastTurnIntentsJson: null,
      });
      return true;
    }

    const countdownEndsAt = Date.now() + 3000;
    await this.patchRoom(code, {
      status: 'countdown',
      countdownEndsAt,
    });

    const existingTimer = this.countdownTimers.get(room.code);
    if (existingTimer) clearTimeout(existingTimer);

    const timer = setTimeout(() => {
      this.countdownTimers.delete(room.code);
      void this.patchRoom(room.code, {
        status: 'playing',
        countdownEndsAt: null,
        currentTurn: 1,
        intents: {},
        tugChoices: {},
        matchStateJson: null,
        lastTurnIntentsJson: null,
      });
    }, 3000);
    this.countdownTimers.set(room.code, timer);
    return true;
  }

  private getIntentStorageKey(code: string, turn: number, playerId: string): string {
    return `${code.trim().toUpperCase()}_${turn}_${playerId}`;
  }

  private savePendingIntent(code: string, entry: StoredPendingIntent): void {
    const key = this.getIntentStorageKey(code, entry.intent.turn, entry.intent.playerId);
    this.pendingIntents.set(key, entry);
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem(key, JSON.stringify(entry));
      }
    } catch {
      // Ignore storage errors
    }
  }

  private loadPendingIntent(code: string, turn: number, playerId: string): StoredPendingIntent | null {
    const key = this.getIntentStorageKey(code, turn, playerId);
    const inMem = this.pendingIntents.get(key);
    if (inMem) return inMem;
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        const raw = window.sessionStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as StoredPendingIntent;
          this.pendingIntents.set(key, parsed);
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return null;
  }

  private removePendingIntent(code: string, turn: number, playerId: string): void {
    const key = this.getIntentStorageKey(code, turn, playerId);
    this.pendingIntents.delete(key);
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.removeItem(key);
      }
    } catch {
      // Ignore storage errors
    }
  }

  public async commitIntent(
    code: string,
    intent: RoomTurnIntent,
    salt = Math.random().toString(36).slice(2)
  ): Promise<{ commitHash: string; salt: string }> {
    const upper = code.trim().toUpperCase();
    const intentJson = serializeIntentPayload(intent);
    const commitHash = await sha256Hex(`${intent.turn}:${intentJson}:${salt}`);
    const intentWithHash: RoomTurnIntent = { ...intent, commitHash, intentJson, salt };
    this.savePendingIntent(upper, { intent: intentWithHash, salt, commitHash });

    const db = getDb();
    if (!this.localRooms.has(upper) && db && isFirebaseConfigured) {
      const intentId = `${intent.turn}_${intent.playerId}`;
      await setDoc(doc(db, 'rooms', upper, 'intents', intentId), {
        playerId: intent.playerId,
        turn: intent.turn,
        commitHash,
        revealed: false,
        isBot: Boolean(intent.isBot || intent.playerId.startsWith('bot-')),
        createdAt: serverTimestamp(),
      });
    }
    return { commitHash, salt };
  }

  public async revealIntent(code: string, intent: RoomTurnIntent, salt?: string): Promise<void> {
    const upper = code.trim().toUpperCase();
    const stored = this.loadPendingIntent(upper, intent.turn, intent.playerId);
    const resolvedCommitHash = intent.commitHash ?? stored?.commitHash;
    const resolvedSalt = salt ?? intent.salt ?? stored?.salt ?? '';
    const resolvedIntentJson =
      intent.intentJson ?? stored?.intent.intentJson ?? serializeIntentPayload(intent);
    const db = getDb();
    if (!this.localRooms.has(upper) && db && isFirebaseConfigured) {
      const intentId = `${intent.turn}_${intent.playerId}`;
      const cleanPayload = stripUndefined({
        ...intent,
        commitHash: resolvedCommitHash,
        intentJson: resolvedIntentJson,
        salt: resolvedSalt,
        revealed: true,
        isBot: Boolean(intent.isBot || intent.playerId.startsWith('bot-')),
      });
      await setDoc(doc(db, 'rooms', upper, 'intents', intentId), cleanPayload, { merge: true });
      this.removePendingIntent(upper, intent.turn, intent.playerId);
      return;
    }
    const room = await this.getRoom(upper);
    if (!room || room.status !== 'playing') return;
    await this.patchRoom(upper, {
      intents: {
        ...room.intents,
        [intent.playerId]: {
          ...intent,
          intentJson: resolvedIntentJson,
          salt: resolvedSalt,
          revealed: true,
        },
      },
    });
    this.removePendingIntent(upper, intent.turn, intent.playerId);
  }

  public async revealStoredIntent(
    code: string,
    turn: number,
    playerId: string,
    fallbackIntent?: RoomTurnIntent
  ): Promise<boolean> {
    const stored = this.loadPendingIntent(code, turn, playerId);
    const intentToReveal = stored?.intent ?? fallbackIntent;
    if (!intentToReveal || intentToReveal.turn !== turn) return false;
    await this.revealIntent(code, intentToReveal);
    return true;
  }

  public async submitIntent(code: string, intent: RoomTurnIntent): Promise<void> {
    const upper = code.trim().toUpperCase();
    const db = getDb();
    if (!this.localRooms.has(upper) && db && isFirebaseConfigured) {
      const isBotIntent = Boolean(intent.isBot || intent.playerId.startsWith('bot-'));
      if (isBotIntent) {
        const salt = Math.random().toString(36).slice(2);
        const intentJson = serializeIntentPayload(intent);
        const commitHash = await sha256Hex(`${intent.turn}:${intentJson}:${salt}`);
        const intentId = `${intent.turn}_${intent.playerId}`;
        const cleanPayload = stripUndefined({
          ...intent,
          isBot: true,
          commitHash,
          intentJson,
          salt,
          revealed: true,
          createdAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'rooms', upper, 'intents', intentId), cleanPayload);
        return;
      }
      await this.commitIntent(upper, intent);
      return;
    }

    const room = await this.getRoom(upper);
    if (!room || room.status !== 'playing') return;

    const nextIntents = {
      ...room.intents,
      [intent.playerId]: { ...intent, revealed: true },
    };
    await this.patchRoom(upper, { intents: nextIntents });
  }

  public async clearIntent(code: string, playerId: string): Promise<void> {
    const upper = code.trim().toUpperCase();
    const room = await this.getRoom(upper);
    if (!room || room.status !== 'playing') return;

    this.removePendingIntent(upper, room.currentTurn, playerId);

    const db = getDb();
    if (!this.localRooms.has(upper) && db && isFirebaseConfigured) {
      const intentId = `${room.currentTurn}_${playerId}`;
      await deleteDoc(doc(db, 'rooms', upper, 'intents', intentId));
      return;
    }

    if (!(playerId in room.intents)) return;

    const nextIntents = { ...room.intents };
    delete nextIntents[playerId];
    await this.patchRoom(upper, { intents: nextIntents });
  }

  public async commitHostResolution(
    code: string,
    params: {
      nextTurn: number;
      matchStateJson: string;
      finished?: boolean;
      expectedTurn?: number;
      lastTurnIntentsJson?: string | null;
    }
  ): Promise<boolean> {
    const upper = code.trim().toUpperCase();
    const local = this.localRooms.get(upper);
    if (local) {
      const isInitialCommit = !local.matchStateJson && params.nextTurn === 1;
      const fallbackExpected = isInitialCommit
        ? 1
        : local.currentTurn === params.nextTurn
          ? local.currentTurn
          : params.nextTurn - 1;
      const expectedTurn = params.expectedTurn ?? fallbackExpected;
      if (local.currentTurn !== expectedTurn) {
        return false;
      }
      await this.patchRoom(upper, {
        currentTurn: params.nextTurn,
        matchStateJson: params.matchStateJson,
        lastTurnIntentsJson: params.lastTurnIntentsJson ?? null,
        intents: {},
        tugChoices: {},
        tugChoiceMeta: {},
        status: params.finished ? 'finished' : 'playing',
      });
      return true;
    }

    const db = getDb();
    if (db && isFirebaseConfigured) {
      const roomRef = doc(db, 'rooms', upper);
      try {
        let hadTugOfWar = false;
        const committed = await runTransaction(db, async (tx) => {
          const snap = await tx.get(roomRef);
          if (!snap.exists()) return false;
          const data = snap.data() as RoomData;
          hadTugOfWar = Boolean(data.matchStateJson?.includes('"tug_of_war"'));
          const isInitialCommit = !data.matchStateJson && params.nextTurn === 1;
          const fallbackExpected = isInitialCommit
            ? 1
            : data.currentTurn === params.nextTurn
              ? data.currentTurn
              : params.nextTurn - 1;
          const expectedTurn = params.expectedTurn ?? fallbackExpected;
          if (data.currentTurn !== expectedTurn) {
            return false;
          }
          const updatePayload: Record<string, unknown> = {
            currentTurn: params.nextTurn,
            matchStateJson: params.matchStateJson,
            intents: {},
            tugChoices: {},
            status: params.finished ? 'finished' : 'playing',
            updatedAt: Date.now(),
          };
          if (params.lastTurnIntentsJson !== undefined) {
            updatePayload.lastTurnIntentsJson = params.lastTurnIntentsJson;
          }
          tx.update(roomRef, updatePayload);
          return true;
        });

        if (committed && hadTugOfWar) {
          try {
            const tugSnap = await getDocs(collection(db, 'rooms', upper, 'tugChoices'));
            if (!tugSnap.empty) {
              await Promise.allSettled(tugSnap.docs.map((d) => deleteDoc(d.ref)));
            }
          } catch {
            // Ignore cleanup errors if permissions restrict deleting others' docs
          }
        }
        return committed;
      } catch (err) {
        console.warn('[ViTrace] Transaction commitHostResolution aborted:', err);
        return false;
      }
    }
    return false;
  }

  private getTugStorageKey(code: string, round: number, playerId: string): string {
    return `${code.trim().toUpperCase()}_tug_${round}_${playerId}`;
  }

  private savePendingTugChoice(code: string, entry: StoredPendingTugChoice): void {
    const key = this.getTugStorageKey(code, entry.round, entry.playerId);
    this.pendingTugChoices.set(key, entry);
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem(key, JSON.stringify(entry));
      }
    } catch {
      // Ignore storage errors
    }
  }

  private loadPendingTugChoice(
    code: string,
    round: number,
    playerId: string
  ): StoredPendingTugChoice | null {
    const key = this.getTugStorageKey(code, round, playerId);
    const inMem = this.pendingTugChoices.get(key);
    if (inMem) return inMem;
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        const raw = window.sessionStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as StoredPendingTugChoice;
          this.pendingTugChoices.set(key, parsed);
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return null;
  }

  private removePendingTugChoice(code: string, round: number, playerId: string): void {
    const key = this.getTugStorageKey(code, round, playerId);
    this.pendingTugChoices.delete(key);
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.removeItem(key);
      }
    } catch {
      // Ignore storage errors
    }
  }

  public async commitTugChoice(
    code: string,
    playerId: string,
    choice: TugChoice,
    round = 1,
    salt = Math.random().toString(36).slice(2)
  ): Promise<{ commitHash: string; salt: string }> {
    const upper = code.trim().toUpperCase();
    const commitHash = await sha256Hex(`${round}:${choice}:${salt}`);
    this.savePendingTugChoice(upper, { playerId, round, choice, salt, commitHash });

    const db = getDb();
    if (!this.localRooms.has(upper) && db && isFirebaseConfigured) {
      const docId = `${round}_${playerId}`;
      await setDoc(doc(db, 'rooms', upper, 'tugChoices', docId), {
        playerId,
        round,
        commitHash,
        revealed: false,
        isBot: false,
        updatedAt: serverTimestamp(),
      });
      return { commitHash, salt };
    }

    const room = await this.getRoom(upper);
    if (room) {
      await this.patchRoom(upper, {
        tugChoices: {
          ...room.tugChoices,
          [playerId]: choice,
        },
        tugChoiceMeta: {
          ...room.tugChoiceMeta,
          [playerId]: {
            playerId,
            round,
            committed: true,
            revealed: true,
            commitHash,
            choice,
            salt,
            isBot: false,
          },
        },
      });
    }
    return { commitHash, salt };
  }

  public async revealTugChoice(
    code: string,
    round: number,
    playerId: string,
    fallbackChoice?: TugChoice
  ): Promise<boolean> {
    const upper = code.trim().toUpperCase();
    const stored = this.loadPendingTugChoice(upper, round, playerId);
    const choice = stored?.choice ?? fallbackChoice;
    if (!choice) return false;

    const salt = stored?.salt ?? '';
    const commitHash = stored?.commitHash;

    const db = getDb();
    if (!this.localRooms.has(upper) && db && isFirebaseConfigured) {
      const docId = `${round}_${playerId}`;
      const payload = stripUndefined({
        playerId,
        round,
        choice,
        salt,
        commitHash,
        revealed: true,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'rooms', upper, 'tugChoices', docId), payload, { merge: true });
      this.removePendingTugChoice(upper, round, playerId);
      return true;
    }

    const room = await this.getRoom(upper);
    if (!room) return false;
    await this.patchRoom(upper, {
      tugChoices: {
        ...room.tugChoices,
        [playerId]: choice,
      },
      tugChoiceMeta: {
        ...room.tugChoiceMeta,
        [playerId]: {
          playerId,
          round,
          committed: true,
          revealed: true,
          commitHash,
          choice,
          salt,
          isBot: false,
        },
      },
    });
    this.removePendingTugChoice(upper, round, playerId);
    return true;
  }

  public async submitBotTugChoice(
    code: string,
    playerId: string,
    choice: TugChoice,
    round = 1
  ): Promise<void> {
    const upper = code.trim().toUpperCase();
    const salt = Math.random().toString(36).slice(2);
    const commitHash = await sha256Hex(`${round}:${choice}:${salt}`);
    const db = getDb();
    if (!this.localRooms.has(upper) && db && isFirebaseConfigured) {
      const docId = `${round}_${playerId}`;
      await setDoc(doc(db, 'rooms', upper, 'tugChoices', docId), {
        playerId,
        round,
        commitHash,
        choice,
        salt,
        revealed: true,
        isBot: true,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const room = await this.getRoom(upper);
    if (!room) return;
    await this.patchRoom(upper, {
      tugChoices: {
        ...room.tugChoices,
        [playerId]: choice,
      },
      tugChoiceMeta: {
        ...room.tugChoiceMeta,
        [playerId]: {
          playerId,
          round,
          committed: true,
          revealed: true,
          commitHash,
          choice,
          salt,
          isBot: true,
        },
      },
    });
  }

  public async submitTugChoice(
    code: string,
    playerId: string,
    choice: TugChoice,
    round = 1
  ): Promise<void> {
    if (playerId.startsWith('bot-')) {
      await this.submitBotTugChoice(code, playerId, choice, round);
      return;
    }
    await this.commitTugChoice(code, playerId, choice, round);
  }

  public async playAgain(code: string): Promise<void> {
    const upper = code.trim().toUpperCase();
    const room = await this.getRoom(upper);
    if (!room) return;
    const db = getDb();
    if (!this.localRooms.has(upper) && db && isFirebaseConfigured) {
      try {
        const tugSnap = await getDocs(collection(db, 'rooms', upper, 'tugChoices'));
        if (!tugSnap.empty) {
          await Promise.allSettled(tugSnap.docs.map((d) => deleteDoc(d.ref)));
        }
      } catch {
        // Ignore cleanup errors
      }
    }
    const nextSeats = room.seats.map((s) =>
      s ? { ...s, ready: s.isHost || s.isBot } : null
    );
    await this.patchRoom(upper, {
      status: 'waiting',
      seed: Math.floor(Math.random() * 2147483647) + 1,
      countdownEndsAt: null,
      seats: nextSeats,
      currentTurn: 1,
      intents: {},
      tugChoices: {},
      matchStateJson: null,
      lastTurnIntentsJson: null,
    });
  }

  public async leaveRoom(code: string, playerId: string): Promise<void> {
    const upper = code.trim().toUpperCase();
    const timer = this.countdownTimers.get(upper);
    if (timer) {
      clearTimeout(timer);
      this.countdownTimers.delete(upper);
    }

    const room = await this.getRoom(upper);
    if (!room) return;

    const db = getDb();
    if (!this.localRooms.has(upper) && db && isFirebaseConfigured) {
      await deleteDoc(doc(db, 'rooms', upper, 'players', playerId));
      const nextSeats = room.seats.map((s) => (s?.playerId === playerId ? null : s));
      const remainingHumans = nextSeats.filter((s): s is RoomSeat => s !== null && !s.isBot);
      if (remainingHumans.length === 0) {
        try {
          await updateDoc(doc(db, 'rooms', upper), {
            seats: nextSeats,
            status: 'finished',
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Ignore if non-host cannot update room status
        }
        return;
      }
      if (room.hostId === playerId) {
        await updateDoc(doc(db, 'rooms', upper), {
          hostId: remainingHumans[0].playerId,
          seats: nextSeats,
          updatedAt: serverTimestamp(),
        });
      } else {
        try {
          await updateDoc(doc(db, 'rooms', upper), {
            seats: nextSeats,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Ignore if non-host cannot update seats during active match
        }
      }
      return;
    }

    const nextSeats = room.seats.map((s) => (s?.playerId === playerId ? null : s));
    const remainingHumans = nextSeats.filter((s): s is RoomSeat => s !== null && !s.isBot);

    if (remainingHumans.length === 0) {
      this.localRooms.delete(upper);
      this.clearLocalChat(upper);
      this.emitLocal(upper);
      return;
    }

    let nextHostId = room.hostId;
    if (room.hostId === playerId) {
      const newHost = remainingHumans[0];
      nextHostId = newHost.playerId;
      newHost.isHost = true;
      newHost.ready = true;
    }

    await this.patchRoom(upper, {
      hostId: nextHostId,
      seats: nextSeats,
    });
  }

  private getLocalChat(code: string): ChatMessage[] {
    const upper = code.trim().toUpperCase();
    const inMem = this.localChatMessages.get(upper);
    if (inMem) return inMem;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(`${LOCAL_CHAT_STORAGE_PREFIX}${upper}`);
        if (raw) {
          const parsed = JSON.parse(raw) as ChatMessage[];
          if (Array.isArray(parsed)) {
            this.localChatMessages.set(upper, parsed);
            return parsed;
          }
        }
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  }

  private saveLocalChat(code: string, messages: ChatMessage[]): void {
    const upper = code.trim().toUpperCase();
    const capped = messages.slice(-MAX_CHAT_MESSAGES);
    this.localChatMessages.set(upper, capped);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(`${LOCAL_CHAT_STORAGE_PREFIX}${upper}`, JSON.stringify(capped));
      }
    } catch {
      // Ignore storage errors
    }
  }

  private clearLocalChat(code: string): void {
    const upper = code.trim().toUpperCase();
    this.localChatMessages.delete(upper);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(`${LOCAL_CHAT_STORAGE_PREFIX}${upper}`);
      }
    } catch {
      // Ignore storage errors
    }
  }

  private emitLocalChat(code: string): void {
    const upper = code.trim().toUpperCase();
    const messages = this.getLocalChat(upper);
    const listeners = this.localChatListeners.get(upper);
    if (listeners) {
      listeners.forEach((fn) => fn([...messages]));
    }
  }

  public async sendChatMessage(
    roomCode: string,
    message: Omit<ChatMessage, 'id' | 'createdAt'> & { id?: string; createdAt?: number }
  ): Promise<void> {
    const upper = roomCode.trim().toUpperCase();
    if (!upper) return;
    const trimmed = message.text.trim().slice(0, MAX_CHAT_TEXT_LENGTH);
    if (!trimmed) return;

    const db = getDb();
    if (!this.localRooms.has(upper) && db && isFirebaseConfigured) {
      await addDoc(collection(db, 'rooms', upper, 'messages'), {
        playerId: message.playerId,
        playerName: message.playerName.trim().slice(0, 40) || 'Player',
        playerColorIndex: message.playerColorIndex,
        text: trimmed,
        createdAt: serverTimestamp(),
      });
      return;
    }

    const now = message.createdAt ?? Date.now();
    const entry: ChatMessage = {
      id: message.id ?? `${now}-${Math.random().toString(36).slice(2, 8)}`,
      playerId: message.playerId,
      playerName: message.playerName,
      playerColorIndex: message.playerColorIndex,
      text: trimmed,
      createdAt: now,
    };
    const next = [...this.getLocalChat(upper), entry];
    this.saveLocalChat(upper, next);
    this.emitLocalChat(upper);
  }

  public subscribeChatMessages(
    roomCode: string,
    callback: (messages: ChatMessage[]) => void
  ): () => void {
    const upper = roomCode.trim().toUpperCase();
    if (!upper) {
      callback([]);
      return () => {};
    }

    const db = getDb();
    if (!this.localRooms.has(upper) && db && isFirebaseConfigured) {
      const chatQuery = query(
        collection(db, 'rooms', upper, 'messages'),
        orderBy('createdAt', 'desc'),
        limit(MAX_CHAT_MESSAGES)
      );
      return onSnapshot(
        chatQuery,
        (snap) => {
          const messages: ChatMessage[] = [];
          snap.forEach((d) => {
            const data = d.data() as Partial<Omit<ChatMessage, 'createdAt'>> & {
              createdAt?: unknown;
            };
            messages.push({
              id: d.id,
              playerId: typeof data.playerId === 'string' ? data.playerId : '',
              playerName: typeof data.playerName === 'string' ? data.playerName : '',
              playerColorIndex:
                typeof data.playerColorIndex === 'number' ? data.playerColorIndex : 0,
              text: typeof data.text === 'string' ? data.text : '',
              createdAt: toMillis(data.createdAt) ?? Date.now(),
            });
          });
          messages.reverse();
          callback(messages);
        },
        (err) => {
          console.warn('[ViTrace] Chat subscription error:', err);
        }
      );
    }

    let set = this.localChatListeners.get(upper);
    if (!set) {
      set = new Set();
      this.localChatListeners.set(upper, set);
    }
    set.add(callback);
    callback([...this.getLocalChat(upper)]);

    return () => {
      set?.delete(callback);
    };
  }
}

export const roomService = new RoomService();

export const sendChatMessage = (
  roomCode: string,
  message: Omit<ChatMessage, 'id' | 'createdAt'> & { id?: string; createdAt?: number }
): Promise<void> => roomService.sendChatMessage(roomCode, message);

export const subscribeChatMessages = (
  roomCode: string,
  callback: (messages: ChatMessage[]) => void
): (() => void) => roomService.subscribeChatMessages(roomCode, callback);
