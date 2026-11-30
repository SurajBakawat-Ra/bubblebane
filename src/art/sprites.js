import * as P from './paint.js';
import { WORLDS } from '../data/worlds.js';
import { BUBBLE_TYPES, RADII, PICKUPS } from '../data/bubbles.js';

const WARDEN_COLORS = {
  o: 0x14101f, h: 0x2f5d55, H: 0x54a08a, d: 0x1f4038, s: 0xefc9a2,
  e: 0x221a14, c: 0x3a4d7c, C: 0x54699e, t: 0xd9a548, b: 0x5e4229, B: 0x7c5a38,
  w: 0x6b4a2f, W: 0x8a6440, r: 0x9ff0e0,
};

// The second warden in local co-op: same silhouette, hearth-violet kit, so the
// two players are readable at a glance.
const WARDEN_COLORS_2 = {
  ...WARDEN_COLORS,
  h: 0x5a2f5e, H: 0x8e4c8c, d: 0x3a1f3e,
  c: 0x6b2f4a, C: 0x9c4c6b, t: 0xb98bc9, r: 0xffc98a,
};

const IDLE = [
  '....oooo....',
  '...ohhhho...',
  '..ohHhhhho..',
  '..ohhhhhho..',
  '..ohssssho..',
  '..ohseseho..',
  '...osssso...',
  '...otttto...',
  '..occcccco..',
  '.ocCCccccco.',
  '.occcccccco.',
  '.occcccccco.',
  '.otttttttto.',
  '.occcccccco.',
  '..occcccco..',
  '..obb..bbo..',
  '..obb..bbo..',
  '.ooo....ooo.',
];

const WALK_A = [
  '....oooo....',
  '...ohhhho...',
  '..ohHhhhho..',
  '..ohhhhhho..',
  '..ohssssho..',
  '..ohseseho..',
  '...osssso...',
  '...otttto...',
  '..occcccco..',
  '.ocCCccccco.',
  '.occcccccco.',
  '.occcccccco.',
  '.otttttttto.',
  '.occcccccco.',
  '..occcccco..',
  '..obb.bbo...',
  '.obbo..bbo..',
  '..oo....oo..',
];

const WALK_B = [
  '....oooo....',
  '...ohhhho...',
  '..ohHhhhho..',
  '..ohhhhhho..',
  '..ohssssho..',
  '..ohseseho..',
  '...osssso...',
  '...otttto...',
  '..occcccco..',
  '.ocCCccccco.',
  '.occcccccco.',
  '.occcccccco.',
  '.otttttttto.',
  '.occcccccco.',
  '..occcccco..',
  '...obbbbo...',
  '..obbo.bbo..',
  '..oo...ooo..',
];

const STAFF = [
  '..r..',
  '.rrr.',
  '..r..',
  '..w..',
  '..w..',
  '..W..',
  '..w..',
  '..w..',
  '..W..',
  '..w..',
  '..w..',
  '..W..',
  '..w..',
  '..w..',
  '..W..',
  '..w..',
  '..w..',
  '..W..',
  '..w..',
  '..w..',
  '..w..',
];

function artTexture(scene, key, rows, colors) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const rowsFixed = P.fitRows(rows, w);
  const c = P.mkCanvas(w, h);
  const ctx = P.ctxOf(c);
  P.paintArt(ctx, rowsFixed, colors);
  P.addCanvasTexture(scene, key, c);
}

/* ---------------------------------------------------------------- bubbles -- */

