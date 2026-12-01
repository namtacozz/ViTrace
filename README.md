# ViTrace (Tranh Tâm)

[![CI](https://github.com/namtacozz/ViTrace/actions/workflows/ci.yml/badge.svg)](https://github.com/namtacozz/ViTrace/actions/workflows/ci.yml)

Open-source 2-4 player simultaneous-turn tactical board game on a 9x9 grid. Race from opposite corners to the Center cell using **70 Pens** in a Cozy Monoline Doodle style (Vietnamese & English).

**Live Demo:** https://vitrace-3d2f0.web.app

## Features
- **9x9 Simultaneous Turns:** Secretly lock `Move` or `Draw` each turn, resolved deterministically with Commit-Reveal online sync.
- **70 Pens & 12-Pen Deck:** 4 rarity tiers (`32 Common / 21 Rare / 13 Epic / 4 Legendary`) built into a `6/3/2/1` deck with counterplay matrix and Gacha Ink economy.
- **Edge Walls & Exit Law:** Walls sit on cell gaps (`EdgeMark`), permanent walls cannot seal all BFS paths to Center, and ties resolve via Commit-Reveal Tug-of-War.
- **Online PvP & Local Play:** Host-authoritative Firebase Firestore rooms (5-char code, optional Lobby Bots) plus instant offline fallback without `.env`.
- **Cozy Monoline Doodle UI:** 2 themes (Milk Cream & Obsidian Dark), colorblind-friendly player shapes, procedural Web Audio SFX & BGM.

## Quick Start

```bash
npm install
npm run dev
```

ViTrace runs immediately in local mode. To enable online multiplayer and cloud profile sync:
1. Copy `.env.example` to `.env` and fill in your Firebase project keys.
2. Deploy `firestore.rules` to your Firebase project (see [docs/FIREBASE_SETUP.md](./docs/FIREBASE_SETUP.md)).

## Test & Build

```bash
npm test                                                                          # Unit tests (Vitest)
npx tsc --noEmit                                                                  # TypeScript strict check
npm run build                                                                     # Production bundle (Vite)
npx firebase emulators:exec --only firestore "npx vitest run tests/firestore.rules.test.ts"  # Firestore Rules (Emulator)
```

## Documentation & Contributing
- Contributing Guide: [CONTRIBUTING.md](./CONTRIBUTING.md)
- Game Design: [docs/GDD.md](./docs/GDD.md)
- Visual Design System: [docs/COZYDESIGN.md](./docs/COZYDESIGN.md)
- Architecture & ADRs: [docs/AI/ARCHITECTURE.md](./docs/AI/ARCHITECTURE.md) | [docs/AI/DECISIONS.md](./docs/AI/DECISIONS.md)
- Issues and pull requests are welcome. Please keep `src/engine/` and `src/config/` free of DOM/React/Firebase imports and ensure `npm test`, `npx tsc --noEmit`, and `npm run build` pass.

## License
[MIT](./LICENSE)
