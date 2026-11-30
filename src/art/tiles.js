import * as P from './paint.js';
import { WORLDS } from '../data/worlds.js';

export const TILE = 16;
export const COLS = 30;
export const ROWS = 16;

/* --------------------------------------------------------------- overlay -- */

/** Soft dark frame that sinks the arena edges into the stone. */
export function paintVignette(scene, key = 'vignette', w = 480, h = 270) {
  const c = P.mkCanvas(w, h);
  const ctx = P.ctxOf(c);
  const g = ctx.createRadialGradient(w / 2, h * 0.46, h * 0.24, w / 2, h * 0.5, w * 0.62);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.6, 'rgba(6,4,10,0.16)');
  g.addColorStop(1, 'rgba(4,3,7,0.7)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  return P.addCanvasTexture(scene, key, c);
}

/* ------------------------------------------------------------ backgrounds -- */

function backdrop(ctx, w, h, pal, key) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, P.hex(pal.sky));
  g.addColorStop(0.55, P.hex(P.mix(pal.sky, pal.deep, 0.55)));
  g.addColorStop(1, P.hex(pal.deep));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // faint haze wall
  ctx.fillStyle = P.rgba(pal.fog, 0.35);
  ctx.fillRect(0, 40, w, h - 60);

  const far = P.mix(pal.deep, pal.stoneDk, 0.55);
  const mid = P.mix(pal.deep, pal.stone, 0.35);

  // repeating arches & columns
  for (let i = 0; i < 7; i++) {
    const x = 10 + i * 72 + (P.hash2(i, 3) * 18 - 9);
    const cw = 20 + Math.floor(P.hash2(i, 7) * 10);
    const top = 46 + Math.floor(P.hash2(i, 11) * 26);
    ctx.fillStyle = P.hex(far);
    ctx.fillRect(Math.round(x), top, cw, h - top - 18);
    // arch cap
    for (let a = 0; a < cw / 2; a++) {
      const inset = Math.round(Math.sqrt(Math.max(0, (cw / 2) ** 2 - a * a)));
      ctx.fillRect(Math.round(x + cw / 2 - inset) - 2, top - 12 + a, inset * 2 + 4, 1);
    }
    ctx.fillStyle = P.hex(P.rgba(pal.glow, 0.06));
    ctx.fillRect(Math.round(x + 3), top + 8, cw - 6, 40);
  }

  // floor haze
  const fg = ctx.createLinearGradient(0, h - 80, 0, h);
  fg.addColorStop(0, P.rgba(pal.accent, 0));
  fg.addColorStop(1, P.rgba(pal.accent, 0.1));
  ctx.fillStyle = fg;
  ctx.fillRect(0, h - 80, w, 80);

  if (key === 'keep') {
    // hanging banners
    for (const [bx, bw, by] of [[86, 20, 40], [300, 22, 34], [404, 18, 48]]) {
      ctx.fillStyle = P.hex(P.mix(pal.banner, pal.deep, 0.25));
      ctx.fillRect(bx, by, bw, 46);
      ctx.beginPath();
      ctx.moveTo(bx, by + 46);
      ctx.lineTo(bx + bw / 2, by + 38);
      ctx.lineTo(bx + bw, by + 46);
      ctx.fill();
      ctx.fillStyle = P.hex(P.mix(pal.prop, pal.deep, 0.4));
      ctx.fillRect(bx + bw / 2 - 3, by + 12, 6, 6);
      ctx.fillRect(bx + bw / 2 - 1, by + 10, 2, 10);
    }
  } else if (key === 'bog') {
    // giant mushrooms & dangling roots
    for (let i = 0; i < 4; i++) {
      const mx = 60 + i * 108 + Math.floor(P.hash2(i, 21) * 40);
      const mh = 40 + Math.floor(P.hash2(i, 22) * 40);
      const mw = 34 + Math.floor(P.hash2(i, 23) * 22);
      ctx.fillStyle = P.hex(P.mix(pal.deep, pal.moss, 0.25));
      ctx.fillRect(mx + mw / 2 - 4, mh, 8, 150 - mh);
      for (let a = 0; a < mw / 2; a++) {
        const sw = Math.round(Math.sqrt(Math.max(0, (mw / 2) ** 2 - a * a)));
        ctx.fillRect(mx + mw / 2 - sw, mh - 14 + a, sw * 2, 1);
      }
      ctx.fillStyle = P.hex(P.rgba(pal.accent, 0.2));
      ctx.fillRect(mx + 6, mh - 12, mw - 12, 4);
    }
    for (let i = 0; i < 16; i++) {
      const vx = Math.floor(P.hash2(i, 31) * w);
      const vl = 10 + Math.floor(P.hash2(i, 32) * 46);
      ctx.fillStyle = P.hex(P.mix(pal.deep, pal.moss, 0.35));
      ctx.fillRect(vx, 0, 1, vl);
    }
  } else if (key === 'crypt') {
    // niches of skulls
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 9; i++) {
        const nx = 18 + i * 52;
        const ny = 52 + row * 54;
        ctx.fillStyle = P.hex(P.mix(pal.deep, pal.stoneDk, 0.7));
        ctx.fillRect(nx, ny, 26, 34);
        ctx.fillStyle = P.hex(P.mix(pal.prop, pal.deep, 0.62));
        ctx.fillRect(nx + 8, ny + 8, 10, 9);
        ctx.fillRect(nx + 9, ny + 17, 8, 6);
        ctx.fillStyle = P.hex(pal.deep);
        ctx.fillRect(nx + 10, ny + 10, 2, 3);
        ctx.fillRect(nx + 14, ny + 10, 2, 3);
      }
    }
  } else if (key === 'forge') {
    // machinery silhouettes and furnace glow
    for (let i = 0; i < 5; i++) {
      const px = 24 + i * 96;
      ctx.fillStyle = P.hex(P.mix(pal.deep, pal.stoneDk, 0.8));
      ctx.fillRect(px, 30 + (i % 2) * 12, 14, 170);
      ctx.fillRect(px + 40, 60, 10, 140);
      const gy = 54 + (i % 3) * 18;
      ctx.beginPath();
      ctx.arc(px + 38, gy, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = P.hex(P.mix(pal.deep, pal.stone, 0.5));
      ctx.fillRect(px + 34, gy - 2, 8, 8);
    }
    for (let i = 0; i < 5; i++) {
      const gx = 30 + i * 100;
      const grd = ctx.createRadialGradient(gx, 150, 2, gx, 150, 60);
      grd.addColorStop(0, P.rgba(pal.accent, 0.35));
      grd.addColorStop(1, P.rgba(pal.accent, 0));
      ctx.fillStyle = grd;
      ctx.fillRect(gx - 60, 90, 120, 120);
    }
  } else if (key === 'spire') {
    for (let i = 0; i < 8; i++) {
      const ix = 6 + i * 62;
      const ih = 60 + Math.floor(P.hash2(i, 41) * 80);
      ctx.fillStyle = P.hex(P.mix(pal.deep, pal.stoneDk, 0.6));
      ctx.beginPath();
      ctx.moveTo(ix, 190);
      ctx.lineTo(ix + 16, 190 - ih);
      ctx.lineTo(ix + 30, 190);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = P.hex(P.rgba(pal.glow, 0.12));
      ctx.beginPath();
      ctx.moveTo(ix + 16, 190 - ih);
      ctx.lineTo(ix + 22, 190);
      ctx.lineTo(ix + 16, 190);
      ctx.closePath();
      ctx.fill();
    }
    for (let i = 0; i < 90; i++) {
      const sx = Math.floor(P.hash2(i, 51) * w);
      const sy = Math.floor(P.hash2(i, 52) * h);
      ctx.fillStyle = P.rgba(0xffffff, 0.16 + P.hash2(i, 53) * 0.4);
      ctx.fillRect(sx, sy, 1, 1);
    }
  }

  // ambient motes
  for (let i = 0; i < 70; i++) {
    const dx = Math.floor(P.hash2(i, 61) * w);
    const dy = Math.floor(P.hash2(i, 62) * h);
    ctx.fillStyle = P.rgba(pal.glow, 0.06 + P.hash2(i, 63) * 0.1);
    ctx.fillRect(dx, dy, 1, 1);
  }
}

