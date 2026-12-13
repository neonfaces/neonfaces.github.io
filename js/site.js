import PICS from './pictures.js';
import INKS from './colors.js';
import {load as fetchFace} from './face.js';
import {Screen, calm, dress, tilt, swipe} from './watch.js';

const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];

/* what the page already says about every face: name, line, price, tester link */
const info = {};
for (const c of $$('.card[data-face]')) {
  const facts = $('.facts', c).textContent;
  info[c.dataset.face] = {name: $('h4', c).textContent, hook: $('.hook', c).textContent, price: $('.price', c)?.textContent || '',
    link: $('a.btn', c)?.href || null, kind: /\d colors/.test(facts) ? 'Color' : /styles/.test(facts) ? 'Style' : 'Color theme'};
}
const ALL = $$('.card[data-face]').map(c => c.dataset.face);
const ink = (f, k) => INKS[f].find(r => r[0] === k);
const warm = (f, k) => fetchFace(f, k).catch(() => {});          /* get a face ready before it is needed */

/* ---------- opening ---------- */
{
  const el = $('#hero-watch'), hero = $('#hero'), label = $('.now .label'), S = new Screen($('.screen', el), {every: 33});
  const LIST = [['nightdrive', 0], ['neonbay', 0], ['inksunset', 0], ['keysbridge', 0], ['glades', 0], ['popflash', 0], ['sunsetgems', 0], ['rideordie', 0], ['sunset86', 0], ['glowtubes', 0]];
  const pos = j => (j + LIST.length) % LIST.length;
  let i = 0, timer;
  const name = () => { const [f, k] = LIST[i]; label.textContent = info[f].name; hero.style.setProperty('--c', ink(f, k)[2]); };
  const go = d => {
    const was = i, to = i = pos(i + d); name(); warm(...LIST[pos(i + d)]);
    return S.show(...LIST[i], 'slide', d).catch(() => { if (i === to) { i = was; name(); } return false; });
  };
  const awake = () => { clearTimeout(timer); timer = 0; if (S.ambient) S.aod(false); };
  hero.style.setProperty('--c', ink(...LIST[0])[2]);
  S.ambient = !calm;                                   /* the watch wakes up: always-on first, then in color */
  S.show(...LIST[0]).then(() => {
    timer = setTimeout(() => { S.host.classList.add('wake'); awake(); }, calm ? 0 : 1000);
    warm(...LIST[1]); warm(...LIST[pos(-1)]);
  }).catch(() => {});
  hero.addEventListener('click', e => {
    const b = e.target.closest('[data-do]'); if (!b) return;
    if (timer) awake(); if (b.dataset.do === 'aod') { S.aod(!S.ambient); b.setAttribute('aria-pressed', S.ambient); } else go(b.dataset.do === 'prev' ? -1 : 1);
  });
  swipe(S, go); tilt(el, hero); water($('.water', hero), $('.back img', hero));
}

/* the light on the water moves; the stone in front of it stays still */
function water(cv, im) {
  if (calm) { cv.remove(); return; }
  const FROM = .505, TO = .676, g = cv.getContext('2d'); let vis = true, raf = 0, t0 = 0, put = null;           /* the water's rows in the picture */
  const fit = () => {
    const w = im.clientWidth, h = im.clientHeight; if (!im.naturalWidth || !w) return;
    const z = Math.max(w / im.naturalWidth, h / im.naturalHeight), [px, py] = getComputedStyle(im).objectPosition.split(' ').map(v => parseFloat(v) / 100);
    const x = (w - im.naturalWidth * z) * px, y = (h - im.naturalHeight * z) * py, top = y + FROM * im.naturalHeight * z, tall = (TO - FROM) * im.naturalHeight * z;
    cv.style.top = top + 'px'; cv.style.height = tall + 'px'; cv.width = Math.round(w / 1.5); cv.height = Math.round(tall / 1.5); put = {x: Math.max(0, -x / z), w: Math.min(im.naturalWidth, w / z)}; wake();
  };
  const frame = t => {
    raf = 0; if (!vis || !put || !cv.offsetParent) return; wake(); if (t - t0 < 40) return; t0 = t;
    const H = cv.height, sy = FROM * im.naturalHeight, sh = (TO - FROM) * im.naturalHeight, step = 2;
    for (let y = 0; y < H; y += step) {
      const d = y / H, dx = Math.sin(y * (.62 - d * .36) + t * .0022) * (.6 + d * 5) + Math.sin(y * .13 - t * .0013) * d * 4;
      g.drawImage(im, put.x, sy + sh * d, put.w, Math.min(sh * step / H, sh * (1 - d)), -dx / 1.5 - 8, y, cv.width + 16, step);
    }
  };
  const wake = () => { if (!raf && vis && !document.hidden) raf = requestAnimationFrame(frame); };
  new IntersectionObserver(e => { vis = e.at(-1).isIntersecting; wake(); }).observe(im);
  document.addEventListener('visibilitychange', wake);
  im.decode().then(() => { fit(); addEventListener('resize', fit); im.addEventListener('load', fit); }).catch(() => cv.remove());
}

