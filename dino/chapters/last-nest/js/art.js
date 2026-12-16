/* Last Nest — procedural art. Every sprite is drawn with canvas paths;
   no image files are loaded. Functions take (ctx, x, y, opts) and draw
   centred on (x, y) unless stated. Also exposes the palette + backdrop. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LN = root.LN || {};
  root.LN.art = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PAL = {
    skyTop: '#101c2e', skyBottom: '#1d3350',
    moon: '#f7e7b2', moonGlow: 'rgba(247,231,178,0.18)',
    hillFar: '#15251f', hillNear: '#0f1c17',
    ground: '#182a20', groundLip: '#22392b',
    nestWood: '#4a3826', nestWoodDark: '#33261a',
    egg: '#f3ead2', eggShade: '#d9cba6', eggSpot: '#c9b98e',
    dinoBody: '#59a86b', dinoDark: '#3f7d4e', dinoBelly: '#a8d9b0',
    dinoEye: '#1c2b22',
    pteroBody: '#8a6fb8', pteroWing: '#6b5396', pteroBeak: '#f0b45e',
    meteorRock: '#6e5a49', meteorHot: '#ff8f4a', meteorCore: '#ffd27a',
    rexBody: '#a05a3c', rexDark: '#7c4128', rexBelly: '#d9a878',
    baby: '#7cc98d',
    warn: '#ffb35c', bad: '#ff7a6e', gold: '#f3d67a'
  };

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  // ---- backdrop -------------------------------------------------------
  // Deterministic hills/stars from a seed so the scene is stable per run.
  function drawBackdrop(c, W, H, groundY, seed) {
    const sky = c.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, PAL.skyTop);
    sky.addColorStop(1, PAL.skyBottom);
    c.fillStyle = sky;
    c.fillRect(0, 0, W, groundY);

    // stars (stable)
    let s = (seed >>> 0) || 7;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    c.fillStyle = 'rgba(223,232,242,0.75)';
    for (let i = 0; i < 42; i++) {
      const x = rnd() * W, y = rnd() * groundY * 0.7, r = rnd() * 1.3 + 0.4;
      c.globalAlpha = 0.3 + rnd() * 0.6;
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
    c.globalAlpha = 1;

    // moon with halo
    const mx = W * 0.82, my = groundY * 0.24;
    const halo = c.createRadialGradient(mx, my, 6, mx, my, 90);
    halo.addColorStop(0, PAL.moonGlow);
    halo.addColorStop(1, 'rgba(247,231,178,0)');
    c.fillStyle = halo;
    c.beginPath(); c.arc(mx, my, 90, 0, 7); c.fill();
    c.fillStyle = PAL.moon;
    c.beginPath(); c.arc(mx, my, 26, 0, 7); c.fill();
    c.fillStyle = 'rgba(200,180,120,0.5)';
    c.beginPath(); c.arc(mx - 8, my - 5, 5, 0, 7); c.fill();
    c.beginPath(); c.arc(mx + 7, my + 8, 3.4, 0, 7); c.fill();

    // hills
    c.fillStyle = PAL.hillFar;
    c.beginPath();
    c.moveTo(0, groundY);
    for (let x = 0; x <= W; x += 40) {
      const y = groundY - 46 - Math.sin(x * 0.008 + seed) * 26 - Math.sin(x * 0.021) * 12;
      c.lineTo(x, y);
    }
    c.lineTo(W, groundY); c.closePath(); c.fill();

    c.fillStyle = PAL.hillNear;
    c.beginPath();
    c.moveTo(0, groundY);
    for (let x = 0; x <= W; x += 30) {
      const y = groundY - 20 - Math.sin(x * 0.013 + seed * 2) * 14;
      c.lineTo(x, y);
    }
    c.lineTo(W, groundY); c.closePath(); c.fill();

    // ground
    c.fillStyle = PAL.ground;
    c.fillRect(0, groundY, W, H - groundY);
    c.fillStyle = PAL.groundLip;
    c.fillRect(0, groundY, W, 5);

    // scattered ferns
    c.fillStyle = PAL.dinoDark;
    for (let i = 0; i < 9; i++) {
      const fx = ((i * 137 + seed * 53) % (W - 60)) + 30;
      if (Math.abs(fx - W / 2) < 120) continue; // keep the nest area clear
      const fh = 12 + (i % 3) * 6;
      c.beginPath();
      c.moveTo(fx, groundY + 4);
      c.quadraticCurveTo(fx - 8, groundY - fh, fx - 14, groundY - fh - 4);
      c.quadraticCurveTo(fx - 4, groundY - fh + 2, fx, groundY + 4);
      c.fill();
      c.beginPath();
      c.moveTo(fx, groundY + 4);
      c.quadraticCurveTo(fx + 8, groundY - fh, fx + 14, groundY - fh - 4);
      c.quadraticCurveTo(fx + 4, groundY - fh + 2, fx, groundY + 4);
      c.fill();
    }
  }

  // ---- nest + eggs -----------------------------------------------------
  function drawNest(c, x, y, W) {
    // mound of twigs
    c.fillStyle = PAL.nestWoodDark;
    c.beginPath();
    c.ellipse(x, y + 10, W * 0.62, 20, 0, 0, 7);
    c.fill();
    c.fillStyle = PAL.nestWood;
    c.beginPath();
    c.ellipse(x, y + 4, W * 0.55, 16, 0, 0, 7);
    c.fill();
    // twig strokes
    c.strokeStyle = PAL.nestWoodDark;
    c.lineWidth = 3;
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      c.moveTo(x + i * (W * 0.14), y + 14);
      c.quadraticCurveTo(x + i * (W * 0.16) + 8, y + 2, x + i * (W * 0.15) + 2, y - 6);
      c.stroke();
    }
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath();
    c.ellipse(x, y + 2, W * 0.4, 9, 0, 0, 7);
    c.fill();
  }

  // egg: cracks 0 or 1, wobble phase for hatch animation
  function drawEgg(c, x, y, cracks, opts) {
    opts = opts || {};
    const scale = opts.scale === undefined ? 1 : opts.scale;
    const rot = opts.rot || 0;
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.scale(scale, scale);
    // shadow inside nest
    c.fillStyle = 'rgba(0,0,0,0.2)';
    c.beginPath(); c.ellipse(0, 12, 12, 4, 0, 0, 7); c.fill();
    // shell
    c.fillStyle = PAL.egg;
    c.beginPath();
    c.ellipse(0, 0, 11, 14, 0, 0, 7);
    c.fill();
    // shading
    c.fillStyle = PAL.eggShade;
    c.beginPath();
    c.ellipse(3, 3, 7, 10, 0.3, 0, 7);
    c.fill();
    // spots
    c.fillStyle = PAL.eggSpot;
    c.beginPath(); c.arc(-4, -5, 1.8, 0, 7); c.fill();
    c.beginPath(); c.arc(2, 6, 1.4, 0, 7); c.fill();
    // cracks
    if (cracks >= 1) {
      c.strokeStyle = '#8a7a58';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(-6, -6); c.lineTo(-2, -2); c.lineTo(-5, 2); c.lineTo(0, 5);
      c.stroke();
    }
    if (cracks >= 2) {
      c.beginPath();
      c.moveTo(7, -8); c.lineTo(3, -3); c.lineTo(8, 1); c.lineTo(4, 6);
      c.stroke();
      c.fillStyle = 'rgba(60,45,25,0.5)';
      c.beginPath(); c.ellipse(0, 2, 9, 11, 0, 0, 7); c.fill();
    }
    c.restore();
  }

  // ---- the parent dino (player) ---------------------------------------
  // facing: 1 right, -1 left. anim: run phase 0..1. airborne: bool.
  // slapT: 0..1 tail-slap animation progress (0 = idle).
  function drawDino(c, x, y, opts) {
    opts = opts || {};
    const facing = opts.facing || 1;
    const anim = opts.anim || 0;
    const airborne = !!opts.airborne;
    const slapT = opts.slapT || 0;
    const hurtT = opts.hurtT || 0;
    const legSwing = airborne ? 0.5 : Math.sin(anim * Math.PI * 2) * 0.7;

    c.save();
    c.translate(x, y);
    c.scale(facing, 1);
    if (hurtT > 0 && Math.floor(hurtT * 12) % 2 === 0) c.globalAlpha = 0.55;

    // tail (swings during slap)
    const tailA = slapT > 0 ? Math.sin(slapT * Math.PI) * 1.1 : Math.sin(anim * Math.PI * 2) * 0.12;
    c.save();
    c.translate(-26, -18);
    c.rotate(-0.5 + tailA);
    c.fillStyle = PAL.dinoDark;
    c.beginPath();
    c.moveTo(0, 6);
    c.quadraticCurveTo(-26, 2, -40, -8);
    c.quadraticCurveTo(-24, -8, 0, -6);
    c.closePath();
    c.fill();
    c.restore();

    // legs
    c.fillStyle = PAL.dinoDark;
    const legY = airborne ? 4 : 0;
    c.save();
    c.translate(-10, -8 + legY); c.rotate(legSwing * 0.5);
    roundRect(c, -4, 0, 9, 16, 4); c.fill();
    c.restore();
    c.save();
    c.translate(10, -8 + legY); c.rotate(-legSwing * 0.5);
    roundRect(c, -4, 0, 9, 16, 4); c.fill();
    c.restore();

    // body
    c.fillStyle = PAL.dinoBody;
    c.beginPath();
    c.ellipse(0, -22, 27, 19, -0.08, 0, 7);
    c.fill();
    // belly
    c.fillStyle = PAL.dinoBelly;
    c.beginPath();
    c.ellipse(4, -15, 15, 9, -0.15, 0, 7);
    c.fill();
    // back spikes
    c.fillStyle = PAL.dinoDark;
    for (let i = 0; i < 4; i++) {
      const sx = -18 + i * 10;
      c.beginPath();
      c.moveTo(sx, -36 + Math.abs(i - 1.5) * 2);
      c.lineTo(sx + 5, -44 + Math.abs(i - 1.5) * 3);
      c.lineTo(sx + 10, -36 + Math.abs(i - 1.5) * 2);
      c.closePath();
      c.fill();
    }

    // neck + head
    c.fillStyle = PAL.dinoBody;
    c.beginPath();
    c.moveTo(14, -30);
    c.quadraticCurveTo(30, -44, 34, -52);
    c.lineTo(44, -46);
    c.quadraticCurveTo(36, -32, 22, -22);
    c.closePath();
    c.fill();
    // head
    c.beginPath();
    c.ellipse(40, -52, 14, 10, 0.25, 0, 7);
    c.fill();
    // snout
    c.beginPath();
    c.ellipse(52, -50, 8, 5.5, 0.15, 0, 7);
    c.fill();
    // eye
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(42, -55, 4, 0, 7); c.fill();
    c.fillStyle = PAL.dinoEye;
    c.beginPath(); c.arc(43.4, -55, 2.1, 0, 7); c.fill();
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(44.2, -56, 0.8, 0, 7); c.fill();
    // nostril + smile
    c.fillStyle = PAL.dinoDark;
    c.beginPath(); c.arc(57, -51, 1.2, 0, 7); c.fill();
    c.strokeStyle = PAL.dinoDark;
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(50, -47, 5, 0.3, 1.4);
    c.stroke();

    // arms
    c.fillStyle = PAL.dinoDark;
    c.save();
    c.translate(16, -22);
    c.rotate(0.5 + (airborne ? -0.9 : Math.sin(anim * Math.PI * 2) * 0.3));
    roundRect(c, -2, 0, 6, 12, 3); c.fill();
    c.restore();

    c.restore();
  }

  // ---- pterosaur -------------------------------------------------------
  // flap 0..1 wing phase; carrying: egg in claws; state handled by caller.
  function drawPtero(c, x, y, opts) {
    opts = opts || {};
    const flap = opts.flap || 0;
    const dir = opts.dir || -1; // facing
    const hurt = !!opts.hurt;
    c.save();
    c.translate(x, y);
    c.scale(dir, 1);
    if (hurt) c.globalAlpha = 0.8;

    const wingA = Math.sin(flap * Math.PI * 2) * 0.9;
    // far wing
    c.fillStyle = PAL.pteroWing;
    c.save();
    c.rotate(-wingA * 0.7);
    c.beginPath();
    c.moveTo(0, -4);
    c.quadraticCurveTo(-8, -26, -34, -30);
    c.quadraticCurveTo(-14, -14, -2, -2);
    c.closePath();
    c.fill();
    c.restore();
    // near wing
    c.save();
    c.rotate(wingA * 0.7);
    c.beginPath();
    c.moveTo(0, -4);
    c.quadraticCurveTo(10, -24, 32, -26);
    c.quadraticCurveTo(12, -12, 2, -2);
    c.closePath();
    c.fill();
    c.restore();

    // body
    c.fillStyle = PAL.pteroBody;
    c.beginPath();
    c.ellipse(0, 0, 16, 8, 0, 0, 7);
    c.fill();
    // head + crest
    c.beginPath();
    c.ellipse(16, -4, 8, 5.5, -0.2, 0, 7);
    c.fill();
    c.beginPath();
    c.moveTo(12, -8);
    c.lineTo(4, -14);
    c.lineTo(13, -4);
    c.closePath();
    c.fill();
    // beak
    c.fillStyle = PAL.pteroBeak;
    c.beginPath();
    c.moveTo(22, -4);
    c.lineTo(34, -2);
    c.lineTo(22, 0);
    c.closePath();
    c.fill();
    // eye
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(18, -5, 2.4, 0, 7); c.fill();
    c.fillStyle = '#241c33';
    c.beginPath(); c.arc(18.8, -5, 1.3, 0, 7); c.fill();

    // carried egg
    if (opts.carrying) {
      drawEgg(c, 2, 12, 0, { scale: 0.7 });
    }
    // legs/dangling claws
    c.strokeStyle = PAL.pteroWing;
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(-4, 7); c.lineTo(-7, 13); c.stroke();
    c.beginPath(); c.moveTo(4, 7); c.lineTo(6, 13); c.stroke();

    c.restore();
  }

  // ---- T-Rex -------------------------------------------------------------
  // walk 0..1 gait; stunned 0..1 flash; mouthOpen 0..1.
  function drawRex(c, x, y, opts) {
    opts = opts || {};
    const walk = opts.walk || 0;
    const dir = opts.dir || -1;
    const mouth = opts.mouthOpen || 0;
    const stunned = !!opts.stunned;
    const legSwing = Math.sin(walk * Math.PI * 2) * 0.6;

    c.save();
    c.translate(x, y);
    c.scale(dir, 1);
    if (stunned && Math.floor((opts.stunFlash || 0) * 10) % 2 === 0) c.globalAlpha = 0.7;

    // tail
    c.fillStyle = PAL.rexDark;
    c.beginPath();
    c.moveTo(-20, -30);
    c.quadraticCurveTo(-56, -26 + Math.sin(walk * 6.28) * 4, -78, -14);
    c.quadraticCurveTo(-52, -14, -22, -16);
    c.closePath();
    c.fill();

    // legs
    c.fillStyle = PAL.rexDark;
    c.save();
    c.translate(-8, -18); c.rotate(legSwing * 0.45);
    roundRect(c, -6, 0, 13, 22, 5); c.fill();
    roundRect(c, -8, 18, 18, 7, 3); c.fill(); // foot
    c.restore();
    c.save();
    c.translate(12, -18); c.rotate(-legSwing * 0.45);
    roundRect(c, -6, 0, 13, 22, 5); c.fill();
    roundRect(c, -8, 18, 18, 7, 3); c.fill();
    c.restore();

    // body
    c.fillStyle = PAL.rexBody;
    c.beginPath();
    c.ellipse(0, -34, 32, 22, -0.1, 0, 7);
    c.fill();
    c.fillStyle = PAL.rexBelly;
    c.beginPath();
    c.ellipse(6, -26, 17, 10, -0.15, 0, 7);
    c.fill();
    // stripes
    c.fillStyle = PAL.rexDark;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.ellipse(-14 + i * 12, -48, 3.4, 7, 0.3, 0, 7);
      c.fill();
    }

    // tiny arms
    c.strokeStyle = PAL.rexDark;
    c.lineWidth = 4;
    c.beginPath(); c.moveTo(18, -34); c.lineTo(26, -28); c.stroke();
    c.beginPath(); c.moveTo(18, -30); c.lineTo(24, -24); c.stroke();

    // neck + head
    c.fillStyle = PAL.rexBody;
    c.beginPath();
    c.moveTo(18, -44);
    c.quadraticCurveTo(36, -58, 42, -66);
    c.lineTo(56, -60);
    c.quadraticCurveTo(44, -44, 28, -34);
    c.closePath();
    c.fill();
    // skull
    c.beginPath();
    c.ellipse(52, -68, 17, 11, 0.15, 0, 7);
    c.fill();
    // upper jaw
    c.beginPath();
    c.moveTo(58, -74);
    c.quadraticCurveTo(76, -74, 78, -66);
    c.lineTo(58, -64);
    c.closePath();
    c.fill();
    // lower jaw (opens)
    c.save();
    c.translate(56, -62);
    c.rotate(mouth * 0.7);
    c.fillStyle = PAL.rexDark;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(16, 2, 20, -2);
    c.lineTo(2, -6);
    c.closePath();
    c.fill();
    // teeth on lower jaw
    c.fillStyle = '#fff';
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(4 + i * 5, -4);
      c.lineTo(6 + i * 5, -8);
      c.lineTo(8 + i * 5, -4);
      c.closePath();
      c.fill();
    }
    c.restore();
    // upper teeth
    c.fillStyle = '#fff';
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(60 + i * 6, -64);
      c.lineTo(62 + i * 6, -59);
      c.lineTo(64 + i * 6, -64);
      c.closePath();
      c.fill();
    }
    // eye
    c.fillStyle = stunned ? '#9aa7b4' : '#ffd27a';
    c.beginPath(); c.arc(52, -72, 3.6, 0, 7); c.fill();
    c.fillStyle = '#241408';
    c.beginPath(); c.arc(53, -72, 1.8, 0, 7); c.fill();

    c.restore();
  }

  // ---- hatchling (reward) ------------------------------------------------
  function drawBaby(c, x, y, opts) {
    opts = opts || {};
    const hop = opts.hop || 0;      // 0..1 bounce phase
    const dir = opts.dir || 1;
    const dy = -Math.abs(Math.sin(hop * Math.PI)) * 6;
    c.save();
    c.translate(x, y + dy);
    c.scale(dir, 1);
    // shell hat
    c.fillStyle = PAL.eggShade;
    c.beginPath();
    c.moveTo(-8, -14);
    c.lineTo(-6, -20); c.lineTo(-3, -15); c.lineTo(0, -21); c.lineTo(3, -15);
    c.lineTo(6, -20); c.lineTo(8, -14);
    c.quadraticCurveTo(0, -10, -8, -14);
    c.closePath();
    c.fill();
    // body
    c.fillStyle = PAL.baby;
    c.beginPath();
    c.ellipse(0, -8, 8, 7, 0, 0, 7);
    c.fill();
    // head
    c.beginPath();
    c.ellipse(4, -14, 6, 5.5, 0.2, 0, 7);
    c.fill();
    // eye
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(6, -15, 2.2, 0, 7); c.fill();
    c.fillStyle = '#1c2b22';
    c.beginPath(); c.arc(6.7, -15, 1.2, 0, 7); c.fill();
    // legs
    c.fillStyle = PAL.dinoDark;
    roundRect(c, -6, -3, 4, 5, 2); c.fill();
    roundRect(c, 2, -3, 4, 5, 2); c.fill();
    c.restore();
  }

  // ---- meteor -----------------------------------------------------------
  // r radius; heat 0..1 (1 = fresh/hot). trail handled separately.
  function drawMeteor(c, x, y, r, heat) {
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
    g.addColorStop(0, PAL.meteorCore);
    g.addColorStop(0.55, heat > 0.5 ? PAL.meteorHot : '#b06a3a');
    g.addColorStop(1, PAL.meteorRock);
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
    // craters
    c.fillStyle = 'rgba(60,45,35,0.6)';
    c.beginPath(); c.arc(x + r * 0.3, y + r * 0.15, r * 0.22, 0, 7); c.fill();
    c.beginPath(); c.arc(x - r * 0.25, y + r * 0.35, r * 0.15, 0, 7); c.fill();
  }

  // Warning ring on the ground where a meteor will land.
  function drawWarning(c, x, y, t) {
    // t 0..1 progress; ring tightens as impact nears
    const r = 34 * (1 - t) + 10;
    c.strokeStyle = PAL.warn;
    c.globalAlpha = 0.35 + 0.5 * t;
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(x, y, r, r * 0.35, 0, 0, 7);
    c.stroke();
    c.globalAlpha = 1;
  }

  // ---- particles ----------------------------------------------------------
  function drawParticle(c, p) {
    c.globalAlpha = Math.max(0, p.life / p.maxLife);
    c.fillStyle = p.color;
    if (p.shape === 'spark') {
      c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    } else {
      c.beginPath();
      c.arc(p.x, p.y, p.size, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  return {
    PAL, roundRect,
    drawBackdrop, drawNest, drawEgg, drawDino, drawPtero, drawRex,
    drawBaby, drawMeteor, drawWarning, drawParticle
  };
});