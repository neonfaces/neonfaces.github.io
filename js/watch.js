/* One watch on the page: a photographed case with a running face on its screen. */
import {load, draw, state} from './face.js';
import PICS from './pictures.js';

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* one clock for all watches; it stops when no running watch is in view */
const live = new Set(); let raf = 0;
const runs = s => s.vis && s.cur && s.every < 1e8;
function tick(t) {
  raf = 0; let more = false;
  for (const s of live) if (runs(s)) { more = true; if (t - s.at >= Math.max(s.every, calm ? 1000 : 0)) { s.at = t; try { s.paint(); } catch (e) { console.warn(e); } } }
  if (more) wake();
}
const wake = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(tick); };
document.addEventListener('visibilitychange', wake);
const seen = new IntersectionObserver(es => { for (const e of es) if (e.target.nfScreen) e.target.nfScreen.vis = e.isIntersecting; wake(); }, {rootMargin: '80px'});

/** The round screen. host: an element with class "screen". Shows one face, wipes to a new theme, slides to a new face. */
export class Screen {
  constructor(host, {every = 66, px} = {}) {
    Object.assign(this, {host, every, px, vis: false, at: 0, opts: {}, ambient: false, time: null, n: 0, dx: 0});
    this.a = document.createElement('canvas'); this.b = document.createElement('canvas'); this.b.hidden = true;
    for (const c of [this.a, this.b]) { c.className = 'face'; c.setAttribute('aria-hidden', 'true'); }
    host.append(this.a, this.b); host.nfScreen = this; seen.observe(host); live.add(this);
  }
  put(c, F, s) {
    const w = this.host.clientWidth || 200, px = this.px || Math.min(900, Math.round(w * Math.min(devicePixelRatio || 1, 2)));
    if (c.width !== px) c.width = c.height = px;
    draw(c, {...F, opts: {...F.opts, ...this.opts}}, s);
  }
  paint() {
    if (!this.cur) return; const s = state(this.time ?? new Date(), {ambient: this.ambient});
    this.put(this.a, this.cur, s); if (this.next) this.put(this.b, this.next, s);
  }
  /* end a running change on its new face; the second canvas gives its memory back */
  settle() {
    const run = this.anim; this.anim = null;
    if (this.next) { this.cur = this.next; this.next = null; this.paint(); }
    this.b.hidden = true; this.b.width = this.b.height = 0; run?.forEach(x => x.cancel());
  }
  /** how: 'cut', 'wipe' (a circle from at=[x%, y%]) or 'slide' (dir 1 or -1), like on the watch */
  async show(face, k = 0, how = 'cut', arg) {
    const n = ++this.n, F = await load(face, k); if (n !== this.n) return false;
    if (this.anim) this.settle();
    const dx = this.dx; this.dx = 0;
    if (!this.cur || how === 'cut' || calm || !this.vis) { this.cur = F; this.a.style.transform = ''; this.host.classList.add('on'); this.paint(); wake(); return true; }
    this.next = F; this.b.hidden = false; this.paint();
    const o = {duration: how === 'slide' ? 420 : 620, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'both'}; let run;
    if (how === 'slide') run = [this.a.animate([{transform: `translateX(${dx}px)`}, {transform: `translateX(${-100 * arg}%)`}], o), this.b.animate([{transform: `translateX(calc(${100 * arg}% + ${dx}px))`}, {transform: 'none'}], o)];
    else { const [x, y] = arg || [50, 50]; run = [this.b.animate([{clipPath: `circle(0% at ${x}% ${y}%)`}, {clipPath: `circle(150% at ${x}% ${y}%)`}], o)]; }
    this.anim = run; this.a.style.transform = '';
    try { await run.at(-1).finished; } catch { return false; }
    if (this.anim === run) this.settle();
    return n === this.n;
  }
  aod(on) { this.ambient = on; this.host.classList.toggle('aod', on); this.paint(); }
}

