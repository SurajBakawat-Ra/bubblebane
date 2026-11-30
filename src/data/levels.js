// Forty hand-laid trials. Layouts are in 16px tiles: p = platform plank,
// k = stone block, b = starting orbs, w = timed arrivals. The Wispwarden never
// jumps, so every arena keeps a clear path along the floor.

import { STAGES_PER_WORLD, WORLDS, stageName, isBossStage } from './worlds.js';
import { RADII } from './bubbles.js';

export const TILE = 16;
const COLS = 30;
const ROWS = 16;

const RAW = [
  /* ----------------------------------------------- I · ASHEN KEEP (0-7) -- */
  {
    p: [[7, 11, 4], [19, 11, 4]],
    b: [[8, 5, 0, 'orb'], [21, 6, 0, 'orb']],
    frenzy: 40, par: 34,
  },
  {
    p: [[4, 10, 5], [21, 10, 5], [13, 12, 3]],
    k: [[1, 12, 1, 3], [28, 12, 1, 3]],
    b: [[6, 4, 0, 'orb'], [22, 5, 0, 'orb'], [15, 3, 1, 'orb']],
    frenzy: 42, par: 40,
  },
  {
    p: [[14, 11, 4], [8, 9, 3], [19, 9, 3]],
    k: [[10, 4, 2, 5], [18, 4, 2, 5]],
    b: [[11, 3, 0, 'orb'], [19, 3, 0, 'gilded'], [15, 6, 1, 'orb']],
    frenzy: 44, par: 46,
  },
  {
    p: [[2, 9, 6], [22, 9, 6], [11, 12, 8]],
    k: [[14, 4, 2, 4]],
    b: [[5, 4, 0, 'orb'], [24, 4, 0, 'orb'], [15, 2, 0, 'gilded'], [8, 7, 1, 'orb']],
    frenzy: 46, par: 52,
  },
  {
    p: [[13, 10, 4]],
    k: [[6, 6, 2, 6], [22, 6, 2, 6], [2, 13, 2, 2], [26, 13, 2, 2]],
    b: [[7, 3, 0, 'gilded'], [23, 3, 0, 'orb'], [14, 6, 1, 'orb'], [4, 8, 1, 'orb']],
    frenzy: 48, par: 56,
  },
  {
    p: [[4, 12, 3], [8, 10, 3], [13, 8, 4], [18, 10, 3], [23, 12, 3]],
    b: [[5, 6, 0, 'orb'], [24, 6, 0, 'orb'], [15, 4, 0, 'gilded'], [10, 7, 1, 'orb'], [20, 7, 1, 'thorn']],
    frenzy: 50, par: 60,
  },
  {
    p: [[13, 8, 4], [6, 12, 3], [21, 12, 3]],
    k: [[3, 5, 2, 6], [25, 5, 2, 6], [9, 4, 1, 3], [20, 4, 1, 3]],
    b: [[4, 4, 1, 'thorn'], [25, 4, 1, 'orb'], [15, 4, 0, 'gilded'], [11, 6, 1, 'orb'], [19, 6, 1, 'orb'], [15, 2, 0, 'orb']],
    waves: [[18, 8, 3, 1, 'orb'], [32, 21, 3, 1, 'thorn']],
    frenzy: 52, par: 68,
  },
  {
    boss: true,
    p: [[3, 11, 3], [24, 11, 3], [13, 7, 4]],
    b: [[6, 6, 1, 'orb'], [23, 6, 1, 'orb']],
    frenzy: 999, par: 80,
  },

  /* --------------------------------------------- II · MOSSBOG (8-15) -- */
  {
    p: [[5, 11, 4], [21, 10, 5], [12, 7, 3]],
    k: [[1, 13, 2, 2], [27, 13, 2, 2]],
    b: [[6, 4, 0, 'orb'], [22, 4, 0, 'gilded'], [15, 5, 1, 'orb']],
    frenzy: 44, par: 44,
  },
  {
    p: [[4, 9, 4], [22, 9, 4], [13, 12, 4]],
    k: [[8, 5, 2, 4], [20, 5, 2, 4], [12, 3, 6, 1]],
    b: [[5, 4, 0, 'thorn'], [24, 4, 0, 'orb'], [15, 8, 0, 'gilded'], [9, 3, 1, 'orb']],
    frenzy: 46, par: 50,
  },
  {
    p: [[4, 9, 4], [13, 12, 4], [22, 8, 4]],
    k: [[1, 12, 2, 3], [27, 12, 2, 3]],
    b: [[5, 4, 0, 'orb'], [23, 4, 0, 'thorn'], [15, 9, 0, 'gilded'], [10, 3, 1, 'orb'], [20, 3, 1, 'orb']],
    waves: [[22, 15, 2, 1, 'orb']],
    frenzy: 48, par: 56,
  },
  {
    p: [[13, 10, 5], [3, 6, 3], [24, 6, 3]],
    k: [[3, 11, 2, 4], [25, 11, 2, 4]],
    b: [[5, 3, 0, 'orb'], [24, 3, 0, 'gilded'], [15, 5, 0, 'thorn'], [8, 8, 1, 'orb'], [21, 8, 1, 'wraith']],
    frenzy: 50, par: 60,
  },
  {
    p: [[2, 8, 5], [23, 8, 5], [13, 12, 4]],
    k: [[9, 4, 2, 5], [19, 4, 2, 5]],
    b: [[4, 5, 0, 'gilded'], [25, 5, 0, 'orb'], [10, 3, 1, 'orb'], [20, 3, 1, 'thorn'], [15, 6, 0, 'orb']],
    waves: [[20, 6, 3, 1, 'orb'], [34, 24, 3, 1, 'orb']],
    frenzy: 52, par: 64,
  },
  {
    p: [[14, 8, 4], [5, 12, 3], [21, 12, 3], [10, 5, 3], [17, 5, 3]],
    b: [[4, 4, 1, 'orb'], [25, 4, 1, 'orb'], [15, 3, 0, 'gilded'], [9, 9, 1, 'thorn'], [21, 9, 1, 'wraith']],
    waves: [[16, 15, 1, 0, 'orb'], [30, 8, 2, 1, 'thorn']],
    frenzy: 54, par: 70,
  },
  {
    p: [[13, 11, 4], [2, 7, 4], [24, 7, 4]],
    k: [[6, 6, 2, 5], [22, 6, 2, 5], [1, 13, 2, 2], [27, 13, 2, 2]],
    b: [[3, 3, 0, 'gilded'], [26, 3, 0, 'gilded'], [15, 4, 0, 'orb'], [8, 4, 1, 'thorn'], [21, 4, 1, 'wraith'], [15, 8, 1, 'orb']],
    waves: [[14, 10, 2, 1, 'orb'], [28, 19, 2, 1, 'thorn'], [42, 15, 2, 1, 'orb']],
    frenzy: 56, par: 78,
  },
  {
    boss: true,
    p: [[3, 11, 3], [24, 11, 3], [3, 6, 3], [24, 6, 3]],
    b: [[7, 5, 1, 'orb'], [22, 5, 1, 'gilded']],
    frenzy: 999, par: 90,
  },

  /* -------------------------------------------- III · SUNKEN CRYPT (16-23) */
  {
    p: [[6, 9, 4], [20, 9, 4], [13, 12, 4]],
    k: [[3, 4, 1, 3], [26, 4, 1, 3]],
    b: [[4, 5, 0, 'gilded'], [25, 5, 0, 'orb'], [10, 4, 1, 'wraith'], [20, 3, 0, 'orb']],
    frenzy: 48, par: 52,
  },
  {
    p: [[13, 7, 4], [4, 11, 3], [23, 11, 3]],
    k: [[8, 4, 2, 4], [20, 4, 2, 4], [14, 12, 2, 3]],
    b: [[9, 3, 0, 'thorn'], [21, 3, 0, 'gilded'], [15, 3, 0, 'orb'], [5, 8, 1, 'orb']],
    waves: [[20, 15, 3, 1, 'wraith']],
    frenzy: 50, par: 58,
  },
  {
    p: [[2, 8, 5], [23, 8, 5], [13, 12, 4]],
    k: [[10, 5, 1, 4], [19, 5, 1, 4], [14, 3, 2, 2]],
    b: [[4, 4, 0, 'gilded'], [25, 4, 0, 'orb'], [15, 6, 0, 'wraith'], [7, 11, 1, 'orb'], [22, 11, 1, 'orb']],
    waves: [[24, 15, 2, 1, 'orb']],
    frenzy: 52, par: 62,
  },
  {
    p: [[13, 9, 5], [4, 12, 3], [22, 12, 3], [8, 5, 3], [19, 5, 3]],
    k: [[14, 4, 2, 3]],
    b: [[4, 4, 0, 'wraith'], [25, 4, 0, 'gilded'], [15, 2, 0, 'orb'], [10, 8, 1, 'thorn'], [20, 8, 1, 'orb']],
    waves: [[18, 8, 3, 1, 'orb'], [32, 21, 3, 1, 'wraith']],
    frenzy: 54, par: 68,
  },
  {
    p: [[14, 10, 4], [3, 7, 4], [23, 7, 4]],
    k: [[6, 4, 1, 4], [23, 4, 1, 4], [2, 13, 2, 2], [26, 13, 2, 2]],
    b: [[7, 3, 0, 'thorn'], [22, 3, 0, 'gilded'], [15, 4, 0, 'orb'], [5, 10, 1, 'wraith'], [24, 10, 1, 'orb'], [15, 12, 1, 'orb']],
    frenzy: 56, par: 72,
  },
  {
    p: [[13, 11, 4], [6, 8, 3], [21, 8, 3], [1, 5, 3], [26, 5, 3]],
    k: [[9, 4, 2, 3], [19, 4, 2, 3]],
    b: [[3, 3, 1, 'wraith'], [26, 3, 1, 'orb'], [15, 4, 0, 'gilded'], [8, 6, 1, 'thorn'], [21, 6, 1, 'orb'], [15, 8, 0, 'orb']],
    waves: [[15, 15, 2, 1, 'wraith'], [30, 6, 2, 1, 'orb']],
    frenzy: 58, par: 78,
  },
  {
    p: [[13, 8, 4], [4, 11, 3], [23, 11, 3], [8, 4, 2], [20, 4, 2]],
    k: [[1, 13, 2, 2], [27, 13, 2, 2], [14, 12, 2, 3]],
    b: [[4, 5, 0, 'gilded'], [25, 5, 0, 'thorn'], [15, 3, 0, 'orb'], [9, 7, 1, 'wraith'], [20, 7, 1, 'wraith'], [15, 10, 1, 'orb']],
    waves: [[12, 15, 2, 1, 'orb'], [26, 9, 2, 1, 'thorn'], [40, 21, 2, 1, 'orb']],
    frenzy: 60, par: 84,
  },
  {
    boss: true,
    p: [[3, 10, 3], [24, 10, 3], [13, 6, 4]],
    b: [[8, 4, 1, 'wraith'], [21, 4, 1, 'orb']],
    frenzy: 999, par: 95,
  },

  /* ---------------------------------------------- IV · EMBERFORGE (24-31) */
  {
    p: [[5, 10, 4], [21, 10, 4], [13, 7, 4]],
    k: [[2, 13, 2, 2], [26, 13, 2, 2], [1, 6, 1, 4], [28, 6, 1, 4]],
    b: [[5, 4, 0, 'ember'], [24, 4, 0, 'orb'], [15, 4, 0, 'gilded'], [9, 8, 1, 'ember']],
    frenzy: 50, par: 56,
  },
  {
    p: [[4, 9, 4], [22, 9, 4], [13, 12, 4]],
    k: [[9, 5, 2, 4], [19, 5, 2, 4], [13, 3, 4, 1]],
    b: [[5, 5, 0, 'ember'], [24, 5, 0, 'thorn'], [15, 7, 0, 'orb'], [10, 3, 1, 'ember'], [20, 3, 1, 'gilded']],
    waves: [[20, 15, 2, 1, 'ember']],
    frenzy: 52, par: 62,
  },
  {
    p: [[13, 10, 4], [3, 7, 3], [24, 7, 3], [8, 12, 3], [19, 12, 3]],
    k: [[6, 4, 1, 4], [23, 4, 1, 4]],
    b: [[4, 4, 0, 'gilded'], [25, 4, 0, 'ember'], [15, 4, 0, 'orb'], [9, 9, 1, 'ember'], [20, 9, 1, 'thorn'], [15, 7, 1, 'orb']],
    waves: [[18, 7, 3, 1, 'orb'], [32, 22, 3, 1, 'ember']],
    frenzy: 54, par: 70,
  },
  {
    p: [[2, 8, 4], [24, 8, 4], [13, 11, 4]],
    k: [[9, 4, 2, 4], [19, 4, 2, 4], [1, 13, 2, 2], [27, 13, 2, 2]],
    b: [[3, 4, 0, 'ember'], [26, 4, 0, 'ember'], [15, 3, 0, 'gilded'], [10, 8, 1, 'orb'], [20, 8, 1, 'ember'], [15, 6, 0, 'thorn']],
    waves: [[22, 15, 2, 1, 'orb']],
    frenzy: 56, par: 74,
  },
  {
    p: [[13, 7, 4], [5, 11, 3], [22, 11, 3], [9, 4, 2], [19, 4, 2]],
    k: [[3, 6, 1, 4], [26, 6, 1, 4]],
    b: [[4, 3, 1, 'wraith'], [25, 3, 1, 'ember'], [15, 3, 0, 'gilded'], [6, 8, 1, 'ember'], [23, 8, 1, 'thorn'], [15, 10, 1, 'orb']],
    waves: [[14, 15, 2, 1, 'orb'], [28, 8, 2, 1, 'ember'], [42, 21, 2, 1, 'orb']],
    frenzy: 58, par: 80,
  },
  {
    p: [[13, 10, 4], [3, 8, 4], [23, 8, 4], [8, 5, 3], [19, 5, 3]],
    k: [[1, 13, 2, 2], [27, 13, 2, 2], [14, 12, 2, 3]],
    b: [[4, 4, 0, 'ember'], [25, 4, 0, 'gilded'], [15, 3, 0, 'orb'], [9, 7, 1, 'wraith'], [20, 7, 1, 'ember'], [15, 6, 1, 'thorn']],
    waves: [[16, 6, 3, 1, 'orb'], [30, 24, 3, 1, 'orb'], [44, 15, 2, 1, 'ember']],
    frenzy: 60, par: 86,
  },
  {
    p: [[13, 11, 4], [4, 8, 3], [23, 8, 3], [8, 4, 2], [20, 4, 2]],
    k: [[6, 5, 1, 4], [23, 5, 1, 4], [2, 13, 2, 2], [26, 13, 2, 2]],
    b: [[3, 3, 0, 'ember'], [26, 3, 0, 'ember'], [15, 3, 0, 'gilded'], [7, 7, 1, 'thorn'], [22, 7, 1, 'wraith'], [15, 8, 1, 'orb']],
    waves: [[12, 15, 2, 1, 'ember'], [26, 8, 2, 1, 'orb'], [38, 21, 2, 1, 'ember'], [50, 15, 2, 1, 'gilded']],
    frenzy: 62, par: 94,
  },
  {
    boss: true,
    p: [[2, 10, 3], [25, 10, 3], [13, 6, 4]],
    b: [[7, 4, 1, 'ember'], [22, 4, 1, 'ember']],
    frenzy: 999, par: 100,
  },

  /* ------------------------------------------------ V · FROSTSPIRE (32-39) */
  {
    p: [[6, 9, 4], [20, 9, 4], [13, 12, 4]],
    k: [[1, 13, 2, 2], [27, 13, 2, 2], [3, 5, 1, 3], [26, 5, 1, 3]],
    b: [[5, 4, 0, 'frost'], [24, 4, 0, 'orb'], [15, 3, 0, 'gilded'], [10, 7, 1, 'frost'], [20, 7, 1, 'orb']],
    frenzy: 52, par: 62,
  },
  {
    p: [[13, 8, 4], [4, 11, 3], [23, 11, 3], [9, 5, 3], [19, 5, 3]],
    k: [[14, 12, 2, 3]],
    b: [[4, 4, 0, 'gilded'], [25, 4, 0, 'frost'], [15, 3, 0, 'orb'], [9, 9, 1, 'frost'], [20, 9, 1, 'thorn']],
    waves: [[20, 15, 3, 1, 'frost']],
    frenzy: 54, par: 68,
  },
  {
    p: [[13, 10, 4], [3, 7, 3], [24, 7, 3], [7, 12, 3], [20, 12, 3]],
    k: [[6, 4, 1, 4], [23, 4, 1, 4]],
    b: [[3, 4, 0, 'ember'], [26, 4, 0, 'frost'], [15, 4, 0, 'gilded'], [5, 9, 1, 'wraith'], [24, 9, 1, 'frost'], [15, 6, 1, 'orb']],
    waves: [[18, 8, 3, 1, 'orb'], [32, 21, 3, 1, 'frost']],
    frenzy: 56, par: 74,
  },
  {
    p: [[13, 7, 4], [2, 10, 4], [24, 10, 4], [8, 4, 2], [20, 4, 2]],
    k: [[1, 13, 2, 2], [27, 13, 2, 2]],
    b: [[4, 4, 0, 'frost'], [25, 4, 0, 'gilded'], [15, 3, 0, 'orb'], [9, 6, 1, 'frost'], [20, 6, 1, 'ember'], [10, 11, 1, 'orb'], [19, 11, 1, 'wraith']],
    waves: [[22, 15, 2, 1, 'orb']],
    frenzy: 58, par: 80,
  },
  {
    p: [[13, 11, 4], [4, 8, 3], [23, 8, 3], [8, 4, 3], [19, 4, 3]],
    k: [[6, 5, 1, 4], [23, 5, 1, 4]],
    b: [[3, 3, 0, 'frost'], [26, 3, 0, 'ember'], [15, 3, 0, 'gilded'], [9, 8, 1, 'frost'], [20, 8, 1, 'orb'], [15, 6, 1, 'wraith']],
    waves: [[14, 15, 2, 1, 'orb'], [28, 8, 2, 1, 'frost'], [42, 21, 2, 1, 'orb']],
    frenzy: 60, par: 86,
  },
  {
    p: [[13, 9, 4], [3, 6, 4], [23, 6, 4], [8, 12, 3], [19, 12, 3]],
    k: [[1, 13, 2, 2], [27, 13, 2, 2], [14, 4, 2, 3]],
    b: [[4, 3, 0, 'gilded'], [25, 3, 0, 'frost'], [15, 2, 0, 'orb'], [9, 7, 1, 'frost'], [20, 7, 1, 'wraith'], [10, 10, 1, 'orb'], [19, 10, 1, 'ember']],
    waves: [[16, 6, 3, 1, 'orb'], [30, 24, 3, 1, 'orb'], [44, 15, 2, 1, 'frost']],
    frenzy: 62, par: 92,
  },
  {
    p: [[13, 10, 4], [4, 7, 3], [23, 7, 3], [8, 4, 2], [20, 4, 2], [2, 12, 2], [26, 12, 2]],
    k: [[6, 5, 1, 3], [23, 5, 1, 3], [14, 13, 2, 2]],
    b: [[3, 3, 0, 'frost'], [26, 3, 0, 'gilded'], [15, 2, 0, 'orb'], [9, 6, 1, 'ember'], [20, 6, 1, 'frost'], [15, 8, 1, 'wraith']],
    waves: [[12, 15, 2, 1, 'orb'], [24, 8, 2, 1, 'frost'], [36, 21, 2, 1, 'orb'], [48, 15, 2, 1, 'gilded']],
    frenzy: 64, par: 100,
  },
  {
    boss: true,
    p: [[2, 10, 3], [25, 10, 3], [13, 6, 4], [8, 4, 2], [20, 4, 2]],
    b: [[7, 4, 1, 'frost'], [22, 4, 1, 'wraith']],
    frenzy: 999, par: 110,
  },
];