function drawOrbBody(ctx, cx, cy, r, base, style) {
  const rim = P.shade(base, -0.5);
  const deep = P.shade(base, -0.28);
  const light = P.shade(base, 0.34);
  const shine = P.shade(base, 0.78);

  for (let y = -r; y <= r; y++) {
    const hw = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
    const yy = cy + y;
    for (let x = -hw; x <= hw; x++) {
      const d = Math.sqrt(x * x + y * y) / r;
      let col = base;
      if (d > 0.9) col = rim;
      else if (d > 0.78) col = deep;
      // crescent of light on the upper left
      const lx = x + r * 0.36;
      const ly = y + r * 0.42;
      const ld = Math.sqrt(lx * lx + ly * ly) / (r * 0.66);
      if (ld < 1 && x < r * 0.2) col = P.mix(col, light, 0.4 * (1 - ld));
      ctx.fillStyle = P.hex(col);
      ctx.fillRect(cx + x, yy, 1, 1);
    }
  }

  // specular glint
  const gx = cx - Math.round(r * 0.4);
  const gy = cy - Math.round(r * 0.46);
  const gs = Math.max(1, Math.round(r * 0.22));
  ctx.fillStyle = P.hex(shine);
  ctx.fillRect(gx, gy, gs, gs);
  ctx.fillRect(gx + gs, gy + gs, 1, 1);

  if (style === 'orb') {
    ctx.fillStyle = P.hex(P.shade(base, -0.42));
    const rr = Math.max(2, Math.round(r * 0.3));
    ctx.fillRect(cx - rr, cy - 1, rr * 2, 2);
    ctx.fillRect(cx - 1, cy - rr, 2, rr * 2);
    ctx.fillStyle = P.hex(P.shade(base, 0.5));
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
  } else if (style === 'gilded') {
    ctx.fillStyle = P.hex(P.shade(base, -0.45));
    ctx.fillRect(cx - Math.round(r * 0.86), cy - Math.round(r * 0.2), Math.round(r * 1.72), 2);
    ctx.fillRect(cx - Math.round(r * 0.7), cy + Math.round(r * 0.42), Math.round(r * 1.4), 2);
    ctx.fillStyle = P.hex(P.shade(base, 0.55));
    for (const s of [-1, 1]) {
      ctx.fillRect(cx + s * Math.round(r * 0.72) - 1, cy - Math.round(r * 0.22) - 1, 2, 2);
      ctx.fillRect(cx + s * Math.round(r * 0.56) - 1, cy + Math.round(r * 0.4) - 1, 2, 2);
    }
  } else if (style === 'thorn') {
    ctx.fillStyle = P.hex(P.shade(base, -0.55));
    const spikes = 8;
    for (let i = 0; i < spikes; i++) {
      const a = (i / spikes) * Math.PI * 2 + 0.2;
      const len = r * 0.34;
      for (let s = 0; s < len; s++) {
        const px = cx + Math.cos(a) * (r + s);
        const py = cy + Math.sin(a) * (r + s);
        const w = Math.max(1, Math.round(1 + s * 0.35));
        ctx.fillRect(Math.round(px) - (w >> 1), Math.round(py), w, 1);
      }
    }
    ctx.fillStyle = P.hex(P.shade(base, 0.4));
    ctx.fillRect(cx - 1, cy - 1, 3, 3);
  } else if (style === 'wraith') {
    // a single baleful eye
    ctx.fillStyle = P.hex(0x120c1c);
    const ew = Math.max(3, Math.round(r * 0.5));
    ctx.fillRect(cx - ew, cy - 2, ew * 2, 4);
    ctx.fillStyle = P.hex(P.shade(base, 0.72));
    ctx.fillRect(cx - Math.max(1, Math.round(ew * 0.5)), cy - 1, Math.max(2, Math.round(ew * 0.6)), 2);
    ctx.fillStyle = P.hex(0xf6f0ff);
    ctx.fillRect(cx - 1, cy - 1, 1, 1);
  } else if (style === 'ember') {
    ctx.fillStyle = P.hex(P.shade(base, 0.6));
    for (let i = 0; i < 5; i++) {
      const ax = cx + Math.round(Math.sin(i * 2.1) * r * 0.6);
      const ay = cy + Math.round(Math.cos(i * 1.7) * r * 0.6);
      ctx.fillRect(ax, ay, 2, 1);
      if (i % 2 === 0) ctx.fillRect(ax, ay + 1, 1, 1);
    }
  } else if (style === 'frost') {
    ctx.fillStyle = P.hex(P.shade(base, 0.62));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      for (let s = 2; s < r * 0.72; s++) {
        ctx.fillRect(Math.round(cx + Math.cos(a) * s), Math.round(cy + Math.sin(a) * s), 1, 1);
      }
    }
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
  }
}

function wraithTail(ctx, cx, cy, r, base) {
  const col = P.shade(base, -0.35);
  for (let i = 0; i < 3; i++) {
    const off = Math.round((i - 1) * r * 0.42);
    const len = Math.round(r * (0.6 + (i % 2) * 0.25));
    for (let s = 0; s < len; s++) {
      const w = Math.max(1, Math.round((1 - s / len) * 3));
      ctx.fillStyle = P.hex(s % 2 ? col : P.shade(base, -0.15));
      ctx.fillRect(cx + off - (w >> 1), cy + r + s, w, 1);
    }
  }
}

