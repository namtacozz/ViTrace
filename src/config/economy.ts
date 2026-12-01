import type { PenRarity } from './pens';

export const ECONOMY_CONFIG = {
  inkRewards: {
    win: 50,
    loss: 25,
    botWin: 15,
    botLoss: 8,
    forfeit: 0,
    minTurnsForReward: 5,
    dailyFullRewardCap: 12,
    postCapMultiplier: 0.2,
  },
  roll: {
    cost: 100,
    rates: {
      common: 0.715,
      rare: 0.205,
      epic: 0.068,
      legendary: 0.012,
    } as Record<PenRarity, number>,
    pity: {
      rareOrHigherMax: 10,
      epicOrHigherMax: 30,
      legendaryMax: 80,
    },
    duplicateRefund: {
      common: 20,
      rare: 50,
      epic: 120,
      legendary: 200,
    } as Record<PenRarity, number>,
  },
  match: {
    boardSize: 9,
    center: { x: 4, y: 4 },
    maxTurns: 20,
    turnDurationSeconds: 60,
    tugOfWarDurationSeconds: 5,
    maxTugOfWarRounds: 3,
    maxConsecutiveAfkTurns: 3,
    heartbeatIntervalSeconds: 20,
    disconnectWarningSeconds: 30,
    disconnectGraceSeconds: 45,
    disconnectForfeitSeconds: 90,
  },
} as const;
