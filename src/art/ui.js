// The wonky UI furniture of Hollowmoor: carved stone slabs, gilded inlay,
// notched banners and the medallions the trials hang from. Everything is
// painted into textures once at boot so scenes stay cheap.
import * as P from './paint.js';

export const UI_COL = {
  ink: 0x07050b,
  edge: 0x050408,
  body: 0x151021,
  bodyTop: 0x1e1729,
  bevel: 0x433856,
  gold: 0xe0b25a,
  goldHi: 0xffdf9a,
  goldDim: 0x9a7a3e,
  oxblood: 0x5a1f2b,
  bone: 0xe9dcc0,
  rust: 0xc8593a,
};

function insideShape(x, y, w, h, c) {
  if (x < 0 || y < 0 || x >= w || y >= h) return false;
  if (x + y < c) return false;
  if (w - 1 - x + y < c) return false;
  if (x + h - 1 - y < c) return false;
  if (w - 1 - x + h - 1 - y < c) return false;
  return true;
}

/** Stone slab with a chiselled edge, gilded inlay and corner brackets. */
export function paintSlab(ctx, w, h, opts = {}) {
  const accent = opts.accent ?? UI_COL.gold;
  const chamfer = opts.chamfer ?? 3;
  const grain = opts.grain ?? 0.085;
  const warm = opts.variant === 'ledger';
  const body = opts.body ?? (warm ? 0x191321 : UI_COL.body);
  const bodyTop = opts.bodyTop ?? (warm ? 0x231a29 : UI_COL.bodyTop);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!insideShape(x, y, w, h, chamfer)) continue;
      const n = P.hash2(x, y, warm ? 31 : 17) - 0.5;
      let col = n > 0 ? P.mix(body, warm ? 0x6a5238 : 0x8f7fb0, n * grain) : P.mix(body, 0x000000, -n * grain);
      const lift = Math.max(0, 1 - y / (h * 0.5));
      col = P.mix(col, bodyTop, lift * 0.45);
      // a slow shadow towards the bottom of the slab
      col = P.mix(col, 0x000000, Math.max(0, (y / h - 0.55)) * 0.35);
      P.px(ctx, x, y, col);
    }
  }

  // chiselled edge
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!insideShape(x, y, w, h, chamfer)) continue;
      const open = !insideShape(x + 1, y, w, h, chamfer) || !insideShape(x - 1, y, w, h, chamfer)
        || !insideShape(x, y + 1, w, h, chamfer) || !insideShape(x, y - 1, w, h, chamfer);
      if (open) P.px(ctx, x, y, UI_COL.edge);
    }
  }

  // bevel: light from above, shade below
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!insideShape(x, y, w, h, chamfer) || !insideShape(x, y - 2, w, h, chamfer)) continue;
      P.rect(ctx, x, y, 1, 1, 0x8a7ab0, 0.16);
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!insideShape(x, y, w, h, chamfer) || !insideShape(x, y + 2, w, h, chamfer)) continue;
      P.rect(ctx, x, y, 1, 1, 0x000000, 0.22);
    }
  }

  if (opts.inlay === false) return;

  // gilded inlay: a hairline inside the slab with corner brackets
  const d = Math.max(4, chamfer + 1);
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = P.hex(accent);
  ctx.fillRect(d, d, w - d * 2, 1);
  ctx.fillRect(d, h - d - 1, w - d * 2, 1);
  ctx.fillRect(d, d, 1, h - d * 2);
  ctx.fillRect(w - d - 1, d, 1, h - d * 2);
  ctx.globalAlpha = 0.92;
  // gaps in the hairline so the brackets read as separate fittings
  const gap = Math.min(26, Math.floor(w * 0.16));
  ctx.fillStyle = P.hex(UI_COL.edge);
  ctx.fillRect(Math.floor(w / 2) - gap, d, gap * 2, 1);
  ctx.fillRect(Math.floor(w / 2) - gap, h - d - 1, gap * 2, 1);
  ctx.fillStyle = P.hex(accent);
  const arms = 7;
  for (const [cx, cy, sx, sy] of [
    [d, d, 1, 1], [w - d - 1, d, -1, 1], [d, h - d - 1, 1, -1], [w - d - 1, h - d - 1, -1, -1],
  ]) {
    ctx.fillRect(sx > 0 ? cx : cx - arms + 1, cy, arms, 1);
    ctx.fillRect(cx, sy > 0 ? cy : cy - arms + 1, 1, arms);
    ctx.fillRect(cx + sx * 2 - 1, cy + sy * 2 - 1, 2, 2);
  }
  // a small diamond clasp on the top and bottom edge
  const mx = Math.floor(w / 2);
  ctx.fillStyle = P.hex(accent);
  ctx.fillRect(mx - 2, d - 1, 5, 1);
  ctx.fillRect(mx - 1, d, 3, 1);
  ctx.fillRect(mx, d + 1, 1, 1);
  ctx.fillRect(mx - 1, d - 2, 3, 1);
  ctx.fillStyle = P.hex(UI_COL.goldHi);
  ctx.fillRect(mx, d, 1, 1);
  ctx.fillStyle = P.hex(accent);
  ctx.fillRect(mx, h - d - 1, 1, 1);
  ctx.fillRect(mx - 1, h - d - 2, 3, 1);
  ctx.globalAlpha = 1;

  if (opts.rivets === false) return;
  // iron studs at the waist
  for (const x of [2, w - 4]) {
    const y = Math.floor(h / 2) - 1;
    P.px(ctx, x, y, 0x000000);
    P.px(ctx, x + 1, y, 0x6b5f80);
    P.px(ctx, x, y + 1, 0x3a3247);
    P.px(ctx, x + 1, y + 1, 0x120d1a);
  }
}