function bubbleTexture(scene, key, typeKey, size) {
  const r = RADII[size];
  const pad = Math.ceil(r * 0.45) + 4;
  const w = r * 2 + pad * 2 + 4;
  const h = w + (typeKey === 'wraith' ? Math.round(r * 0.9) : 0);
  const c = P.mkCanvas(w, h);
  const ctx = P.ctxOf(c);
  const cx = Math.floor(w / 2);
  const cy = pad + r;
  const base = BUBBLE_TYPES[typeKey].color ?? 0x57d3b0;
  const col = typeKey === 'orb' ? base : (WORLDS[0].pal.orb, base);
  if (typeKey === 'wraith') wraithTail(ctx, cx, cy, r, col);
  drawOrbBody(ctx, cx, cy, r, col, typeKey);
  P.addCanvasTexture(scene, key, c);
  return { w, h, r };
}

/* ------------------------------------------------------------------ boss -- */

/** Each world's warden gets its own silhouette, not just its own tint. */
function bossTexture(scene, key, tint, dark, world = 0) {
  const W = 84, H = 78;
  const c = P.mkCanvas(W, H);
  const ctx = P.ctxOf(c);
  const cx = W / 2, cy = 42, r = 27;

  drawOrbBody(ctx, cx, cy, r, tint, world === 2 ? 'wraith' : 'gilded');

  // cracked shell
  ctx.fillStyle = P.hex(dark);
  const cracks = [[-10, -12, 6, 2], [4, -6, 2, 9], [-6, 6, 10, 2], [10, 10, 2, 6]];
  for (const [x, y, w, h] of cracks) ctx.fillRect(cx + x, cy + y, w, h);

  // face
  if (world === 1) {
    // two hungry little eyes under the cap
    ctx.fillStyle = P.hex(0x0b0812);
    ctx.fillRect(cx - 13, cy - 4, 9, 7);
    ctx.fillRect(cx + 4, cy - 4, 9, 7);
    ctx.fillStyle = P.hex(0xe6ff9a);
    ctx.fillRect(cx - 11, cy - 2, 4, 4);
    ctx.fillRect(cx + 6, cy - 2, 4, 4);
    ctx.fillStyle = P.hex(0xffffff);
    ctx.fillRect(cx - 10, cy - 1, 1, 1);
    ctx.fillRect(cx + 7, cy - 1, 1, 1);
  } else {
    // the great eye
    ctx.fillStyle = P.hex(0x0b0812);
    ctx.fillRect(cx - 11, cy - 6, 22, 12);
    ctx.fillStyle = P.hex(0xf6e6b0);
    ctx.fillRect(cx - 5, cy - 4, 10, 8);
    ctx.fillStyle = P.hex(dark);
    ctx.fillRect(cx - 2, cy - 4, 4, 8);
    ctx.fillStyle = P.hex(0x0b0812);
    ctx.fillRect(cx - 1, cy - 1, 2, 4);
    ctx.fillStyle = P.hex(dark);
    ctx.fillRect(cx - 14, cy - 10, 28, 3);
  }

  if (world === 0) {
    // Ashen Keep: a crowned gaoler on hanging chains
    const crownY = cy - r - 9;
    ctx.fillStyle = P.hex(0x2a2432);
    for (const off of [-18, 0, 18]) {
      for (let y = 0; y < 12; y += 3) {
        const w = y % 6 === 0 ? 3 : 2;
        ctx.fillRect(Math.round(cx + off - w / 2), cy + r + y, w, 2);
      }
    }
    ctx.fillStyle = P.hex(0xf2c14e);
    ctx.fillRect(cx - 16, crownY + 6, 32, 5);
    for (let i = 0; i < 5; i++) {
      const px = cx - 16 + i * 7;
      const hh = i % 2 === 0 ? 8 : 5;
      ctx.fillRect(px, crownY + 6 - hh, 4, hh);
    }
    ctx.fillStyle = P.hex(0xfff0b0);
    ctx.fillRect(cx - 14, crownY + 7, 2, 2);
    ctx.fillRect(cx + 12, crownY + 7, 2, 2);
  } else if (world === 1) {
    // Mossbog: a fungal cap with spores and trailing tendrils
    const capY = cy - r + 3;
    for (let i = -25; i <= 25; i++) {
      const hh = Math.round(Math.sqrt(Math.max(0, 1 - (i / 25) ** 2)) * 13);
      ctx.fillStyle = P.hex(i % 6 === 0 ? P.shade(tint, 0.18) : P.mix(tint, dark, 0.3));
      ctx.fillRect(cx + i, capY - hh + 4, 1, hh);
    }
    ctx.fillStyle = P.hex(P.shade(tint, 0.45));
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(cx - 21 + i * 7, capY - 3 - (i % 3) * 3, 2, 2);
    }
    ctx.fillStyle = P.hex(dark);
    for (const off of [-16, -6, 5, 15]) {
      for (let s = 0; s < 11; s++) {
        ctx.fillRect(cx + off + Math.round(Math.sin(s * 0.45 + off) * 2), cy + r - 3 + s, 2, 1);
      }
    }
  } else if (world === 2) {
    // Sunken Crypt: a bone mask with horns and a jaw full of teeth
    ctx.fillStyle = P.hex(0xd8cbb0);
    ctx.fillRect(cx - 20, cy - 17, 40, 7);
    ctx.fillStyle = P.hex(0xa89a80);
    ctx.fillRect(cx - 20, cy - 10, 40, 2);
    ctx.fillStyle = P.hex(0xd8cbb0);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 13; i++) {
        const w = Math.max(1, 4 - Math.floor(i / 4));
        ctx.fillRect(Math.round(cx + s * (17 + i)) - (s < 0 ? w : 0), cy - 15 - i, w, 2);
      }
    }
    for (let i = -12; i <= 12; i += 6) ctx.fillRect(cx + i, cy + 8, 3, 4);
    ctx.fillStyle = P.hex(0x5b3d78);
    ctx.fillRect(cx - 24, cy + 3, 6, 2);
    ctx.fillRect(cx + 18, cy + 3, 6, 2);
  } else if (world === 3) {
    // Emberforge: an iron furnace with a barred grate and rivets
    ctx.fillStyle = P.hex(0x2b1c1a);
    ctx.fillRect(cx - 26, cy - 7, 52, 14);
    ctx.fillStyle = P.hex(tint);
    for (let i = -24; i <= 24; i += 7) ctx.fillRect(cx + i, cy - 4, 3, 8);
    ctx.fillStyle = P.hex(0xffe0a0);
    ctx.fillRect(cx - 2, cy - 2, 3, 4);
    ctx.fillStyle = P.hex(0xd9a548);
    for (const [rx, ry] of [[-23, -17], [20, -17], [-23, 13], [20, 13]]) ctx.fillRect(cx + rx, cy + ry, 3, 3);
    ctx.fillStyle = P.hex(0x4d3733);
    ctx.fillRect(cx - 32, cy + 14, 9, 7);
    ctx.fillRect(cx + 23, cy + 14, 9, 7);
    ctx.fillStyle = P.rgba(0xff7a3c, 0.5);
    ctx.fillRect(cx - 31, cy + 15, 7, 3);
    ctx.fillRect(cx + 24, cy + 15, 7, 3);
  } else {
    // Frostspire: crystal facets under a crown of icicles
    ctx.fillStyle = P.rgba(0xffffff, 0.2);
    for (let i = 0; i < 5; i++) ctx.fillRect(cx - 20 + i * 9, cy - 14 + (i % 2) * 3, 4, 12);
    for (let i = 0; i < 8; i++) {
      const px = cx - 25 + i * 7;
      const hh = 6 + (i % 3) * 5;
      ctx.fillStyle = P.hex(i % 2 ? P.shade(tint, 0.35) : P.shade(tint, 0.62));
      for (let s = 0; s < hh; s++) {
        ctx.fillRect(px + Math.floor(s / 3), cy - r + 6 - s, Math.max(1, 3 - Math.floor(s / 4)), 1);
      }
    }
    ctx.fillStyle = P.rgba(0xbfe9ff, 0.6);
    ctx.fillRect(cx - 26, cy + 18, 52, 1);
  }

  P.addCanvasTexture(scene, key, c);
}

