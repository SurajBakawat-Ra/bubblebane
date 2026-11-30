import Phaser from 'phaser';
import PixelText from '../ui/PixelText.js';
import { panel, banner, text, COL, stars as starRow, divider, num, keyLegend } from '../ui/widgets.js';
import { getStage, TOTAL_STAGES } from '../data/levels.js';
import { WORLDS, worldOf, STAGES_PER_WORLD } from '../data/worlds.js';
import { BUBBLE_TYPES, RADII, PICKUPS } from '../data/bubbles.js';
import { paintLevel } from '../art/tiles.js';
import { audio } from '../audio/audio.js';
import { save } from '../systems/save.js';
import { BAL } from '../systems/balance.js';
import * as P from '../art/paint.js';

const W = 480;
const H = 256;
const FLOOR = 240;
// the ceiling teeth: an orb whose top crosses this is shredded
const CEIL = 26;
const MAX_ORB = RADII.length - 1;

const PICKUP_KEYS = ['rapid', 'double', 'boots', 'shield', 'heart', 'coin', 'sticky', 'hoarfrost', 'sands'];
// every bounce must clear BAL.physics.minHop pixels above the floor
const PICKUP_TEX = {
  rapid: 'pick_rapid', double: 'pick_double', boots: 'pick_boots', shield: 'pick_shield',
  heart: 'pick_heart', coin: 'pick_coin', rimewand: 'pick_rimewand', flail: 'pick_flail',
  sticky: 'pick_sticky', hoarfrost: 'pick_hoarfrost', sands: 'pick_sands',
};