/* ---------- try it on ---------- */
const Try = (() => {
  const root = $('#try'), el = $('#try-watch'), S = new Screen($('.screen', el), {every: 33});
  const rail = $('.rail', root), pens = $('.box12', root), extra = $('.extra', root), aodB = $('#try-aod'), penOut = $('#pen-name', root);
  const MORE = {
    neonbay: [['Time font', 'timefont', ['Segment', 'Tube', 'Double', 'Sunset', 'Arcade']], ['Background', 'background', ['Sunset', 'Black']]],
    glowtubes: [['Background', 'backdrop', ['Dark', 'Night City', 'Sunset', 'Workshop']]]};
  let face, k, on = null;

  for (const f of ALL) {
    const b = document.createElement('button'), im = document.createElement('img'), t = document.createElement('span');
    b.type = 'button'; b.dataset.face = f; im.alt = ''; im.width = im.height = 64; im.loading = 'lazy'; im.src = $(`.card[data-face="${f}"] .still`).getAttribute('src'); t.textContent = info[f].name;
    b.append(im, t); rail.append(b);
  }
  const title = () => { penOut.textContent = ink(face, k)[1]; };
  function drawPens() {
    pens.replaceChildren(...INKS[face].map(r => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pen'; b.dataset.k = r[0];
      b.style.setProperty('--a', r[2]); b.style.setProperty('--b', r[3]); b.setAttribute('aria-label', r[1]);
      for (const e of ['pointerenter', 'focus']) b.addEventListener(e, () => { penOut.textContent = r[1]; });
      for (const e of ['pointerleave', 'blur']) b.addEventListener(e, title);
      return b;
    }));
    root.style.setProperty('--n', INKS[face].length);
  }
  function group([name, key, list]) {
    const f = document.createElement('fieldset'); f.className = 'cases';
    f.innerHTML = `<legend>${name}</legend>` + list.map((n, i) => `<label><input type="radio" name="${key}" value="${i}"${i ? '' : ' checked'}><span>${n}</span></label>`).join('');
    f.addEventListener('change', e => { S.opts[key] = +e.target.value; S.paint(); });
    return f;
  }
  function mark() {
    for (const b of rail.children) b.setAttribute('aria-pressed', b.dataset.face === face);
    for (const b of pens.children) b.setAttribute('aria-pressed', +b.dataset.k === k);
    const on = pens.querySelector('[aria-pressed=true]'); if (on && pens.scrollWidth > pens.clientWidth) pens.scrollTo({left: on.offsetLeft - pens.clientWidth / 2, behavior: calm ? 'auto' : 'smooth'});
    const r = ink(face, k); root.style.setProperty('--c', r[2]); root.style.setProperty('--c2', r[3]); title();
  }
  function put(f, n = 0, how = 'slide', arg = 1, opts) {
    const fresh = f !== face; face = f; k = n;
    if (fresh) {
      const d = info[f], p = $('#try-price'), a = $('#try-link'), b = [...rail.children].find(x => x.dataset.face === f);
      $('#try-name').textContent = d.name; $('#try-hook').textContent = d.hook; $('#pen-kind').textContent = d.kind;
      p.textContent = d.price; p.hidden = !d.price; p.classList.toggle('free', d.price === 'Free');
      a.href = d.link || '#faq'; a.textContent = d.link ? 'Become a tester' : 'Coming soon'; a.classList.toggle('quiet', !d.link);
      drawPens(); S.opts = {}; extra.replaceChildren(...(MORE[f] || []).map(group));
      rail.scrollTo({left: b.offsetLeft - rail.clientWidth / 2 + b.offsetWidth / 2, behavior: calm ? 'auto' : 'smooth'});
    }
    for (const [key, v] of Object.entries(opts || {})) { S.opts[key] = v; const i = $(`input[name="${key}"][value="${v}"]`, extra); if (i) i.checked = true; }
    mark();
    return S.show(f, n, how, arg).then(ok => { if (ok) on = [f, n]; return ok; }, () => { if (face === f && k === n && on && on.join() !== [f, n].join()) put(...on, 'cut'); return false; });
  }
  const step = d => put(ALL[(ALL.indexOf(face) + d + ALL.length) % ALL.length], 0, 'slide', d);
  const aod = on => { S.aod(on); for (const b of [aodB, $('.key.k2', el)]) b.setAttribute('aria-pressed', on); };

  rail.addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.face !== face) put(b.dataset.face, 0, 'slide', ALL.indexOf(b.dataset.face) > ALL.indexOf(face) ? 1 : -1); });
  pens.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; aod(false);
    const r = S.host.getBoundingClientRect(), x = e.clientX ? (e.clientX - r.x) / r.width * 100 : 50;
    put(face, +b.dataset.k, 'wipe', [Math.max(0, Math.min(100, x)), 92]);
  });
  root.addEventListener('keydown', e => {
    const list = e.target.closest('.rail, .box12'); if (!list || !/^Arrow(Left|Right)$/.test(e.key)) return;
    e.preventDefault(); const all = [...list.children], i = all.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : -1); all[(i + all.length) % all.length].focus();
  });
  root.addEventListener('click', e => { const b = e.target.closest('[data-step]'); if (b) step(+b.dataset.step); });
  aodB.addEventListener('click', () => aod(!S.ambient));
  el.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) b.dataset.do === 'aod' ? aod(!S.ambient) : step(1); });
  root.addEventListener('change', e => {
    if (e.target.name !== 'case') return;
    if (!calm) el.animate([{opacity: .35, scale: .97}, {opacity: 1, scale: 1}], {duration: 320, easing: 'ease-out'});
    dress(el, e.target.value);
  });
  swipe(S, step); tilt(el, root);
  new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); if (!face) put('neonbay', 0, 'cut'); } }, {rootMargin: '900px'}).observe(root);
  const show = (f, n = 0, opts, dark = false) => { aod(dark); put(f, n, 'cut', 1, opts); root.scrollIntoView({behavior: calm ? 'auto' : 'smooth', block: 'start'}); $('#try-name').focus({preventScroll: true}); };
  return {put, show, aod};
})();