/* --------------------------------------------------------------- pickups -- */

const PICKUP_ART = {
  rapid: [
    '..oooooooo..',
    '.oWWWWWWWWo.',
    '.oWppWppWWo.',
    '.oWWWWWWWWo.',
    '.oWppppppWo.',
    '.oWWWWWWWWo.',
    '.oWppppppWo.',
    '.oWWWWWWWWo.',
    '..oooooooo..',
  ],
  double: [
    '..oooooooo..',
    '.oWWWWWWWWo.',
    '.oWpWppWpWo.',
    '.oWpWppWpWo.',
    '.oWpWppWpWo.',
    '.oWpWppWpWo.',
    '.oWWWWWWWWo.',
    '.oWpWppWpWo.',
    '..oooooooo..',
  ],
  boots: [
    '..oooooooo..',
    '.oWWWWWWWWo.',
    '.oWppWWWWWo.',
    '.oWppWWWWWo.',
    '.oWppWWpWWo.',
    '.oWppWWppWo.',
    '.oWppppppWo.',
    '.oWWWWWWWWo.',
    '..oooooooo..',
  ],
  shield: [
    '..oooooooo..',
    '.oWWppppWWo.',
    '.oWppWWppWo.',
    '.oWpWWWWpWo.',
    '.oWpWWWWpWo.',
    '.oWWpWWpWWo.',
    '.oWWWppWWWo.',
    '.oWWWWWWWWo.',
    '..oooooooo..',
  ],
  heart: [
    '..oooooooo..',
    '.oWWppppWWo.',
    '.oWppppppWo.',
    '.oWppppppWo.',
    '.oWWppppWWo.',
    '.oWWWWWWWWo.',
    '.oWWWWWWWWo.',
    '.oWWWWWWWWo.',
    '..oooooooo..',
  ],
  coin: [
    '..oooooooo..',
    '.oWWWWWWWWo.',
    '.oWppppppWo.',
    '.oWppWWppWo.',
    '.oWpWWWWpWo.',
    '.oWppWWppWo.',
    '.oWppppppWo.',
    '.oWWWWWWWWo.',
    '..oooooooo..',
  ],
  sticky: [
    '..oooooooo..',
    '.oWWWWWWWWo.',
    '.oWWpWWpWWo.',
    '.oWWpWWpWWo.',
    '.oWWppppWWo.',
    '.oWWpWWpWWo.',
    '.oWWpWWpWWo.',
    '.oWWWWWWWWo.',
    '..oooooooo..',
  ],
  hoarfrost: [
    '..oooooooo..',
    '.oWWWWWWWWo.',
    '.oWpWWWWpWo.',
    '.oWWpWWpWWo.',
    '.oWWWppWWWo.',
    '.oWWpWWpWWo.',
    '.oWpWWWWpWo.',
    '.oWWWWWWWWo.',
    '..oooooooo..',
  ],
  sands: [
    '..oooooooo..',
    '.oWWWWWWWWo.',
    '.oWppppppWo.',
    '.oWWppppWWo.',
    '.oWWWppWWWo.',
    '.oWWppppWWo.',
    '.oWppppppWo.',
    '.oWWWWWWWWo.',
    '..oooooooo..',
  ],
  rimewand: [
    '..oooooooo..',
    '.oWWWWWWWWo.',
    '.oWWWpppWWo.',
    '.oWWWpppWWo.',
    '.oWWWpppWWo.',
    '.oWWWWppWWo.',
    '.oWWWpppWWo.',
    '.oWWWWWWWWo.',
    '..oooooooo..',
  ],
  flail: [
    '..oooooooo..',
    '.oWWWWWWWWo.',
    '.oWWppppWWo.',
    '.oWppppppWo.',
    '.oWppppppWo.',
    '.oWWppppWWo.',
    '.oWWWppWWWo.',
    '.oWWWWWWWWo.',
    '..oooooooo..',
  ],
};