/* ------------------------------------------------------------------ tiles -- */

function block(ctx, wx, wy, pal, key, seed, openTop, openLeft, openRight, openBottom) {
  const x = wx * TILE;
  const y = wy * TILE;
  const n = P.hash2(wx, wy, seed);

  ctx.fillStyle = P.hex(pal.stone);
  ctx.fillRect(x, y, TILE, TILE);

  // brick courses
  ctx.fillStyle = P.hex(P.shade(pal.stone, -0.24));
  ctx.fillRect(x, y + 7, TILE, 1);
  ctx.fillRect(x, y + 15, TILE, 1);
  ctx.fillRect(x + ((wy % 2) ? 5 : 11), y, 1, 7);
  ctx.fillRect(x + ((wy % 2) ? 12 : 4), y + 8, 1, 7);

  // speckle / wear
  for (let i = 0; i < 5; i++) {
    const sx = x + 1 + Math.floor(P.hash2(wx * 9 + i, wy * 5 + i, seed) * 13);
    const sy = y + 1 + Math.floor(P.hash2(wx * 3 + i, wy * 11 + i, seed + 4) * 13);
    ctx.fillStyle = P.hex(n > 0.5 ? P.shade(pal.stone, 0.1) : P.shade(pal.stone, -0.14));
    ctx.fillRect(sx, sy, 1, 1);
  }

  // hairlines and chips so the masonry isn't uniformly clean
  if (n > 0.82) {
    ctx.fillStyle = P.hex(P.shade(pal.stone, -0.45));
    let cxp = x + 2 + Math.floor(n * 9);
    let cyp = y + 3;
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(cxp, cyp, 1, 1);
      cyp += 2;
      if (i % 2 === 0) cxp += n > 0.9 ? 1 : -1;
    }
  } else if (n < 0.14) {
    ctx.fillStyle = P.hex(P.shade(pal.stone, -0.35));
    ctx.fillRect(x + (n > 0.07 ? 0 : TILE - 2), y, 2, 2);
  }

  if (openTop) {
    ctx.fillStyle = P.hex(pal.stoneLt);
    ctx.fillRect(x, y, TILE, 2);
    ctx.fillStyle = P.hex(P.shade(pal.stoneLt, 0.16));
    ctx.fillRect(x, y, TILE, 1);
    if (key === 'keep' || key === 'bog') {
      const mossy = P.hash2(wx, wy, seed + 2) > 0.35;
      if (mossy) {
        ctx.fillStyle = P.hex(pal.moss);
        ctx.fillRect(x + 1, y + 2, 3 + Math.floor(n * 9), 2);
        if (n > 0.7) ctx.fillRect(x + 4, y + 4, 2, 6);
      }
    }
    if (key === 'spire') {
      ctx.fillStyle = P.hex(P.rgba(pal.glow, 0.7));
      ctx.fillRect(x + 1, y + 2, TILE - 2, 1);
      ctx.fillRect(x + Math.floor(n * 12), y - 2, 1, 2);
    }
    if (key === 'forge') {
      ctx.fillStyle = P.hex(P.rgba(pal.accent, 0.65));
      ctx.fillRect(x + 1, y + 2, TILE - 2, 1);
    }
  }
  if (openBottom) {
    ctx.fillStyle = P.hex(P.shade(pal.stone, -0.42));
    ctx.fillRect(x, y + TILE - 2, TILE, 2);
  }
  if (openLeft) {
    ctx.fillStyle = P.hex(P.shade(pal.stone, 0.1));
    ctx.fillRect(x, y, 1, TILE);
  }
  if (openRight) {
    ctx.fillStyle = P.hex(P.shade(pal.stone, -0.3));
    ctx.fillRect(x + TILE - 1, y, 1, TILE);
  }

  if (key === 'crypt' && n > 0.86) {
    ctx.fillStyle = P.hex(P.mix(pal.prop, pal.deep, 0.5));
    ctx.fillRect(x + 5, y + 8, 6, 5);
    ctx.fillStyle = P.hex(pal.deep);
    ctx.fillRect(x + 6, y + 10, 1, 1);
    ctx.fillRect(x + 9, y + 10, 1, 1);
  }
  if (key === 'forge' && n > 0.7) {
    ctx.fillStyle = P.hex(P.mix(pal.stoneDk, 0x000000, 0.2));
    ctx.fillRect(x + 4, y + 3, 2, 2);
    ctx.fillRect(x + 11, y + 3, 2, 2);
  }
}