function segCircle(x1, y1, x2, y2, cx, cy, r) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((cx - x1) * dx + (cy - y1) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const px = x1 + t * dx;
  const py = y1 + t * dy;
  const d2 = (px - cx) ** 2 + (py - cy) ** 2;
  return d2 <= r * r ? { x: px, y: py, t } : null;
}

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  init(data) {
    this.stageIndex = data.stage ?? 0;
    this.mode = data.mode || 'solo';
    this.net = data.net || null;
    this.netRole = data.netRole || null;
    this.isGuest = this.mode === 'net' && this.netRole === 'guest';
    this.isNet = this.mode === 'net';
    this.level = getStage(this.stageIndex);
    this.endless = this.mode === 'endless';
    this.wave = 0;
    if (this.endless) {
      // the endless run borrows an arena, but supplies its own tides
      this.level = { ...this.level, boss: false, bubbles: [], waves: [], frenzy: 99999, par: 999 };
    }
    this.worldDef = worldOf(this.stageIndex);

    this.players = [];
    this.bubbles = [];
    this.pickups = [];
    this.pendingWaves = [];
    this.particles = [];
    this.phase = 'intro';
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.elapsed = 0;
    this.deaths = 0;
    this.frenzy = false;
    this.freezeT = 0;
    this.started = false;
    this.paused = false;
    this.harpoons = [];
    this.netEvents = [];
    this.netAccum = 0;
    this.bubbleId = 1;
    this.pickupId = 1;
    this.boss = null;
    this.touch = null;
    this.latency = null;
    this.netUnsubs = [];
    this.hud = null;
    this.hudBossName = null;
    this.hudHearts = [];
    this.hudPower = [];
    this.pauseOverlay = null;
    this.resultOverlay = null;
    this.advancing = false;
    this.boss = null;
  }

  onNet(evt, fn) {
    if (!this.net) return;
    this.netUnsubs.push(this.net.on(evt, fn));
  }

  /* ------------------------------------------------------------- create -- */

  create() {
    this.events.once('shutdown', () => {
      this.netUnsubs.forEach((fn) => fn());
      this.netUnsubs = [];
      this.torchFlames = [];
    });
    this.cameras.main.setBackgroundColor('#07050c');
    this.cameras.main.fadeIn(220, 0, 0, 0);
    this.physics.world.setBounds(0, 0, W, H);

    const bgKey = 'stage_' + this.stageIndex;
    this.torches = paintLevel(this, bgKey, this.level.world, this.level);
    this.add.image(0, 0, bgKey).setOrigin(0).setDepth(-20);

    // every hall has its own weather
    const pal = this.worldDef.pal;
    const weather = [
      // keep: warm ash drifting up
      { tint: pal.glow, y: { min: 90, max: 250 }, speedY: { min: -14, max: -3 }, speedX: { min: -7, max: 7 }, life: 6500, freq: 200, alpha: 0.5, scale: 1 },
      // bog: fat glowing spores
      { tint: 0xa6e06a, y: { min: 110, max: 252 }, speedY: { min: -10, max: -2 }, speedX: { min: -16, max: 16 }, life: 8200, freq: 130, alpha: 0.6, scale: 1.4 },
      // crypt: slow pale dust
      { tint: 0xc9b4f0, y: { min: 70, max: 250 }, speedY: { min: -6, max: 4 }, speedX: { min: -6, max: 6 }, life: 9000, freq: 230, alpha: 0.45, scale: 1.1 },
      // forge: fast rising embers
      { tint: 0xffb03c, y: { min: 120, max: 254 }, speedY: { min: -42, max: -16 }, speedX: { min: -22, max: 22 }, life: 4200, freq: 80, alpha: 0.75, scale: 1 },
      // spire: snow falling from the dark
      { tint: 0xdff6ff, y: { min: -12, max: 44 }, speedY: { min: 10, max: 26 }, speedX: { min: -16, max: 8 }, life: 11000, freq: 95, alpha: 0.7, scale: 1 },
    ][this.level.world];
    this.ambient = this.add.particles(0, 0, 'speck', {
      x: { min: 0, max: W },
      y: weather.y,
      lifespan: weather.life,
      speedY: weather.speedY,
      speedX: weather.speedX,
      scale: { start: weather.scale, end: 0 },
      alpha: { start: weather.alpha, end: 0 },
      tint: weather.tint,
      frequency: weather.freq,
      quantity: 1,
      blendMode: 'ADD',
    }).setDepth(-10);

    // light falling from a ceiling you never see
    for (let i = 0; i < 2; i++) {
      const shaft = this.add.image(148 + i * 190, 126, 'shaft')
        .setDepth(-12).setTint(pal.glow).setAlpha(0.07 + i * 0.02)
        .setScale(1.1 + i * 0.35, 1.05)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({
        targets: shaft,
        alpha: 0.02,
        x: shaft.x + (i ? -16 : 14),
        duration: 5200 + i * 1100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    this.buildTorches();
    this.add.image(0, 0, 'vignette').setOrigin(0).setDepth(16).setAlpha(0.6);

    if (this.isGuest) {
      this.createGuest();
      this.started = true;
      return;
    }

    this.solids = this.physics.add.staticGroup();
    this.buildSolids();

    this.bubbleGroup = this.physics.add.group();
    this.pickupGroup = this.physics.add.group();
    this.playerGroup = this.physics.add.group();

    this.chainGfx = this.add.graphics().setDepth(6);
    this.fxGfx = this.add.graphics().setDepth(7);

    const count = this.mode === 'local' || this.isNet ? 2 : 1;
    for (let i = 0; i < count; i++) this.createWarden(i, i === 0 ? this.level.spawn.x : this.level.spawn.x + 40, FLOOR);

    if (!this.endless) {
      for (const b of this.level.bubbles) {
        this.spawnBubble(b.x, b.y, b.size, b.type);
      }
      this.pendingWaves = this.level.waves.map((w) => ({ ...w }));
    }

    this.physics.add.collider(this.bubbleGroup, this.solids);
    this.physics.add.collider(this.bubbleGroup, this.bubbleGroup);
    this.physics.add.collider(this.playerGroup, this.solids);
    this.physics.add.overlap(this.playerGroup, this.bubbleGroup, this.onOrbTouch, null, this);
    this.physics.add.overlap(this.playerGroup, this.pickupGroup, this.onPickupOverlap, null, this);

    if (this.level.boss && !this.endless) this.createBoss();

    this.createHud();
    if (this.mode === 'local' || this.isNet) this.createReviveFx();
    this.setupInput();
    this.setupNet();

    this.game.events.on(Phaser.Core.Events.BLUR, this.onWindowBlur, this);
    this.events.once('shutdown', () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.onWindowBlur, this);
    });

    this.physics.pause();
    this.showIntro();
    this.started = true;
  }

  buildSolids() {
    for (let y = 0; y < this.level.grid.length; y++) {
      const row = this.level.grid[y];
      for (let x = 0; x < row.length; x++) {
        if (!row[x]) continue;
        const s = this.solids.create(x * 16 + 8, y * 16 + 8, 'speck').setVisible(false);
        s.setDisplaySize(16, 16);
        s.refreshBody();
      }
    }
  }

  buildTorches() {
    this.torchFlames = [];
    for (const t of this.torches) {
      const glow = this.add.image(t.x, t.y - 3, 'glow').setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.62, 0.62).setAlpha(0.4).setDepth(-5).setTint(this.worldDef.pal.glow);
      this.add.image(t.x, t.y + 8, 'torch').setOrigin(0.5, 1).setDepth(-5);
      const flame = this.add.image(t.x, t.y + 3, 'flame').setOrigin(0.5, 1).setDepth(-3);
      const pool = this.add.image(t.x, FLOOR - 2, 'glow').setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.5, 0.5).setAlpha(0.14).setDepth(-6).setTint(this.worldDef.pal.glow);
      this.tweens.add({
        targets: pool, alpha: 0.07, duration: 900 + Math.random() * 600, yoyo: true, repeat: -1,
      });
      this.tweens.add({
        targets: glow, alpha: 0.22, scale: 0.5, duration: 620 + Math.random() * 380, yoyo: true, repeat: -1,
      });
      this.tweens.add({
        targets: flame, scaleY: 1.22, scaleX: 0.9, duration: 220 + Math.random() * 170, yoyo: true, repeat: -1,
      });
      this.torchFlames.push(flame);
    }
  }

  /* ------------------------------------------------------------- wardens -- */

  createWarden(index, x, y) {
    const skin = index === 1 ? '_p2' : '';
    const sprite = this.physics.add.sprite(x, y, 'warden_idle' + skin).setOrigin(0.5, 1);
    sprite.body.setSize(8, 16);
    sprite.body.setOffset(2, 2);
    sprite.body.setAllowGravity(false);
    sprite.setCollideWorldBounds(true);
    sprite.setDepth(10);
    this.playerGroup.add(sprite);

    const staff = this.add.image(x + 7, y - 6, 'staff' + skin).setOrigin(0.5, 1).setDepth(9);
    const glow = this.add.image(x + 7, y - 27, 'glow_soft').setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.28).setAlpha(0.85).setTint(0x9ff0e0).setDepth(9);
    const shadow = this.add.image(x, y - 1, 'dot').setTint(0x000000)
      .setScale(5, 1.5).setAlpha(0.28).setDepth(8);

    const p = {
      index,
      skin,
      sprite,
      staff,
      glow,
      shadow,
      face: index === 0 ? 1 : -1,
      lives: BAL.player.startingLives,
      invuln: 0,
      shield: false,
      rapid: 0,
      twin: 0,
      boots: 0,
      weapon: null,
      weaponT: 0,
      sticky: 0,
      cooldown: 0,
      walk: 0,
      harpoons: [],
      downed: false,
      fireAnim: 0,
      isRemote: false,
      netInput: { dir: 0, fire: false },
      lastFire: false,
      spawnX: x,
    };
    this.players.push(p);
    return p;
  }

  /* ------------------------------------------------------------- bubbles -- */

  spawnBubble(x, y, size, typeKey, vx, vy) {
    const def = BUBBLE_TYPES[typeKey] || BUBBLE_TYPES.orb;
    const r = RADII[size];
    // never spawn inside the ceiling teeth, or the orb dies on frame one
    const sy = Phaser.Math.Clamp(y, CEIL + r + 9, H - 30);
    const spr = this.bubbleGroup.create(Phaser.Math.Clamp(x, 20, W - 20), sy, `${def.key}${size}`);
    const pad = Math.ceil(r * 0.45) + 4;
    spr.body.setCircle(r, spr.width / 2 - r, pad);
    spr.body.setAllowGravity(true);
    spr.body.setGravityY(BAL.physics.gravity * def.gravity);
    // elastic sideways, but each fall loses some lift so a plain bounce settles
    // well under the ceiling teeth
    spr.body.setBounce(BAL.physics.bounceX, BAL.physics.bounceY);
    // the vertical cap keeps a hard knock from flinging an orb clean out of
    // the hall; ordinary bounces stay low because of the bounce damping above
    spr.body.setMaxVelocity(BAL.physics.maxVelocityX, BAL.physics.maxVelocityY);
    const speed = def.speed * 0.9;
    const [pushXMin, pushXMax] = BAL.physics.spawnVelocityX;
    const [pushYMin, pushYMax] = BAL.physics.spawnVelocityY;
    // fresh orbs drop into the hall; only a bounce or a split sends them up
    spr.setVelocity(
      (vx != null ? vx : (Math.random() < 0.5 ? -1 : 1) * (pushXMin + Math.random() * (pushXMax - pushXMin))) * speed,
      (vy != null ? vy : pushYMin + Math.random() * (pushYMax - pushYMin)) * speed,
    );
    spr.setDepth(8);
    if (typeKey === 'wraith') spr.setAlpha(0.78);

    const shadow = this.add.image(spr.x, FLOOR - 1, 'dot').setTint(0x000000)
      .setScale(1.6 + r * 0.14, 0.5 + r * 0.04).setAlpha(0.2).setDepth(6);
    const shine = this.add.image(spr.x, spr.y, 'dot').setTint(0xffffff)
      .setAlpha(0.55).setScale(Math.max(1.2, r * 0.16)).setDepth(9);

    const b = {
      id: this.bubbleId++,
      x: spr.x,
      y: spr.y,
      size,
      typeKey: def.key,
      def,
      hp: def.hp,
      r,
      alive: true,
      sprite: spr,
      shadow,
      shine,
      wobble: Math.random() * 6.28,
    };
    spr.setData('bubble', b);
    if (this.frenzy) spr.setTint(0xffb0a0);
    this.bubbles.push(b);
    return b;
  }

  removeBubble(b) {
    b.alive = false;
    if (b.sprite && b.sprite.scene) b.sprite.destroy();
    if (b.shadow && b.shadow.scene) b.shadow.destroy();
    if (b.shine && b.shine.scene) b.shine.destroy();
    b.shadow = null;
    b.shine = null;
    const i = this.bubbles.indexOf(b);
    if (i >= 0) this.bubbles.splice(i, 1);
  }

  popBubble(b, hitX, hitY) {
    if (!b.alive) return;
    const def = b.def;

    if (b.hp > 1) {
      b.hp -= 1;
      b.sprite.setTintFill(0xfff4d6);
      this.time.delayedCall(70, () => {
        if (b.alive && b.sprite && b.sprite.scene) b.sprite.clearTint();
        if (this.frenzy && b.alive && b.sprite) b.sprite.setTint(0xffb0a0);
      });
      audio.sfx('hit');
      this.burst(b.sprite.x, b.sprite.y, 0xfff0b0, 5, 60);
      this.shake(60, 0.004);
      return;
    }

    const bx = b.sprite?.x ?? b.x;
    const by = b.sprite?.y ?? b.y;
    const pvx = b.sprite?.body?.velocity.x ?? 0;
    const pvy = b.sprite?.body?.velocity.y ?? 0;
    this.removeBubble(b);
    // a fat orb should feel fatter than a pip
    const heft = 0.55 + (b.r / RADII[0]) * 0.55;
    const color = this.bubbleColor(b);
    this.flash(bx, by, color);
    this.burst(bx, by, color, Math.round(6 + 8 * heft), 60 + 70 * heft);
    this.ring(hitX ?? b.x, hitY ?? b.y, color, heft);
    audio.sfx('pop', { size: b.size, combo: this.combo });

    this.comboTimer = BAL.scoring.comboWindow;
    this.combo = Math.min(BAL.scoring.comboMax, this.combo + 1);
    const mult = 1 + Math.max(0, this.combo - 1) * BAL.scoring.comboStep;
    const pts = Math.round(def.score * (MAX_ORB - b.size + 1) * mult);
    this.score += pts;
    this.floatText(b.x, b.y - 6, '+' + pts, this.combo > 2 ? COL.gold : COL.bone);
    if (this.combo === 4 || this.combo === 7 || this.combo === 10) {
      this.floatText(b.x, b.y - 20, `${this.combo}× CHAIN`, COL.gold);
    }
    this.shake(60 + 70 * heft, 0.002 + 0.003 * heft);

    // split: children burst upward and outward, never straight down at you
    if (b.size < MAX_ORB) {
      const drift = Phaser.Math.Clamp(pvx / 900, -0.45, 0.45);
      const spread = (def.spray ?? 1) * (0.55 + Math.random() * 0.25);
      // enough lift to reach the ceiling teeth from the upper half of the hall
      const speed = BAL.physics.splitSpeedMin + Math.random() * BAL.physics.splitSpeedRange;
      // siblings are born a shoulder apart, so they do not clip each other and
      // cancel the upward launch on the very first frame
      const off = RADII[b.size + 1] + 2;
      for (const dir of [-1, 1]) {
        const a = -Math.PI / 2 + drift + spread * dir;
        const child = this.spawnBubble(b.x + dir * off, b.y, b.size + 1, b.typeKey, Math.cos(a) * speed, 0);
        if (child) {
          // a clean upward kick, whatever the orb's own speed flavour is
          child.sprite.body.setVelocity(Math.cos(a) * speed, -BAL.physics.splitKick);
          child.sprite.setTintFill(0xffffff);
          this.time.delayedCall(90, () => {
            if (child.alive && child.sprite) child.sprite.clearTint();
            if (this.frenzy && child.alive && child.sprite) child.sprite.setTint(0xffb0a0);
          });
        }
      }
      audio.sfx('split');
    } else {
      // smallest orbs sometimes leave a gift
      if (Math.random() < def.drop + (this.combo > 5 ? BAL.pickups.dropLuckBonus : 0)) {
        this.dropPickup(b.x, b.y, def.key);
      }
    }

    this.checkClear();
  }

  /** An orb that meets the ceiling teeth: no split, no chain, just gone. */
  spikeBubble(b) {
    if (!b.alive) return;
    const bx = b.sprite?.x ?? b.x;
    const color = this.bubbleColor(b);
    const heft = 0.55 + (b.r / RADII[0]) * 0.55;
    this.removeBubble(b);
    this.flash(bx, CEIL + 2, color);
    this.burst(bx, CEIL + 3, color, Math.round(4 + 6 * heft), 48 + 44 * heft);
    this.burst(bx, CEIL + 1, 0xfff0c0, 5, 90);
    this.ring(bx, CEIL + 3, color, heft * 0.8);
    this.shake(40, 0.0018);
    audio.sfx('pop', { size: b.size, combo: 0 });
    const pts = BAL.physics.ceilingKillScore - b.size * BAL.physics.ceilingKillScorePerSize;
    this.score += pts;
    this.floatText(bx, CEIL + 12, '+' + pts, COL.gold);
    this.checkClear();
  }

  bubbleColor(b) {
    const map = {
      orb: 0x57d3b0, gilded: 0xf2c14e, thorn: 0x9ccf5e,
      wraith: 0xa98ce0, ember: 0xff8a4c, frost: 0x9fe8ff,
    };
    return map[b.typeKey] ?? 0xffffff;
  }

  updateBubbles(dt) {
    const t = this.time.now / 1000;
    for (const b of this.bubbles) {
      const body = b.sprite.body;
      if (!body) continue;

      // the crown spikes take anything that climbs into them
      if (this.phase === 'play' && body.top <= CEIL) {
        this.spikeBubble(b);
        continue;
      }

      if (b.def.homing && this.phase === 'play') {
        let target = null;
        let bd = 1e9;
        for (const p of this.players) {
          if (p.downed) continue;
          const d = Math.abs(p.sprite.x - b.sprite.x);
          if (d < bd) { bd = d; target = p; }
        }
        if (target) {
          const dir = Math.sign(target.sprite.x - b.sprite.x);
          body.velocity.x += dir * 24 * dt * 60 * 0.05;
        }
      }

      // Guaranteed floor hop. However slowly an orb arrives at the floor, the
      // bounce it leaves with must peak at least minHop pixels above the
      // ground, so it can never settle into a roller. Orbs that are still
      // falling are left alone, so they keep diving at the warden.
      const g = Math.max(120, 240 * b.def.gravity);
      const aboveFloor = Math.max(0, FLOOR - body.bottom);
      const rise = body.velocity.y < 0 ? (body.velocity.y * body.velocity.y) / (2 * g) : 0;
      if (aboveFloor < 10 && (body.blocked.down || (body.velocity.y < 0 && rise < BAL.physics.minHop))) {
        body.velocity.y = -Math.min(250, Math.sqrt(2 * g * (aboveFloor + BAL.physics.minHop)));
        if (Math.abs(body.velocity.x) < 30) {
          body.velocity.x += (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 24);
        }
      }
      if (Math.abs(body.velocity.x) < 14) {
        body.velocity.x += (Math.random() < 0.5 ? -1 : 1) * 22;
      }
      if (body.blocked.left && body.velocity.x < 0) body.velocity.x = Math.abs(body.velocity.x) * 0.7 + 18;
      if (body.blocked.right && body.velocity.x > 0) body.velocity.x = -Math.abs(body.velocity.x) * 0.7 - 18;

      if (b.typeKey === 'wraith') {
        b.sprite.y += Math.sin(t * 2 + b.wobble) * 0.12;
      }
      if (this.freezeT > 0) {
        // rime: every orb drags at a fraction of its speed
        b.iced = true;
        b.sprite.setTint(0xa6b8ff);
        const cap = b.slowCap || (b.slowCap = Math.max(46, body.velocity.length() * 0.4));
        const sp = body.velocity.length();
        if (sp > cap) body.velocity.scale(cap / sp);
      } else if (b.iced) {
        b.iced = false;
        b.slowCap = 0;
        b.sprite.clearTint();
        if (this.frenzy) b.sprite.setTint(b.def.key === 'wraith' ? 0xffc0ff : 0xffb0a0);
        const sp = body.velocity.length();
        if (sp > 0) body.velocity.scale(Phaser.Math.Clamp(240 / sp, 1, 2.1));
      }
      if (this.frenzy) {
        b.sprite.setTint(b.def.key === 'wraith' ? 0xffc0ff : 0xffb0a0);
        const sp = body.velocity.length();
        if (sp < 270) {
          body.velocity.normalize().scale(Math.min(270, sp + 24 * dt * 60 * 0.06));
        }
      }
      const stretch = Math.min(0.07, Math.abs(body.velocity.x) / 1700);
      b.sprite.setScale(1 + stretch, 1 - stretch);
      if (b.shadow) {
        const high = Phaser.Math.Clamp((FLOOR - b.sprite.y) / 220, 0, 1);
        b.shadow.setPosition(b.sprite.x, FLOOR - 1).setAlpha(0.2 * (1 - high * 0.7));
      }
      if (b.shine) {
        const a = t * 1.6 + b.wobble;
        b.shine.setPosition(
          b.sprite.x - Math.cos(a) * b.r * 0.34,
          b.sprite.y - Math.sin(a * 1.2) * b.r * 0.3 - b.r * 0.2,
        );
      }
      b.x = b.sprite.x;
      b.y = b.sprite.y;

      // fell out of the world somehow: quietly retire
      if (b.sprite.y > H + 40 || b.sprite.y < -80 || b.sprite.x < -40 || b.sprite.x > W + 40) {
        this.removeBubble(b);
        this.checkClear();
      }
    }
  }

  /* ------------------------------------------------------------ harpoons -- */

  fireHarpoon(p) {
    const HB = BAL.harpoon;
    const lim = p.twin > 0 ? HB.twinLimit : 1;
    if (p.cooldown > 0 || p.harpoons.length >= lim || p.downed) return;
    const kind = p.weapon && p.weaponT > 0 ? p.weapon : p.sticky > 0 ? 'sticky' : 'chain';
    // the anchor spends itself on the shot it pins
    if (kind === 'sticky') p.sticky = 0;
    const stats = HB[kind] ?? HB.default;
    p.cooldown = kind === 'chain' && p.rapid > 0 ? HB.default.rapidCooldown : stats.cooldown;
    p.fireAnim = 0.16;
    const hx = p.sprite.x + p.face * 6;
    const hy = p.sprite.y - HB.originAboveFeet;
    // nothing climbs past the ceiling teeth
    const max = Math.max(8, Math.min(stats.reach, hy - CEIL));
    // the plain chain is tuned by how long it takes to reach the ceiling
    const speed = kind === 'chain'
      ? max / Math.max(0.05, HB.default.timeToCeiling)
      : stats.speed;
    p.harpoons.push({
      owner: p, x: hx, baseY: hy, len: 0, max,
      state: 'out', hitCd: 0, kind, stickT: 0, speed,
    });
    audio.sfx('shoot');
  }

  updateHarpoons(dt) {
    for (const p of this.players) {
      for (let i = p.harpoons.length - 1; i >= 0; i--) {
        const h = p.harpoons[i];
        if (h.hitCd > 0) h.hitCd -= dt;

        if (h.state === 'stuck') {
          // the anchor bites the stone and holds the line taut
          h.stickT -= dt;
          h.len = h.max;
          if (h.stickT <= 0) h.state = 'back';
        } else if (h.state === 'out') {
          h.len = Math.min(h.max, h.len + (h.speed || 660) * dt);
        } else {
          h.len -= BAL.harpoon.returnSpeed * dt;
          if (h.len <= 0) {
            p.harpoons.splice(i, 1);
            continue;
          }
        }

        const tip = h.baseY - h.len;

        if (h.state === 'out') {
          // stop at stone
          const gx = Math.floor(h.x / 16);
          const gy = Math.floor(tip / 16);
          if (this.level.grid[gy]?.[gx]) {
            if (h.kind === 'sticky') {
              h.state = 'stuck';
              h.stickT = BAL.harpoon.sticky.holdSeconds;
              this.burst(h.x, tip, 0x7fe0b4, 8, 60);
              this.ring(h.x, tip, 0x7fe0b4, 0.7);
            } else {
              h.state = 'back';
              this.burst(h.x, tip, 0xd8cbb0, 4, 50);
            }
          }

          if (h.state === 'out' && h.len >= h.max) {
            if (h.kind === 'sticky') {
              h.state = 'stuck';
              h.stickT = BAL.harpoon.sticky.holdSeconds;
              this.burst(h.x, tip, 0x7fe0b4, 8, 60);
              this.ring(h.x, tip, 0x7fe0b4, 0.7);
            } else {
              h.state = 'back';
            }
          }
        }

        // the whole chain bites, not just the tip
        if (h.hitCd <= 0) {
          let best = null;
          for (const b of this.bubbles) {
            if (!b.alive) continue;
            // start just below the shoulder: a small orb resting at your feet
            // must still be reachable
            // the lance's head spreads as it climbs; the anchor line is fatter
            const reach = b.r + (h.kind === 'lance'
              ? BAL.harpoon.lance.spreadBase + BAL.harpoon.lance.spreadMax * Math.min(1, h.len / (h.max || 1))
              : h.kind === 'sticky' ? 3 : 0);
            const hit = segCircle(h.x, h.baseY + 16, h.x, tip, b.sprite.x, b.sprite.y, reach);
            if (hit && (!best || hit.t < best.t)) best = { ...hit, bubble: b };
          }
          if (best) {
            this.popBubble(best.bubble, best.x, best.y);
            if (h.kind === 'flail') {
              // the brazier head bursts, taking its neighbours with it
              for (const b of [...this.bubbles]) {
                if (!b.alive) continue;
                if (Phaser.Math.Distance.Between(best.x, best.y, b.sprite.x, b.sprite.y) < BAL.harpoon.flail.blastRadius) {
                  this.popBubble(b, b.sprite.x, b.sprite.y);
                }
              }
              this.burst(best.x, best.y, 0xff9a52, 16, 140);
              this.ring(best.x, best.y, 0xffb066, 2.4);
              this.shake(130, 0.006);
              h.hitCd = BAL.harpoon.flail.hitCooldown;
              h.state = 'back';
            } else if (h.kind === 'lance') {
              // the lance does not stop at the first orb
              h.hitCd = BAL.harpoon.lance.hitCooldown;
            } else {
              h.hitCd = BAL.harpoon.default.hitCooldown;
              h.state = 'back';
            }
          }
        }

        // catch a gift anywhere along the chain
        for (let k = this.pickups.length - 1; k >= 0; k--) {
          const pk = this.pickups[k];
          if (segCircle(h.x, h.baseY, h.x, tip, pk.x, pk.y, 8)) {
            this.collectPickup(pk, p);
            h.state = 'back';
            break;
          }
        }

        // the boss leans into the chain
        if (this.boss?.alive) {
          const bx = this.boss.sprite.x;
          const by = this.boss.sprite.y;
          const d = Math.abs(h.x - bx);
          if (d < 30 && Math.max(tip, by - 30) < Math.min(h.baseY, by + 24)) {
            this.damageBoss(1, h.x, by + 20);
            h.state = 'back';
          }
        }

        h.tip = tip;
      }
    }
    this.drawChains();
  }

  drawChains() {
    const g = this.chainGfx;
    g.clear();
    for (const p of this.players) {
      for (const h of p.harpoons) {
        const top = h.baseY - h.len;
        const lance = h.kind === 'lance';
        const flail = h.kind === 'flail';
        const sticky = h.kind === 'sticky';
        const stuck = h.state === 'stuck';
        // a pinned anchor throws a thin ward column around itself
        if (stuck) {
          const pulse = 0.16 + 0.09 * Math.sin(this.time.now / 130);
          g.fillStyle(0x7fe0b4, pulse);
          g.fillRect(Math.round(h.x) - 5, Math.round(top), 10, Math.round(h.baseY - top));
          g.fillStyle(0xd8fff0, pulse + 0.14);
          g.fillRect(Math.round(h.x) - 6, Math.round(top), 1, Math.round(h.baseY - top));
          g.fillRect(Math.round(h.x) + 5, Math.round(top), 1, Math.round(h.baseY - top));
        }
        let n = 0;
        for (let y = h.baseY; y > top; y -= 4.5) {
          if (lance) {
            // the lance spreads into a cone as it climbs
            const k = Math.min(1, (h.baseY - y) / (h.max || 1));
            const wide = 1 + Math.round(k * 7);
            g.fillStyle(n % 2 === 0 ? 0xdcf6ff : 0x79c2dc, 0.95);
            g.fillRect(Math.round(h.x - wide / 2), Math.round(y), wide, 3);
          } else {
            const wide = flail ? (n % 2 === 0 ? 4 : 2)
              : sticky ? (n % 2 === 0 ? 3 : 2)
                : (n % 2 === 0 ? 3 : 1);
            g.fillStyle(flail
              ? (n % 2 === 0 ? 0xe08a45 : 0x8a4a22)
              : sticky
                ? (n % 2 === 0 ? 0x7fe0b4 : 0x3f7f6a)
                : (n % 2 === 0 ? 0xd9a548 : 0x8a6630), 1);
            g.fillRect(Math.round(h.x - wide / 2), Math.round(y), wide, 3);
          }
          n++;
        }
        if (sticky) {
          // a three-pronged anchor head instead of a spear
          g.fillStyle(0x14101f, 1);
          g.fillRect(Math.round(h.x) - 4, Math.round(top) - 4, 9, 6);
          g.fillStyle(0x7fe0b4, 1);
          g.fillRect(Math.round(h.x) - 3, Math.round(top) - 3, 7, 4);
          g.fillRect(Math.round(h.x) - 4, Math.round(top) + 1, 2, 2);
          g.fillRect(Math.round(h.x) + 3, Math.round(top) + 1, 2, 2);
          g.fillStyle(0xd8fff0, 1);
          g.fillRect(Math.round(h.x) - 1, Math.round(top) - 2, 3, 2);
        } else if (flail) {
          // burning brazier head
          g.fillStyle(0x2a2230, 1);
          g.fillRect(Math.round(h.x) - 4, Math.round(top) - 3, 9, 7);
          g.fillStyle(0xff9a52, 1);
          g.fillRect(Math.round(h.x) - 3, Math.round(top) - 2, 7, 5);
          g.fillStyle(0xffe0a0, 1);
          g.fillRect(Math.round(h.x) - 1, Math.round(top) - 1, 3, 3);
        } else if (lance) {
          g.fillStyle(0x2a2230, 1);
          g.fillRect(Math.round(h.x) - 4, Math.round(top) - 3, 9, 6);
          g.fillStyle(0xdcf6ff, 1);
          g.fillRect(Math.round(h.x) - 3, Math.round(top) - 2, 7, 4);
          g.fillStyle(0x9fe8ff, 0.55);
          g.fillRect(Math.round(h.x) - 5, Math.round(top) - 4, 11, 1);
          g.fillRect(Math.round(h.x) - 5, Math.round(top) + 3, 11, 1);
        } else {
          g.fillStyle(0x2a2230, 1);
          g.fillRect(Math.round(h.x) - 3, Math.round(top) - 2, 7, 5);
          g.fillStyle(0xe8dfc8, 1);
          g.fillRect(Math.round(h.x) - 2, Math.round(top) - 1, 4, 3);
          g.fillStyle(0x9ff0e0, 1);
          g.fillRect(Math.round(h.x) - 1, Math.round(top), 2, 1);
        }
      }
    }
  }

  /* ------------------------------------------------------------- pickups -- */

  dropPickup(x, y, fromType) {
    let key;
    const roll = Math.random();
    if (fromType === 'gilded' && roll < 0.42) key = 'coin';
    else if (roll < 0.13) key = 'rapid';
    else if (roll < 0.25) key = 'double';
    else if (roll < 0.35) key = 'boots';
    else if (roll < 0.46) key = 'shield';
    else if (roll < 0.56) key = 'heart';
    else if (roll < 0.62) key = 'rimewand';
    else if (roll < 0.68) key = 'flail';
    else if (roll < 0.76) key = 'sticky';
    else if (roll < 0.85) key = 'hoarfrost';
    else if (roll < 0.92) key = 'sands';
    else key = 'coin';

    const spr = this.physics.add.image(Phaser.Math.Clamp(x, 20, W - 20), Math.min(y, H - 30), PICKUP_TEX[key]);
    spr.body.setAllowGravity(false);
    spr.setImmovable(true);
    spr.setDepth(7);
    spr.setBounce(0.6);
    const glow = this.add.image(spr.x, spr.y, 'glow_soft').setBlendMode(Phaser.BlendModes.ADD)
      .setTint(PICKUPS[key].color).setScale(0.3).setAlpha(0.5).setDepth(6);
    this.pickupGroup.add(spr);

    this.burst(spr.x, spr.y, PICKUPS[key].color, 7, 46);
    const pk = { id: this.pickupId++, key, sprite: spr, glow, x: spr.x, y: spr.y, life: BAL.pickups.groundLifetime };
    this.pickups.push(pk);
    this.tweens.add({ targets: [spr, glow], y: '-=3', duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return pk;
  }

  updatePickups(dt) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      pk.x = pk.sprite.x;
      pk.y = pk.sprite.y;
      pk.glow.setPosition(pk.sprite.x, pk.sprite.y + 2);
      if (pk.life < 4) {
        pk.sprite.setAlpha(Math.floor(pk.life * 6) % 2 === 0 ? 0.35 : 1);
      }
      if (pk.life <= 0) this.removePickup(pk);
    }
  }

  removePickup(pk) {
    const i = this.pickups.indexOf(pk);
    if (i >= 0) this.pickups.splice(i, 1);
    pk.sprite.destroy();
    pk.glow.destroy();
  }

  collectPickup(pk, player) {
    if (!pk.sprite.scene) return;
    const color = PICKUPS[pk.key].color;
    this.removePickup(pk);
    audio.sfx('pickup');
    this.burst(pk.x, pk.y, color, 12, 90);
    this.floatText(pk.x, pk.y - 10, PICKUPS[pk.key].name, color);

    if (pk.key === 'coin') {
      this.score += BAL.scoring.coinScore;
    } else if (pk.key === 'heart') {
      player.lives = Math.min(BAL.player.maxLives, player.lives + 1);
    } else if (pk.key === 'shield') {
      player.shield = true;
    } else if (pk.key === 'rapid') {
      player.rapid = BAL.pickups.rapidSeconds;
    } else if (pk.key === 'double') {
      player.twin = BAL.pickups.twinSeconds;
    } else if (pk.key === 'boots') {
      player.boots = BAL.pickups.bootsSeconds;
    } else if (pk.key === 'rimewand') {
      player.weapon = 'lance';
      player.weaponT = BAL.pickups.rimewandSeconds;
    } else if (pk.key === 'flail') {
      player.weapon = 'flail';
      player.weaponT = BAL.pickups.flailSeconds;
    } else if (pk.key === 'sticky') {
      player.sticky = BAL.pickups.anchorSeconds;
    } else if (pk.key === 'hoarfrost') {
      this.freezeT = BAL.pickups.frostSeconds;
      this.cameras.main.flash(180, 150, 190, 255);
      this.floatText(240, 74, 'THE HALL GOES COLD', 0xa6b8ff);
    } else if (pk.key === 'sands') {
      this.elapsed = Math.max(0, this.elapsed - BAL.pickups.sandsRewindSeconds);
      this.floatText(pk.x, pk.y - 24, `${BAL.pickups.sandsRewindSeconds}S REWOUND`, 0xd9c48a);
    }
    this.netEvents.push({ k: 'pickup', x: pk.x, y: pk.y, c: color });
  }

  onPickupOverlap(playerSprite, pickupSprite) {
    const p = this.players.find((pl) => pl.sprite === playerSprite);
    const pk = this.pickups.find((x) => x.sprite === pickupSprite);
    if (p && pk && !p.downed) this.collectPickup(pk, p);
  }

  /* ------------------------------------------------------------- players -- */

  setupInput() {
    this.keyMap = this.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S,SPACE,P,M,ESC,ENTER,R,N');
    this.input.keyboard.on('keydown-P', () => this.togglePause());
    this.input.keyboard.on('keydown-ESC', () => {
      if (this.phase === 'paused') this.togglePause();
      else if (this.phase === 'play') this.togglePause();
      else if (this.phase === 'clear' || this.phase === 'fail') this.quit();
    });
    this.input.keyboard.on('keydown-M', () => {
      save.setSetting('muted', !save.settings.muted);
      audio.setMuted(save.settings.muted);
    });

    if (this.sys.game.device.input.touch) this.createTouchControls();

    if (this.netRole === 'host') {
      this.onNet('msg:input', (msg) => {
        const p = this.players[1];
        if (!p) return;
        p.isRemote = true;
        p.netInput.dir = msg.d === 0 ? 0 : msg.d > 0 ? 1 : -1;
        p.netInput.fire = !!msg.f;
        if (msg.d) p.face = msg.d > 0 ? 1 : -1;
      });
      this.onNet('disconnected', () => {
        this.showBanner('YOUR PARTNER FELL OUT OF THE WORLD', COL.rust, 4000);
        const guest = this.players[1];
        if (guest) {
          guest.netInput.dir = 0;
          guest.netInput.fire = false;
        }
      });
    }
  }

  createTouchControls() {
    this.input.addPointer(2);
    const mk = (x, label, wide) => {
      const w = wide || 54;
      const c = this.add.container(x, 238).setDepth(40).setAlpha(0.42);
      const g = this.add.graphics();
      g.fillStyle(0x0a0710, 0.72);
      g.fillRect(-w / 2, -17, w, 34);
      g.lineStyle(1, 0x9a8a76, 0.85);
      g.strokeRect(-w / 2, -17, w, 34);
      g.lineStyle(1, 0x000000, 0.5);
      g.strokeRect(-w / 2 + 1, -16, w - 2, 32);
      const t = new PixelText(this, 0, -11, label, { align: 'center', color: COL.bone });
      c.add([g, t]);
      const zone = this.add.zone(x - w / 2, 221, w, 34)
        .setOrigin(0, 0)
        .setDepth(41)
        .setInteractive({ useHandCursor: true });
      return { visual: c, zone };
    };
    const state = { dir: 0, fire: false };
    const left = mk(38, '◀');
    const right = mk(98, '▶');
    const fire = mk(430, 'FIRE', 62);
    const press = (btn, on, off) => {
      btn.zone.on('pointerdown', () => { btn.visual.setAlpha(0.8); on(); });
      btn.zone.on('pointerup', () => { btn.visual.setAlpha(0.42); off(); });
      btn.zone.on('pointerout', () => { btn.visual.setAlpha(0.42); off(); });
    };
    press(left, () => { state.dir = -1; }, () => { if (state.dir === -1) state.dir = 0; });
    press(right, () => { state.dir = 1; }, () => { if (state.dir === 1) state.dir = 0; });
    press(fire, () => { state.fire = true; }, () => { state.fire = false; });
    this.touch = state;
    this.touchButtons = [left, right, fire];
  }

  readInput(p, dt) {
    if (p.isRemote) return p.netInput;

    const k = this.keyMap;
    let dir = 0;
    let fire = false;
    if (this.mode === 'local') {
      if (p.index === 0) {
        dir = (k.A.isDown ? -1 : 0) + (k.D.isDown ? 1 : 0);
        fire = k.W.isDown || k.SPACE.isDown;
      } else {
        dir = (k.LEFT.isDown ? -1 : 0) + (k.RIGHT.isDown ? 1 : 0);
        fire = k.UP.isDown;
      }
    } else {
      dir = ((k.A.isDown || k.LEFT.isDown) ? -1 : 0) + ((k.D.isDown || k.RIGHT.isDown) ? 1 : 0);
      fire = k.SPACE.isDown || k.W.isDown || k.UP.isDown;
      if (this.touch) {
        if (this.touch.dir) dir = this.touch.dir;
        fire = fire || this.touch.fire;
      }
    }
    return { dir, fire };
  }

  updatePlayers(dt) {
    for (const p of this.players) {
      if (p.downed) continue;
      const input = this.readInput(p, dt);
      const speed = BAL.player.moveSpeed * (p.boots > 0 ? BAL.player.bootsSpeedMultiplier : 1);
      const body = p.sprite.body;
      const target = input.dir * speed;
      body.setVelocityX(Phaser.Math.Linear(body.velocity.x, target, Math.min(1, dt * 16)));
      if (input.dir !== 0) p.face = input.dir > 0 ? 1 : -1;

      if (input.dir !== 0) {
        p.walk += dt;
        const frame = Math.floor(p.walk / 0.11) % 2;
        p.sprite.setTexture((frame ? 'warden_walk0' : 'warden_walk1') + p.skin);
      } else {
        p.walk = 0;
        p.sprite.setTexture('warden_idle' + p.skin);
      }
      p.sprite.setFlipX(p.face < 0);

      if (input.fire) this.fireHarpoon(p);

      p.cooldown = Math.max(0, p.cooldown - dt);
      p.invuln = Math.max(0, p.invuln - dt);
      p.rapid = Math.max(0, p.rapid - dt);
      p.twin = Math.max(0, p.twin - dt);
      p.sticky = Math.max(0, p.sticky - dt);
      p.boots = Math.max(0, p.boots - dt);
      if (p.weaponT > 0) {
        p.weaponT = Math.max(0, p.weaponT - dt);
        if (p.weaponT === 0) p.weapon = null;
      }
      p.fireAnim = Math.max(0, p.fireAnim - dt);

      p.sprite.setAlpha(p.invuln > 0 ? (Math.floor(p.invuln * 12) % 2 ? 0.35 : 1) : 1);
      p.staff.setAlpha(p.invuln > 0 ? 0.6 : 1);

      // the staff leans into the shot
      const lean = p.fireAnim > 0 ? -8 : (input.dir !== 0 ? -5 : 0);
      const sx = p.sprite.x + p.face * 7;
      const sy = p.sprite.y - 6 + (input.dir !== 0 ? Math.sin(p.walk * 18) * 0.7 : 0);
      p.staff.setPosition(sx, sy).setFlipX(p.face < 0).setAngle(p.face * lean);
      p.glow.setPosition(sx + p.face * 1, sy - 21).setAlpha(0.55 + Math.sin(this.time.now / 220) * 0.12);
      p.shadow.setPosition(p.sprite.x, p.sprite.y - 1);
    }

    // players can share a floor tile without shoving each other
    if (this.players.length === 2) {
      const [a, b] = this.players;
      if (!a.downed && !b.downed && Math.abs(a.sprite.x - b.sprite.x) < 10) {
        const dir = a.sprite.x <= b.sprite.x ? -1 : 1;
        a.sprite.x += dir * 0.6;
        b.sprite.x -= dir * 0.6;
      }
    }
  }

  onOrbTouch(playerSprite, bubbleSprite) {
    const p = this.players.find((pl) => pl.sprite === playerSprite);
    const b = bubbleSprite.getData('bubble');
    if (!p || !b || p.downed || p.invuln > 0) return;
    this.hurtPlayer(p, b);
  }

  hurtPlayer(p, b) {
    if (p.invuln > 0 || p.downed) return;
    if (p.shield) {
      p.shield = false;
      p.invuln = BAL.player.shieldInvulnerability;
      audio.sfx('shield');
      this.burst(p.sprite.x, p.sprite.y - 10, 0xb79ce8, 16, 120);
      this.floatText(p.sprite.x, p.sprite.y - 30, 'WARD HELD', 0xb79ce8);
      this.netEvents.push({ k: 'ward', x: p.sprite.x, y: p.sprite.y - 10 });
      return;
    }

    p.lives -= 1;
    this.deaths += 1;
    this.combo = 0;
    this.comboTimer = 0;
    audio.sfx('hurt');
    this.cameras.main.flash(180, 120, 20, 30);
    this.shake(280, 0.012);
    this.burst(p.sprite.x, p.sprite.y - 10, 0xe8615a, 20, 140);
    this.netEvents.push({ k: 'hurt', x: p.sprite.x, y: p.sprite.y });
    p.invuln = BAL.player.hurtInvulnerability;
    p.sprite.setAlpha(1);

    if (b?.sprite?.body) {
      const away = Math.sign(p.sprite.x - b.sprite.x) || 1;
      b.sprite.body.velocity.x = away * 130;
      b.sprite.body.velocity.y = -120;
    }

    if (p.lives <= 0) {
      p.downed = true;
      p.downedAt = Phaser.Math.Clamp(p.sprite.x, 24, W - 24);
      p.reviveT = 0;
      p.sprite.setVisible(false);
      p.staff.setVisible(false);
      p.glow.setVisible(false);
      p.shadow?.setVisible(false);
      for (const h of p.harpoons) h.len = 0;
      p.harpoons = [];
      this.burst(p.sprite.x, p.sprite.y - 10, 0xe8615a, 26, 160);
      this.floatText(p.sprite.x, p.sprite.y - 34, `${p.index === 0 ? 'WARDEN' : 'WANDERER'} FALLEN`, COL.rust);
      if (this.players.every((pl) => pl.downed)) this.finish(false);
    } else {
      p.sprite.setPosition(Phaser.Math.Clamp(p.spawnX, 20, W - 20), FLOOR);
      p.staff.setPosition(p.sprite.x + 7, FLOOR - 6);
      p.shadow?.setVisible(true).setPosition(p.sprite.x, FLOOR - 1);
    }
  }

  /* --------------------------------------------------------------- boss -- */

  createBoss() {
    const def = this.worldDef.boss;
    const sprite = this.physics.add.sprite(240, 92, 'boss' + this.level.world).setDepth(9);
    sprite.body.setAllowGravity(false);
    sprite.body.setImmovable(true);
    sprite.body.setSize(44, 44).setOffset(20, 18);
    const aura = this.add.image(240, 92, 'glow').setBlendMode(Phaser.BlendModes.ADD)
      .setTint(def.tint).setScale(1.1).setAlpha(0.45).setDepth(7);
    const motes = [];
    for (let i = 0; i < 4; i++) {
      motes.push(this.add.image(240, 92, 'dot').setTint(def.tint).setScale(1.7)
        .setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.8).setDepth(8));
    }
    const hp = Math.max(8, Math.round(def.hp * 0.85));
    this.boss = {
      hp, max: hp, sprite, aura, motes, alive: true, t: 0,
      spawnCD: 4.2, attackCD: 5.2, hurtCD: 0, phase: 1, name: def.name,
      ax: 240, ay: 92, blinkCd: 3.4,
    };
    audio.sfx('boss');
    this.floatText(240, 52, def.taunt, def.tint);
    this.netEvents.push({ k: 'boss', x: 240, y: 92, c: def.tint });
  }

  damageBoss(amount, x, y) {
    const boss = this.boss;
    if (!boss?.alive || boss.hurtCD > 0) return;
    boss.hp -= amount;
    boss.hurtCD = 0.16;
    boss.sprite.setTintFill(0xffffff);
    this.time.delayedCall(80, () => {
      if (boss.alive && boss.sprite.scene) boss.sprite.clearTint();
    });
    audio.sfx('hit');
    this.burst(x, y, this.worldDef.boss.tint, 12, 120);
    this.shake(120, 0.006);
    const ratio = boss.hp / boss.max;
    if (boss.phase === 1 && ratio <= 0.5) {
      boss.phase = 2;
      boss.spawnCD = 1.2;
      boss.attackCD = 1.6;
      this.cameras.main.flash(220, 180, 60, 40);
      this.floatText(240, 60, 'THE WARDEN RAGES', 0xffb06b);
      audio.sfx('boss');
    }
    if (boss.hp <= 0) this.killBoss();
    this.checkClear();
  }

  killBoss() {
    const boss = this.boss;
    boss.alive = false;
    const { x, y } = boss.sprite;
    boss.sprite.destroy();
    boss.aura.destroy();
    boss.motes?.forEach((m) => m.destroy());
    for (let i = 0; i < 8; i++) {
      this.time.delayedCall(i * 90, () => {
        const px = x + (Math.random() - 0.5) * 90;
        const py = y + (Math.random() - 0.5) * 70;
        this.burst(px, py, i % 2 ? 0xffd08a : this.worldDef.boss.tint, 14, 150);
        this.shake(120, 0.008);
        audio.sfx('boom');
      });
    }
    this.cameras.main.flash(360, 255, 200, 140);
    this.boss = null;
    if (this.endless) audio.playMusic(this.worldDef.key);
    this.score += BAL.scoring.bossScore;
    this.floatText(240, 120, 'THE WARDEN FALLS', COL.gold);
    this.netEvents.push({ k: 'bossdown', x, y });
  }

  updateBoss(dt) {
    const boss = this.boss;
    if (!boss?.alive) return;
    boss.t += dt;
    boss.hurtCD = Math.max(0, boss.hurtCD - dt);
    boss.blinkCd -= dt;
    const speed = boss.phase === 2 ? 1.6 : 1;
    const world = this.level.world;
    const target = this.players.find((p) => !p.downed) || this.players[0];

    let nx;
    let ny;
    if (world === 1) {
      // Mycelial Matron: slow, wide, low arcs that sweep the floor
      nx = 240 + Math.sin(boss.t * 0.5 * speed) * 176;
      ny = 116 + Math.sin(boss.t * 0.85 * speed) * 20;
    } else if (world === 2) {
      // Hollow King: blinks between anchors, then hovers and rings you
      if (boss.blinkCd <= 0) {
        boss.blinkCd = boss.phase === 2 ? 2.1 : 3.3;
        const spots = [96, 200, 280, 384].filter((a) => Math.abs(a - boss.ax) > 70);
        const ax = spots[Math.floor(Math.random() * spots.length)] ?? 240;
        this.burst(boss.ax, boss.ay, this.worldDef.boss.tint, 12, 110);
        boss.ax = ax;
        boss.ay = 76 + Math.random() * 34;
        this.burst(boss.ax, boss.ay, this.worldDef.boss.tint, 12, 110);
        audio.sfx('split');
      }
      nx = boss.ax + Math.sin(boss.t * 1.7) * 20;
      ny = boss.ay + Math.sin(boss.t * 2.3) * 8;
    } else if (world === 3) {
      // Forge Tyrant: hunts you along the hall, low and fast
      const chase = target ? target.sprite.x : 240;
      boss.ax = Phaser.Math.Linear(boss.ax, Phaser.Math.Clamp(chase, 72, 408), Math.min(1, dt * 1.1 * speed));
      nx = boss.ax;
      ny = 120 + Math.sin(boss.t * 2.4 * speed) * 12;
    } else if (world === 4) {
      // Winter's Crown: high, slow, untouchable-feeling drift
      nx = 240 + Math.sin(boss.t * 0.42 * speed) * 142;
      ny = 72 + Math.sin(boss.t * 0.8 * speed) * 14;
    } else {
      // Cinder Warden: the steady sweep
      nx = 240 + Math.sin(boss.t * 0.75 * speed) * 150;
      ny = 88 + Math.sin(boss.t * 1.35 * speed) * 16;
    }
    boss.sprite.setPosition(nx, ny);
    boss.aura.setPosition(nx, ny).setAlpha(0.32 + Math.sin(boss.t * 3) * 0.1);
    boss.motes?.forEach((m, i) => {
      const a = boss.t * 1.7 + (i * Math.PI) / 2;
      m.setPosition(nx + Math.cos(a) * 36, ny + Math.sin(a) * 24)
        .setAlpha(0.5 + Math.sin(boss.t * 5 + i) * 0.25);
    });

    boss.spawnCD -= dt;
    boss.attackCD -= dt;

    if (boss.spawnCD <= 0) {
      boss.spawnCD = boss.phase === 2 ? 3.2 : 4.4;
      const types = world >= 4 ? ['frost', 'wraith'] : world === 3 ? ['ember', 'thorn'] : world === 2 ? ['wraith', 'gilded'] : world === 1 ? ['thorn', 'orb'] : ['orb', 'gilded'];
      const gap = world === 1 ? 30 : 18;
      for (const dx of [-gap, gap]) {
        const t = types[Math.floor(Math.random() * types.length)];
        this.spawnBubble(nx + dx, ny + 26, 2, t, dx * 4, 40 + Math.random() * 40);
      }
      this.burst(nx, ny + 26, this.worldDef.boss.tint, 8, 80);
    }

    if (boss.attackCD <= 0) {
      boss.attackCD = boss.phase === 2 ? 3.2 : 4.6;
      if (target) {
        this.bossAttack(world, nx, ny, target);
        audio.sfx('shoot');
      }
    }

    // brushing against the warden hurts
    for (const p of this.players) {
      if (p.downed) continue;
      if (Math.abs(p.sprite.x - nx) < 34 && Math.abs(p.sprite.y - 12 - ny) < 34 && p.invuln <= 0) {
        this.hurtPlayer(p, null);
      }
    }
  }

  /** Each warden throws its own signature volley. */
  bossAttack(world, nx, ny, target) {
    const aim = Math.atan2(target.sprite.y - ny, target.sprite.x - nx);
    if (world === 2) {
      // a ring of gilded bone
      for (let i = 0; i < 6; i++) {
        const a = aim + (i / 6) * Math.PI * 2;
        this.spawnBubble(nx, ny + 20, 2, 'gilded', Math.cos(a) * 82, Math.sin(a) * 82);
      }
    } else if (world === 3) {
      // tight, fast ember stream
      for (let i = -1; i <= 1; i++) {
        const a = aim + i * 0.16;
        this.spawnBubble(nx, ny + 24, 2, 'ember', Math.cos(a) * 150, Math.sin(a) * 150);
      }
    } else if (world === 1) {
      // wide, slow bramble fan
      for (let i = -2; i <= 2; i++) {
        const a = aim + i * 0.24;
        this.spawnBubble(nx, ny + 24, 2, 'thorn', Math.cos(a) * 78, Math.sin(a) * 78);
      }
    } else if (world === 4) {
      // rime spread, with a wraith to chase you out of cover
      for (let i = -2; i <= 2; i++) {
        const a = aim + i * 0.2;
        this.spawnBubble(nx, ny + 24, 2, 'frost', Math.cos(a) * 70, Math.sin(a) * 70);
      }
      this.spawnBubble(nx, ny + 20, 1, 'wraith', Math.cos(aim) * 90, Math.sin(aim) * 90);
    } else {
      // the Cinder Warden's plain three-way
      for (let i = -1; i <= 1; i++) {
        const a = aim + i * 0.28;
        this.spawnBubble(nx, ny + 24, 2, 'orb', Math.cos(a) * 90, Math.sin(a) * 90);
      }
    }
  }

  /* -------------------------------------------------------------- waves -- */

  updateWaves(dt) {
    for (let i = this.pendingWaves.length - 1; i >= 0; i--) {
      const w = this.pendingWaves[i];
      if (this.elapsed >= w.t) {
        this.spawnBubble(w.x, w.y, w.size, w.type);
        this.burst(w.x, w.y, 0x8fd8f0, 8, 60);
        this.pendingWaves.splice(i, 1);
      }
    }
    if (this.frenzy && this.phase === 'play') {
      this.frenzySpawn = (this.frenzySpawn ?? 10) - dt;
      if (this.frenzySpawn <= 0) {
        this.frenzySpawn = BAL.frenzy.spawnInterval;
        const types = ['orb', 'thorn', 'ember', 'wraith'];
        const t = types[Math.floor(Math.random() * types.length)];
        this.spawnBubble(40 + Math.random() * (W - 80), 40, 1, t);
        this.floatText(W / 2, 40, 'A NEW ORB STIRS', COL.rust);
      }
    }
  }

  triggerFrenzy() {
    if (this.frenzy) return;
    this.frenzy = true;
    this.frenzySpawn = BAL.frenzy.firstSpawnDelay;
    audio.sfx('boss');
    this.cameras.main.flash(240, 160, 30, 20);
    this.showBanner('THE ORBS ARE ANGRY', COL.rust, 2200);
    for (const b of this.bubbles) {
      if (b.sprite?.body) {
        b.sprite.body.velocity.scale(BAL.frenzy.orbSpeedMultiplier);
        b.sprite.setTint(0xffb0a0);
      }
    }
    this.netEvents.push({ k: 'frenzy' });
  }

  /* --------------------------------------------------------- stage flow -- */

  showIntro() {
    const def = this.level;
    this.phase = 'intro';
    const c = this.add.container(0, 0).setDepth(50);
    const shade = this.add.rectangle(240, 128, W, H, 0x07050c, 0.58);
    const card = panel(this, 92, 98, 296, 104, { accent: this.worldDef.pal.accent });
    const rom = this.endless ? 'ENDLESS' : `${this.worldDef.roman} · ${this.stageIndex + 1}`;
    c.add([shade, card]);
    c.add(banner(this, 240, 76, 152, rom, { h: 18, color: this.worldDef.pal.prop ?? COL.gold, body: 0x2a1620 }));
    c.add(text(this, 240, 108, this.endless ? 'THE UNENDING TIDE' : def.name, {
      align: 'center', color: COL.bone, scale: 2,
    }));
    c.add(divider(this, 128, 130, 224, 0x6a5a70));
    c.add(text(this, 240, 138, this.endless
      ? 'SURVIVE AS LONG AS YOU CAN'
      : def.boss ? 'A WARDEN GUARDS THIS HALL' : `${def.bubbles.length} ORBS · PAR ${def.par}S`, {
      align: 'center', color: this.endless || def.boss ? COL.rust : COL.dim, scale: 1,
    }));
    c.add(text(this, 240, 152, this.mode === 'local' ? 'TWO WARDENS DESCEND' : '', {
      align: 'center', color: COL.cool, scale: 1,
    }));
    if (this.stageIndex === 0) {
      c.add(text(this, 240, 172, 'A D MOVE  ·  SPACE LOOSES THE CHAIN', {
        align: 'center', color: 0x8a7a92, scale: 1,
      }));
    } else {
      const best = save.best(this.stageIndex);
      if (best > 0) {
        c.add(text(this, 240, 172, `BEST ${num(best)}`, { align: 'center', color: 0x8a7a92, scale: 1 }));
      }
    }

    c.setAlpha(0);
    let begun = false;
    const begin = () => {
      if (begun) return;
      begun = true;
      this.input.keyboard.off('keydown', begin);
      this.tweens.killTweensOf(c);
      c.destroy();
      this.phase = 'play';
      this.physics.resume();
      this.startElapsed = true;
      if (this.level.boss) audio.playMusic('boss');
      else audio.playMusic(this.worldDef.key);
      if (this.endless) this.startEndlessWave();
      if (this.stageIndex === 0 && !this.endless && !this.isNet) {
        const hint = text(this, 240, 206, this.mode === 'local' ? 'A D HOOK  ·  ARROWS HOOK' : 'A D MOVE  ·  SPACE HOOK', {
          align: 'center', color: COL.bone, scale: 1,
        }).setDepth(29).setAlpha(0);
        this.tweens.add({
          targets: hint, alpha: 0.8, duration: 700, hold: 3200, yoyo: true, onComplete: () => hint.destroy(),
        });
      }
    };
    // veterans don't have to sit through the card every restart
    this.input.keyboard.on('keydown', begin);
    const introHitZone = this.add.zone(0, 0, W, H)
      .setOrigin(0, 0)
      .setDepth(51)
      .setInteractive({ useHandCursor: true });
    introHitZone.once('pointerdown', begin);
    c.once('destroy', () => introHitZone.destroy());
    this.tweens.add({
      targets: c, alpha: 1, duration: 250, yoyo: true, hold: 1150, onComplete: begin,
    });
  }

  showBanner(msg, color, ms = 1800) {
    const t = text(this, 240, 60, msg, { align: 'center', color, scale: 1 });
    t.setDepth(60).setAlpha(0);
    this.tweens.add({
      targets: t, alpha: 1, y: 56, duration: 200, yoyo: true, hold: ms / 2,
      onComplete: () => t.destroy(),
    });
  }

  updateFrenzy() {
    // a little breathing room before the orbs get angry
    if (this.endless) return;
    if (!this.level.boss && !this.frenzy && this.elapsed >= this.level.frenzy + BAL.frenzy.graceAfterPar) this.triggerFrenzy();
  }

  checkClear() {
    if (this.phase !== 'play') return;
    if (this.bubbles.length > 0) return;
    if (this.pendingWaves.length > 0) return;
    if (this.boss?.alive) return;

    if (this.endless) {
      this.phase = 'clearing';
      this.score += BAL.scoring.waveBonusBase + this.wave * BAL.scoring.waveBonusPerWave;
      this.floatText(240, 74, `WAVE ${this.wave} CLEARED`, COL.gold);
      this.time.delayedCall(1100, () => {
        if (this.phase !== 'clearing') return;
        this.phase = 'play';
        this.startEndlessWave();
        const drops = this.wave % 5 === 0 ? 2 : this.wave % 2 === 1 ? 1 : 0;
        for (let i = 0; i < drops; i += 1) {
          this.dropPickup(240 + (i ? 70 : -70), 190);
        }
      });
      return;
    }

    this.phase = 'clearing';
    this.time.delayedCall(650, () => this.finish(true));
  }

  /* -------------------------------------------------------------- endless -- */

  startEndlessWave() {
    if (!this.endless) return;
    this.wave += 1;
    const w = this.wave;
    const bossWave = w % 5 === 0;
    // a warden already counts as company, so send fewer orbs with it
    const count = bossWave
      ? Math.min(6, 2 + Math.floor(w / 5))
      : Math.min(15, 3 + Math.floor(w * 1.15));
    const pool = ['orb', 'orb', 'thorn', 'gilded'];
    if (w >= 2) pool.push('wraith');
    if (w >= 4) pool.push('ember');
    if (w >= 6) pool.push('frost');
    // every fourth tide carries a single breed in force
    const surges = ['gilded', 'frost', 'wraith', 'ember'];
    const surge = w % 4 === 0 ? surges[(w / 4 - 1) % surges.length] : null;
    if (surge) pool.push(surge, surge, surge);
    for (let i = 0; i < count; i += 1) {
      const x = 34 + Math.random() * (W - 68);
      const y = 26 + Math.random() * 80;
      const size = w >= 3 && Math.random() < Math.min(0.45, 0.07 * w) ? 1 : 0;
      const type = pool[Math.floor(Math.random() * pool.length)];
      const b = this.spawnBubble(x, y, size, type);
      if (b?.sprite?.body) b.sprite.body.velocity.scale(1 + Math.min(0.45, w * 0.03));
    }
    // every fifth wave, a warden of this hall answers the tide
    if (bossWave) {
      this.createBoss();
      if (this.boss) {
        const scale = 1 + w * 0.12;
        this.boss.hp = Math.round(this.boss.hp * scale);
        this.boss.max = this.boss.hp;
        this.boss.spawnCD = 2.6;
        this.boss.attackCD = 3.4;
        audio.playMusic('boss');
      }
    }
    this.showBanner(
      w % 5 === 0 ? `WAVE ${w} · WARDEN`
        : surge ? `WAVE ${w} · ${BUBBLE_TYPES[surge].name.split(' ')[0]} TIDE` : `WAVE ${w}`,
      COL.gold, 1200,
    );
    if (w > 1 && w >= save.endlessWave() + 1) {
      this.time.delayedCall(700, () => this.floatText(240, 92, 'A NEW DEPTH', COL.cool));
    }
    audio.sfx('clear');
  }

  finish(win) {
    if (this.phase === 'clear' || this.phase === 'fail') return;
    this.phase = win ? 'clear' : 'fail';
    this.physics.pause();
    this.combo = 0;
    this.touchButtons?.forEach(({ visual, zone }) => { zone.disableInteractive(); visual.setVisible(false); });

    let bonus = 0;
    let starCount = 0;
    let bestBefore = save.best(this.stageIndex);
    const bestTimeBefore = save.data.cleared[this.stageIndex]?.time || 0;
    let parts = null;
    if (win) {
      const time = Math.max(1, Math.round(this.elapsed));
      const parBonus = Math.max(0, this.level.par - time) * BAL.scoring.parBonusPerSecond;
      const lifeBonus = this.players.reduce((a, p) => a + p.lives * BAL.scoring.lifeBonusPerWard, 0);
      const perfection = this.deaths === 0 ? BAL.scoring.flawlessBonus : 0;
      bonus = parBonus + lifeBonus + perfection;
      this.score += bonus;
      parts = { par: parBonus, lives: lifeBonus, pristine: perfection };
      starCount = 1 + (this.deaths === 0 ? 1 : 0) + (time <= this.level.par ? 1 : 0);
      audio.sfx('clear');
      this.cameras.main.flash(200, 255, 240, 200);
      save.completeStage(this.stageIndex, {
        stars: starCount, score: this.score, time, coop: this.mode !== 'solo',
      });
      if (this.isNet && this.netRole === 'host') {
        this.net?.send({ t: 'end', win: true, stars: starCount, score: this.score, time, stage: this.stageIndex });
      }
    } else {
      audio.sfx('fail');
      if (this.endless) {
        this.endlessPrevBest = save.endlessBest();
        save.recordEndless(this.score, this.wave);
      }
      if (this.isNet && this.netRole === 'host') {
        this.net?.send({ t: 'end', win: false, stars: 0, score: this.score, time: Math.round(this.elapsed), stage: this.stageIndex });
      }
    }

    this.time.delayedCall(420, () => {
      this.showResult(win, starCount, bonus, bestBefore, parts, bestTimeBefore);
    });
  }

  /** Carved action button, shared by every overlay. */
  actionButton(x, y, label, fn, opts = {}) {
    const w = opts.w ?? 88;
    const h = opts.h ?? 18;
    const primary = !!opts.primary;
    const btn = this.add.container(x, y);
    const g = this.add.graphics();
    const draw = (hover) => {
      g.clear();
      g.fillStyle(0x000000, 0.5);
      g.fillRect(-w / 2 + 2, -h / 2 + 2, w, h);
      g.fillStyle(hover ? 0x2b2137 : 0x191322, 1);
      g.fillRect(-w / 2, -h / 2, w, h);
      g.fillStyle(hover || primary ? 0x4b3d60 : 0x3a3150, 1);
      g.fillRect(-w / 2, -h / 2, w, 1);
      g.fillStyle(0x0a0710, 1);
      g.fillRect(-w / 2, h / 2 - 1, w, 1);
      g.lineStyle(1, hover || primary ? COL.gold : 0x54465f, 1);
      g.strokeRect(-w / 2 + 0.5, -h / 2 + 0.5, w - 1, h - 1);
      const tick = hover || primary ? COL.gold : 0x6a5b7d;
      g.fillStyle(tick, hover || primary ? 1 : 0.7);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const cx = sx < 0 ? -w / 2 : w / 2 - 4;
        const cy = sy < 0 ? -h / 2 : h / 2 - 1;
        g.fillRect(cx, cy, 4, 1);
        g.fillRect(sx < 0 ? cx : cx + 3, sy < 0 ? -h / 2 : h / 2 - 4, 1, 4);
      }
    };
    draw(false);
    const tint = () => (primary ? COL.gold : COL.bone);
    const lab = text(this, 0, -4, label, { align: 'center', color: tint() });
    btn.add([g, lab]);
    const zone = this.add.zone(x - w / 2, y - h / 2, w, h)
      .setOrigin(0, 0)
      .setDepth(59)
      .setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => { draw(true); lab.setColor(COL.gold); audio.sfx('ui'); });
    zone.on('pointerout', () => { draw(false); lab.setColor(tint()); });
    zone.on('pointerdown', () => { audio.sfx('select'); fn(); });
    btn.once('destroy', () => zone.destroy());
    return btn;
  }

  resultButton(x, y, label, fn) {
    return this.actionButton(x, y, label, fn, { w: 92 });
  }

  showEndlessResult() {
    const c = this.add.container(0, 0).setDepth(55);
    c.add(this.add.rectangle(240, 135, W, H, 0x07050c, 0.75));
    c.add(panel(this, 96, 64, 288, 162, { accent: COL.rust }));
    c.add(banner(this, 240, 42, 232, 'THE TIDE RECEDES', { h: 18, color: COL.rust, body: 0x2c1318 }));
    c.add(divider(this, 120, 96, 240, 0x6a5a70));
    c.add(text(this, 240, 104, `WAVE ${this.wave}`, { align: 'center', color: COL.bone, scale: 1 }));
    c.add(text(this, 240, 120, `SCORE ${num(this.score)}`, { align: 'center', color: COL.gold, scale: 2 }));
    const best = this.score > (this.endlessPrevBest || 0) && this.score > 0;
    c.add(text(this, 240, 144, best
      ? 'A NEW BEST RUN'
      : `BEST WAVE ${save.endlessWave()} · BEST SCORE ${num(save.endlessBest())}`, {
      align: 'center', color: best ? COL.gold : COL.dim, scale: 1,
    }));
    c.add(this.actionButton(196, 178, 'AGAIN', () => this.restart()));
    c.add(this.actionButton(284, 178, 'THE TITLE', () => this.quit()));
    c.add(keyLegend(this, 240, 200, [['R', 'AGAIN'], ['ESC', 'TITLE']], { gap: 16 }));
    this.resultOverlay = c;
  }

  showResult(win, starCount, bonus, bestBefore = 0, parts = null, bestTimeBefore = 0) {
    if (this.endless) {
      this.showEndlessResult();
      return;
    }
    const accent = win ? COL.gold : COL.rust;
    const c = this.add.container(0, 0).setDepth(55);
    c.add(this.add.rectangle(240, 135, W, H, 0x07050c, 0.74));
    c.add(panel(this, 96, 66, 288, 164, { accent }));
    c.add(banner(this, 240, 44, 236, win ? 'TRIAL COMPLETE' : 'THE KEEP PREVAILS', {
      h: 18, color: accent, body: win ? 0x3d1620 : 0x2c1318,
    }));
    c.add(text(this, 240, 80, this.level.name, { align: 'center', color: COL.bone, scale: 1 }));
    c.add(divider(this, 118, 94, 244, 0x6a5a70));

    const isBest = win && !this.isGuest && this.score > bestBefore;
    if (win) {
      const row = starRow(this, 216, 108, starCount, 3);
      row.setAlpha(0).setScale(0.55);
      c.add(row);
      this.tweens.add({
        targets: row, alpha: 1, scaleX: 1, scaleY: 1, duration: 280, delay: 110, ease: 'Back.easeOut',
      });
      c.add(text(this, 240, 122, `SCORE ${num(this.score)}`, { align: 'center', color: COL.bone, scale: 1 }));
      if (isBest) {
        c.add(text(this, 240, 136, 'NEW BEST', { align: 'center', color: COL.gold, scale: 1 }));
      }
      if (parts) {
        c.add(text(this, 240, 150, `PAR +${num(parts.par)} · WARDS +${num(parts.lives)} · FLAWLESS +${num(parts.pristine)}`, {
          align: 'center', color: COL.dim, scale: 1,
        }));
      }
      const secs = Math.max(1, Math.round(this.elapsed));
      const timeBest = bestTimeBefore ? Math.min(bestTimeBefore, secs) : secs;
      c.add(text(this, 240, 164, this.isGuest
        ? `TIME ${secs}S`
        : bestTimeBefore && secs < bestTimeBefore
          ? `TIME ${secs}S · NEW BEST TIME`
          : `TIME ${secs}S · BEST ${timeBest}S`, {
        align: 'center', color: 0x8a7a92, scale: 1,
      }));
    } else {
      c.add(text(this, 240, 116, 'BOTH WARDENS HAVE FALLEN', { align: 'center', color: COL.dim, scale: 1 }));
      c.add(text(this, 240, 132, `SCORE ${num(this.score)}`, { align: 'center', color: COL.bone, scale: 1 }));
      if (bestBefore > 0) {
        c.add(text(this, 240, 148, `BEST ${num(bestBefore)}`, { align: 'center', color: COL.dim, scale: 1 }));
      }
    }

    const lastStage = this.stageIndex >= TOTAL_STAGES - 1;
    if (win && lastStage) {
      c.add(text(this, 240, 178, 'THE CURSE IS BROKEN. HOLLOWMOOR SLEEPS.', { align: 'center', color: COL.cool, scale: 1 }));
    } else if (win && (this.stageIndex % STAGES_PER_WORLD) === STAGES_PER_WORLD - 1) {
      c.add(text(this, 240, 178, `WORLD ${this.worldDef.roman} CLEARED · A NEW HALL OPENS`, {
        align: 'center', color: COL.cool, scale: 1,
      }));
    }

    const hasNext = win && !lastStage;
    const opts = [];
    if (hasNext) opts.push({ label: 'NEXT TRIAL', key: 'N', primary: true, fn: () => this.nextStage() });
    opts.push({ label: win ? 'REPLAY' : 'TRY AGAIN', key: 'R', fn: () => this.restart() });
    opts.push({ label: 'THE MAP', key: 'ESC', fn: () => this.quit() });
    if (this.isGuest) {
      opts.length = 0;
      opts.push({ label: 'SEVER LINK', key: 'ESC', fn: () => this.quit() });
      c.add(text(this, 240, 178, 'THE WARDEN CHOOSES THE NEXT PATH', { align: 'center', color: COL.dim, scale: 1 }));
    }

    const bx = 240 - ((opts.length - 1) * 96) / 2;
    opts.forEach((o, i) => {
      c.add(this.actionButton(bx + i * 96, 200, o.label, o.fn, { primary: o.primary }));
    });

    const legend = [['R', win ? 'REPLAY' : 'AGAIN'], ['ESC', 'MAP']];
    if (hasNext) legend.unshift(['N', 'NEXT']);
    c.add(keyLegend(this, 240, 214, legend, { gap: 14 }));

    this.resultKeys = opts;
    if (!this.isGuest) {
      const advance = () => { if (hasNext) this.nextStage(); };
      this.input.keyboard.on('keydown-R', () => this.restart(), this);
      this.input.keyboard.on('keydown-N', advance);
      this.input.keyboard.on('keydown-ENTER', advance);
      this.input.keyboard.on('keydown-SPACE', advance);
    }
    this.resultOverlay = c;
  }

  nextStage() {
    if (this.endless || this.advancing) return;
    const next = Math.min(TOTAL_STAGES - 1, this.stageIndex + 1);
    if (next === this.stageIndex) return;
    this.advancing = true;
    this.startStage(next);
  }

  startStage(stage) {
    if (this.isNet && this.netRole === 'host' && this.net?.connected) {
      this.net.send({ t: 'start', stage });
    }
    this.scene.restart({
      stage, mode: this.mode, netRole: this.netRole, net: this.net,
    });
  }

  restart() {
    if (this.advancing) return;
    this.advancing = true;
    this.startStage(this.stageIndex);
  }

  quit() {
    if (this.net) {
      if (this.netRole === 'host') this.net.send({ t: 'bye' });
      this.net.destroy();
    }
    if (this.mode === 'net' || this.endless) this.scene.start('Title');
    else this.scene.start('Map', { mode: this.mode, focus: this.stageIndex });
  }

  createReviveFx() {
    this.reviveGfx = this.add.graphics().setDepth(7);
    this.reviveHint = text(this, 240, 200, 'STAND CLOSE TO REVIVE', { align: 'center', color: COL.cool, scale: 1 })
      .setDepth(29).setVisible(false);
  }

  /** A fallen partner can be hauled back by standing over their staff. */
  updateRevive(dt) {
    if (!this.reviveGfx) return;
    this.reviveGfx.clear();
    if (this.players.length < 2) return;
    const downed = this.players.filter((p) => p.downed);
    const alive = this.players.filter((p) => !p.downed);
    if (downed.length !== 1 || alive.length !== 1) {
      this.reviveHint.setVisible(false);
      return;
    }
    const d = downed[0];
    const at = d.downedAt ?? d.sprite.x;
    const near = Math.abs(alive[0].sprite.x - at) < 30;
    d.reviveT = near
      ? Math.min(3, (d.reviveT || 0) + dt)
      : Math.max(0, (d.reviveT || 0) - dt * 1.6);

    const pulse = 0.35 + 0.25 * Math.sin(this.elapsed * 5);
    this.reviveGfx.lineStyle(1, 0x8fd8f0, pulse);
    this.reviveGfx.strokeCircle(at, FLOOR - 6, 13);
    if (d.reviveT > 0) {
      this.reviveGfx.lineStyle(2, 0x9ff0e0, 0.95);
      this.reviveGfx.beginPath();
      this.reviveGfx.arc(at, FLOOR - 6, 13, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * d.reviveT) / BAL.player.reviveSeconds, false);
      this.reviveGfx.strokePath();
    }
    this.reviveHint.setVisible(near).setPosition(at, FLOOR - 34);

    if (d.reviveT < BAL.player.reviveSeconds) return;
    d.downed = false;
    d.lives = 1;
    d.reviveT = 0;
    d.invuln = 2.4;
    d.sprite.setVisible(true).setPosition(at, FLOOR).setAlpha(1);
    if (d.sprite.body) d.sprite.body.setVelocity(0, 0);
    d.staff.setVisible(true).setPosition(at + 7, FLOOR - 6);
    d.glow.setVisible(true).setPosition(at + 7, FLOOR - 27);
    d.shadow?.setVisible(true).setPosition(at, FLOOR - 1);
    this.burst(at, FLOOR - 10, 0x9ff0e0, 24, 140);
    this.floatText(at, FLOOR - 40, 'REVIVED', COL.cool);
    this.score += BAL.player.reviveScore;
    audio.sfx('shield');
    this.cameras.main.flash(150, 120, 220, 200);
    this.reviveGfx.clear();
    this.reviveHint.setVisible(false);
  }

  /** Losing focus shouldn't cost a warden their lives. */
  onWindowBlur() {
    if (this.phase === 'play' && this.netRole !== 'guest') this.togglePause();
  }

  togglePause() {
    if (this.phase === 'play') {
      this.phase = 'paused';
      this.paused = true;
      this.physics.pause();
      audio.playMusic('title');
      this.showPause();
      if (this.isNet && this.netRole === 'host') this.net?.send({ t: 'pause', on: true });
    } else if (this.phase === 'paused') {
      if (this.isNet && this.netRole === 'host') this.net?.send({ t: 'pause', on: false });
      this.phase = 'play';
      this.paused = false;
      this.physics.resume();
      audio.playMusic(this.boss ? 'boss' : this.worldDef.key);
      this.pauseOverlay?.destroy();
      this.pauseOverlay = null;
    }
  }

  showPause() {
    this.pauseOverlay?.destroy();
    const c = this.add.container(0, 0).setDepth(58);
    c.add(this.add.rectangle(240, 135, W, H, 0x07050c, 0.66));
    c.add(panel(this, 130, 60, 220, 162, { accent: COL.gold }));
    c.add(banner(this, 240, 38, 152, 'PAUSED', { h: 18, color: COL.gold, body: 0x3d1620 }));
    const time = Math.round(this.elapsed);
    c.add(text(this, 240, 80, this.endless
      ? `WAVE ${this.wave} · SCORE ${num(this.score)}`
      : `SCORE ${num(this.score)} · ${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`, {
      align: 'center', color: COL.dim, scale: 1,
    }));
    c.add(divider(this, 146, 94, 188, 0x6a5a70));
    c.add(this.actionButton(240, 112, 'RESUME', () => this.togglePause(), { w: 152, h: 16, primary: true }));
    c.add(this.actionButton(240, 134, 'RESTART', () => this.restart(), { w: 152, h: 16 }));
    c.add(this.actionButton(188, 158, save.settings.muted ? 'SOUND OFF' : 'SOUND ON', () => {
      save.setSetting('muted', !save.settings.muted);
      audio.setMuted(save.settings.muted);
      if (!save.settings.muted) audio.sfx('ui');
      this.showPause();
    }, { w: 94, h: 16 }));
    c.add(this.actionButton(292, 158, this.mode === 'net' || this.endless ? 'QUIT' : 'THE MAP', () => this.quit(), { w: 94, h: 16 }));
    c.add(keyLegend(this, 240, 184, [['P', 'RESUME'], ['M', 'MUTE'], ['ESC', 'PAUSE']], { gap: 10 }));
    this.pauseOverlay = c;
  }

  /* ----------------------------------------------------------------- hud -- */

  createHud() {
    this.hud = this.add.container(0, 0).setDepth(30);
    this.hud.add(this.add.image(0, 0, 'ui_hudscrim').setOrigin(0));
    this.hudHearts = [];
    for (let i = 0; i < 5; i++) {
      const img = this.add.image(12 + i * 9, 8, 'icon_heart').setVisible(false);
      this.hud.add(img);
      this.hudHearts.push(img);
    }
    this.hudOrbs = text(this, 12, 17, '', { color: COL.bone, scale: 1 });
    this.hudName = text(this, 240, 5, this.endless
      ? 'ENDLESS TRIAL'
      : `${this.worldDef.roman}-${(this.stageIndex % STAGES_PER_WORLD) + 1}  ${this.level.name}`, {
      align: 'center', color: COL.bone, scale: 1,
    });
    this.hudScore = text(this, 468, 5, '', { align: 'right', color: COL.gold, scale: 1 });
    this.hudTime = text(this, 468, 14, '', { align: 'right', color: COL.dim, scale: 1 });
    this.hudCombo = text(this, 240, 44, '', { align: 'center', color: COL.gold, scale: 1 });
    this.hud.add([this.hudOrbs, this.hudName, this.hudScore, this.hudTime, this.hudCombo]);
    this.hudComboBar = this.add.graphics();
    this.hud.add(this.hudComboBar);

    this.hudFrenzyBg = this.add.graphics();
    this.hudFrenzyBg.fillStyle(0x000000, 0.6);
    this.hudFrenzyBg.fillRect(178, 15, 124, 6);
    this.hudFrenzyBg.fillStyle(0x241c30, 1);
    this.hudFrenzyBg.fillRect(179, 16, 122, 4);
    this.hudFrenzyBg.fillStyle(0x6a5a70, 0.9);
    this.hudFrenzyBg.fillRect(178, 15, 124, 1);
    this.hudFrenzyBg.fillStyle(COL.goldDim, 0.9);
    this.hudFrenzyBg.fillRect(178, 15, 2, 6);
    this.hudFrenzyBg.fillRect(300, 15, 2, 6);
    this.hudFrenzyBg.setVisible(!this.endless);
    this.hud.add(this.hudFrenzyBg);
    this.hudFrenzyFill = this.add.graphics();
    this.hud.add(this.hudFrenzyFill);


    this.hudBossName = text(this, 240, 24, this.boss?.alive ? this.boss.name : '', { align: 'center', color: COL.rust, scale: 1 });
    this.hud.add(this.hudBossName);
    this.hudBossBar = this.add.graphics();
    this.hud.add(this.hudBossBar);

    this.hudPower = [];
    for (let i = 0; i < 4; i++) {
      const icon = this.add.image(12 + i * 15, 244, 'pick_rapid').setVisible(false).setScale(0.85);
      this.hud.add(icon);
      this.hudPower.push(icon);
    }

    this.hudShield = this.add.image(12, 262, 'pick_shield').setVisible(false).setScale(0.9);
    this.hud.add(this.hudShield);

    this.hudHearts2 = [];
    if (this.mode === 'local') {
      for (let i = 0; i < 5; i++) {
        const img = this.add.image(10 + i * 8, 30, 'icon_heart').setVisible(false).setScale(0.8);
        this.hud.add(img);
        this.hudHearts2.push(img);
      }
    }

    // pause chip, handy with a thumb
    const pauseChip = this.add.container(462, 30).setDepth(41);
    const pc = this.add.graphics();
    pc.fillStyle(0x000000, 0.5);
    pc.fillRect(-8, -6, 20, 16);
    pc.fillStyle(0x0a0710, 0.75);
    pc.fillRect(-10, -7, 20, 16);
    pc.fillStyle(0x3a3150, 1);
    pc.fillRect(-10, -7, 20, 1);
    pc.lineStyle(1, 0x5b4c6e, 0.95);
    pc.strokeRect(-9.5, -6.5, 19, 15);
    pc.fillStyle(COL.goldDim, 0.8);
    pc.fillRect(-10, -7, 1, 3);
    pc.fillRect(9, -7, 1, 3);
    pauseChip.add([pc, new PixelText(this, 0, -4, 'II', { align: 'center', color: COL.dim })]);
    const pauseHitZone = this.add.zone(452, 23, 20, 16)
      .setOrigin(0, 0)
      .setDepth(42)
      .setInteractive({ useHandCursor: true });
    pauseHitZone.on('pointerdown', () => this.togglePause());

    if (this.isNet) {
      this.hudLink = text(this, 10, 250, '', { color: COL.cool, scale: 1 });
      this.hud.add(this.hudLink);
    }
  }

  updateHud() {
    if (!this.hud) return;
    const p = this.players[0];
    if (!p) return;

    const lives = p.lives;
    this.hudHearts.forEach((img, i) => {
      img.setVisible(i < Math.max(3, lives));
      img.setTint(i < lives ? 0xffffff : 0x554a55);
    });

    if (this.endless) {
      const label = `ENDLESS · WAVE ${this.wave}`;
      if (this.hudName.value !== label) this.hudName.setText(label);
    }

    const orbs = this.bubbles.length + this.pendingWaves.length;
    const orbTxt = `ORBS ${orbs}${this.boss?.alive ? ' + WARDEN' : ''}`;
    if (this.hudOrbs.value !== orbTxt) this.hudOrbs.setText(orbTxt);

    const time = Math.round(this.elapsed);
    const timeTxt = `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`;
    if (this.hudTime.value !== timeTxt) this.hudTime.setText(timeTxt);
    const scoreTxt = num(this.score);
    if (this.hudScore.value !== scoreTxt) this.hudScore.setText(scoreTxt);

    const comboOn = this.combo >= 2 && this.comboTimer > 0;
    const comboTxt = comboOn ? `${this.combo}× CHAIN` : '';
    if (this.hudCombo.value !== comboTxt) this.hudCombo.setText(comboTxt);
    this.hudComboBar.clear();
    if (comboOn) {
      this.hudComboBar.fillStyle(0x1a1420, 0.85);
      this.hudComboBar.fillRect(196, 52, 88, 2);
      this.hudComboBar.fillStyle(COL.gold, 1);
      this.hudComboBar.fillRect(196, 52, Math.round(88 * Math.min(1, this.comboTimer / 2.3)), 2);
    }

    // frenzy meter
    const prog = this.level.boss ? 0 : Math.min(1, this.frenzy ? 1 : this.elapsed / this.level.frenzy);
    this.hudFrenzyFill.clear();
    if (!this.endless) {
      this.hudFrenzyFill.fillStyle(this.frenzy ? 0xc8593a : 0xd9a548, 1);
      this.hudFrenzyFill.fillRect(180, 17, Math.round(120 * prog), 2);
      this.hudFrenzyFill.fillStyle(0xffe0a0, 0.7);
      this.hudFrenzyFill.fillRect(180, 17, Math.round(120 * prog), 1);
    }

    if (this.boss?.alive) {
      this.hudBossBar.clear();
      const ratio = Math.max(0, this.boss.hp / this.boss.max);
      this.hudBossBar.fillStyle(0x0a060a, 0.9);
      this.hudBossBar.fillRect(158, 32, 164, 7);
      this.hudBossBar.fillStyle(0x1a0e14, 1);
      this.hudBossBar.fillRect(159, 33, 162, 5);
      this.hudBossBar.fillStyle(0xc8593a, 1);
      this.hudBossBar.fillRect(160, 34, Math.round(160 * ratio), 3);
      this.hudBossBar.fillStyle(0xffb06b, 0.75);
      this.hudBossBar.fillRect(160, 34, Math.round(160 * ratio), 1);
      this.hudBossBar.fillStyle(COL.goldDim, 0.95);
      this.hudBossBar.fillRect(157, 32, 2, 7);
      this.hudBossBar.fillRect(321, 32, 2, 7);
      this.hudBossBar.fillRect(158, 31, 164, 1);
    } else {
      this.hudBossBar.clear();
    }

    const powers = [];
    if (p.weaponT > 0 && p.weapon) powers.push({ key: p.weapon === 'lance' ? 'rimewand' : 'flail', t: p.weaponT });
                if (p.rapid > 0) powers.push({ key: 'rapid', t: p.rapid });
      if (p.twin > 0) powers.push({ key: 'twin', t: p.twin });
      if (p.boots > 0) powers.push({ key: 'boots', t: p.boots });
      if (p.sticky > 0) powers.push({ key: 'sticky', t: p.sticky });
    this.hudPower.forEach((icon, i) => {
      const pw = powers[i];
      icon.setVisible(!!pw);
      if (pw) {
        icon.setTexture('pick_' + (pw.key === 'twin' ? 'double' : pw.key));
        icon.setAlpha(pw.t < 4 && Math.floor(pw.t * 4) % 2 === 0 ? 0.4 : 1);
      }
    });
    this.hudShield.setVisible(p.shield);

    if (this.hudHearts2?.length) {
      const p2 = this.players[1];
      this.hudHearts2.forEach((img, i) => {
        const lives = p2 ? p2.lives : 0;
        img.setVisible(i < Math.max(3, lives));
        img.setTint(i < lives ? 0xffffff : 0x554a55);
      });
    }

    if (this.hudLink) {
      this.hudLink.setText(this.isNet ? `${this.netRole === 'host' ? 'HOST' : 'GUEST'}  ${this.latency != null ? this.latency + 'MS' : ''}` : '');
    }
  }

  /* ------------------------------------------------------------------ fx -- */

  burst(x, y, color, count = 8, spread = 80) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = spread * (0.3 + Math.random() * 0.7);
      const size = Math.random() < 0.3 ? 2 : 1;
      const s = this.add.image(x, y, 'speck').setTint(color).setScale(size).setDepth(12);
      this.tweens.add({
        targets: s,
        x: x + Math.cos(a) * sp,
        y: y + Math.sin(a) * sp + 18,
        alpha: 0,
        scale: 0.2,
        duration: 300 + Math.random() * 320,
        ease: 'Quad.easeOut',
        onComplete: () => s.destroy(),
      });
    }
  }

  flash(x, y, color) {
    const img = this.add.image(x, y, 'glow_soft').setBlendMode(Phaser.BlendModes.ADD)
      .setTint(color).setScale(0.08).setAlpha(0.85).setDepth(11);
    this.tweens.add({
      targets: img, scale: 0.4, alpha: 0, duration: 230, ease: 'Quad.easeOut',
      onComplete: () => img.destroy(),
    });
  }

  ring(x, y, color, size = 1) {
    const g = this.add.graphics().setDepth(11);
    g.lineStyle(1, color, 0.9);
    g.strokeCircle(0, 0, 3 * size);
    g.setPosition(Math.round(x), Math.round(y));
    this.tweens.add({
      targets: g, alpha: 0, scaleX: 2.6, scaleY: 2.6, duration: 300,
      onComplete: () => g.destroy(),
    });
  }

  floatText(x, y, str, color) {
    const t = text(this, Phaser.Math.Clamp(x, 26, W - 26), y, str, {
      align: 'center', color, scale: 1, shadow: true,
    }).setDepth(20);
    this.tweens.add({
      targets: t, y: y - 16, alpha: 0, duration: 780, ease: 'Quad.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  shake(duration, intensity) {
    if (save.settings.shake) this.cameras.main.shake(duration, intensity);
  }

  /* ----------------------------------------------------------------- net -- */

  setupNet() {
    if (!this.net) return;
    if (this.netRole === 'host') {
      this.onNet('msg:bye', () => {
        this.showBanner('YOUR PARTNER LEFT', COL.rust, 2600);
      });
      this.onNet('msg:pong', (msg) => {
        this.latency = Math.round(performance.now() - msg.at);
      });
      this.onNet('msg:ping', (msg) => this.net.send({ t: 'pong', at: msg.at }));
      this.pingClock = this.time.addEvent({
        delay: 2000, loop: true,
        callback: () => {
          if (!this.net?.connected) return;
          this.net.pingSentAt = performance.now();
          this.net.send({ t: 'ping', at: this.net.pingSentAt });
        },
      });
    } else {
      this.onNet('msg:end', (msg) => this.applyNetEnd(msg));
      this.onNet('msg:start', (msg) => {
        this.scene.restart({ stage: msg.stage, mode: 'net', netRole: 'guest', net: this.net });
      });
      this.onNet('msg:ping', (msg) => this.net.send({ t: 'pong', at: msg.at }));
      this.onNet('disconnected', () => this.showBanner('THE LINK WENT COLD', COL.rust, 4000));
    }
  }

  sendSnapshot() {
    if (!this.net || this.netRole !== 'host' || !this.net.connected) return;
    const ev = this.netEvents.slice(0, 10);
    this.netEvents.length = 0;
    this.net.send({
      t: 's',
      p: this.players.map((p) => [
        Math.round(p.sprite.x), p.face, p.lives, p.invuln > 0 ? 1 : 0,
        p.shield ? 1 : 0, p.downed ? 1 : 0,
      ]),
      b: this.bubbles.map((b) => [b.id, Math.round(b.sprite.x), Math.round(b.sprite.y), b.size, b.typeKey, b.hp]),
      k: this.pickups.map((pk) => [pk.id, Math.round(pk.sprite.x), Math.round(pk.sprite.y), pk.key]),
      bs: this.boss?.alive ? [Math.round(this.boss.sprite.x), Math.round(this.boss.sprite.y), this.boss.hp, this.boss.max] : null,
      h: this.players.flatMap((p, pi) => p.harpoons.map((h) => [pi, Math.round(h.x), Math.round(h.baseY), Math.round(h.len), h.kind])),
      sc: this.score, tm: Math.round(this.elapsed), ph: this.phase, fz: this.frenzy ? 1 : 0,
      ev,
    });
  }

  /* --------------------------------------------------------------- guest -- */

  createGuest() {
    this.guestBubbles = new Map();
    this.guestPickups = new Map();
    this.guestPlayers = [];
    this.guestChain = this.add.graphics().setDepth(6);

    for (let i = 0; i < 2; i++) {
      const x = i === 0 ? this.level.spawn.x : this.level.spawn.x + 40;
      const skin = i === 1 ? '_p2' : '';
      const sprite = this.add.image(x, FLOOR, 'warden_idle' + skin).setOrigin(0.5, 1).setDepth(10);
      const staff = this.add.image(x + 7, FLOOR - 6, 'staff' + skin).setOrigin(0.5, 1).setDepth(9);
      const glow = this.add.image(x + 7, FLOOR - 27, 'glow_soft').setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.28).setAlpha(0.8).setTint(0x9ff0e0).setDepth(9);
      const shadow = this.add.image(x, FLOOR - 1, 'dot').setTint(0x000000)
        .setScale(5, 1.5).setAlpha(0.28).setDepth(8);
      sprite.setVisible(false);
      staff.setVisible(false);
      glow.setVisible(false);
      shadow.setVisible(false);
      this.guestPlayers.push({
        sprite, staff, glow, shadow, targetX: x, face: 1, lives: 3, shield: false, invuln: 0, downed: false, walk: 0,
      });
    }

    this.guestBoss = null;
    this.keyMap = this.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S,SPACE,P,ESC,M');
    this.input.keyboard.on('keydown-ESC', () => this.quit());
    this.input.keyboard.on('keydown-M', () => {
      save.setSetting('muted', !save.settings.muted);
      audio.setMuted(save.settings.muted);
    });
    if (this.sys.game.device.input.touch) this.createTouchControls();

    this.createHud();
    this.showIntro();
    this.netAccum = 0;
    this.lastSent = 0;

    this.onNet('msg:s', (msg) => this.applySnapshot(msg));
    this.onNet('msg:end', (msg) => this.applyNetEnd(msg));
    this.onNet('msg:start', (msg) => {
      this.scene.restart({ stage: msg.stage, mode: 'net', netRole: 'guest', net: this.net });
    });
    this.onNet('msg:ping', (msg) => this.net.send({ t: 'pong', at: msg.at }));
    this.onNet('msg:bye', () => this.quit());
    this.onNet('msg:pause', (msg) => this.applyRemotePause(!!msg.on));
    this.onNet('disconnected', () => {
      this.showBanner('THE LINK WENT COLD', COL.rust, 4000);
      this.time.delayedCall(4000, () => { if (this.phase !== 'fail' && this.phase !== 'clear') this.quit(); });
    });
    audio.playMusic(this.level.boss ? 'boss' : this.worldDef.key);
  }

  applySnapshot(msg) {
    this.snapshot = msg;
    this.phase = msg.ph;
    this.score = msg.sc;
    this.elapsed = msg.tm;
    this.frenzy = !!msg.fz;

    msg.p?.forEach((pd, i) => {
      const gp = this.guestPlayers[i];
      if (!gp) return;
      const [x, face, lives, invuln, shield, downed] = pd;
      const wasDown = gp.downed;
      gp.targetX = x;
      gp.face = face;
      gp.lives = lives;
      gp.invuln = invuln;
      gp.shield = !!shield;
      gp.downed = !!downed;
      gp.sprite.setVisible(!downed);
      gp.staff.setVisible(!downed);
      gp.glow.setVisible(!downed);
      gp.shadow.setVisible(!downed);
      if (downed && !wasDown) this.burst(x, FLOOR - 10, 0xe8615a, 20, 140);
    });

    // own lives come from player slot 1 (host is slot 0)
    const mySlot = 1;
    if (msg.p?.[mySlot]) {
      this.hudLives = msg.p[mySlot][2];
    }

    const seen = new Set();
    for (const [id, x, y, size, type, hp] of msg.b || []) {
      seen.add(id);
      let g = this.guestBubbles.get(id);
      if (!g) {
        const spr = this.add.image(x, y, `${type}${size}`).setDepth(8);
        if (type === 'wraith') spr.setAlpha(0.78);
        g = { sprite: spr, x, y, size, hp };
        this.guestBubbles.set(id, g);
      }
      g.tx = x;
      g.ty = y;
      if (this.frenzy) g.sprite.setTint(0xffb0a0);
      if (hp < (BUBBLE_TYPES[type]?.hp ?? 1)) {
        g.sprite.setTintFill(0xfff4d6);
      }
    }
    for (const [id, g] of this.guestBubbles) {
      if (!seen.has(id)) {
        this.burst(g.sprite.x, g.sprite.y, 0x9ff0e0, 6, 70);
        g.sprite.destroy();
        this.guestBubbles.delete(id);
      }
    }

    const pseen = new Set();
    for (const [id, x, y, key] of msg.k || []) {
      pseen.add(id);
      let g = this.guestPickups.get(id);
      if (!g) {
        const spr = this.add.image(x, y, PICKUP_TEX[key] || 'pick_coin').setDepth(7);
        const glow = this.add.image(x, y, 'glow_soft').setBlendMode(Phaser.BlendModes.ADD)
          .setTint(PICKUPS[key]?.color ?? 0xffffff).setScale(0.3).setAlpha(0.5).setDepth(6);
        g = { sprite: spr, glow };
        this.guestPickups.set(id, g);
      }
      g.sprite.setPosition(x, y);
      g.glow.setPosition(x, y + 2);
    }
    for (const [id, g] of this.guestPickups) {
      if (!pseen.has(id)) {
        g.sprite.destroy();
        g.glow.destroy();
        this.guestPickups.delete(id);
      }
    }

    // boss
    if (msg.bs) {
      const [bx, by, hp, max] = msg.bs;
      if (!this.guestBoss) {
        const spr = this.add.image(bx, by, 'boss' + this.level.world).setDepth(9);
        const aura = this.add.image(bx, by, 'glow').setBlendMode(Phaser.BlendModes.ADD)
          .setTint(this.worldDef.boss.tint).setScale(1.1).setAlpha(0.4).setDepth(7);
        this.guestBoss = { sprite: spr, aura, hp, max };
        this.hudBossName.setText(this.worldDef.boss.name);
      }
      this.guestBoss.sprite.setPosition(bx, by);
      this.guestBoss.aura.setPosition(bx, by);
      this.guestBoss.hp = hp;
      this.guestBoss.max = max;
      this.hudBossBar.clear();
      const ratio = Math.max(0, hp / max);
      this.hudBossBar.fillStyle(0x1a0e14, 0.9);
      this.hudBossBar.fillRect(159, 33, 162, 5);
      this.hudBossBar.fillStyle(0xc8593a, 1);
      this.hudBossBar.fillRect(160, 34, Math.round(160 * ratio), 3);
    } else if (this.guestBoss) {
      this.burst(this.guestBoss.sprite.x, this.guestBoss.sprite.y, 0xffd08a, 24, 160);
      this.guestBoss.sprite.destroy();
      this.guestBoss.aura.destroy();
      this.guestBoss = null;
      this.hudBossBar.clear();
      this.hudBossName.setText('');
    }

    // harpoon chains
    const g = this.guestChain;
    g.clear();
    for (const [, x, baseY, len, kind] of msg.h || []) {
      const top = baseY - len;
      const lance = kind === 'lance';
      const flail = kind === 'flail';
      let n = 0;
      for (let y = baseY; y > top; y -= 4.5) {
        if (lance) {
          g.fillStyle(n % 2 === 0 ? 0xdcf6ff : 0x79c2dc, 0.95);
          g.fillRect(Math.round(x), Math.round(y), 1, 3);
        } else {
          const wide = flail ? (n % 2 === 0 ? 4 : 2) : (n % 2 === 0 ? 3 : 1);
          g.fillStyle(flail
            ? (n % 2 === 0 ? 0xe08a45 : 0x8a4a22)
            : (n % 2 === 0 ? 0xd9a548 : 0x8a6630), 1);
          g.fillRect(Math.round(x - wide / 2), Math.round(y), wide, 3);
        }
        n++;
      }
      if (flail) {
        g.fillStyle(0x2e2634, 1);
        g.fillRect(Math.round(x) - 4, Math.round(top) - 3, 9, 7);
        g.fillStyle(0xff9a52, 1);
        g.fillRect(Math.round(x) - 3, Math.round(top) - 2, 7, 5);
      } else if (lance) {
        g.fillStyle(0x2e2634, 1);
        g.fillRect(Math.round(x) - 2, Math.round(top) - 3, 5, 6);
        g.fillStyle(0xdcf6ff, 1);
        g.fillRect(Math.round(x) - 1, Math.round(top) - 2, 3, 4);
      } else {
        g.fillStyle(0x2e2634, 1);
        g.fillRect(Math.round(x) - 3, Math.round(top) - 2, 7, 5);
        g.fillStyle(0xe8dfc8, 1);
        g.fillRect(Math.round(x) - 2, Math.round(top) - 1, 4, 3);
      }
    }

    // one-shot effects
    for (const ev of msg.ev || []) {
      if (ev.k === 'pop') this.burst(ev.x, ev.y, ev.c, 8, 90);
      else if (ev.k === 'hurt') {
        this.cameras.main.flash(140, 120, 20, 30);
        this.burst(ev.x, ev.y - 10, 0xe8615a, 16, 120);
      } else if (ev.k === 'pickup') {
        this.burst(ev.x, ev.y, ev.c, 10, 90);
        audio.sfx('pickup');
      } else if (ev.k === 'frenzy') {
        this.cameras.main.flash(220, 160, 30, 20);
        this.showBanner('THE ORBS ARE ANGRY', COL.rust, 2000);
      } else if (ev.k === 'bossdown') {
        for (let i = 0; i < 6; i++) this.burst(ev.x, ev.y, 0xffd08a, 10, 150);
      }
    }
  }

  updateGuest(dt) {
    const gp = this.guestPlayers[1];
    if (!gp) return;
    for (const g of this.guestPlayers) {
      g.sprite.x = Phaser.Math.Linear(g.sprite.x, g.targetX, Math.min(1, dt * 14));
      g.sprite.setFlipX(g.face < 0);
      g.staff.setPosition(g.sprite.x + g.face * 7, FLOOR - 6).setFlipX(g.face < 0);
      g.glow.setPosition(g.sprite.x + g.face * 7, FLOOR - 27);
      g.shadow.setPosition(g.sprite.x, FLOOR - 1);
    }

    for (const [, g] of this.guestBubbles) {
      g.sprite.x = Phaser.Math.Linear(g.sprite.x, g.tx ?? g.sprite.x, Math.min(1, dt * 16));
      g.sprite.y = Phaser.Math.Linear(g.sprite.y, g.ty ?? g.sprite.y, Math.min(1, dt * 16));
    }

    // input upstream
    const k = this.keyMap;
    let dir = ((k.A.isDown || k.LEFT.isDown) ? -1 : 0) + ((k.D.isDown || k.RIGHT.isDown) ? 1 : 0);
    let fire = k.SPACE.isDown || k.W.isDown || k.UP.isDown;
    if (this.touch) {
      if (this.touch.dir) dir = this.touch.dir;
      fire = fire || this.touch.fire;
    }
    this.netAccum += dt;
    if (this.netAccum > 0.05) {
      this.netAccum = 0;
      this.net?.send({ t: 'input', d: dir, f: fire });
    }

    this.updateHudGuest();
  }

  updateHudGuest() {
    const gp = this.guestPlayers?.[1];
    if (!gp || !this.hud) return;
    this.hudHearts.forEach((img, i) => {
      img.setVisible(i < Math.max(3, gp.lives));
      img.setTint(i < gp.lives ? 0xffffff : 0x554a55);
    });
    const orbs = this.guestBubbles ? this.guestBubbles.size : 0;
    const orbTxt = `ORBS ${orbs}`;
    if (this.hudOrbs.value !== orbTxt) this.hudOrbs.setText(orbTxt);
    const scoreTxt = num(this.score);
    if (this.hudScore.value !== scoreTxt) this.hudScore.setText(scoreTxt);
    const time = Math.round(this.elapsed);
    const timeTxt = `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`;
    if (this.hudTime.value !== timeTxt) this.hudTime.setText(timeTxt);
    const comboOn = this.combo >= 2 && this.comboTimer > 0;
    const comboTxt = comboOn ? `${this.combo}× CHAIN` : '';
    if (this.hudCombo.value !== comboTxt) this.hudCombo.setText(comboTxt);
    this.hudFrenzyFill.clear();
    const prog = Math.min(1, this.elapsed / Math.max(1, this.level.frenzy));
    this.hudFrenzyFill.fillStyle(this.frenzy ? 0xc8593a : 0xd9a548, 1);
    this.hudFrenzyFill.fillRect(180, 17, Math.round(120 * prog), 2);
    if (this.hudLink) {
      this.hudLink.setText(`GUEST  ${this.latency != null ? this.latency + 'MS' : ''}`);
    }
    this.hudShield.setVisible(gp.shield);

    // the guest deserves to see what it is fighting
    const bs = this.snapshot?.bs;
    this.hudBossBar.clear();
    if (bs) {
      const [, , hp, max] = bs;
      const ratio = Math.max(0, hp / Math.max(1, max));
      this.hudBossBar.fillStyle(0x1a0e14, 0.9);
      this.hudBossBar.fillRect(159, 33, 162, 5);
      this.hudBossBar.fillStyle(0xc8593a, 1);
      this.hudBossBar.fillRect(160, 34, Math.round(160 * ratio), 3);
      this.hudBossBar.fillStyle(0xffb06b, 0.7);
      this.hudBossBar.fillRect(160, 34, Math.round(160 * ratio), 1);
      if (this.hudBossName.value !== (this.worldDef.boss?.name || 'WARDEN')) {
        this.hudBossName.setText(this.worldDef.boss?.name || 'WARDEN');
      }
    } else if (this.hudBossName.value !== '') {
      this.hudBossName.setText('');
    }
  }

  /** The host owns the clock; a guest simply waits when they pause. */
  applyRemotePause(on) {
    if (on) {
      if (this.phase === 'clear' || this.phase === 'fail') return;
      this.phase = 'paused';
      this.physics.pause();
      if (!this.remotePauseOverlay) {
        const c = this.add.container(0, 0).setDepth(58);
        c.add(this.add.rectangle(240, 135, W, H, 0x07050c, 0.6));
        c.add(text(this, 240, 126, 'THE WARDEN HAS PAUSED', { align: 'center', color: COL.gold, scale: 2 }));
        c.add(text(this, 240, 150, 'THE HALL WAITS FOR THEM', { align: 'center', color: COL.dim, scale: 1 }));
        this.remotePauseOverlay = c;
      }
      return;
    }
    this.remotePauseOverlay?.destroy();
    this.remotePauseOverlay = null;
    if (this.phase === 'paused') {
      this.phase = 'play';
      this.physics.resume();
    }
  }

  applyNetEnd(msg) {
    if (this.phase === 'clear' || this.phase === 'fail') return;
    this.phase = msg.win ? 'clear' : 'fail';
    this.elapsed = msg.time || this.elapsed;
    this.score = msg.score ?? this.score;
    if (msg.win) audio.sfx('clear');
    else audio.sfx('fail');
    this.showResult(!!msg.win, msg.stars || 0, 0);
  }

  /* -------------------------------------------------------------- update -- */

  update(time, delta) {
    if (!this.started) return;
    const dt = Math.min(0.05, delta / 1000);

    if (this.isGuest) {
      this.updateGuest(dt);
      return;
    }

    if (this.phase === 'play') {
      this.elapsed += dt;
      if (this.freezeT > 0) this.freezeT = Math.max(0, this.freezeT - dt);
      this.updatePlayers(dt);
      this.updateRevive(dt);
      this.updateBubbles(dt);
      this.updateHarpoons(dt);
      this.updatePickups(dt);
      this.updateWaves(dt);
      this.updateBoss(dt);
      this.updateFrenzy();

      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 0;
      }

      this.netAccum += dt;
      if (this.netAccum >= 0.05) {
        this.netAccum = 0;
        this.sendSnapshot();
      }

      if (this.frenzy && this.physics.world.isPaused) this.physics.resume();
    }

    this.updateHud();
  }
}