/** Put the screen of a picture in the right place: p = [centre x %, centre y %, radius in % of the width]. */
export function seat(screen, p) { const r = (p[2] + p[3]) / 2 * .975; screen.style.left = p[0] - r + '%'; screen.style.top = p[1] + '%'; screen.style.width = 2 * r + '%'; }

/** Change the case of a .watch element: black, steel or rose. */
export function dress(el, kind) {
  const p = PICS.watch[kind], im = el.querySelector('.case'); im.src = new URL(`../assets/img/watch/${kind}.webp`, import.meta.url).href;
  if (globalThis.NF_FILES) im.src = NF_FILES[`watch/${kind}.webp`];
  im.width = p.w; im.height = p.h; el.style.aspectRatio = p.w + '/' + p.h; seat(el.querySelector('.screen'), p.s); el.dataset.kind = kind;
}

/** The watch leans toward the pointer, and the light on the glass moves with it. */
export function tilt(el, area = el) {
  if (calm) return; let tx = 0, ty = 0, x = 0, y = 0, run = false;
  const step = () => { x += (tx - x) * .12; y += (ty - y) * .12; el.style.setProperty('--rx', (-y * 11).toFixed(2) + 'deg'); el.style.setProperty('--ry', (x * 15).toFixed(2) + 'deg'); el.style.setProperty('--gx', (50 + x * 60).toFixed(1) + '%'); el.style.setProperty('--gy', (25 + y * 50).toFixed(1) + '%');
    if (Math.abs(tx - x) + Math.abs(ty - y) > .002) requestAnimationFrame(step); else run = false; };
  const aim = (a, b) => { tx = Math.max(-1, Math.min(1, a)); ty = Math.max(-1, Math.min(1, b)); if (!run) { run = true; requestAnimationFrame(step); } };
  area.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = el.getBoundingClientRect(); aim((e.clientX - r.x - r.width / 2) / innerWidth * 1.9, (e.clientY - r.y - r.height / 2) / innerHeight * 1.9); });
  area.addEventListener('pointerleave', () => aim(0, 0));
  if (typeof DeviceOrientationEvent !== 'undefined' && !DeviceOrientationEvent.requestPermission && matchMedia('(pointer:coarse)').matches)
    addEventListener('deviceorientation', e => { if (e.gamma != null && el.querySelector('.screen').nfScreen?.vis) aim(e.gamma / 28, (e.beta - 45) / 32); });
}

/** Swipe left and right on the screen changes the face. Up and down stays scrolling. */
export function swipe(screen, go) {
  const h = screen.host; let x0 = null, y0, id, drag = false;
  const back = () => { screen.dx = 0; screen.a.style.transform = ''; };
  h.addEventListener('pointerdown', e => { if (e.button || x0 != null) return; x0 = e.clientX; y0 = e.clientY; id = e.pointerId; drag = false; });
  h.addEventListener('pointermove', e => {
    if (x0 == null || e.pointerId !== id) return; const d = e.clientX - x0, v = Math.abs(e.clientY - y0);
    if (!drag) {
      if (v > 8 && v > Math.abs(d)) { x0 = null; return; }
      if (Math.abs(d) < 7) return;
      drag = true; h.classList.add('drag'); try { h.setPointerCapture(id); } catch { /* the finger is already gone */ }
    }
    screen.dx = d; screen.a.style.transform = `translateX(${d}px)`;
  });
  const end = e => {
    if (x0 == null || e.pointerId !== id) return; const d = drag ? e.clientX - x0 : 0; x0 = null; h.classList.remove('drag'); if (!drag) return;
    if (e.type === 'pointerup' && Math.abs(d) > h.clientWidth * .18) Promise.resolve(go(d < 0 ? 1 : -1)).catch(() => {}).then(() => { if (screen.dx && x0 == null) back(); });
    else { if (!calm) screen.a.animate([{transform: `translateX(${screen.dx}px)`}, {transform: 'none'}], {duration: 240, easing: 'ease-out'}); back(); }
  };
  h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end); addEventListener('pointerup', e => { if (!drag && e.pointerId === id) x0 = null; });
}
