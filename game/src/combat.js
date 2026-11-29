// Hit resolution: what happens when a strike or a fireball connects.
// Damage, blocking, knockback, meter, combos, hitstop, shake and sparks all
// live here so fight.js only has to ask "did it hit?" and move on.
//
// Combo rules (see config COMBO): a landed hit extends the attacker's chain
// if it comes inside the window; every hit after the first deals 10% less,
// never below half. Getting hit — or having a hit blocked — breaks the
// victim's / attacker's chain respectively.

import { BLOCK, COMBO, MOVES, SPECIAL } from './config.js';
import { bodyBox, boxesOverlap, projectileBox, strikeBox } from './hitbox.js';

// Base damage of a move for this fighter, before combo scaling.
function baseDamage(att, moveName) {
  if (moveName === 'punch') return att.def.punchDamage;
  if (moveName === 'kick') return att.def.kickDamage;
  if (moveName === 'fireball') return SPECIAL.damage;
  return 0;
}

function moveStats(moveName) {
  if (moveName === 'fireball') {
    return { stun: SPECIAL.stun, push: SPECIAL.push, stop: SPECIAL.stop };
  }
  const m = MOVES[moveName];
  return { stun: m.stun, push: m.push, stop: m.stop };
}

// Is the defender actually blocking this attack? They must be holding block,
// on the ground, and facing the attacker.
export function isBlocking(def, att) {
  if (def.state !== 'block') return false;
  if (!def.onGround) return false;
  const towardAttacker = Math.sign(att.x - def.x) || 1;
  return def.facing === towardAttacker;
}

// One hit lands. Mutates both fighters and the match's fx fields.
export function landHit(world, att, def, moveName) {
  const stats = moveStats(moveName);
  const blocked = isBlocking(def, att);

  // The attacker's chain grows; a blocked hit ends it instead.
  if (blocked) {
    att.comboCount = 0;
    att.comboTimer = 0;
  } else {
    if (att.comboTimer > 0 && att.comboCount > 0) {
      att.comboCount += 1;
    } else {
      att.comboCount = 1;
    }
    att.comboTimer = COMBO.window;
    if (att.comboCount > att.comboBest) att.comboBest = att.comboCount;
  }

  // Damage: combo decay applies to clean hits only.
  let damage = baseDamage(att, moveName);
  if (!blocked && att.comboCount > 1) {
    const scale = Math.max(
      COMBO.floor,
      1 - COMBO.decayPerHit * (att.comboCount - 1),
    );
    damage = damage * scale;
  }
  if (blocked) {
    damage = Math.max(BLOCK.chip, damage * BLOCK.factor);
  }
  damage = Math.round(damage * 10) / 10;

  def.hp = Math.max(0, def.hp - damage);
  def.meter = Math.min(100, def.meter + (blocked ? 3 : 5));
  att.meter = Math.min(
    100,
    att.meter + (blocked ? 2 : MOVES[moveName]?.meterGain ?? 7),
  );

  // Being hit breaks the defender's own chain.
  if (!blocked) {
    def.comboCount = 0;
    def.comboTimer = 0;
  }

  const dir = Math.sign(def.x - att.x) || 1;
  if (def.hp <= 0) {
    def.state = 'down';
    def.frame = 0;
    def.vx = dir * stats.push * 1.6;
    def.vy = -6;
    def.onGround = false;
  } else if (blocked) {
    def.state = 'blockstun';
    def.frame = 0;
    def.stunLeft = BLOCK.stun;
    def.vx = dir * BLOCK.push;
  } else {
    def.state = 'hit';
    def.frame = 0;
    def.stunLeft = stats.stun;
    def.vx = dir * stats.push;
  }

  // Feel: freeze the fight briefly, shake the camera, throw sparks.
  world.hitstop = Math.max(world.hitstop, stats.stop);
  world.shake = Math.max(world.shake, blocked ? 2 : 5);
  const box = bodyBox(def);
  const hx = att.facing > 0 ? box.x + 6 : box.x + box.w - 6;
  const hy = box.y + box.h * 0.35;
  spawnSparks(world, hx, hy, blocked ? 6 : 12, blocked ? '#9fd8ff' : '#ffd23f');

  // Tell the outer loop what to play and announce.
  if (def.hp <= 0) {
    world.events.push({ type: 'ko', by: att });
  } else if (blocked) {
    world.events.push({ type: 'block', by: att });
  } else {
    world.events.push({ type: 'hit', by: att, move: moveName });
    if (att.comboCount >= COMBO.calloutAt) {
      world.events.push({ type: 'combo', by: att, count: att.comboCount });
      world.banner = {
        text: `${att.def.name} — ${att.comboCount}-HIT COMBO!`,
        timer: 75,
      };
    }
  }
  return { damage, blocked };
}

// A fighter with a full meter throws a fireball.
export function throwFireball(world, f) {
  if (f.meter < SPECIAL.meterCost) return false;
  f.meter = 0;
  const y = world.floor - SPECIAL.heightAboveFloor;
  world.projectiles.push({
    x: f.x + f.facing * 40,
    y,
    vx: f.facing * SPECIAL.speed,
    owner: f,
    radius: SPECIAL.radius,
  });
  world.events.push({ type: 'fireball', by: f });
  spawnSparks(world, f.x + f.facing * 46, y, 8, '#ff9d45');
  return true;
}

// Move projectiles and test them against the opposing fighter.
export function stepProjectiles(world) {
  const [a, b] = world.fighters;
  for (const p of world.projectiles) {
    p.x += p.vx;
    const foe = p.owner === a ? b : a;
    if (foe.state === 'down' || foe.state === 'ko') continue;
    if (foe.hp <= 0) continue;
    if (boxesOverlap(projectileBox(p), bodyBox(foe))) {
      p.dead = true;
      landHit(world, p.owner, foe, 'fireball');
    }
  }
  world.projectiles = world.projectiles.filter(
    (p) => !p.dead && p.x > -40 && p.x < 1320,
  );
}

// Combo timers tick down; an expired window drops the chain.
export function tickCombos(world) {
  for (const f of world.fighters) {
    if (f.comboTimer > 0) {
      f.comboTimer -= 1;
      if (f.comboTimer === 0) f.comboCount = 0;
    }
  }
}

export function spawnSparks(world, x, y, count, color) {
  for (let i = 0; i < count; i++) {
    const a = world.rng.range(0, Math.PI * 2);
    const sp = world.rng.range(2, 7);
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 1.5,
      life: world.rng.int(10, 20),
      maxLife: 20,
      size: world.rng.range(2, 5),
      color,
      gravity: 0.25,
      kind: 'spark',
    });
  }
}

export function spawnDust(world, x, y, count) {
  for (let i = 0; i < count; i++) {
    world.particles.push({
      x: x + world.rng.range(-14, 14),
      y: y - world.rng.range(0, 4),
      vx: world.rng.range(-1.2, 1.2),
      vy: world.rng.range(-1.4, -0.2),
      life: world.rng.int(14, 26),
      maxLife: 26,
      size: world.rng.range(3, 7),
      color: '#8d86a3',
      gravity: 0.08,
      kind: 'dust',
    });
  }
}

export function stepParticles(world) {
  for (const p of world.particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.gravity;
    p.life -= 1;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

// Test one attacker's active strike against the defender, once per swing.
export function testStrike(world, att, def, moveName) {
  if (att.struck) return false;
  if (def.state === 'down' || def.state === 'ko') return false;
  if (!boxesOverlap(strikeBox(att, moveName), bodyBox(def))) return false;
  att.struck = true;
  landHit(world, att, def, moveName);
  return true;
}
