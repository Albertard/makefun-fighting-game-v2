// Everything on screen: the sunset stage, the fighters, the HUD and the
// screens. All drawing is plain canvas 2D, no images, no external assets.
// The stage decor (buildings, windows, clouds) is generated once from the
// match seed so every run with the same seed paints the same roof.

import { ARENA, SKY } from './config.js';

// -- stage generation -------------------------------------------------------

function makeBuildings(rng, count, minW, maxW, minH, maxH, color) {
  const list = [];
  let x = -30;
  for (let i = 0; i < count && x < 1340; i++) {
    const w = rng.range(minW, maxW);
    const h = rng.range(minH, maxH);
    const windows = [];
    const cols = Math.floor(w / 26);
    const rows = Math.floor(h / 34);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rng.chance(0.32)) {
          windows.push({
            x: x + 10 + c * 26,
            y: ARENA.floor - h + 14 + r * 34,
          });
        }
      }
    }
    // A few rooftops carry a blinking beacon or a water tank.
    const beacon = rng.chance(0.22);
    list.push({ x, w, h, windows, color, beacon });
    x += w + rng.range(10, 60);
  }
  return list;
}

export function createStage(rng) {
  return {
    far: makeBuildings(rng, 16, 70, 130, 100, 260, SKY.farBuilding),
    near: makeBuildings(rng, 12, 90, 170, 150, 320, SKY.nearBuilding),
    clouds: Array.from({ length: 5 }, (_, i) => ({
      x: rng.range(0, 1280),
      y: rng.range(60, 210),
      rx: rng.range(70, 150),
      ry: rng.range(12, 22),
      speed: rng.range(0.08, 0.3),
      shade: i % 2 === 0 ? 'rgba(122, 90, 120, 0.55)' : 'rgba(90, 62, 96, 0.5)',
    })),
    sun: { x: 655, y: 468, r: 54 },
  };
}

