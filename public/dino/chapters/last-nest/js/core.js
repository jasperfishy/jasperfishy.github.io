/* Last Nest — core utilities. Pure, DOM-free: testable under plain node. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LN = root.LN || {};
  Object.assign(root.LN, api);
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  // Deterministic RNG (mulberry32) so runs can be replayed in tests.
  function makeRng(seed) {
    let s = (seed >>> 0) || 0x9e3779b9;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rand = (rng, lo, hi) => lo + rng() * (hi - lo);
  const randInt = (rng, lo, hi) => Math.floor(lo + rng() * (hi - lo + 1));
  const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];

  // Axis-aligned overlap. a/b: {x, y, w, h} with x,y as top-left.
  const overlap = (a, b) =>
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  // Circle vs AABB — used for meteor blast radius vs dino.
  function circleVsRect(cx, cy, r, rect) {
    const nx = clamp(cx, rect.x, rect.x + rect.w);
    const ny = clamp(cy, rect.y, rect.y + rect.h);
    const dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy <= r * r;
  }

  // Score model. Guard actions accumulate; cracks subtract; hatching pays.
  const SCORE = {
    block: 25,        // meteor absorbed by the dino's head
    stomp: 60,        // pterosaur stomped
    slap: 45,         // pterosaur slapped
    rexHit: 150,      // each stomp on the T-Rex head
    rexDown: 400,     // T-Rex defeated
    hatch: 100,       // egg reached hatchling
    eggLost: -75,     // egg cracked beyond repair
    waveClear: 250,   // wave survived
    perfectWave: 150  // no egg damage during a wave
  };

  // Rank from score + hatch count. Thresholds tuned so a clean run of 9
  // hatches with no losses lands at S.
  function rankFor(score, hatched) {
    if (hatched >= 9 && score >= 2400) return 'S';
    if (score >= 1800) return 'A';
    if (score >= 1100) return 'B';
    if (score >= 500) return 'C';
    return 'D';
  }

  const RANK_TEXT = {
    S: 'Legendary guardian',
    A: 'Fearless parent',
    B: 'Steady defender',
    C: 'Scrappy survivor',
    D: 'The night was hard'
  };

  // Waves table — the whole difficulty curve lives here.
  const WAVES = [
    {
      name: 'First Rain',
      hint: 'Meteors are falling. Stand under them and let your head take the hit.',
      eggsToHatch: 1,
      meteors: { total: 6, interval: [2.4, 3.6] },
      pteros: { total: 1, interval: [7, 10] },
      rex: 0
    },
    {
      name: 'Watchful Skies',
      hint: 'More meteors — and pterosaurs are coming for the eggs. Leap onto them, or slap with T.',
      eggsToHatch: 2,
      meteors: { total: 9, interval: [1.9, 3.0] },
      pteros: { total: 3, interval: [5.5, 8] },
      rex: 0
    },
    {
      name: 'Storm Front',
      hint: 'The rain doubles. Keep every egg intact for a perfect-wave bonus.',
      eggsToHatch: 2,
      meteors: { total: 12, interval: [1.5, 2.5] },
      pteros: { total: 4, interval: [4.5, 7] },
      rex: 0
    },
    {
      name: 'Heavy Footsteps',
      hint: 'Something big is in the treeline. Stomp its head three times — and dodge the shockwave when it lands.',
      eggsToHatch: 2,
      meteors: { total: 10, interval: [2.0, 3.2] },
      pteros: { total: 3, interval: [5, 8] },
      rex: 1
    },
    {
      name: 'The Last Night',
      hint: 'Everything at once. Two T-Rexes. Nine eggs. One nest. Guard it.',
      eggsToHatch: 2,
      meteors: { total: 13, interval: [1.6, 2.6] },
      pteros: { total: 5, interval: [4, 6.5] },
      rex: 2
    }
  ];

  const TOTAL_EGGS = 9;
  const EGG_CRACKS = 2;      // cracks before an egg is lost
  const SLAP_CHARGE_SECONDS = 6;

  return {
    clamp, lerp, makeRng, rand, randInt, pick,
    overlap, circleVsRect,
    SCORE, rankFor, RANK_TEXT,
    WAVES, TOTAL_EGGS, EGG_CRACKS, SLAP_CHARGE_SECONDS
  };
});