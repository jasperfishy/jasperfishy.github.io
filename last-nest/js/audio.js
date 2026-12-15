/* Last Nest — synthesized audio. No samples; everything is generated with
   WebAudio oscillators and noise buffers. All calls are safe no-ops until
   unlock() runs from a user gesture (autoplay-policy friendly). */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LN = root.LN || {};
  root.LN.audio = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  let ctx = null;
  let master = null;
  let enabled = true;
  let noiseBuf = null;

  function ensure() {
    if (ctx) return true;
    const AC = typeof window !== 'undefined' &&
      (window.AudioContext || window.webkitAudioContext);
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    // Pre-build 1s of white noise for percussive/whoosh sounds.
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return true;
  }

  function now() { return ctx ? ctx.currentTime : 0; }

  function tone(opts) {
    if (!enabled || !ensure()) return;
    const {
      type = 'sine', freq = 440, endFreq = null, dur = 0.2,
      gain = 0.2, attack = 0.005, delay = 0
    } = opts;
    const t0 = now() + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  function noise(opts) {
    if (!enabled || !ensure()) return;
    const {
      dur = 0.2, gain = 0.2, filterFreq = 1200, filterType = 'lowpass',
      q = 0.8, delay = 0, sweepTo = null
    } = opts;
    const t0 = now() + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(filterFreq, t0);
    if (sweepTo !== null) filt.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t0 + dur);
    filt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt); filt.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  const api = {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    setEnabled(on) { enabled = !!on; },
    isEnabled() { return enabled; },

    // --- game sounds -------------------------------------------------
    meteorWarn() {
      tone({ type: 'triangle', freq: 1400, endFreq: 900, dur: 0.16, gain: 0.06 });
    },
    meteorImpact() {
      noise({ dur: 0.3, gain: 0.3, filterFreq: 900, sweepTo: 120 });
      tone({ type: 'sine', freq: 90, endFreq: 40, dur: 0.35, gain: 0.32 });
    },
    block() {
      tone({ type: 'square', freq: 320, endFreq: 180, dur: 0.12, gain: 0.14 });
      noise({ dur: 0.12, gain: 0.12, filterFreq: 2400, filterType: 'highpass' });
    },
    leap() {
      tone({ type: 'sine', freq: 300, endFreq: 620, dur: 0.18, gain: 0.1 });
    },
    land() {
      noise({ dur: 0.09, gain: 0.1, filterFreq: 500 });
    },
    stomp() {
      tone({ type: 'square', freq: 220, endFreq: 90, dur: 0.14, gain: 0.18 });
      noise({ dur: 0.14, gain: 0.16, filterFreq: 800, sweepTo: 200 });
    },
    slap() {
      noise({ dur: 0.16, gain: 0.22, filterFreq: 3000, filterType: 'highpass' });
      tone({ type: 'sawtooth', freq: 500, endFreq: 140, dur: 0.14, gain: 0.1 });
    },
    crack() {
      noise({ dur: 0.07, gain: 0.24, filterFreq: 5000, filterType: 'highpass' });
      tone({ type: 'triangle', freq: 1900, endFreq: 1200, dur: 0.06, gain: 0.08, delay: 0.01 });
    },
    eggLost() {
      tone({ type: 'sawtooth', freq: 330, endFreq: 110, dur: 0.5, gain: 0.14 });
      noise({ dur: 0.3, gain: 0.12, filterFreq: 700, sweepTo: 150, delay: 0.05 });
    },
    hatch() {
      // rising chirp triad — the reward sound
      tone({ type: 'sine', freq: 660, dur: 0.09, gain: 0.14 });
      tone({ type: 'sine', freq: 830, dur: 0.09, gain: 0.14, delay: 0.09 });
      tone({ type: 'sine', freq: 990, dur: 0.16, gain: 0.16, delay: 0.18 });
    },
    babyChirp() {
      tone({ type: 'sine', freq: 1200 + Math.random() * 500, endFreq: 1800, dur: 0.07, gain: 0.05 });
    },
    pteroScreech() {
      tone({ type: 'sawtooth', freq: 1500, endFreq: 700, dur: 0.22, gain: 0.07 });
    },
    rexRoar() {
      tone({ type: 'sawtooth', freq: 120, endFreq: 55, dur: 0.9, gain: 0.3 });
      tone({ type: 'sawtooth', freq: 90, endFreq: 45, dur: 0.9, gain: 0.22, delay: 0.05 });
      noise({ dur: 0.8, gain: 0.14, filterFreq: 400, sweepTo: 120, delay: 0.05 });
    },
    rexStomp() {
      tone({ type: 'sine', freq: 70, endFreq: 35, dur: 0.4, gain: 0.34 });
      noise({ dur: 0.35, gain: 0.2, filterFreq: 600, sweepTo: 100 });
    },
    rexHit() {
      // T-Rex takes a hit: heavy thud + downward groan
      tone({ type: 'sine', freq: 95, endFreq: 45, dur: 0.22, gain: 0.3 });
      tone({ type: 'sawtooth', freq: 150, endFreq: 60, dur: 0.2, gain: 0.12 });
      noise({ dur: 0.16, gain: 0.18, filterFreq: 700, sweepTo: 180 });
    },
    bite() {
      // jaws snap shut: sharp filtered noise burst + low snap
      noise({ dur: 0.08, gain: 0.26, filterFreq: 2600, filterType: 'highpass' });
      tone({ type: 'square', freq: 280, endFreq: 90, dur: 0.09, gain: 0.14 });
    },
    waveClear() {
      tone({ type: 'triangle', freq: 523, dur: 0.12, gain: 0.12 });
      tone({ type: 'triangle', freq: 659, dur: 0.12, gain: 0.12, delay: 0.12 });
      tone({ type: 'triangle', freq: 784, dur: 0.24, gain: 0.14, delay: 0.24 });
    },
    gameOver() {
      tone({ type: 'triangle', freq: 392, dur: 0.25, gain: 0.12 });
      tone({ type: 'triangle', freq: 330, dur: 0.25, gain: 0.12, delay: 0.25 });
      tone({ type: 'triangle', freq: 262, dur: 0.5, gain: 0.14, delay: 0.5 });
    },
    victory() {
      const seq = [523, 659, 784, 1047, 784, 1047, 1319];
      seq.forEach((f, i) => tone({ type: 'triangle', freq: f, dur: i === seq.length - 1 ? 0.5 : 0.14, gain: 0.14, delay: i * 0.13 }));
    },
    uiClick() {
      tone({ type: 'square', freq: 700, dur: 0.04, gain: 0.05 });
    }
  };

  return api;
});