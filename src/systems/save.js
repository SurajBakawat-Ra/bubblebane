// Local progress. No accounts, no server: your deeds live in this browser.

const KEY = 'bubblebane.v1';

const DEFAULT = {
  unlocked: 1,
  cleared: {},   // stageIndex -> { stars, best, time }
  totalScore: 0,
  settings: { music: 0.55, sfx: 0.75, shake: true, muted: false },
  lastPlayed: 0,
  coopCleared: 0,
  endless: { best: 0, wave: 0 },
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULT);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT),
      ...parsed,
      settings: { ...DEFAULT.settings, ...(parsed.settings || {}) },
      cleared: parsed.cleared || {},
      endless: { ...DEFAULT.endless, ...(parsed.endless || {}) },
    };
  } catch {
    return structuredClone(DEFAULT);
  }
}

let state = load();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode, no matter */
  }
}

export const save = {
  get data() {
    return state;
  },
  get settings() {
    return state.settings;
  },
  isUnlocked(stage) {
    return stage < state.unlocked;
  },
  stars(stage) {
    return state.cleared[stage]?.stars || 0;
  },
  best(stage) {
    return state.cleared[stage]?.best || 0;
  },
  endlessBest() {
    return state.endless?.best || 0;
  },
  endlessWave() {
    return state.endless?.wave || 0;
  },
  recordEndless(score, wave) {
    state.endless = state.endless || { best: 0, wave: 0 };
    state.endless.best = Math.max(state.endless.best, Math.round(score));
    state.endless.wave = Math.max(state.endless.wave, wave);
    persist();
  },
  totalStars() {
    return Object.values(state.cleared).reduce((a, c) => a + (c.stars || 0), 0);
  },
  unlockedCount() {
    return state.unlocked;
  },
  completeStage(stage, { stars = 1, score = 0, time = 0, coop = false } = {}) {
    const prev = state.cleared[stage] || { stars: 0, best: 0 };
    state.cleared[stage] = {
      stars: Math.max(prev.stars, stars),
      best: Math.max(prev.best, score),
      time: prev.time ? Math.min(prev.time, time) : time,
    };
    if (stage + 1 >= state.unlocked && stage + 1 < 40) state.unlocked = stage + 2;
    state.totalScore = Math.max(state.totalScore, score);
    state.lastPlayed = stage;
    if (coop) state.coopCleared += 1;
    persist();
  },
  setSetting(key, value) {
    state.settings[key] = value;
    persist();
  },
  reset() {
    state = structuredClone(DEFAULT);
    persist();
  },
};
