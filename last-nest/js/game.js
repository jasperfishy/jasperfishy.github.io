/* Last Nest — game logic + browser bootstrap.
   The simulation (createGame/stepGame) is pure and DOM-free so the node
   test harness can play full nights headlessly. The browser bootstrap at
   the bottom only runs when a document exists. */
(function (root, factory) {
  const api = factory(root.LN || {});
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LN = root.LN || {};
  root.LN.game = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (LN) {
  'use strict';

  const C = LN; // core.js utilities (clamp, overlap, WAVES, SCORE, ...)
  const W = 960, H = 600, GROUND_Y = 470;
  const NEST_X = 480;
  const EGGOffsets = [-70, -35, 0, 35, 70, -52, -17, 18, 53]; // 9 eggs in the nest
  const EGG_W = 22, EGG_H = 28;
  const PLAYER_W = 52, PLAYER_H = 60;
  const MOVE_SPEED = 265;
  const JUMP_VY = -540;
  const GRAVITY = 1450;
  const METEOR_R = 16;
  const BLAST_R = 72;
  const REX_HP = 3;
  const MAX_SLAP_CHARGES = 2;

  function eggRect(egg) {
    return { x: egg.x - EGG_W / 2, y: egg.y - EGG_H, w: EGG_W, h: EGG_H };
  }
  function playerRect(p) {
    return { x: p.x - PLAYER_W / 2, y: GROUND_Y - p.y - PLAYER_H, w: PLAYER_W, h: PLAYER_H };
  }
  function playerHeadRect(p) {
    return { x: p.x - PLAYER_W / 2, y: GROUND_Y - p.y - PLAYER_H, w: PLAYER_W, h: 26 };
  }

  function createGame(opts) {
    opts = opts || {};
    const seed = opts.seed === undefined ? 12345 : opts.seed >>> 0;
    const rng = C.makeRng(seed);
    const eggs = EGGOffsets.map((off, i) => ({
      id: i,
      x: NEST_X + off,
      y: GROUND_Y - 10,
      state: 'intact',        // intact | cracked | hatched | lost
      cracks: 0,
      incubating: false,
      timer: 0,
      wobble: rng() * 6.28
    }));
    return {
      seed, rng,
      phase: 'title',         // title | waveIntro | playing | paused | over | win
      simAuto: !!opts.simAuto, // headless: skip wave-intro waits
      waveIndex: 0,
      waveElapsed: 0,
      interWaveT: 0,
      eggs,
      hatchlings: [],         // decorative babies {x, dir, hop, chirpT}
      player: {
        x: NEST_X, y: 0, vx: 0, vy: 0, grounded: true,
        facing: 1, anim: 0, hurtT: 0, invulnT: 0,
        slapCharges: 0, slapAcc: 0, slapCooldown: 0, slapAnim: 0,
        slapHitIds: null
      },
      meteors: [],            // {x, y, vy, state:'warn'|'fall', warnT, targetEgg}
      pteros: [],             // {id, x, y, vx, vy, dir, state:'in'|'grab'|'out', targetEgg, carrying, flap, deadT}
      rexes: [],              // {id, x, dir, hp, state:'walk'|'stun'|'attack'|'down', attackT, stunT, walk, mouth, deadT}
      shockwaves: [],         // {x, r, maxR, hitEggs:Set, hitPlayer}
      particles: [],
      warnings: [],           // rendered ground rings (derived from meteors)
      spawns: { meteorLeft: 0, meteorT: 0, pteroLeft: 0, pteroT: 0, rexLeft: 0, rexT: 0 },
      nextId: 1,
      score: 0,
      hatched: 0,
      lost: 0,
      stats: { blocks: 0, stomps: 0, slaps: 0, rexHits: 0, rexDowns: 0, eggsLost: 0, perfectWaves: 0, wavesCleared: 0 },
      waveDamage: 0,          // egg cracks taken during current wave (for perfect bonus)
      time: 0,
      shake: 0,
      events: [],             // drained by the browser layer for sound/announce
      over: null              // 'gameover' | 'victory' when phase settles
    };
  }

  function announce(g, text) { g.events.push({ type: 'announce', text }); }

  function activeEggs(g) { return g.eggs.filter(e => e.incubating && (e.state === 'intact' || e.state === 'cracked')); }
  function remainingEggs(g) { return g.eggs.filter(e => e.state === 'intact' || e.state === 'cracked'); }

  function startWave(g) {
    const wave = C.WAVES[g.waveIndex];
    g.waveElapsed = 0;
    g.waveDamage = 0;
    g.meteors.length = 0;
    g.pteros.length = 0;
    g.shockwaves.length = 0;
    // Activate this wave's eggs (first remaining, in nest order).
    const remaining = remainingEggs(g);
    const n = Math.min(wave.eggsToHatch, remaining.length);
    for (let i = 0; i < n; i++) {
      remaining[i].incubating = true;
      remaining[i].timer = C.rand(g.rng, 10, 16);
    }
    g.spawns.meteorLeft = wave.meteors.total;
    g.spawns.meteorT = C.rand(g.rng, 1.0, 2.0);
    g.spawns.pteroLeft = wave.pteros.total;
    g.spawns.pteroT = C.rand(g.rng, 3.0, 5.5);
    g.spawns.rexLeft = wave.rex;
    g.spawns.rexT = 4.0;
    g.phase = 'playing';
    announce(g, 'Wave ' + (g.waveIndex + 1) + ': ' + wave.name + '. ' + wave.hint);
  }

  function crackEgg(g, egg, cause) {
    if (egg.state === 'hatched' || egg.state === 'lost' || egg.carrying) return;
    egg.cracks += 1;
    g.waveDamage += 1;
    if (egg.cracks >= C.EGG_CRACKS) {
      egg.state = 'lost';
      egg.incubating = false;
      g.lost += 1;
      g.stats.eggsLost += 1;
      g.score += C.SCORE.eggLost;
      g.events.push({ type: 'eggLost', egg, cause });
      announce(g, 'An egg was lost!');
    } else {
      egg.state = 'cracked';
      g.events.push({ type: 'crack', egg, cause });
    }
    burst(g, egg.x, egg.y - 10, 10, '#f3ead2');
  }

  function hatchEgg(g, egg) {
    egg.state = 'hatched';
    egg.incubating = false;
    g.hatched += 1;
    g.score += C.SCORE.hatch;
    g.hatchlings.push({ x: egg.x, dir: g.rng() < 0.5 ? -1 : 1, hop: g.rng(), chirpT: C.rand(g.rng, 1, 4) });
    g.events.push({ type: 'hatch', egg });
    announce(g, 'An egg hatched! ' + g.hatched + ' of ' + C.TOTAL_EGGS + '.');
    burst(g, egg.x, egg.y - 14, 16, '#7cc98d');
    burst(g, egg.x, egg.y - 14, 8, '#f3d67a');
  }

  function hurtPlayer(g, fromX) {
    const p = g.player;
    if (p.invulnT > 0) return;
    p.hurtT = 0.5;
    p.invulnT = 1.3;
    p.vx = (p.x < fromX ? -1 : 1) * 220;
    if (p.grounded) { p.vy = -220; p.grounded = false; }
    g.events.push({ type: 'hurt' });
  }

  function burst(g, x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = g.rng() * 6.28, sp = C.rand(g.rng, 40, 190);
      g.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: C.rand(g.rng, 0.35, 0.8), maxLife: 0.8,
        size: C.rand(g.rng, 2, 4.5), color, shape: g.rng() < 0.5 ? 'spark' : 'dot'
      });
    }
  }

  // ---- spawning -----------------------------------------------------------
  function spawnMeteor(g) {
    const act = activeEggs(g);
    let tx;
    if (act.length && g.rng() < 0.6) {
      const egg = C.pick(g.rng, act);
      tx = egg.x + C.rand(g.rng, -46, 46);
    } else {
      tx = C.rand(g.rng, 130, W - 130);
    }
    tx = C.clamp(tx, 90, W - 90);
    g.meteors.push({
      id: g.nextId++, x: tx, y: -40, vy: 0,
      state: 'warn', warnT: 1.15, spin: g.rng() * 6.28
    });
    g.spawns.meteorLeft -= 1;
    g.events.push({ type: 'meteorWarn' });
  }

  function spawnPtero(g) {
    const fromLeft = g.rng() < 0.5;
    const targets = remainingEggs(g);
    const p = {
      id: g.nextId++,
      x: fromLeft ? -50 : W + 50,
      y: C.rand(g.rng, 170, 260),
      vx: 0, vy: 0,
      dir: fromLeft ? 1 : -1,
      state: 'in',
      targetEgg: null,
      carrying: null,
      flap: g.rng(),
      deadT: 0
    };
    if (targets.length) {
      // Aim at the egg closest to the entry side.
      targets.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
      p.targetEgg = targets[0];
    }
    g.pteros.push(p);
    g.spawns.pteroLeft -= 1;
    g.events.push({ type: 'pteroScreech' });
  }

  function spawnRex(g) {
    const fromLeft = g.rng() < 0.5;
    g.rexes.push({
      id: g.nextId++,
      x: fromLeft ? -90 : W + 90,
      dir: fromLeft ? 1 : -1,
      hp: REX_HP,
      state: 'walk',
      attackT: C.rand(g.rng, 2.5, 4),
      stunT: 0,
      walk: 0,
      mouth: 0,
      deadT: 0
    });
    g.spawns.rexLeft -= 1;
    g.events.push({ type: 'rexRoar' });
    announce(g, 'A T-Rex enters the night!');
  }

  // ---- per-entity updates ----------------------------------------------------
  function updatePlayer(g, dt, input) {
    const p = g.player;
    p.anim += dt * (Math.abs(p.vx) > 10 || !p.grounded ? 2.2 : 0.6);
    if (p.hurtT > 0) p.hurtT -= dt;
    if (p.invulnT > 0) p.invulnT -= dt;
    if (p.slapCooldown > 0) p.slapCooldown -= dt;
    if (p.slapAnim > 0) {
      p.slapAnim -= dt;
      if (p.slapAnim <= 0) p.slapHitIds = null;
    }
    // slap charge accrues while guarding
    p.slapAcc += dt;
    if (p.slapAcc >= C.SLAP_CHARGE_SECONDS) {
      p.slapAcc = 0;
      if (p.slapCharges < MAX_SLAP_CHARGES) p.slapCharges += 1;
    }

    let move = 0;
    if (input.left) move -= 1;
    if (input.right) move += 1;
    if (input.targetX !== undefined && input.targetX !== null && !move) {
      const dx = input.targetX - p.x;
      if (Math.abs(dx) > 8) move = dx > 0 ? 1 : -1;
    }
    if (move !== 0) p.facing = move;

    if (p.grounded) {
      p.vx = move * MOVE_SPEED;
      if (input.jump) {
        input.jump = false;
        p.vy = JUMP_VY;
        p.grounded = false;
        g.events.push({ type: 'leap' });
      }
    } else {
      p.vy += GRAVITY * dt;
      p.vx = C.lerp(p.vx, move * MOVE_SPEED, 0.25);
    }
    p.x = C.clamp(p.x + p.vx * dt, 30, W - 30);
    if (!p.grounded) {
      p.y -= p.vy * dt;
      if (p.y <= 0) {
        p.y = 0; p.vy = 0; p.grounded = true;
        g.events.push({ type: 'land' });
      }
    }

    // tail slap
    if (input.slap && p.slapCharges > 0 && p.slapCooldown <= 0) {
      input.slap = false;
      p.slapCharges -= 1;
      p.slapCooldown = 0.8;
      p.slapAnim = 0.3;
      p.slapHitIds = new Set();
      g.events.push({ type: 'slap' });
    } else if (input.slap) {
      input.slap = false;
    }
  }

  function slapHitbox(g) {
    const p = g.player;
    const cx = p.x + p.facing * 62;
    return { x: cx - 52, y: GROUND_Y - p.y - 78, w: 104, h: 86 };
  }

  function updateMeteors(g, dt) {
    const p = g.player;
    for (let i = g.meteors.length - 1; i >= 0; i--) {
      const m = g.meteors[i];
      if (m.state === 'warn') {
        m.warnT -= dt;
        if (m.warnT <= 0) { m.state = 'fall'; m.vy = 330; }
        continue;
      }
      m.vy += 520 * dt;
      m.y += m.vy * dt;
      m.spin += dt * 6;

      // blocked by the player's head?
      const mRect = { x: m.x - METEOR_R, y: m.y - METEOR_R, w: METEOR_R * 2, h: METEOR_R * 2 };
      if (C.overlap(mRect, playerHeadRect(p)) && p.invulnT <= 0) {
        g.meteors.splice(i, 1);
        g.score += C.SCORE.block;
        g.stats.blocks += 1;
        g.events.push({ type: 'block' });
        burst(g, m.x, m.y, 12, '#ffd27a');
        continue;
      }
      // impact
      if (m.y >= GROUND_Y - METEOR_R * 0.4) {
        g.meteors.splice(i, 1);
        g.events.push({ type: 'meteorImpact' });
        g.shake = Math.max(g.shake, 0.35);
        burst(g, m.x, GROUND_Y - 6, 18, '#ff8f4a');
        burst(g, m.x, GROUND_Y - 6, 10, '#6e5a49');
        // blast vs eggs
        for (const egg of g.eggs) {
          if (egg.state === 'hatched' || egg.state === 'lost') continue;
          if (C.circleVsRect(m.x, GROUND_Y - 8, BLAST_R, eggRect(egg))) crackEgg(g, egg, 'meteor');
        }
        // blast vs player
        if (C.circleVsRect(m.x, GROUND_Y - 8, BLAST_R, playerRect(p))) hurtPlayer(g, m.x);
      }
    }
  }

  function updatePteros(g, dt, input) {
    const p = g.player;
    // slap resolution
    if (p.slapAnim > 0 && p.slapHitIds) {
      const box = slapHitbox(g);
      for (const q of g.pteros) {
        if (q.deadT > 0 || p.slapHitIds.has(q.id)) continue;
        if (C.overlap({ x: q.x - 26, y: q.y - 20, w: 52, h: 40 }, box)) {
          p.slapHitIds.add(q.id);
          q.deadT = 0.001;
          q.state = 'down';
          g.score += C.SCORE.slap;
          g.stats.slaps += 1;
          burst(g, q.x, q.y, 10, '#8a6fb8');
        }
      }
      // slap also destroys shockwaves in range
      for (let i = g.shockwaves.length - 1; i >= 0; i--) {
        const sw = g.shockwaves[i];
        if (C.circleVsRect(sw.x, GROUND_Y, sw.r, box)) g.shockwaves.splice(i, 1);
      }
    }

    for (let i = g.pteros.length - 1; i >= 0; i--) {
      const q = g.pteros[i];
      q.flap += dt * 3.2;
      if (q.state === 'down') {
        q.deadT += dt;
        q.y += 240 * dt;
        if (q.deadT > 0.7) g.pteros.splice(i, 1);
        continue;
      }

      // stomp check (player falling onto it)
      const pR = playerRect(p);
      if (!p.grounded && p.vy > 60 &&
          C.overlap({ x: q.x - 24, y: q.y - 16, w: 48, h: 34 }, pR)) {
        q.state = 'down'; q.deadT = 0.001;
        p.vy = -400; // bounce
        g.score += C.SCORE.stomp;
        g.stats.stomps += 1;
        g.events.push({ type: 'stomp' });
        burst(g, q.x, q.y, 12, '#6b5396');
        if (q.carrying) { // drop the egg safely back into the nest
          const egg = q.carrying;
          q.carrying = null;
          egg.x = C.clamp(egg.x, NEST_X - 90, NEST_X + 90);
        }
        continue;
      }

      if (q.state === 'in') {
        if (!q.targetEgg || q.targetEgg.state === 'lost' || q.targetEgg.state === 'hatched') {
          const targets = remainingEggs(g);
          if (targets.length) {
            targets.sort((a, b) => Math.abs(a.x - q.x) - Math.abs(b.x - q.x));
            q.targetEgg = targets[0];
          } else {
            q.state = 'out'; // nothing to steal; leave
          }
        }
        if (q.targetEgg) {
          const dx = q.targetEgg.x - q.x;
          q.dir = dx > 0 ? 1 : -1;
          q.vx = C.lerp(q.vx, q.dir * 130, 0.06);
          q.x += q.vx * dt;
          q.y += Math.sin(q.flap * 2) * 18 * dt + (q.targetEgg.y - 46 - q.y) * 0.8 * dt;
          if (Math.abs(dx) < 16 && Math.abs(q.y - (q.targetEgg.y - 40)) < 40) {
            q.state = 'grab';
            q.carrying = q.targetEgg;
            q.targetEgg = null;
            g.events.push({ type: 'grab' });
          }
        }
      } else if (q.state === 'grab') {
        // lift off toward the nearest edge
        const edgeX = q.x < NEST_X ? -60 : W + 60;
        q.dir = edgeX > q.x ? 1 : -1;
        q.vx = C.lerp(q.vx, q.dir * 150, 0.05);
        q.x += q.vx * dt;
        q.y -= 60 * dt;
        if (q.x < -50 || q.x > W + 50) {
          // escaped with the egg
          const egg = q.carrying;
          q.carrying = null;
          if (egg && egg.state !== 'lost' && egg.state !== 'hatched') crackEgg(g, egg, 'ptero');
          g.pteros.splice(i, 1);
          continue;
        }
      } else { // out
        q.x += q.dir * 160 * dt;
        q.y -= 30 * dt;
        if (q.x < -60 || q.x > W + 60) { g.pteros.splice(i, 1); continue; }
      }
    }
  }

  function updateRexes(g, dt) {
    const p = g.player;
    for (let i = g.rexes.length - 1; i >= 0; i--) {
      const r = g.rexes[i];
      if (r.state === 'down') {
        r.deadT += dt;
        if (r.deadT > 1.4) g.rexes.splice(i, 1);
        continue;
      }
      if (r.state === 'stun') {
        r.stunT -= dt;
        if (r.stunT <= 0) r.state = 'walk';
        continue;
      }

      const nearNest = Math.abs(r.x - NEST_X) < 165;
      if (r.state === 'walk') {
        if (!nearNest) {
          r.x += r.dir * 58 * dt;
          r.walk += dt * 1.6;
          r.mouth = Math.max(0, r.mouth - dt);
        } else {
          // attack cycle near the nest
          r.attackT -= dt;
          r.mouth = Math.max(0, r.mouth - dt * 2);
          if (r.attackT <= 0) {
            r.attackT = C.rand(g.rng, 3.0, 4.2);
            if (g.rng() < 0.55) {
              // stomp shockwave
              r.mouth = 1;
              g.shockwaves.push({ x: r.x, r: 12, maxR: 135, hitEggs: new Set(), hitPlayer: false });
              g.events.push({ type: 'rexStomp' });
              g.shake = Math.max(g.shake, 0.3);
            } else {
              // bite the nearest nest egg
              const eggs = remainingEggs(g).filter(e => !e.incubating || true);
              if (eggs.length) {
                eggs.sort((a, b) => Math.abs(a.x - r.x) - Math.abs(b.x - r.x));
                r.mouth = 1;
                crackEgg(g, eggs[0], 'rex');
                g.events.push({ type: 'bite' });
              }
            }
          }
        }
        // body collision with player (outside head-stomp handled below)
        const rRect = { x: r.x - 34, y: GROUND_Y - 56, w: 68, h: 56 };
        if (C.overlap(rRect, playerRect(p)) && p.invulnT <= 0) hurtPlayer(g, r.x);
      }

      // head stomp: player falling onto the head box
      const headX = r.x + r.dir * 52;
      const headBox = { x: headX - 24, y: GROUND_Y - 92, w: 48, h: 34 };
      if (!p.grounded && p.vy > 60 && C.overlap(headBox, playerRect(p))) {
        r.hp -= 1;
        r.state = 'stun';
        r.stunT = 1.1;
        p.vy = -430;
        g.score += C.SCORE.rexHit;
        g.stats.rexHits += 1;
        g.events.push({ type: 'rexHit' });
        burst(g, headX, GROUND_Y - 80, 12, '#a05a3c');
        if (r.hp <= 0) {
          r.state = 'down';
          r.deadT = 0;
          g.score += C.SCORE.rexDown;
          g.stats.rexDowns += 1;
          announce(g, 'The T-Rex is down!');
        }
      }
    }
  }

  function updateShockwaves(g, dt) {
    const p = g.player;
    for (let i = g.shockwaves.length - 1; i >= 0; i--) {
      const sw = g.shockwaves[i];
      sw.r += 170 * dt;
      // cracks eggs as the ring passes them
      for (const egg of g.eggs) {
        if (sw.hitEggs.has(egg.id)) continue;
        if (egg.state === 'hatched' || egg.state === 'lost') continue;
        const d = Math.abs(egg.x - sw.x);
        if (Math.abs(d - sw.r) < 14) {
          sw.hitEggs.add(egg.id);
          crackEgg(g, egg, 'shockwave');
        }
      }
      // hurts a grounded player the ring passes
      if (!sw.hitPlayer && p.grounded && Math.abs(Math.abs(p.x - sw.x) - sw.r) < 16) {
        sw.hitPlayer = true;
        hurtPlayer(g, sw.x);
      }
      if (sw.r >= sw.maxR) g.shockwaves.splice(i, 1);
    }
  }

  function updateEggs(g, dt) {
    for (const egg of g.eggs) {
      egg.wobble += dt * 2;
      if (!egg.incubating) continue;
      if (egg.state === 'hatched' || egg.state === 'lost') { egg.incubating = false; continue; }
      egg.timer -= dt;
      if (egg.timer <= 0) hatchEgg(g, egg);
    }
    // hatchlings wander + chirp (decorative)
    for (const b of g.hatchlings) {
      b.hop += dt * 2.4;
      b.x += b.dir * 26 * dt;
      if (b.x < NEST_X - 130 || b.x > NEST_X + 130) b.dir *= -1;
      b.chirpT -= dt;
      if (b.chirpT <= 0) {
        b.chirpT = C.rand(g.rng, 2.5, 6);
        g.events.push({ type: 'babyChirp' });
      }
    }
  }

  function updateParticles(g, dt) {
    for (let i = g.particles.length - 1; i >= 0; i--) {
      const pt = g.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { g.particles.splice(i, 1); continue; }
      pt.vy += 500 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    if (g.shake > 0) g.shake -= dt;
  }

  function spawnsDone(g) {
    const s = g.spawns;
    return s.meteorLeft <= 0 && s.pteroLeft <= 0 && s.rexLeft <= 0;
  }

  function fieldClear(g) {
    return g.meteors.length === 0 && g.pteros.length === 0 &&
      g.rexes.every(r => r.state === 'down') && g.shockwaves.length === 0;
  }

  function endWave(g) {
    g.stats.wavesCleared += 1;
    g.score += C.SCORE.waveClear;
    if (g.waveDamage === 0) {
      g.score += C.SCORE.perfectWave;
      g.stats.perfectWaves += 1;
      announce(g, 'Perfect wave — not a single crack!');
    }
    g.events.push({ type: 'waveClear' });
    g.waveIndex = Math.min(g.waveIndex + 1, C.WAVES.length - 1);
    if (g.hatched >= C.TOTAL_EGGS) {
      finish(g, 'victory');
      return;
    }
    if (g.waveIndex >= C.WAVES.length) {
      finish(g, 'victory');
      return;
    }
    g.interWaveT = 1.6;
    g.phase = 'waveIntro';
  }

  function finish(g, result) {
    g.phase = result === 'victory' ? 'win' : 'over';
    g.over = result;
    g.events.push({ type: result === 'victory' ? 'victory' : 'gameOver' });
  }

  function checkGameOver(g) {
    if (g.hatched >= C.TOTAL_EGGS) {
      // All eggs are safe, so the current wave is effectively complete.
      // Run endWave first so the final waveClear event, perfect-wave bonus
      // and "Waves cleared" stat are emitted before endWave's own victory
      // check. Otherwise optimal play (all 9 hatched mid-final-wave) drops
      // the last waveClear and the win screen shows "Waves cleared 4/5".
      if (g.phase === 'playing') endWave(g);
      return;
    }
    if (remainingEggs(g).length === 0) finish(g, 'gameover');
  }

  function stepGame(g, dt, input) {
    input = input || {};
    if (g.phase === 'paused' || g.phase === 'title' || g.phase === 'over' || g.phase === 'win') return;

    if (g.phase === 'waveIntro') {
      g.interWaveT -= dt;
      if (g.interWaveT <= 0 || g.simAuto) startWave(g);
      return;
    }

    g.time += dt;
    g.waveElapsed += dt;
    updatePlayer(g, dt, input);
    updateEggs(g, dt);

    // spawning
    const wave = C.WAVES[g.waveIndex];
    const s = g.spawns;
    if (s.meteorLeft > 0) {
      s.meteorT -= dt;
      if (s.meteorT <= 0) {
        spawnMeteor(g);
        s.meteorT = C.rand(g.rng, wave.meteors.interval[0], wave.meteors.interval[1]);
      }
    }
    if (s.pteroLeft > 0) {
      s.pteroT -= dt;
      if (s.pteroT <= 0) {
        spawnPtero(g);
        s.pteroT = C.rand(g.rng, wave.pteros.interval[0], wave.pteros.interval[1]);
      }
    }
    if (s.rexLeft > 0 && g.waveElapsed > 4) {
      s.rexT -= dt;
      if (s.rexT <= 0) {
        spawnRex(g);
        s.rexT = 6.5;
      }
    }

    updateMeteors(g, dt);
    updatePteros(g, dt, input);
    updateRexes(g, dt);
    updateShockwaves(g, dt);
    updateParticles(g, dt);

    checkGameOver(g);
    if (g.phase !== 'playing') return;

    // wave completion
    if (spawnsDone(g) && fieldClear(g) && activeEggs(g).length === 0) {
      endWave(g);
    }
  }

  // Simple headless guardian AI used by the test harness to play full nights.
  // Policy (derived from replayed failure timelines, seeds 1001 and 9007):
  //  - VICTORY NEEDS ALL 9 EGGS: checkGameOver only fires 'victory' at
  //    hatched >= TOTAL_EGGS, so one lost egg dooms the run. Zero-loss only.
  //  - FREE ANSWERS FIRST. Meteors are blocked by a head-butt (no charges),
  //    the T-Rex is killed by head stomps (the slap NEVER hits rexes — slap
  //    resolution runs over pteros and shockwaves only), and the shockwave
  //    ring only hurts a GROUNDED player, so jumping it is free. Slap
  //    charges (1 per 6s, max 2, 0.8s cooldown) are reserved for pterosaurs,
  //    the only threat that can carry an egg off the field for good.
  //  - THE SLAP HITBOX IS DIRECTIONAL (p.x + facing*10 .. +114) and facing
  //    updates only from movement input: every slap tick taps toward the
  //    threat first so the hitbox is oriented the same frame.
  //  - HOLD THE NEST CORRIDOR. Eggs sit at NEST_X +/- 70; pteros target the
  //    egg nearest the PLAYER, so a bot parked at the nest draws them in and
  //    every grab is inside one directional slap reach. Chasing across the
  //    field is what lost egg#5 on seed 9007.
  function guardianInput(g) {
    const input = { left: false, right: false, jump: false, slap: false };
    const p = g.player;
    const canSlap = p.slapCharges > 0 && p.slapCooldown <= 0;
    const inSlapRange = (x) => { const d = (x - p.x) * p.facing; return d > 2 && d < 120; };
    const faceToward = (x) => { if (x >= p.x) input.right = true; else input.left = true; };

    // 0. Carried ptero: the only permanent egg loss. It climbs at ~60px/s and
    //    drifts to an edge at ~150px/s; the guardian runs at 265px/s, so it
    //    can always be caught. Chase and slap it down — the egg drops back
    //    into the nest when the ptero is hit.
    let carrying = null;
    for (const q of g.pteros) {
      if (q.state === 'grab' && q.carrying) {
        if (!carrying || Math.abs(q.x - NEST_X) < Math.abs(carrying.x - NEST_X)) carrying = q;
      }
    }
    if (carrying) {
      faceToward(carrying.x);
      if (canSlap && inSlapRange(carrying.x)) { input.slap = true; return input; }
      return input; // keep chasing; the ptero is slow enough to always catch
    }

    // 1. Pterosaur in the nest zone: slap it before the grab window
    //    (|dx|<16 at the egg, ~1s after it reaches the nest). Face + slap in
    //    the same tick; never chase it past the nest corridor.
    let threat = null;
    for (const q of g.pteros) {
      if (q.state !== 'in' && q.state !== 'grab') continue;
      if (Math.abs(q.x - NEST_X) < 150 && (!threat || Math.abs(q.x - NEST_X) < Math.abs(threat.x - NEST_X))) threat = q;
    }
    if (threat) {
      faceToward(threat.x);
      if (canSlap && inSlapRange(threat.x)) { input.slap = true; return input; }
      // Out of charges: hold the corridor and keep facing. If it grabs anyway,
      // section 0 catches the escape before it leaves the field.
      const home = NEST_X + (threat.x >= NEST_X ? 26 : -26);
      if (Math.abs(p.x - home) > 10) {
        if (p.x < home) input.right = true; else input.left = true;
      }
      return input;
    }

    // 2. Meteor threat. The impact blast is C.circleVsRect(m.x, GROUND_Y-8,
    //    BLAST_R, eggRect(egg)) (see updateMeteors), so the danger zone is far
    //    wider than the nest: a meteor at x=583 cracks egg 4 at x=550 even
    //    though 583 is 103px off-centre. Reuse the game's OWN predicate to
    //    find every meteor whose blast will reach a still-vulnerable egg,
    //    prioritise the closest to the ground (all meteors share vy0=330 /
    //    a=520 and a fixed x, so larger y == less time to react), and head-
    //    butt it. Blocks land reliably at meteor y~394 with the player
    //    GROUNDED, so no jump: the old |m.x-NEST_X|<=100 filter blind-spotted
    //    the edge meteors at x~583/364 that cracked eggs on seeds 1001/2/3.
    let met = null;
    for (const m of g.meteors) {
      if (m.state !== 'fall' && m.state !== 'warn') continue;
      let hitsEgg = false;
      for (const egg of g.eggs) {
        if (egg.state === 'hatched' || egg.state === 'lost') continue;
        if (C.circleVsRect(m.x, GROUND_Y - 8, BLAST_R, eggRect(egg))) { hitsEgg = true; break; }
      }
      if (!hitsEgg) continue;
      if (!met || m.y > met.y) met = m; // closest to ground = most urgent
    }
    if (met) {
      const dx = met.x - p.x;
      if (Math.abs(dx) > 8) { if (dx > 0) input.right = true; else input.left = true; }
      return input;
    }

    // 3. T-Rex: kill it with HEAD STOMPS (3 hits; the slap does nothing to
    //    rexes). Its head is ~52px ahead of its body — leap onto it. While
    //    it rears, a shockwave may follow; section 4 handles the ring.
    for (const r of g.rexes) {
      if (r.state === 'down' || r.state === 'stun') continue;
      if (Math.abs(r.x - NEST_X) > 220) continue;
      const headX = r.x + r.dir * 52;
      const dx = headX - p.x;
      if (Math.abs(dx) > 14) {
        faceToward(headX);
      } else if (p.grounded) {
        input.jump = true; // leap onto the head
      }
      return input;
    }

    // 4. Shockwave ring: it only hurts a GROUNDED player (|dist - r| < 16),
    //    so jump it. Slapping it away is a bonus when a charge is spare and
    //    the ring is still small.
    for (const sw of g.shockwaves) {
      const d = Math.abs(p.x - sw.x);
      if (d > 150 || sw.r < 24) continue;
      if (canSlap && sw.r < 70 && inSlapRange(sw.x)) { faceToward(sw.x); input.slap = true; return input; }
      if (p.grounded && d - sw.r < 60) input.jump = true; // ring is close
      return input;
    }

    // 5. HOLD THE NEST, facing the side with the most exposed eggs, so the
    //    next slap is already oriented when a ptero arrives.
    const homeOffset = p.x - NEST_X;
    if (Math.abs(homeOffset) > 22) {
      if (homeOffset > 0) input.left = true; else input.right = true;
    } else {
      let leftOpen = false, rightOpen = false;
      for (const egg of g.eggs) {
        if (egg.state === 'hatched' || egg.state === 'lost') continue;
        if (egg.x < NEST_X) leftOpen = true; else if (egg.x > NEST_X) rightOpen = true;
      }
      if (leftOpen && !rightOpen) input.left = true;
      else if (rightOpen && !leftOpen) input.right = true;
    }
    return input;
  }

  return {
    W, H, GROUND_Y, NEST_X,
    createGame, stepGame, guardianInput,
    eggRect, playerRect, playerHeadRect,
    // exposed for tests/debug
    _internal: { startWave, crackEgg, hatchEgg, activeEggs, remainingEggs, spawnsDone, fieldClear }
  };
});