export function slabTexture(scene, w, h, opts = {}) {
  const accent = opts.accent ?? UI_COL.gold;
  const key = `ui_slab_${w}_${h}_${accent.toString(16)}_${opts.variant ?? 'stone'}_${opts.inlay === false ? 0 : 1}`;
  if (scene.textures.exists(key)) return key;
  const c = P.mkCanvas(w, h);
  paintSlab(P.ctxOf(c), w, h, { ...opts, accent });
  P.addCanvasTexture(scene, key, c);
  return key;
}

/** A notched ribbon for headings, with stitched edges. */
export function paintBanner(ctx, w, h, opts = {}) {
  const accent = opts.accent ?? UI_COL.gold;
  const body = opts.body ?? 0x3d1620;
  const notch = Math.min(Math.round(h * 0.62), Math.floor(w * 0.12));
  const mid = (h - 1) / 2;
  const inset = (x, y) => {
    if (y < 0 || y >= h) return false;
    const cut = notch * (1 - Math.abs(y - mid) / mid);
    return x >= cut && x <= w - 1 - cut;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inset(x, y)) continue;
      const n = P.hash2(x, y, 5) - 0.5;
      let col = P.mix(body, n > 0 ? 0xffffff : 0x000000, Math.abs(n) * 0.1);
      col = P.mix(col, 0x000000, Math.max(0, (y / h) - 0.35) * 0.5);
      P.px(ctx, x, y, col);
    }
  }
  // edges
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inset(x, y)) continue;
      const open = !inset(x + 1, y) || !inset(x - 1, y) || !inset(x, y + 1) || !inset(x, y - 1);
      if (open) P.px(ctx, x, y, UI_COL.edge);
    }
  }
  // gold piping just inside the top and bottom of the ribbon
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = P.hex(accent);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (!inset(x, y)) continue;
      if (!inset(x, y - 2) || !inset(x, y + 2) || !inset(x - 2, y) || !inset(x + 2, y)) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  ctx.globalAlpha = 1;
  // studs on the tails
  for (const sx of [notch + 2, w - notch - 4]) {
    const sy = Math.floor(mid);
    P.px(ctx, sx, sy, UI_COL.goldHi);
    P.px(ctx, sx + 1, sy, accent);
    P.px(ctx, sx, sy + 1, UI_COL.goldDim);
  }
}

export function bannerTexture(scene, w, h, opts = {}) {
  const accent = opts.accent ?? UI_COL.gold;
  const key = `ui_ribbon_${w}_${h}_${accent.toString(16)}_${(opts.body ?? 0).toString(16)}`;
  if (scene.textures.exists(key)) return key;
  const c = P.mkCanvas(w, h);
  paintBanner(P.ctxOf(c), w, h, { ...opts, accent });
  P.addCanvasTexture(scene, key, c);
  return key;
}

