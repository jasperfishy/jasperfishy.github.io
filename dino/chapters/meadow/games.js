// The Dino Meadow game types. Each takes a round context `g` from engine.js (see beginRound).
// Five rounds per play-through; round index drives a gentle difficulty ramp and a change of mechanic.
import {tokens,colours,shuffle} from './catalog.js?v=du-325dfc8762d34639';
import {dinoSVG} from './art.js?v=du-325dfc8762d34639';
import * as E from './engine.js?v=du-325dfc8762d34639';

export const games={};
const withArticle=(name)=>(/^[aeiou]/i.test(name)?'an ':'a ')+name;
const el=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;};
/* The valley's own things, because each of these is a photograph the universe
 * already has. It used to hold apples, carrots and ladybirds, which have no
 * picture here and so showed the child a cartoon next to a photoreal dinosaur. */
const NAME={'🥚':'egg','🍓':'berry','🌿':'fern','🌰':'seed cone','🐚':'shell','🦋':'butterfly','🍄':'mushroom','🌼':'flower','⭐':'star','🌈':'rainbow','🪨':'stone','🐟':'fish','🌙':'moon','🪶':'feather','☘️':'moss','🐌':'snail'};
const POOL=Object.keys(NAME);

/* ---------- living fields: things that actually move ----------
 * These rounds used to lay their pictures out in a tidy row, so the only verb a
 * child had was to scan left to right and tap. Here the crowd is walked by
 * g.loop every frame, so finding the right specimen means tracking something
 * that is really going about its business in the grass — and no two rounds ever
 * arrive in the same shape. Nothing counts down and nothing is lost when a
 * thing wanders past: the meadow still keeps its promise of no clocks. */
const ROLLERS = new Set(['🥚', '🍓', '🌰', '🐚', '🪨', '🍄', '🌼', '⭐']);
const FLOATERS = new Set(['🦋', '🌈', '🪶', '🌙', '☘️', '🌿']);
function roamField(g, items, o = {}) {
  const box = el('div', 'roam-field' + (o.cls || ''));
  box.style.setProperty('--rh', (o.height || 250) + 'px');
  g.play.append(box);
  const base = (o.speed ?? (g.easy ? .04 : .058)) + g.round * (o.ramp ?? .007);
  const crowd = items.map((it, i) => {
    const b = el('button', 'roamer', it.html);
    b.style.setProperty('--rs', (it.size || 84) + 'px');
    if (it.value) b.dataset.value = it.value;
    if (it.label) b.setAttribute('aria-label', it.label);
    const p = { b, it, i, x: .08 + Math.random() * .84, y: .12 + Math.random() * .74,
      a: Math.random() * 6.28, v: base * (.78 + Math.random() * .5),
      wob: .5 + Math.random() * .9, ph: Math.random() * 6.28,
      roll: ROLLERS.has(it.value), dist: 0, held: false };
    b.onclick = () => { if (b.classList.contains('gone')) return; if (box.classList.contains('still') && !o.retap) return; o.onPick(it, p, b); };
    box.append(b);
    return p;
  });
  /* Rounds that ask the child to compare the crowd — which is biggest, how many
   * are there — cannot have two of them standing on the same spot, where one
   * picture hides another. They start in their own lanes and are pressed apart
   * whenever their boxes overlap, so nothing is ever unfindable. */
  if (o.spread) crowd.forEach((p, i) => {
    p.x = (i + .5) / crowd.length;
    p.y = .22 + Math.random() * .56;
  });
  const separate = (w, h) => {
    for (let i = 0; i < crowd.length; i++) {
      const a = crowd[i];
      if (a.b.classList.contains('gone')) continue;
      for (let j = i + 1; j < crowd.length; j++) {
        const b = crowd[j];
        if (b.b.classList.contains('gone')) continue;
        const dx = (b.x - a.x) * w, dy = (b.y - a.y) * h;
        const d = Math.hypot(dx, dy) || 1;
        const room = ((a.it.size || 84) + (b.it.size || 84)) * .46;
        if (d >= room) continue;
        const push = (room - d) / 2, ux = dx / d, uy = dy / d;
        a.x = Math.min(.96, Math.max(.04, a.x - ux * push / w));
        a.y = Math.min(.95, Math.max(.05, a.y - uy * push / h));
        b.x = Math.min(.96, Math.max(.04, b.x + ux * push / w));
        b.y = Math.min(.95, Math.max(.05, b.y + uy * push / h));
      }
    }
  };
  let t = Math.random() * 9, w = 0, h = 0, rt = 0;
  g.loop(dt => {
    t += dt; rt += dt;
    if (rt > .4 || !w) { rt = 0; w = box.clientWidth || 520; h = box.clientHeight || 250; }
    if (box.classList.contains('still')) return;
    if (o.spread) separate(w, h);
    for (const p of crowd) {
      if (p.b.classList.contains('gone')) continue;
      p.a += Math.sin(t * p.wob + p.ph) * dt * 1.4;
      const v = p.held ? 0 : p.v, dx = Math.cos(p.a) * v * dt, dy = Math.sin(p.a) * v * dt * .55;
      p.x += dx; p.y += dy; p.dist += dx * w;
      if (p.x < .04) { p.x = .04; p.a = Math.PI - p.a; }
      if (p.x > .96) { p.x = .96; p.a = Math.PI - p.a; }
      if (p.y < .05) { p.y = .05; p.a = -p.a; }
      if (p.y > .95) { p.y = .95; p.a = -p.a; }
      /* A counted thing has stopped to be looked at, so it squares up to the child
       * instead of staying turned the way it was wandering. The number pinned to
       * it rides on the tile, and a mirrored tile shows a mirrored numeral — which
       * is the one thing a counting round must not put in front of a child. */
      const shown = p.counted;
      const face = Math.cos(p.a) < 0 && !shown ? -1 : 1;
      const lift = (p.roll || p.held) ? 0 : Math.sin(t * 2.1 + p.ph) * (FLOATERS.has(p.it.value) ? 9 : 5);
      p.px = p.x * w; p.py = p.y * h + lift;
      /* Written as the separate translate/rotate/scale properties, not one
       * transform string: the cheer in g.right animates `transform`, and a
       * transform keyframe replaces the whole property, which would yank the
       * thing to the corner of the field for 380ms in the middle of praising
       * the child for finding it. */
      p.b.style.translate = `${p.px.toFixed(1)}px ${p.py.toFixed(1)}px`;
      p.b.style.rotate = `${((p.roll && !shown ? p.dist * .9 : 0) + (p.it.tilt || 0)).toFixed(1)}deg`;
      /* A single value would scale both axes, which turns the thing upside down
       * rather than turning it round to face the other way. */
      p.b.style.scale = p.it.flip === false || shown ? '1 1' : `${face} 1`;
    }
    if (o.tick) o.tick(t, crowd);
  });
  return { box, crowd,
    still() { box.classList.add('still'); },
    live() { return crowd.filter(p => !p.b.classList.contains('gone')); } };
}

/* ---------- a hand that can pick something up and feel it swing ----------
 * Every rebuilt round below needs the same three things: a picture that will not
 * hold still, a hand that can pick one up, and somewhere to put it down. The
 * picture hangs off the pointer on a spring, so it lags, overshoots and tilts
 * with its speed — a thing with weight, not a card under a finger. Tapping the
 * thing and then tapping where it goes is the same act for a keyboard or for a
 * child who cannot drag, and both routes end in the one `drop` callback.
 * Nothing is ever lost: a thing put down nowhere simply goes back to what it
 * was doing, so no round here can dead-end on a slip. */
function dragger(g) {
  let drag = null, stamp = 0;
  const off = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); };
  const home = d => {
    if (!d.gh) return;
    const r = d.el.getBoundingClientRect();
    d.gh.style.transition = 'translate .34s cubic-bezier(.3,1.4,.5,1),rotate .34s';
    d.gh.style.translate = `${(r.left + r.width / 2).toFixed(1)}px ${(r.top + r.height / 2).toFixed(1)}px`;
    d.gh.style.rotate = '0deg';
    setTimeout(() => d.gh.remove(), 380);
  };
  const move = e => {
    if (!g.alive()) { if (drag && drag.gh) drag.gh.remove(); drag = null; off(); return; }
    if (!drag) return;
    drag.tx = e.clientX; drag.ty = e.clientY;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) {
      drag.moved = true;
      /* Nothing on the shelf says where a carried thing belongs until it is in the
       * hand, so the round's target starts asking for it at the moment of the lift.
       * A tap never lights this, because a tap is not carrying anything. */
      if (g.play) g.play.classList.add('grabbing');
      if (drag.big) {
        /* A pot is a whole thing, not a picture of one: the hand has to be holding
         * the same object it picked up, so the ghost carries a copy at its size. */
        const r = drag.el.getBoundingClientRect();
        drag.gh = el('div', 'grab-ghost in-hand');
        const c = drag.el.cloneNode(true);
        c.classList.remove('held');
        c.style.position = 'absolute'; c.style.inset = '0';
        drag.gh.append(c);
        drag.gh.style.width = r.width + 'px'; drag.gh.style.height = r.height + 'px';
        drag.gh.style.margin = `${(-r.height / 2).toFixed(1)}px 0 0 ${(-r.width / 2).toFixed(1)}px`;
      } else {
        drag.gh = el('div', 'grab-ghost', drag.el.innerHTML);
        drag.gh.style.fontSize = getComputedStyle(drag.el).fontSize;
      }
      document.body.append(drag.gh);
    }
  };
  const end = e => {
    if (!g.alive()) { if (drag && drag.gh) drag.gh.remove(); drag = null; off(); return; }
    if (!drag) return;
    const d = drag; drag = null;
    if (g.play) g.play.classList.remove('grabbing');
    d.el.classList.remove('held');
    if (!d.moved) return;                      // a tap: the element's own click owns it
    /* The click that follows a real drag must not also count as a tap. It is set to
     * wear off on its own rather than waiting for the next grab, because a child
     * working the shelf with a keyboard sends a click with no pointerdown ahead of
     * it, and a flag only pointerdown clears would silence that item for good. */
    d.el.dataset.swallow = String(++stamp);
    const mine = stamp;
    setTimeout(() => { if (d.el.dataset.swallow === String(mine)) delete d.el.dataset.swallow; }, 120);
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const target = under && under.closest ? under.closest('.drop-target') : null;
    if (target && d.onDrop(d.item, target, d.gh)) { setTimeout(() => d.gh && d.gh.remove(), 750); return; }
    home(d);
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  return {
    get held() { return drag; },
    /** make `node` pick-up-able; `item` is whatever the round wants back */
    attach(node, item, onDrop, o = {}) {
      node.onpointerdown = e => {
        if (drag) return;
        e.preventDefault();
        delete node.dataset.swallow;
        try { node.setPointerCapture(e.pointerId); } catch {}
        drag = { el: node, item, onDrop, big: !!o.big, x: e.clientX, y: e.clientY, tx: e.clientX, ty: e.clientY, vx: 0, vy: 0, sx: e.clientX, sy: e.clientY, moved: false, gh: null };
        node.classList.add('held'); E.sfx('tap');
      };
    },
    /* k=120, c=14 measured on a 300px swing: settles inside half a second with one
     * visible overshoot, which is what reads as weight without reading as lag. */
    tick(dt) {
      if (!drag || !drag.gh) return;
      drag.vx += ((drag.tx - drag.x) * 120 - drag.vx * 14) * dt;
      drag.vy += ((drag.ty - drag.y) * 120 - drag.vy * 14) * dt;
      drag.x += drag.vx * dt; drag.y += drag.vy * dt;
      drag.gh.style.translate = `${drag.x.toFixed(1)}px ${drag.y.toFixed(1)}px`;
      drag.gh.style.rotate = `${Math.max(-22, Math.min(22, drag.vx * .035)).toFixed(1)}deg`;
    },
    release() { off(); if (drag && drag.gh) drag.gh.remove(); drag = null; }
  };
}
/* A field of things that drift, each one pick-up-able by the dragger above. */
function grabField(g, items, o = {}) {
  const box = el('div', 'roam-field' + (o.cls || ''));
  box.style.setProperty('--rh', (o.height || 250) + 'px');
  g.play.append(box);
  const base = (o.speed ?? (g.easy ? .026 : .04)) + g.round * (o.ramp ?? .004);
  const hand = dragger(g);
  let sel = null, w = 0, h = 0, rt = 0, t = Math.random() * 9;
  const setSel = p => {
    if (sel) { sel.held = false; sel.b.classList.remove('selected'); }
    sel = p;
    if (p) { p.held = true; p.b.classList.add('selected'); E.sfx('tap'); if (o.onPick) o.onPick(p); }
  };
  const take = p => { p.gone = true; p.held = false; p.b.classList.add('gone'); if (sel === p) sel = null; };
  const drop = (p, target, gh) => {
    const ok = o.drop ? o.drop(p, target, gh || p.b) : false;
    if (ok && o.consume !== false) take(p);
    return ok;
  };
  const crowd = items.map((it, i) => {
    const b = el('button', 'roamer grab', it.html);
    b.style.setProperty('--rs', (it.size || 84) + 'px');
    if (it.value != null) b.dataset.value = it.value;
    b.setAttribute('aria-label', it.label || NAME[it.value] || 'a thing');
    const p = { b, it, i, x: .1 + Math.random() * .8, y: .16 + Math.random() * .68, a: Math.random() * 6.28,
      v: base * (.7 + Math.random() * .6), wob: .5 + Math.random() * .9, ph: Math.random() * 6.28,
      held: false, gone: false, px: 0, py: 0 };
    hand.attach(b, p, drop);
    b.onclick = () => { if (p.gone || hand.held || b.dataset.swallow) return; setSel(sel === p ? null : p); };
    box.append(b);
    return p;
  });
  /* the tap route: pick a thing, then tap where it goes. Bound to the document and
   * not to #play, which every round reuses, and it unsubscribes itself the first
   * time a click arrives after its round has gone. */
  const tapTarget = e => {
    if (!g.alive()) { document.removeEventListener('click', tapTarget, true); return; }
    const t = e.target.closest && e.target.closest('.drop-target');
    if (!t || !sel) return;
    const p = sel; setSel(null);
    drop(p, t, null);
  };
  document.addEventListener('click', tapTarget, true);
  g.loop(dt => {
    if (!g.alive()) { hand.release(); g.play.classList.remove('grabbing'); document.removeEventListener('click', tapTarget, true); return; }
    g.play.classList.toggle('grabbing', !!(hand.held || sel));
    t += dt; rt += dt;
    if (rt > .4 || !w) { rt = 0; w = box.clientWidth || 520; h = box.clientHeight || 250; }
    const carried = hand.held;
    for (const p of crowd) {
      if (p.gone) continue;
      if (!p.held && !(carried && carried.item === p)) {
        p.a += Math.sin(t * p.wob + p.ph) * dt * 1.4;
        p.x += Math.cos(p.a) * p.v * dt; p.y += Math.sin(p.a) * p.v * dt * .55;
        if (p.x < .06) { p.x = .06; p.a = Math.PI - p.a; }
        if (p.x > .94) { p.x = .94; p.a = Math.PI - p.a; }
        if (p.y < .1) { p.y = .1; p.a = -p.a; }
        if (p.y > .9) { p.y = .9; p.a = -p.a; }
      }
      p.px = p.x * w; p.py = p.y * h;
      p.b.style.translate = `${p.px.toFixed(1)}px ${p.py.toFixed(1)}px`;
      p.b.style.rotate = `${(p.held ? 0 : Math.sin(t * 1.7 + p.ph) * 7).toFixed(1)}deg`;
    }
    hand.tick(dt);
    if (o.tick) o.tick(t, dt, crowd);
  });
  return { box, crowd, hand, live: () => crowd.filter(p => !p.gone), take };
}
/* ---------- Matching: same picture, shadow, odd one out, pairs ---------- */
games.match = g => {
  const t = POOL[(g.level * 4 + g.round * 3) % POOL.length];
  const mode = ['same', 'same', 'shadow', 'odd', 'pairs'][g.round];
  const others = g.shuffle(POOL.filter(x => x !== t));
  if (mode === 'same' || mode === 'shadow') {
    const shadow = mode === 'shadow';
    const count = g.easy ? (g.round === 0 ? 3 : 4) : 5;
    g.say(shadow ? `Who is making this shadow? Catch the ${NAME[t]}.` : `Find the ${NAME[t]} — it is moving about in the grass!`);
    const target = el('div', 'target-card' + (shadow ? ' shadow' : ''), `<span>${t}</span><small>${shadow ? 'a shadow' : 'look at me!'}</small>`);
    g.play.append(target);
    const opts = g.shuffle([t, ...others.slice(0, count - 1)]);
    const f = roamField(g, opts.map(v => ({ html: v, value: v, label: NAME[v] })), {
      onPick: (it, p, b) => {
        if (it.value !== t) { b.classList.add('gone'); g.wrong(b, { text: `That is a ${NAME[it.value]}. Look for the ${NAME[t]}!` }); return; }
        f.still();
        f.crowd.forEach(p => { if (p.it.value !== t) p.b.classList.add('fade'); });
        g.right(b);
        g.fly(b, target, t).then(() => { target.classList.remove('shadow'); target.classList.add('lit'); E.burstAt(target, { kind: 'sparkle', n: 16 }); E.sfx('sparkle'); g.win(); });
      } });
    g.onAssist(() => g.hint(f.crowd[opts.indexOf(t)].b));
    return;
  }
  if (mode === 'odd') {
    const odd = others[0];
    g.say('One of these is not like the others. Which one, as they go by?');
    const items = g.shuffle([t, t, t, t, odd]);
    const f = roamField(g, items.map(v => ({ html: v, value: v, label: NAME[v] })), {
      height: 270, cls: ' odd-field', onPick: (it, p, b) => {
        if (it.value !== odd) { b.classList.add('gone'); g.wrong(b, { text: 'That one is the same as the others. Look again!' }); return; }
        f.still(); g.right(b, { kind: 'sparkle' }); b.classList.add('lit');
        f.crowd.forEach(p => { if (p.b !== b) p.b.classList.add('fade'); });
        g.win();
      } });
    g.onAssist(() => g.hint(f.crowd[items.indexOf(odd)].b));
    return;
  }
  // pairs: the whole deck is loose in the meadow — tap two of the same kind
  const kinds = g.shuffle(POOL).slice(0, g.easy ? 3 : 4);
  const deck = g.shuffle([...kinds, ...kinds]);
  let first = null, left = kinds.length;
  g.say('Tap two of the same kind. Hold one still and find its partner!');
  const f = roamField(g, deck.map(v => ({ html: v, value: v, label: NAME[v] })), {
    height: 300, cls: ' pairs-field', speed: g.easy ? .05 : .072, onPick: (it, p, b) => {
      if (first === p) { p.held = false; b.classList.remove('selected'); first = null; return; }
      if (!first) { first = p; p.held = true; b.classList.add('selected'); E.sfx('tap'); return; }
      const a = first; first = null; a.held = false; a.b.classList.remove('selected');
      if (a.it.value === it.value) {
        g.right(b, { kind: 'sparkle', n: 12 }); E.burstAt(a.b, { kind: 'sparkle', n: 10 });
        [a.b, b].forEach(x => x.classList.add('lit'));
        g.later(() => { [a.b, b].forEach(x => x.classList.add('gone')); if (--left === 0) g.win(); }, 520);
      } else g.wrong(b, { text: 'Those are different. Try two more!' });
    } });
  g.onAssist(() => { const l = f.live(); const m = l.find((c, i) => l.some((d, j) => j !== i && d.it.value === c.it.value)); if (m) g.hint(m.b); });
};



