// The CPU opponent: three difficulties, one brain.
// Every `thinkEvery` frames the brain looks at the fight and picks a plan
// (approach, attack, block, jump away, throw a fireball), then holds that
// plan until the next think. Easy thinks slowly, almost never blocks and
// never throws a fireball; Hard thinks twice as fast as Normal, blocks most
// telegraphed attacks and punishes a whiffed move on sight.

import { MOVES } from './config.js';

const BRAINS = {
  easy: {
    label: 'Easy',
    thinkEvery: 26,
    blockChance: 0.08,
    specialChance: 0,
    aggression: 0.35,
    punishChance: 0.15,
    jumpChance: 0.05,
    mistakeChance: 0.3,
  },
  normal: {
    label: 'Normal',
    thinkEvery: 14,
    blockChance: 0.38,
    specialChance: 0.7,
    aggression: 0.55,
    punishChance: 0.45,
    jumpChance: 0.1,
    mistakeChance: 0.12,
  },
  hard: {
    label: 'Hard',
    thinkEvery: 7,
    blockChance: 0.62,
    specialChance: 0.9,
    aggression: 0.78,
    punishChance: 0.8,
    jumpChance: 0.16,
    mistakeChance: 0.03,
  },
};

export function createBrain(level, rng) {
  const tune = BRAINS[level] || BRAINS.normal;
  let thinkIn = 0;
  let plan = { left: false, right: false, block: false };
  let heldBlockUntil = 0;

  // A fresh, neutral pad: nothing held, nothing tapped.
  const emptyPad = () => ({
    left: { held: false, tapped: false },
    right: { held: false, tapped: false },
    jump: { held: false, tapped: false },
    block: { held: false, tapped: false },
    punch: { held: false, tapped: false },
    kick: { held: false, tapped: false },
    special: { held: false, tapped: false },
  });

  return {
    level,
    label: tune.label,

    // me: this fighter's runtime state. foe: the opponent's. frame: the
    // match clock. Returns a pad shaped exactly like a human player's.
    decide(me, foe, frame) {
      const pad = emptyPad();
      if (me.state === 'hit' || me.state === 'down' || me.state === 'ko') {
        return pad;
      }

      const gap = foe.x - me.x;
      const dist = Math.abs(gap);
      const toward = gap > 0 ? 'right' : 'left';
      const away = gap > 0 ? 'left' : 'right';
      const foeAttacking =
        foe.state === 'attack' && foe.frame < MOVES[foe.move].startup + 2;
      const foeWhiffed =
        foe.state === 'attack' &&
        foe.frame >= MOVES[foe.move].startup + MOVES[foe.move].active &&
        dist < MOVES.kick.reach + 40;
      const foeRecovering = foe.state === 'hit' || foeWhiffed;

      thinkIn -= 1;
      if (thinkIn <= 0) {
        thinkIn = tune.thinkEvery;
        plan = { left: false, right: false, block: false };

        // Sometimes the CPU just does the wrong thing — more often on Easy.
        if (rng.chance(tune.mistakeChance)) {
          if (rng.chance(0.5)) plan[away] = true;
          return this.holdPlan(pad, plan);
        }

        // Block a telegraphed attack, or hold block a little longer.
        if (foeAttacking && dist < MOVES.kick.reach + 60) {
          if (rng.chance(tune.blockChance)) {
            plan.block = true;
            heldBlockUntil = frame + tune.thinkEvery + 6;
          }
        }

        // Punish: the foe just whiffed or is reeling — step in and hit.
        if (foeRecovering && dist < MOVES.kick.reach + 30) {
          if (rng.chance(tune.punishChance)) {
            plan[toward] = true;
            if (dist < MOVES.punch.reach) pad.punch.tapped = true;
            else pad.kick.tapped = true;
            return this.holdPlan(pad, plan);
          }
        }

        // Spend a full meter on a fireball from mid range.
        if (
          me.meter >= 100 &&
          dist > 200 &&
          rng.chance(tune.specialChance)
        ) {
          pad.special.tapped = true;
          return this.holdPlan(pad, plan);
        }

        // In range: attack. Close means punch, a step out means kick.
        if (dist <= MOVES.punch.reach + 6) {
          if (rng.chance(tune.aggression)) pad.punch.tapped = true;
          else if (rng.chance(0.4)) plan.block = true;
        } else if (dist <= MOVES.kick.reach + 6) {
          if (rng.chance(tune.aggression)) pad.kick.tapped = true;
          else plan[toward] = true;
        } else {
          // Out of range: walk in, sometimes hopping over a fireball.
          plan[toward] = true;
          if (foe.state === 'attack' && foe.move === 'special' && rng.chance(tune.jumpChance + 0.25)) {
            pad.jump.tapped = true;
          } else if (rng.chance(tune.jumpChance)) {
            pad.jump.tapped = true;
          }
        }
      }

      return this.holdPlan(pad, plan, frame, heldBlockUntil);
    },

    // Apply the standing plan to this frame's pad (movement + block).
    holdPlan(pad, standing, frame, blockUntil) {
      if (standing.left) pad.left.held = true;
      if (standing.right) pad.right.held = true;
      if (standing.block || (frame !== undefined && frame < blockUntil)) {
        pad.block.held = true;
      }
      return pad;
    },
  };
}