function hazardArt(ctx, x, y, w, key, pal) {
  const px = x * TILE;
  const py = y * TILE;
  if (key === 'forge') {
    // lava
    ctx.fillStyle = P.hex(0x5a1d10);
    ctx.fillRect(px, py + 6, w * TILE, 10);
    for (let i = 0; i < w * TILE; i += 2) {
      const h = Math.sin(i * 0.4) * 2 + 2;
      ctx.fillStyle = P.hex(P.mix(0xff7a3c, 0xffd05a, (Math.sin(i * 0.7) + 1) / 2));
      ctx.fillRect(px + i, py + 8 - h, 2, h);
    }
    ctx.fillStyle = P.rgba(0xffb03c, 0.18);
    ctx.fillRect(px, py, w * TILE, 6);
  } else {
    // spike bed
    for (let i = 0; i < w * 4; i++) {
      const sx = px + i * 4;
      ctx.fillStyle = P.hex(P.shade(pal.stoneLt, -0.15));
      for (let s = 0; s < 6; s++) {
        ctx.fillRect(sx + 1 + Math.floor(s * 0.3), py + 16 - s, 3 - Math.floor(s * 0.4), 1);
      }
      ctx.fillStyle = P.hex(0xd8cbb0);
      ctx.fillRect(sx + 1, py + 10, 1, 1);
    }
    ctx.fillStyle = P.hex(P.shade(pal.stone, -0.4));
    ctx.fillRect(px, py + 14, w * TILE, 2);
  }
}

