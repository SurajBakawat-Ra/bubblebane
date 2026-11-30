// The five wards of Hollowmoor. Palette, bosses, music mood and stage names.

export const WORLDS = [
  {
    key: 'keep',
    name: 'ASHEN KEEP',
    sub: 'The Ramparts',
    roman: 'I',
    short: 'ASHEN',
    blurb: 'Torchlight, old stone, and a curse that has not slept in a hundred years.',
    boss: { name: 'THE CINDER WARDEN', hp: 14, tint: 0xff9a52, dark: 0x8e3a3a, taunt: 'WARM YOURSELF, LITTLE WARDEN.' },
    pal: {
      sky: 0x241a30, deep: 0x0b0812, stone: 0x4a4459, stoneLt: 0x726a8c,
      stoneDk: 0x282334, moss: 0x4e6b4a, accent: 0xc8593a, glow: 0xffb066,
      fog: 0x2a2038, orb: 0x57d3b0, banner: 0x8e2d3a, prop: 0xd9a548,
    },
    names: ['EMBER GATE', 'BROKEN RAMPART', 'CROW BELFRY', 'THE LONG HALL', 'IRON CHAPEL', 'DROWNED STAIR', 'CELLAR OF CHAINS', 'CINDER THRONE'],
  },
  {
    key: 'bog',
    name: 'MOSSBOG HOLLOW',
    sub: 'The Drowned Fen',
    roman: 'II',
    short: 'MOSSBOG',
    blurb: 'Something under the water is breathing in time with the frogs.',
    boss: { name: 'THE MYCELIAL MATRON', hp: 18, tint: 0xa6e06a, dark: 0x3f6b3a, taunt: 'YOU SMELL OF ROOTS AND REGRET.' },
    pal: {
      sky: 0x15251f, deep: 0x070f0c, stone: 0x3c4a3d, stoneLt: 0x5f7256,
      stoneDk: 0x22302a, moss: 0x7fae55, accent: 0xb06aa0, glow: 0xa6e06a,
      fog: 0x1c2f26, orb: 0x9ce06a, banner: 0x6b8f4a, prop: 0xc98a56,
    },
    names: ['FENWICK LANDING', 'SPORELIGHT MARSH', 'THE LEANING MILL', 'MUSHROOM HOLLOW', 'ROTWOOD BRIDGE', 'THE MOONWELL', "HAG'S KITCHEN", 'MYCELIAL COURT'],
  },
  {
    key: 'crypt',
    name: 'SUNKEN CRYPT',
    sub: 'The Bone Deep',
    roman: 'III',
    short: 'CRYPT',
    blurb: 'The dead here were buried standing up, so they could keep watch.',
    boss: { name: 'THE HOLLOW KING', hp: 22, tint: 0xb79ce8, dark: 0x4b3a6b, taunt: 'KNEEL. YOU ARE ALREADY LATE.' },
    pal: {
      sky: 0x1c1726, deep: 0x08060e, stone: 0x6b6152, stoneLt: 0x958a74,
      stoneDk: 0x3d372f, moss: 0x5d6b62, accent: 0x8c5fb0, glow: 0xb79ce8,
      fog: 0x241d31, orb: 0xb79ce8, banner: 0x5b3d78, prop: 0xd8cbb0,
    },
    names: ['OSSUARY STEPS', 'BONE LARDER', 'CRYPT OF WHISPERS', 'THE SARCOPHAGUS', 'VIOLET OSSUARY', 'HALL OF SKULLS', 'THE SEALED VAULT', 'THRONE OF BONE'],
  },
  {
    key: 'forge',
    name: 'EMBERFORGE',
    sub: 'The Deep Bellows',
    roman: 'IV',
    short: 'FORGE',
    blurb: 'The forge never went out. That is the trouble with forges.',
    boss: { name: 'THE FORGE TYRANT', hp: 26, tint: 0xff7a3c, dark: 0x6b2a1e, taunt: 'I WILL RE-FORGE YOU INTO A HINGE.' },
    pal: {
      sky: 0x2a1414, deep: 0x0d0606, stone: 0x4d3733, stoneLt: 0x77564e,
      stoneDk: 0x2b1c1a, moss: 0x6b4a2f, accent: 0xff7a3c, glow: 0xffb03c,
      fog: 0x33191a, orb: 0xffa35c, banner: 0x8e3a1e, prop: 0xffc46b,
    },
    names: ['SLAG ENTRY', 'BELLOWS DEEP', 'CHAINWORKS', 'THE MAGMA VATS', 'ANVIL ROW', 'CINDER FOUNDRY', 'THE GREAT CRUCIBLE', 'FORGE HEART'],
  },
  {
    key: 'spire',
    name: 'FROSTSPIRE',
    sub: 'The Last Height',
    roman: 'V',
    short: 'SPIRE',
    blurb: 'Above the clouds the curse froze solid. Now it is falling.',
    boss: { name: "WINTER'S CROWN", hp: 30, tint: 0xa8ecff, dark: 0x3c6b86, taunt: 'BE STILL. BE GLASS. BE MINE.' },
    pal: {
      sky: 0x1b2a3c, deep: 0x070c14, stone: 0x41546a, stoneLt: 0x6e8aa6,
      stoneDk: 0x25313f, moss: 0x6f8f9c, accent: 0x8fd8f0, glow: 0xbdf3ff,
      fog: 0x22303f, orb: 0xa8ecff, banner: 0x4a7f9c, prop: 0xdff6ff,
    },
    names: ['RIME STAIR', 'FROZEN CLOISTER', 'HAIL BASTION', 'THE GLASS LAKE', 'THE LONG WINTER', 'ICICLE CHOIR', 'HEART OF RIME', "WINTER'S SEAT"],
  },
];

export const WORLD_COUNT = WORLDS.length;
export const STAGES_PER_WORLD = 8;

export function worldOf(stageIndex) {
  return WORLDS[Math.floor(stageIndex / STAGES_PER_WORLD)];
}

export function stageName(stageIndex) {
  return worldOf(stageIndex).names[stageIndex % STAGES_PER_WORLD];
}

export function isBossStage(stageIndex) {
  return stageIndex % STAGES_PER_WORLD === STAGES_PER_WORLD - 1;
}