/* ---------- Counting: tap to count, give the right number, which pile is more ---------- */
const WORDS=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
const COUNT_ITEMS=['🥚','🍓','🌿','🐚','⭐'];
const PLURAL={'🥚':'eggs','🍓':'berries','🌿':'ferns','🐚':'shells','⭐':'stars'};
games.count=g=>{
 const item=COUNT_ITEMS[g.level%5];
 const top=g.easy?[2,3,4,5,6][g.round]:[3,5,7,8,10][g.round];
 const mode=['tap','more','give','tap','give'][g.round];
 const wanderers=(n,size)=>Array.from({length:n},(_,i)=>({html:item,value:item,label:`${NAME[item]} ${i+1}`,size}));
 const badge=n=>{const i=el('i','countbadge');i.textContent=String(n);return i;};
 /* The frame loop is what normally squares a counted thing up, and the last one
  * is counted in the same tick that stills the field, so it would be frozen
  * mid-stride with its number facing the wrong way round. Presenting it is done
  * where the counting happens instead. */
 const present=b=>{b.style.scale='1 1';b.style.rotate='0deg';};
 if(mode==='tap'){
  /* The things wander while they are being counted and settle the moment they
   * are: each one stops, wears its number and says it, so the count is built out
   * of the things themselves instead of being read off a row of cards. The round
   * used to end by asking which of three numerals was the answer, which turned
   * the counting a child had just done with their own hands into a symbol test.
   * A hungry dinosaur arrives instead and every counted thing is fed to him, one
   * mouthful per tap, the number said again as it goes in. The count is done
   * twice: once to make it, once to mean it. */
  g.say(`Count the ${PLURAL[item]}. Tap each one as it wanders by!`);
  const head=el('div','count-head waiting');
  const mouth=el('div','count-mouth');
  const ask=el('p','count-ask','Count them all and I will be so full!');
  const belly=el('div','count-belly');
  const dino=D_dino(SPECIES_BY_LEVEL[g.level%5],{state:'idle',size:126});
  mouth.append(dino);head.append(mouth,ask,belly);
  g.play.prepend(head);
  let counted=0,fed=0,phase=1;
  const feed=p=>{
   const b=p.b;
   if(b.classList.contains('gone')||p.flying)return;
   p.flying=true;
   const r=mouth.getBoundingClientRect();
   b.classList.add('gone');
   g.fly(b,{x:r.left+r.width*.58,y:r.top+r.height*.36},item).then(()=>{
    fed++;
    dino.setState('eat',900);E.sfx('chomp');E.burstAt(mouth,{kind:'dust',n:5});
    const crumb=el('span','crumb');crumb.textContent=item;belly.append(crumb);
    E.step(fed-1,.2);g.speak(WORDS[fed]);
    ask.textContent=fed===top?'Full! Thank you!':`${WORDS[fed]} of ${top} eaten!`;
    if(fed===top){
     dino.setState('happy',1800);E.sfx('roar');
     g.later(()=>{g.speak(`${WORDS[top]}! You counted ${top} ${PLURAL[item]}!`);
      g.right(belly,{kind:'hearts',n:12});g.win({delay:2000});},800);
    }
   });
  };
  const field=roamField(g,wanderers(top,82),{
   height:236,speed:g.easy?.03:.045,retap:true,
   onPick:(it,p,b)=>{
    if(phase===1){
     if(p.counted)return;
     p.counted=true;p.held=true;counted++;
     b.classList.add('counted');
     present(b);
     b.append(badge(counted));
     E.step(counted-1,.2);g.speak(WORDS[counted]);E.burstAt(b,{kind:'sparkle',n:6});
     if(counted===top){
      field.still();phase=2;
      g.later(()=>{head.classList.remove('waiting');dino.setState('walk',1100);
       ask.textContent='Feed him every one you counted!';
       g.say(`A hungry dinosaur! Feed him every one you counted — tap them, and count as they go in.`);},700);
     }
     return;
    }
    if(p.counted)feed(p);
   }});
  g.onAssist(()=>{const p=field.crowd.find(c=>phase===1?!c.counted:c.counted&&!c.b.classList.contains('gone'));if(p)g.hint(p.b);});
  return;
 }
 if(mode==='more'){
  /* Two little fields rather than two printed piles, so "which has more" is
   * something the child can settle by counting rather than by guessing. The
   * totals stay hidden until the pile is chosen. */
  const fewer=g.level%2===1,cap=Math.min(top,6);
  const a=Math.max(1,cap-1-(g.round%2)),b=a+1+(g.level%2);
  const mine=g.shuffle([a,b]);
  const want=fewer?Math.min(a,b):Math.max(a,b);
  g.say(`Which pile has ${fewer?'fewer':'more'} ${PLURAL[item]}? Tap them to count.`);
  const row=el('div','piles');g.play.append(row);
  const cells=mine.map(k=>{
   const cell=el('div','pile-cell');
   cell.counted=0;cell.k=k;
   cell.head=el('span','pile-head','count me');
   const field=roamField(g,wanderers(k,64),{
    cls:' twin',height:200,speed:g.easy?.02:.032,
    onPick:(it,p,btn)=>{
     if(p.counted)return;
     p.counted=true;p.held=true;cell.counted++;
     btn.classList.add('counted');
     present(btn);
     btn.append(badge(cell.counted));
     E.step(cell.counted-1,.2);g.speak(WORDS[cell.counted]);E.burstAt(btn,{kind:'sparkle',n:5});
     if(cell.counted===k){field.still();cell.head.textContent=`${k} ${PLURAL[item]}`;}
    }});
   cell.field=field;
   const pick=el('button','pile','This pile!');
   pick.dataset.value=String(k);
   pick.setAttribute('aria-label',`choose the pile of ${k} ${PLURAL[item]}`);
   pick.onclick=()=>{
    if(row.classList.contains('locked'))return;
    if(k!==want){g.wrong(pick,{text:`Count them. Which has ${fewer?'fewer':'more'}?`});return;}
    row.classList.add('locked');g.right(pick);pick.classList.add('lit');
    cells.forEach(c=>{c.field.still();c.head.textContent=`${c.k} ${PLURAL[item]}`;});
    g.win();
   };
   cell.append(field.box,cell.head,pick);
   row.append(cell);
   return cell;
  });
  g.onAssist(()=>{const c=cells.find(x=>x.k===want);if(c)g.hint(c.lastChild);});
  return;
 }
 // give: carry exactly N into the nest
 const N=Math.max(2,top);
 g.say(`Please give the dinosaur ${N} ${PLURAL[item]}.`);
 const wrap=el('div','give-top');
 const nest=el('div','nest',`<div class="ask"><b>${N}</b><span>${WORDS[N]}</span></div><div class="nest-dino">${dinoSVG(g.level)}</div><div class="nest-bowl drop-target"><div class="nest-items"></div><span class="nest-count">0 / ${N}</span></div>`);
 wrap.append(nest);g.play.append(wrap);
 const bowl=nest.querySelector('.nest-items'),countEl=nest.querySelector('.nest-count'),target=nest.querySelector('.nest-bowl');
 let given=0;
 /* Carried, not tapped: the things drift in the grass below the nest and the
  * child picks one up and puts it in the bowl. A thing put down anywhere else
  * simply goes back to the grass, so a slip costs nothing and cannot dead-end.
  * The bowl refusing an extra one is not a mistake either — it is full. */
 const field=grabField(g,Array.from({length:N+3},()=>({html:item,value:item,label:`a ${NAME[item]}`,size:76})),{
  height:210,speed:g.easy?.018:.028,
  drop:(p,t)=>{
   if(!target.contains(t))return false;
   if(given>=N){g.note('The nest is full. That one can stay in the grass.');return false;}
   given++;
   const s=el('span','nest-item',item);bowl.append(s);
   E.step(given-1,.2);g.speak(WORDS[given]);E.burstAt(s,{kind:'sparkle',n:5});
   countEl.textContent=`${given} / ${N}`;E.animate(countEl,[{transform:'scale(1.4)'},{transform:'scale(1)'}],{duration:260});
   if(given===N){target.classList.add('full');g.right(nest,{n:14});nest.classList.add('happy');g.win();}
   return true;
  }});
 g.onAssist(()=>{const p=field.live()[0];if(p)g.hint(p.b);});
};

/* ---------- Colour hunt: match, paint the dino, pop balloons, mix, build a rainbow ---------- */
const potHTML=(c,label=true)=>`<span class="pot" style="--c:${c[1]}"></span>${label?`<small>${c[0]}</small>`:''}`;
const BASIC=colours.slice(0,8);
const MIXES=[[0,2,1,'orange'],[4,2,3,'green'],[0,4,5,'purple'],[0,8,6,'pink']];
games.colours=g=>{
 const mode=['match','paint','balloons','mix','rainbow'][g.round];
 const target=BASIC[(g.level*2+g.round*3)%BASIC.length];
 const lower=target[0].toLowerCase();
 if(mode==='match'){
  /* A herd painted every colour but one, out walking: the child is looking for a
   * dinosaur the colour of the pot, not comparing two swatches that sit still
   * side by side. */
  g.say(`Find ${lower}. Which dinosaur is the same colour?`);
  const tc=el('div','target-card',`<span class="pot big" style="--c:${target[1]}"></span><small>${target[0]}</small>`);g.play.append(tc);
  const herd=g.shuffle([target,...g.shuffle(BASIC.filter(c=>c!==target)).slice(0,g.easy?3:5)]);
  const field=roamField(g,herd.map(c=>({html:dinoSVG(g.level,c[1]),value:c[0],label:`a ${c[0].toLowerCase()} dinosaur`,size:118})),{
   height:250,speed:g.easy?.03:.042,
   onPick:(it,p,b)=>{
    if(field.box.classList.contains('still'))return;
    if(it.value!==target[0]){g.wrong(b,{text:`That dinosaur is ${it.value.toLowerCase()}. Look for ${lower}!`});return;}
    field.still();g.speak(target[0]);
    E.sfx('splash');E.burstAt(b,{kind:'drops',n:12,color:target[1]});
    g.right(b,{kind:'sparkle'});b.classList.add('lit');g.win();
   }});
  field.crowd.forEach(p=>p.b.classList.add('painted'));
  g.onAssist(()=>{const p=field.crowd.find(c=>c.it.value===target[0]);if(p)g.hint(p.b);});
  return;
 }
 if(mode==='paint'){
  /* "Paint the dinosaur blue" was a multiple choice question wearing a smock: one tap
   * and the whole animal changed colour, so nothing was ever painted. The pot has to be
   * carried over, and the colour then appears only where the brush has actually been —
   * clipped to the dinosaur's own outline, so a child cannot paint the sky and the
   * animal filling up is the progress. */
  /* the grid is finer than the brush so a thin neck or a tail registers as painted
   * rather than being missed whole between two sample points */
  const W=420,H=360,GW=12,GH=10,R=34;
  g.say(`Paint the dinosaur ${lower}.`);
  const box=el('div','paint-stage drop-target');box.style.setProperty('--ar',`${W}/${H}`);
  const dino=el('div','paint-dino',dinoSVG(g.level,'#e9eef0'));
  const cv=el('canvas','paint-cv');cv.width=W;cv.height=H;
  cv.setAttribute('aria-label',`Paint the ${lower} dinosaur`);
  box.append(dino,cv);g.play.append(box);
  const brush=el('div','brush','🖌️');box.append(brush);
  const acc=document.createElement('canvas');acc.width=W;acc.height=H;
  const actx=acc.getContext('2d'),ctx=cv.getContext('2d');
  /* the visible layer is rebuilt from a pristine copy at every dab, because masking the
   * same canvas over and over would nibble away its own edges */
  let sil=null;const inside=new Set();
  const render=()=>{
   ctx.clearRect(0,0,W,H);ctx.drawImage(acc,0,0);
   if(sil){ctx.globalCompositeOperation='destination-in';ctx.drawImage(sil,0,0,W,H);ctx.globalCompositeOperation='source-over';}
  };
  /* The dinosaur on screen is a photograph cut to its own alpha, so the same picture
   * is what tells the brush where the animal is. Rasterising the SVG markup instead
   * cannot work: it carries no xmlns, and its <image> is a relative URL that a data
   * URL has no base to resolve against, so the mask inside it comes out empty. */
  /* where the body actually is: the middle of the frame is often empty sky, and paint
   * dropped there would be erased by the clip and look like nothing had happened */
  let heart=[W/2,H*.62];
  const shape=new Image();
  const photoEl=dino.querySelector('image');
  if(photoEl)shape.src=photoEl.getAttribute('href');
  shape.onload=()=>{
   sil=document.createElement('canvas');sil.width=W;sil.height=H;
   const sc=sil.getContext('2d');
   /* the <image> element's own placement, including xMidYMax meet, so the shape the
    * brush is allowed to paint on sits exactly where the dinosaur is drawn */
   const x=+(photoEl.getAttribute('x')||0),y=+(photoEl.getAttribute('y')||0);
   const bw=+(photoEl.getAttribute('width')||W),bh=+(photoEl.getAttribute('height')||H);
   const k=Math.min(bw/shape.naturalWidth,bh/shape.naturalHeight);
   const dw=shape.naturalWidth*k,dh=shape.naturalHeight*k;
   sc.drawImage(shape,x+(bw-dw)/2,y+(bh-dh),dw,dh);
   const d=sc.getImageData(0,0,W,H).data;
   for(let gy=0;gy<GH;gy++)for(let gx=0;gx<GW;gx++){
    const px=Math.round((gx+.5)/GW*W),py=Math.round((gy+.5)/GH*H);
    if(d[(py*W+px)*4+3]>90)inside.add(gy*GW+gx);
   }
   if(inside.size<8)for(let i=0;i<GW*GH;i++)inside.add(i);
   let sx=0,sy=0;
   inside.forEach(c=>{sx+=((c%GW)+.5)/GW*W;sy+=((c/GW|0)+.5)/GH*H;});
   heart=[sx/inside.size,sy/inside.size];
   render();
  };
  /* no photograph to clip against means no animal to stay inside, so the whole stage
   * counts as paintable rather than the round quietly becoming unwinnable */
  if(!photoEl)for(let i=0;i<GW*GH;i++)inside.add(i);
  const hit=new Set();
  let loaded=null;
  /* coverage is counted on the shape, not on how far the hand travelled: waving the
   * brush in one corner is a lot of movement and very little painting */
  const paint=(a,b)=>{
   /* a little of the photograph is left underneath: fully opaque colour flattens the
    * dinosaur into a cut-out the moment the first dab lands */
   actx.globalAlpha=.86;
   actx.lineCap='round';actx.strokeStyle=loaded[1];actx.lineWidth=R*2;
   /* a dab has no length, and a zero-length stroke paints nothing at all in Chromium,
    * so a tap is drawn as the round it is meant to be */
   if(a[0]===b[0]&&a[1]===b[1]){actx.fillStyle=loaded[1];actx.beginPath();actx.arc(a[0],a[1],R,0,7);actx.fill();}
   else{actx.beginPath();actx.moveTo(a[0],a[1]);actx.lineTo(b[0],b[1]);actx.stroke();}
   render();
   const dx=b[0]-a[0],dy=b[1]-a[1],l2=dx*dx+dy*dy;
   for(let gy=0;gy<GH;gy++)for(let gx=0;gx<GW;gx++){
    const c=gy*GW+gx;
    if(hit.has(c)||!inside.has(c))continue;
    const px=(gx+.5)/GW*W,py=(gy+.5)/GH*H;
    const t=l2?Math.max(0,Math.min(1,((px-a[0])*dx+(py-a[1])*dy)/l2)):0;
    if(Math.hypot(px-(a[0]+dx*t),py-(a[1]+dy*t))<=R)hit.add(c);
   }
   return inside.size?hit.size/inside.size:0;
  };
  const need=g.easy?.5:.68;
  let finished=false;
  const finish=()=>{
   finished=true;cv.classList.add('dry');brush.classList.remove('on');
   dino.innerHTML=dinoSVG(g.level,target[1]);dino.classList.add('lit');
   E.sfx('sparkle');E.burstAt(box,{kind:'sparkle',n:20,color:target[1]});
   g.right(box,{kind:'sparkle',n:16,text:false});
   g.speak(`A ${lower} dinosaur!`);g.note(`A lovely ${lower} dinosaur!`);
   g.win({delay:2100});
  };
  const pt=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height];};
  const moveTool=e=>{const r=box.getBoundingClientRect();brush.style.transform=`translate(${e.clientX-r.left-18}px,${e.clientY-r.top-36}px)`;brush.classList.add('on');};
  let down=false,last=null,lastFx=0;
  cv.onpointerdown=e=>{
   if(!loaded){g.note('Carry a pot of paint over to the dinosaur first!');g.speak('Bring a pot of paint over first.');return;}
   e.preventDefault();down=true;try{cv.setPointerCapture(e.pointerId);}catch{}
   last=pt(e);paint(last,last);moveTool(e);
  };
  cv.onpointermove=e=>{
   if(loaded&&!finished)moveTool(e);
   if(!down||finished)return;
   const p=pt(e);paint(last,p);last=p;
   const now=performance.now();
   if(now-lastFx>130){lastFx=now;E.burst(e.clientX,e.clientY,{kind:'drops',n:2,scale:.7,power:.5});}
   if(inside.size&&hit.size/inside.size>=need)finish();
  };
  cv.onpointerup=cv.onpointercancel=()=>{down=false;};
  cv.onpointerleave=()=>{brush.classList.remove('on');down=false;};
  const commit=(c,b,gh)=>{
   if(c!==target){
    g.wrong(b,{text:`${c[0]} would make it ${c[0].toLowerCase()}! We want ${lower}.`,speech:`That paint makes it ${c[0].toLowerCase()}. We want ${lower}.`});
    return false;
   }
   loaded=c;b.classList.add('gone');if(gh)gh.remove();
   box.classList.remove('drop-target');
   g.say('Now paint! Rub all over the dinosaur.');
   E.sfx('splash');E.burstAt(box,{kind:'drops',n:12,color:c[1]});
   /* the pot leaves a mark the moment it is set down, so the carry has a result */
   paint(heart,heart);
   g.right(box,{kind:'sparkle',n:8,text:false});
   return true;
  };
  const opts=g.shuffle([target,...g.shuffle(BASIC.filter(c=>c!==target)).slice(0,g.easy?2:4)]);
  const shelf=el('div','choices pots');g.play.append(shelf);
  const drag=dragger(g);
  opts.forEach((c,i)=>{
   const b=el('button','choice',potHTML(c,false));
   b.dataset.i=i;b.setAttribute('aria-label',c[0]);
   b.onclick=()=>{if(drag.held||b.dataset.swallow||loaded)return;commit(c,b,null);};
   drag.attach(b,c,(item,t,gh)=>t===box?commit(item,b,gh):false);
   shelf.append(b);
  });
  g.loop(dt=>{if(g.alive())drag.tick(dt);else drag.release();});
  g.onAssist(()=>{
   if(!loaded){const b=[...shelf.children].find(x=>opts[+x.dataset.i]===target);if(b)g.hint(b);}
   else g.hint(box);
  });
  return;
 }
 if(mode==='balloons'){
  const want=g.easy?3:4;
  const others=g.shuffle(BASIC.filter(c=>c!==target)).slice(0,2);
  const list=g.shuffle([...Array(want).fill(target),...Array(g.easy?3:5).fill(0).map((_,i)=>others[i%2])]);
  g.say(`Pop all the ${lower} balloons!`);
  const field=el('div','balloons');g.play.append(field);
  const bar=el('div','want',`<span id="left">${want} to find</span>`);g.play.append(bar);
  let left=want;
  list.forEach((c,i)=>{
   const b=el('button','balloon',`<svg viewBox="0 0 60 92" aria-hidden="true"><ellipse cx="30" cy="32" rx="26" ry="30" fill="${c[1]}" stroke="#285357" stroke-width="3"/><path d="M30 62l-6 9h12z" fill="${c[1]}" stroke="#285357" stroke-width="3" stroke-linejoin="round"/><path d="M30 71q-9 9 0 20" stroke="#285357" stroke-width="2" fill="none"/><ellipse cx="19" cy="20" rx="6" ry="9" fill="#fff" opacity=".5"/></svg>`);
   b.style.cssText=`--d:${(i*.37).toFixed(2)}s;--s:${(2.6+i%3*.5).toFixed(1)}s`;b.setAttribute('aria-label',`${c[0]} balloon`);
   b.onclick=()=>{
    if(b.classList.contains('popped'))return;
    if(c!==target){g.wrong(b,{text:`That is a ${c[0].toLowerCase()} balloon. We want ${lower}!`});return;}
    b.classList.add('popped');E.sfx('pop');g.right(b,{kind:'confetti',n:12});left--;
    bar.querySelector('#left').textContent=left?`${left} to find`:'All found!';
    if(left===0)g.win();
   };
   field.append(b);
  });
  g.onAssist(()=>g.hint([...field.children].find((b,i)=>list[i]===target&&!b.classList.contains('popped'))));
  return;
 }
 if(mode==='mix'){
  const m=MIXES[g.level%4],a=colours[m[0]],b2=colours[m[1]],res=colours[m[2]];
  /* This used to read the recipe out loud, then watch a child find the two pots
   * wearing those words and wait half a second while the game mixed them itself.
   * Now the colour wanted is the thing shown, and which two paints make it is the
   * question. Both are always on the shelf, and being wrong is free: the first miss
   * puts the names back on the prompt. Nothing becomes the answer until it is
   * stirred, so the blend is the reward for the verb rather than a reveal. */
  const naming=()=>g.mistakes()>0;
  const ask=()=>g.say(naming()?`Let's make ${m[3]}! Mix ${a[0].toLowerCase()} and ${b2[0].toLowerCase()}.`:`The bowl wants ${m[3]}. Which two paints make that?`);
  g.play.append(el('div','target-card',`<span class="pot big" style="--c:${res[1]}"></span><small>${m[3]}</small>`));
  ask();
  const bowl=el('div','mix-bowl drop-target',`<span class="mix-blob one"></span><span class="mix-blob two"></span><span class="mix-q">?</span>`);g.play.append(bowl);
  const blobs=[bowl.querySelector('.one'),bowl.querySelector('.two')];
  const extra=g.shuffle(BASIC.filter(c=>c!==a&&c!==b2&&c!==res)).slice(0,g.easy?1:2);
  const opts=g.shuffle([a,b2,...extra]);
  const put=[];
  const drag=dragger(g);
  const box=el('div','choices pots');g.play.append(box);
  const stir=()=>{
   g.say('Now stir them together. Round and round — what happens?');
   const zone=el('div','stir-zone');
   const rod=el('div','stir-rod','<i>🪵</i>');
   const swirl=el('span','bowl-swirl');
   const spoon=rod.querySelector('i');
   bowl.append(zone,rod,swirl);
   /* a real circle measured by travel, not a click counter: turning the wrist is
    * what makes the two paints one, and it is the same verb as the kitchen pot */
   const need=(g.easy?.85:1.4)*Math.PI*2;
   let last=null,acc=0;
   const angleOf=e=>{const r=bowl.getBoundingClientRect();return Math.atan2(e.clientY-(r.top+r.height*.45),e.clientX-(r.left+r.width/2));};
   const blend=()=>{
    zone.onpointerdown=zone.onpointermove=zone.onpointerup=null;
    zone.remove();rod.remove();swirl.remove();
    bowl.style.setProperty('--swirl','0');
    bowl.classList.add('blended');bowl.style.setProperty('--blend',res[1]);
    bowl.querySelector('.mix-q').textContent='✨';
    E.sfx('sparkle');E.burstAt(bowl,{kind:'sparkle',n:16,color:res[1]});
    g.right(bowl,{kind:'sparkle',n:20,text:false});
    g.speak(`${a[0]} and ${b2[0]} make ${m[3]}!`);
    g.win({delay:2300});
   };
   zone.onpointerdown=e=>{
    if(!g.alive())return;
    zone.classList.add('on');try{zone.setPointerCapture(e.pointerId);}catch{}
    last=angleOf(e);E.sfx('tap');
   };
   zone.onpointermove=e=>{
    if(last===null||!g.alive())return;
    const ang=angleOf(e);let d=ang-last;
    /* the wrapped delta is the whole trick: without it, crossing the far side of the
     * circle would count as almost a full turn backwards and the pot would never fill */
    if(d>Math.PI)d-=Math.PI*2;else if(d<-Math.PI)d+=Math.PI*2;
    last=ang;
    const deg=(ang*180/Math.PI).toFixed(1);
    rod.style.rotate=deg+'deg';spoon.style.rotate=(-deg)+'deg';
    acc+=Math.abs(d);
    bowl.style.setProperty('--swirl',Math.min(1,acc/need).toFixed(3));
    if(acc>=need)blend();
   };
   zone.onpointerup=()=>{zone.classList.remove('on');last=null;};
  };
  const pour=(c,b,gh)=>{
   const i=put.length;
   put.push(c);b.classList.add('gone');
   blobs[i].style.background=c[1];blobs[i].classList.add('in');
   if(gh)gh.remove();
   E.sfx('splash');E.burstAt(bowl,{kind:'drops',n:10,color:c[1]});
   g.speak(c[0]);
   if(put.length<2){E.step(0);g.right(bowl,{kind:'sparkle',n:8,text:false});ask();return true;}
   bowl.classList.remove('drop-target');
   g.right(bowl,{kind:'sparkle',n:10,text:false});
   stir();return true;
  };
  const choose=(c,b,gh)=>{
   if(put.includes(c))return false;
   if(c!==a&&c!==b2){
    g.wrong(b,{text:naming()?`${c[0]} is not in this mix.`:`${c[0]} is not part of ${m[3]}. Look at the colour we want.`,speech:`Which two paints make ${m[3]}?`});
    ask();return false;
   }
   return pour(c,b,gh);
  };
  opts.forEach((c,i)=>{
   const b=el('button','choice',potHTML(c,true));
   b.dataset.i=i;b.setAttribute('aria-label',c[0]);
   b.onclick=()=>{if(drag.held||b.dataset.swallow)return;choose(c,b,null);};
   drag.attach(b,c,(item,target,gh)=>target===bowl?pour(item,b,gh):false);
   box.append(b);
  });
  g.loop(dt=>{if(g.alive())drag.tick(dt);else drag.release();});
  g.onAssist(()=>{
   if(put.length<2){const b=[...box.children].find(x=>!x.classList.contains('gone')&&(opts[+x.dataset.i]===a||opts[+x.dataset.i]===b2));if(b)g.hint(b);}
   else g.hint(bowl);
  });
  return;
 }
 /* rainbow: the sky is built from the outside in, one band poured at a time.
  * This round used to read out the answer every turn — "Now orange" — so all that
  * was left was finding a named button. Now the empty gap is drawn as an outline
  * that shows WHERE the next band belongs, and the child has to know which colour
  * that is. Being wrong is still free: the first mistake puts the names back. */
 const order=[0,1,2,3,4,5].map(i=>colours[i]);
 const arcs=el('div','rainbow-build drop-target',`<svg viewBox="0 0 400 210" aria-hidden="true">${order.map((c,i)=>`<path class="arc" data-i="${i}" d="M${20+i*14} 200A${180-i*14} ${180-i*14} 0 0 1 ${380-i*14} 200" fill="none" stroke="${c[1]}" stroke-width="13" stroke-linecap="round"/>`).join('')}</svg>`);
 g.play.append(arcs);
 let next=0;
 /* Naming the first two bands teaches the rule; asking from the third onwards is
  * what tests it. This deliberately does not hang off easy mode, because easy is
  * on for every child who has never been here, and a round that only asks a
  * question in hard mode never asks anyone anything. Being wrong puts the names
  * back for the rest of that rainbow. */
 const naming=()=>next<2||g.mistakes()>0;
 const ask=()=>{
  if(next===0){g.say('Build a rainbow! The outside of the sky is red — pour it on.');return;}
  if(next===1){g.say('Next is orange, just inside the red. Pour it on.');return;}
  g.say(naming()?`Now ${order[next][0].toLowerCase()}.`:'Which colour fills that gap?');
 };
 const mark=()=>{[...arcs.querySelectorAll('.arc')].forEach((a,i)=>a.classList.toggle('next',i===next));};
 ask();mark();
 const drag=dragger(g);
 const potBox=el('div','choices pots');g.play.append(potBox);
 const opts=g.shuffle(order);
 const lay=(b,gh)=>{
  const c=opts[b.dataset.i];
  b.classList.add('gone');
  const arc=arcs.querySelector(`.arc[data-i="${next}"]`);
  arc.classList.remove('next');arc.classList.add('on');
  E.step(next);E.sfx('splash');E.burstAt(arc,{kind:'drops',n:10,color:c[1]});
  g.speak(c[0]);g.right(b,{kind:'sparkle',n:8,pitch:next});
  if(gh)gh.remove();
  next++;
  if(next===order.length){arcs.classList.add('done');E.sfx('sparkle');g.note('A whole rainbow!');g.win({delay:2300});return true;}
  mark();ask();return true;
 };
 const pick=(i,b,gh)=>{
  if(b.classList.contains('gone'))return false;
  const c=opts[i];
  if(c!==order[next]){
   g.wrong(b,{text:naming()?`Not yet! The next colour is ${order[next][0].toLowerCase()}.`:'Look at the gap in the sky — that one is further along the rainbow.',speech:naming()?`The next colour is ${order[next][0]}.`:'Which colour fills that gap?'});
   return false;
  }
  return lay(b,gh);
 };
 opts.forEach((c,i)=>{
  /* no words on the pots: a child should be choosing by looking at the colour, not
     by matching a written name to a spoken one */
  const b=el('button','choice',potHTML(c,false));
  b.dataset.i=i;b.setAttribute('aria-label',c[0]);
  b.onclick=()=>{if(drag.held||b.dataset.swallow)return;pick(i,b,null);};
  drag.attach(b,c,(item,target,gh)=>target===arcs?pick(i,b,gh):false);
  potBox.append(b);
 });
 g.loop(dt=>{if(g.alive())drag.tick(dt);else drag.release();});
 g.onAssist(()=>{const b=[...potBox.children].find(x=>opts[+x.dataset.i]===order[next]&&!x.classList.contains('gone'));if(b)g.hint(b);});
};

