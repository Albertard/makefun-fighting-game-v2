// The match: screens, rounds, timer, fighter physics and the KO sequence.
// Screens: title → intro ("ROUND n") → fight → ko ("K.O.!", slow motion)
// → roundEnd (round card) → intro … → over (winner + rematch).
// One step() call advances exactly one 1/60s frame.

import { ARENA, FIGHTERS, MATCH, MOVES, PHYS, SPECIAL } from './config.js';
import { makeRng } from './random.js';
import { createBrain } from './ai.js';
import { clamp, separateBodies } from './hitbox.js';
import {
  spawnDust,
  stepParticles,
  stepProjectiles,
  testStrike,
  throwFireball,
  tickCombos,
} from './combat.js';

const MOVE_DATA = {
  punch: MOVES.punch,
  kick: MOVES.kick,
  // Throwing a fireball is an attack too: a short wind-up, then the ball.
  special: { startup: 10, active: 2, recover: 16 },
};

const START_X = { left: 430, right: 850 };
const TITLE_X = { left: 480, right: 800 };

export function makeFighter(def, x, facing) {
  return {
    def,
    x,
    y: ARENA.floor,
    vx: 0,
    vy: 0,
    facing,
    hp: 100,
    meter: 0,
    rounds: 0,
    state: 'idle',
    frame: 0,
    move: null,
    struck: false,
    stunLeft: 0,
    onGround: true,
    comboCount: 0,
    comboTimer: 0,
    comboBest: 0,
  };
}

