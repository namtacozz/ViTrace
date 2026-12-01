import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const STARTER_DECK = [
  'chi', 'muc', 'keo', 'tay', 'than', 'ke',
  'bang', 'giay_can', 'da_quang', 'hoa_ao', 'hoan_vi', 'cau_vong',
];

const hasEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

describe.skipIf(!hasEmulator)('Firestore Security Rules', () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
    const [host, portStr] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
    testEnv = await initializeTestEnvironment({
      projectId: 'vitrace-rules-test',
      firestore: {
        host,
        port: Number(portStr),
        rules,
      },
    });
  }, 30000);

  beforeEach(async () => {
    await testEnv.clearFirestore();
  });

  afterAll(async () => {
    await testEnv?.cleanup();
  });

  it('prevents outsiders from listing rooms while allowing get by code', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();

    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'ABC12'), {
        code: 'ABC12',
        hostId: 'alice',
        status: 'waiting',
        currentTurn: 1,
      })
    );

    await assertSucceeds(getDoc(doc(bobDb, 'rooms', 'ABC12')));
    await assertFails(getDocs(collection(bobDb, 'rooms')));
  });

  it('allows room members to query intents by turn while blocking move-leaking fields on unrevealed intents', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    const charlieDb = testEnv.authenticatedContext('charlie').firestore();

    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'ROOM1'), {
        code: 'ROOM1',
        hostId: 'alice',
        status: 'waiting',
        currentTurn: 1,
      })
    );

    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'ROOM1', 'players', 'alice'), {
        playerId: 'alice',
        seatIndex: 0,
        isBot: false,
        ready: true,
        lastSeen: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(bobDb, 'rooms', 'ROOM1', 'players', 'bob'), {
        playerId: 'bob',
        seatIndex: 1,
        isBot: false,
        ready: true,
        lastSeen: serverTimestamp(),
      })
    );
    await assertSucceeds(updateDoc(doc(aliceDb, 'rooms', 'ROOM1'), { status: 'playing' }));

    const intentRefAlice = doc(aliceDb, 'rooms', 'ROOM1', 'intents', '1_alice');

    // Non-member cannot create or query intents
    await assertFails(
      setDoc(doc(charlieDb, 'rooms', 'ROOM1', 'intents', '1_charlie'), {
        playerId: 'charlie',
        seatIndex: 2,
        turn: 1,
        commitHash: 'charlie123',
        revealed: false,
      })
    );
    await assertFails(
      getDocs(query(collection(charlieDb, 'rooms', 'ROOM1', 'intents'), where('turn', '==', 1)))
    );

    // Unrevealed intent with move-leaking fields (type, intentJson, salt) is blocked on create
    for (const leaked of [
      { type: 'move' },
      { intentJson: '{"type":"move"}' },
      { salt: 'secret_salt' },
    ]) {
      await assertFails(
        setDoc(intentRefAlice, {
          playerId: 'alice',
          seatIndex: 0,
          turn: 1,
          commitHash: 'abc123',
          revealed: false,
          ...leaked,
        })
      );
    }

    // Valid unrevealed commit succeeds
    await assertSucceeds(
      setDoc(intentRefAlice, {
        playerId: 'alice',
        seatIndex: 0,
        turn: 1,
        commitHash: 'abc123',
        revealed: false,
      })
    );

    // Update keeping revealed: false while adding move-leaking fields is blocked
    await assertFails(updateDoc(intentRefAlice, { intentJson: '{"type":"move"}', salt: 's1' }));

    // Opponent (Bob) CAN query intents by turn even while Alice's intent has revealed: false
    await assertSucceeds(
      getDocs(query(collection(bobDb, 'rooms', 'ROOM1', 'intents'), where('turn', '==', 1)))
    );

    // Once revealed, Alice can attach intentJson, salt, and type
    await assertSucceeds(
      updateDoc(intentRefAlice, {
        revealed: true,
        type: 'move',
        direction: 'up',
        intentJson: '{"type":"move","direction":"up"}',
        salt: 's1',
      })
    );
    await assertSucceeds(getDoc(doc(bobDb, 'rooms', 'ROOM1', 'intents', '1_alice')));
  });

  it('prevents overwriting opponent intent, mutating commitHash/turn/playerId, or un-revealing', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();

    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'ROOM_CR'), {
        code: 'ROOM_CR',
        hostId: 'alice',
        status: 'waiting',
        currentTurn: 1,
      })
    );
    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'ROOM_CR', 'players', 'alice'), {
        playerId: 'alice',
        seatIndex: 0,
        isBot: false,
        ready: true,
        lastSeen: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(bobDb, 'rooms', 'ROOM_CR', 'players', 'bob'), {
        playerId: 'bob',
        seatIndex: 1,
        isBot: false,
        ready: true,
        lastSeen: serverTimestamp(),
      })
    );
    await assertSucceeds(updateDoc(doc(aliceDb, 'rooms', 'ROOM_CR'), { status: 'playing' }));

    const intentRefAlice = doc(aliceDb, 'rooms', 'ROOM_CR', 'intents', '1_alice');
    const intentRefBobWrite = doc(bobDb, 'rooms', 'ROOM_CR', 'intents', '1_alice');

    await assertSucceeds(
      setDoc(intentRefAlice, {
        playerId: 'alice',
        seatIndex: 0,
        turn: 1,
        commitHash: 'hash_v1',
        revealed: false,
      })
    );

    // Opponent cannot overwrite Alice's intent (even if claiming playerId: 'bob')
    await assertFails(
      setDoc(intentRefBobWrite, {
        playerId: 'bob',
        seatIndex: 1,
        turn: 1,
        commitHash: 'hijacked',
        revealed: true,
      })
    );
    await assertFails(updateDoc(intentRefBobWrite, { revealed: true, type: 'auto' }));

    // Owner cannot mutate commitHash, turn, or playerId after commit
    await assertFails(updateDoc(intentRefAlice, { commitHash: 'hash_v2', revealed: true }));
    await assertFails(updateDoc(intentRefAlice, { turn: 2, revealed: true }));
    await assertFails(updateDoc(intentRefAlice, { playerId: 'bob', revealed: true }));

    // Valid reveal succeeds
    await assertSucceeds(updateDoc(intentRefAlice, { revealed: true, type: 'move', direction: 'up' }));

    // Cannot revert revealed back to false
    await assertFails(updateDoc(intentRefAlice, { revealed: false }));
  });

  it('prevents players from editing another player doc, host overwriting real players, joining playing room, listing by outsiders, or forging lastSeen', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    const charlieDb = testEnv.authenticatedContext('charlie').firestore();

    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'ROOM2'), {
        code: 'ROOM2',
        hostId: 'alice',
        status: 'waiting',
        currentTurn: 1,
      })
    );

    // Forging lastSeen with client Date.now() fails
    await assertFails(
      setDoc(doc(aliceDb, 'rooms', 'ROOM2', 'players', 'alice'), {
        playerId: 'alice',
        seatIndex: 0,
        isBot: false,
        ready: true,
        lastSeen: Date.now(),
      })
    );

    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'ROOM2', 'players', 'alice'), {
        playerId: 'alice',
        seatIndex: 0,
        isBot: false,
        ready: true,
        lastSeen: serverTimestamp(),
      })
    );

    await assertSucceeds(
      setDoc(doc(bobDb, 'rooms', 'ROOM2', 'players', 'bob'), {
        playerId: 'bob',
        seatIndex: 1,
        isBot: false,
        ready: true,
        lastSeen: serverTimestamp(),
      })
    );

    // Host can create and update a Bot
    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'ROOM2', 'players', 'bot-1'), {
        playerId: 'bot-1',
        seatIndex: 2,
        isBot: true,
        ready: true,
        lastSeen: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(aliceDb, 'rooms', 'ROOM2', 'players', 'bot-1'), {
        ready: false,
        lastSeen: serverTimestamp(),
      })
    );

    // Room member can list players, outsider cannot
    await assertSucceeds(getDocs(collection(bobDb, 'rooms', 'ROOM2', 'players')));
    await assertFails(getDocs(collection(charlieDb, 'rooms', 'ROOM2', 'players')));

    // Bob cannot overwrite Alice
    await assertFails(
      setDoc(doc(bobDb, 'rooms', 'ROOM2', 'players', 'alice'), {
        playerId: 'alice',
        seatIndex: 0,
        isBot: false,
        ready: false,
        lastSeen: serverTimestamp(),
      })
    );

    // Host (Alice) cannot overwrite real human player (Bob), even by setting isBot: true
    await assertFails(
      updateDoc(doc(aliceDb, 'rooms', 'ROOM2', 'players', 'bob'), {
        isBot: true,
        ready: false,
        lastSeen: serverTimestamp(),
      })
    );

    // Updating own lastSeen with forged timestamp fails
    await assertFails(
      updateDoc(doc(bobDb, 'rooms', 'ROOM2', 'players', 'bob'), {
        lastSeen: Date.now() + 999999,
      })
    );

    // Transition room to playing -> Charlie cannot join
    await assertSucceeds(updateDoc(doc(aliceDb, 'rooms', 'ROOM2'), { status: 'playing' }));
    await assertFails(
      setDoc(doc(charlieDb, 'rooms', 'ROOM2', 'players', 'charlie'), {
        playerId: 'charlie',
        seatIndex: 3,
        isBot: false,
        ready: false,
        lastSeen: serverTimestamp(),
      })
    );
  });

  it('prevents hijacking recoveryIndex and blocks inflated ink or 18 pens', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();

    await assertSucceeds(
      setDoc(doc(aliceDb, 'users', 'alice'), {
        deviceId: 'VT-ALICE1',
        displayName: 'Alice',
        avatarId: 'ink_drop',
        hasOnboarded: true,
        ink: 100,
        collection: STARTER_DECK,
        deck: STARTER_DECK,
        pityRare: 0,
        pityLegendary: 0,
        dailyMatchesDate: '2026-11-30',
        dailyMatchesCount: 0,
        totalMatches: 0,
        totalWins: 0,
        recentMatches: [],
        recoveryHash: 'hash_alice',
        updatedAt: Date.now(),
      })
    );

    // Fake recoveryIndex with inflated ink or 18 pens is blocked on create
    await assertFails(
      setDoc(doc(aliceDb, 'recoveryIndex', 'hash_alice'), {
        ownerUid: 'alice',
        profile: { ink: 99999, collection: STARTER_DECK },
        updatedAt: Date.now(),
      })
    );
    await assertFails(
      setDoc(doc(aliceDb, 'recoveryIndex', 'hash_alice'), {
        ownerUid: 'alice',
        profile: {
          ink: 100,
          collection: [...STARTER_DECK, 'sap', 'gom', 'lo_xo', 'bay', 'phong_an', 'hoa_ao'],
        },
        updatedAt: Date.now(),
      })
    );

    // Valid recoveryIndex matching users/alice succeeds
    await assertSucceeds(
      setDoc(doc(aliceDb, 'recoveryIndex', 'hash_alice'), {
        ownerUid: 'alice',
        profile: { ink: 100, collection: STARTER_DECK },
        updatedAt: Date.now(),
      })
    );

    // Owner cannot inflate ink/collection in recoveryIndex on update either
    await assertFails(
      updateDoc(doc(aliceDb, 'recoveryIndex', 'hash_alice'), {
        profile: { ink: 500, collection: STARTER_DECK },
        updatedAt: Date.now() + 500,
      })
    );

    // Owner can update their own recoveryIndex entry when matching users/alice
    await assertSucceeds(
      setDoc(
        doc(aliceDb, 'recoveryIndex', 'hash_alice'),
        {
          ownerUid: 'alice',
          profile: { ink: 100, collection: STARTER_DECK },
          updatedAt: Date.now() + 1000,
        },
        { merge: true }
      )
    );

    // Bob cannot hijack Alice's recoveryIndex entry
    await assertFails(
      setDoc(
        doc(bobDb, 'recoveryIndex', 'hash_alice'),
        {
          ownerUid: 'bob',
          profile: { ink: 100, collection: STARTER_DECK },
          updatedAt: Date.now(),
        },
        { merge: true }
      )
    );
  });

  it('prevents reading another user profile, storing plaintext recoveryCode, inflating Ink > +120, or using unowned pens', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();

    const validProfile = {
      deviceId: 'VT-123',
      displayName: 'Alice',
      avatarId: 'ink_drop',
      hasOnboarded: true,
      ink: 100,
      collection: STARTER_DECK,
      deck: STARTER_DECK,
      pityRare: 0,
      pityLegendary: 0,
      dailyMatchesDate: '2026-11-29',
      dailyMatchesCount: 0,
      totalMatches: 0,
      totalWins: 0,
      recentMatches: [],
      recoveryHash: 'deadbeef',
      updatedAt: Date.now(),
    };

    // Plaintext recoveryCode is rejected
    await assertFails(
      setDoc(doc(aliceDb, 'users', 'alice'), {
        ...validProfile,
        recoveryCode: 'VT-1111-2222-3333-4444',
      })
    );

    // Non-starter pen in collection on create is rejected
    await assertFails(
      setDoc(doc(aliceDb, 'users', 'alice'), {
        ...validProfile,
        collection: [...STARTER_DECK.slice(0, 11), 'hoa_ao'],
      })
    );

    // Unowned pen in deck on create is rejected
    await assertFails(
      setDoc(doc(aliceDb, 'users', 'alice'), {
        ...validProfile,
        deck: [...STARTER_DECK.slice(0, 11), 'phong_an'],
      })
    );

    // Valid creation succeeds
    await assertSucceeds(setDoc(doc(aliceDb, 'users', 'alice'), validProfile));

    // Putting unowned pen into deck on update is rejected
    await assertFails(
      updateDoc(doc(aliceDb, 'users', 'alice'), {
        deck: [...STARTER_DECK.slice(0, 11), 'phong_an'],
      })
    );

    // Bob cannot read Alice's profile
    await assertFails(getDoc(doc(bobDb, 'users', 'alice')));

    // Alice cannot inflate Ink by more than +120 in one update
    await assertFails(updateDoc(doc(aliceDb, 'users', 'alice'), { ink: 250 }));

    // Valid reward (+50) succeeds
    await assertSucceeds(updateDoc(doc(aliceDb, 'users', 'alice'), { ink: 150 }));

    // Single-roll Legendary duplicate net gain (+100: -100 cost + 200 refund) succeeds under <= +120 ceiling
    await assertSucceeds(updateDoc(doc(aliceDb, 'users', 'alice'), { ink: 250 }));

    // +121 in a single update still fails
    await assertFails(updateDoc(doc(aliceDb, 'users', 'alice'), { ink: 371 }));
  });

  it('enforces tugChoices commit-reveal rules for members, bots, and outsiders', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    const charlieDb = testEnv.authenticatedContext('charlie').firestore();

    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'TUG1'), {
        code: 'TUG1',
        hostId: 'alice',
        status: 'waiting',
        currentTurn: 1,
      })
    );
    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'TUG1', 'players', 'alice'), {
        playerId: 'alice',
        seatIndex: 0,
        isBot: false,
        ready: true,
        lastSeen: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(bobDb, 'rooms', 'TUG1', 'players', 'bob'), {
        playerId: 'bob',
        seatIndex: 1,
        isBot: false,
        ready: true,
        lastSeen: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'TUG1', 'players', 'bot-1'), {
        playerId: 'bot-1',
        seatIndex: 2,
        isBot: true,
        ready: true,
        lastSeen: serverTimestamp(),
      })
    );

    const aliceChoiceRef = doc(aliceDb, 'rooms', 'TUG1', 'tugChoices', '1_alice');
    const bobChoiceRef = doc(bobDb, 'rooms', 'TUG1', 'tugChoices', '1_bob');

    // Unrevealed tugChoice CANNOT include choice or salt
    await assertFails(
      setDoc(aliceChoiceRef, {
        playerId: 'alice',
        round: 1,
        commitHash: 'hash_alice_1',
        revealed: false,
        choice: 'circle',
      })
    );
    await assertFails(
      setDoc(aliceChoiceRef, {
        playerId: 'alice',
        round: 1,
        commitHash: 'hash_alice_1',
        revealed: false,
        salt: 'secret_salt',
      })
    );
    // Human player cannot create revealed:true directly on create
    await assertFails(
      setDoc(aliceChoiceRef, {
        playerId: 'alice',
        round: 1,
        commitHash: 'hash_alice_1',
        revealed: true,
        choice: 'circle',
        salt: 'secret_salt',
      })
    );

    // Wrong choiceId format (not matching ${round}_${playerId}) is rejected
    await assertFails(
      setDoc(doc(bobDb, 'rooms', 'TUG1', 'tugChoices', 'bob'), {
        playerId: 'bob',
        round: 1,
        commitHash: 'hash_bob_1',
        revealed: false,
      })
    );

    // Valid commit without choice/salt succeeds for Alice and Bob
    await assertSucceeds(
      setDoc(aliceChoiceRef, {
        playerId: 'alice',
        round: 1,
        commitHash: 'hash_alice_1',
        revealed: false,
        isBot: false,
      })
    );
    await assertSucceeds(
      setDoc(bobChoiceRef, {
        playerId: 'bob',
        round: 1,
        commitHash: 'hash_bob_1',
        revealed: false,
      })
    );

    // Bob can read Alice's committed doc, but choice is undefined before reveal
    const aliceSnapBeforeReveal = await assertSucceeds(
      getDoc(doc(bobDb, 'rooms', 'TUG1', 'tugChoices', '1_alice'))
    );
    expect(aliceSnapBeforeReveal.data()?.choice).toBeUndefined();
    expect(aliceSnapBeforeReveal.data()?.salt).toBeUndefined();

    // Cannot mutate commitHash, round, or playerId on update
    await assertFails(
      updateDoc(aliceChoiceRef, {
        commitHash: 'tampered_hash',
        revealed: true,
        choice: 'circle',
        salt: 'salt1',
      })
    );
    await assertFails(
      updateDoc(aliceChoiceRef, {
        round: 2,
        revealed: true,
        choice: 'circle',
        salt: 'salt1',
      })
    );
    await assertFails(
      updateDoc(aliceChoiceRef, {
        playerId: 'bob',
        revealed: true,
        choice: 'circle',
        salt: 'salt1',
      })
    );

    // Valid reveal succeeds
    await assertSucceeds(
      setDoc(
        aliceChoiceRef,
        {
          playerId: 'alice',
          round: 1,
          commitHash: 'hash_alice_1',
          choice: 'circle',
          salt: 'salt1',
          revealed: true,
        },
        { merge: true }
      )
    );
    await assertSucceeds(
      updateDoc(bobChoiceRef, {
        choice: 'dot',
        salt: 'salt2',
        revealed: true,
      })
    );

    // Cannot un-reveal (true -> false)
    await assertFails(
      updateDoc(aliceChoiceRef, {
        revealed: false,
      })
    );

    // Host (Alice) can write and read a Bot's tugChoice (revealed: true directly)
    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'TUG1', 'tugChoices', '1_bot-1'), {
        playerId: 'bot-1',
        round: 1,
        commitHash: 'hash_bot_1',
        choice: 'line',
        salt: 'bot_salt',
        revealed: true,
        isBot: true,
      })
    );
    const botSnap = await assertSucceeds(
      getDoc(doc(bobDb, 'rooms', 'TUG1', 'tugChoices', '1_bot-1'))
    );
    expect(botSnap.data()?.choice).toBe('line');

    // Non-host (Bob) CANNOT overwrite Alice's or bot-1's choice
    await assertFails(
      updateDoc(doc(bobDb, 'rooms', 'TUG1', 'tugChoices', '1_alice'), {
        choice: 'dot',
      })
    );
    await assertFails(
      setDoc(doc(bobDb, 'rooms', 'TUG1', 'tugChoices', '1_bot-1'), {
        playerId: 'bot-1',
        round: 1,
        commitHash: 'hash_bot_1',
        choice: 'dot',
        salt: 'bot_salt',
        revealed: true,
        isBot: true,
      })
    );

    // Host (Alice) CANNOT overwrite real player Bob's choice
    await assertFails(
      updateDoc(doc(aliceDb, 'rooms', 'TUG1', 'tugChoices', '1_bob'), {
        choice: 'circle',
      })
    );

    // Outsider (Charlie) CANNOT read or write tugChoices
    await assertFails(getDoc(doc(charlieDb, 'rooms', 'TUG1', 'tugChoices', '1_bob')));
    await assertFails(
      setDoc(doc(charlieDb, 'rooms', 'TUG1', 'tugChoices', '1_charlie'), {
        playerId: 'charlie',
        round: 1,
        commitHash: 'hash_charlie_1',
        revealed: false,
      })
    );
  });

  it('accepts syncToFirestore-shaped user payload and rejects local-only fields', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();

    const syncPayload = {
      deviceId: 'VT-SYNC01',
      displayName: 'Người chơi NC01',
      avatarId: 'ink_drop',
      hasOnboarded: false,
      ink: 100,
      collection: STARTER_DECK,
      deck: STARTER_DECK,
      pityRare: 0,
      pityLegendary: 0,
      dailyMatchesDate: '2026-11-30',
      dailyMatchesCount: 0,
      totalMatches: 0,
      totalWins: 0,
      recentMatches: [],
      updatedAt: Date.now(),
      recoveryHash: 'hash_sync_alice',
    };

    // Local-only fields must be rejected
    for (const localField of ['skipAnimations', 'skipTutorialHints', 'lastPlayConfig', 'rollHistory']) {
      await assertFails(
        setDoc(doc(aliceDb, 'users', 'alice'), {
          ...syncPayload,
          [localField]: localField === 'lastPlayConfig' ? { mode: 'bot', playerCount: 2, difficulty: 'easy' } : false,
        })
      );
    }

    // Exact syncToFirestore payload succeeds on create and merge update
    await assertSucceeds(setDoc(doc(aliceDb, 'users', 'alice'), syncPayload, { merge: true }));
    await assertSucceeds(
      setDoc(
        doc(aliceDb, 'users', 'alice'),
        {
          ...syncPayload,
          ink: 150,
          totalMatches: 1,
          totalWins: 1,
          updatedAt: Date.now() + 1000,
        },
        { merge: true }
      )
    );
  });

  it('allows restoring profile with >100 ink and >12 pens via valid recoveryIndex while blocking cheats', async () => {
    const oldDeviceDb = testEnv.authenticatedContext('old-device').firestore();
    const newDeviceDb = testEnv.authenticatedContext('new-device').firestore();
    const thirdDeviceDb = testEnv.authenticatedContext('third-device').firestore();

    const restoredCollection = [...STARTER_DECK, 'sap', 'bay', 'hoa_ao'];
    const recoveryHash = 'recovery_hash_valid_01';

    const oldProfilePayload = {
      deviceId: 'VT-OLD01',
      displayName: 'Người chơi OLD1',
      avatarId: 'crown',
      hasOnboarded: true,
      ink: 450,
      collection: restoredCollection,
      deck: STARTER_DECK,
      pityRare: 3,
      pityLegendary: 12,
      dailyMatchesDate: '2026-11-30',
      dailyMatchesCount: 2,
      totalMatches: 10,
      totalWins: 7,
      recentMatches: [],
      updatedAt: Date.now(),
      recoveryHash,
    };

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', 'old-device'), oldProfilePayload);
    });

    await assertSucceeds(
      setDoc(doc(oldDeviceDb, 'recoveryIndex', recoveryHash), {
        ownerUid: 'old-device',
        profile: oldProfilePayload,
        updatedAt: oldProfilePayload.updatedAt,
      })
    );

    // Cheating: inflating ink above recoveryDoc.profile.ink fails
    await assertFails(
      setDoc(
        doc(newDeviceDb, 'users', 'new-device'),
        {
          ...oldProfilePayload,
          ink: 999,
          restoredFromHash: recoveryHash,
        },
        { merge: true }
      )
    );

    // Cheating: adding unrecovered pen to collection fails
    await assertFails(
      setDoc(
        doc(newDeviceDb, 'users', 'new-device'),
        {
          ...oldProfilePayload,
          collection: [...restoredCollection, 'phong_an'],
          restoredFromHash: recoveryHash,
        },
        { merge: true }
      )
    );

    // Cheating: nonexistent recoveryHash fails
    await assertFails(
      setDoc(
        doc(newDeviceDb, 'users', 'new-device'),
        {
          ...oldProfilePayload,
          restoredFromHash: 'nonexistent_hash',
        },
        { merge: true }
      )
    );

    // Valid restore on brand-new uid (create path) succeeds
    await assertSucceeds(
      setDoc(
        doc(newDeviceDb, 'users', 'new-device'),
        {
          ...oldProfilePayload,
          restoredFromHash: recoveryHash,
        },
        { merge: true }
      )
    );

    // Valid restore on uid that already has a default starter doc (update path) also succeeds
    await assertSucceeds(
      setDoc(doc(thirdDeviceDb, 'users', 'third-device'), {
        deviceId: 'VT-NEW03',
        displayName: 'Người chơi EW03',
        avatarId: 'ink_drop',
        hasOnboarded: false,
        ink: 100,
        collection: STARTER_DECK,
        deck: STARTER_DECK,
        pityRare: 0,
        pityLegendary: 0,
        dailyMatchesDate: '2026-11-30',
        dailyMatchesCount: 0,
        totalMatches: 0,
        totalWins: 0,
        recentMatches: [],
        updatedAt: Date.now(),
        recoveryHash: 'third_hash',
      })
    );
    await assertSucceeds(
      setDoc(
        doc(thirdDeviceDb, 'users', 'third-device'),
        {
          ...oldProfilePayload,
          restoredFromHash: recoveryHash,
        },
        { merge: true }
      )
    );
  });

  it('blocks human intent create with revealed:true, blocks post-reveal delete, allows salt reveal & old-turn cleanup, and validates lastTurnIntentsJson', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();

    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'ROOM_IR'), {
        code: 'ROOM_IR',
        hostId: 'alice',
        status: 'waiting',
        currentTurn: 1,
      })
    );
    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'ROOM_IR', 'players', 'alice'), {
        playerId: 'alice',
        seatIndex: 0,
        isBot: false,
        ready: true,
        lastSeen: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(bobDb, 'rooms', 'ROOM_IR', 'players', 'bob'), {
        playerId: 'bob',
        seatIndex: 1,
        isBot: false,
        ready: true,
        lastSeen: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'ROOM_IR', 'players', 'bot-1'), {
        playerId: 'bot-1',
        seatIndex: 2,
        isBot: true,
        ready: true,
        lastSeen: serverTimestamp(),
      })
    );
    await assertSucceeds(updateDoc(doc(aliceDb, 'rooms', 'ROOM_IR'), { status: 'playing' }));

    // Human player (Bob) CANNOT create an intent with revealed: true
    await assertFails(
      setDoc(doc(bobDb, 'rooms', 'ROOM_IR', 'intents', '1_bob'), {
        playerId: 'bob',
        seatIndex: 1,
        turn: 1,
        commitHash: 'hash_bob',
        revealed: true,
      })
    );

    // Host creating for a Bot with isBot: true and revealed: true succeeds
    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'ROOM_IR', 'intents', '1_bot-1'), {
        playerId: 'bot-1',
        seatIndex: 2,
        turn: 1,
        isBot: true,
        commitHash: 'hash_bot',
        revealed: true,
      })
    );

    // Human player creates unrevealed intent, can delete while unrevealed
    const bobIntentRef = doc(bobDb, 'rooms', 'ROOM_IR', 'intents', '1_bob');
    await assertSucceeds(
      setDoc(bobIntentRef, {
        playerId: 'bob',
        seatIndex: 1,
        turn: 1,
        commitHash: 'hash_bob_1',
        revealed: false,
      })
    );
    await assertSucceeds(deleteDoc(bobIntentRef));

    // Re-create unrevealed intent and reveal with salt + intentJson
    await assertSucceeds(
      setDoc(bobIntentRef, {
        playerId: 'bob',
        seatIndex: 1,
        turn: 1,
        commitHash: 'hash_bob_2',
        revealed: false,
      })
    );
    await assertSucceeds(
      updateDoc(bobIntentRef, {
        revealed: true,
        salt: 'random_salt_123',
        intentJson: '{"type":"move","direction":"up"}',
      })
    );

    // Player CANNOT delete their already-revealed intent
    await assertFails(deleteDoc(bobIntentRef));

    // Host CANNOT delete current-turn revealed intent before advancing turn
    const aliceBobIntentRef = doc(aliceDb, 'rooms', 'ROOM_IR', 'intents', '1_bob');
    await assertFails(deleteDoc(aliceBobIntentRef));

    // Host updating room with valid lastTurnIntentsJson (<= 16000) and advancing currentTurn succeeds
    await assertSucceeds(
      updateDoc(doc(aliceDb, 'rooms', 'ROOM_IR'), {
        currentTurn: 2,
        lastTurnIntentsJson: JSON.stringify({ bob: { type: 'move', direction: 'up' } }),
      })
    );

    // Host updating room with oversized lastTurnIntentsJson (> 16000) fails
    await assertFails(
      updateDoc(doc(aliceDb, 'rooms', 'ROOM_IR'), {
        lastTurnIntentsJson: 'x'.repeat(16001),
      })
    );

    // Host resetting lastTurnIntentsJson to null (e.g. playAgain/startMatch) succeeds
    await assertSucceeds(
      updateDoc(doc(aliceDb, 'rooms', 'ROOM_IR'), {
        lastTurnIntentsJson: null,
      })
    );

    // Host CAN clean up old-turn intents (turn < currentTurn)
    await assertSucceeds(deleteDoc(aliceBobIntentRef));
  });

  it('allows joining player to claim one null slot in rooms.seats with RoomSeat objects when waiting while blocking seat tampering', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    const charlieDb = testEnv.authenticatedContext('charlie').firestore();

    const makeSeat = (seatIndex: number, playerId: string, isBot = false) => ({
      seatIndex,
      playerId,
      displayName: `Player ${seatIndex + 1}`,
      avatar: 'ink_drop',
      isBot,
      ready: true,
      deck: STARTER_DECK,
    });

    const aliceSeat = makeSeat(0, 'alice');
    const bobSeat = makeSeat(1, 'bob');
    const charlieSeat = makeSeat(1, 'charlie');

    await assertSucceeds(
      setDoc(doc(aliceDb, 'rooms', 'SEAT3P'), {
        code: 'SEAT3P',
        hostId: 'alice',
        mode: 'online',
        status: 'waiting',
        currentTurn: 1,
        lastTurnIntentsJson: null,
        seats: [aliceSeat, null, null],
        updatedAt: serverTimestamp(),
      })
    );

    // Bob cannot overwrite Alice's seat
    await assertFails(
      updateDoc(doc(bobDb, 'rooms', 'SEAT3P'), {
        seats: [makeSeat(0, 'bob'), null, null],
        updatedAt: serverTimestamp(),
      })
    );

    // Bob cannot claim 2 null slots at once
    await assertFails(
      updateDoc(doc(bobDb, 'rooms', 'SEAT3P'), {
        seats: [aliceSeat, bobSeat, makeSeat(2, 'bob')],
        updatedAt: serverTimestamp(),
      })
    );

    // Bob cannot claim a slot with isBot: true or mismatched seatIndex
    await assertFails(
      updateDoc(doc(bobDb, 'rooms', 'SEAT3P'), {
        seats: [aliceSeat, makeSeat(1, 'bob', true), null],
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(bobDb, 'rooms', 'SEAT3P'), {
        seats: [aliceSeat, makeSeat(2, 'bob'), null],
        updatedAt: serverTimestamp(),
      })
    );

    // Bob cannot modify other room fields (like hostId or status) when claiming a seat
    await assertFails(
      updateDoc(doc(bobDb, 'rooms', 'SEAT3P'), {
        seats: [aliceSeat, bobSeat, null],
        hostId: 'bob',
        updatedAt: serverTimestamp(),
      })
    );

    // Bob CAN atomically claim one null slot with a valid RoomSeat map
    await assertSucceeds(
      updateDoc(doc(bobDb, 'rooms', 'SEAT3P'), {
        seats: [aliceSeat, bobSeat, null],
        updatedAt: serverTimestamp(),
      })
    );

    // Bob CANNOT clear Alice's seat when leaving
    await assertFails(
      updateDoc(doc(bobDb, 'rooms', 'SEAT3P'), {
        seats: [null, bobSeat, null],
        updatedAt: serverTimestamp(),
      })
    );

    // Bob CAN clear his own seat to null when leaving
    await assertSucceeds(
      updateDoc(doc(bobDb, 'rooms', 'SEAT3P'), {
        seats: [aliceSeat, null, null],
        updatedAt: serverTimestamp(),
      })
    );

    // Once room is playing, Charlie cannot claim a null slot
    await assertSucceeds(updateDoc(doc(aliceDb, 'rooms', 'SEAT3P'), { status: 'playing' }));
    await assertFails(
      updateDoc(doc(charlieDb, 'rooms', 'SEAT3P'), {
        seats: [aliceSeat, charlieSeat, null],
        updatedAt: serverTimestamp(),
      })
    );
  });
});
