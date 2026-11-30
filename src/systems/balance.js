// Game balance lives in public/balance.json so it can be tuned without touching
// code. This module ships the same numbers as defaults (the game still runs if
// the file is missing or malformed) and merges the file over them at startup.

import { BUBBLE_TYPES } from '../data/bubbles.js';

const DEFAULTS = {
  player: {
    startingLives: 3,
    maxLives: 5,
    moveSpeed: 118,
    bootsSpeedMultiplier: 1.35,
    hurtInvulnerability: 2.2,
    shieldInvulnerability: 1.1,
    reviveSeconds: 3,
    reviveScore: 400,
  },
  harpoon: {
    originAboveFeet: 24,
    returnSpeed: 900,
    twinLimit: 2,
    default: { timeToCeiling: 1.5, reach: 230, cooldown: 0.36, rapidCooldown: 0.19, hitCooldown: 0.07 },
    sticky: { reach: 300, speed: 660, cooldown: 0.5, holdSeconds: 2.8 },
    lance: { reach: 330, speed: 1000, cooldown: 0.44, hitCooldown: 0.1, spreadBase: 2, spreadMax: 9 },
    flail: { reach: 250, speed: 640, cooldown: 0.5, hitCooldown: 0.14, blastRadius: 36 },
  },
  bubbles: {
    orb: { hp: 1, speed: 0.92, gravity: 1, score: 60, drop: 0.1 },
    gilded: { hp: 2, speed: 0.86, gravity: 1.05, score: 110, drop: 0.75 },
    thorn: { hp: 1, speed: 1.02, gravity: 1, score: 90, drop: 0.18, spray: 1.55 },
    wraith: { hp: 1, speed: 0.72, gravity: 0.06, score: 140, drop: 0.2, homing: 0.55 },
    ember: { hp: 1, speed: 1.34, gravity: 1.12, score: 120, drop: 0.16 },
    frost: { hp: 1, speed: 0.8, gravity: 0.5, score: 100, drop: 0.22 },
  },
  physics: {
    gravity: 240,
    bounceX: 1,
    bounceY: 0.72,
    maxVelocityX: 320,
    maxVelocityY: 250,
    minHop: 120,
    spawnVelocityX: [44, 96],
    spawnVelocityY: [24, 78],
    splitSpeedMin: 285,
    splitSpeedRange: 70,
    splitKick: 240,
    ceilingKillScore: 30,
    ceilingKillScorePerSize: 5,
  },
  scoring: {
    comboWindow: 2.3,
    comboStep: 0.25,
    comboMax: 12,
    coinScore: 250,
    waveBonusBase: 200,
    waveBonusPerWave: 60,
    bossScore: 1500,
    parBonusPerSecond: 15,
    lifeBonusPerWard: 180,
    flawlessBonus: 500,
  },
  pickups: {
    groundLifetime: 14,
    dropLuckBonus: 0.1,
    rapidSeconds: 18,
    twinSeconds: 20,
    bootsSeconds: 20,
    anchorSeconds: 16,
    rimewandSeconds: 12,
    flailSeconds: 14,
    frostSeconds: 7,
    sandsRewindSeconds: 8,
  },
  frenzy: {
    graceAfterPar: 15,
    firstSpawnDelay: 6,
    spawnInterval: 12,
    orbSpeedMultiplier: 1.15,
  },
};

export const BAL = structuredClone(DEFAULTS);
if (import.meta.env.DEV) window.__balance = BAL;

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isValue = (v) => typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean';

/** Merge a parsed balance object over the defaults. Keys starting with "_" are ignored. */
export function applyBalance(data) {
  if (!isPlain(data)) return BAL;
  const merge = (target, src) => {
    for (const [key, value] of Object.entries(src)) {
      if (key.startsWith('_')) continue;
      if (isPlain(value)) {
        if (!isPlain(target[key])) target[key] = {};
        merge(target[key], value);
      } else if (Array.isArray(value)) {
        if (value.every(isValue)) target[key] = value.slice();
      } else if (isValue(value)) {
        target[key] = value;
      }
    }
  };
  merge(BAL, data);

  // orb stats live on objects other scenes already hold, so patch them in place
  if (isPlain(data.bubbles)) {
    for (const [key, stats] of Object.entries(data.bubbles)) {
      const def = BUBBLE_TYPES[key];
      if (!def || !isPlain(stats)) continue;
      for (const field of ['hp', 'speed', 'gravity', 'score', 'drop', 'spray', 'homing']) {
        if (typeof stats[field] === 'number') def[field] = stats[field];
      }
    }
  }
  return BAL;
}

/** Fetch public/balance.json. A missing or broken file just leaves the defaults. */
export async function loadBalance() {
  try {
    const url = `${import.meta.env.BASE_URL}balance.json`;
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) return BAL;
    const data = await res.json();
    applyBalance(data);
    if (import.meta.env.DEV) console.info('[balance] loaded', url);
  } catch {
    /* offline or hand-edited into invalid JSON: keep playing on defaults */
  }
  return BAL;
}

