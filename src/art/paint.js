// Low-level pixel helpers. Everything in this game is drawn at runtime, so these
// are the brushes: canvases, colour maths, and sprite-map painting.

export function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export function ctxOf(canvas) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

export function hex(n) {
  return '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6);
}

export function addCanvasTexture(scene, key, canvas) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.addCanvas(key, canvas);
  if (tex) tex.refresh();
  return tex;
}

export function rgba(n, a) {
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${a})`;
}

export function mix(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

export function shade(color, amount) {
  if (amount >= 0) return mix(color, 0xffffff, amount);
  return mix(color, 0x000000, -amount);
}

export function rect(ctx, x, y, w, h, color, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = typeof color === 'number' ? hex(color) : color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  ctx.globalAlpha = 1;
}

export function px(ctx, x, y, color, alpha = 1) {
  rect(ctx, x, y, 1, 1, color, alpha);
}

/** Paint a sprite map. Rows use palette letters; unknown/space = transparent. */
export function paintArt(ctx, rows, colors, ox = 0, oy = 0, flip = false) {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const col = colors[row[x]];
      if (col == null) continue;
      ctx.fillStyle = hex(col);
      ctx.fillRect(ox + (flip ? row.length - 1 - x : x), oy + y, 1, 1);
    }
  }
}

/** Normalise sprite rows to an exact width so hand-authored art can't break. */
export function fitRows(rows, w) {
  return rows.map((r) => (r.length >= w ? r.slice(0, w) : r + '.'.repeat(w - r.length)));
}

/** Deterministic per-cell noise, used for tiles and decor. */
export function hash2(x, y, seed = 0) {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263 + seed * 2246822519;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** A soft column of light, tinted per world at runtime. */
export function addShaftTexture(scene, key) {
  const w = 48;
  const h = 200;
  const c = mkCanvas(w, h);
  const ctx = ctxOf(c);
  const across = ctx.createLinearGradient(0, 0, w, 0);
  across.addColorStop(0, 'rgba(255,255,255,0)');
  across.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  across.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = across;
  ctx.fillRect(0, 0, w, h);
  const down = ctx.createLinearGradient(0, 0, 0, h);
  down.addColorStop(0, 'rgba(0,0,0,0)');
  down.addColorStop(0.5, 'rgba(0,0,0,0.1)');
  down.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = down;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  return addCanvasTexture(scene, key, c);
}

export function addGlowTexture(scene, key, size, color) {
  const c = mkCanvas(size, size);
  const ctx = ctxOf(c);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, rgba(color, 0.85));
  g.addColorStop(0.35, rgba(color, 0.32));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return addCanvasTexture(scene, key, c);
}
