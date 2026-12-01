import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

const STARTER_DECK = [
  'chi', 'muc', 'keo', 'tay', 'than', 'ke',
  'bang', 'giay_can', 'da_quang', 'hoa_ao', 'hoan_vi', 'cau_vong',
];

const SPARK_DAILY_READS = 50_000;
const SPARK_DAILY_WRITES = 20_000;

interface PhaseMetrics {
  phase: string;
  reads: number;
  writes: number;
}

async function main() {
  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080';
  const [host, portStr] = emulatorHost.split(':');
  const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');

  let testEnv: RulesTestEnvironment;
  try {
    testEnv = await initializeTestEnvironment({
      projectId: 'vitrace-spark-measure',
      firestore: {
        host,
        port: Number(portStr),
        rules,
      },
    });
  } catch (err) {
    console.error(
      `Failed to connect to Firestore Emulator at ${emulatorHost}. Start it with: firebase emulators:exec --only firestore "npx tsx scripts/measure-spark-reads.ts"`,
      err
    );
    process.exit(1);
  }

  await testEnv.clearFirestore();

  const playerIds = ['p0-host', 'p1-bob', 'p2-carol', 'p3-dave'] as const;
  const dbs = Object.fromEntries(
    playerIds.map((uid) => [uid, testEnv.authenticatedContext(uid).firestore()])
  ) as Record<(typeof playerIds)[number], ReturnType<ReturnType<RulesTestEnvironment['authenticatedContext']>['firestore']>>;

  const metrics: PhaseMetrics[] = [];
  const roomCode = 'SPK01';
  const hostDb = dbs['p0-host'];

  // 1. Lobby Phase
  {
    let reads = 0;
    let writes = 0;

    // Host creates room + host player doc
    const seats: Array<Record<string, unknown> | null> = [
      {
        seatIndex: 0,
        playerId: 'p0-host',
        displayName: 'Host',
        isBot: false,
        isHost: true,
        ready: true,
        deck: STARTER_DECK,
        connected: true,
        lastSeen: Date.now(),
      },
      null,
      null,
      null,
    ];

    await assertSucceeds(
      setDoc(doc(hostDb, 'rooms', roomCode), {
        code: roomCode,
        mode: 'online',
        status: 'waiting',
        maxPlayers: 4,
        hostId: 'p0-host',
        seed: 42,
        countdownEndsAt: null,
        seats,
        currentTurn: 1,
        intents: {},
        tugChoices: {},
        matchStateJson: null,
        isOfflineFallback: false,
        expiresAt: Date.now() + 86_400_000,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      })
    );
    writes += 1;

    await assertSucceeds(
      setDoc(doc(hostDb, 'rooms', roomCode, 'players', 'p0-host'), {
        playerId: 'p0-host',
        seatIndex: 0,
        isBot: false,
        isHost: true,
        ready: true,
        deck: STARTER_DECK,
        connected: true,
        lastSeen: serverTimestamp(),
      })
    );
    writes += 1;

    // 3 guests join: getDoc(room) + setDoc(player) + updateDoc(room seats)
    for (let i = 1; i < playerIds.length; i++) {
      const uid = playerIds[i];
      const db = dbs[uid];
      const snap = await assertSucceeds(getDoc(doc(db, 'rooms', roomCode)));
      reads += 1;
      const roomData = snap.data()!;
      const nextSeats = [...(roomData.seats as Array<Record<string, unknown> | null>)];
      nextSeats[i] = {
        seatIndex: i,
        playerId: uid,
        displayName: `Player ${i}`,
        isBot: false,
        isHost: false,
        ready: false,
        deck: STARTER_DECK,
        connected: true,
        lastSeen: Date.now(),
      };

      await assertSucceeds(
        setDoc(doc(db, 'rooms', roomCode, 'players', uid), {
          playerId: uid,
          seatIndex: i,
          isBot: false,
          isHost: false,
          ready: false,
          deck: STARTER_DECK,
          connected: true,
          lastSeen: serverTimestamp(),
        })
      );
      writes += 1;

      await assertSucceeds(
        updateDoc(doc(db, 'rooms', roomCode), {
          seats: nextSeats,
          updatedAt: Date.now(),
        })
      );
      writes += 1;

      // Ready toggle
      await assertSucceeds(
        updateDoc(doc(db, 'rooms', roomCode, 'players', uid), {
          ready: true,
          lastSeen: serverTimestamp(),
        })
      );
      writes += 1;
    }

    // Host starts match
    await assertSucceeds(
      updateDoc(doc(hostDb, 'rooms', roomCode), {
        status: 'playing',
        currentTurn: 1,
        matchStateJson: JSON.stringify({ turn: 1, status: 'playing' }),
        updatedAt: Date.now(),
      })
    );
    writes += 1;

    metrics.push({ phase: 'Lobby (create + 3 joins + ready + start)', reads, writes });
  }

  // 2. 12 Turns (commit + reveal + query + transaction resolve)
  {
    let reads = 0;
    let writes = 0;

    for (let turn = 1; turn <= 12; turn++) {
      // 4 players commit
      for (const uid of playerIds) {
        const db = dbs[uid];
        await assertSucceeds(
          setDoc(doc(db, 'rooms', roomCode, 'intents', `${turn}_${uid}`), {
            playerId: uid,
            turn,
            commitHash: `hash_${turn}_${uid}`,
            revealed: false,
            isBot: false,
            createdAt: serverTimestamp(),
          })
        );
        writes += 1;
      }

      // 4 players reveal
      for (const uid of playerIds) {
        const db = dbs[uid];
        await assertSucceeds(
          setDoc(
            doc(db, 'rooms', roomCode, 'intents', `${turn}_${uid}`),
            {
              playerId: uid,
              turn,
              type: 'move',
              direction: 'up',
              commitHash: `hash_${turn}_${uid}`,
              intentJson: JSON.stringify({ turn, type: 'move', direction: 'up' }),
              salt: `salt_${turn}_${uid}`,
              revealed: true,
              isBot: false,
            },
            { merge: true }
          )
        );
        writes += 1;
      }

      // Host queries current-turn intents
      const q = query(
        collection(hostDb, 'rooms', roomCode, 'intents'),
        where('turn', '==', turn)
      );
      const qSnap = await assertSucceeds(getDocs(q));
      reads += qSnap.size;

      // Host resolves turn via transaction (1 read + 1 write)
      await assertSucceeds(
        runTransaction(hostDb, async (tx) => {
          const roomRef = doc(hostDb, 'rooms', roomCode);
          await tx.get(roomRef);
          reads += 1;
          tx.update(roomRef, {
            currentTurn: turn + 1,
            matchStateJson: JSON.stringify({ turn: turn + 1, status: 'playing' }),
            intents: {},
            tugChoices: {},
            status: 'playing',
            updatedAt: Date.now(),
          });
          writes += 1;
        })
      );
    }

    metrics.push({ phase: '12 Turns (commit + reveal + query + resolve)', reads, writes });
  }

  // 3. 1 TugOfWar Round (2 contenders commit + reveal + host read/cleanup + resolve)
  {
    let reads = 0;
    let writes = 0;
    const contenders = ['p0-host', 'p1-bob'] as const;

    for (const uid of contenders) {
      const db = dbs[uid];
      await assertSucceeds(
        setDoc(doc(db, 'rooms', roomCode, 'tugChoices', `1_${uid}`), {
          playerId: uid,
          round: 1,
          commitHash: `tug_hash_${uid}`,
          revealed: false,
          isBot: false,
          updatedAt: serverTimestamp(),
        })
      );
      writes += 1;
    }

    for (const uid of contenders) {
      const db = dbs[uid];
      await assertSucceeds(
        setDoc(
          doc(db, 'rooms', roomCode, 'tugChoices', `1_${uid}`),
          {
            playerId: uid,
            round: 1,
            commitHash: `tug_hash_${uid}`,
            choice: uid === 'p0-host' ? 'circle' : 'dot',
            salt: `tug_salt_${uid}`,
            revealed: true,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        )
      );
      writes += 1;
    }

    const tugSnap = await assertSucceeds(
      getDocs(collection(hostDb, 'rooms', roomCode, 'tugChoices'))
    );
    reads += tugSnap.size;

    await assertSucceeds(
      runTransaction(hostDb, async (tx) => {
        const roomRef = doc(hostDb, 'rooms', roomCode);
        await tx.get(roomRef);
        reads += 1;
        tx.update(roomRef, {
          status: 'finished',
          tugChoices: {},
          updatedAt: Date.now(),
        });
        writes += 1;
      })
    );

    for (const d of tugSnap.docs) {
      await assertSucceeds(deleteDoc(d.ref));
      writes += 1;
    }

    metrics.push({ phase: '1 TugOfWar Round (commit + reveal + resolve + cleanup)', reads, writes });
  }

  // 4. Heartbeats (20s interval x 4 min = 12 heartbeats per player x 4 players, with 4 onSnapshot(players) listeners)
  {
    let reads = 0;
    let writes = 0;
    const heartbeatsPerPlayer = 12;

    const unsubs = playerIds.map((listenerUid) => {
      let initial = true;
      return onSnapshot(collection(dbs[listenerUid], 'rooms', roomCode, 'players'), (snap) => {
        if (initial) {
          initial = false;
          reads += snap.size;
          return;
        }
        reads += snap.docChanges().length;
      });
    });

    // Allow initial snapshots to settle
    await new Promise((r) => setTimeout(r, 150));

    for (let i = 0; i < heartbeatsPerPlayer; i++) {
      for (const uid of playerIds) {
        await assertSucceeds(
          updateDoc(doc(dbs[uid], 'rooms', roomCode, 'players', uid), {
            connected: true,
            lastSeen: serverTimestamp(),
          })
        );
        writes += 1;
      }
      // Yield briefly so emulator dispatches snapshot updates
      await new Promise((r) => setTimeout(r, 20));
    }

    await new Promise((r) => setTimeout(r, 150));
    unsubs.forEach((unsub) => unsub());

    metrics.push({ phase: 'Heartbeats (20s x 4 min x 4 players + 4 onSnapshot listeners)', reads, writes });
  }

  // 5. Cached HostMigrationCheck (0 reads when cachedRoom is healthy)
  {
    metrics.push({ phase: 'Cached HostMigrationCheck (0 reads)', reads: 0, writes: 0 });
  }

  // 6. ProfileSync (4 players initial read + post-match update)
  {
    let reads = 0;
    let writes = 0;

    for (const uid of playerIds) {
      const db = dbs[uid];
      await assertSucceeds(
        setDoc(doc(db, 'users', uid), {
          deviceId: `DEV-${uid}`,
          displayName: uid,
          avatarId: 'ink_drop',
          hasOnboarded: true,
          ink: 100,
          collection: STARTER_DECK,
          deck: STARTER_DECK,
          pityRare: 0,
          pityEpic: 0,
          pityLegendary: 0,
          dailyMatchesDate: '2026-12-01',
          dailyMatchesCount: 0,
          totalMatches: 0,
          totalWins: 0,
          recentMatches: [],
          updatedAt: Date.now(),
        })
      );
      writes += 1;

      await assertSucceeds(getDoc(doc(db, 'users', uid)));
      reads += 1;

      await assertSucceeds(
        updateDoc(doc(db, 'users', uid), {
          ink: 150,
          dailyMatchesCount: 1,
          totalMatches: 1,
          totalWins: uid === 'p0-host' ? 1 : 0,
          updatedAt: Date.now(),
        })
      );
      writes += 1;
    }

    metrics.push({ phase: 'ProfileSync (4 players create/read/reward)', reads, writes });
  }

  const totalReads = metrics.reduce((sum, m) => sum + m.reads, 0);
  const totalWrites = metrics.reduce((sum, m) => sum + m.writes, 0);

  console.log('\n=== ViTrace Spark Read/Write Measurement (4P, 12 Turns, ~4 min) ===');
  for (const m of metrics) {
    console.log(
      `- ${m.phase}: ${m.reads} reads, ${m.writes} writes`
    );
  }
  console.log('-------------------------------------------------------------------');
  console.log(`TOTAL: ${totalReads} reads, ${totalWrites} writes`);
  console.log(
    `Spark Daily Free Tier: ${SPARK_DAILY_READS.toLocaleString()} reads / ${SPARK_DAILY_WRITES.toLocaleString()} writes`
  );
  console.log(
    `Estimated Daily Capacity: ${Math.floor(SPARK_DAILY_READS / Math.max(1, totalReads))} matches (by reads), ${Math.floor(SPARK_DAILY_WRITES / Math.max(1, totalWrites))} matches (by writes)`
  );

  await testEnv.cleanup();
}

void main();