/* ---------- Shape picnic: find, post the shapes, shape hunt, build a picture, riddles ---------- */
const SHAPES=['circle','square','triangle','star','heart','diamond','oval'];
const SHAPE_COL={circle:'#f28b82',square:'#6fb7e9',triangle:'#f6ce4d',star:'#ffb44d',heart:'#ee8fb5',diamond:'#a48bd3',oval:'#66b882'};
const SHAPE_PATH={
 circle:'<circle cx="50" cy="50" r="40"/>',
 square:'<rect x="12" y="12" width="76" height="76" rx="8"/>',
 triangle:'<path d="M50 10L92 88H8Z" stroke-linejoin="round"/>',
 star:'<path d="M50 6l12 28 30 3-23 20 7 30-26-16-26 16 7-30L8 37l30-3z" stroke-linejoin="round"/>',
 heart:'<path d="M50 90C8 60 6 30 27 18c12-6 23 0 23 13c0-13 11-19 23-13c21 12 19 42-23 72Z" stroke-linejoin="round"/>',
 diamond:'<path d="M50 6L92 50L50 94L8 50Z" stroke-linejoin="round"/>',
 oval:'<ellipse cx="50" cy="50" rx="44" ry="30"/>'
};
/* One permanent colour per shape is a giveaway: "the red one" answers the round
 * without a single side being counted. Rounds deal their own palette instead, so
 * the shape has to be the only clue. */
const SHAPE_PAINT=(names,seed)=>{const P=['#f28b82','#6fb7e9','#f6ce4d','#ffb44d','#ee8fb5','#a48bd3','#66b882','#7fd1c1'];const m={};names.forEach((n,i)=>{m[n]=P[(i*3+seed*5)%P.length]});return m};
const shapeSVG=(n,col=SHAPE_COL[n],extra='')=>`<svg viewBox="0 0 100 100" class="shape" aria-hidden="true" ${extra}><g fill="${col}" stroke="#285357" stroke-width="4">${SHAPE_PATH[n]}</g></svg>`;
const holeSVG=(n,extra='')=>`<svg viewBox="0 0 100 100" class="shape" aria-hidden="true" ${extra}><g fill="#00000018" stroke="#285357" stroke-width="3" stroke-dasharray="7 6" opacity=".7">${SHAPE_PATH[n]}</g></svg>`;
const RECIPES=[
 {name:'house',parts:[['square',30,48,42,42,'#6fb7e9'],['triangle',22,18,58,34,'#f28b82'],['circle',72,4,20,20,'#f6ce4d']]},
 {name:'flower',parts:[['square',46,40,8,50,'#66b882'],['diamond',54,56,22,18,'#8fd1a0'],['heart',30,4,40,40,'#ee8fb5']]},
 {name:'night sky',parts:[['circle',62,10,28,28,'#fff3b0'],['star',14,12,26,26,'#ffb44d'],['heart',42,56,24,24,'#ee8fb5'],['diamond',10,56,24,24,'#a48bd3']]},
 {name:'little boat',parts:[['oval',14,60,72,26,'#a47a52'],['triangle',44,14,30,46,'#fff3b0'],['square',24,40,16,18,'#6fb7e9']]},
 {name:'castle',parts:[['square',24,44,52,46,'#cfd8dc'],['triangle',14,16,26,28,'#f28b82'],['triangle',60,16,26,28,'#f28b82'],['circle',42,62,16,16,'#f6ce4d']]}
];
const CLUES=[['triangle','Which shape has three sides?'],['square','Which shape has four equal sides?'],['circle','Which shape is round, with no corners?'],['star','Which shape has five points?'],['heart','Which shape has two round bumps on top and a point at the bottom?'],['diamond','Which shape looks like a kite?'],['oval','Which shape looks like an egg lying down?']];
/* Where the corners a child can poke sit inside the 0-100 shape box, taken from the
 * same coordinates as the paths above, and what the shape says about itself once they
 * have been counted. The round shapes have nothing to count, which is the whole point
 * of them — the clue is answered by finding no corners, not by missing any. */
const SHAPE_CORNERS={
 triangle:[[50,10],[92,88],[8,88]],
 square:[[12,12],[88,12],[88,88],[12,88]],
 diamond:[[50,6],[92,50],[50,94],[8,50]],
 star:[[50,6],[92,37],[76,87],[24,87],[8,37]],
 heart:[[29,18],[71,18],[50,90]],
 circle:[],
 oval:[]
};
const SHAPE_SAYS={
 triangle:'Three straight sides, three corners — a triangle!',
 square:'Four equal sides, four corners — a square!',
 diamond:'Four sides and it stands on a point — a diamond!',
 star:'Five points to count — a star!',
 heart:'Two round bumps and one point at the bottom — a heart!',
 circle:'Round and round with no corners at all — a circle!',
 oval:'Round like an egg lying down, with no corners — an oval!'
};
games.shapes=g=>{
 const mode=['find','post','hunt','build','clue'][g.round];
 const target=SHAPES[(g.level*2+g.round*3)%SHAPES.length];
 const pickOthers=(n,not)=>g.shuffle(SHAPES.filter(s=>!not.includes(s))).slice(0,n);
 if(mode==='find'){
  g.say(`Find the ${target}.`);
  /* The shapes wander through the grass, tipped over, in mixed sizes, and the
   * colours are dealt afresh every round. Four upright same-sized cards that each
   * keep their own colour forever teach a child to match a swatch rather than to
   * count the sides, and it is still a multiple-choice question, not a game. */
  const opts=g.shuffle([target,...pickOthers(g.easy?2:3,[target])]);
  const paint=SHAPE_PAINT(opts,g.round);
  const sizes=g.easy?[104,82,70,94]:[96,68,84,74];
  const tilts=[-27,-14,6,19,33];
  const field=roamField(g,opts.map((s,i)=>({
   value:s,label:s,flip:false,
   html:shapeSVG(s,paint[s]),
   size:sizes[i%sizes.length],
   tilt:tilts[(i+g.round)%tilts.length],
  })),{cls:' shape-find',height:258,speed:.05,onPick:(it,p,b)=>{
   if(it.value!==target){b.classList.add('gone');g.wrong(b,{text:`That is a ${it.value}. Find the ${target}!`});return;}
   field.still();g.speak(target);g.right(b);b.classList.add('lit');g.win();
  }});
  g.onAssist(()=>{const hit=field.live().find(p=>p.it.value===target);if(hit)g.hint(hit.b);});
  return;
 }
 if(mode==='post'){
  const mine=g.shuffle([target,...pickOthers(2,[target])]);
  const paint=SHAPE_PAINT(mine,g.round+2);
  /* A shape sits at its own angle and its hole is turned to a different one, so
   * fitting them together means knowing the shape rather than lining two identical
   * pictures up. Dragging is the verb; picking up and still works for a small hand
   * that cannot drag, and for a keyboard. */
  const tilt=n=>[0,19,-26,34,-12][mine.indexOf(n)%5];
  const turn=n=>[13,-31,26,7,40][mine.indexOf(n)%5];
  g.say('Drag each shape into the hole that fits it.');
  const board=el('div','holes');g.play.append(board);
  g.shuffle(mine).forEach(s=>{const h=el('button','hole drop-target',holeSVG(s,`style="rotate:${turn(s)}deg"`));h.dataset.shape=s;h.setAttribute('aria-label',`${s} hole`);board.append(h);});
  const tray=el('div','tray shapes-tray');g.play.append(tray);
  const drag=dragger(g);g.loop(dt=>drag.tick(dt));
  let sel=null,left=mine.length;
  const choose=b=>{tray.querySelectorAll('.tray-item').forEach(x=>x.classList.remove('selected'));sel=b;if(b){b.classList.add('selected');E.sfx('tap');g.speak(b.dataset.shape);}};
  const seat=(piece,h)=>{
   if(h.classList.contains('filled'))return false;
   if(piece.dataset.shape!==h.dataset.shape){g.wrong(piece,{text:`The ${piece.dataset.shape} does not fit there. Try another hole!`});return false;}
   sel=null;piece.classList.add('gone');piece.classList.remove('selected');
   h.classList.add('filled');h.innerHTML=shapeSVG(h.dataset.shape,paint[h.dataset.shape],`style="rotate:${turn(h.dataset.shape)}deg"`);E.animate(h.firstChild,[{transform:'translateY(-60px) scale(1.3)',opacity:0},{transform:'translateY(0) scale(1)',opacity:1}],{duration:400,easing:'cubic-bezier(.3,1.4,.5,1)'});
   E.sfx('thud');g.right(h,{kind:'sparkle'});
   if(--left===0)g.win();
   return true;
  };
  mine.forEach(s=>{
   const b=el('button','tray-item',shapeSVG(s,paint[s],`style="rotate:${tilt(s)}deg"`));
   b.dataset.shape=s;b.setAttribute('aria-label',s);
   b.onclick=()=>{if(drag.held||b.dataset.swallow)return;choose(sel===b?null:b);};
   drag.attach(b,s,(shape,h)=>seat(b,h));
   tray.append(b);
  });
  board.querySelectorAll('.hole').forEach(h=>h.onclick=()=>{
   if(h.classList.contains('filled'))return;
   if(!sel){g.note('Pick a shape up first, then drop it on its hole.');g.speak('Pick a shape up first.');E.animate(tray,[{transform:'scale(1)'},{transform:'scale(1.05)'},{transform:'scale(1)'}],{duration:300});return;}
   seat(sel,h);
  });
  g.onAssist(()=>{if(sel){g.hint([...board.children].find(h=>h.dataset.shape===sel.dataset.shape&&!h.classList.contains('filled')));}else g.hint([...tray.children].find(c=>!c.classList.contains('gone')));});
  return;
 }
 if(mode==='hunt'){
  const want=g.easy?3:4;
  const others=pickOthers(3,[target]);
  const list=g.shuffle([...Array(want).fill(target),...Array(g.easy?5:7).fill(0).map((_,i)=>others[i%3])]);
  const paint=SHAPE_PAINT([target,...others],g.round+3);
  g.say(`Find all the ${target==='star'?'stars':target+'s'}!`);
  const field=el('div','balloons shape-field');g.play.append(field);
  const bar=el('div','want',`<span id="left">${want} to find</span>`);g.play.append(bar);
  let left=want;
  /* Tipped over and in mixed sizes: a triangle pointing at the sky is the easy
   * one, and the whole lesson is that it is still a triangle whichever way up it
   * lands. The colours are dealt for this round only, so they cannot be the clue. */
  const TILT=[-21,8,29,-9,17,-33,4,24,-16,36];
  list.forEach((s,i)=>{
   const b=el('button','balloon shape-item',shapeSVG(s,paint[s],`style="rotate:${TILT[i%TILT.length]}deg"`));
   b.style.cssText=`--d:${(i*.31).toFixed(2)}s;--s:${(2.4+i%4*.4).toFixed(1)}s;--bs:${[78,96,66,88][i%4]}px`;
   b.setAttribute('aria-label',s);b.dataset.value=s;
   b.onclick=()=>{
    if(b.classList.contains('popped'))return;
    if(s!==target){g.wrong(b,{text:`That is a ${s}. We want the ${target}s!`});return;}
    b.classList.add('popped');g.right(b,{n:10});left--;
    bar.querySelector('#left').textContent=left?`${left} to find`:'All found!';if(!left)g.win();
   };
   field.append(b);
  });
  g.onAssist(()=>g.hint([...field.children].find((b,i)=>list[i]===target&&!b.classList.contains('popped'))));
  return;
 }
 if(mode==='build'){
  const rec=RECIPES[g.level%RECIPES.length];
  g.say(`Let's build a ${rec.name}!`);
  const pic=el('div','build-pic',`<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="2" y="2" width="96" height="96" rx="10" fill="#ffffffd0" stroke="#285357" stroke-width="2"/><g id="build-layer"></g></svg>`);g.play.append(pic);
  const layer=pic.querySelector('#build-layer');
  let step_=0;
  const opts=el('div','choices shape-choices');g.play.append(opts);
  const render=()=>{
   const [shape]=rec.parts[step_];
   g.say(`Add a ${shape}${step_===0?` to start the ${rec.name}`:''}.`);
   opts.innerHTML='';
   const o=g.shuffle([shape,...pickOthers(2,[shape])]);
   o.forEach(s=>{const b=el('button','choice',shapeSVG(s));b.setAttribute('aria-label',s);b.onclick=()=>{
    if(s!==shape){b.classList.add('gone');g.wrong(b,{text:`That is a ${s}. We need a ${shape}!`});return;}
    const [,x,y,w,h,col]=rec.parts[step_];
    layer.insertAdjacentHTML('beforeend',`<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 100 100" preserveAspectRatio="none" class="drop"><g fill="${col}" stroke="#285357" stroke-width="3" vector-effect="non-scaling-stroke">${SHAPE_PATH[s].replace(/<(\w+)/,'<$1 vector-effect="non-scaling-stroke"')}</g></svg>`);
    E.sfx('thud');g.right(b,{kind:'sparkle',n:8});step_++;
    if(step_===rec.parts.length){opts.classList.add('locked');pic.classList.add('done');E.sfx('sparkle');g.speak(`You built a ${rec.name}!`);E.burstAt(pic,{kind:'confetti',n:30});g.win({delay:2300});}
    else render();
   };opts.append(b);});
   g.onAssist(()=>g.hint([...opts.children].find((c,i)=>o[i]===shape)));
  };
  render();
  return;
 }
 const [cs,q]=CLUES[(g.level+g.round*2)%CLUES.length];
 /* A diamond has four equal sides too, and an oval is just as round and cornerless as a
  * circle, so neither may be dealt beside the shape those clues are asking for: a clue
  * with two right answers stops being a clue the moment a child reasons it out. */
 const ALSO={square:['diamond'],circle:['oval']};
 const opts=g.shuffle([cs,...pickOthers(g.easy?2:3,[cs,...(ALSO[cs]||[])])]);
 const paint=SHAPE_PAINT(opts,g.round+4);
 /* The clue used to be answered by pointing at one of four shapes sitting in a tidy
  * row, which is the shape lesson reduced to picking the right picture: a child who
  * cannot tell a side from a corner still has a one-in-four shot, and a child who
  * could count the sides is never asked to. So the shapes are loose on a mat instead,
  * and poking one walks its corners one by one while the game counts them out loud.
  * The clue is then answered by checking rather than guessing, and the answer is
  * handed over — carried to the dinosaur's box — rather than tapped in place. */
 g.say(`${q} Poke the shapes and count their corners to find out!`);
 const stage=el('div','clue-stage');
 const mat=el('div','clue-mat');
 const box=el('div','clue-box drop-target');
 const dino=D_dino(SPECIES_BY_LEVEL[(g.level+1)%5],{state:'idle',size:118});
 box.append(dino,el('p','clue-want','Put your shape here!'));
 stage.append(mat,box);g.play.append(stage);
 const drag=dragger(g);g.loop(dt=>drag.tick(dt));
 const TILT=[-11,6,-17,12,-4];
 const SIZE=[112,92,104,86];
 let sel=null,inspecting=false;
 const shapes=opts.map((s,i)=>{
  const b=el('button','clue-shape');
  b.dataset.shape=s;b.setAttribute('aria-label',s);
  /* Tipped and uneven, because a neat row of identical tiles is itself the tell that
   * this is a question with options underneath. The tilt goes on the whole tile rather
   * than the picture inside it: the corner marks are children of the tile, so they turn
   * with it and stay exactly where the corners are. */
  b.style.setProperty('--rz',`${TILT[i%TILT.length]}deg`);
  b.style.setProperty('--sz',`${SIZE[i%SIZE.length]}px`);
  b.innerHTML=shapeSVG(s,paint[s]);
  const pips=(SHAPE_CORNERS[s]||[]).map(([x,y])=>{const d=el('i','corner-pip');d.style.left=`${x}%`;d.style.top=`${y}%`;return d;});
  b.append(...pips);mat.append(b);
  return {s,b,pips,known:false};
 });
 const choose=t=>{shapes.forEach(x=>x.b.classList.remove('selected'));sel=t;t.b.classList.add('selected');};
 const report=t=>{
  t.known=true;t.b.classList.add('known');
  g.note(SHAPE_SAYS[t.s]);g.speak(SHAPE_SAYS[t.s]);
 };
 const inspect=t=>{
  if(inspecting)return;
  if(t.known){g.speak(SHAPE_SAYS[t.s]);return;}
  inspecting=true;t.b.classList.add('looking');
  /* The corners are counted one at a time, in order, because the lesson is that a
   * shape is *defined* by a count and not by a look — so the count has to take time. */
  if(!t.pips.length)g.later(()=>{t.b.classList.remove('looking');inspecting=false;report(t);},900);
  else t.pips.forEach((d,i)=>g.later(()=>{
   d.classList.add('on');E.step(i,.2);g.speak(WORDS[i+1]);
   if(i===t.pips.length-1)g.later(()=>{t.b.classList.remove('looking');inspecting=false;report(t);},620);
  },i*600));
 };
 const art=n=>/^[aeiou]/.test(n)?'an':'a';
 const deliver=t=>{
  if(t.s!==cs){
   g.wrong(t.b,{text:`That is ${art(t.s)} ${t.s}. ${SHAPE_SAYS[t.s]} The clue wants ${art(cs)} ${cs}.`});
   dino.setState('sad',900);
   return false;
  }
  t.b.classList.add('used');box.classList.add('full');
  dino.setState('happy',1600);
  g.right(box,{kind:'hearts',n:10});
  g.later(()=>{g.speak(`Yes! ${SHAPE_SAYS[cs]}`);g.win();},600);
  return true;
 };
 shapes.forEach(t=>{
  t.b.onclick=()=>{if(drag.held||t.b.dataset.swallow||t.b.classList.contains('used'))return;choose(t);inspect(t);};
  drag.attach(t.b,t,(item,target)=>{if(target!==box)return false;choose(item);return deliver(item);});
 });
 box.onclick=()=>{
  if(box.classList.contains('full'))return;
  if(!sel){g.note('Pick a shape up first, then bring it over!');g.speak('Pick a shape up first.');return;}
  deliver(sel);
 };
 g.onAssist(()=>{
  const right=shapes.find(t=>t.s===cs);
  /* The first nudge points at the shape worth counting. Once it has been counted out the
   * child already holds the answer, so the nudge moves to where the answer goes. */
  g.hint(right.known?box:right.b);
 });
};

