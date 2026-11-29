// Screenshot scenes: deterministic staged moments, driven by ?shot=…&seed=N.
//   start — the title screen, fighters idle on the roof.
//   play  — a real 3-hit combo (punch, punch, kick) played through the
//           engine itself, frozen the moment the banner and sparks show.
//   end   — the KO moment: BIMO down, "K.O.!" on screen, RAKA standing.
// Each scene freezes the match (no more stepping) so the captured frame is
// exactly the staged one. Nothing here reads the clock or the network.

import { ARENA } from './config.js';

export function readShotParams() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  const seed = Number(q.get('seed') || '1') || 1;
  return { shot, seed };
}

function neutralPad() {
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

function tapPad(action) {
  const pad = neutralPad();
  pad[action] = { held: true, tapped: true };
  return pad;
}

function frameIo(p1, p2) {
  return {
    pads: { p1, p2 },
    modeKey: null,
    start: false,
    pause: false,
    restart: false,
    click: null,
  };
}

// Step the match a fixed number of frames with a scripted P1 input.
function playScript(match, script, totalFrames) {
  for (let f = 0; f < totalFrames; f++) {
    const action = script[f];
    const p1 = action ? tapPad(action) : neutralPad();
    match.step(frameIo(p1, neutralPad()));
  }
}

export function setupShot(match, name) {
  if (name === 'start') {
    // Title screen, frozen at a fixed frame so the clouds and the idle
    // bob are identical every time this scene is captured.
    match.frame = 30;
    match.fighters[0].frame = 30;
    match.fighters[1].frame = 30;
    match.frozen = true;
    return true;
  }

  if (name === 'play') {
    match.startMatch('two');
    const [a, b] = match.fighters;
    // Skip the intro cards and put the fighters in range.
    match.screen = 'fight';
    match.introTimer = 0;
    match.cryTimer = 0;
    match.announce = null;
    a.x = 600;
    a.y = ARENA.floor;
    a.facing = 1;
    b.x = 668;
    b.y = ARENA.floor;
    b.facing = -1;
    // Punch, punch, kick — each inside the 90-frame combo window.
    // Gaps leave room for hitstop so no tap is eaten mid-swing.
    const script = { 0: 'punch', 24: 'punch', 48: 'kick' };
    playScript(match, script, 66);
    // Stage the rest of the frame to read like a mid-fight shot.
    match.timerFrames = 57 * 60;
    a.meter = 100;
    b.meter = 82;
    a.hp = 56;
    match.frozen = true;
    return true;
  }

  if (name === 'end') {
    match.startMatch('two');
    const [a, b] = match.fighters;
    match.screen = 'ko';
    match.introTimer = 0;
    match.cryTimer = 0;
    match.announce = { text: 'K.O.!', timer: Infinity };
    match.koTimer = MATCH_KO_FREEZE;
    a.x = 630;
    a.y = ARENA.floor;
    a.facing = 1;
    a.state = 'idle';
    a.frame = 12;
    a.hp = 15;
    a.meter = 55;
    a.comboCount = 2;
    a.comboTimer = 90;
    b.x = 730;
    b.y = ARENA.floor;
    b.facing = -1;
    b.state = 'ko';
    b.frame = 0;
    b.hp = 0;
    b.meter = 60;
    match.timerFrames = 49 * 60;
    match.banner = null;
    match.frozen = true;
    return true;
  }

  return false;
}

// How long the KO card stays up in the staged end scene (unused by the
// frozen frame, kept as the scene's own constant).
const MATCH_KO_FREEZE = 150;