/* --------------------------------------------------------------- clutter -- */

/** Little bits of the world scattered along the floor line, so the tiles don't
 *  read as a flat grid. Drawn after the bricks, under the vignette. */
function floorDetails(ctx, grid, key, pal, seed) {
  const moss = P.mix(pal.moss ?? pal.accent, pal.deep, 0.25);
  for (let x = 0; x < COLS; x++) {
    let top = -1;
    for (let y = ROWS - 1; y >= 0; y--) {
      if (grid[y][x]) { top = y * TILE; break; }
    }
    if (top < 0) continue;
    const n = P.hash2(x, 13, seed);
    if (n > 0.5) continue;
    const px = x * TILE + 2 + Math.floor(P.hash2(x, 17, seed) * 10);
    const r = P.hash2(x, 19, seed);

    if (key === 'keep' || key === 'bog') {
      if (r < 0.5) {
        const hh = 2 + Math.floor(r * 8);
        ctx.fillStyle = P.hex(moss);
        ctx.fillRect(px, top - hh, 1, hh);
        ctx.fillRect(px + 2, top - hh + 2, 1, hh - 2);
        ctx.fillStyle = P.hex(P.shade(moss, -0.3));
        ctx.fillRect(px + 1, top - hh + 3, 1, hh - 3);
      } else if (r < 0.66) {
        ctx.fillStyle = P.hex(P.mix(pal.prop ?? pal.accent, 0xffffff, 0.2));
        ctx.fillRect(px, top - 3, 3, 2);
        ctx.fillStyle = P.hex(0xe8dfc8);
        ctx.fillRect(px + 1, top - 1, 1, 1);
      }
    }
    if (r > 0.58) {
      ctx.fillStyle = P.hex(P.shade(pal.stoneLt, -0.28));
      ctx.fillRect(px, top, 3, 1);
      ctx.fillStyle = P.hex(P.shade(pal.stoneLt, 0.12));
      ctx.fillRect(px + 1, top - 1, 1, 1);
    }
    if (key === 'forge' && r > 0.78) {
      ctx.fillStyle = P.rgba(0xffb03c, 0.6);
      ctx.fillRect(px + 4, top - 1, 1, 1);
    }
    if (key === 'spire' && r > 0.8) {
      ctx.fillStyle = P.rgba(0xbfe9ff, 0.75);
      ctx.fillRect(px + 5, top - 2, 1, 2);
    }
    if (key === 'crypt' && r > 0.72) {
      ctx.fillStyle = P.hex(0xcfc3a8);
      ctx.fillRect(px + 3, top - 1, 2, 1);
    }
  }
}