function buildPickups(scene) {
  for (const [key, rows] of Object.entries(PICKUP_ART)) {
    const colors = {
      o: 0x14101f,
      W: PICKUPS[key].color,
      p: P.mix(PICKUPS[key].color, 0xffffff, 0.62),
    };
    artTexture(scene, 'pick_' + key, rows, colors);
  }
}

/* ----------------------------------------------------------------- icons -- */

function buildUi(scene) {
  artTexture(scene, 'icon_heart', [
    '.oo.oo.',
    'orrooRro',
    'orrrrrro',
    'orrrrrro',
    '.orrRro.',
    '..orro..',
    '...oo...',
  ], { o: 0x14101f, r: 0xe8615a, R: 0x9e2f3a });

  artTexture(scene, 'icon_heart_empty', [
    '.oo.oo.',
    'oddoDdo',
    'oddddddo',
    'oddddddo',
    '.oddDdo.',
    '..oddo..',
    '...oo...',
  ], { o: 0x14101f, d: 0x3a2f3f, D: 0x241c28 });

  artTexture(scene, 'icon_star', [
    '...oo....',
    '...oo....',
    'ooooooooo',
    '.oyyyyyo.',
    '..oyyyo..',
    '.oyyoyyo.',
    '.oy...yo.',
    'oo.....oo',
  ], { o: 0x14101f, y: 0xf2c14e });

  artTexture(scene, 'icon_coin', [
    '..oo..',
    '.oyyo.',
    'oyWWyo',
    'oyWWyo',
    '.oyyo.',
    '..oo..',
  ], { o: 0x14101f, y: 0xf2c14e, W: 0xfff0b0 });

  artTexture(scene, 'icon_lock', [
    '..oooo..',
    '.odddo..',
    '.o...o..',
    'oddddddo',
    'oddddddo',
    'oddddddo',
    'oooooooo',
  ], { o: 0x14101f, d: 0x4a4459 });

  artTexture(scene, 'icon_skull', [
    '.ooooo..',
    'obbbbbo.',
    'obbobbo.',
    'obbbbbo.',
    '.obobo..',
    '.oo.oo..',
  ], { o: 0x14101f, b: 0xd8cbb0 });

  artTexture(scene, 'icon_chain', [
    '.o.',
    'oyo',
    'oyo',
    '.o.',
  ], { o: 0x14101f, y: 0xd9a548 });
}

