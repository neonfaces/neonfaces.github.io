/* Runs the real Neon Faces watch faces in the browser.
   Data: live/<face>.json + live/<face>-<k>.webp, made from the watch-face files by tools/make_live_faces.py. */
const FNS = {clamp: (v, a, b) => Math.min(Math.max(v, a), b), floor: Math.floor, round: Math.round, sin: Math.sin,
  fract: v => v - Math.floor(v), textLength: s => s == null ? 0 : String(s).length, subText: (s, a, b) => String(s ?? '').slice(a, b)};

/* small expression reader (no eval): numbers, strings, [SOURCES], calls, + - * / comparisons && || ?: */
function compile(src) {
  const tk = src.match(/\[[^\]]+\]|"[^"]*"|\d+\.?\d*|[A-Za-z_]+|&&|\|\||[<>=!]=|[-+*/()<>?:,!]/g); let i = 0;
  const eat = t => tk[i] === t && ++i;
  const bin = (next, ops) => () => { let a = next(); while (ops[tk[i]]) { const f = ops[tk[i++]], l = a, r = next(); a = s => f(l(s), r(s)); } return a; };
  const atom = () => {
    const t = tk[i++];
    if (t === '(') { const e = cond(); eat(')'); return e; }
    if (t === '-') { const e = atom(); return s => -e(s); }
    if (t === '!') { const e = atom(); return s => !e(s); }
    if (t[0] === '[') { const k = t.slice(1, -1); return s => s[k]; }
    if (t[0] === '"') { const v = t.slice(1, -1); return () => v; }
    if (/\d/.test(t)) { const v = +t; return () => v; }
    if (FNS[t]) { const a = []; eat('('); while (!eat(')')) { a.push(cond()); eat(','); } return s => FNS[t](...a.map(f => f(s))); }
    return () => null;
  };
  const mul = bin(atom, {'*': (a, b) => a * b, '/': (a, b) => a / b}), add = bin(mul, {'+': (a, b) => a + b, '-': (a, b) => a - b});
  const cmp = bin(add, {'<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b, '==': (a, b) => a == b, '!=': (a, b) => a != b});
  const and = bin(cmp, {'&&': (a, b) => a && b}), or = bin(and, {'||': (a, b) => a || b});
  function cond() { const c = or(); if (!eat('?')) return c; const a = cond(); eat(':'); const b = cond(); return s => c(s) ? a(s) : b(s); }
  return cond();
}

const RAD = Math.PI / 180, cssColor = c => { c = c.slice(1); return c.length === 8 ? `#${c.slice(2)}${c.slice(0, 2)}` : '#' + c; };
const store = new Map(), data = new Map(), KEEP = 24, base = new URL('../live/', import.meta.url);
const asset = p => (globalThis.NF_FILES?.[p]) || new URL(p, base).href;

async function faceData(face) {
  if (!data.has(face)) data.set(face, (globalThis.NF_JSON?.[face] ? Promise.resolve(globalThis.NF_JSON[face]) : fetch(asset(face + '.json')).then(r => { if (!r.ok) throw Error(face); return r.json(); })).catch(e => { data.delete(face); throw e; }));      /* a failed download can be tried again */
  return data.get(face);
}
/** Load one theme of one face. Resolves to an object for draw(). */
export async function load(face, k = 0) {
  const key = face + k;
  if (!store.has(key)) store.set(key, (async () => {
    const d = await faceData(face), t = d.themes[k], im = new Image();
    im.src = asset(`${face}-${k}.webp`); await im.decode();
    t.ex ??= t.e.map(compile);
    return {face, k, t, im, opts: {...d.opts}, name: t.name};
  })().catch(e => { store.delete(key); throw e; }));
  const p = store.get(key); store.delete(key); store.set(key, p);      /* newest last; only the last few sheets stay in memory */
  while (store.size > KEEP) store.delete(store.keys().next().value);
  return p;
}

/* a rectangle with round corners; Safari before 16.4 has no roundRect */
function box(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  if (r > 0 && c.roundRect) c.roundRect(x, y, w, h, r);
  else if (r > 0) { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  else c.rect(x, y, w, h);
}

const two = n => String(n).padStart(2, '0');
export function state(date, extra = {}) {
  const h = date.getHours(), m = date.getMinutes(), s = date.getSeconds(), ms = date.getMilliseconds(), steps = extra.steps ?? 6420, batt = extra.battery ?? 78;
  return {HOUR_0_23: h, HOUR_1_12: h % 12 || 12, MINUTE: m, SECOND: s, SECOND_MILLISECOND: s + ms / 1000, SECONDS_IN_DAY: h * 3600 + m * 60 + s,
    DAY: date.getDate(), DAY_OF_WEEK: date.getDay() + 1, MONTH: date.getMonth() + 1, AMPM_STATE: +(h > 11), IS_24_HOUR_MODE: +!!extra.h24,
    STEP_COUNT: steps, STEP_PERCENT: steps / 100, BATTERY_PERCENT: batt, UNREAD_NOTIFICATION_COUNT: 0, ambient: !!extra.ambient};
}
const scratch = []; let depth = 0;

/** Draw a loaded face on a canvas (any square size) for a moment made by state(). */
export function draw(cv, F, S) {
  const g = cv.getContext('2d'), {t, im} = F, q = cv.width / 450; S = {...S};
  for (const [k, v] of Object.entries(F.opts)) S['CONFIGURATION.' + k] = v;
  const val = (n, k, d) => { let v = n[k] ?? d; if (n.T && k in n.T) v = t.ex[n.T[k]](S); if (S.ambient && n.V && k in n.V) v = n.V[k]; return v; };
  const pic = (c, i, x, y, w, h) => { const r = t.r[i], a = w / r[6], b = h / r[7]; c.drawImage(im, r[0], r[1], r[2], r[3], x + r[4] * a, y + r[5] * b, r[2] * a, r[3] * b); };
  const glyphs = (c, str, fi, size, al, x, y, w, h) => {
    const f = t.f[fi], L = []; let W = 0;
    for (const ch of str) { const e = f[ch]; if (e) { const z = size / e[2]; L.push([e, z]); W += e[1] * z; } }
    x += al === 'C' ? (w - W) / 2 : al === 'E' ? w - W : 0;
    for (const [e, z] of L) { pic(c, e[0], x, y + (h - size) / 2, e[1] * z, e[2] * z); x += e[1] * z; }
  };
  const clock = n => { const h = S.HOUR_0_23, h24 = n.hf === '2' || n.hf === 'S' && S.IS_24_HOUR_MODE, H = h24 ? h : h % 12 || 12;
    return n.fmt.replace(/hh|h|mm|ss/g, k => k === 'hh' ? two(H) : k === 'h' ? H : k === 'mm' ? two(S.MINUTE) : two(S.SECOND)); };
  const paint = (c, n, p) => {
    if (n.T && 'alpha' in n.T || n.alpha != null) { const a = val(n, 'alpha', 255); if (a <= 0) return; c.globalAlpha *= Math.min(a, 255) / 255; }
    if (p.g) { const [x, y, X, Y] = p.g[0], l = c.createLinearGradient(x, y, X, Y); p.g[1].forEach((k, i) => l.addColorStop(p.g[2][i], cssColor(k))); return l; }
    return cssColor(p.color);
  };
  const shape = (c, n) => {
    c.save(); const p = n.S || n.F, col = paint(c, n, p);
    if (col) {
      c.beginPath();
      if (n.k === 'Arc') { let a = val(n, 'startAngle'), b = val(n, 'endAngle'); if (n.direction) [a, b] = [b, a];
        if (Math.abs(b - a) < .01) { c.restore(); return; }
        c.ellipse(n.centerX, n.centerY, n.width / 2, n.height / 2, 0, (a - 90) * RAD, (Math.min(b, a + 360) - 90) * RAD);
      } else if (n.k === 'Line') { c.moveTo(n.startX, n.startY); c.lineTo(val(n, 'endX'), val(n, 'endY')); }
      else { const w = Math.max(0, val(n, 'width')), r = Math.min(n.cornerRadiusX || 0, w / 2); box(c, val(n, 'x', 0), val(n, 'y', 0), w, n.height, r); }
      if (n.S) { c.strokeStyle = col; c.lineWidth = p.thickness; c.lineCap = (p.cap || 'BUTT').toLowerCase(); c.stroke(); } else { c.fillStyle = col; c.fill(); }
    }
    c.restore();
  };
  const list = (c, L) => { for (const n of L) one(c, n); };
  const one = (c, n) => {
    if (n.k === 'L') return list(c, n.o[S['CONFIGURATION.' + n.id]] || []);
    if (n.k === 'C') { for (const [e, L] of n.o) if (t.ex[e](S)) return list(c, L); return list(c, n.d); }
    const a = val(n, 'alpha', 255); if (!(a > 0)) return;
    c.save(); c.globalAlpha *= Math.min(a, 255) / 255;
    const x = val(n, 'x', 0), y = val(n, 'y', 0), w = val(n, 'w', 0), h = val(n, 'h', 0), ang = val(n, 'angle', 0);
    if (ang) { const px = x + w * (n.pivotX ?? .5), py = y + h * (n.pivotY ?? .5); c.translate(px, py); c.rotate(ang * RAD); c.translate(-px, -py); }
    if (n.k === 'I') pic(c, n.i, x, y, w, h);
    else if (n.k === 'H') {
      const s = n.sweep ? S.SECOND_MILLISECOND : S.SECOND, m = S.MINUTE + s / 60, px = x + w * n.pivotX, py = y + h * n.pivotY;
      c.translate(px, py); c.rotate((n.hand === 'H' ? (S.HOUR_0_23 % 12 + m / 60) * 30 : n.hand === 'M' ? m * 6 : s * 6) * RAD); c.translate(-px, -py); pic(c, n.i, x, y, w, h);
    } else if (n.k === 'W') glyphs(c, clock(n), n.f, n.s, n.al, x, y, w, h);
    else if (n.k === 'T') {
      let i = 0; const v = n.p.map(e => t.ex[e](S)); if (v.some(u => u == null)) { c.restore(); return; }
      const s = n.tx.replace(/%[sd]/g, () => v[i++]);
      if (n.f != null) glyphs(c, s, n.f, n.s, n.al, x, y, w, h);
      else { c.font = `${n.wt} ${n.s}px ${n.fam ? n.fam + ',' : ''}Roboto,system-ui,"Segoe UI",sans-serif`; c.fillStyle = cssColor(n.col); c.textBaseline = 'middle'; c.textAlign = {C: 'center', S: 'left', E: 'right'}[n.al];
        c.fillText(s, n.al === 'C' ? x + w / 2 : n.al === 'E' ? x + w : x, y + h / 2); }
    } else {
      c.translate(x, y);
      if (n.k === 'D') for (const p of n.c) shape(c, p);
      else {
        let keep; if (n.k === 'S') { keep = S; const [tx, r, ti] = n.d || []; S = {...S, 'COMPLICATION.TEXT': tx ?? null, 'COMPLICATION.TITLE': ti ?? 0, 'COMPLICATION.MONOCHROMATIC_IMAGE': 0,
          'COMPLICATION.RANGED_VALUE_VALUE': r?.[0], 'COMPLICATION.RANGED_VALUE_MIN': r?.[1], 'COMPLICATION.RANGED_VALUE_MAX': r?.[2]}; }
        const mask = n.c.find(m => m.mask);
        if (mask) {       /* everything in this group shows only where the mask is */
          const o = scratch[depth] ??= document.createElement('canvas'); o.width = o.height = cv.width; const G = o.getContext('2d'); depth++;
          G.setTransform(c.getTransform()); list(G, n.c.filter(m => m !== mask));
          const o2 = scratch[depth + 4] ??= document.createElement('canvas'); o2.width = o2.height = cv.width; const M = o2.getContext('2d'); M.setTransform(c.getTransform()); one(M, {...mask, mask: 0});
          G.setTransform(1, 0, 0, 1, 0, 0); G.globalCompositeOperation = 'destination-in'; G.drawImage(o2, 0, 0); depth--;
          c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(o, 0, 0);
        } else list(c, n.c);
        if (keep) S = keep;
      }
    }
    c.restore();
  };
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
  g.setTransform(q, 0, 0, q, 0, 0); g.imageSmoothingQuality = 'high'; list(g, t.c);
}
