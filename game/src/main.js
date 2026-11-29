// Boot and the fixed-step loop: 60 fight frames a second, no more, no less.
// Wires input → match → renderer → audio, and stages the screenshot scenes
// when ?shot= is present. Exposes a small read-only handle on window for
// play-testing (state snapshots, never a cheat: it only reports).

import { createMatch } from './fight.js';
import { createInput } from './input.js';
import { createStage, drawFrame } from './render.js';
import { createAudio } from './audio.js';
import { readShotParams, setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const { shot, seed } = readShotParams();
const match = createMatch(seed);
const stage = createStage(match.rng);
const input = createInput(canvas);
const audio = createAudio();

let shotReady = false;
let lastTime = 0;
let accumulator = 0;
const STEP_MS = 1000 / 60;

// Drain the match's event queue into sounds.
function playEvents() {
  for (const event of match.events) {
    switch (event.type) {
      case 'hit':
        if (event.move === 'kick') audio.kick();
        else audio.punch();
        break;
      case 'block':
        audio.block();
        break;
      case 'fireball':
        audio.fireball();
        break;
      case 'ko':
        audio.ko();
        break;
      case 'combo':
        audio.combo(event.count);
        break;
      case 'jump':
        audio.jump();
        break;
      default:
        break;
    }
  }
  match.events.length = 0;
}

function stepOnce() {
  const io = {
    pads: input.poll(),
    modeKey: input.modeKey(),
    start: input.startTapped(),
    pause: input.pauseTapped(),
    restart: input.restartTapped(),
    click: input.takeClick(),
  };
  if (io.start || io.modeKey || io.click) audio.unlock();
  match.step(io);
  playEvents();
  input.endFrame();
}

function render() {
  drawFrame(ctx, match, stage);
}

// Read-only snapshot for the play-test harness and for curious players.
window.__rooftop = {
  get screen() {
    return match.screen;
  },
  get paused() {
    return match.paused;
  },
  get mode() {
    return match.mode;
  },
  get round() {
    return match.round;
  },
  get timerSeconds() {
    return Math.max(0, Math.ceil(match.timerFrames / 60));
  },
  get fighters() {
    return match.fighters.map((f) => ({
      name: f.def.name,
      x: Math.round(f.x),
      hp: Math.round(f.hp * 10) / 10,
      meter: Math.round(f.meter),
      rounds: f.rounds,
      state: f.state,
      combo: f.comboCount,
    }));
  },
  get banner() {
    return match.banner ? match.banner.text : null;
  },
  get announce() {
    return match.announce ? match.announce.text : null;
  },
  get projectiles() {
    return match.projectiles.length;
  },
  get winner() {
    return match.winner ? match.winner.def.name : null;
  },
};

function frame(now) {
  requestAnimationFrame(frame);
  if (lastTime === 0) lastTime = now;
  let elapsed = now - lastTime;
  lastTime = now;
  // A tab that was hidden for a while must not fast-forward the fight.
  if (elapsed > 250) elapsed = 250;
  accumulator += elapsed;
  let steps = 0;
  while (accumulator >= STEP_MS && steps < 4) {
    stepOnce();
    accumulator -= STEP_MS;
    steps += 1;
  }
  if (steps === 4) accumulator = 0;
  render();
  if (shot && !shotReady) {
    shotReady = true;
    window.__shotReady = true;
  }
}

if (shot) {
  // A screenshot scene: stage it, render once, and signal readiness.
  if (setupShot(match, shot)) {
    render();
    window.__shotReady = true;
    shotReady = true;
  } else {
    requestAnimationFrame(frame);
  }
} else {
  requestAnimationFrame(frame);
}