/* ----------------------------------------------------------------- plinth -- */

/** The front lip of the dais, drawn into the 14px band under the walkable floor. */
function paintFascia(ctx, w, y, h, key, pal) {
  ctx.fillStyle = P.hex(P.shade(pal.stoneDk, -0.32));
  ctx.fillRect(0, y, w, h);
  // lit upper edge, then a hard shadow under the floor
  ctx.fillStyle = P.hex(P.shade(pal.stone, -0.5));
  ctx.fillRect(0, y, w, 3);
  ctx.fillStyle = P.hex(pal.stoneLt);
  ctx.fillRect(0, y, w, 1);
  ctx.fillStyle = P.rgba(0x000000, 0.4);
  ctx.fillRect(0, y + 1, w, 2);

  // block joints
  for (let x = 12; x < w; x += 26) {
    ctx.fillStyle = P.rgba(0x000000, 0.35);
    ctx.fillRect(x, y + 3, 1, h - 3);
    ctx.fillStyle = P.rgba(0xffffff, 0.04);
    ctx.fillRect(x + 1, y + 3, 1, h - 3);
  }

  for (let x = 0; x < w; x += 7) {
    const n = P.hash2(x, 3, 91);
    if (key === 'keep' || key === 'bog') {
      if (n > 0.72) {
        ctx.fillStyle = P.hex(P.mix(pal.moss, pal.deep, 0.15));
        ctx.fillRect(x, y + 1, 3 + Math.floor(n * 4), 1);
        if (n > 0.86) ctx.fillRect(x + 1, y + 2, 1, 2);
      }
    } else if (key === 'forge' && n > 0.78) {
      ctx.fillStyle = P.rgba(0xffb03c, 0.5);
      ctx.fillRect(x, y + 2, 1, 1);
    } else if (key === 'spire' && n > 0.75) {
      ctx.fillStyle = P.rgba(0xbfe9ff, 0.55);
      ctx.fillRect(x, y + 1, 2, 1);
    } else if (key === 'crypt' && n > 0.8) {
      ctx.fillStyle = P.rgba(0xd8cbb0, 0.35);
      ctx.fillRect(x, y + 2, 2, 1);
    }
  }
}

/* ------------------------------------------------------------------- bake -- */