/* ---------- Big & small: biggest, smallest, longest log, line them up, heavy and light ---------- */
/* Heavy and light, both sides photographed, and never the same picture
 * facing itself across the plank. The third number is how many times heavier
 * the first thing is, which is what decides how far the beam swings. */
const SEESAW=[['🪨','🪶',6],['🦕','🥚',4],['🥁','🍃',5],['🧺','🌼',7],['🏺','💧',5],['🌳','🍂',8]];
games.size=g=>{
 const mode=['big','small','log','line','heavy'][g.round];
 const fig=i=>dinoSVG((g.level+i)%12,['#76c7a2','#ebac7f','#aa9cda','#79b8d3'][i%4]);
 if(mode==='big'||mode==='small'){
  const big=mode==='big';
  const set=g.easy?[58,104,156]:[52,84,120,168];
  const want=big?Math.max(...set):Math.min(...set);
  const word=s=>s===Math.max(...set)?'biggest':s===Math.min(...set)?'smallest':'middle';
  g.say(`The ${big?'biggest':'smallest'} dinosaur is wandering about. Find it and tap it!`);
  let tried=0;
  const field=roamField(g,set.map((s,i)=>({html:fig(i),value:String(s),size:s,label:`${word(s)} dinosaur`})),{
   height:g.easy?232:268,speed:g.easy?.028:.042,cls:' size-field',spread:true,
   onPick:(it,p,b)=>{
    const s=+it.value;
    if(s===want){
     field.still();b.classList.add('lit');
     g.right(b,{n:tried});
     E.sfx(big?'roar':'chirp');
     g.speak(big?'The biggest one of all!':'The littlest one!');
     g.win({delay:1700});
     return;
    }
    tried++;
    /* It bolts rather than simply being marked wrong, so the child watches the
     * sizes move past each other and makes the comparison again themselves. */
    p.v*=2.6;
    g.wrong(b,{text:`That one is ${big?'smaller':'bigger'} — see how it runs!`});
    g.later(()=>b.classList.add('gone'),620);
   }});
  g.onAssist(()=>{const p=field.live().find(c=>+c.it.value===want);if(p)g.hint(p.b);});
  return;
 }
 if(mode==='log'){
  const gap=g.easy?118:152;
  /* Two of the three reach, so a wrong log teaches the measurement instead of
   * merely costing a star, and the round cannot be finished by guessing. */
  const logs=g.shuffle([gap-58,gap+24,gap+98]);
  const longest=Math.max(...logs);
  g.say('The stream is too wide to jump across. Drag a log over it!');
  const run=el('div','crossing');
  const near=el('div','bank'),far=el('div','bank end');
  const home=el('em');home.textContent='home';const nest=el('em');nest.textContent='nest';
  near.append(home,el('span','xface',fig(0)));far.append(nest);
  const water=el('span','water');
  const gapEl=el('div','gap drop-target');
  gapEl.append(el('span','try'),el('span','plank'));
  const plank=gapEl.querySelector('.plank');
  run.append(near,water,gapEl,far,el('span','walker',fig(2)));
  g.play.append(run);
  let tries=0;
  const field=grabField(g,logs.map(w=>({html:'',value:String(w),size:w,label:`a log about ${Math.round(w/40)} steps long`})),{
   height:158,speed:.019,consume:false,
   onPick:p=>g.say('Good. Now carry it over and lay it across the stream.'),
   drop:(p,target)=>{
    if(!target||!target.classList.contains('gap'))return false;
    const w=+p.it.value;
    tries++;
    if(w<gap){
     plank.style.width=`${w}px`;gapEl.classList.add('short');
     g.wrong(p.b,{text:'Too short — it will not reach the far bank!'});
     E.sfx('splash');
     g.later(()=>field.take(p),560);
     g.later(()=>{gapEl.classList.remove('short');plank.style.width='';},760);
     return false;
    }
    gapEl.classList.remove('short');gapEl.classList.add('spanned');
    E.sfx('thud');
    g.right(p.b,{n:tries});
    g.speak(w===longest?'What a long log!':'It reaches all the way!');
    run.classList.add('walk');
    g.say('Over you go!');
    g.win({delay:2600});
    return true;
   }});
  /* Point at the shortest log that would actually reach, so the hint teaches
   * measuring rather than simply handing over the biggest pile of wood. */
  field.crowd.forEach(p=>p.b.classList.add('log-grab'));
  g.onAssist(()=>{const p=field.live().find(c=>+c.it.value>=gap);if(p)g.hint(p.b);});
  return;
 }
 if(mode==='line'){
  g.say('Line them up from the smallest to the biggest.');
  const sizes=[70,100,130,160],mix=g.shuffle(sizes);
  const slots=el('div','line-slots');
  sizes.forEach((s,i)=>slots.append(el('div','line-slot',`<b>${i+1}</b>`)));
  const row=el('div','choices size-row');g.play.append(row);g.play.append(slots);
  let next=0;
  mix.forEach((s,i)=>{
   const b=el('button','choice size-dino',dinoSVG((g.level+i)%12,['#76c7a2','#ebac7f','#aa9cda','#79b8d3'][i]));b.style.width=`${s*.8+24}px`;b.dataset.s=s;b.setAttribute('aria-label',`Dinosaur size ${sizes.indexOf(s)+1}`);
   b.onclick=()=>{
    if(s!==sizes[next]){g.wrong(b,{text:next===0?'Start with the smallest one!':'Not that one yet. Who is next biggest?'});return;}
    const slot=slots.children[next];next++;
    b.classList.add('placed');b.style.width=`${Math.min(92,s*.58)}px`;slot.append(b);slot.classList.add('on');
    g.right(b,{n:8,pitch:next-1});
    if(next===sizes.length){slots.classList.add('done');E.sfx('sparkle');g.win();}
   };
   row.append(b);
  });
  g.onAssist(()=>g.hint([...row.children].find(c=>+c.dataset.s===sizes[next])));
  return;
 }
 /* The balance. It used to stand dead level until the child had already guessed
  * right, and only tip over afterwards as a reward — so the seesaw proved
  * nothing and the round was a quiz about which of six pairs of pictures
  * weighs more, answerable from memory and unanswerable without it. Now the
  * child builds the experiment. Each thing is picked up and set on an end by
  * hand, the first side falls for the plainest of reasons, and the plank only
  * settles once there is something at both ends to settle it. The question is
  * asked afterwards and of the seesaw, not of a row of cards: touch the thing
  * on the end that went down. Putting both on one end is refused with a reason,
  * because that is the arrangement a balance genuinely cannot read. */
 const pair=SEESAW[(g.level*2+g.round)%SEESAW.length];
 const heavy=pair[0],light=pair[1];
 const swing=Math.min(14,4+pair[2]*1.3);
 const nm=t=>{try{return window.DUFX.objects.spoken(t)||'thing'}catch(e){return 'thing'}};
 g.say('The seesaw is empty. Pick one of them up and put it on an end!');
 const ss=el('div','seesaw');
 const beam=el('div','plank');
 const spotL=el('div','spot l drop-target'),spotR=el('div','spot r drop-target');
 beam.append(spotL,spotR);
 ss.append(beam,el('div','pivot'));
 g.play.append(ss);
 const setTip=deg=>{beam.style.transform=`rotate(${deg}deg)`};
 const side=t=>t===spotL?'l':'r';
 const other=s=>s==='l'?'r':'l';
 const on={l:'',r:''};
 let misses=0,settled=false;
 /* An end that is loaded stops asking for more: .full is the chapter's own marker
  * for an occupied zone, so the free end keeps pulsing while the taken one rings.
  * It stays a drop target all the same, because putting two on one end has to be
  * caught and explained there rather than bouncing off without a word. */
 const ends=()=>[spotL,spotR].filter(s=>!s.classList.contains('full'));
 function judge(b){
  if(!settled||b.classList.contains('lit'))return;
  misses++;
  if(b.dataset.value===heavy){
   b.classList.add('lit');
   g.right(b,{n:misses-1});
   E.sfx('sparkle');
   g.speak(`${nm(heavy)} — it pulled this side right down!`);
   g.win({delay:2500});
   return;
  }
  /* The beam is left tipped and its low end made to glow, because the tilt is
   * the answer. The child is pointed back at the instrument rather than being
   * handed the square that lights up. */
  const low=on.l===heavy?spotL:spotR;
  low.classList.add('low');
  g.wrong(b,{text:'That one went UP. The heavier thing pulled its side DOWN. Touch the one on the low end!',speech:`Look at the seesaw. ${nm(heavy)} is on the end that went down.`});
  if(misses>=2)g.hint(low.querySelector('.load'));
 }
 const place=(v,b,spot,gh)=>{
  if(spot.classList.contains('full')){
   /* Two things on one end is not a mistake to mark down, it is the one thing a
    * seesaw cannot answer, so the load goes home and the reason is said. */
   g.note('One on each end! The seesaw can only compare them when they are apart.');
   return false;
  }
  on[side(spot)]=v;
  b.classList.add('gone');if(gh)gh.remove();
  const load=el('button','load',v);
  load.type='button';load.dataset.value=v;load.setAttribute('aria-label',nm(v));
  spot.append(load);spot.dataset.load=v;spot.classList.add('full');
  E.sfx('thud');
  if(!on[other(side(spot))]){
   setTip(side(spot)==='l'?-swing:swing);
   g.later(()=>g.say('That end went down because the other one is still empty. Put the other thing on the free end!'),620);
   return true;
  }
  /* Both ends are loaded, so the beam is finally allowed to tell the truth, and
   * it stops asking to be fed because the weighing is what it is for. */
  spotL.classList.remove('drop-target');spotR.classList.remove('drop-target');
  setTip(on.l===heavy?-swing:swing);
  settled=true;
  g.later(()=>{
   g.say('Which is heavier? Touch the one on the end that went DOWN!');
   [spotL,spotR].forEach(s=>{const l=s.querySelector('.load');l.classList.add('guess');l.onclick=()=>judge(l);});
  },1000);
  return true;
 };
 const shelf=el('div','choices seesaw-choices');g.play.append(shelf);
 const drag=dragger(g);
 [heavy,light].forEach(v=>{
  const b=el('button','choice',v);
  b.dataset.value=v;b.setAttribute('aria-label',nm(v));
  /* The tap route loads the near free end, so a child who cannot drag still
   * puts the seesaw together themselves instead of answering a card about it. */
  b.onclick=()=>{if(drag.held||b.dataset.swallow||b.classList.contains('gone'))return;const free=ends();if(free.length)place(v,b,free[0],null);};
  drag.attach(b,v,(item,t,gh)=>t===spotL||t===spotR?place(item,b,t,gh):false);
  shelf.append(b);
 });
 g.loop(dt=>{if(g.alive())drag.tick(dt);else drag.release();});
 g.onAssist(()=>{
  const free=ends();
  if(free.length){g.hint(free[0]);return;}
  g.hint((on.l===heavy?spotL:spotR).querySelector('.load'));
 });
};

/* ---------- Patterns: what comes next, two gaps, copy the pattern. Every bead plays a note. ---------- */
const PAT=['🍓','🌿','🌼','🦋','🍄','🥚','⭐','🐚'];
games.pattern=g=>{
 const mode=['next','next','next','gaps','copy'][g.round];
 const pool=g.shuffle(PAT.slice(g.level%3,g.level%3+5));
 const [A,B,C,D]=pool;
 const designs={
  0:[A,B,A,B,A,B],
  1:[A,A,B,A,A,B,A],
  2:[A,B,C,A,B,C,A,B],
  3:[A,B,B,A,B,B,A,B,B],
  4:g.easy?[A,B,A,B]:[A,B,C,A,B,C]
 };
 const full=designs[g.round];
 const kinds=[...new Set(full)];
 const pitch=t=>pool.indexOf(t)*2;
 const string=el('div','bead-string');g.play.append(string);
 const beadEls=full.map((t,i)=>{const b=el('span','bead',t);b.style.setProperty('--i',i);b.onclick=()=>{if(!b.classList.contains('blank')){E.step(pitch(t),.3);E.animate(b,[{transform:'translateY(0)'},{transform:'translateY(-14px)'},{transform:'translateY(0)'}],{duration:300});}};return b;});
 const play=(upTo=full.length)=>{
  beadEls.forEach((b,i)=>{if(i>=upTo||b.classList.contains('blank'))return;g.later(()=>{b.classList.add('ring');E.step(pitch(full[i]),.28);g.later(()=>b.classList.remove('ring'),260);},i*330);});
 };
 /* A row of cards under the beads is a multiple-choice question the child can
  * answer by matching a picture that is still sitting on the screen. Picking a
  * bead up and dropping it into the gap is the same thought with hands in it,
  * and the row only finishes its song when the bead belongs there. */
 let onFinish=()=>{};
 const tray=el('div','tray bead-tray');
 const drag=dragger(g);g.loop(dt=>drag.tick(dt));
 let sel=null;
 const lit=()=>tray.querySelectorAll('.tray-item').forEach(x=>x.classList.toggle('selected',x===sel));
 const seat=(piece,slot)=>{
  if(!slot.classList.contains('blank'))return false;
  const idx=+slot.dataset.slot,t=piece.dataset.bead;
  if(t!==full[idx]){g.wrong(piece,{text:'That bead does not sing right there. Listen to the row again!'});play(idx);return false;}
  sel=null;lit();
  slot.classList.remove('blank','drop-target');slot.textContent=t;
  E.animate(slot,[{transform:'scale(.3)'},{transform:'scale(1.35)'},{transform:'scale(1)'}],{duration:420});
  g.right(slot,{kind:'sparkle',n:8,pitch:pitch(t),text:false});
  onFinish();
  return true;
 };
 const choose=b=>{sel=sel===b?null:b;lit();if(sel)E.step(pitch(sel.dataset.bead),.26);};
 const beadsFor=list=>{
  tray.innerHTML='';
  list.forEach(t=>{
   const b=el('button','tray-item',t);
   b.dataset.bead=t;b.setAttribute('aria-label',NAME[t]||t);
   b.onclick=()=>{if(drag.held||b.dataset.swallow)return;choose(b);};
   drag.attach(b,t,(item,slot)=>seat(b,slot));
   tray.append(b);
  });
  g.play.append(tray);
 };
 if(mode==='copy'){
  g.say('Listen to the row, then build the same one. Drag the beads on in order.');
  beadEls.forEach(b=>string.append(b));
  const mine=el('div','bead-string mine');g.play.append(mine);
  const slots=full.map((t,i)=>{const s=el('span','bead blank','');s.style.setProperty('--i',i);s.dataset.slot=i;mine.append(s);return s;});
  let at=0;
  const arm=()=>slots.forEach((s,i)=>s.classList.toggle('drop-target',i===at));
  arm();
  slots.forEach(s=>s.onclick=()=>{if(!sel){g.note('Pick a bead up first, then drop it on the row.');return;}seat(sel,s);});
  /* The row used to stay in plain sight while the child copied it, which is
   * transcription with extra steps rather than a pattern at all. The melody is
   * the model now; the pictures blur away once they have been heard, and Peek
   * brings them back for anyone who needs them. */
  const peek=el('button','pill peek-bead','💤 Hide the row');
  let shown=true;
  const show=v=>{shown=v;string.classList.toggle('dimmed',!v);string.classList.toggle('soft',!v&&g.easy);peek.textContent=v?'💤 Hide the row':'👀 Peek at the row';};
  peek.onclick=()=>{show(!shown);E.sfx('tap');};
  g.play.append(peek);
  beadsFor(kinds);
  onFinish=()=>{if(++at===full.length){g.win();return;}arm();};
  g.onAssist(()=>{if(!shown)show(true);g.hint(tray.querySelector(`[data-bead="${full[at]}"]`));});
  g.later(()=>play(),600);
  /* Little explorers get a fainter row rather than no listen at all: easy mode
   * defaults on, so gating the whole ear task on it meant nobody was ever asked
   * to hear the pattern. Peek is one obvious tap away for anyone who needs it. */
  g.later(()=>show(false),600+full.length*330+1100);
  return;
 }
 const gaps=mode==='gaps'?[full.length-2,full.length-1]:[full.length-1];
 g.say(mode==='gaps'?'Two beads are missing. Drag each one into its gap!':'What comes next? Drag the bead into the gap.');
 gaps.forEach(i=>{const b=beadEls[i];b.classList.add('blank','drop-target');b.textContent='?';b.dataset.slot=i;
  b.onclick=()=>{if(!sel){g.note('Pick a bead up first, then drop it in the gap.');return;}seat(sel,b);};});
 beadEls.forEach(b=>string.append(b));
 const opts=g.shuffle(kinds.length>=3?kinds:[...kinds,...g.shuffle(pool.filter(t=>!kinds.includes(t))).slice(0,1)]);
 beadsFor(opts);
 onFinish=()=>{if(gaps.some(i=>beadEls[i].classList.contains('blank')))return;g.later(()=>play(),300);g.win({delay:2800});};
 g.onAssist(()=>{const i=gaps.find(i=>beadEls[i].classList.contains('blank'));if(i===undefined)return;g.hint(tray.querySelector(`[data-bead="${full[i]}"]`));});
 g.later(()=>play(),700);
};