/** Round stone medallion a trial hangs from. */
export function paintMedallion(ctx, size, kind, accent) {
  const cx = size / 2 - 0.5;
  const cy = size / 2 - 0.5;
  const r = size / 2 - 1;
  const locked = kind === 'locked';
  const boss = kind === 'boss';
  const base = locked ? 0x191322 : boss ? P.mix(accent, 0x1b1220, 0.55) : 0x2b2338;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > r) continue;
      let col = P.mix(base, 0x000000, (d / r) * 0.55);
      const ld = Math.sqrt((dx + r * 0.36) ** 2 + (dy + r * 0.42) ** 2) / (r * 0.8);
      if (ld < 1 && !locked) col = P.mix(col, 0x9d8ec2, (1 - ld) * 0.28);
      if (d > r - 1) col = locked ? 0x3a3247 : P.mix(accent, 0x000000, 0.25);
      P.px(ctx, x, y, col);
    }
  }
  // inner ring
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = P.hex(locked ? 0x2a2433 : P.shade(accent, 0.15));
  for (let a = 0; a < Math.PI * 2; a += 0.05) {
    const x = Math.round(cx + Math.cos(a) * (r - 3));
    const y = Math.round(cy + Math.sin(a) * (r - 3));
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.globalAlpha = 1;

  if (locked) {
    // a chipped, cold stone
    P.rect(ctx, cx - 6, cy - 1, 5, 1, 0x000000, 0.5);
    P.rect(ctx, cx + 2, cy + 3, 4, 1, 0x000000, 0.4);
    P.rect(ctx, cx - 2, cy + 5, 3, 1, 0x000000, 0.35);
  }
  if (boss) {
    // three gold studs mark a warden's hall
    for (let i = 0; i < 3; i++) P.rect(ctx, cx - 4 + i * 4, cy + r - 6, 2, 2, P.shade(accent, 0.35), 1);
  }
}

export function medallionTexture(scene, kind, accent) {
  const key = `ui_medal_${kind}_${accent.toString(16)}`;
  if (scene.textures.exists(key)) return key;
  const size = 26;
  const c = P.mkCanvas(size, size);
  paintMedallion(P.ctxOf(c), size, kind, accent);
  P.addCanvasTexture(scene, key, c);
  return key;
}

/** Faint scrim behind the in-game HUD so the top of the hall stays legible. */
function buildHudScrim(scene) {
  const w = 480;
  const h = 27;
  const c = P.mkCanvas(w, h);
  const ctx = P.ctxOf(c);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(6,4,10,0.88)');
  g.addColorStop(0.55, 'rgba(6,4,10,0.5)');
  g.addColorStop(1, 'rgba(6,4,10,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(224,178,90,0.22)';
  ctx.fillRect(0, 0, w, 1);
  P.addCanvasTexture(scene, 'ui_hudscrim', c);
}

/** A strip of dark stone for footers and hint rails. */
function buildRail(scene) {
  const w = 480;
  const h = 16;
  const c = P.mkCanvas(w, h);
  const ctx = P.ctxOf(c);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n = P.hash2(x, y, 41) - 0.5;
      const col = P.mix(0x0c0913, n > 0 ? 0x8f7fb0 : 0x000000, Math.abs(n) * 0.07);
      P.px(ctx, x, y, col);
    }
  }
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = P.hex(UI_COL.gold);
  ctx.fillRect(0, 0, w, 1);
  ctx.globalAlpha = 1;
  P.addCanvasTexture(scene, 'ui_rail', c);
}

/** A four-point gilded star used as a small flourish. */
function buildFlourish(scene) {
  const size = 9;
  const c = P.mkCanvas(size, size);
  const ctx = P.ctxOf(c);
  const m = 4;
  P.rect(ctx, m - 3, m, 7, 1, UI_COL.goldDim, 1);
  P.rect(ctx, m, m - 3, 1, 7, UI_COL.goldDim, 1);
  P.rect(ctx, m - 2, m - 2, 5, 1, UI_COL.gold, 1);
  P.rect(ctx, m - 2, m + 2, 5, 1, UI_COL.gold, 1);
  P.rect(ctx, m - 2, m - 1, 5, 3, UI_COL.gold, 1);
  P.rect(ctx, m - 1, m - 1, 3, 3, UI_COL.goldHi, 1);
  P.px(ctx, m, m, 0xfffbe8, 1);
  P.addCanvasTexture(scene, 'ui_star', c);
}

export function buildUiKit(scene) {
  buildHudScrim(scene);
  buildRail(scene);
  buildFlourish(scene);
}