export function createMatch(seed) {
  const rng = makeRng(seed);
  const match = {
    seed,
    rng,
    screen: 'title',
    paused: false,
    frozen: false,
    mode: 'two',
    lastMode: 'two',
    brain: null,
    fighters: [
      makeFighter(FIGHTERS.raka, TITLE_X.left, 1),
      makeFighter(FIGHTERS.bimo, TITLE_X.right, -1),
    ],
    round: 1,
    timerFrames: MATCH.roundSeconds * MATCH.framesPerSecond,
    introTimer: 0,
    cryTimer: 0,
    koTimer: 0,
    cardTimer: 0,
    koTick: 0,
    projectiles: [],
    particles: [],
    events: [],
    hitstop: 0,
    shake: 0,
    banner: null,
    announce: null,
    winner: null,
    roundWinner: null,
    frame: 0,
    floor: ARENA.floor,
  };

  // -- round / match flow -------------------------------------------------

  function resetRound() {
    const [a, b] = match.fighters;
    Object.assign(a, makeFighter(FIGHTERS.raka, START_X.left, 1), {
      rounds: a.rounds,
    });
    Object.assign(b, makeFighter(FIGHTERS.bimo, START_X.right, -1), {
      rounds: b.rounds,
    });
    match.projectiles = [];
    match.particles = [];
    match.timerFrames = MATCH.roundSeconds * MATCH.framesPerSecond;
    match.introTimer = MATCH.introFrames;
    match.cryTimer = 0;
    match.hitstop = 0;
    match.shake = 0;
    match.banner = null;
    match.announce = { text: `ROUND ${match.round}`, timer: MATCH.introFrames };
    match.screen = 'intro';
  }

  function startMatch(mode) {
    match.mode = mode;
    match.lastMode = mode;
    match.brain =
      mode === 'cpu-easy'
        ? createBrain('easy', match.rng)
        : mode === 'cpu-normal'
          ? createBrain('normal', match.rng)
          : mode === 'cpu-hard'
            ? createBrain('hard', match.rng)
            : null;
    match.round = 1;
    match.winner = null;
    match.roundWinner = null;
    match.fighters[0].rounds = 0;
    match.fighters[1].rounds = 0;
    match.paused = false;
    resetRound();
  }

  function toTitle() {
    match.screen = 'title';
    match.paused = false;
    match.winner = null;
    match.roundWinner = null;
    match.projectiles = [];
    match.particles = [];
    match.banner = null;
    match.announce = null;
    const [a, b] = match.fighters;
    Object.assign(a, makeFighter(FIGHTERS.raka, TITLE_X.left, 1), {
      rounds: 0,
    });
    Object.assign(b, makeFighter(FIGHTERS.bimo, TITLE_X.right, -1), {
      rounds: 0,
    });
  }

  function beginKo() {
    match.screen = 'ko';
    match.koTimer = MATCH.koFrames;
    match.koTick = 0;
    match.announce = { text: 'K.O.!', timer: MATCH.koFrames };
    match.shake = 9;
  }

  function endRound(winner) {
    match.roundWinner = winner;
    match.screen = 'roundEnd';
    match.cardTimer = MATCH.roundCardFrames;
    if (winner) {
      winner.rounds += 1;
      match.announce = {
        text: `${winner.def.name} TAKES ROUND ${match.round}`,
        timer: MATCH.roundCardFrames,
      };
      if (winner.rounds >= MATCH.roundsToWin) {
        match.winner = winner;
        match.screen = 'over';
        match.announce = {
          text: `${winner.def.name} WINS!`,
          timer: Infinity,
        };
      }
    } else {
      // A draw on time: nobody scores, the same round is fought again.
      match.announce = { text: 'DRAW', timer: MATCH.roundCardFrames };
    }
  }

  function nextRound() {
    if (match.winner) return;
    if (match.roundWinner) match.round += 1;
    resetRound();
  }

  // -- one fighter, one frame ---------------------------------------------

  function stepFighter(f, foe, pad) {
    // Knocked out: launched into the air, then lying flat.
    if (f.state === 'down') {
      f.vy += PHYS.gravity;
      f.y += f.vy;
      f.x += f.vx;
      f.vx *= 0.9;
      if (f.y >= ARENA.floor) {
        f.y = ARENA.floor;
        f.vy = 0;
        f.vx = 0;
        f.onGround = true;
        f.state = 'ko';
        spawnDust(match, f.x, f.y, 10);
      }
      return;
    }
    if (f.state === 'ko') return;

    // Reeling from a hit, or holding a blocked one.
    if (f.state === 'hit' || f.state === 'blockstun') {
      f.stunLeft -= 1;
      f.x += f.vx;
      f.vx *= PHYS.knockDecay;
      f.x = clamp(f.x, ARENA.leftEdge, ARENA.rightEdge);
      if (!f.onGround) {
        f.vy += PHYS.gravity;
        f.y += f.vy;
        if (f.y >= ARENA.floor) {
          f.y = ARENA.floor;
          f.vy = 0;
          f.onGround = true;
        }
      }
      if (f.stunLeft <= 0) {
        f.state = 'idle';
        f.frame = 0;
        f.vx = 0;
      }
      return;
    }

    // Mid-attack: count the move out, test the strike in its active frames.
    if (f.state === 'attack') {
      f.frame += 1;
      const data = MOVE_DATA[f.move];
      if (f.move === 'special' && f.frame === data.startup) {
        throwFireball(match, f);
      } else if (f.move !== 'special') {
        const active =
          f.frame >= data.startup && f.frame < data.startup + data.active;
        if (active) testStrike(match, f, foe, f.move);
      }
      if (f.frame >= data.startup + data.active + data.recover) {
        f.state = 'idle';
        f.frame = 0;
        f.move = null;
      }
      return;
    }

    // Free: face the opponent, then read the pad.
    if (f.onGround) {
      f.facing = foe.x >= f.x ? 1 : -1;
    }

    if (pad.block.held && f.onGround) {
      f.state = 'block';
      f.frame += 1;
      f.vx = 0;
    } else if (pad.left.held || pad.right.held) {
      const dir = pad.left.held ? -1 : 1;
      const speed = f.onGround
        ? f.def.walkSpeed
        : f.def.walkSpeed * PHYS.airControl;
      f.vx = dir * speed;
      f.x += f.vx;
      f.state = f.onGround ? 'walk' : 'jump';
      f.frame += 1;
    } else {
      f.vx = 0;
      f.state = f.onGround ? 'idle' : 'jump';
      f.frame += 1;
    }

    if (pad.jump.tapped && f.onGround) {
      f.vy = f.def.jumpSpeed;
      f.onGround = false;
      f.state = 'jump';
      f.frame = 0;
      match.events.push({ type: 'jump', by: f });
      spawnDust(match, f.x, f.y, 5);
    }

    if (f.onGround && !f.state.startsWith('attack')) {
      if (pad.punch.tapped) beginAttack(f, 'punch');
      else if (pad.kick.tapped) beginAttack(f, 'kick');
      else if (pad.special.tapped && f.meter >= SPECIAL.meterCost) {
        beginAttack(f, 'special');
      }
    }

    // Gravity and landing.
    if (!f.onGround) {
      f.vy += PHYS.gravity;
      f.y += f.vy;
      if (f.y >= ARENA.floor) {
        const hard = f.vy > 9;
        f.y = ARENA.floor;
        f.vy = 0;
        f.onGround = true;
        f.state = 'idle';
        f.frame = 0;
        if (hard) spawnDust(match, f.x, f.y, 8);
      }
    }
    f.x = clamp(f.x, ARENA.leftEdge, ARENA.rightEdge);
  }

  function beginAttack(f, move) {
    f.state = 'attack';
    f.frame = 0;
    f.move = move;
    f.struck = false;
    f.vx = 0;
  }

  // -- the frame step ------------------------------------------------------

  function stepFighters(pads) {
    const [a, b] = match.fighters;
    stepFighter(a, b, pads.p1);
    stepFighter(b, a, pads.p2);
    separateBodies(a, b);
  }

  function step(io) {
    match.frame += 1;

    // Global keys, whatever the screen.
    if (io.pause && match.screen !== 'title' && match.screen !== 'over') {
      match.paused = !match.paused;
      match.events.push({ type: 'pause', by: null });
    }
    if (io.restart && match.screen !== 'title') {
      startMatch(match.lastMode);
      return;
    }
    if (match.paused || match.frozen) return;

    if (match.screen === 'title') {
      if (io.modeKey) startMatch(io.modeKey);
      else if (io.start) startMatch(match.lastMode);
      else if (io.click) startMatch('two');
      match.fighters[0].frame += 1;
      match.fighters[1].frame += 1;
      stepParticles(match);
      return;
    }

    if (match.screen === 'over') {
      if (io.start) startMatch(match.lastMode);
      else if (io.pause) toTitle();
      stepParticles(match);
      return;
    }

    // A landed hit freezes everything for a few frames.
    if (match.hitstop > 0) {
      match.hitstop -= 1;
      stepParticles(match);
      return;
    }

    if (match.banner && --match.banner.timer <= 0) match.banner = null;
    if (match.announce && match.announce.timer !== Infinity) {
      match.announce.timer -= 1;
      if (match.announce.timer <= 0) match.announce = null;
    }
    if (match.shake > 0) match.shake = Math.max(0, match.shake - 0.6);

    if (match.screen === 'intro') {
      match.introTimer -= 1;
      if (match.introTimer <= 0) {
        match.screen = 'fight';
        match.cryTimer = MATCH.fightCryFrames;
        match.announce = { text: 'FIGHT!', timer: MATCH.fightCryFrames };
      }
      stepParticles(match);
      return;
    }

    if (match.screen === 'ko') {
      // Slow motion: fighters move one frame in three.
      match.koTick += 1;
      if (match.koTick % 3 === 0) stepFighters({ p1: idlePad(), p2: idlePad() });
      if (match.koTick % 2 === 0) stepProjectiles(match);
      stepParticles(match);
      match.koTimer -= 1;
      if (match.koTimer <= 0) {
        const loser = match.fighters.find((f) => f.hp <= 0);
        const winner = match.fighters.find((f) => f !== loser);
        endRound(winner);
      }
      return;
    }

    if (match.screen === 'roundEnd') {
      match.cardTimer -= 1;
      stepParticles(match);
      if (match.cardTimer <= 0) nextRound();
      return;
    }

    // The fight itself.
    if (match.cryTimer > 0) {
      match.cryTimer -= 1;
      stepParticles(match);
      return;
    }

    const pads = {
      p1: io.pads.p1,
      p2: match.brain
        ? match.brain.decide(match.fighters[1], match.fighters[0], match.frame)
        : io.pads.p2,
    };
    stepFighters(pads);
    stepProjectiles(match);
    stepParticles(match);
    tickCombos(match);

    match.timerFrames -= 1;
    if (match.timerFrames <= 0) {
      const [a, b] = match.fighters;
      if (a.hp === b.hp) endRound(null);
      else endRound(a.hp > b.hp ? a : b);
      return;
    }
    const loser = match.fighters.find((f) => f.hp <= 0);
    if (loser) beginKo();
  }

  function idlePad() {
    const n = () => ({ held: false, tapped: false });
    return {
      left: n(),
      right: n(),
      jump: n(),
      block: n(),
      punch: n(),
      kick: n(),
      special: n(),
    };
  }

  match.startMatch = startMatch;
  match.toTitle = toTitle;
  match.step = step;
  match.resetRound = resetRound;
  // Exposed for the screenshot scenes, which stage a fight by hand.
  match._beginKo = beginKo;
  match._endRound = endRound;
  match._makeFighter = makeFighter;
  return match;
}