/* ---------- a day in the bay: scrolling moves the clock ---------- */
{
  const sec = $('#day'), pin = $('.pin', sec), stops = $$('.stop', sec), sky = $('.sky', sec), N = stops.length;
  const min = stops.map(s => +s.dataset.min), links = stops.map(s => $('.poster', s)), shots = stops.map(s => new Screen($('.screen', s), {every: 1e9, px: 420}));
  /* sky through the day: minute, top, middle, horizon, sea */
  const SKY = [[390, '2b2f78', 'c56fb0', 'ffb08a', '3a3a86'], [545, '2f6fc0', '7fb9e6', 'ffd9b8', '2b7f9e'], [735, '0f62c4', '3fa3ea', 'a9e4f7', '0f7f9c'],
    [900, '1263bd', '4aa7e2', 'bfe9ef', '10798f'], [1030, '2a58b0', '8f9ee0', 'ffcfa8', '2d6a92'], [1145, '3b2f92', 'd0568f', 'ffa24a', '5a2a74'],
    [1190, '2e1f86', 'd02f8c', 'ff7a35', '46206c'], [1225, '24106a', 'a4148c', 'ff4f6a', '33135c'], [1320, '140a46', '45127a', 'b0268c', '1c0c44'],
    [1425, '0a0630', '1f0c56', '4a1478', '10082e'], [1530, '05060f', '08221f', '0f4038', '040d0e']]
    .map(r => [r[0], ...r.slice(1).map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)))]);
  const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t))})`, lim = (v, a, b) => Math.min(b, Math.max(a, v));
  const big = $('.time', sec), who = $('.who', sec), tryB = $('[data-do="tryday"]', sec), what = $('.what', sec);
  let p = 0, goal = 0, on = -1, raf = 0, vis = false, shown = '';
  const ticks = stops.map((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', $('.hour', s).textContent + ', ' + info[s.dataset.face].name); b.addEventListener('click', () => to(i)); $('.ticks', sec).append(b); return b; });
  const to = i => scrollTo({top: sec.offsetTop - 60 + (sec.offsetHeight - pin.offsetHeight) * i / (N - 1), behavior: 'smooth'});
  const ease = t => { const i = Math.floor(t), u = lim((t - i - .22) / .56, 0, 1); return i + u * u * (3 - 2 * u); };      /* rest on every poster */
  const when = q => { const i = Math.min(N - 2, Math.floor(q)); return min[i] + (min[i + 1] - min[i]) * (q - i); };

  function paint() {
    const q = ease(lim(p, 0, N - 1)), m = when(q), d = new Date();
    d.setHours(0, Math.floor(m), Math.floor(m % 1 * 60), 0);
    stops.forEach((s, i) => {
      const x = i - q, a = Math.abs(x), near = a < 2.6; s.style.visibility = near ? '' : 'hidden'; if (!near) { if (!shots[i].cur) shots[i].asked = false; return; }
      s.style.setProperty('--x', x.toFixed(3)); s.style.setProperty('--a', a.toFixed(3)); s.style.opacity = x < -1.15 ? lim((x + 1.75) / .6, 0, 1).toFixed(3) : ''; s.style.zIndex = 20 - Math.round(a * 4); s.classList.toggle('front', a < .5);
      const S = shots[i]; S.time = d;
      if (S.cur) S.paint(); else if (!S.asked) { S.asked = true; S.show(s.dataset.face).catch(() => {}); }
    });
    const j = lim(SKY.findIndex(r => r[0] > m), 1, SKY.length - 1), A = SKY[j - 1], B = SKY[j], t = lim((m - A[0]) / (B[0] - A[0]), 0, 1);
    'tmhs'.split('').forEach((v, n) => sky.style.setProperty('--' + v, mix(A[n + 1], B[n + 1], t)));
    const day = (m - 375) / 857, moon = (m - 1260) / 420;
    sky.style.setProperty('--sunx', (40 + day * 17).toFixed(2) + '%'); sky.style.setProperty('--suny', (68 - Math.sin(lim(day, -.15, 1.15) * Math.PI) * 42).toFixed(2) + '%');
    sky.style.setProperty('--night', lim((m - 1215) / 90, 0, 1).toFixed(3));
    sky.style.setProperty('--moonx', (41 + moon * 12).toFixed(2) + '%'); sky.style.setProperty('--moony', (40 - Math.sin(lim(moon, 0, 1) * Math.PI * .8) * 25).toFixed(2) + '%');
    const h = Math.floor(m / 60) % 24, tx = `${h % 12 || 12}:${String(Math.floor(m % 60)).padStart(2, '0')}<small>${h > 11 ? 'PM' : 'AM'}</small>`;
    if (tx !== shown) big.innerHTML = shown = tx;
    const c = Math.round(q);
    if (c !== on) {
      on = c; const f = stops[c].dataset.face; who.textContent = info[f].name; what.textContent = info[f].hook; sec.style.setProperty('--c', ink(f, 0)[2]); tryB.setAttribute('aria-label', 'Try it on: ' + info[f].name);
      ticks.forEach((b, i) => b.setAttribute('aria-current', i === c)); links.forEach((a, i) => { a.tabIndex = i === c ? 0 : -1; });
      for (const e of [who, what]) e.animate([{opacity: 0, transform: 'translateY(8px)'}, {opacity: 1, transform: 'none'}], {duration: 260, easing: 'ease-out'});
    }
  }
  const run = () => {
    raf = 0; const r = sec.getBoundingClientRect(); goal = lim(-(r.top - 60) / (sec.offsetHeight - pin.offsetHeight), 0, 1) * (N - 1);
    p += (goal - p) * .16; if (Math.abs(goal - p) < .0012) p = goal;
    paint(); if (p !== goal && vis) raf = requestAnimationFrame(run);
  };
  const wake = () => { if (!raf && vis) raf = requestAnimationFrame(run); };
  if (!calm) {
    sec.classList.add('pinned'); sec.style.setProperty('--n', N);
    new IntersectionObserver(e => { vis = e.at(-1).isIntersecting; wake(); }, {rootMargin: '200px'}).observe(sec);
    addEventListener('scroll', wake, {passive: true}); addEventListener('resize', wake);
    links.forEach((a, i) => a.addEventListener('click', e => { if (i !== on) { e.preventDefault(); e.stopPropagation(); to(i); } }));
  } else {
    stops.forEach((s, i) => { const d = new Date(); d.setHours(0, min[i], 20, 0); shots[i].time = d;
      new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); shots[i].show(s.dataset.face).catch(() => {}); } }, {rootMargin: '300px'}).observe(s); });
  }
  tryB.addEventListener('click', () => Try.show(stops[Math.max(0, on)].dataset.face));
}
document.addEventListener('click', e => { const a = e.target.closest('[data-try]'); if (a) { e.preventDefault(); Try.show(a.dataset.try); } });

/* ---------- cards ---------- */
const hover = matchMedia('(hover:hover) and (pointer:fine)').matches;
for (const c of $$('.card[data-face]')) {
  const f = c.dataset.face, host = $('.screen', c), S = new Screen(host, {every: 100}); let k = 0;
  if ($('.scene', c)) new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); S.show(f, k).catch(() => {}); } }, {rootMargin: '200px'}).observe(host);
  else if (hover) { let t; c.addEventListener('pointerenter', () => { t = setTimeout(() => { if (!S.cur) S.show(f, k).catch(() => {}); }, 120); }); c.addEventListener('pointerleave', () => clearTimeout(t)); }
  for (const im of $$('.mini img', c)) {
    const n = +im.dataset.k, b = document.createElement('button'); b.type = 'button'; b.title = ink(f, n)[1]; b.setAttribute('aria-label', ink(f, n)[1]); b.setAttribute('aria-pressed', 'false');
    im.replaceWith(b); b.append(im);
    b.addEventListener('click', async () => {
      const on = k !== n; k = on ? n : 0; for (const o of $$('.mini button', c)) o.setAttribute('aria-pressed', on && o === b);
      c.style.setProperty('--c', ink(f, k)[2]); const want = k;
      if (!S.cur && !await S.show(f, 0).catch(() => false)) return;
      if (k === want) S.show(f, k, 'wipe', [50, 100]).catch(() => {});
    });
  }
  const a = $('.looklink', c); a.firstChild.textContent = 'Try it on'; a.href = '#try';
  a.addEventListener('click', e => { e.preventDefault(); Try.show(f, k); });
  $('.dial, .scene', c).addEventListener('click', () => Try.show(f, k));
  if (hover && !calm) {
    c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', ((e.clientX - r.x) / r.width - .5).toFixed(3)); c.style.setProperty('--my', ((e.clientY - r.y) / r.height - .5).toFixed(3)); });
    c.addEventListener('pointerleave', () => { c.style.setProperty('--mx', 0); c.style.setProperty('--my', 0); });
  }
}

/* ---------- every look: folded; a picture puts that look on the watch ---------- */
{
  const d = $('#looks details'); if (!location.hash.startsWith('#look')) d.open = false;
  addEventListener('hashchange', () => { if (location.hash.startsWith('#look')) { d.open = true; $(location.hash)?.scrollIntoView(); } });
  for (const im of $$('.strip img', d)) {
    const m = im.getAttribute('src').match(/(\w+)-([tcsfb]|aod)(\d*)\.webp$/); if (!m) continue;
    const li = im.parentNode, b = document.createElement('button'); b.type = 'button'; b.append(...li.childNodes); li.append(b);
    const [, f, l, n] = m, opts = l === 'f' ? {timefont: +n} : l === 'b' ? {[f === 'neonbay' ? 'background' : 'backdrop']: +n} : undefined;
    b.addEventListener('click', () => { Try.show(f, 'tcs'.includes(l) ? +n : 0, opts, l === 'aod'); });
  }
}

/* ---------- testers: three watches take turns with the newest faces ---------- */
{
  const all = $$('[data-cycle]').map(h => ({S: new Screen(h, {every: 66}), f: h.dataset.cycle.split(' ')})); let t, i = 0;
  if (all.length) new IntersectionObserver(e => {
    clearInterval(t); if (!e.at(-1).isIntersecting) return;
    for (const w of all) if (!w.S.cur) { w.S.show(w.f[0]).catch(() => {}); warm(w.f[1]); }
    if (!calm) t = setInterval(() => { const w = all[i % all.length], n = Math.floor(i / all.length) + 1; i++; w.S.show(w.f[n % w.f.length], 0, 'slide', 1).catch(() => {}); }, 2600);
  }, {threshold: .2}).observe($('.trio'));
}

/* ---------- install: the colors change under the finger ---------- */
{
  const host = $('#wrist'), S = new Screen(host, {every: 100}), seq = [0, 7, 9, 2, 3]; let i = 0, t;
  new IntersectionObserver(e => {
    clearInterval(t); if (!e.at(-1).isIntersecting) return;
    if (!S.cur) S.show('neonbay', 0).catch(() => {});
    if (!calm) t = setInterval(() => S.show('neonbay', seq[i = (i + 1) % seq.length], 'wipe', [72, 92]).catch(() => {}), 2400);
  }, {threshold: .25}).observe(host);
}
