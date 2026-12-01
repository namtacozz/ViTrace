# Contributing to ViTrace

Thank you for contributing to **ViTrace (Tranh Tâm)**.

## Local Setup

```bash
npm install
npm run dev
```

ViTrace works out of the box in offline/local mode. For online multiplayer testing, copy `.env.example` to `.env` and follow [docs/FIREBASE_SETUP.md](./docs/FIREBASE_SETUP.md).

## Architecture & Design Rules

1. **Deterministic Core (`src/engine/` & `src/config/`):**
   - Must have **zero** imports from React, DOM (`window`, `document`), or Firebase.
   - Any rule or pen changes in `src/engine/` must include unit tests in `tests/resolver.test.ts`.
2. **UI & Theme Tokens (`docs/AI/DESIGN_RULES.md`):**
   - Always use CSS variables from `src/styles/tokens.css` (Milk Cream & Obsidian Dark themes).
   - Never use `#000000`, blurred `box-shadow`, or em-dash (`—`) in UI display strings.
   - Interactive buttons must meet `>= 44px` touch target height on mobile.
3. **Firebase Spark & Security (`firestore.rules`):**
   - No Cloud Functions are used; gameplay uses a host-authoritative model with Commit-Reveal for turn intents and Tug-of-War choices.
   - Any new field in `users/{uid}` must be added to `validUserKeys` in `firestore.rules` and covered in `tests/firestore.rules.test.ts`.

## Verification Before Opening a PR

```bash
npm test
npx tsc --noEmit
npm run build
```

If you modify `firestore.rules`, also run the Firestore Emulator test suite:

```bash
npx firebase emulators:exec --only firestore "npx vitest run tests/firestore.rules.test.ts"
```