function emptyGrid() {
  const g = [];
  for (let y = 0; y < ROWS; y++) g.push(new Array(COLS).fill(0));
  return g;
}

function buildStage(raw, index) {
  const grid = emptyGrid();
  const world = Math.floor(index / STAGES_PER_WORLD);

  // border walls + floor
  for (let x = 0; x < COLS; x++) grid[ROWS - 1][x] = 1;
  for (let y = 0; y < ROWS; y++) {
    grid[y][0] = 1;
    grid[y][COLS - 1] = 1;
  }

  const setRect = (x, y, w, h) => {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const gx = x + i;
        const gy = y + j;
        if (gx > 0 && gx < COLS - 1 && gy > 0 && gy < ROWS) grid[gy][gx] = 1;
      }
    }
  };

  for (const [x, y, w] of raw.p || []) setRect(x, y, w, 1);
  for (const [x, y, w, h] of raw.k || []) setRect(x, y, w, h);

  const bubbles = (raw.b || []).map(([tx, ty, size, type]) => {
    let cx = tx + 0.5;
    let cy = ty + 0.5;
    let guard = 0;
    while (grid[Math.floor(cy)][Math.floor(cx)] === 1 && guard++ < 20) cy -= 1;
    return {
      x: cx * TILE,
      y: cy * TILE,
      size,
      type: type || 'orb',
    };
  });

  const waves = (raw.waves || []).map(([t, tx, ty, size, type]) => ({
    t, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, size, type: type || 'orb',
  }));

  // find a clear standing spot at the middle of the hall
  let spawnTile = 15;
  if (grid[14][spawnTile] === 1) {
    for (let d = 1; d < 14; d++) {
      if (grid[14][spawnTile - d] !== 1) { spawnTile -= d; break; }
      if (grid[14][spawnTile + d] !== 1) { spawnTile += d; break; }
    }
  }

  return {
    index,
    world,
    name: stageName(index),
    boss: !!raw.boss,
    grid,
    platforms: raw.p || [],
    blocks: raw.k || [],
    bubbles,
    waves,
    frenzy: raw.frenzy ?? 55,
    par: raw.par ?? 60,
    spawn: { x: spawnTile * TILE + 8, y: 15 * TILE },
  };
}

export const STAGES = RAW.map(buildStage);

export const TOTAL_STAGES = STAGES.length;

export function getStage(index) {
  return STAGES[Math.max(0, Math.min(TOTAL_STAGES - 1, index))];
}

export function stageWorldInfo(index) {
  return {
    world: WORLDS[Math.floor(index / STAGES_PER_WORLD)],
    boss: isBossStage(index),
    local: index % STAGES_PER_WORLD,
  };
}

/** Rough difficulty score used for the stage card. */
export function stageThreat(index) {
  const s = getStage(index);
  const base = 1 + index * 0.12;
  const count = s.bubbles.length * 0.9 + s.waves.length * 1.4 + (s.boss ? 4 : 0);
  const sizes = s.bubbles.reduce((acc, b) => acc + (3 - b.size), 0);
  return base + count + sizes * 0.2;
}

export const RADIUS_OF = RADII;