// -- small drawing helpers --------------------------------------------------

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function outlinedText(ctx, text, x, y, font, fill, stroke, lw, align) {
  ctx.font = font;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

// -- the stage ---------------------------------------------------------------

function drawSky(ctx, stage, frame) {
  const g = ctx.createLinearGradient(0, 0, 0, ARENA.floor);
  g.addColorStop(0, SKY.top);
  g.addColorStop(0.35, SKY.upper);
  g.addColorStop(0.62, SKY.mid);
  g.addColorStop(0.85, SKY.low);
  g.addColorStop(1, SKY.horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ARENA.width, ARENA.floor + 2);

  // Low sun, half sunk behind the skyline.
  const glow = ctx.createRadialGradient(
    stage.sun.x,
    stage.sun.y,
    10,
    stage.sun.x,
    stage.sun.y,
    190,
  );
  glow.addColorStop(0, 'rgba(255, 190, 90, 0.85)');
  glow.addColorStop(0.5, 'rgba(255, 140, 70, 0.35)');
  glow.addColorStop(1, 'rgba(255, 140, 70, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(stage.sun.x - 200, stage.sun.y - 200, 400, 400);
  disc(ctx, stage.sun.x, stage.sun.y, stage.sun.r, SKY.sunCore);
  disc(ctx, stage.sun.x, stage.sun.y, stage.sun.r - 12, '#fff3c4');

  // Slow clouds drifting across the dusk.
  for (const c of stage.clouds) {
    const cx = (((c.x + frame * c.speed) % 1600) + 1600) % 1600 - 160;
    ctx.fillStyle = c.shade;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBuildings(ctx, list, frame) {
  for (const b of list) {
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, ARENA.floor - b.h, b.w, b.h);
    ctx.fillStyle = SKY.windowLit;
    for (const win of b.windows) {
      ctx.globalAlpha = 0.85;
      ctx.fillRect(win.x, win.y, 7, 10);
    }
    ctx.globalAlpha = 1;
    if (b.beacon) {
      const on = Math.floor(frame / 30) % 2 === 0;
      disc(
        ctx,
        b.x + b.w / 2,
        ARENA.floor - b.h - 6,
        4,
        on ? '#ff5a4e' : '#7a2a26',
      );
    }
  }
}

function drawRoof(ctx, frame) {
  // The slab the fighters stand on.
  ctx.fillStyle = SKY.roofTop;
  ctx.fillRect(0, ARENA.floor, ARENA.width, ARENA.height - ARENA.floor);
  ctx.fillStyle = SKY.roofLine;
  ctx.fillRect(0, ARENA.floor, ARENA.width, 4);
  ctx.fillStyle = SKY.roofFace;
  ctx.fillRect(0, ARENA.floor + 4, ARENA.width, ARENA.height - ARENA.floor - 4);
  // Seams and stains on the concrete.
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 2;
  for (const y of [652, 692]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA.width, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(300, 668, 150, 6);
  ctx.fillRect(900, 640, 110, 5);

  // Vent box, left.
  ctx.fillStyle = '#2c2536';
  ctx.fillRect(28, 556, 82, 48);
  ctx.fillStyle = '#4a4356';
  ctx.fillRect(28, 556, 82, 8);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(40, 572 + i * 9);
    ctx.lineTo(98, 572 + i * 9);
    ctx.stroke();
  }

  // Antenna, right, with a blinking tip.
  ctx.strokeStyle = '#241d2e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(1180, ARENA.floor);
  ctx.lineTo(1180, 468);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(1162, 496);
  ctx.lineTo(1198, 496);
  ctx.moveTo(1166, 522);
  ctx.lineTo(1194, 522);
  ctx.stroke();
  const on = Math.floor(frame / 28) % 2 === 0;
  disc(ctx, 1180, 464, 6, on ? '#ff5a4e' : '#5a1f1c');
}

// -- the fighters ------------------------------------------------------------

function poseFor(f) {
  // Joint targets in local space: origin at the feet, +x toward facing.
  const p = {
    lean: 0,
    hip: { x: 0, y: -80 },
    shoulder: { x: 2, y: -124 },
    head: { x: 6, y: -148 },
    footA: { x: -16, y: 0 },
    footB: { x: 16, y: 0 },
    handA: { x: 22, y: -106 },
    handB: { x: 12, y: -94 },
    kickFoot: null,
    punchHand: null,
  };
  const t = f.frame;
  switch (f.state) {
    case 'walk': {
      const s = Math.sin(t * 0.28);
      p.footA = { x: -16 + s * 16, y: -Math.max(0, Math.cos(t * 0.28)) * 7 };
      p.footB = { x: 16 - s * 16, y: -Math.max(0, -Math.cos(t * 0.28)) * 7 };
      p.handA = { x: 20, y: -108 };
      p.handB = { x: 10, y: -96 };
      break;
    }
    case 'jump':
      p.footA = { x: -12, y: -30 };
      p.footB = { x: 16, y: -20 };
      p.handA = { x: 24, y: -128 };
      p.handB = { x: 4, y: -118 };
      break;
    case 'attack': {
      if (f.move === 'punch') {
        const ext = Math.min(1, Math.max(0, (t - 2) / 4));
        p.punchHand = { x: 20 + 48 * ext, y: -116 };
        p.lean = 0.08;
      } else if (f.move === 'kick') {
        const ext = Math.min(1, Math.max(0, (t - 7) / 4));
        p.kickFoot = { x: 18 + 74 * ext, y: -66 };
        p.footB = { x: -14, y: 0 };
        p.lean = -0.16;
        p.handA = { x: 6, y: -112 };
        p.handB = { x: -6, y: -100 };
      } else {
        // Fireball wind-up: both hands pull back, then thrust forward.
        const ext = Math.min(1, Math.max(0, (t - 8) / 3));
        p.handA = { x: -6 + 44 * ext, y: -112 };
        p.handB = { x: -2 + 40 * ext, y: -100 };
        p.lean = 0.1;
      }
      break;
    }
    case 'block':
      p.handA = { x: 28, y: -118 };
      p.handB = { x: 32, y: -98 };
      p.lean = -0.06;
      break;
    case 'blockstun':
      p.handA = { x: 26, y: -116 };
      p.handB = { x: 30, y: -98 };
      p.lean = -0.14;
      break;
    case 'hit':
      p.lean = 0.3;
      p.handA = { x: 2, y: -132 };
      p.handB = { x: -8, y: -120 };
      p.footA = { x: -20, y: 0 };
      p.footB = { x: 12, y: -4 };
      break;
    default: {
      // Idle: a slow guard bob.
      const bob = Math.sin(t * 0.07) * 2;
      p.hip.y += bob * 0.4;
      p.shoulder.y += bob;
      p.head.y += bob;
      p.handA.y += bob;
      p.handB.y += bob;
      break;
    }
  }
  return p;
}

function drawFighter(ctx, f, scale = 1) {
  const d = f.def;
  // Soft shadow on the roof.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, ARENA.floor + 10, 46 * scale, 8 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(f.x, f.y);

  if (f.state === 'down' || f.state === 'ko') {
    // Lying flat on the roof, head toward the facing side.
    ctx.scale(f.facing, 1);
    ctx.rotate(0);
    ctx.fillStyle = d.gi;
    rr(ctx, -58, -26, 96, 26, 10);
    ctx.fill();
    ctx.fillStyle = d.trim;
    ctx.fillRect(-8, -26, 10, 26);
    disc(ctx, 48, -14, 15, d.skin);
    ctx.fillStyle = d.hair;
    ctx.beginPath();
    ctx.arc(48, -16, 15, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.headband;
    ctx.fillRect(34, -20, 28, 6);
    limb(ctx, -56, -8, -78, 2, 11, d.giDark);
    limb(ctx, -56, -16, -74, -12, 11, d.giDark);
    ctx.restore();
    return;
  }

  const p = poseFor(f);
  ctx.scale(f.facing * scale, scale);
  ctx.rotate(p.lean);

  // Legs: gi trousers.
  limb(ctx, p.hip.x, p.hip.y, p.kickFoot ? p.kickFoot.x : p.footA.x, p.kickFoot ? p.kickFoot.y : p.footA.y, 13, d.giDark);
  if (!p.kickFoot) {
    limb(ctx, p.hip.x, p.hip.y, p.footB.x, p.footB.y, 13, d.giDark);
  } else {
    limb(ctx, p.hip.x, p.hip.y, p.footB.x, p.footB.y, 13, d.giDark);
  }
  // Feet.
  disc(ctx, p.kickFoot ? p.kickFoot.x : p.footA.x, (p.kickFoot ? p.kickFoot.y : p.footA.y) - 2, 7, d.skin);
  disc(ctx, p.footB.x, p.footB.y - 2, 7, d.skin);

  // Torso: the gi top with a belt.
  ctx.fillStyle = d.gi;
  rr(ctx, -24, -132, 48, 58, 12);
  ctx.fill();
  ctx.fillStyle = d.giDark;
  ctx.fillRect(-24, -104, 48, 6);
  ctx.fillStyle = d.trim;
  ctx.fillRect(-24, -82, 48, 10);

  // Arms: back arm first, then the striking arm on top.
  limb(ctx, p.shoulder.x, p.shoulder.y, p.handB.x, p.handB.y, 11, d.giDark);
  disc(ctx, p.handB.x, p.handB.y, 7, d.skin);
  const handA = p.punchHand || p.handA;
  limb(ctx, p.shoulder.x, p.shoulder.y, handA.x, handA.y, 11, d.gi);
  disc(ctx, handA.x, handA.y, 8, d.skin);

  // Head with hair and a knotted headband, tails fluttering.
  disc(ctx, p.head.x, p.head.y, 16, d.skin);
  ctx.fillStyle = d.hair;
  ctx.beginPath();
  ctx.arc(p.head.x, p.head.y - 2, 16, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.fillStyle = d.headband;
  ctx.fillRect(p.head.x - 16, p.head.y - 8, 32, 7);
  const flutter = Math.sin(f.frame * 0.2) * 3;
  limb(ctx, p.head.x - 14, p.head.y - 4, p.head.x - 30, p.head.y + 2 + flutter, 4, d.headband);
  limb(ctx, p.head.x - 14, p.head.y - 2, p.head.x - 28, p.head.y + 10 - flutter, 4, d.headband);

  ctx.restore();
}

// -- projectiles, particles ---------------------------------------------------

function drawProjectiles(ctx, match) {
  for (const p of match.projectiles) {
    const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 34);
    glow.addColorStop(0, 'rgba(255, 240, 180, 0.95)');
    glow.addColorStop(0.35, 'rgba(255, 157, 69, 0.85)');
    glow.addColorStop(1, 'rgba(255, 90, 30, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 34, 0, Math.PI * 2);
    ctx.fill();
    disc(ctx, p.x, p.y, 13, '#ffcf5e');
    disc(ctx, p.x, p.y, 7, '#fff3c4');
  }
}

function drawParticles(ctx, match) {
  for (const p of match.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    if (p.kind === 'spark') {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    } else {
      disc(ctx, p.x, p.y, p.size * a + 1, p.color);
    }
  }
  ctx.globalAlpha = 1;
}

// -- HUD ----------------------------------------------------------------------

function healthGradient(ctx, x, w) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#ffd23f');
  g.addColorStop(0.7, '#ff9d2e');
  g.addColorStop(1, '#ff5a3c');
  return g;
}

function drawHud(ctx, match) {
  const [a, b] = match.fighters;
  ctx.textBaseline = 'alphabetic';

  // RAKA, left side.
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(a.def.name, 36, 28);
  ctx.strokeStyle = '#f5f0ff';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 430, 26);
  ctx.fillStyle = '#3d0f16';
  ctx.fillRect(38, 38, 426, 22);
  ctx.fillStyle = healthGradient(ctx, 38, 426);
  ctx.fillRect(38, 38, 426 * Math.max(0, a.hp / 100), 22);
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(48 + i * 26, 80, 8, 0, Math.PI * 2);
    if (i < a.rounds) {
      ctx.fillStyle = '#ffd23f';
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // Meter.
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(36, 94, 430, 10);
  ctx.fillStyle = '#1c1626';
  ctx.fillRect(37, 95, 428, 8);
  ctx.fillStyle = '#ff9f1c';
  ctx.fillRect(37, 95, 428 * (a.meter / 100), 8);
  if (a.meter >= 100) {
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(`SPECIAL READY — ${a.def.specialKey}`, 36, 124);
  }
  if (a.comboCount >= 2) {
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(`x${a.comboCount} COMBO`, 36, 146);
  }

  // BIMO, right side, mirrored.
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(b.def.name, 1244, 28);
  ctx.strokeStyle = '#f5f0ff';
  ctx.lineWidth = 2;
  ctx.strokeRect(814, 36, 430, 26);
  ctx.fillStyle = '#3d0f16';
  ctx.fillRect(816, 38, 426, 22);
  ctx.fillStyle = healthGradient(ctx, 816, 426);
  const bw = 426 * Math.max(0, b.hp / 100);
  ctx.fillRect(816 + 426 - bw, 38, bw, 22);
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(1232 - i * 26, 80, 8, 0, Math.PI * 2);
    if (i < b.rounds) {
      ctx.fillStyle = '#ffd23f';
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(814, 94, 430, 10);
  ctx.fillStyle = '#1c1626';
  ctx.fillRect(815, 95, 428, 8);
  ctx.fillStyle = '#4db2ff';
  const mw = 428 * (b.meter / 100);
  ctx.fillRect(815 + 428 - mw, 95, mw, 8);
  if (b.meter >= 100) {
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(`SPECIAL READY — ${b.def.specialKey}`, 1244, 124);
  }
  if (b.comboCount >= 2) {
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(`x${b.comboCount} COMBO`, 1244, 146);
  }

  // Timer in the middle.
  disc(ctx, 640, 60, 35, '#1c1030');
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(640, 60, 35, 0, Math.PI * 2);
  ctx.stroke();
  const secs = Math.max(0, Math.ceil(match.timerFrames / 60));
  outlinedText(ctx, String(secs), 640, 62, '900 30px system-ui, sans-serif', '#ffffff', '#1c1030', 4);
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a3';
  ctx.fillText(`ROUND ${match.round}`, 640, 114);
}

// -- screens ------------------------------------------------------------------

function drawTitle(ctx, match) {
  outlinedText(ctx, 'ROOFTOP', 640, 132, '900 96px system-ui, sans-serif', '#ffd23f', '#1c1030', 12);
  outlinedText(ctx, 'RUMBLE', 640, 228, '900 96px system-ui, sans-serif', '#ff6b35', '#1c1030', 12);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('A two-player rooftop fighting game — RAKA vs BIMO, best of 3 rounds', 640, 292);
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a3';
  ctx.fillText('Press  1  for 2 PLAYERS      Press  2 / 3 / 4  for VS CPU (Normal / Easy / Hard)', 640, 336);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = '#cfc4e8';
  ctx.fillText('or click a fighter to start a 2-player match', 640, 368);

  // Controls panel.
  ctx.fillStyle = 'rgba(20, 12, 36, 0.74)';
  rr(ctx, 240, 396, 800, 186, 14);
  ctx.fill();
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const rows = [
    ['P1 — RAKA', 'A / D move    W jump    S block    F punch    G kick    H special'],
    ['P2 — BIMO', '← / → move    ↑ jump    ↓ block    K punch    L kick    P special'],
    ['MATCH', '1 = 2 players    2/3/4 = vs CPU (Normal / Easy / Hard)    Esc pause    R rematch'],
    ['COMBO', 'chain hits within 1.5 s — 3+ hits earn a callout, later hits deal less'],
  ];
  rows.forEach((row, i) => {
    const y = 428 + i * 38;
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(row[0], 262, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(row[1], 372, y);
  });

  ctx.font = '600 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8e2f5';
  ctx.fillText('First to 2 rounds wins. Block cuts damage by 70%. Fill your meter for a fireball!', 640, 640);
}

function drawOver(ctx, match) {
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  const [a, b] = match.fighters;
  ctx.fillText(`Rounds  ${a.rounds} — ${b.rounds}`, 640, 420);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a3';
  ctx.fillText('Press Enter — rematch    ·    Esc — title', 640, 462);
}

// -- the frame ------------------------------------------------------------------

export function drawFrame(ctx, match, stage) {
  ctx.save();
  if (match.shake > 0) {
    const dx = Math.sin(match.frame * 47.3) * match.shake;
    const dy = Math.cos(match.frame * 39.7) * match.shake * 0.7;
    ctx.translate(dx, dy);
  }

  drawSky(ctx, stage, match.frame);
  drawBuildings(ctx, stage.far, match.frame);
  drawBuildings(ctx, stage.near, match.frame);
  drawRoof(ctx, match.frame);

  if (match.screen === 'title') {
    // Title first, fighters in front of the controls panel, slightly
    // smaller so they don't swallow the panel's text.
    drawTitle(ctx, match);
    for (const f of match.fighters) drawFighter(ctx, f, 0.85);
    drawParticles(ctx, match);
    ctx.restore();
    return;
  }

  for (const f of match.fighters) drawFighter(ctx, f);
  drawProjectiles(ctx, match);
  drawParticles(ctx, match);

  ctx.restore();

  drawHud(ctx, match);

  // Combo banner, centre stage.
  if (match.banner) {
    const pop = 1 + 0.25 * Math.max(0, (match.banner.timer - 60) / 15);
    ctx.save();
    ctx.translate(640, 208);
    ctx.scale(pop, pop);
    outlinedText(ctx, match.banner.text, 0, 0, '900 44px system-ui, sans-serif', '#ffd23f', '#1c1030', 8);
    ctx.restore();
  }

  // Big centre announcements: ROUND n, FIGHT!, K.O.!, round cards.
  if (match.announce) {
    const text = match.announce.text;
    const isKo = text === 'K.O.!';
    const isWin = text.endsWith('WINS!');
    const size = isKo || isWin ? 110 : 84;
    const fill = isKo ? '#ff4b3e' : isWin ? '#ffd23f' : '#ffffff';
    const y = isKo || isWin ? 300 : 300;
    outlinedText(ctx, text, 640, y, `900 ${size}px system-ui, sans-serif`, fill, '#1c1030', 12);
  }

  if (match.screen === 'over') drawOver(ctx, match);

  if (match.paused) {
    ctx.fillStyle = 'rgba(10, 6, 20, 0.62)';
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
    outlinedText(ctx, 'PAUSED', 640, 330, '900 84px system-ui, sans-serif', '#ffffff', '#1c1030', 10);
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a3';
    ctx.fillText('Esc — resume    ·    R — restart the match', 640, 400);
  }
}
