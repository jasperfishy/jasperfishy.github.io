/* Last Nest — browser bootstrap: rendering, input, screens, persistence,
   PWA registration. The simulation lives in LN.game and is DOM-free. */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  const LN = window.LN;
  const G = LN.game;
  const A = LN.audio;
  const ART = LN.art;
  const C = LN;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = G.W, H = G.H;

  // ---- DPR-aware sizing ---------------------------------------------------
  function fitCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fitCanvas();
  window.addEventListener('resize', fitCanvas);

  // ---- persistence --------------------------------------------------------
  const SAVE_KEY = 'lastnest.save.v1';
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* private mode etc. */ }
    return { best: 0, sound: true };
  }
  function writeSave(patch) {
    const s = Object.assign(loadSave(), patch);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
    return s;
  }
  const save = loadSave();
  const inHub = window.self !== window.top;

  // ---- DOM refs -----------------------------------------------------------
  const $ = (id) => document.getElementById(id);
  const screens = {
    title: $('screen-title'), pause: $('screen-pause'), wave: $('screen-wave'),
    over: $('screen-over'), win: $('screen-win')
  };
  const hud = $('hud');
  const hudWave = $('hud-wave'), hudEggs = $('hud-eggs'), hudHatched = $('hud-hatched');
  const hudScore = $('hud-score'), hudSlap = $('hud-slap');
  const announcer = $('announcer');
  const touchWrap = $('touch');

  function showScreen(name) {
    for (const k in screens) screens[k].classList.toggle('hidden', k !== name);
    hud.classList.toggle('hidden', !(name === null));
    const showTouch = (name === null) && isTouch;
    touchWrap.classList.toggle('hidden', !showTouch);
    touchWrap.setAttribute('aria-hidden', showTouch ? 'false' : 'true');
  }

  // ---- audio + announce wiring --------------------------------------------
  let soundOn = save.sound !== false;
  A.setEnabled(soundOn);
  function syncSoundButtons() {
    for (const b of [$('btn-sound-title'), $('btn-sound')]) {
      b.setAttribute('aria-pressed', String(soundOn));
      if (b.id === 'btn-sound-title') b.textContent = 'Sound: ' + (soundOn ? 'on' : 'off');
    }
  }
  function setSound(on) {
    soundOn = on;
    A.setEnabled(soundOn);
    writeSave({ sound: soundOn });
    syncSoundButtons();
  }
  function toggleSound() {
    setSound(!soundOn);
    if (soundOn) { A.unlock(); A.uiClick(); }
    if (inHub) parent.postMessage({ type: 'du-settings-update', sound: soundOn }, location.origin);
  }

  // Inside the Dinosaur Universe iframe the Parents' sound setting wins, and the hub
  // is told when the player changes it here.
  if (inHub) {
    window.addEventListener('message', (e) => {
      if (e.source !== parent || e.origin !== location.origin || !e.data || e.data.type !== 'du-settings') return;
      if (typeof e.data.sound === 'boolean' && e.data.sound !== soundOn) setSound(e.data.sound);
    });
  }

  function drainEvents(g) {
    for (const ev of g.events) {
      switch (ev.type) {
        case 'meteorWarn': A.meteorWarn(); break;
        case 'meteorImpact': A.meteorImpact(); break;
        case 'block': A.block(); break;
        case 'leap': A.leap(); break;
        case 'land': A.land(); break;
        case 'stomp': A.stomp(); break;
        case 'slap': A.slap(); break;
        case 'crack': A.crack(); break;
        case 'eggLost': A.eggLost(); break;
        case 'hatch': A.hatch(); break;
        case 'babyChirp': A.babyChirp(); break;
        case 'pteroScreech': A.pteroScreech(); break;
        case 'grab': A.pteroScreech(); break;
        case 'rexRoar': A.rexRoar(); break;
        case 'rexStomp': A.rexStomp(); break;
        case 'rexHit': A.rexHit(); break;
        case 'bite': A.bite(); break;
        case 'hurt': A.block(); break;
        case 'waveClear': A.waveClear(); break;
        case 'gameOver': A.gameOver(); break;
        case 'victory': A.victory(); break;
        case 'announce': announcer.textContent = ev.text; break;
      }
    }
    g.events.length = 0;
  }

  // ---- game state ----------------------------------------------------------
  let game = G.createGame({ seed: (Date.now() ^ 0x5eed) >>> 0 });
  let lastPhase = null;
  let rafT = 0;
  let acc = 0;
  const STEP = 1 / 120;

  const input = { left: false, right: false, jump: false, slap: false, targetX: null };
  const keys = {};

  function startNight() {
    game = G.createGame({ seed: (Date.now() ^ 0x5eed) >>> 0 });
    game.phase = 'waveIntro';
    game.interWaveT = 0.1;
    game.simAuto = false;
    lastPhase = null;
    A.unlock();
    A.uiClick();
    frame._last = 0; acc = 0; // fresh clock: no dt spike across the title screen
  }

  function phaseChanged(g) {
    if (g.phase === lastPhase) return;
    lastPhase = g.phase;
    if (g.phase === 'playing') {
      showScreen(null);
    } else if (g.phase === 'waveIntro') {
      const wave = C.WAVES[g.waveIndex];
      $('wave-kicker').textContent = 'Wave ' + (g.waveIndex + 1) + ' of ' + C.WAVES.length;
      $('wave-name').textContent = wave.name;
      $('wave-hint').textContent = wave.hint;
      showScreen('wave');
    } else if (g.phase === 'over') {
      showOver(g);
    } else if (g.phase === 'win') {
      showWin(g);
    }
  }

  function fmtTime(sec) {
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + String(s).padStart(2, '0');
  }

  function statsHtml(g) {
    const rank = C.rankFor(g.score, g.hatched);
    const rows = [
      ['Score', g.score, true],
      ['Rank', rank + ' — ' + C.RANK_TEXT[rank], true],
      ['Hatched', g.hatched + ' / ' + C.TOTAL_EGGS],
      ['Eggs lost', g.lost],
      ['Meteors blocked', g.stats.blocks],
      ['Pterosaurs stopped', g.stats.stomps + g.stats.slaps],
      ['T-Rex hits', g.stats.rexHits + ' (downs: ' + g.stats.rexDowns + ')'],
      ['Perfect waves', g.stats.perfectWaves],
      ['Waves cleared', g.stats.wavesCleared + ' / ' + C.WAVES.length],
      ['Night length', fmtTime(g.time)]
    ];
    return rows.map(([k, v, gold]) =>
      '<div class="stat"><span class="k">' + k + '</span><span class="v' +
      (gold ? ' gold' : '') + '">' + v + '</span></div>').join('');
  }

  function showOver(g) {
    $('over-stats').innerHTML = statsHtml(g);
    const s = writeSave({ best: Math.max(loadSave().best, g.score) });
    $('over-sub').textContent = 'Every egg is gone. The night won this time.';
    showScreen('over');
  }

  function showWin(g) {
    const rank = C.rankFor(g.score, g.hatched);
    $('win-title').textContent = 'Dawn breaks — the nest survives';
    $('win-sub').textContent = 'Nine hatchlings, one very tired parent. Rank: ' +
      rank + ' — ' + C.RANK_TEXT[rank];
    $('win-stats').innerHTML = statsHtml(g);
    const prevBest = loadSave().best;
    writeSave({ best: Math.max(prevBest, g.score) });
    showScreen('win');
  }

  function pauseGame() {
    if (game.phase === 'playing' || game.phase === 'waveIntro') {
      game.phase = 'paused';
      lastPhase = 'paused';
      showScreen('pause');
    }
  }
  function resumeGame() {
    if (game.phase === 'paused') {
      game.phase = game.interWaveT > 0 ? 'waveIntro' : 'playing';
      lastPhase = null; // force re-sync
      phaseChanged(game);
    }
  }

  // ---- HUD ------------------------------------------------------------------
  function updateHud(g) {
    hudWave.textContent = 'Wave ' + Math.min(g.waveIndex + 1, C.WAVES.length) + '/' + C.WAVES.length;
    let eggsHtml = '';
    for (const egg of g.eggs) {
      if (egg.state === 'hatched') continue;
      if (egg.state === 'lost') {
        eggsHtml += '<span class="lost" aria-label="lost egg">&#10005;</span>';
      } else if (egg.state === 'cracked') {
        eggsHtml += '<span class="cracked" aria-label="cracked egg">&#9671;</span>';
      } else {
        eggsHtml += '<span aria-label="intact egg">&#9679;</span>';
      }
    }
    hudEggs.innerHTML = eggsHtml;
    hudHatched.textContent = 'Hatched ' + g.hatched + '/' + C.TOTAL_EGGS;
    hudScore.textContent = String(g.score);
    if (g.player.slapCharges > 0) {
      hudSlap.textContent = 'SLAP ×' + g.player.slapCharges;
      hudSlap.classList.add('slap-ready');
    } else {
      hudSlap.textContent = 'SLAP';
      hudSlap.classList.remove('slap-ready');
    }
  }

  // ---- rendering --------------------------------------------------------------
  let backdrop = null;
  function ensureBackdrop(seed) {
    if (!backdrop || backdrop._seed !== seed) {
      backdrop = document.createElement('canvas');
      backdrop.width = W; backdrop.height = H;
      ART.drawBackdrop(backdrop.getContext('2d'), W, H, G.GROUND_Y, seed);
      backdrop._seed = seed;
    }
  }

  function render(g) {
    ensureBackdrop(g.seed);
    ctx.save();
    if (g.shake > 0) {
      const m = g.shake * 14;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }
    ctx.drawImage(backdrop, 0, 0, W, H);

    const nest = { x: G.NEST_X, y: G.GROUND_Y - 4 };
    ART.drawNest(ctx, nest.x, nest.y + 8, 240);

    // eggs
    for (const egg of g.eggs) {
      if (egg.state === 'hatched' || egg.state === 'lost') continue;
      const wob = Math.sin(egg.wobble * 3) * 0.05;
      ART.drawEgg(ctx, egg.x, egg.y - 8, egg.cracks, { rot: wob });
    }

    // hatchlings
    for (const b of g.hatchlings) ART.drawBaby(ctx, b.x, G.GROUND_Y - 4, { hop: b.hop, dir: b.dir });

    // meteor warnings
    for (const m of g.meteors) {
      if (m.state === 'warn') {
        ART.drawWarning(ctx, m.x, G.GROUND_Y + 6, 1 - m.warnT / 1.15);
      }
    }

    // shockwaves
    ctx.strokeStyle = 'rgba(255,179,92,0.7)';
    for (const sw of g.shockwaves) {
      ctx.lineWidth = 4;
      ctx.globalAlpha = Math.max(0, 1 - sw.r / sw.maxR);
      ctx.beginPath();
      ctx.ellipse(sw.x, G.GROUND_Y + 4, sw.r, sw.r * 0.3, 0, Math.PI, 0);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // falling meteors + trails
    for (const m of g.meteors) {
      if (m.state !== 'fall') continue;
      ctx.strokeStyle = 'rgba(255,143,74,0.5)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(m.x - 6, m.y - 46);
      ctx.lineTo(m.x, m.y - 8);
      ctx.stroke();
      ART.drawMeteor(ctx, m.x, m.y, 16, 1);
    }

    // pterosaurs
    for (const q of g.pteros) {
      ART.drawPtero(ctx, q.x, q.y, {
        flap: q.flap, dir: q.dir, carrying: !!q.carrying,
        hurt: q.state === 'down'
      });
    }

    // T-Rexes
    for (const r of g.rexes) {
      ART.drawRex(ctx, r.x, G.GROUND_Y, {
        walk: r.walk, dir: r.dir, mouthOpen: r.mouth,
        stunned: r.state === 'stun' || r.state === 'down',
        stunFlash: g.time
      });
      if (r.state !== 'down' && r.state !== 'stun') {
        // hp pips
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i < r.hp ? '#ffb35c' : 'rgba(255,255,255,0.2)';
          ctx.fillRect(r.x - 18 + i * 13, G.GROUND_Y - 118, 9, 5);
        }
      }
    }

    // player
    const p = g.player;
    ART.drawDino(ctx, p.x, G.GROUND_Y - p.y, {
      facing: p.facing,
      anim: p.anim,
      airborne: !p.grounded,
      slapT: p.slapAnim > 0 ? 1 - p.slapAnim / 0.3 : 0,
      hurtT: p.hurtT
    });

    // particles
    for (const pt of g.particles) ART.drawParticle(ctx, pt);

    ctx.restore();
  }

  // ---- main loop ----------------------------------------------------------------
  function frame(t) {
    rafT = t;
    const now = t / 1000;
    if (!frame._last) frame._last = now;
    let dt = Math.min(now - frame._last, 0.1);
    frame._last = now;

    if (game.phase === 'playing' || game.phase === 'waveIntro') {
      acc += dt;
      while (acc >= STEP) {
        // deliver one-shot inputs then clear them
        G.stepGame(game, STEP, input);
        input.jump = false;
        input.slap = false;
        acc -= STEP;
      }
      drainEvents(game);
      phaseChanged(game);
      updateHud(game);
    }
    render(game);
    requestAnimationFrame(frame);
  }

  // ---- input: keyboard ------------------------------------------------------------
  window.addEventListener('keydown', (e) => {
    if (e.repeat) { keys[e.code] = true; return; }
    keys[e.code] = true;
    A.unlock();
    const code = e.code;
    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      if (game.phase === 'playing') { input.jump = true; e.preventDefault(); }
      else if (game.phase === 'waveIntro') { game.interWaveT = 0; }
      else if (game.phase === 'title') { startNight(); }
      e.preventDefault();
    }
    if (code === 'KeyT') {
      if (game.phase === 'playing') input.slap = true;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (game.phase === 'playing' || game.phase === 'waveIntro') pauseGame();
      else if (game.phase === 'paused') resumeGame();
    }
    if (code === 'Enter') {
      if (game.phase === 'title') startNight();
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  function pollKeys() {
    input.left = !!(keys['ArrowLeft'] || keys['KeyA']);
    input.right = !!(keys['ArrowRight'] || keys['KeyD']);
    if (input.left || input.right) input.targetX = null;
  }
  setInterval(pollKeys, 16);

  // ---- input: touch ---------------------------------------------------------------
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

  let dragPointer = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!isTouch) return;
    A.unlock();
    dragPointer = e.pointerId;
    const rect = canvas.getBoundingClientRect();
    input.targetX = (e.clientX - rect.left) / rect.width * W;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (dragPointer !== e.pointerId) return;
    const rect = canvas.getBoundingClientRect();
    input.targetX = (e.clientX - rect.left) / rect.width * W;
  });
  const endDrag = (e) => {
    if (dragPointer === e.pointerId) { dragPointer = null; input.targetX = null; }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  function bindHold(btn, on, off) {
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); A.unlock(); on(); });
    btn.addEventListener('pointerup', (e) => { e.preventDefault(); off(); });
    btn.addEventListener('pointerleave', off);
    btn.addEventListener('pointercancel', off);
  }
  bindHold($('t-left'), () => { keys['ArrowLeft'] = true; }, () => { keys['ArrowLeft'] = false; });
  bindHold($('t-right'), () => { keys['ArrowRight'] = true; }, () => { keys['ArrowRight'] = false; });
  $('t-leap').addEventListener('pointerdown', (e) => {
    e.preventDefault(); A.unlock();
    if (game.phase === 'playing') input.jump = true;
  });
  $('t-slap').addEventListener('pointerdown', (e) => {
    e.preventDefault(); A.unlock();
    if (game.phase === 'playing') input.slap = true;
  });

  // ---- buttons -------------------------------------------------------------------------
  $('btn-play').addEventListener('click', startNight);
  $('btn-howto').addEventListener('click', () => {
    A.unlock(); A.uiClick();
    $('howto-panel').classList.toggle('hidden');
  });
  $('btn-howto-close').addEventListener('click', () => {
    A.uiClick();
    $('howto-panel').classList.add('hidden');
  });
  $('btn-sound-title').addEventListener('click', toggleSound);
  $('btn-sound').addEventListener('click', toggleSound);
  $('btn-pause').addEventListener('click', () => { A.uiClick(); pauseGame(); });
  $('btn-resume').addEventListener('click', () => { A.uiClick(); resumeGame(); });
  $('btn-restart-pause').addEventListener('click', startNight);
  $('btn-quit-pause').addEventListener('click', () => { A.uiClick(); game.phase = 'title'; lastPhase = 'title'; showScreen('title'); });
  $('btn-wave-go').addEventListener('click', () => { game.interWaveT = 0; A.uiClick(); });
  $('btn-retry').addEventListener('click', startNight);
  $('btn-again').addEventListener('click', startNight);
  $('btn-quit-over').addEventListener('click', () => { A.uiClick(); game.phase = 'title'; lastPhase = 'title'; showScreen('title'); });
  $('btn-quit-win').addEventListener('click', () => { A.uiClick(); game.phase = 'title'; lastPhase = 'title'; showScreen('title'); });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (game.phase === 'playing' || game.phase === 'waveIntro')) pauseGame();
  });

  // ---- title screen best -------------------------------------------------------------
  $('title-best').textContent = save.best > 0 ? String(save.best) : '—';
  syncSoundButtons();

  // ---- PWA / hub ------------------------------------------------------------------------
  if (inHub) {
    // The hub does not focus the frame itself, and a keyboard game needs it.
    window.focus();
    parent.postMessage({ type: 'du-ready' }, location.origin);
  } else if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline nicety only */ });
  }

  // ---- go --------------------------------------------------------------------------------
  game.phase = 'title';
  lastPhase = 'title';
  showScreen('title');
  requestAnimationFrame(frame);

  // expose for tests/debug in the console
  window.LN_BOOT = { get game() { return game; }, startNight, input };
})();