/* ---------- Sorting: drag (or tap) each thing into its basket ---------- */
/* What grows here against what the valley keeps, and big against small —
 * the old fruit basket and vegetable crate were a supermarket on a dinosaur.
 * Both lists are one picture per thing: two glyphs of one family would be the
 * same photograph twice, and a sorting game teaches nothing from a duplicate. */
const GROWS=['🌿','🍄','☘️','🌱','🌰','🌾'],KEEPS=['🐚','💎','🪨','🦴','🪶','🥌'];
const BIG=['🦕','🌳','🌋','🧺','🐢','🪵'],SMALL=['🐌','🪶','🌰','🥚','🐚','💧'];
const BALLS=[['Red','#e95b65'],['Blue','#55a5d9'],['Yellow','#f6ce4d'],['Green','#66b882']];
function sortSet(g){
 const easy=g.easy,pickN=(arr,n)=>g.shuffle(arr).slice(0,n);
 const per=easy?2:3;
 if(g.round===0){const [A,B]=g.shuffle(POOL).slice(0,2);return {say:`Sort the pictures. Put each one with its friend.`,baskets:[{html:A,label:NAME[A]},{html:B,label:NAME[B]}],items:g.shuffle([...Array(per+1).fill(0).map(()=>({html:A,to:0})),...Array(per+1).fill(0).map(()=>({html:B,to:1}))])};}
 if(g.round===1)return {say:'Things that grow go in one basket. Things the valley keeps go in the other.',baskets:[{html:'🌿',label:'Grows here'},{html:'💎',label:'Treasure'}],items:g.shuffle([...pickN(GROWS,per+1).map(h=>({html:h,to:0})),...pickN(KEEPS,per+1).map(h=>({html:h,to:1}))])};
 if(g.round===2)return {say:'Big things go in one basket. Small things go in the other.',baskets:[{html:'🦕',label:'Big'},{html:'🐌',label:'Small'}],items:g.shuffle([...pickN(BIG,per+1).map(h=>({html:h,to:0})),...pickN(SMALL,per+1).map(h=>({html:h,to:1}))])};
 if(g.round===3){const [A,B,C]=g.shuffle(POOL).slice(0,3);return {say:'Three baskets! Sort each picture.',baskets:[A,B,C].map(h=>({html:h,label:NAME[h]})),items:g.shuffle([A,B,C].flatMap((h,i)=>Array(per).fill(0).map(()=>({html:h,to:i}))))};}
 const cols=BALLS.slice(0,3);
 return {say:'Sort the balls by colour.',baskets:cols.map(c=>({html:`<span class="ball" style="--c:${c[1]}"></span>`,label:c[0]})),items:g.shuffle(cols.flatMap((c,i)=>Array(per).fill(0).map(()=>({html:`<span class="ball" style="--c:${c[1]}"></span>`,to:i,label:c[0]}))))};
}
games.sort=g=>{
 const set=sortSet(g);
 g.say(set.say);
 const queue=el('div','sort-queue');
 const stageBox=el('div','sort-stage');
 const baskets=el('div','baskets');
 g.play.append(stageBox,queue,baskets);
 let idx=0,done=0;
 const bEls=set.baskets.map((b,i)=>{
  const e=el('button','basket',`<span class="b-label">${b.label}</span><span class="b-pic">${b.html}</span><span class="b-items"></span>`);
  e.setAttribute('aria-label',`${b.label} basket`);e.dataset.i=i;baskets.append(e);return e;
 });
 let cur=null;
 const showNext=()=>{
  queue.innerHTML=set.items.slice(idx+1).map(it=>`<span class="q">${it.html}</span>`).join('');
  stageBox.innerHTML='';
  if(idx>=set.items.length)return;
  const it=set.items[idx];
  const e=el('div','sort-item',it.html);e.setAttribute('role','button');e.setAttribute('aria-label',`${it.label||NAME[it.html]||'item'}`);
  stageBox.append(e);cur=e;E.animate(e,[{transform:'translateY(-60px) scale(.3)',opacity:0},{transform:'translateY(0) scale(1)',opacity:1}],{duration:420,easing:'cubic-bezier(.3,1.5,.5,1)'});
  drag(e,it);
 };
 const place=(it,i,fromEl)=>{
  const b=bEls[i];
  if(it.to!==i){g.wrong(b,{text:'That one belongs in the other basket. Try again!'});E.animate(fromEl,[{transform:'translate(0,0)'}],{duration:10});return false;}
  const small=el('span','b-item',it.html);b.querySelector('.b-items').append(small);
  E.sfx('pop');g.right(b,{kind:'sparkle',n:8,text:false});E.animate(b,[{transform:'scale(1)'},{transform:'scale(1.12) rotate(-3deg)'},{transform:'scale(1)'}],{duration:320});
  idx++;done++;
  if(done===set.items.length){stageBox.innerHTML='';queue.innerHTML='';E.sfx('sparkle');g.win();}else showNext();
  return true;
 };
 function drag(e,it){
  let sx=0,sy=0,moved=false,down=false;
  e.onpointerdown=ev=>{down=true;moved=false;sx=ev.clientX;sy=ev.clientY;e.setPointerCapture(ev.pointerId);e.classList.add('dragging');};
  e.onpointermove=ev=>{if(!down)return;const dx=ev.clientX-sx,dy=ev.clientY-sy;if(Math.hypot(dx,dy)>10)moved=true;e.style.transform=`translate(${dx}px,${dy}px) scale(1.1)`;};
  const end=ev=>{
   if(!down)return;down=false;e.classList.remove('dragging');
   let hit=null;
   if(moved){e.style.pointerEvents='none';const t=document.elementFromPoint(ev.clientX,ev.clientY);e.style.pointerEvents='';hit=t?.closest?.('.basket');}
   if(hit){if(place(it,+hit.dataset.i,e))return;}
   e.style.transition='transform .3s cubic-bezier(.3,1.5,.5,1)';e.style.transform='';setTimeout(()=>{e.style.transition='';},320);
  };
  e.onpointerup=end;e.onpointercancel=end;
 }
 bEls.forEach((b,i)=>b.onclick=()=>{if(cur&&idx<set.items.length)place(set.items[idx],i,cur);});
 g.onAssist(()=>{const it=set.items[idx];if(it)g.hint(bEls[it.to]);});
 showNext();
};

/* ---------- Number trail: the sequences a child hops in order (up, down, from a number, in twos) ---------- */
function trailSequence(g){
 const easy=g.easy,r=g.round;
 const range=(a,b,s=1)=>{const o=[];if(s>0)for(let i=a;i<=b;i+=s)o.push(i);else for(let i=a;i>=b;i+=s)o.push(i);return o;};
 if(r===0)return {seq:range(1,easy?3:5),say:'Hop down the river. Start with one!'};
 if(r===1)return {seq:range(1,easy?5:7),say:'Follow the numbers. Start with one.'};
 if(r===2){const s=easy?3:4;return {seq:range(s,s+(easy?3:4)),say:`Start at ${s} and count on!`};}
 if(r===3)return {seq:range(easy?4:6,1,-1),say:`Count down! Start with ${easy?4:6}.`};
 return {seq:range(2,easy?8:12,2),say:'Count in twos! Start with two.'};
}
/* ---------- the number trail, on a river that is actually flowing ----------
 * This round used to be a board of standing stones: read the row, tap them in
 * order, done — the very same verb as every other pick-the-right-card round.
 * Here the numbers ride lily pads drifting with the current and the dinosaur
 * rides whichever pad you last sent it to, so "which is next" is a moving
 * problem and no two rivers run the same. Nothing sinks and nothing is timed:
 * a pad that floats past simply comes round again. */
games.order = g => {
  const { seq, say } = trailSequence(g);
  let at = 0, over = false;
  const dino = el('div', 'river-dino', dinoSVG(g.level));
  const f = roamField(g, seq.map(n => ({ html: `<b class="padnum">${n}</b>`, value: String(n), label: String(n), size: 92, flip: false })), {
    cls: ' river', height: g.easy ? 250 : 300, speed: g.easy ? .026 : .038, ramp: .005,
    tick(t, crowd) {
      const p = crowd[Math.min(at, crowd.length - 1)];
      if (!p || p.px == null) return;
      dino.style.translate = `${(p.px - 4).toFixed(1)}px ${(p.py - 46).toFixed(1)}px`;
    },
    onPick: (it, p, b) => {
      if (over || b.classList.contains('visited')) return;
      if (p.i !== at) { g.wrong(b, { text: `Not that one yet. Look for ${seq[at]}!`, speech: `Find ${WORDS[seq[at]] || seq[at]}.` }); return; }
      b.classList.add('visited');
      E.sfx('boing'); E.step(at, .2); g.speak(WORDS[seq[p.i]] || String(seq[p.i]));
      g.right(b, { kind: 'sparkle', n: 8, pitch: at, text: false });
      E.burstAt(b, { kind: 'drops', n: 9 });
      b.append(el('span', 'bloom', TRAIL_BLOOM[at % 4]));
      at++;
      if (at === seq.length) {
        over = true;
        const last = el('span', 'nest-egg', '🥚'); b.append(last);
        g.later(() => { E.sfx('sparkle'); E.burstAt(b, { kind: 'hearts', n: 12 }); g.win({ delay: 1700 }); }, 500);
      } else g.say(`Now ${seq[at]}.`);
    } });
  f.box.append(dino);
  g.say(say + ' The lily pads are drifting — hop them in order!');
  g.onAssist(() => g.hint(f.crowd[Math.min(at, f.crowd.length - 1)].b));
};
/* Four different plants, not four flowers: the old list was one photograph
 * repeated four times, so the trail never actually changed as you hopped it. */
const TRAIL_BLOOM=['🌼','🌿','🌱','🍄'];

/* ---------- Memory eggs: flip the eggs, find the pairs ---------- */
const MEM_FACES=['🦋','🍓','🌼','🍄','🐚','🌿','⭐','🌈','🐟','🥚','🌙','🪶'];
games.memory=g=>{
 const pairs=g.easy?[2,3,3,4,4][g.round]:[3,4,5,6,6][g.round];
 const peek=g.round<2;
 const faces=g.shuffle(MEM_FACES.slice(g.level%4)).slice(0,pairs);
 const deck=g.shuffle([...faces,...faces]);
 g.say(peek?'Peek at the eggs, then find the pairs!':'Open two eggs. Can you find the pairs?');
 const cols=deck.length<=6?3:deck.length<=8?4:4;
 const board=el('div','mem-board');board.style.setProperty('--cols',cols);g.play.append(board);
 const tries=el('div','want',`Tries: <b id="tries">0</b>`);g.play.append(tries);
 let first=null,locked=peek,found=0,count=0;
 const cardEls=deck.map((f,i)=>{
  const c=el('button','mcard',`<span class="mface back"><i>🥚</i></span><span class="mface front">${f}</span>`);
  c.style.setProperty('--i',i);c.setAttribute('aria-label','Closed egg');c.dataset.f=f;
  c.onclick=()=>{
   if(locked||c.classList.contains('open')||c.classList.contains('matched'))return;
   c.classList.add('open');c.setAttribute('aria-label',NAME[f]||f);E.sfx('tap');
   if(!first){first=c;return;}
   const a=first;first=null;count++;board.parentElement.querySelector('#tries').textContent=count;
   if(a.dataset.f===f){
    locked=true;
    g.later(()=>{
     [a,c].forEach(x=>{x.classList.add('matched');});
     g.right(c,{kind:'sparkle',n:14,text:'Match!'});E.burstAt(a,{kind:'hearts',n:6});E.sfx('chirp');
     if(++found===pairs){E.sfx('sparkle');g.win({delay:1600});}
     locked=false;
    },350);
   }else{
    locked=true;
    g.later(()=>{
     g.wrong(c,{soft:true,text:'Not a pair. Try again, you will remember!',speech:'Not a pair. Try again.'});
     g.later(()=>{a.classList.remove('open');c.classList.remove('open');a.setAttribute('aria-label','Closed egg');c.setAttribute('aria-label','Closed egg');locked=false;},650);
    },350);
   }
  };
  board.append(c);return c;
 });
 g.onAssist(()=>{if(first){const m=cardEls.find(c=>c!==first&&c.dataset.f===first.dataset.f&&!c.classList.contains('matched'));if(m)g.hint(m);}});
 if(peek){
  g.later(()=>cardEls.forEach(c=>c.classList.add('open')),700);
  g.later(()=>{cardEls.forEach(c=>c.classList.remove('open'));locked=false;E.sfx('whoosh');},700+(g.easy?2400:2000)+pairs*250);
 }
};

/* ---------- Meadow paths: a fresh hedge maze every round. Tap anywhere and the dino walks there. ---------- */
function genMaze(n,pick){
 const cells=Array.from({length:n*n},()=>({n:1,s:1,e:1,w:1}));
 const seen=new Set([0]),stack=[0];
 while(stack.length){
  const c=stack[stack.length-1],x=c%n,y=(c/n)|0,nb=[];
  if(y>0)nb.push([c-n,'n','s']);if(y<n-1)nb.push([c+n,'s','n']);if(x>0)nb.push([c-1,'w','e']);if(x<n-1)nb.push([c+1,'e','w']);
  const open=nb.filter(([i])=>!seen.has(i));
  if(!open.length){stack.pop();continue;}
  const [i,a,b]=pick(open);cells[c][a]=0;cells[i][b]=0;seen.add(i);stack.push(i);
 }
 return cells;
}
function mazeRoute(cells,n,from,to){
 const prev=new Map([[from,-1]]),q=[from];
 while(q.length){
  const c=q.shift();if(c===to)break;
  const x=c%n,y=(c/n)|0,w=cells[c],nb=[];
  if(!w.n)nb.push(c-n);if(!w.s)nb.push(c+n);if(!w.w)nb.push(c-1);if(!w.e)nb.push(c+1);
  for(const i of nb)if(!prev.has(i)){prev.set(i,c);q.push(i);}
 }
 const path=[];for(let c=to;c!==-1&&prev.has(c);c=prev.get(c))path.unshift(c);
 return path;
}
games.maze=g=>{
 const n=(g.easy?[3,3,4,4,5]:[4,4,5,5,6])[g.round];
 const cells=genMaze(n,arr=>arr[Math.floor(Math.random()*arr.length)]);
 const end=n*n-1;
 g.say(g.round===0?'Tap a path to walk the dinosaur to the nest.':'Find the way to the nest. Collect the berries too!');
 const cs=n<=3?118:n===4?100:n===5?84:72;
 const grid=el('div','maze');grid.style.cssText=`--n:${n};--cs:${cs}px`;g.play.append(grid);
 const berryCells=g.shuffle(Array.from({length:n*n-2},(_,i)=>i+1).filter(i=>i!==end)).slice(0,n);
 const berries=new Map();
 cells.forEach((w,i)=>{
  const c=el('button','mcell'+(w.n?' wn':'')+(w.s?' ws':'')+(w.e?' we':'')+(w.w?' ww':''),'');
  c.setAttribute('aria-label',i===end?'The nest':`Path ${i+1}`);c.dataset.i=i;
  if(i===end)c.innerHTML='<span class="nest-big">🪺</span>';
  else if(berryCells.includes(i)){const b=el('span','berry','🍓');c.append(b);berries.set(i,b);}
  grid.append(c);
 });
 const dino=el('div','maze-dino',dinoSVG(g.level));grid.append(dino);
 let pos=0,moving=false,got=0;
 const put=i=>{dino.style.left=`calc(${i%n} * var(--cs))`;dino.style.top=`calc(${(i/n)|0} * var(--cs))`;};
 put(0);grid.children[0].classList.add('seen');
 const walk=to=>{
  if(moving||to===pos)return;
  const path=mazeRoute(cells,n,pos,to).slice(1);if(!path.length)return;
  moving=true;
  path.forEach((i,k)=>g.later(()=>{
   pos=i;put(i);E.sfx('tap');E.step(k,.12);grid.children[i].classList.add('seen');
   if(berries.has(i)){const b=berries.get(i);berries.delete(i);got++;b.classList.add('eaten');E.sfx('chomp');E.burstAt(grid.children[i],{kind:'hearts',n:5});counter.textContent=`🍓 ${got} / ${n}`;}
   if(k===path.length-1){
    moving=false;
    if(i===end){
     E.sfx('sparkle');E.burstAt(grid.children[i],{kind:'hearts',n:14});
     if(got===n)g.later(()=>g.bonus(grid.children[i],'All the berries!'),200);
     g.right(grid.children[i],{n:12});g.win({delay:got===n?2300:1900});
    }
   }
  },(k+1)*230));
 };
 const counter=el('div','want',`🍓 0 / ${n}`);g.play.append(counter);
 grid.addEventListener('click',e=>{const c=e.target.closest('.mcell');if(c&&!moving)walk(+c.dataset.i);});
 // arrow keys / swipe-free alternative for adults and keyboards
 const keys=e=>{
  if(!g.alive()){removeEventListener('keydown',keys);return;}
  const w=cells[pos];let to=null;
  if(e.key==='ArrowUp'&&!w.n)to=pos-n;else if(e.key==='ArrowDown'&&!w.s)to=pos+n;else if(e.key==='ArrowLeft'&&!w.w)to=pos-1;else if(e.key==='ArrowRight'&&!w.e)to=pos+1;
  if(to!==null){e.preventDefault();walk(to);}
 };
 addEventListener('keydown',keys);
 g.onAssist(()=>{const p=mazeRoute(cells,n,pos,end);if(p[1]!==undefined)g.hint(grid.children[p[1]]);});
};

/* ---------- Fossil finder: really brush the soil away with your finger to uncover buried treasure ---------- */
const FOSSILS=[['🦴','a dinosaur bone'],['🥚','a dinosaur egg'],['🐚','a shell'],['💎','a sparkly gem'],['🦷','a big tooth'],['🐾','a footprint'],['🌿','a fern leaf'],['🦕','a little dinosaur']];
const SOILS=[['#a98558','#8a6a42'],['#e6cf9a','#c9b077'],['#cfdde8','#a9bfd0'],['#8672ad','#6b5890'],['#c98a74','#a76b58']];
games.dig=g=>{
 const W=560,H=320,[soil,dark]=SOILS[g.level%5];
 const count=(g.easy?[2,2,3,3,4]:[2,3,4,4,5])[g.round];
 const wantNames=g.shuffle(FOSSILS).slice(0,count);
 const decoys=g.round>=2?2:0;
 g.say(`Brush away the soil with your finger. Find ${count===2?'two':count===3?'three':count===4?'four':'five'} fossils!`);
 const tray=el('div','found-tray');
 wantNames.forEach(([e,n])=>tray.append(el('span','ft',`<i>${e}</i>`)));
 g.play.append(tray);
 const site=el('div','dig-site');site.style.setProperty('--ar',`${W}/${H}`);g.play.append(site);
 // hidden things, placed in separate cells so they never overlap
 const cellsAll=g.shuffle([0,1,2,3,4,5,6,7]);
 const spots=cellsAll.slice(0,count+decoys).map(c=>({x:((c%4)+.5)/4+(Math.random()*.04-.02),y:((c/4|0)+.5)/2*.8+.1+(Math.random()*.04-.02)}));
 const hidden=wantNames.map(([e,n],i)=>({e,n,...spots[i],found:false,real:true}));
 for(let i=0;i<decoys;i++)hidden.push({e:'🪨',n:'just a rock',...spots[count+i],found:false,real:false});
 hidden.forEach(h=>{h.el=el('span','buried',h.e);h.el.style.left=`${h.x*100}%`;h.el.style.top=`${h.y*100}%`;site.append(h.el);});
 const cv=el('canvas','soil');cv.width=W;cv.height=H;cv.setAttribute('aria-label','Soil to brush away');site.append(cv);
 const ctx=cv.getContext('2d');
 ctx.fillStyle=soil;ctx.fillRect(0,0,W,H);
 for(let i=0;i<900;i++){ctx.fillStyle=Math.random()<.5?dark:'#ffffff22';ctx.beginPath();ctx.arc(Math.random()*W,Math.random()*H,Math.random()*4+1,0,7);ctx.fill();}
 for(let i=0;i<26;i++){ctx.fillStyle=dark;ctx.beginPath();ctx.ellipse(Math.random()*W,Math.random()*H,10+Math.random()*10,7+Math.random()*5,Math.random()*3,0,7);ctx.fill();ctx.fillStyle='#ffffff30';ctx.fillRect(Math.random()*W,Math.random()*H,10,2);}
 const brush=el('div','brush','🖌️');site.append(brush);
 const R=Math.round(W*.07);
 let down=false,last=null,lastDust=0,lastAct=performance.now(),left=count,dist=0;
 const pt=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height];};
 const erase=(a,b)=>{
  ctx.globalCompositeOperation='destination-out';ctx.lineCap='round';
  ctx.strokeStyle='rgba(0,0,0,.4)';ctx.lineWidth=R*1.9;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
  ctx.strokeStyle='#000';ctx.lineWidth=R*1.15;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
  ctx.globalCompositeOperation='source-over';
 };
 const cleared=h=>{
  const cx=Math.round(h.x*W),cy=Math.round(h.y*H),r=R*.8,x0=Math.max(0,cx-r|0),y0=Math.max(0,cy-r|0),w=Math.min(W-x0,r*2|0),hh=Math.min(H-y0,r*2|0);
  const d=ctx.getImageData(x0,y0,w,hh).data;let tot=0,clear=0;
  for(let y=0;y<hh;y+=3)for(let x=0;x<w;x+=3){if(Math.hypot(x+x0-cx,y+y0-cy)>r)continue;tot++;if(d[(y*w+x)*4+3]<60)clear++;}
  return tot?clear/tot:0;
 };
 const check=()=>{
  hidden.forEach(h=>{
   if(h.found||cleared(h)<.55)return;
   h.found=true;
   ctx.globalCompositeOperation='destination-out';ctx.beginPath();ctx.arc(h.x*W,h.y*H,R*1.3,0,7);ctx.fill();ctx.globalCompositeOperation='source-over';
   h.el.classList.add('found');
   const c=E.burstAt(h.el,{kind:h.real?'sparkle':'dust',n:h.real?20:8});
   if(h.real){
    const slot=[...tray.children][wantNames.findIndex(w=>w[0]===h.e)];if(slot)slot.classList.add('got');
    g.right(h.el,{kind:'stars',n:12,text:'Found!'});g.speak(`You found ${h.n}!`);g.note(`You found ${h.n}!`);
    if(--left===0){
     g.later(()=>{cv.classList.add('crumble');E.sfx('sparkle');g.win({delay:2100});},400);
    }
   }else{E.sfx('thud');g.note('Just a rock! Keep brushing.');g.speak('Just a rock.');E.animate(h.el,[{transform:'translate(-50%,-50%) rotate(0)'},{transform:'translate(-50%,-50%) rotate(15deg)'},{transform:'translate(-50%,-50%) rotate(0)'}],{duration:400});}
  });
 };
 cv.onpointerdown=e=>{e.preventDefault();down=true;try{cv.setPointerCapture(e.pointerId);}catch{}last=pt(e);erase(last,last);moveBrush(e);lastAct=performance.now();};
 const moveBrush=e=>{const r=site.getBoundingClientRect();brush.style.transform=`translate(${e.clientX-r.left-10}px,${e.clientY-r.top-34}px)`;brush.classList.add('on');};
 cv.onpointermove=e=>{
  moveBrush(e);if(!down)return;
  const p=pt(e);erase(last,p);dist+=Math.hypot(p[0]-last[0],p[1]-last[1]);last=p;lastAct=performance.now();
  const now=performance.now();
  if(now-lastDust>110){lastDust=now;E.burst(e.clientX,e.clientY,{kind:'dust',n:2,scale:.7,power:.6});E.noise(.07,.035,0,900,1700);}
 };
 const up=()=>{if(!down)return;down=false;check();};
 cv.onpointerup=cv.onpointercancel=up;cv.onpointerleave=()=>brush.classList.remove('on');
 g.loop(()=>{if(down){const now=performance.now();if(now-(cv._chk||0)>260){cv._chk=now;check();}}});
 // a shimmer nudges the child if they are unsure where to brush
 const nudge=()=>{
  if(!g.alive())return;
  if(performance.now()-lastAct>6500){const h=hidden.find(x=>x.real&&!x.found);if(h){const r=site.getBoundingClientRect();E.burst(r.left+h.x*r.width,r.top+h.y*r.height,{kind:'sparkle',n:8,power:.4});}}
  g.later(nudge,2500);
 };
 g.later(nudge,5000);
 g.onAssist(()=>{});
};

