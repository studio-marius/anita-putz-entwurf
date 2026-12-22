// Menue, haeufige Fragen, Faden und Anruf-Knopf
class Seite {
  constructor() {
    this.el = {}; this.cur = -1; this.main = document.querySelector('main');
    document.querySelectorAll('[data-faden]').forEach(e => { this.el[e.dataset.faden] = e; });
    this.tick = this.tick.bind(this); this.measure = this.measure.bind(this);
    this.mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.kick = () => { this.knopf(); if (!this.raf) this.raf = requestAnimationFrame(this.tick); };
    this.measure();
    new ResizeObserver(this.measure).observe(this.main);
    document.fonts && document.fonts.ready.then(this.measure);
    window.addEventListener('scroll', this.kick, { passive: true });
    window.addEventListener('resize', this.kick);
    this.mq.addEventListener('change', this.kick);
    this.kick();
  }
  setzen(i, d) { ['b' + i, 'f' + i].forEach(k => this.el[k] && this.el[k].setAttribute('d', d)); }
  // call button: shows once the header number is out of view, hides at the closing number or the footer. rings only the first time
  knopf() {
    const h = document.querySelector('.head'), z = document.querySelector('a.fon') || document.querySelector('footer'); if (!h || !z) return;
    const an = h.getBoundingClientRect().bottom < 0 && z.getBoundingClientRect().top > window.innerHeight - 20;
    if (an === !!this.an) return;
    this.an = an; if (an) this.mal = (this.mal || 0) + 1;
    document.querySelector('.ruf').className = 'ruf r1' + (an ? '' : ' warten') + (this.mal > 1 ? ' leise' : '');
  }
  // smooth curve through the anchor points (centripetal Catmull-Rom), one sample about every 7 px
  curve(P) {
    if (P.length < 2) return [];
    const p = [{ x: 2 * P[0].x - P[1].x, y: 2 * P[0].y - P[1].y }, ...P, { x: 2 * P[P.length - 1].x - P[P.length - 2].x, y: 2 * P[P.length - 1].y - P[P.length - 2].y }], out = [];
    const mix = (a, b, ta, tb, t) => { const k = tb - ta || 1e-6; return { x: (a.x * (tb - t) + b.x * (t - ta)) / k, y: (a.y * (tb - t) + b.y * (t - ta)) / k }; };
    for (let i = 1; i < p.length - 2; i++) {
      const [a, b, c, d] = [p[i - 1], p[i], p[i + 1], p[i + 2]], D = (u, v) => Math.sqrt(Math.hypot(u.x - v.x, u.y - v.y)) || 1e-3;
      const t1 = D(a, b), t2 = t1 + D(b, c), t3 = t2 + D(c, d), n = Math.max(4, Math.round(Math.hypot(b.x - c.x, b.y - c.y) / 7));
      for (let s = 0; s < n; s++) {
        const t = t1 + (t2 - t1) * s / n, A1 = mix(a, b, 0, t1, t), A2 = mix(b, c, t1, t2, t), A3 = mix(c, d, t2, t3, t);
        out.push(mix(mix(A1, A2, 0, t2, t), mix(A2, A3, t1, t3, t), t1, t2, t));
      }
    }
    out.push(P[P.length - 1]); return out;
  }
  // take the last corners out of the curve, both ends stay put
  soft(S) {
    let P = S.map(p => ({ x: p.x, y: p.y }));
    for (let k = 0; k < 14; k++) P = P.map((p, i) => i && i < P.length - 1 ? { x: (P[i - 1].x + 2 * p.x + P[i + 1].x) / 4, y: (P[i - 1].y + 2 * p.y + P[i + 1].y) / 4 } : p);
    return P;
  }
  // two strands around one line, both ends meet in the line again
  strand(S, sign) {
    let l = 0; const total = S.reduce((q, p, i) => i ? q + Math.hypot(p.x - S[i - 1].x, p.y - S[i - 1].y) : 0, 0);
    return S.map((p, i) => {
      const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], h = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      if (i) l += Math.hypot(p.x - S[i - 1].x, p.y - S[i - 1].y);
      const r = this.amp * Math.min(1, l / 90, (total - l) / 90) * Math.sin(l / 26) * sign;
      return { x: p.x - (b.y - a.y) / h * r, y: p.y + (b.x - a.x) / h * r };
    });
  }
  measure() {
    const m = this.main; if (!m || !m.offsetWidth) return;
    const o = m.getBoundingClientRect(), k = o.width / m.offsetWidth || 1, small = m.offsetWidth <= 860, L = { 0: [], 1: [], 2: [], 4: [] };
    const pt = e => { const r = e.getBoundingClientRect(); return { x: (r.left - o.left) / k, y: (r.top - o.top) / k }; };
    let nodes = [...m.querySelectorAll('[data-f]')].filter(e => small || !e.hasAttribute('data-m'));
    nodes.forEach(e => L[e.getAttribute('data-f')].push({ ...pt(e), late: e.hasAttribute('data-late'), end: e.hasAttribute('data-end'), knot: e.hasAttribute('data-knot') }));
    const late = L[0].filter(p => p.late), rest = L[0].filter(p => !p.late), cut = rest.findIndex(p => p.end);
    if (cut >= 0) { L[0] = [...rest.slice(0, cut), ...late, ...rest.slice(cut)]; const knot = L[0][L[0].length - 1]; L[1].unshift(knot); L[2].unshift(knot); }
    const hold = S => { if (small) S.forEach(p => { p.x = Math.max(9, Math.min(m.offsetWidth - 14, p.x)); }); return this.soft(S); };
    this.amp = small ? 5 : 7;
    const c = [hold(this.curve(L[0])), hold(this.curve(L[1])), hold(this.curve(L[2])), null, hold(this.curve(L[4]))];
    c[3] = this.strand(c[2], -1); c[2] = this.strand(c[2], 1);
    this.tab = c.map(S => { let l = 0, y = -1e9; return S.map((p, i) => { if (i) l += Math.hypot(p.x - S[i - 1].x, p.y - S[i - 1].y); y = Math.max(y, p.y); return [y, l]; }); });
    const d = S => S.map((p, i) => (i ? 'L' : 'M') + Math.round(p.x * 10) / 10 + ' ' + Math.round(p.y * 10) / 10).join('');
    const clip = [...m.querySelectorAll('[data-over]')].map(e => { const p = pt(e); return 'M' + Math.round(p.x) + ' ' + Math.round(p.y) + 'h' + Math.round(e.offsetWidth) + 'v' + Math.round(e.offsetHeight) + 'h-' + Math.round(e.offsetWidth) + 'z'; }).join('');
    const g = [...c.map(d), clip], key = g.join('|');
    if (key !== this.key) { this.key = key; g.forEach((v, i) => i < 5 ? this.setzen(i, v) : document.querySelector('[data-ausschnitt]').setAttribute('d', v)); }
    this.kick && this.kick();
  }
  tick() {
    this.raf = 0; const m = this.main; if (!m || !this.tab) return;
    const top = m.getBoundingClientRect().top, vh = window.innerHeight, all = this.mq.matches || vh > m.offsetHeight * .7 || document.documentElement.scrollHeight - window.scrollY - vh < 40;
    const goal = all ? m.offsetHeight + 200 : Math.max(vh * .8 - top, 0);
    if (this.cur < 0 || this.mq.matches) this.cur = goal; else this.cur += (goal - this.cur) * .11;
    if (Math.abs(goal - this.cur) < .5) this.cur = goal;
    this.tab.forEach((T, i) => {
      const full = T.length ? T[T.length - 1][1] : 0; let a = 0, b = T.length - 1;
      while (a < b) { const q = (a + b + 1) >> 1; if (T[q][0] <= this.cur) a = q; else b = q - 1; }
      let l = T.length ? T[a][1] : 0; if (T.length && T[0][0] > this.cur) l = 0; else if (a < T.length - 1) { const u = T[a], v = T[a + 1]; l += (v[1] - u[1]) * Math.max(0, Math.min(1, (this.cur - u[0]) / (v[0] - u[0] || 1))); }
      ['b' + i, 'f' + i].forEach(k => { const e = this.el[k]; if (!e) return; if (l >= full - 1) { e.style.strokeDasharray = 'none'; e.style.visibility = ''; } else { e.style.strokeDasharray = l.toFixed(1) + ' ' + (full + 50); e.style.visibility = l < 1 ? 'hidden' : ''; } });
    });
    if (this.cur !== goal) this.kick();
  }
}
new Seite();

const nav = document.getElementById('menue'), knopf = document.querySelector('.only-m');
const menue = offen => { nav.classList.toggle('open', offen); knopf.setAttribute('aria-expanded', offen); };
knopf.addEventListener('click', () => menue(!nav.classList.contains('open')));
nav.addEventListener('click', () => menue(false));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { menue(false); knopf.focus(); } });

// immer nur eine Antwort offen
const fragen = [...document.querySelectorAll('.faq details')];
fragen.forEach(f => f.querySelector('summary').addEventListener('click', () => fragen.forEach(g => { if (g !== f) g.open = false; })));
