// Rooftop Rumble — tuning, fighters, moves and combo rules.
// Every number here is the game's balance sheet: change a value here and
// the whole fight shifts, no other file needs to know the details.

export const ARENA = {
  width: 1280,
  height: 720,
  // y of the rooftop surface the fighters stand on.
  floor: 604,
  // How far left / right a fighter's feet may travel.
  leftEdge: 64,
  rightEdge: 1216,
};

// Match shape: best of three rounds, a minute on the clock each round.
export const MATCH = {
  framesPerSecond: 60,
  roundSeconds: 60,
  roundsToWin: 2,
  // Frames the "ROUND n" card stays up before "FIGHT!".
  introFrames: 62,
  fightCryFrames: 34,
  // Frames of slow motion after a KO before the round card shows.
  koFrames: 150,
  // Frames the "takes the round" card stays up.
  roundCardFrames: 120,
};

export const PHYS = {
  gravity: 0.85,
  jumpSpeed: -15.5,
  // Horizontal speed while walking, per fighter (see FIGHTERS).
  airControl: 0.55,
  // Knockback decays this much every frame.
  knockDecay: 0.82,
  // How far apart two bodies are pushed when they overlap.
  bodyHalfWidth: 26,
};

// One entry per move. Times are in frames at 60 fps.
export const MOVES = {
  punch: {
    label: 'Punch',
    startup: 4,
    active: 4,
    recover: 9,
    // Reach measured from the attacker's front edge.
    reach: 64,
    height: 52,
    stun: 11,
    push: 3.4,
    // Frames the whole fight freezes when this lands.
    stop: 3,
    meterGain: 7,
  },
  kick: {
    label: 'Kick',
    startup: 9,
    active: 5,
    recover: 15,
    reach: 98,
    height: 44,
    stun: 17,
    push: 6.8,
    stop: 5,
    meterGain: 9,
  },
};

// The fireball: costs a full meter, flies straight across the roof.
export const SPECIAL = {
  label: 'Fireball',
  damage: 14,
  speed: 7.5,
  radius: 14,
  stun: 19,
  push: 8,
  stop: 6,
  meterCost: 100,
  // Height of the fireball's centre above the floor.
  heightAboveFloor: 96,
};

// Blocking cuts damage to 30%; at least 1 chip damage always gets through.
export const BLOCK = {
  factor: 0.3,
  chip: 1,
  // Stun frames when a hit is blocked instead of landing clean.
  stun: 6,
  push: 2.2,
};

// Combo rules: chain hits inside the window, later hits deal less.
export const COMBO = {
  // Frames between two landed hits before the chain drops (1.5 seconds).
  window: 90,
  // Each hit after the first loses 10% damage, never below half.
  decayPerHit: 0.1,
  floor: 0.5,
  // A chain this long earns the banner, the callout and the rising sound.
  calloutAt: 3,
};

// The two fighters. RAKA is quick and light, BIMO is slow and heavy.
export const FIGHTERS = {
  raka: {
    id: 'raka',
    name: 'RAKA',
    // Gi and trim colours.
    gi: '#e5484d',
    giDark: '#a92c31',
    trim: '#ffd23f',
    skin: '#f2c79b',
    hair: '#2b2118',
    headband: '#ffd23f',
    walkSpeed: 4.4,
    jumpSpeed: -15.5,
    punchDamage: 5,
    kickDamage: 9,
    height: 148,
    // Special key shown on the HUD when the meter is full.
    specialKey: 'H',
  },
  bimo: {
    id: 'bimo',
    name: 'BIMO',
    gi: '#3a7bd5',
    giDark: '#2456a6',
    trim: '#e8eef7',
    skin: '#d9a06b',
    hair: '#14100c',
    headband: '#e8eef7',
    walkSpeed: 3.7,
    jumpSpeed: -14.5,
    punchDamage: 7,
    kickDamage: 13,
    height: 158,
    specialKey: 'P',
  },
};

// Sunset palette for the stage, shared by the renderer.
export const SKY = {
  top: '#2c1150',
  upper: '#5c2a72',
  mid: '#a83a68',
  low: '#e2603a',
  horizon: '#f7b733',
  sunCore: '#ffe9a3',
  sunGlow: '#ff9d45',
  farBuilding: '#5b3a7d',
  nearBuilding: '#3c2358',
  windowLit: '#ffd97a',
  roofTop: '#4a4356',
  roofFace: '#332e3d',
  roofLine: '#6b6480',
};