/* ---------- Bubble meadow: bubbles drift up all the time; pop the right kind, chase the golden one ---------- */
games.bubbles=g=>{
 const kindMode=['picture','picture','colour','number','picture'][g.round];
 const goal=(g.easy?[4,5,5,6,7]:[5,6,7,8,9])[g.round];
 let target,pool,say,render;
 if(kindMode==='picture'){
  const p=g.shuffle(POOL.slice(g.level%4)).slice(0,4);target=p[0];pool=p;
  say=`Pop all the ${NAME[target]} bubbles!`;
  render=(v,b)=>{b.textContent=v;};
 }else if(kindMode==='colour'){
  const cs=g.shuffle(BASIC).slice(0,4);target=cs[0][0];pool=cs.map(c=>c[0]);
  const map=Object.fromEntries(cs.map(c=>[c[0],c[1]]));
  say=`Pop all the ${target.toLowerCase()} bubbles!`;
  render=(v,b)=>{b.style.setProperty('--tint',map[v]);b.classList.add('tinted');b.setAttribute('aria-label',v+' bubble');};
 }else{
  const ns=g.shuffle([1,2,3,4,5,6,7,8,9]).slice(0,4);target=ns[0];pool=ns;
  say=`Pop all the number ${WORDS[target]} bubbles!`;
  render=(v,b)=>{b.innerHTML=`<b class="bn">${v}</b>`;};
 }
 g.say(say);
 const field=el('div','bubble-field');g.play.append(field);
 const bar=el('div','want',`<span id="left">${goal} to pop</span>`);g.play.append(bar);
 const fr=field.getBoundingClientRect();let FW=Math.max(280,fr.width||560),FH=Math.max(300,fr.height||320);
 const list=[];let left=goal,wrongs=0,spawnT=0,golden=0;
 const speed=g.easy?52:70;
 const spawn=(forceTarget=false,gold=false)=>{
  const isT=forceTarget||Math.random()<.42;
  const v=isT?target:pool[1+Math.floor(Math.random()*(pool.length-1))];
  const size=76+Math.random()*26;
  const b=el('button','bub'+(gold?' gold':''),'');
  b.style.width=b.style.height=size+'px';
  if(gold)b.textContent='⭐';else render(v,b);
  b.setAttribute('aria-label',gold?'Golden bubble':b.getAttribute('aria-label')||`Bubble ${NAME[v]||v}`);
  const o={b,v,gold,x:20+Math.random()*(FW-size-40),y:FH+10,size,vy:speed*(.8+Math.random()*.5),ph:Math.random()*6,amp:12+Math.random()*16};
  b.onclick=()=>{
   if(o.dead)return;
   if(gold){pop(o);g.right(b,{kind:'stars',n:14,text:'Golden!'});g.bonus(b,'Golden bubble!');return;}
   if(v!==target){wrongs++;E.sfx('boing');o.vy=-120;o.bounce=.5;g.wrong(b,{soft:wrongs<=2,text:`That is not the one. Look for ${say.replace(/^Pop all the | bubbles!$/g,'')}!`});if(wrongs>=2)list.filter(x=>x.v===target&&!x.dead).slice(0,1).forEach(x=>g.hint(x.b));return;}
   pop(o);left--;g.right(b,{kind:'bubbles',n:10});bar.querySelector('#left').textContent=left>0?`${left} to pop`:'All popped!';
   if(left<=0){list.forEach(x=>{if(!x.dead&&x.v!==target)pop(x,true);});g.later(()=>g.win({delay:1700}),200);}
  };
  field.append(b);list.push(o);return o;
 };
 const pop=(o,quiet)=>{
  if(o.dead)return;o.dead=true;
  if(!quiet){E.sfx('pop');}
  E.burstAt(o.b,{kind:'bubbles',n:quiet?4:9,scale:.8});
  o.b.classList.add('popped');setTimeout(()=>o.b.remove(),260);
 };
 for(let i=0;i<5;i++){const o=spawn(i<2);o.y=FH*(.25+i*.17);}
 g.loop(dt=>{
  spawnT-=dt;
  const live=list.filter(o=>!o.dead);
  const nT=live.filter(o=>o.v===target&&!o.gold).length;
  if(left>0&&(nT<2||(spawnT<=0&&live.length<8))){spawn(nT<2);spawnT=.9;}
  golden-=dt;if(left>0&&golden<=0&&g.round>=1){golden=14+Math.random()*8;spawn(false,true);}
  live.forEach(o=>{
   o.ph+=dt*2;o.y-=o.vy*dt;if(o.bounce){o.bounce-=dt;if(o.bounce<=0){o.vy=speed;o.bounce=0;}}
   const x=o.x+Math.sin(o.ph)*o.amp;
   o.b.style.transform=`translate(${x}px,${o.y}px)`;
   if(o.y<-o.size-10){o.dead=true;o.b.remove();}
  });
 });
 g.onAssist(()=>{});
};

/* ---------- Dino picnic: a hungry dinosaur asks for particular food; feed it into its mouth ---------- */
const FOOD_NAME={'🍓':'berry','🌿':'fern leaf','☘️':'moss cup','🌱':'sprout','🍄':'mushroom','🥚':'egg','🐟':'little fish','🌰':'seed cone','🌾':'seed head','🪻':'ginkgo leaf','🪴':'ivy leaf','🍯':'honey','💧':'water'};
const FOODS=Object.keys(FOOD_NAME);
const MASS=new Set(['🍯','💧']);
const FOOD_PLURAL={'🍓':'berries','🌿':'fern leaves','☘️':'moss cups','🌱':'sprouts','🍄':'mushrooms','🥚':'eggs','🐟':'little fish','🌰':'seed cones','🌾':'seed heads','🪻':'ginkgo leaves','🪴':'ivy leaves','🍯':'spoonfuls of honey','💧':'drops of water'};
/* A round that teaches a colour may only claim what the photographs actually
 * show, so these two sets are the measured mean pixel of every specimen picture
 * in this vocabulary, not a guess from the glyph. 🥍 is a rust-coloured stone
 * (149,83,59) and 🌾 has dried to straw (114,121,62), so neither belongs among
 * the greens; 🐚 has no food name at all and never reaches a blanket. */
const GREENS=['🌿','☘️','🌱','🪴','🪻'],NOTGREENS=['🍓','🥚','🐟','🌰','🍄','🍯','💧'];
const SPECIES_BY_LEVEL=['trex','tricera','stego','bronto','raptor'];
/* ---------- Dinner in the paddock: a brood that wanders, each with its own appetite ----------
 * There used to be one patient dinosaur standing still, asking for one thing at
 * a time, and the round was over after a few taps. Now the whole brood is loose
 * in the paddock: every baby wants something different, they keep walking while
 * you decide, and the food you picked has to be carried to the right moving
 * animal. Appetite only grows — it never takes a star away and nothing is ever
 * lost, because the meadow still promises no clocks and no losing screens. */
games.feed = g => {
  const pool = g.shuffle(FOODS);
  const nm = f => FOOD_NAME[f] || window.DUFX.objects.spoken(f);
  /* "a egg" is what the old fixed article said out loud to a child. */
  const article = f => MASS.has(f) ? 'some' : (/^[aeiou]/i.test(nm(f)) ? 'an' : 'a');
  const n = g.easy ? (g.round < 2 ? 2 : 3) : (g.round === 2 ? 3 : 4);
  /* One appetite per baby, built from the five rules this round has always
   * taught: name a food, name a food, count a portion, name a colour, name a
   * food under time pressure. The rules are unchanged; only the body around
   * them moved. */
  const babies = [];
  if (g.round === 3) {
    const greens = g.shuffle(GREENS).slice(0, n);
    greens.forEach((f, i) => babies.push({ ok: x => GREENS.includes(x), food: f, need: 1, got: 0, done: false, want: 'something green',
      say: i === 0 ? 'I want something green!' : 'Something green too, please!', html: f }));
  } else if (g.round === 2) {
    const f = pool[0], k = g.easy ? 2 : 3;
    for (let i = 0; i < n; i++) babies.push({ ok: x => x === f, food: f, need: k, got: 0, done: false, want: `${WORDS[k]} ${k > 1 ? FOOD_PLURAL[f] : nm(f)}`,
      say: `${WORDS[k]} ${k > 1 ? FOOD_PLURAL[f] : nm(f)}, please!`, html: f });
  } else {
    pool.slice(0, n).forEach(f => babies.push({ ok: x => x === f, food: f, need: 1, got: 0, done: false, want: `${article(f)} ${nm(f)}`,
      say: `I would like ${article(f)} ${nm(f)}, please!`, html: f }));
  }
  const wanted = [...new Set(babies.map(b => b.food))];
  /* In the colour round the wrong answers have to be things that really are not
   * green, or a picture that plainly looks green is marked wrong and the lesson
   * contradicts itself. */
  const shelf = g.round === 3 ? NOTGREENS : FOODS;
  const decoys = g.shuffle(shelf.filter(f => !wanted.includes(f))).slice(0, g.easy ? 1 : 3);
  const options = g.shuffle([...wanted, ...decoys]);
  const total = babies.length;
  let held = null, heldBtn = null, full = 0;

  const meter = el('div', 'tummy', '');
  const plate = el('div', 'blanket');
  const pad = roamField(g, babies.map((b, i) => ({ html: '', value: String(i), label: 'Hungry baby dinosaur' })), {
    cls: ' paddock', height: g.easy ? 300 : 340, speed: g.easy ? .05 : .072, ramp: .008,
    tick(t) {
      for (const p of pad.crowd) {
        const b = p.baby;
        if (!b || b.done) continue;
        b.hunger = Math.min(1, (t - b.born) / b.rate);
        if (b.bar) b.bar.style.setProperty('--hunger', (b.hunger * 100).toFixed(1) + '%');
        if (b.hunger >= 1) {
          b.born = t - b.rate * .45;
          b.dino.setState('sad', 900); E.sfx('chirp');
          p.b.classList.add('calling');
          g.later(() => p.b.classList.remove('calling'), 1400);
        }
      }
    },
    onPick: (it, p, b) => {
      const q = p.baby;
      /* A child taps twice. The cheer only lands when the food arrives, so
       * without this the same baby is counted full twice and the round waits
       * for a third tummy that never fills. */
      if (!q || q.done || q.busy) return;
      if (!held) { g.note('Pick up a food from the blanket first!'); g.speak('Pick up a food first.'); E.sfx('tap'); E.animate(plate, [{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }], { duration: 260 }); return; }
      if (!q.ok(held)) {
        q.dino.setState('sad', 800);
        g.wrong(b, { text: `Not this one — it wants ${q.want}.`, speech: `This one wants ${q.want}.` });
        return;
      }
      const head = b.getBoundingClientRect();
      const from = heldBtn;
      held = null; heldBtn = null;
      [...plate.children].forEach(x => x.classList.remove('selected'));
      q.got++;
      q.busy = true;
      g.fly(from, { x: head.left + head.width * .62, y: head.top + head.height * .34 }, q.food).then(() => {
        q.busy = false;
        if (q.done) return;
        q.dino.setState('eat', 900); E.sfx('chomp'); E.burstAt(b, { kind: 'dust', n: 6 });
        if (q.got >= q.need) {
          q.done = true; b.classList.add('full');
          q.bubble.remove(); q.bar.remove();
          q.dino.setState('happy', 1600);
          E.floatText(head.left + head.width / 2, head.top, 'Yum!', { size: 26 });
          full++; g.right(b, { kind: 'hearts', n: 10, pitch: full - 1 });
          meter.innerHTML = window.DUICONS.stars(full, { max: total, size: 26 });
          if (full === total) g.later(() => { E.sfx('roar'); g.speak('Thank you! Every tummy is full.'); g.win({ delay: 2100 }); }, 600);
        } else {
          g.right(b, { kind: 'hearts', n: 5, pitch: q.got - 1, text: `${q.need - q.got} more` });
          setWant(q);
        }
      });
    } });

  function setWant(q) {
    if (!q.bubble) return;
    q.bubble.textContent = '';
    if (q.need > 1) { const b = el('b', '', String(q.need - q.got)); q.bubble.append(b, ' × '); }
    q.bubble.append(document.createTextNode(q.food));
  }

  pad.crowd.forEach((p, i) => {
    const b = babies[i];
    b.dino = D_dino(SPECIES_BY_LEVEL[(g.level + i) % 5], { state: 'walk', size: 158 });
    b.dino.setAttribute('data-base', 'walk');
    b.bubble = el('span', 'feed-want');
    b.bar = el('i', 'hunger');
    p.b.append(b.dino, b.bubble, b.bar);
    p.b.classList.add('roamer-animal');
    b.born = -Math.random() * 6; b.rate = g.easy ? 30 : 24; b.hunger = 0;
    b.call = i === 0 ? b.say : (g.round === 3 ? 'Something green, please!' : `I want ${nm(b.food)}, please!`);
    setWant(b);
    p.baby = b;
    /* a baby you tap is a baby you have to reach, so the spoken ask comes from
     * the crowd entry rather than a single queue position */
    if (g.round === 0 && i === 0) b.born = -b.rate * .7;
  });
  function heldClear() { held = null; heldBtn = null; [...plate.children].forEach(x => x.classList.remove('selected')); }
  options.forEach(f => {
    const btn = el('button', 'food', f);
    btn.setAttribute('aria-label', nm(f)); btn.dataset.food = f;
    btn.onclick = () => {
      if (full >= total) return;
      if (held === f) { heldClear(); E.sfx('tap'); return; }
      held = f; heldBtn = btn;
      [...plate.children].forEach(x => x.classList.toggle('selected', x === btn));
      E.sfx('tap'); g.speak(nm(f));
      g.note(`Now carry the ${nm(f)} to the baby that wants it.`);
    };
    plate.append(btn);
  });
  g.play.append(meter, plate);
  meter.innerHTML = window.DUICONS.stars(0, { max: total, size: 26 });
  const asking = babies.find(b => !b.done);
  g.say(total > 1 ? `${total} hungry babies are wandering the paddock. ${asking.call}` : asking.call);
  g.onAssist(() => {
    const q = babies.find(b => !b.done);
    if (!q) return;
    if (!held) { const o = [...plate.children].find(x => q.ok(x.dataset.food)); if (o) g.hint(o); return; }
    const p = pad.crowd.find(c => c.baby === q);
    if (p && q.ok(held)) g.hint(p.b);
    else { const o = [...plate.children].find(x => q.ok(x.dataset.food)); if (o) g.hint(o); }
  });
};
const safe2=fn=>{try{fn();}catch{}};
const D_dino=(sp,o)=>{const d=window.DUFX?.dino?window.DUFX.dino(sp,o):document.createElement('span');return d;};