/* ------------------------------------------------------------------- run -- */

export function buildSprites(scene) {
  artTexture(scene, 'warden_idle', IDLE, WARDEN_COLORS);
  artTexture(scene, 'warden_walk0', WALK_A, WARDEN_COLORS);
  artTexture(scene, 'warden_walk1', WALK_B, WARDEN_COLORS);
  artTexture(scene, 'staff', STAFF, WARDEN_COLORS);
  artTexture(scene, 'warden_idle_p2', IDLE, WARDEN_COLORS_2);
  artTexture(scene, 'warden_walk0_p2', WALK_A, WARDEN_COLORS_2);
  artTexture(scene, 'warden_walk1_p2', WALK_B, WARDEN_COLORS_2);
  artTexture(scene, 'staff_p2', STAFF, WARDEN_COLORS_2);

  for (const type of Object.keys(BUBBLE_TYPES)) {
    for (let s = 0; s < RADII.length; s++) {
      bubbleTexture(scene, `${type}${s}`, type, s);
    }
  }

  WORLDS.forEach((w, i) => bossTexture(scene, 'boss' + i, w.boss.tint, w.boss.dark, i));

  buildPickups(scene);
  buildUi(scene);

  // tiny particles
  const dot = P.mkCanvas(2, 2);
  const dc = P.ctxOf(dot);
  dc.fillStyle = '#ffffff';
  dc.fillRect(0, 0, 2, 2);
  P.addCanvasTexture(scene, 'dot', dot);

  const speck = P.mkCanvas(1, 1);
  P.ctxOf(speck).fillRect(0, 0, 1, 1);
  P.addCanvasTexture(scene, 'speck', speck);

  artTexture(scene, 'torch', [
    '..mmm..',
    '..mMm..',
    '..mmm..',
    '.mmmmm.',
    'mMMMMMm',
    'mMbbbMm',
    'mMbbbMm',
    '.mbbbm.',
    '..mmm..',
    '..mMm..',
    '..mmm..',
    '..mmm..',
  ], { o: 0x14101f, m: 0x2f2838, M: 0x5c5268, b: 0x3a2f3f });

  artTexture(scene, 'flame', [
    '...y...',
    '..yy...',
    '..yo...',
    '.yoyo..',
    '.ooyo..',
    '.oroo..',
    '..oro..',
    '...r...',
    '...r...',
  ], { y: 0xfff3b0, o: 0xffa142, r: 0xc8593a });

  P.addGlowTexture(scene, 'glow', 96, 0xffb066);
  P.addGlowTexture(scene, 'glow_cool', 96, 0x8fd8f0);
  P.addGlowTexture(scene, 'glow_soft', 64, 0xffffff);
}
