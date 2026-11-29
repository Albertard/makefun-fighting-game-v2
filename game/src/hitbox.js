// Strike geometry: where bodies and attacks are, and whether they meet.
// All boxes are axis-aligned, in canvas pixels, y growing downwards.
// A fighter's feet sit at (x, y); the body box rises from there.

import { ARENA, MOVES, PHYS, SPECIAL } from './config.js';

// The hurt box of a fighter standing, walking, jumping or blocking.
export function bodyBox(f) {
  const half = PHYS.bodyHalfWidth;
  const height = f.def.height;
  if (f.state === 'down' || f.state === 'ko') {
    // Lying flat: long and low.
    return {
      x: f.x - 62,
      y: f.y - 30,
      w: 124,
      h: 30,
    };
  }
  const crouch = f.state === 'block' ? 8 : 0;
  return {
    x: f.x - half,
    y: f.y - height + crouch,
    w: half * 2,
    h: height - crouch,
  };
}

// The strike box of an attack in its active frames. Punches reach from the
// shoulder, kicks from the hip and lower; both extend toward `facing`.
export function strikeBox(att, moveName) {
  const move = MOVES[moveName];
  const front = att.x + att.facing * PHYS.bodyHalfWidth;
  const reach = move.reach;
  const x = att.facing > 0 ? front : front - reach;
  const top =
    moveName === 'kick' ? att.y - 78 : att.y - att.def.height + 26;
  return { x, y: top, w: reach, h: move.height };
}

// The fireball's box, centred on the projectile.
export function projectileBox(p) {
  return {
    x: p.x - SPECIAL.radius,
    y: p.y - SPECIAL.radius,
    w: SPECIAL.radius * 2,
    h: SPECIAL.radius * 2,
  };
}

export function boxesOverlap(a, b) {
  return (
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
  );
}

// Keep two standing fighters from walking through each other.
export function separateBodies(a, b) {
  if (a.state === 'down' || a.state === 'ko') return;
  if (b.state === 'down' || b.state === 'ko') return;
  const minGap = PHYS.bodyHalfWidth * 2;
  const gap = b.x - a.x;
  if (Math.abs(gap) >= minGap) return;
  const push = (minGap - Math.abs(gap)) / 2;
  const dir = gap >= 0 ? 1 : -1;
  a.x = clamp(a.x - push * dir, ARENA.leftEdge, ARENA.rightEdge);
  b.x = clamp(b.x + push * dir, ARENA.leftEdge, ARENA.rightEdge);
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