/* ---------- Bath time: scrub off the mud, soap it up, rinse and towel dry. All of it is rubbed on with a finger. ---------- */
const ZONES=[[190,235],[255,228],[145,232],[300,215],[330,95],[300,150],[215,288],[105,252],[235,170],[180,170]];
games.wash=g=>{
 const W=420,H=360,mode=['mud','mud','soap','rinse','dry'][g.round];
 const K=g.easy?[3,4,3,3,4][g.round]:[5,6,5,5,6][g.round];
 const zones=ZONES.slice(0,K).map(([x,y])=>({x,y,done:false,r:46}));
 const say={mud:'Scrub the mud away with the rough leaf!',soap:'Rub the bubbles over the dirty spots!',rinse:'Rinse the bubbles away with clean water!',dry:'Let the sun dry your dinosaur!'}[mode];
 g.say(mode==='mud'&&g.round===1?'More mud! Scrub it all clean.':say);
 const box=el('div','wash-dino');box.style.setProperty('--ar',`${W}/${H}`);
 box.innerHTML=dinoSVG(g.level,['#76c7a2','#ebac7f','#aa9cda','#79b8d3','#dc9bb6'][g.level%5]);
 const cv=el('canvas','wash-cv');cv.width=W;cv.height=H;box.append(cv);g.play.append(box);
 const ctx=cv.getContext('2d');
 const tool={mud:'🍂',soap:'🫧',rinse:'💧',dry:'☀️'}[mode];
 const cursor=el('div','brush',tool);box.append(cursor);
 const rnd=(a,b)=>a+Math.random()*(b-a);
 const mud=(x,y,r)=>{const gr=ctx.createRadialGradient(x,y,r*.1,x,y,r);gr.addColorStop(0,'#6b4a2b');gr.addColorStop(.75,'#7d5a36');gr.addColorStop(1,'#7d5a3600');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();};
 const foam=(x,y,r)=>{ctx.fillStyle='#ffffffee';ctx.strokeStyle='#a9d9ec';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(x-r*.3,y-r*.3,r*.22,0,7);ctx.fill();};
 const drop=(x,y,r)=>{ctx.fillStyle='#7ec8ee66';ctx.strokeStyle='#ffffffcc';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,r*.8,r,0,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x-r*.25,y-r*.35,r*.2,0,7);ctx.fill();};
 let stain=null,erasing=true,radius=34;
 if(mode==='mud'){zones.forEach(z=>{for(let i=0;i<(g.round===1?9:6);i++)mud(z.x+rnd(-28,28),z.y+rnd(-22,22),rnd(22,40));});}
 else if(mode==='soap'){
  erasing=false;radius=26;
  stain=el('canvas','wash-cv stain');stain.width=W;stain.height=H;box.insertBefore(stain,cv);
  const sc=stain.getContext('2d');zones.forEach(z=>{sc.fillStyle='#7d5a3699';for(let i=0;i<7;i++){sc.beginPath();sc.arc(z.x+rnd(-26,26),z.y+rnd(-20,20),rnd(10,22),0,7);sc.fill();}sc.strokeStyle='#ffffffaa';sc.setLineDash([6,6]);sc.lineWidth=3;sc.beginPath();sc.arc(z.x,z.y,z.r,0,7);sc.stroke();});
 }
 else if(mode==='rinse'){radius=40;zones.forEach(z=>{for(let i=0;i<16;i++)foam(z.x+rnd(-36,36),z.y+rnd(-30,30),rnd(10,22));});}
 else{radius=36;zones.forEach(z=>{for(let i=0;i<20;i++)drop(z.x+rnd(-40,40),z.y+rnd(-34,34),rnd(6,12));});}
 // how much of a zone is still covered (erase modes) or covered (soap)
 const measure=z=>{
  const x0=Math.max(0,z.x-z.r|0),y0=Math.max(0,z.y-z.r|0),w=Math.min(W-x0,z.r*2|0),h=Math.min(H-y0,z.r*2|0);
  const d=ctx.getImageData(x0,y0,w,h).data;let tot=0,on=0;
  for(let y=0;y<h;y+=3)for(let x=0;x<w;x+=3){if(Math.hypot(x+x0-z.x,y+y0-z.y)>z.r)continue;tot++;if(d[(y*w+x)*4+3]>70)on++;}
  return tot?on/tot:0;
 };
 const startCover=erasing?zones.map(z=>Math.max(.05,measure(z))):null;
 let left=zones.length,down=false,last=null,acc=0,lastFx=0;
 const checkZones=()=>{
  zones.forEach((z,i)=>{
   if(z.done)return;
   const m=measure(z);
   const ok=erasing?m<startCover[i]*.14:m>.6;
   if(!ok)return;
   z.done=true;
   if(erasing){ctx.globalCompositeOperation='destination-out';ctx.beginPath();ctx.arc(z.x,z.y,z.r*1.1,0,7);ctx.fill();ctx.globalCompositeOperation='source-over';}
   else{for(let k=0;k<8;k++)foam(z.x+rnd(-30,30),z.y+rnd(-24,24),rnd(10,20));if(stain){const sc=stain.getContext('2d');sc.globalCompositeOperation='destination-out';sc.beginPath();sc.arc(z.x,z.y,z.r*1.2,0,7);sc.fill();sc.globalCompositeOperation='source-over';}}
   const r=cv.getBoundingClientRect();
   E.burst(r.left+z.x*r.width/W,r.top+z.y*r.height/H,{kind:'sparkle',n:12});E.sfx('sparkle');
   g.right(null,{n:0,pitch:K-left});E.floatText(r.left+z.x*r.width/W,r.top+z.y*r.height/H-16,mode==='soap'?'Bubbly!':'Clean!',{size:24});
   if(--left===0){
    box.classList.add('shiny');
    g.later(()=>{
     if(mode==='dry'){const bow=el('span','bow','🌼');box.append(bow);}
     E.sfx('splash');E.burstAt(box,{kind:mode==='rinse'||mode==='soap'?'bubbles':'stars',n:22});g.speak(mode==='dry'?'All clean and fluffy!':'Lovely!');
     g.win({delay:1900});
    },350);
   }
  });
 };
 const pt=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height];};
 const stroke=(a,b)=>{
  if(erasing){
   ctx.globalCompositeOperation='destination-out';ctx.lineCap='round';
   ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=radius*2;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
   ctx.strokeStyle='#000';ctx.lineWidth=radius*1.2;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
   ctx.globalCompositeOperation='source-over';
  }else{
   const d=Math.hypot(b[0]-a[0],b[1]-a[1]);acc+=d;
   if(acc>10){acc=0;for(let k=0;k<3;k++)foam(b[0]+rnd(-radius*.6,radius*.6),b[1]+rnd(-radius*.6,radius*.6),rnd(8,radius*.6));}
  }
 };
 const fx=e=>{
  const now=performance.now();if(now-lastFx<120)return;lastFx=now;
  if(mode==='rinse'){E.burst(e.clientX,e.clientY-10,{kind:'drops',n:3,scale:.8,power:.5});E.noise(.1,.05,0,2500,0,900);}
  else if(mode==='mud'){E.burst(e.clientX,e.clientY,{kind:'dust',n:2,scale:.7,power:.5});E.noise(.07,.04,0,700,1500);}
  else if(mode==='soap'){E.burst(e.clientX,e.clientY,{kind:'bubbles',n:2,scale:.7,power:.4});E.sfx('tap');}
  else E.noise(.08,.035,0,1200,2400);
 };
 const moveTool=e=>{const r=box.getBoundingClientRect();cursor.style.transform=`translate(${e.clientX-r.left-18}px,${e.clientY-r.top-36}px)`;cursor.classList.add('on');};
 cv.onpointerdown=e=>{e.preventDefault();down=true;try{cv.setPointerCapture(e.pointerId);}catch{}last=pt(e);stroke(last,last);moveTool(e);fx(e);};
 cv.onpointermove=e=>{moveTool(e);if(!down)return;const p=pt(e);stroke(last,p);last=p;fx(e);};
 const up=()=>{if(!down)return;down=false;checkZones();};
 cv.onpointerup=cv.onpointercancel=up;cv.onpointerleave=()=>cursor.classList.remove('on');
 g.loop(()=>{if(down){const now=performance.now();if(now-(cv._chk||0)>280){cv._chk=now;checkZones();}}});
 g.onAssist(()=>{const z=zones.find(z=>!z.done);if(z){const r=cv.getBoundingClientRect();E.burst(r.left+z.x*r.width/W,r.top+z.y*r.height/H,{kind:'sparkle',n:10,power:.4});}});
};

/* ---------- Valley kitchen: follow the recipe, stir, cook it over the fire and serve a hungry dinosaur ---------- */
/* A dinosaur's larder, so every ingredient is something the valley actually
 * grows and every one of them is a photograph the universe already has. Note
 * that the berry, fish, leaf and pine families are each *one* picture, so a
 * dish never lists two glyphs of the same family — that would show the child
 * the same thing twice under two different names. */
const DISHES=[
 {n:'fern and berry salad',ing:['🌿','🍓','💧'],result:'🧺',bake:false},
 {n:'claypot fish stew',ing:['🐟','🌿','🍄'],result:'🏺',bake:true},
 {n:'wild berry crush',ing:['🍓','🍯','🌰'],result:'🧺',bake:false},
 {n:'warm egg pudding',ing:['🥚','🍯','🌾'],result:'🍳',bake:true},
 {n:'pine cone roast',ing:['🌰','🌲','🍂'],result:'🧺',bake:true},
 {n:'mushroom and moss bake',ing:['🍄','☘️','🌱'],result:'🏺',bake:true},
 {n:'berry nest cup',ing:['🍓','🌿','🥚'],result:'🪹',bake:true},
 {n:'soft leaf mash',ing:['🍂','🌱','💧'],result:'🏺',bake:false},
 {n:'fish and seeds',ing:['🐟','🌾','🌵'],result:'🧺',bake:true},
 {n:'ginkgo and honey treat',ing:['🪻','🍯','🌱'],result:'🪹',bake:false}
];
const PANTRY=['🍓','🌿','🍂','🌱','🌰','🌲','🌵','🌾','☘️','🍄','🐟','🪻','🪴','🥚','🍯','💧'];
const ING_NAME={'🍓':'berries','🌿':'a fern leaf','🍂':'a dry leaf','🌱':'a green sprout','🌰':'a seed cone','🌲':'a pine branch','🌵':'a cycad frond','🌾':'a seed head','☘️':'a moss cup','🍄':'a mushroom','🐟':'a little fish','🪻':'a ginkgo leaf','🪴':'an ivy leaf','🥚':'an egg','🍯':'honey','💧':'cool water'};
/* The kitchen used to be four screens of pressing the obvious thing: tap the
 * shelf, tap the stick, tap the fire, tap serve. Now there is one pot that the
 * child carries through the whole recipe — things are dropped into it, it is
 * stirred in a circle, it sits on the fire and has to come off at the right
 * moment, and it is walked over to a hungry friend. Every step keeps a one-tap
 * route for anyone who cannot make a drag, but the hands do the cooking now. */
games.cook=g=>{
 const dish=DISHES[(g.level*2+g.round)%DISHES.length];
 const recipe=g.round===2?[...dish.ing,dish.ing[1]]:dish.ing;
 const hidden=g.round>=3;
 g.say(`Let's make ${dish.n}!`);
 const card=el('div','recipe');g.play.append(card);
 const kitchen=el('div','kitchen');g.play.append(kitchen);
 const bowl=el('div','cook-bowl','<div class="bowl-in"></div><div class="bowl-swirl"></div><span class="bowl-rim"></span>');
 const bowlIn=bowl.querySelector('.bowl-in');
 const dinoEl=D_dino(SPECIES_BY_LEVEL[(g.level+1)%5],{state:'idle',size:150});
 const guest=el('div','guest');guest.append(dinoEl,el('div','guest-say','hungry!'));
 kitchen.append(bowl,guest);
 const controls=el('div','controls-row');g.play.append(controls);
 const drag=dragger(g);
 const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
 let peek=!hidden,phase='gather',used=[],mix='';
 let hearth=null,slot=null,readyAt=0,coolOff=0,tries=0;
 const want=t=>recipe.filter(x=>x===t).length-used.filter(x=>x===t).length;
 const drawCard=()=>{
  card.innerHTML=`<b class="recipe-title">${dish.n}</b><span class="recipe-items">${recipe.map((x,i)=>`<span class="ri ${i<used.length?'done':i===used.length?'now':''}">${peek||i<used.length?x:'❓'}</span>`).join('')}</span>${hidden?'<button class="pill peek" aria-label="Peek at the recipe">👀 Peek</button>':''}`;
  const pk=card.querySelector('.peek');
  if(pk)pk.onclick=()=>{peek=true;drawCard();E.sfx('tap');g.later(()=>{peek=false;drawCard();},2200);};
 };
 drawCard();
 if(hidden){g.say(`Let's make ${dish.n}! Remember what goes in.`);peek=true;drawCard();g.later(()=>{peek=false;drawCard();},3200);}
 /* The fire is the one part that runs on a clock rather than on taps, so the
  * round's own frame loop drives it and it stops the moment the round ends. */
 g.loop(dt=>{
  if(!g.alive()){drag.release();g.play.classList.remove('grabbing');return;}
  g.play.classList.toggle('grabbing',!!drag.held);
  drag.tick(dt);
  if(phase==='baking'&&performance.now()>=readyAt){
   phase='ready';
   bowl.classList.remove('raw');bowl.classList.add('golden');
   if(hearth)hearth.classList.add('ready');
   E.sfx('good');E.step(6,.3);
   g.note("It's golden! Take the pot off the fire.");
   g.speak("It's ready! Lift it off the fire now.");
  }else if(phase==='ready'&&performance.now()>=coolOff){
   burn();
  }
 });
 /* Pick-up-able when the round wants it, still when it does not — the pot must
  * not be draggable while it is being filled or stirred. */
 const setHand=(node,onDrop,big)=>{
  drag.attach(node,node,(item,target,gh)=>onDrop(target,gh),big?{big:true}:{});
  const down=node.onpointerdown;
  node.onpointerdown=null;
  return on=>{node.classList.toggle('grabbable',!!on);node.onpointerdown=on?down:null;if(!on)node.classList.remove('held');};
 };
 // phase 1: gather — the pantry is a set to sort, not a queue to read off
 const shelf=el('div','shelf');controls.append(shelf);
 bowl.classList.add('drop-target');
 const land=(b,gh)=>{
  const t=b.dataset.food;
  used.push(t);b.classList.add('gone');
  const show=()=>{
   bowlIn.append(el('span','bi',t));E.sfx('splash');
   drawCard();g.right(bowl,{kind:'sparkle',n:6,text:false,pitch:used.length-1});
   if(used.length===recipe.length){phase='wait';g.later(stir,750);return;}
   if(!hidden)g.speak('What else goes in the pot?');
  };
  if(gh){gh.remove();show();}else g.fly(b,bowl,t).then(()=>g.alive()&&show());
 };
 const putIn=(b,target,gh)=>{
  if(phase!=='gather'||b.classList.contains('gone'))return false;
  if(want(b.dataset.food)<=0){
   g.wrong(b,{text:recipe.includes(b.dataset.food)?'That one is already in the pot!':`${cap(ING_NAME[b.dataset.food])} does not go in ${dish.n}. Look at the card!`});
   return false;
  }
  land(b,gh);return true;
 };
 const decoys=g.shuffle(PANTRY.filter(x=>!recipe.includes(x))).slice(0,g.easy?2:3);
 g.shuffle([...recipe,...decoys]).forEach(t=>{
  const b=el('button','ingredient',t);b.setAttribute('aria-label',ING_NAME[t]||t);b.dataset.food=t;
  b.onclick=()=>{if(drag.held||b.dataset.swallow||b.classList.contains('gone'))return;putIn(b,bowl,null);};
  drag.attach(b,t,(item,target,gh)=>putIn(b,target,gh));
  shelf.append(b);
 });
 const liveIng=()=>[...shelf.children].find(x=>!x.classList.contains('gone')&&want(x.dataset.food)>0);
 g.onAssist(()=>{
  if(phase==='gather'){const b=liveIng();if(b)g.hint(b);}
  else if(phase==='stir')g.hint(bowl);
  else if(phase==='to-fire')g.hint(hearth);
  else if(phase==='ready')g.hint(bowl);
  else if(phase==='serve')g.hint(guest);
 });
 // phase 2: stir — a real circle, measured by how far the hand has travelled
 function stir(){
  phase='stir';
  controls.innerHTML='';
  bowl.classList.remove('drop-target');
  g.say('Now stir it round and round until it is smooth!');
  const zone=el('div','stir-zone');
  const rod=el('div','stir-rod','<i>🪵</i>');
  const spoon=rod.querySelector('i');
  bowl.append(zone,rod);
  const meter=el('div','want','Stir it round!');controls.append(meter);
  const need=(g.easy?1.15:2.05)*Math.PI*2;
  const quarter=Math.PI/2;
  let acc=0,last=null,trav=0;
  const angleOf=e=>{const r=bowl.getBoundingClientRect();return Math.atan2(e.clientY-(r.top+r.height*.3),e.clientX-(r.left+r.width/2));};
  const point=a=>{
   const deg=a*180/Math.PI;
   rod.style.rotate=deg.toFixed(1)+'deg';
   spoon.style.rotate=(-deg).toFixed(1)+'deg';
  };
  const add=d=>{
   const before=Math.floor(acc/quarter);
   acc+=Math.abs(d);
   const after=Math.floor(acc/quarter);
   if(after>before){
    E.sfx('whoosh');E.step(after,.12);
    bowl.classList.remove('stirring');void bowl.offsetWidth;bowl.classList.add('stirring');
    E.burstAt(bowl,{kind:'sparkle',n:3});
   }
   const p=Math.min(1,acc/need);
   bowl.style.setProperty('--swirl',p.toFixed(3));
   const word=p>=.99?'Perfectly smooth!':p>=.62?'Getting smooth…':p>=.3?'Keep going, round and round!':'Stir it round!';
   if(meter.textContent!==word){meter.textContent=word;meter.classList.toggle('nearly',p>=.62&&p<.99);} /* du-own-text read only to skip a redundant write; these words are this file's own and hold no glyph */
   if(acc>=need)smooth();
  };
  const smooth=()=>{
   phase='wait';
   zone.onpointerdown=zone.onpointermove=null;
   mix=bowlIn.innerHTML;
   bowl.classList.remove('stirring');
   /* the swirl is the mixing itself: once it is smooth the food has to be visible
    * again, otherwise a white fog sits on the pot for the rest of the round */
   bowl.style.setProperty('--swirl','0');
   g.right(bowl,{kind:'sparkle',n:10,text:'Smooth!'});
   g.speak('Lovely and smooth!');
   /* from here on the pot belongs to the child's hands */
   setPotHand(true);
   g.later(()=>{zone.remove();rod.remove();if(dish.bake)fire();else cooked();},1000);
  };
  zone.onpointerdown=e=>{
   e.preventDefault();
   try{zone.setPointerCapture(e.pointerId);}catch{}
   last=angleOf(e);trav=0;zone.classList.add('on');point(last);
  };
  zone.onpointermove=e=>{
   if(last===null)return;
   const a=angleOf(e);
   let d=a-last;
   if(d>Math.PI)d-=Math.PI*2;
   if(d<-Math.PI)d+=Math.PI*2;
   last=a;point(a);
   /* stirring means going round the middle: a sweep that crosses it is the hand
    * leaving the bowl, and that should not count as work */
   if(Math.abs(d)>1.5)return;
   trav+=Math.abs(d);add(d);
  };
  const lift=()=>{
   if(last===null)return;
   last=null;zone.classList.remove('on');
   /* a tap still stirs, a quarter turn at a time, so the circle is the honest way
    * round and not the only way */
   if(trav<quarter)add(quarter);
  };
  zone.onpointerup=lift;zone.onpointercancel=lift;
 }
 // phase 3: the fire, which asks the child to read the pot rather than press it
 function fire(){
  controls.innerHTML='';
  hearth=el('div','hearth drop-target','<span class="hearth-fire"></span><span class="hearth-slot"></span><span class="hearth-label">🔥 Fire pit</span>');
  controls.append(hearth);
  slot=hearth.querySelector('.hearth-slot');
  /* The friend is a place to put the pot from the fire onwards, otherwise there is
   * nothing legal to drop it on once it has to come *off* the fire, and lifting it
   * off would only work with a tap. */
  guest.classList.add('drop-target');
  phase='to-fire';
  g.say('Set the pot on the fire!');
  g.speak('Put the pot on the fire, then keep an eye on it.');
 }
 const heat=()=>g.easy?3600:2350;
 /* Calm mode has no clock at all: the dish waits on the fire until it is
  * fetched, because a child who is struggling with timing should not be made to
  * fail at watching it. */
 const grace=()=>g.calm?Infinity:(g.easy?5400:3200);
 const armBake=()=>{
  tries++;
  phase='baking';
  bowl.classList.remove('cooked','golden','burnt');bowl.classList.add('raw');
  hearth.classList.add('baking');
  readyAt=performance.now()+Math.round(heat()*(1+(tries-1)*.7));
  const gr=grace();
  coolOff=gr===Infinity?Infinity:readyAt+Math.round(gr*(1+(tries-1)*.5));
  g.speak('Let it cook on the fire.');
 };
 const offFire=()=>{
  kitchen.insertBefore(bowl,guest);
  if(hearth){hearth.classList.remove('baking','ready');hearth.classList.add('done');}
  bowl.classList.remove('raw','golden');bowl.classList.add('cooked');
  bowlIn.innerHTML=`<span class="bi big">${dish.result}</span>`;
  E.sfx('good');E.step(7,.3);
  /* lifting it off the fire and bringing it to a hungry friend is one carry, not
   * two screens with a button between them */
  feed();
 };
 const burn=()=>{
  phase='to-fire';
  bowl.classList.remove('golden');bowl.classList.add('burnt');
  bowlIn.innerHTML=`<span class="bi big char">${dish.result}</span>`;
  hearth.classList.remove('baking','ready');
  g.wrong(bowl,{text:'Oh! That one got too dark — the fire was hungrier than we thought.'});
  g.speak('Let us try the fire once more.');
  g.later(()=>{
   if(!g.alive())return;
   kitchen.insertBefore(bowl,guest);
   bowl.classList.remove('burnt');
   bowlIn.innerHTML=mix;
   g.note('Put it back on the fire, and lift it off as soon as it turns golden.');
  },1200);
 };
 function cooked(){
  phase='serve';
  bowl.classList.remove('raw','golden');bowl.classList.add('cooked');
  bowlIn.innerHTML=`<span class="bi big">${dish.result}</span>`;
  guest.classList.add('drop-target');
  g.say(`No fire needed for ${dish.n}! Take it to your friend.`);
  g.speak('Bring it to your friend.');
 }
 const setPotHand=setHand(bowl,(target,gh)=>{
  if(phase==='to-fire'){
   if(target===guest){g.wrong(bowl,{soft:true,text:'The fire first — it is still raw!'});return false;}
   if(target!==hearth)return false;
   if(gh)gh.remove();
   slot.append(bowl);armBake();return true;
  }
  if(phase==='baking'){
   g.wrong(bowl,{soft:true,text:'Not yet — it is still pale in the middle!'});
   return false;
  }
  if(phase==='ready'){
   if(target===hearth){g.note('Hold it there and look: is it golden all over?');return false;}
   if(target!==guest){g.note('Bring the pot across to your friend.');return false;}
   if(gh)gh.remove();
   offFire();return true;
  }
  if(phase==='serve'){
   if(target!==guest){g.note('Your hungry friend is right over there!');return false;}
   if(gh)gh.remove();
   feed();return true;
  }
  return false;
 },true);
 // phase 4: serve — the pot arrives at a mouth, and the mouth answers
 const feed=()=>{
  phase='done';
  setPotHand(false);
  guest.classList.remove('drop-target');
  if(hearth)hearth.classList.remove('drop-target','baking','ready');
  /* the line has to change the moment the pot lands, or the screen keeps asking for
   * a fire that is already done with */
  g.say('Dinner is served!');
  bowlIn.innerHTML='';
  const plate=el('div','dish-plate',dish.result);
  guest.append(plate);
  guest.querySelector('.guest-say').textContent='yum!';
  safe2(()=>window.DUFX.dinoState(dinoEl,'eat',1200));E.sfx('chomp');E.burstAt(guest,{kind:'sparkle',n:10});
  g.later(()=>{
   plate.remove();
   safe2(()=>window.DUFX.dinoState(dinoEl,'happy'));E.sfx('roar');g.speak('Yum! Delicious!');
   g.right(guest,{kind:'stars',n:16,text:'Yummy!'});g.win({delay:2000});
  },1200);
 };
 bowl.onclick=()=>{
  if(drag.held||bowl.dataset.swallow)return;
  if(phase==='to-fire'){slot.append(bowl);armBake();E.animate(bowl,[{transform:'scale(.94)'},{transform:'scale(1.06)'},{transform:'scale(1)'}],{duration:340});}
  else if(phase==='baking')g.wrong(bowl,{soft:true,text:'Not yet — it is still pale in the middle!'});
  else if(phase==='ready')offFire();
  else if(phase==='serve'){
   const m=guest.getBoundingClientRect();
   g.fly(bowl,{x:m.left+m.width*.55,y:m.top+m.height*.35},dish.result).then(()=>g.alive()&&feed());
  }
 };
};