/** Iron teeth set into the ceiling. Orbs that rise this far are shredded. */
function paintCeilingSpikes(ctx, w, key, pal, seed) {
  const band = 11;
  // the lintel the teeth are driven into
  ctx.fillStyle = P.hex(P.mix(pal.deep, pal.stoneDk, 0.62));
  ctx.fillRect(0, 0, w, band);
  ctx.fillStyle = P.hex(P.mix(pal.stoneDk, pal.deep, 0.25));
  ctx.fillRect(0, 1, w, 3);
  ctx.fillStyle = P.rgba(0x000000, 0.4);
  ctx.fillRect(0, band - 2, w, 2);
  for (let x = 7; x < w; x += 23) {
    ctx.fillStyle = P.rgba(0x000000, 0.45);
    ctx.fillRect(x, 0, 1, band - 2);
    ctx.fillStyle = P.rgba(0xffffff, 0.05);
    ctx.fillRect(x + 1, 0, 1, band - 2);
  }

  const iron = P.mix(pal.deep, 0x8d92a6, 0.46);
  const lit = P.mix(iron, 0xffffff, 0.3);
  const dark = P.shade(iron, -0.45);
  const glint = key === 'forge' ? 0xffc46b : pal.glow;

  for (let i = 0; i * 16 < w + 16; i++) {
    const cx = i * 16 + 8;
    const n = P.hash2(i, 7, seed);
    const tip = band + 12 + Math.floor(n * 5);
    const half = 5 + (i % 2);
    for (let y = band; y <= tip; y++) {
      const t = (y - band) / (tip - band);
      const hw = Math.max(0, Math.round(half * (1 - t)));
      const x0 = cx - hw;
      const bw = hw * 2 + 1;
      ctx.fillStyle = P.hex(iron);
      ctx.fillRect(x0, y, bw, 1);
      ctx.fillStyle = P.hex(dark);
      ctx.fillRect(x0 + bw - 1, y, 1, 1);
      ctx.fillStyle = P.hex(lit);
      ctx.fillRect(x0, y, 1, 1);
    }
    // a nail head at the root and a cold glint near the point
    ctx.fillStyle = P.hex(lit);
    ctx.fillRect(cx - 1, band + 1, 2, 1);
    ctx.fillStyle = P.rgba(glint, n > 0.55 ? 0.55 : 0.3);
    ctx.fillRect(cx, tip - 2, 1, 1);
    // a bead of damp hanging from the longest teeth
    if (key === 'bog' && n > 0.8) {
      ctx.fillStyle = P.rgba(pal.moss, 0.5);
      ctx.fillRect(cx, tip, 1, 2 + Math.floor(n * 2));
    }
  }

  const sh = ctx.createLinearGradient(0, band + 10, 0, band + 28);
  sh.addColorStop(0, 'rgba(0,0,0,0.38)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, band + 10, w, 18);
}

export function paintLevel(scene, key, worldIndex, level) {
  const pal = WORLDS[worldIndex].pal;
  const wkey = WORLDS[worldIndex].key;
  const w = COLS * TILE;
  const arenaH = ROWS * TILE;
  const h = arenaH + 14;
  const c = P.mkCanvas(w, h);
  const ctx = P.ctxOf(c);

  backdrop(ctx, w, arenaH, pal, wkey);
  paintCeilingSpikes(ctx, w, wkey, pal, worldIndex * 29 + level.index);
  const grid = level.grid;
  const isSolid = (x, y) => x < 0 || y < 0 || x >= COLS || y >= ROWS ? false : grid[y][x] === 1;

  // hazards under the floor first
  for (const [hx, hy, hw] of level.hazards || []) hazardArt(ctx, hx, hy, hw, wkey, pal);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!grid[y][x]) continue;
      block(
        ctx, x, y, pal, wkey, worldIndex * 17 + level.index,
        !isSolid(x, y - 1), !isSolid(x - 1, y), !isSolid(x + 1, y), !isSolid(x, y + 1),
      );
    }
  }

  floorDetails(ctx, grid, wkey, pal, worldIndex * 23 + level.index);
  paintFascia(ctx, w, arenaH, 14, wkey, pal);

  // torch brackets on walls and pillars
  const torches = [];
  for (let y = 3; y < 14; y += 4) {
    if (isSolid(1, y) && !isSolid(1, y - 1)) torches.push({ x: 1 * TILE + 8, y: y * TILE - 4 });
    if (isSolid(COLS - 2, y) && !isSolid(COLS - 2, y - 1)) torches.push({ x: (COLS - 2) * TILE + 8, y: y * TILE - 4 });
  }
  for (const [bx, by, bw] of level.blocks || []) {
    if (bw <= 2 && by >= 3) torches.push({ x: (bx + bw / 2) * TILE, y: by * TILE - 3 });
  }

  // a soft vignette so the arena reads as a room
  const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.32, w / 2, h / 2, h * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  // top darkness for HUD legibility
  const tg = ctx.createLinearGradient(0, 0, 0, 34);
  tg.addColorStop(0, 'rgba(0,0,0,0.55)');
  tg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = tg;
  ctx.fillRect(0, 0, w, 34);

  P.addCanvasTexture(scene, key, c);
  return torches;
}

export function paintTitleBackdrop(scene, key) {
  const w = COLS * TILE;
  const h = ROWS * TILE;
  const c = P.mkCanvas(w, h);
  const ctx = P.ctxOf(c);
  backdrop(ctx, w, h, WORLDS[0].pal, 'keep');
  // a great gate
  ctx.fillStyle = P.hex(P.mix(WORLDS[0].pal.deep, 0x000000, 0.2));
  ctx.fillRect(w / 2 - 62, 40, 124, h - 40);
  ctx.beginPath();
  ctx.arc(w / 2, 62, 62, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = P.hex(WORLDS[0].pal.stoneDk);
  ctx.lineWidth = 6;
  ctx.stroke();
  const vg = ctx.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, h);
  vg.addColorStop(0, 'rgba(0,0,0,0.1)');
  vg.addColorStop(1, 'rgba(0,0,0,0.78)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
  P.addCanvasTexture(scene, key, c);
}
