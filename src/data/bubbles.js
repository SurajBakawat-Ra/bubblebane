// The bestiary. Each orb type carries its own physics flavour and payoff.

export const RADII = [20, 14, 9, 6];
export const SIZE_KEYS = [0, 1, 2, 3];

export const BUBBLE_TYPES = {
  orb: {
    key: 'orb', name: 'WISP ORB', hp: 1, speed: 0.92, gravity: 1,
    score: 60, drop: 0.1, desc: 'The common wisp. Splits in two.',
  },
  gilded: {
    key: 'gilded', name: 'GILDED ORB', hp: 2, speed: 0.86, gravity: 1.05,
    score: 110, drop: 0.75, desc: 'Armoured in chapel gold. Two strikes.',
  },
  thorn: {
    key: 'thorn', name: 'BRAMBLE ORB', hp: 1, speed: 1.02, gravity: 1,
    score: 90, drop: 0.18, spray: 1.55, desc: 'Bursts wide. Mind the thorns.',
  },
  wraith: {
    key: 'wraith', name: 'WRAITH ORB', hp: 1, speed: 0.72, gravity: 0.06,
    score: 140, drop: 0.2, homing: 0.55, drift: true, desc: 'Ignores stone. Follows the living.',
  },
  ember: {
    key: 'ember', name: 'EMBER ORB', hp: 1, speed: 1.34, gravity: 1.12,
    score: 120, drop: 0.16, desc: 'Hot, quick, and very keen to meet you.',
  },
  frost: {
    key: 'frost', name: 'RIME ORB', hp: 1, speed: 0.8, gravity: 0.5,
    score: 100, drop: 0.22, drift: true, desc: 'Light as snowfall. Drifts and dives.',
  },
};

export const BUBBLE_LIST = Object.values(BUBBLE_TYPES);

export const PICKUPS = {
  rapid: { name: 'QUICK CHAIN', color: 0x8fd8f0, desc: 'Fire twice as fast for 18s' },
  double: { name: 'TWIN CHAIN', color: 0xf2c14e, desc: 'A second hook for 20s' },
  boots: { name: 'FEN STRIDERS', color: 0x9ce06a, desc: 'Move faster for 20s' },
  shield: { name: 'WARD SIGIL', color: 0xb79ce8, desc: 'Absorbs one hit' },
  heart: { name: 'HEART RELIQUARY', color: 0xe8615a, desc: 'Restore one life' },
  coin: { name: 'CROWN COIN', color: 0xf2c14e, desc: '+250 score' },
  sticky: { name: 'ANCHOR HOOK', color: 0x7fe0b4, desc: 'Your next chain pins to the stone for 3s' },
  hoarfrost: { name: 'HOARFROST RELIC', color: 0xa6b8ff, desc: 'The orbs crawl for 7s' },
  sands: { name: 'SANDS OF TIME', color: 0xd9c48a, desc: 'Rewinds the clock 8 seconds' },
  rimewand: { name: 'RIMEWAND', color: 0x9fe8ff, desc: 'A piercing lance. Widens as it climbs.' },
  flail: { name: 'CINDER FLAIL', color: 0xff9a52, desc: 'A burning head that bursts on impact.' },
};