/* ---------- Dress up: get Dino ready for the day in the valley, then style it freely and take a photo ---------- */
/* The old wardrobe was a holiday shop: sunglasses, a graduation cap, mittens
 * and ice cream, on a dinosaur. These are things the valley has, every one of
 * them a photograph, and no family appears in two slots — a shell hat and a
 * shell visor would be the same picture on two parts of the same animal. */
const WARDROBE={
 '🪶':{slot:'hat',name:'feather crest'},'🌺':{slot:'hat',name:'wildflower'},'🌰':{slot:'hat',name:'seed cone cap'},'☘️':{slot:'hat',name:'moss hat'},'🐚':{slot:'hat',name:'shell hat'},
 '🌿':{slot:'face',name:'fern veil'},'🪻':{slot:'face',name:'ginkgo shades'},'💎':{slot:'face',name:'quartz monocle'},'🌈':{slot:'face',name:'rainbow visor'},
 '📿':{slot:'neck',name:'bone beads'},'🪢':{slot:'neck',name:'knotted cord'},'🟠':{slot:'neck',name:'amber pendant'},
 '🧺':{slot:'hold',name:'basket'},'🎒':{slot:'hold',name:'satchel'},'🥁':{slot:'hold',name:'hide drum'},'💡':{slot:'hold',name:'oil lamp'},'🏺':{slot:'hold',name:'clay pot'},'🥌':{slot:'hold',name:'round stone'}
};
const SCENARIOS=[
 {id:'river',icon:'🌊',say:'Dino is paddling in the river! What will Dino need?',need:['🌿','🐚','🧺']},
 {id:'night',icon:'🌙',say:'It is growing dark in the valley! What will light Dino the way?',need:['📿','🪶','💡']},
 {id:'feast',icon:'🍯',say:'It is the valley feast! What will Dino bring?',need:['🌺','🏺','🥁']},
 {id:'learn',icon:'📜',say:'Dino is off to the elders for lessons! What does Dino take?',need:['🌰','🪻','🎒']},
 {id:'walk',icon:'☀️',say:'Dino is setting off on a long walk! What goes in the bag?',need:['🪢','🥌','🧺']}
];
const SLOT_XY={face:[345,160,44],hat:[318,105,70],neck:[296,222,50],hold:[262,296,54]};
const SLOT_XY_LONG={face:[336,72,40],hat:[316,24,66],neck:[285,140,50],hold:[262,296,54]};
games.dress=g=>{
 const free=g.round===4;
 const sc=SCENARIOS[(g.level+g.round)%5];
 const need=g.easy?sc.need.slice(0,2):sc.need;
 const long=g.level%12===0;
 const xy=long?SLOT_XY_LONG:SLOT_XY;
 g.say(free?'Free dress-up! Choose your favourite things, then take a photo.':sc.say);
 const scene=el('div','dress-scene');scene.append(el('span','dress-tag',free?'🌈':sc.icon));g.play.append(scene);
 const box=el('div','dress-dino',dinoSVG(g.level,['#76c7a2','#ebac7f','#aa9cda','#79b8d3','#dc9bb6'][g.level%5]));scene.append(box);
 const worn={};
 const place=(item)=>{
  const w=WARDROBE[item],[x,y,s]=xy[w.slot];
  worn[w.slot]?.remove();
  const e=el('span','worn '+w.slot,item);e.style.cssText=`left:${x/420*100}%;top:${y/360*100}%;font-size:${s/420*100}cqw`;
  box.append(e);worn[w.slot]=e;e.dataset.item=item;
  E.animate(e,[{transform:'translate(-50%,-90%) scale(.2)'},{transform:'translate(-50%,-50%) scale(1.3)'},{transform:'translate(-50%,-50%) scale(1)'}],{duration:420});
 };
 const take=slot=>{if(worn[slot]){worn[slot].remove();delete worn[slot];}};
 const options=free?Object.keys(WARDROBE):g.shuffle([...need,...g.shuffle(Object.keys(WARDROBE).filter(k=>!sc.need.includes(k))).slice(0,g.easy?3:4)]);
 const checklist=el('div','checklist');
 if(!free)need.forEach(n=>checklist.append(el('span','chk',`<i>❔</i>`)));
 const wardrobe=el('div','wardrobe');
 let got=0,photo=null;
 const btns=options.map(item=>{
  const w=WARDROBE[item];
  const b=el('button','wear',`<span>${item}</span><small>${w.name}</small>`);b.setAttribute('aria-label',w.name);b.dataset.item=item;
  b.onclick=()=>{
   if(free){
    if(worn[w.slot]?.dataset.item===item){take(w.slot);b.classList.remove('on');E.sfx('whoosh');return;}
    wardrobe.querySelectorAll(`.wear.on`).forEach(x=>{if(WARDROBE[x.dataset.item].slot===w.slot)x.classList.remove('on');});
    place(item);b.classList.add('on');E.sfx('pop');g.right(box,{kind:'sparkle',n:8,text:false,pitch:Object.keys(worn).length});
    camBtn.disabled=Object.keys(worn).length<3;
    return;
   }
   if(b.classList.contains('on')){take(w.slot);b.classList.remove('on');got--;const i=need.indexOf(item);const c=checklist.children[i];c.classList.remove('ok');c.innerHTML='<i>❔</i>';return;}
   if(!need.includes(item)){
    place(item);E.sfx('boing');
    const bad=worn[w.slot];setTimeout(()=>{if(bad&&bad.isConnected&&bad.dataset.item===item){bad.remove();if(worn[w.slot]===bad)delete worn[w.slot];}},650);
    g.wrong(b,{text:`Dino does not need ${withArticle(w.name)} for this. Try something else!`,speech:'Dino does not need that.'});return;
   }
   place(item);b.classList.add('on');got++;
   const c=checklist.children[need.indexOf(item)];c.classList.add('ok');c.innerHTML=`<i>${item}</i>`;
   g.right(box,{kind:'sparkle',n:10,text:false,pitch:got-1});g.speak(withArticle(w.name));
   if(got===need.length){
    wardrobe.classList.add('locked');E.sfx('sparkle');
    const kind={river:'bubbles',night:'stars',feast:'confetti',learn:'leaves',walk:'dust'}[sc.id];
    g.later(()=>{E.burstAt(box,{kind,n:30});E.sfx('roar');g.speak('Perfect! Dino looks great!');g.win({delay:2100});},500);
   }
  };
  wardrobe.append(b);return b;
 });
 const camBtn=el('button','pill primary','📸 Take a photo');camBtn.disabled=true;
 if(free){
  camBtn.onclick=()=>{
   camBtn.disabled=true;wardrobe.classList.add('locked');
   const flash=el('div','flash');g.play.append(flash);setTimeout(()=>flash.remove(),600);E.sfx('whoosh');setTimeout(()=>E.sfx('good'),160);
   const pol=el('div','polaroid',`<div class="pol-pic">${box.outerHTML}</div><b>My fabulous dinosaur!</b>`);pol.querySelector('.dress-dino')?.classList.add('still');
   g.later(()=>{g.play.append(pol);E.sfx('sparkle');E.burstAt(pol,{kind:'confetti',n:34});g.speak('What a fabulous dinosaur!');g.win({delay:3200});},500);
  };
  g.play.append(wardrobe,camBtn);
  g.onAssist(()=>{});
 }else{
  scene.after(checklist);g.play.append(wardrobe);
  g.onAssist(()=>{const b=btns.find(b=>need.includes(b.dataset.item)&&!b.classList.contains('on'));if(b)g.hint(b);});
 }
};

/* ---------- Dino music: a real xylophone and a dancing band. Follow the glow, listen and copy, then write your own song. ---------- */
const BAR_NAMES=['Do','Re','Mi','Fa','So','La','Ti','Do'];
const TUNES={
 hot:{name:'Hot Cross Buns',seq:[2,1,0]},row:{name:'Row, Row, Row Your Boat',seq:[0,0,0,1,2]},
 twinkle:{name:'Twinkle, Twinkle',seq:[0,0,4,4,5,5,4]},mary:{name:'Mary Had a Little Lamb',seq:[2,1,0,1,2,2,2]},ode:{name:'Ode to Joy',seq:[2,2,3,4,4,3,2,1]}
};
const TUNE_SETS=[['hot','twinkle'],['row','mary'],['hot','ode'],['row','twinkle'],['hot','mary']];
games.music=g=>{
 const mode=['follow','listen','follow','listen','compose'][g.round];
 const [short,long]=TUNE_SETS[g.level%5];
 const tune=mode==='follow'?TUNES[g.round===0?short:long]:null;
 let seq=tune?tune.seq:null;
 if(mode==='listen'){const len=g.easy?3:g.round===1?4:5;seq=Array.from({length:len},()=>Math.floor(Math.random()*5));}
 const COMPOSE=g.easy?6:8;
 g.say(mode==='follow'?`Play ${tune.name}! Tap the glowing bars.`:mode==='listen'?'Listen to the tune, then play it back!':`Write your own song! Play ${COMPOSE} notes.`);
 // the dancing band
 const band=el('div','band');
 const sp=['trex','tricera','stego'];
 const dancers=sp.map((s,i)=>{const d=D_dino(s,{state:'idle',size:96});const w=el('div','dancer');w.append(d);band.append(w);return d;});
 g.play.append(band);
 const status=el('div','want','');g.play.append(status);
 const xylo=el('div','xylo');
 const bars=BAR_NAMES.map((n,i)=>{
  const b=el('button','bar',`<span>${i+1}</span><small>${n}</small>`);b.style.setProperty('--c',colours[i%12===7?0:i][1]);b.style.setProperty('--h',`${190-i*12}px`);b.setAttribute('aria-label',`${n} ${i+1}`);
  xylo.append(b);return b;
 });
 g.play.append(xylo);
 let dn=0;
 const sound=(i,quiet)=>{
  E.sfx('note',i,.45);
  const b=bars[i];b.classList.add('ping');setTimeout(()=>b.classList.remove('ping'),260);
  E.animate(b,[{transform:'translateY(0)'},{transform:'translateY(6px)'},{transform:'translateY(0)'}],{duration:220});
  if(!quiet)E.burstAt(b,{kind:'notes',n:2,scale:.9,power:.6});
  const d=dancers[dn++%3];safe2(()=>window.DUFX.dinoState(d,'happy',420));
 };
 const lockBars=on=>xylo.classList.toggle('locked',on);
 const playSeq=(arr,gap,done)=>{
  lockBars(true);
  arr.forEach((n,i)=>g.later(()=>{bars[n].classList.add('glow');sound(n,true);g.later(()=>bars[n].classList.remove('glow'),gap*.7);},300+i*gap));
  g.later(()=>{lockBars(false);done&&done();},300+arr.length*gap);
 };
 let idx=0,played=[];
 const glowNext=()=>{bars.forEach(b=>b.classList.remove('glow'));if(mode==='follow'&&idx<seq.length)bars[seq[idx]].classList.add('glow');};
 const startListen=()=>{status.textContent='👂 Listen…';idx=0;playSeq(seq,560,()=>{status.textContent=`🎶 Your turn! ${seq.length} notes`;});};
 bars.forEach((b,i)=>b.onclick=()=>{
  if(xylo.classList.contains('locked'))return;
  sound(i);
  if(mode==='compose'){
   played.push(i);status.textContent=`🎵 ${played.length} / ${COMPOSE} notes`;
   if(played.length>=COMPOSE){
    lockBars(true);g.later(()=>{status.textContent='Listen to your song! 🎶';g.speak('Listen to your song!');playSeq(played,440,()=>{E.sfx('roar');E.burstAt(band,{kind:'confetti',n:28});g.right(band,{kind:'stars',n:16,text:'Wonderful song!'});g.win({delay:1900});});},500);
   }
   return;
  }
  if(i!==seq[idx]){
   g.wrong(b,{text:mode==='follow'?'Try the glowing bar!':'Almost! Listen again.',speech:mode==='follow'?'Try the glowing bar.':'Listen again.'});
   if(mode==='listen'){idx=0;g.later(startListen,1000);}return;
  }
  idx++;g.right(b,{kind:'notes',n:6,text:false,pitch:idx});
  if(mode==='follow')glowNext();
  if(mode==='listen')status.textContent=`🎶 ${idx} / ${seq.length}`;
  if(idx===seq.length){lockBars(true);bars.forEach(x=>x.classList.remove('glow'));g.later(()=>{E.sfx('roar');dancers.forEach(d=>safe2(()=>window.DUFX.dinoState(d,'happy',1500)));E.burstAt(band,{kind:'confetti',n:24});g.win({delay:1800});},400);}
 });
 // keyboard: 1-8
 const keys=e=>{if(!g.alive()){removeEventListener('keydown',keys);return;}const n=+e.key;if(n>=1&&n<=8)bars[n-1].click();};
 addEventListener('keydown',keys);
 if(mode==='follow'){status.textContent=`🎶 ${tune.name}`;glowNext();g.later(()=>playSeq(seq,520,()=>{glowNext();}),600);}
 else if(mode==='listen')g.later(startListen,700);
 else status.textContent=`🎵 0 / ${COMPOSE} notes`;
 g.onAssist(()=>{if(mode==='listen'){playSeq(seq.slice(idx),520);}else if(seq)g.hint(bars[seq[idx]]);});
};

/* ---------- Trail tracing: guide a running dinosaur along a path with your finger, collecting stars on the way ---------- */
const TW=800,TH=320;
const TRAILS=[
 ['a gentle wave',(t,l)=>[60+t*680,160+Math.sin(t*Math.PI*3+l*.5)*85]],
 ['a zigzag',(t,l)=>{const k=t*(4+l%2);const tri=Math.abs((k%1)*2-1)*2-1;return [60+t*680,160+tri*(105-l*4)];}],
 ['loop-the-loops',(t,l)=>{const p=t*Math.PI*6;return [70+t*650+Math.sin(p)*60,165+Math.cos(p)*58-(t>.5?0:0)];}],
 ['the big hills',(t,l)=>[60+t*680,265-Math.abs(Math.sin(t*Math.PI*(2.5+l%2*.5)))*190]],
 ['a spiral',(t,l)=>{const p=t*Math.PI*(3.4+l%2*.4)+l;const r=140*(1-t)+16;return [400+Math.cos(p+Math.PI)*r*1.5,160+Math.sin(p+Math.PI)*r];}]
];
games.trace=g=>{
 const [tname,fn]=TRAILS[g.round];
 // sample the trail by arc length so points are evenly spaced however the curve bends
 const dense=Array.from({length:801},(_,i)=>fn(i/800,g.level)),cum=[0];
 for(let i=1;i<dense.length;i++)cum.push(cum[i-1]+Math.hypot(dense[i][0]-dense[i-1][0],dense[i][1]-dense[i-1][1]));
 const N=Math.max(60,Math.min(160,Math.round(cum[800]/10))),pts=[];
 for(let i=0,j=0;i<=N;i++){const want=cum[800]*i/N;while(j<800&&cum[j+1]<want)j++;const k=Math.min(800,j+1),f=cum[k]>cum[j]?(want-cum[j])/(cum[k]-cum[j]):0;pts.push([dense[j][0]+(dense[k][0]-dense[j][0])*f,dense[j][1]+(dense[k][1]-dense[j][1])*f]);}
 const d='M'+pts.map(p=>p.map(v=>v.toFixed(1)).join(' ')).join('L');
 g.say(`Follow ${tname}! Drag your finger along the dots.`);
 const wrap=el('div','trace-box');wrap.style.setProperty('--ar',`${TW}/${TH}`);
 wrap.innerHTML=`<svg viewBox="0 0 ${TW} ${TH}" aria-label="Trail to trace"><defs><linearGradient id="rb${g.round}" x1="0" x2="1"><stop offset="0" stop-color="#ff6b6b"/><stop offset=".25" stop-color="#ffb347"/><stop offset=".5" stop-color="#ffe066"/><stop offset=".75" stop-color="#6bcb77"/><stop offset="1" stop-color="#4d96ff"/></linearGradient></defs><path class="t-track" d="${d}"/><path class="t-guide" d="${d}"/><path class="t-done" id="tdone" d="${d}" stroke="url(#rb${g.round})"/></svg>`;
 g.play.append(wrap);
 const svg=wrap.querySelector('svg'),done=wrap.querySelector('#tdone');
 const len=done.getTotalLength();done.style.strokeDasharray=`0 ${len}`;
 const nStars=g.easy?4:6,starAt=Array.from({length:nStars},(_,i)=>Math.round((i+1)*N/(nStars+1)));
 const starEls=starAt.map(i=>{const s=el('span','t-star','⭐');s.style.left=pts[i][0]/TW*100+'%';s.style.top=pts[i][1]/TH*100+'%';wrap.append(s);return s;});
 const flag=el('span','t-flag','🏁');flag.style.left=pts[N][0]/TW*100+'%';flag.style.top=pts[N][1]/TH*100+'%';wrap.append(flag);
 const dino=D_dino(SPECIES_BY_LEVEL[(g.level+g.round)%5],{state:'idle',size:84});
 const runner=el('div','runner');runner.append(dino);wrap.append(runner);
 const place=i=>{runner.style.left=pts[i][0]/TW*100+'%';runner.style.top=pts[i][1]/TH*100+'%';};
 const counter=el('div','want','⭐ 0');counter.id='tstars';g.play.append(counter);
 let prog=0,down=false,got=0,calm=0,finished=false;
 place(0);
 const toPt=e=>{const r=svg.getBoundingClientRect();return [(e.clientX-r.left)*TW/r.width,(e.clientY-r.top)*TH/r.height];};
 const tol=g.easy?62:50;
 const advance=p=>{
  let best=-1,bd=1e9;
  for(let j=prog;j<=Math.min(N,prog+14);j++){const dd=Math.hypot(p[0]-pts[j][0],p[1]-pts[j][1]);if(dd<bd){bd=dd;best=j;}}
  if(best<0||bd>tol)return false;
  if(best>prog){prog=best;render();return true;}
  return true;
 };
 const render=()=>{
  done.style.strokeDasharray=`${len*prog/N} ${len}`;place(prog);
  safe2(()=>window.DUFX.dinoState(dino,'run'));clearTimeout(render.t);render.t=setTimeout(()=>safe2(()=>window.DUFX.dinoState(dino,prog>=N?'happy':'idle')),350);
  starAt.forEach((si,k)=>{if(prog>=si&&!starEls[k].classList.contains('got')){starEls[k].classList.add('got');got++;counter.textContent=`⭐ ${got}`;E.sfx('star');E.step(k,.2);E.burstAt(starEls[k],{kind:'stars',n:8});E.floatText(centreAt(starEls[k]).x,centreAt(starEls[k]).y-10,'+1');}});
  if(prog>=N-1&&!finished){
   finished=true;down=false;
   g.right(runner,{kind:'confetti',n:24,text:false});E.sfx('sparkle');safe2(()=>window.DUFX.dinoState(dino,'happy'));flag.classList.add('wave');
   if(got===nStars)g.later(()=>g.bonus(runner,'All the stars!'),300);
   g.win({delay:got===nStars?2300:1800});
  }
 };
 const centreAt=e=>{const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};};
 svg.onpointerdown=e=>{
  if(finished)return;e.preventDefault();
  const p=toPt(e);
  if(Math.hypot(p[0]-pts[prog][0],p[1]-pts[prog][1])>110){g.note(prog?'Put your finger back on the dinosaur to carry on!':'Start with your finger on the dinosaur!');g.speak('Start at the dinosaur.');E.animate(runner,[{transform:'translate(-50%,-90%) scale(1)'},{transform:'translate(-50%,-90%) scale(1.2)'},{transform:'translate(-50%,-90%) scale(1)'}],{duration:400});return;}
  down=true;try{svg.setPointerCapture(e.pointerId);}catch{}advance(p);
 };
 svg.onpointermove=e=>{
  if(!down||finished)return;
  const p=toPt(e);
  if(!advance(p)){
   // wandered away: gently pause, never penalise
   if(++calm%25===1){g.note('Come back to the dots. The dinosaur is waiting!');}
  }else calm=0;
 };
 svg.onpointerup=svg.onpointercancel=()=>{down=false;};
 const reset=el('button','pill','↻ Start the trail again');reset.onclick=()=>{if(finished)return;prog=0;got=0;counter.textContent='⭐ 0';starEls.forEach(s=>s.classList.remove('got'));render();E.sfx('whoosh');};
 g.play.append(reset);
 g.onAssist(()=>{E.burst(...(()=>{const c=centreAt(runner);return [c.x,c.y,{kind:'sparkle',n:12,power:.5}];})());});
};
//__NEXT__
