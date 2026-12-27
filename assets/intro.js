/* Opening animation for jameszlosnik.github.io/Website. WebGL 2, no libraries.
   Eight pathogens are drawn from sequencing reads; the same reads then become every scene that follows.
   The page's scroll position picks the scene, and a tour plays by itself until the visitor takes over.
   Quick changes: PACE (speed of the tour), COL (pathogen colours), ORG and the caption text in index.html,
   scene(...) and beat(...) in layout() (what each scene shows, and for how long).
   Genome positions for M. tuberculosis, SARS-CoV-2 and influenza PB2 are real; all read data are simulated. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const story = $('story'), stage = $('stage'), cv = $('gl'), ln = $('ov'), lc = ln.getContext('2d'), sky = $('sky'), sc = sky.getContext('2d'), labs = $('labs'), playBtn = $('play'), hint = $('hint'), nav = document.querySelector('nav.top');
const caps = [...story.querySelectorAll('.cap')];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const hex = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16) / 255);
function rng(a){ return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- the eight pathogens (8 = the CPO's plasmid, 9 = grey background reads) ----------
const SARS = 0, MEAS = 1, MPOX = 2, FLU = 3, CPO = 4, MRSA = 5, CDIF = 6, TB = 7, PLAS = 8, SEA = 9;
const COL = ['#FF7A6B', '#B49BFF', '#FF9F43', '#3FD0C9', '#7EDC8A', '#FF6FB5', '#5AA9FF', '#E9C98F', '#7EDC8A', '#8FA9B5'];
const ORG = [
  { n: 'SARS-CoV-2',  g: 'RNA strand · 30 kb', q: 'Which lineage?', a: 'Omicron' },
  { n: 'Measles',     g: 'RNA strand · 16 kb', q: 'Which genotype?', a: 'D8' },
  { n: 'Mpox',        g: 'DNA, closed ends · 197 kb', q: 'Which clade?', a: 'Clade IIb' },
  { n: 'Influenza A', g: 'Eight RNA segments · 13.6 kb', q: 'Which subtype and clade?', a: 'H5N1 · 2.3.4.4b' },
  { n: 'CPO',         g: 'Circular DNA and plasmid · 5.3 Mb', q: 'Which carbapenemase?', a: '<em>bla</em>KPC-2' },
  { n: 'MRSA',        g: 'Circular DNA · 2.9 Mb', q: 'Which strain?', a: 'ST8 · <em>mecA</em>' },
  { n: '<em>C. difficile</em>', g: 'Circular DNA · 4.3 Mb', q: 'Which strain, which toxins?', a: 'ST1 · A and B' },
  { n: '<em>M. tuberculosis</em>', g: 'Circular DNA · 4.4 Mb', q: 'Which lineage and resistance?', a: 'Lineage 4 · MDR' }
];

const gl = cv.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true });
if (!gl){ story.classList.add('nogl'); return; }             // no WebGL 2: the headline and a plain list of the steps stay up
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); story.classList.add('nogl'); story.style.height = ''; dead = true; });
let dead = false;
// one stretch of scrolling per scene. Set straight away so links such as #about land in the right place
const PHONE = 820, scenesFor = w => w < PHONE ? 20 : 16;
function setHeight(){ story.style.height = `calc(${(scenesFor(stage.clientWidth) - 1) * (stage.clientWidth < PHONE ? 42 : 50)}vh + 100svh)`; }
setHeight();

// ---------- genome shapes: every read gets a place in its genome, in local units ----------
const STRIDE = 16, rows = [], ANCH = {};
const R = rng(23);
// feat: this read helps answer the typing question. kind: 0 read, 1 backbone, 2 long read, 3 background
function add(org, x, y, z, dx, dy, dz, len, o = {}){
  rows.push(x, y, z, len, dx, dy, dz, org, R(), R(), R(), R(), o.feat || 0, o.sp === undefined ? -1 : o.sp, o.b || 0, o.kind || 0);
}
// reads piled on a ring. angles run clockwise from the top. vars: {f, b, af, feat}; spans: [from, to] as fractions
function ring(org, n, rad, thick, len, vars, spans, seed){
  const bins = Math.max(24, Math.round(TAU * rad / len)), cnt = new Int16Array(bins), step = thick / (n / bins * 1.32);
  vars.forEach(v => v.out = rad);
  for (let k = 0; k < n; k++){
    let b, f; do { b = Math.floor(R() * bins); f = b / bins; } while (R() > .74 + .13 * Math.cos(f * TAU) + .13 * Math.sin(f * TAU * 3 + seed));
    const th = (b + .5 + (R() - .5) * .8) / bins * TAU, r = rad + .025 + cnt[b]++ * step, L = len * (.65 + R() * .6), half = L / 2 / r, o = {};
    for (const v of vars){
      let d = v.f * TAU - th; d -= Math.round(d / TAU) * TAU;
      if (Math.abs(d) < half){ const has = R() < (v.af || 1); if (has){ o.sp = .5 + d / (2 * half); o.b = v.b; if (v.feat) o.feat = 1; } v.out = Math.max(v.out, r); break; }
    }
    for (const s of spans){ let d = (s[0] + s[1]) / 2 * TAU - th; d -= Math.round(d / TAU) * TAU; if (Math.abs(d) < (s[1] - s[0]) / 2 * TAU + half * .6) o.feat = 1; }
    if (o.sp === undefined && R() < .025){ o.sp = .1 + R() * .8; o.b = Math.floor(R() * 4); }
    add(org, Math.sin(th) * r, Math.cos(th) * r, (R() - .5) * thick * .5, Math.cos(th), -Math.sin(th), 0, L, o);
  }
  const m = Math.round(TAU * rad / .045);
  for (let k = 0; k < m; k++){ const th = (k + .5) / m * TAU; add(org, Math.sin(th) * rad, Math.cos(th) * rad, 0, Math.cos(th), -Math.sin(th), 0, .042, { kind: 1 }); }
}
function longReads(org, list, seg){
  list.forEach(([rad, a0, sp]) => { const m = Math.ceil(sp * rad / seg); for (let k = 0; k < m; k++){ const th = a0 + (k + .5) / m * sp; add(org, Math.sin(th) * rad, Math.cos(th) * rad, 0, Math.cos(th), -Math.sin(th), 0, sp * rad / m * .97, { kind: 2 }); } });
}
// reads piled on a straight stretch
function line(org, n, x0, x1, y, dir, thick, len, vars, spans, zc = 0){
  const W_ = x1 - x0, bins = Math.max(4, Math.round(W_ / len)), cnt = new Int16Array(bins), step = thick / (n / bins * 1.25);
  for (let k = 0; k < n; k++){
    let b; do b = Math.floor(R() * bins); while (R() > .76 + .24 * Math.sin(b * .55 + y * 9 + org));
    const L = len * (.6 + R() * .6), x = clamp(x0 + (b + .5 + (R() - .5) * .9) / bins * W_, x0 + L / 2, x1 - L / 2), o = {};
    for (const v of vars){ const d = v.x - x; if (Math.abs(d) < L / 2){ if (R() < (v.af || 1)){ o.sp = .5 + d / L; o.b = v.b; } if (v.feat) o.feat = 1; break; } }
    for (const s of spans) if (x + L / 2 > s[0] && x - L / 2 < s[1]) o.feat = 1;
    if (o.sp === undefined && R() < .025){ o.sp = .1 + R() * .8; o.b = Math.floor(R() * 4); }
    add(org, x, y + dir * (.016 + cnt[b]++ * step), zc + (R() - .5) * .16, 1, 0, 0, L, o);
  }
}
function backbone(org, x0, x1, y, z = 0){ const m = Math.max(1, Math.round((x1 - x0) / .03)), l = (x1 - x0) / m; for (let k = 0; k < m; k++) add(org, x0 + (k + .5) * l, y, z, 1, 0, 0, l * .94, { kind: 1 }); }

const small = Math.min(innerWidth, innerHeight) < 600, Q = small ? .55 : 1;
const FLUSEG = [['PB2', 2341], ['PB1', 2341], ['PA', 2233], ['HA', 1778], ['NP', 1565], ['NA', 1413], ['M', 1027], ['NS', 890]];
function build(){
  // SARS-CoV-2: 98 tiled amplicons, primer pools above and below. Yellow: spike (21,563 to 25,384 of 29,903)
  { const G = 29903, X = p => -1 + 2 * p / G, muts = [[241, 3], [3037, 3], [14408, 3], [22995, 0], [23063, 3], [23403, 2], [23604, 0]], n = Math.round(6500 * Q), nA = 98, uw = 2 / (nA + .22), dep = new Int16Array(nA), w = Array.from({ length: nA }, () => .55 + R() * .9), sum = w.reduce((a, b) => a + b);
    for (let k = 0; k < n; k++){ let q = R() * sum, j = 0; while (q > w[j] && j < nA - 1) q -= w[j++];
      const a = -1 + j * uw, L = uw * 1.22 * (.5 + R() * .3), left = R() < .5, x = left ? a + L / 2 : a + uw * 1.22 - L / 2, o = {};
      muts.forEach(m => { const d = X(m[0]) - x; if (Math.abs(d) < L / 2){ o.sp = .5 + d / L; o.b = m[1]; } });
      if (x > X(21563) && x < X(25384)) o.feat = 1;
      add(SARS, x, (j % 2 ? -1 : 1) * (.016 + dep[j]++ * .19 / (n / nA * 1.4)), (R() - .5) * .16, 1, 0, 0, L * .95, o); }
    backbone(SARS, -1, 1, 0); }
  // Measles: six genes, 15,894 nt. Yellow: the 450 nt at the end of N used for genotyping
  { const G = 15894, X = p => -1 + 2 * p / G, genes = [[56, 1744], [1748, 3402], [3406, 4872], [4876, 7247], [7251, 9208], [9212, 15854]];
    line(MEAS, Math.round(6000 * Q), -1, 1, -.13, 1, .27, .045, [.31, .47, .66, .83].map((f, i) => ({ x: -1 + 2 * f, b: i })), [[X(1233), X(1682)]]);
    genes.forEach(g => backbone(MEAS, X(g[0]) + .012, X(g[1]) - .012, -.13)); }
  // Mpox: 197 kb, two strands joined by hairpins at each end. Yellow: mutations along the genome that place the clade
  { const h = .06, n = Math.round(6500 * Q), v = Array.from({ length: 11 }, (_, i) => ({ x: -.88 + i * .172 + (R() - .5) * .07, b: i % 3 ? 3 : 0, feat: 1 }));
    line(MPOX, n >> 1, -.95, .95, h, 1, .13, .04, v, []); line(MPOX, n >> 1, -.95, .95, -h, -1, .13, .04, v, []);
    backbone(MPOX, -.94, .94, h); backbone(MPOX, -.94, .94, -h);
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++){ const a = (k + .5) / 9 * Math.PI; add(MPOX, s * (.94 + Math.sin(a) * h), Math.cos(a) * h, 0, s * Math.cos(a), -Math.sin(a), 0, .02, { kind: 1 }); } }
  // Influenza A: eight segments. Yellow: HA and NA, and PB2 E627K (nt 1906 of segment 1)
  { const tot = FLUSEG.reduce((a, s) => a + s[1], 0), n = Math.round(9500 * Q);
    FLUSEG.forEach(([name, nt], k) => { const x1 = -1 + 2 * nt / 2341, y = .345 - k * .1, z = Math.cos(k / 7 * Math.PI) * .12, v = k === 0 ? [{ x: -1 + 2 * 1906 / 2341, b: 0, feat: 1 }] : [{ x: -1 + (x1 + 1) * (.3 + .06 * k), b: k % 4 }];
      line(FLU, Math.round(n * nt / tot), -1, x1, y, 1, .062, .05, v, k === 3 || k === 5 ? [[-1, x1]] : [], z); backbone(FLU, -1, x1, y, z);
      ANCH['s' + k] = [-1, y + .02, z]; ANCH['e' + k] = [x1, y + .02, z]; });
    ANCH.e627 = [-1 + 2 * 1906 / 2341, .345 + .07, .12]; }
  // Bacteria: rings drawn to scale with each other, at equal depth of coverage
  const K = 5.3, dep = 9000 * Q;
  ring(CPO, Math.round(dep), 1, .33, .09, [{ f: .22, b: 2 }, { f: .48, b: 3 }, { f: .81, b: 1 }], [], 1);
  longReads(CPO, [0, 1, 2, 3, 4, 5, 6].map(j => [.95 - (j % 3) * .035, j * .92 + R() * .3, 1.3 + R() * .9]), .05);
  ring(PLAS, Math.round(2600 * Q), 1, .62, .2, [], [[.05, .17]], 2);
  longReads(PLAS, [[.9, .2, TAU * 1.01], [.8, 2.4, TAU * .93]], .07);
  ring(MRSA, Math.round(dep * 2.87 / K), 2.87 / K, .33, .09, [{ f: .35, b: 1 }, { f: .7, b: 0 }], [[.008, .03]], 3);
  ring(CDIF, Math.round(dep * 4.29 / K), 4.29 / K, .33, .09, [{ f: .41, b: 2 }, { f: .63, b: 3 }], [[.183, .19]], 4);
  // M. tuberculosis H37Rv (NC_000962.3, 4,411,532 bp): rpoB S450L 761155 C>T, katG S315T 2155168 C>G, gyrA D94G 7582 A>G in 31% of reads
  const tb = [{ f: 761155 / 4411532, b: 3, feat: 1 }, { f: 2155168 / 4411532, b: 2, feat: 1 }, { f: 7582 / 4411532, b: 2, af: .31, feat: 1 }, { f: .31, b: 1 }, { f: .63, b: 1 }, { f: .81, b: 3 }, { f: .9, b: 0 }];
  ring(TB, Math.round(dep * 1.05), 4.41 / K, .33, .075, tb, [], 1.2);
  ['rpoB', 'katG', 'gyrA'].forEach((k, i) => { const t = tb[i].f * TAU, r = tb[i].out + .02; ANCH[k] = [Math.sin(t) * r, Math.cos(t) * r, 0]; });
  { const t = .11 * TAU; ANCH.kpc = [Math.sin(t) * 1.58, Math.cos(t) * 1.58, 0]; }
  ANCH.o = [0, 0, 0];
  for (let k = 0, m = Math.round(clamp(innerWidth * innerHeight / 1e6 * 11000, 4000, 17000)); k < m; k++) add(SEA, 0, 0, 0, 1, 0, 0, 1, { kind: 3, sp: R() < .05 ? R() : undefined, b: Math.floor(R() * 4) });
}
build();

// ---------- trees: every read also gets a place on a branch ----------
// Drawn flat, as a tree viewer would: straight branches, right angles, a dot at each tip. A branch length is a whole number of SNPs.
const TREE = [];
{ const RT = rng(77), ri = (a, b) => a + Math.floor(RT() * (b - a + 1));
  const tip = (a, b, hot) => ({ len: ri(a, b), kids: [], hot }), node = (len, kids, hot) => ({ len, kids, hot }), many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const ladder = (n, step, side) => n < 2 ? node(ri(1, step), [tip(1, side), tip(1, side)]) : node(ri(1, step), RT() < .5 ? [tip(1, side), ladder(n - 1, step, side)] : [ladder(n - 1, step, side), tip(1, side)]);
  const split = (n, a, b) => { if (n < 2) return tip(a, b); const k = ri(1, n - 1); return node(ri(1, Math.ceil(b / 2)), [split(k, a, b), split(n - k, a, b)]); };
  TREE[SARS] = node(0, many(11, i => i === 3 || i === 7 ? node(ri(3, 7), many(4, () => tip(1, 6))) : tip(3, 14)));                       // a star: fast spread from one ancestor
  TREE[MEAS] = node(0, [4, 3, 6, 3].map((m, i) => node(ri(10, 18) + i, many(m, () => tip(1, 2)))));                                       // separate introductions, each a tight group
  TREE[MPOX] = node(0, [tip(2, 4), node(4, [tip(1, 4), tip(1, 5), node(4, many(6, () => tip(1, 7))), node(5, many(4, () => tip(1, 5)))])]);
  TREE[FLU] = node(0, [tip(2, 4), ladder(14, 3, 5)]);                                                                                      // a ladder: strains replace one another
  TREE[CPO] = node(0, [node(6, [split(5, 6, 14), node(9, many(4, () => tip(1, 3)))]), split(6, 8, 18)]);
  TREE[CDIF] = node(0, [split(7, 5, 15), node(12, many(3, () => tip(1, 3))), split(5, 6, 16)]);
  // MRSA: the cluster that becomes the signal
  TREE[MRSA] = node(0, [
    node(6, [node(5, [tip(9, 13), node(4, [tip(8, 11), tip(6, 9)])]), node(7, [node(5, [node(3, [tip(4, 6), tip(3, 5)]), tip(6, 9)]), tip(4, 7)])]),
    node(4, [node(6, [node(7, [tip(7, 10), tip(6, 9)]), node(4, [node(4, [tip(3, 5), tip(7, 9)]), tip(3, 4)])]),
      node(3, [node(6, [1, 1, 0, 1, 1].map(l => node(l, [], 1)), 1), node(4, [node(7, [tip(8, 10), tip(6, 8)]), node(5, [tip(5, 7), tip(3, 5)])])])])]);
  TREE[TB] = node(0, [node(9, [tip(16, 24), node(17, many(4, () => tip(1, 3)))]), node(5, [split(4, 9, 19), tip(20, 28)])]);
}
const DIST = {}, DEEP = [];
const place = [];                                                  // 8 numbers per read: x, y, z, length, direction, in cluster
{ const RP = rng(5), segs = [], tips = [];
  TREE.forEach((root, org) => {
    const leaves = []; let deep = 0; const S_ = segs[org] = [];
    (function walk(n, d, par){ n.par = par; n.d = d + n.len; deep = Math.max(deep, n.d); if (!n.kids.length){ n.row = leaves.length; leaves.push(n); } n.kids.forEach(k => walk(k, n.d, n)); if (n.kids.length) n.row = (n.kids[0].row + n.kids[n.kids.length - 1].row) / 2; })(root, 0, null);
    const X = d => -1 + 2 * d / deep, Y = q => .6 - 1.2 * q / (leaves.length - 1), Z = () => 0;
    (function draw(n){
      n.kids.forEach(k => {
        S_.push([X(n.d), Y(n.row), Z(n.row), X(n.d), Y(k.row), Z(k.row), n.hot ? 1 : 0]);
        if (k.len) S_.push([X(n.d), Y(k.row), Z(k.row), X(k.d), Y(k.row), Z(k.row), k.hot && !k.kids.length ? 1 : 0]);
        draw(k); });
    })(root);
    DEEP[org] = deep; tips[org] = leaves.map(l => [X(l.d), Y(l.row), Z(l.row), l.hot ? 1 : 0]);
    if (org === MRSA){
      const up = l => { const a = []; for (let n = l; n; n = n.par) a.push(n); return a; }, dist = (a, b) => { const A = up(a), m = up(b).find(n => A.includes(n)); return a.d + b.d - 2 * m.d; };
      const hot = leaves.filter(l => l.hot), cold = leaves.filter(l => !l.hot);
      DIST.n = hot.length; DIST.within = Math.max(...hot.flatMap(a => hot.map(b => dist(a, b)))); DIST.nearest = Math.min(...hot.flatMap(a => cold.map(b => dist(a, b))));
      ANCH.clus = [Math.max(...hot.map(l => X(l.d))), Y(hot.reduce((a, l) => a + l.row, 0) / hot.length), 0]; ANCH.c0 = [ANCH.clus[0], Y(hot[0].row), 0]; ANCH.c1 = [ANCH.clus[0], Y(hot[hot.length - 1].row), 0]; }
  });
  // share each pathogen's reads out along its branches (the CPO's plasmid reads join the CPO tree)
  const cum = segs.map(S_ => { let t = 0; return S_.map(g => t += Math.hypot(g[3] - g[0], (g[4] - g[1]) * 1.2)); });
  const seen = new Array(10).fill(0), total = new Array(10).fill(0); for (let i = 0; i < rows.length; i += STRIDE) if (rows[i + 15] === 1) total[rows[i + 7]]++;
  const reads = rows.length / STRIDE;
  for (let i = 0; i < reads; i++){
    const o0 = rows[i * STRIDE + 7], kind = rows[i * STRIDE + 15]; if (o0 === SEA){ place.push(0, 0, 0, 0, 1, 0, 0, 0); continue; }
    const org = o0 === PLAS ? CPO : o0, C_ = cum[org], end = C_[C_.length - 1], q = kind === 1 ? (seen[o0]++ + .5) / total[o0] * end : RP() * end;
    let k = C_.findIndex(c => c >= q); if (k < 0) k = C_.length - 1; const g = segs[org][k], w = C_[k] - (k ? C_[k - 1] : 0), f = w ? 1 - (C_[k] - q) / w : 0;
    const flat = g[0] !== g[3], len = Math.hypot(g[3] - g[0], g[4] - g[1]) || 1;
    const L = Math.min(len, kind === 1 ? Math.max(.03, end / total[o0]) : .035 + RP() * .05), hf = Math.min(.5, L / 2 / len), t = clamp(f, hf, 1 - hf), j = kind === 1 ? 0 : (RP() - .5) * .003;
        place.push(lerp(g[0], g[3], t) + (flat ? 0 : j * .6), lerp(g[1], g[4], t) + (flat ? j : 0), 0, L, (g[3] - g[0]) / len, (g[4] - g[1]) / len, 0, g[6]);
  }
  tips.forEach((T_, org) => T_.forEach(t => { add(org, 0, 0, 0, 1, 0, 0, 0, { kind: 4 }); place.push(t[0], t[1], t[2], 0, 1, 0, 0, t[3]); }));
}
// which reads belong to which pathogen, in random order, for the set scenes
const POOLS = Array.from({ length: 8 }, () => []), ALLREADS = [];
{ const RQ = rng(9); for (let i = 0; i < rows.length / STRIDE; i++) if (rows[i * STRIDE + 15] === 0){ const o = rows[i * STRIDE + 7]; POOLS[o === PLAS ? CPO : o].push(i); ALLREADS.push(i); }
  for (const p of [...POOLS, ALLREADS]) for (let k = p.length - 1; k > 0; k--){ const j = Math.floor(RQ() * (k + 1)), t = p[k]; p[k] = p[j]; p[j] = t; } }
$('sigIn').textContent = `At most ${DIST.within} SNPs apart`; $('sigOut').textContent = `Next closest case: ${DIST.nearest} SNPs`;
const N = rows.length / STRIDE, data = new Float32Array(rows);

// ---------- WebGL ----------
const VS = `#version 300 es
precision highp float;
in vec2 corner; in vec4 iG, iH, iS, iF, iT, iU, iA, iB, iC, iD;
uniform mat4 uVP, uM[9]; uniform vec4 uO[9]; uniform vec4 uP[9]; uniform vec3 uCol[10], uSnp[4], uSig;
uniform vec2 res, mouse; uniform vec4 box; uniform vec4 rip[4]; uniform float T, uMix, uTree, camZ, dpr, uCus, uAB, uProg, uLo, uCw; uniform vec3 uFl, uRy; uniform float uRh, uFan, uDim;
out vec2 vP; out float vL, vW, vS, vA, vSp, vSa; out vec3 vC, vB;
float ez(float t){ return t < .5 ? 4.*t*t*t : 1. - pow(-2.*t + 2., 3.) * .5; }
void main(){
  int org = int(iH.w + .5), kind = int(iF.w + .5);
  vec3 a, b, col = uCol[org]; float al, w, z = iS.z, sa = 1., spv = iF.y; int bk = int(iF.z + .5);
  const vec3 BONE = vec3(.91, .933, .941), GREY = vec3(.42, .52, .66);
  if (kind == 3){                                    // grey background reads, drifting at different depths
    float sx = res.x * 1.9, x = mod(iS.x * sx + T * (10. + z * 34.), sx) - sx * .5, l = (6. + iS.w * 15.);
    vec3 p = vec3(x, (iS.y - .5) * res.y * 1.7, -650. + z * 800.);
    a = p - vec3(l * .5, 0, 0); b = p + vec3(l * .5, 0, 0); al = .05 + z * .13; w = 1.; sa = 2.4;
  } else {
    // the shared stream: eight lanes enter on the left and mix as they go
    float sp = box.y - box.x, f = fract(iS.x + T * (.045 + z * .035)), m = smoothstep(.16, .72, f);
    float lane = ((float(min(org, 7)) + .5) / 8. - .5) * -2. * box.w + (iS.y - .5) * box.w * .17;
    float y0 = mix(lane, (iS.y - .5) * 2. * box.w, m);
    // quality control: each sample keeps its lane, the gate at the middle drops some reads and tidies the rest
    int og = min(org, 7) == 7 || org < 7 ? min(org, 7) : 7; if (org == 8) og = 4;
    float ln = ((float(og) + .5) / 8. - .5) * -2. * box.w, gate = step(.5, f), rej = step(fract(iS.w * 91.7), .24), past = clamp((f - .5) / .24, 0., 1.);
    float y1 = ln + (iS.y - .5) * box.w * mix(.2, .1, smoothstep(.5, .58, f)) - rej * past * past * box.w * .5 * (.5 + z);
    // workflows: lanes sort themselves into three routes and the reads grow into longer sequence
    int rt = og < 3 ? 0 : (og == 3 || og == 7) ? 1 : 2; float sub = og < 3 ? float(1 - og) : og == 3 ? .55 : og == 7 ? -.55 : float(5 - og);
    float rm = smoothstep(.02, .26, f), y2 = mix(mix(ln, uRy[rt] - box.z + sub * uRh * 1.05, uFan) + (iS.y - .5) * mix(box.w * .1, uRh * .6, uFan), uRy[rt] - box.z + sub * uRh * .62 + (iS.y - .5) * uRh * mix(.55, .3, smoothstep(.3, .9, f)), rm);
    float yy = dot(uFl, vec3(y0, y1, y2)) + sin(T * .7 + iS.w * 30. + f * 9.) * 3. * (uFl.x + .3);
    vec3 s = vec3(box.x + f * sp, box.z + yy, (z - .5) * mix(60., 330., uFl.x));
    float sl = (6. + iS.w * 9.) * (1. + uFl.z * 3. * smoothstep(.3, .95, f)), fade = clamp(min(f, 1. - f) * 14., 0., 1.);
    float seen = mix(1., .8, gate) * (1. - rej * smoothstep(.55, 1., past)), qa = mix(.36, .75, gate) * seen;
    col = mix(col, GREY, uFl.y * (1. - uMix) * max(.38 * (1. - gate), rej * gate * .9));
    vec3 s0 = s - vec3(sl * .5, 0, 0), s1 = s + vec3(sl * .5, 0, 0);
    // this read's place in its genome
    float e2 = kind > 3 ? 1. : ez(clamp(uTree * 1.6 - iS.z * .6, 0., 1.)), eT = ez(clamp(uTree * 2. - 1., 0., 1.));
    vec3 h = mix(iH.xyz * iG.w, iU.xyz * iT.w, e2) * .5, lc = mix(iG.xyz, iT.xyz, e2);   // genome place to branch place
    vec3 g0 = (uM[org] * vec4(lc - h, 1)).xyz, g1 = (uM[org] * vec4(lc + h, 1)).xyz;
    float ft = e2 > .5 ? iU.w : iF.x;
    float e = ez(clamp(uMix * 1.7 - iS.w * .7, 0., 1.));
    vec3 sw = vec3(sin(iS.w * 40.), cos(iS.x * 50.), sin(iS.y * 60.)) * vec3(90, 120, 260) * sin(3.14159 * e) + (kind > 3 ? vec3(0) : vec3(sin(iS.x * 44.), cos(iS.w * 37.), sin(iS.y * 51.)) * vec3(50, 60, 150) * sin(3.14159 * e2));
    a = mix(s0, g0, e) + sw; b = mix(s1, g1, e) + sw;
    vec4 O = uO[org];                                // alpha, highlight, read width, share of reads shown
    float ga = O.x, hl = O.y;
    if (kind == 4){ w = uP[org].w * (1. + iU.w * hl * .35); ga *= eT * 1.7 * (iU.w > .5 ? 1. + hl : 1. - hl * .35); col = iU.w > .5 ? mix(col, uSig, hl) : mix(col, vec3(1), .25); }
    else if (kind == 1){ col = mix(vec3(.91, .933, .941), iU.w > .5 ? mix(col, uSig, hl) : col, e2); ga *= mix(1.15, 1.9, e2) * (1. - e2 * hl * (iU.w > .5 ? 0. : .62)); w = O.z * 1.1; }
    else if (kind == 2){ col = mix(vec3(.91, .933, .941), col, e2); ga *= .95 * (1. - e2 * .6); w = O.z * 1.05; }
    else {
      w = O.z; ga *= iS.y < O.w ? 1. : 0.;
      if (ft > .5){ col = mix(col, uSig, hl); w *= 1. + hl * .15 * (1. - e2); ga *= 1. + hl * uP[org].y * (1. - e2 * .85); } else { ga *= 1. - hl * .45; col = mix(col, vec3(.42, .52, .66), hl * uP[org].z); }
      if (ft < .5) sa = 1. - hl * .75;
    }
    if (kind == 0) ga *= 1. - e2 * .7;
    float str = kind == 0 && fract(iS.y * 37.) < .5 ? dot(uFl, vec3(mix(.6, .34, m), qa, mix(.34, .26, f) * uDim)) * fade : 0.;
    al = mix(str, ga, e); w = mix(1.3, w, e); sa *= mix(.8, uP[org].x, e) * (1. - e2);
    if (kind == 0 && e < .5 && uFl.y > .5 && gate < .5 && fract(iS.z * 53.) < .15){ spv = .9; bk = 3; sa = .9; }   // adapter still attached
    // scenes with a set place for every read: the opening, compute, validation, the message, the epidemic curve
    if (uCus > 0.){
      float e3 = ez(clamp(uCus * 1.7 - iS.w * .7, 0., 1.)), ab = ez(clamp(uAB * 1.7 - iS.x * .7, 0., 1.));
      if (kind == 0){
        vec2 da = vec2(cos(iA.w), sin(iA.w)) * iA.z * .5, db = vec2(cos(iB.w), sin(iB.w)) * iB.z * .5;
        vec3 ca = vec3(iA.xy, iC.w), cb = vec3(iB.xy, iD.w);
        vec3 k3 = vec3(sin(iS.y * 61.), cos(iS.z * 47.), sin(iS.w * 83.)) * vec3(70, 80, 180);
        vec3 k0 = mix(ca - vec3(da, 0), cb - vec3(db, 0), ab) + k3 * sin(3.14159 * ab), k1 = mix(ca + vec3(da, 0), cb + vec3(db, 0), ab) + k3 * sin(3.14159 * ab);
        a = mix(a, k0, e3) + k3 * sin(3.14159 * e3); b = mix(b, k1, e3) + k3 * sin(3.14159 * e3);
        float rv = mix(uLo, 1., smoothstep(iD.y, iD.y + .1, uProg)); vec4 K = ab < .5 ? iC : iD;
        vec3 cc = K.z < .5 ? uCol[org] : K.z < 1.5 ? uSig : K.z < 2.5 ? BONE : GREY;
        col = mix(col, cc, e3); al = mix(al, mix(iC.x, iD.x * rv, ab), e3); w = mix(w, uCw, e3); sa *= 1. - e3;
      } else al *= 1. - smoothstep(0., .5, uCus);
    }
  }
  vec4 c0 = uVP * vec4(a, 1), c1 = uVP * vec4(b, 1);
  float d = .5 * (c0.w + c1.w);
  if (al < .004 || c0.w < 40. || c1.w < 40.){ gl_Position = vec4(2, 2, 2, 1); return; }
  vec2 p0 = (c0.xy / c0.w * .5 + .5) * res, p1 = (c1.xy / c1.w * .5 + .5) * res, mid = .5 * (p0 + p1);
  vec2 dm = mid - mouse; float md = length(dm);      // reads part around the pointer
  vec2 off = vec2(0);
  if (md < 120.){ float q = 1. - md / 120.; off += dm / max(md, 1.) * q * q * (14. + z * 34.); al *= 1. + q * .5; }
  for (int i = 0; i < 4; i++){ float age = T - rip[i].z; if (age < 0. || age > 2.4) continue; vec2 dr = mid - rip[i].xy; float r = length(dr), q = exp(-pow((r - age * 540.) / 55., 2.)) * exp(-age * 1.5); off += dr / max(r, 1.) * q * (24. + z * 36.); al *= 1. + q; }
  p0 += off; p1 += off;
  float per = camZ / d, coc = clamp(abs(d - camZ) - 170., 0., 900.) * .0085;   // out of focus away from the subject
  w *= per; float W2 = w + coc; al *= w / W2 * (coc > 0. ? mix(1., .8, clamp(coc / 6., 0., 1.)) : 1.);
  vec2 dir = p1 - p0; float L = length(dir); dir = L > .001 ? dir / L : vec2(1, 0); vec2 nrm = vec2(-dir.y, dir.x);
  float pad = 1.5 + coc, hl2 = L * .5 + W2 * .5 + pad, hw = W2 * .5 + pad;
  vP = corner * vec2(hl2, hw); vL = L; vW = W2; vS = max(1. / dpr, coc * .9); vA = al; vC = col;
  vSp = spv; vSa = spv < 0. ? 0. : sa; vB = uSnp[bk];
  vec2 pos = mid + off + dir * vP.x + nrm * vP.y;
  gl_Position = vec4(pos / res * 2. - 1., 0, 1);
}`;
const FS = `#version 300 es
precision highp float;
in vec2 vP; in float vL, vW, vS, vA, vSp, vSa; in vec3 vC, vB; out vec4 o;
void main(){
  float d = length(vec2(max(abs(vP.x) - vL * .5, 0.), vP.y)) - vW * .5;
  float a = clamp(.5 - d / vS, 0., 1.) * vA; vec3 c = vC;
  if (vSa > .01){ float x = vP.x - (vSp - .5) * vL, q = length(vec2(max(abs(x) - vW * .7, 0.), vP.y)) - vW * .5 - .3; float k = clamp(.5 - q / vS, 0., 1.); c = mix(c, vB, k * min(1., vSa * 2.)); a = max(a, k * min(1., vA * 2.2) * vSa); }
  if (a < .003) discard;
  o = vec4(c * a, a);
}`;
const VQ = `#version 300 es
in vec2 corner; out vec2 uv; void main(){ uv = corner * .5 + .5; gl_Position = vec4(corner, 0, 1); }`;
const FB = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tex; uniform vec2 d; out vec4 o;
void main(){ vec3 s = texture(tex, uv).rgb * .227; s += (texture(tex, uv + d * 1.385).rgb + texture(tex, uv - d * 1.385).rgb) * .316; s += (texture(tex, uv + d * 3.231).rgb + texture(tex, uv - d * 3.231).rgb) * .0703; o = vec4(s, 1); }`;
const FC = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tex, glow; out vec4 o;
void main(){ vec3 c = texture(tex, uv).rgb + texture(glow, uv).rgb * .45; float m = max(c.r, max(c.g, c.b)), k = 1. - exp(-m * 1.15); c *= k / max(m, .0001); o = vec4(c, k); }`;
function prog(vs, fs, names){
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]){ const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
  gl.bindAttribLocation(p, 0, 'corner'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; names.forEach(n => u[n] = gl.getUniformLocation(p, n)); return { p, u };
}
const P1 = prog(VS, FS, ['uVP', 'uM', 'uO', 'uP', 'uCol', 'uSnp', 'uSig', 'res', 'mouse', 'box', 'rip', 'T', 'uMix', 'uTree', 'camZ', 'dpr', 'uCus', 'uAB', 'uProg', 'uLo', 'uCw', 'uFl', 'uRy', 'uRh', 'uFan', 'uDim']), PB = prog(VQ, FB, ['tex', 'd']), PC = prog(VQ, FC, ['tex', 'glow']);
const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
const v1 = gl.createVertexArray(), v2 = gl.createVertexArray();
for (const v of [v1, v2]){ gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }
gl.bindVertexArray(v1); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
['iG', 'iH', 'iS', 'iF'].forEach((n, k) => { const l = gl.getAttribLocation(P1.p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, STRIDE * 4, k * 16); gl.vertexAttribDivisor(l, 1); });
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(place), gl.STATIC_DRAW);
['iT', 'iU'].forEach((n, k) => { const l = gl.getAttribLocation(P1.p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, k * 16); gl.vertexAttribDivisor(l, 1); });
gl.useProgram(P1.p); gl.uniform3fv(P1.u.uCol, COL.flatMap(hex)); gl.uniform3fv(P1.u.uSnp, ['#3DBE7A', '#4A90E2', '#E07B39', '#E5484D'].flatMap(hex)); gl.uniform3fv(P1.u.uSig, hex('#FFD166'));
const HF = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
// one buffer per set scene; switching scenes only changes which two are read
const VB = {}; let slotA = null, slotB = null;
function useSlots(){ gl.bindVertexArray(v1); [['iA', slotA, 0], ['iC', slotA, 16], ['iB', slotB, 0], ['iD', slotB, 16]].forEach(([n, k, off]) => { const l = gl.getAttribLocation(P1.p, n); gl.bindBuffer(gl.ARRAY_BUFFER, VB[k]); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, off); gl.vertexAttribDivisor(l, 1); }); }
const FBO = [];
function target(k, w, h){
  if (FBO[k]){ gl.deleteTexture(FBO[k].t); gl.deleteFramebuffer(FBO[k].f); }
  const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, HF ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, HF ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, k ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); FBO[k] = { t, f, w, h };
}

// ---------- layout: where each genome sits in each beat ----------
let sharp = 2, W, H, dpr, phone, S, camZ, BEATS = [], cur = 0;
const KEYS = ['x', 'y', 'z', 's', 'sy', 'rx', 'ry', 'rz', 'al', 'hl', 'wd', 'fr', 'sn', 'bo', 'ds', 'tp'];
const TF = o => Object.assign({ x: 0, y: 0, z: 0, s: 100, sy: 1, rx: 0, ry: 0, rz: 0, al: .5, hl: 0, wd: 1.15, fr: 1, sn: .6, bo: .7, ds: 0, tp: 4 }, o);
function sizeCanvases(){
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); target(0, cv.width, cv.height);
  const d2 = Math.min(2, devicePixelRatio || 1); ln.width = Math.round(W * d2); ln.height = Math.round(H * d2); lc.setTransform(d2, 0, 0, d2, 0, 0); sky.width = W; sky.height = H;
}
function layout(){
  W = stage.clientWidth; H = stage.clientHeight; phone = W < PHONE; dpr = Math.min(sharp, devicePixelRatio || 1);
  sizeCanvases(); const gw = Math.max(2, Math.round(W / 3)), gh = Math.max(2, Math.round(H / 3)); target(1, gw, gh); target(2, gw, gh);
  camZ = Math.max(W, H) * 1.15;
  const capMax = a => Math.max(...a.map(c => c.offsetHeight)), tall = [8, 9, 10, 12], capG = capMax(caps.filter((c, i) => i && !tall.includes(i))), capC = capMax(caps.filter((c, i) => tall.includes(i)));
  S = phone ? { x: 20, y: 60, w: W - 40, h: H - 60 - 66 - capG - 14 } : { x: W * .4, y: 84, w: W * .6 - Math.max(24, W * .035), h: H - 84 - 74 };
  labs.innerHTML = ''; BEATS = [];
  const tilt = -.62, cell = {}, small_ = phone ? 13 : 14;
  // gallery cells: [left, top, width, height, page]
  if (phone){
    const h3 = S.h / 3, h2 = S.h / 2; [SARS, MEAS, MPOX].forEach((o, k) => cell[o] = [S.x, S.y + k * h3, S.w, h3, 0]);
    cell[FLU] = [S.x, S.y, S.w, h2, 1]; cell[CPO] = [S.x, S.y + h2, S.w, h2, 1];
    cell[TB] = [S.x, S.y, S.w / 2, h2, 2]; cell[CDIF] = [S.x + S.w / 2, S.y, S.w / 2, h2, 2]; cell[MRSA] = [S.x + S.w * .2, S.y + h2, S.w * .6, h2, 2];
  } else {
    const lw = S.w * .4, rx = S.x + S.w * .45, rw = S.w * .275, h4 = S.h / 4, h2 = S.h / 2;
    [SARS, MEAS, MPOX, FLU].forEach((o, k) => cell[o] = [S.x, S.y + k * h4, lw, h4, 0]);
    [[CPO, 0, 0], [MRSA, 1, 0], [CDIF, 0, 1], [TB, 1, 1]].forEach(([o, c, r]) => cell[o] = [rx + c * rw, S.y + r * h2, rw, h2, 0]);
  }
  const world = (px, py) => [px - W / 2, H / 2 - py], labH = phone ? 40 : 46, pages = phone ? 3 : 1;
  const ringS = phone ? Math.min(S.w * .25 / 1.24, (S.h / 2 - labH) / 2 / 1.2) : Math.min(S.w * .275 * .5 / 1.36, (S.h / 2 - labH - 30) / 2 / 1.3);
  function gallery(pg, hl){
    const t = [];
    for (let o = 0; o < 8; o++){
      const [cx, cy, cw, ch, p] = cell[o], shift = (p - pg) * W * 1.15, lin = o < 4;
      if (lin){ const s = Math.min(cw / 2 - 4, 260), avail = ch - labH - (phone ? 14 : 20), sy = Math.min(1.35, avail / (s * (o === FLU ? 1.02 : .56))); const [x, y] = world(cx + cw / 2, cy + labH + avail / 2 + (o === FLU ? 16 : 8));
        t[o] = TF({ x: x + shift, y, s, sy, rx: -.2, ry: .1, al: p === pg ? .6 : 0, hl, fr: .75, wd: 1.05, sn: hl ? .12 : .5, ds: o === MPOX ? .5 : .2 }); }
      else { const [x, y] = world(cx + cw / 2, cy + (ch - labH) / 2); const big = o === CPO && phone;
        t[o] = TF({ x: x + shift - (o === CPO ? ringS * (phone ? .5 : .12) : 0), y: y - (o === CPO && !phone ? 10 : 0), s: ringS * (big ? 1.05 : 1), rx: tilt, al: p === pg ? .5 : 0, hl, fr: .55, wd: 1.05, sn: hl ? .12 : .5, ds: o === TB ? .4 : .2 }); }
    }
    const c = t[CPO]; t[PLAS] = TF({ ...c, x: c.x + c.s * (phone ? 1.95 : 1.02), y: c.y + c.s * (phone ? .45 : 1.12), z: 30, s: c.s * .27, al: c.al * 1.1, fr: .6, bo: .9 });
    return t;
  }
  // a genome that isn't in focus slides past the camera and fades
  const away = (list, ref) => { const g = gallery(ref, 1); return g.map((q, o) => list[o] || TF({ ...q, x: q.x * 1.9 + (o % 2 ? 260 : -60), y: q.y * 2.1, z: o % 3 ? 520 : -900, al: 0 })); };
  const SG = { ...S }, SO = phone ? { ...S, h: H - 60 - 66 - caps[0].offsetHeight - 14 } : S;
  if (phone) S = { ...S, h: H - 60 - 66 - capC - 14 };
  const rad = phone ? Math.min(S.w * .5 / 1.2, (S.h - 74) / 2 / 1.02) : Math.min(S.w * .5 / 1.42, S.h / 2 / 1.28), C = world(S.x + S.w / 2, S.y + S.h / 2);
  const beat = (step, tf, mix, hold, cls = '') => BEATS.push({ step, tf, mix, hold, cls, tree: 0, move: 1.6, flat: 0, labs: [] }) - 1;
  const scene = (step, name, hold, o = {}) => { const b = beat(step, null, null, hold); Object.assign(BEATS[b], { cus: name, flat: 1, lo: 0, cw: 1.4 }, o); return b; };
  const lab = (b, html, cls, o) => { const el = document.createElement('div'); el.className = 'lab ' + cls; el.innerHTML = html; labs.appendChild(el); el._w = el.offsetWidth; BEATS[b].labs.push({ el, ...o }); return el; };
  const galLabs = (b, pg) => ORG.forEach((o, k) => { const c = cell[k]; if (c[4] !== pg) return; const lin = k < 4, tight = !lin && !phone && c[2] < 190, s0 = lin ? Math.min(c[2] / 2 - 4, 260) : 0;
    const el = lab(b, `<b style="color:${COL[k]}">${o.n}</b><span class="g">${tight ? o.g.replace(' · ', '<br>') : o.g}</span><span class="t">${phone || tight ? '' : o.q + (lin ? ' &nbsp;' : '<br>')}<span class="w" style="display:inline">${o.a}</span></span>`, 'gal', {});
    el.style.cssText = lin ? `transform:translate(${c[0] + c[2] / 2 - s0}px,${c[1]}px)` : `transform:translate(${c[0] + c[2] / 2}px,${c[1] + (c[3] - labH) / 2 + ringS * (k === MRSA ? .95 : k === CPO && phone ? 1.42 : 1.28) * .86 + (phone ? 12 : 18)}px) translateX(-50%);text-align:center`; });

  // ---- scenes where every read has a set place ----
  const pools = POOLS, st = {}, blank = () => new Float32Array(N * 8);
  // slots: [x, y, length, angle, alpha, phase, colour (0 own, 1 yellow, 2 white, 3 grey), depth], in screen pixels
  const fill = (arr, pool, slots, R_) => { const n = slots.length; if (!n) return; for (let k = 0; k < pool.length; k++){ const on = k < n, t = slots[on ? (n > pool.length ? Math.floor(k * n / pool.length) : k) : Math.floor(R_() * n)], i = pool[k] * 8; arr[i] = t[0] - W / 2; arr[i + 1] = H / 2 - t[1]; arr[i + 2] = t[2]; arr[i + 3] = -t[3]; arr[i + 4] = on ? t[4] : 0; arr[i + 5] = t[5]; arr[i + 6] = t[6]; arr[i + 7] = t[7] || 0; } };
  // draw a shape off screen and cut it into rows of reads
  const cut = (w, h, paint, row, seg, R_) => { const k = 2, c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const x = c.getContext('2d', { willReadFrequently: true }); x.scale(k, k); paint(x); const d = x.getImageData(0, 0, c.width, c.height).data, out = [];
    for (let y = row / 2; y < h; y += row){ const yy = Math.min(c.height - 1, Math.round(y * k)); let a = -1; for (let q = 0; q <= c.width; q++){ const on = q < c.width && d[(yy * c.width + q) * 4 + 3] > 90; if (on && a < 0) a = q; if (!on && a >= 0){ const L = (q - a) / k; let p = a / k; const e_ = q / k; while (e_ - p > .8){ const l = Math.min(e_ - p, seg * (.6 + R_() * .8)), mid = Math.round((p + l / 2) * k), v = d[(yy * c.width + Math.min(c.width - 1, mid)) * 4 + 3] / 255; out.push([p + l / 2, y, Math.max(1, l - 1), v, d[(yy * c.width + Math.min(c.width - 1, mid)) * 4]]); p += l; } a = -1; } } } return out; };

  // opening: the eight pathogens
  { const R_ = rng(11), arr = blank(), U_ = Math.min(SO.w * .3, SO.h * .27), pos = { [SARS]: [.15, .15], [FLU]: [.52, .13], [MEAS]: [.87, .17], [MPOX]: [.15, .5], [CPO]: [.5, .47], [MRSA]: [.87, .52], [CDIF]: [.24, .83], [TB]: [.75, .84] };
    const cap_ = (x, cx, cy, l, w, a) => { x.save(); x.translate(cx, cy); x.rotate(a); x.beginPath(); x.roundRect(-l / 2, -w / 2, l, w, w / 2); x.fill(); x.stroke(); x.restore(); }, ball = (x, cx, cy, q) => { x.beginPath(); x.arc(cx, cy, q, 0, TAU); x.fill(); x.stroke(); };
    const spikes = (x, n, q, l, tip, w) => { x.lineWidth = w; for (let k = 0; k < n; k++){ const a = k / n * TAU; x.beginPath(); x.moveTo(.5 + Math.cos(a) * q, .5 + Math.sin(a) * q); x.lineTo(.5 + Math.cos(a) * (q + l), .5 + Math.sin(a) * (q + l)); x.stroke(); if (tip){ x.save(); x.fillStyle = '#fff'; x.beginPath(); x.arc(.5 + Math.cos(a) * (q + l), .5 + Math.sin(a) * (q + l), tip, 0, TAU); x.fill(); x.restore(); } } };
    const draw_ = {
      [SARS]: x => { spikes(x, 15, .28, .13, .045, .022); x.lineWidth = .02; ball(x, .5, .5, .28); }, [FLU]: x => { spikes(x, 30, .29, .085, .016, .013); x.lineWidth = .022; ball(x, .5, .5, .29); },
      [MEAS]: x => { spikes(x, 40, .33, .06, 0, .011); x.lineWidth = .02; x.beginPath(); for (let k = 0; k <= 60; k++){ const a = k / 60 * TAU, q = .33 + .022 * Math.sin(a * 3 + 1) + .014 * Math.sin(a * 5); x.lineTo(.5 + Math.cos(a) * q, .5 + Math.sin(a) * q); } x.fill(); x.stroke(); },
      [MPOX]: x => { x.save(); x.translate(.5, .5); x.rotate(.14); x.beginPath(); x.roundRect(-.37, -.26, .74, .52, .12); x.fill(); x.stroke(); x.globalCompositeOperation = 'destination-out'; x.strokeStyle = '#000'; x.lineWidth = .024; for (let q = -5; q < 6; q++){ x.beginPath(); for (let v = 0; v <= 20; v++) x.lineTo(-.33 + v / 20 * .66, q * .085 + Math.sin(v * .9 + q) * .024 + (v / 20 - .5) * .12); x.stroke(); } x.restore(); },
      [CPO]: x => { cap_(x, .44, .6, .8, .32, -.2); x.lineWidth = .035; x.beginPath(); x.arc(.84, .2, .1, 0, TAU); x.stroke(); }, [MRSA]: x => [[.36, .24], [.6, .22], [.24, .46], [.48, .44], [.73, .42], [.36, .67], [.61, .65], [.84, .62], [.5, .87]].forEach(c => { x.save(); x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; x.beginPath(); x.arc(c[0], c[1], .135, 0, TAU); x.fill(); x.restore(); ball(x, c[0], c[1], .1); }),
      [CDIF]: x => { cap_(x, .42, .49, .74, .17, .06); x.save(); x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; x.beginPath(); x.arc(.81, .52, .165, 0, TAU); x.fill(); x.restore(); ball(x, .81, .52, .13); }, [TB]: x => [[.22, .4, .5], [.5, .2, -.6], [.76, .34, .65], [.42, .66, -.25], [.8, .62, -.1], [.62, .88, .35]].forEach(c => cap_(x, c[0], c[1], .25, .092, c[2])) };
    const b = scene(0, 'open', 4.2, { flat: 0, cw: phone ? 1.5 : 1.9 });
    for (let o = 0; o < 8; o++){ const c = [SO.x + pos[o][0] * SO.w, SO.y + 8 + pos[o][1] * (SO.h - 26)], sl = cut(U_, U_, x => { x.scale(U_, U_); x.fillStyle = 'rgba(255,255,255,.5)'; x.strokeStyle = '#fff'; x.lineWidth = .02; draw_[o](x); }, phone ? 2.3 : 3, phone ? 8 : 11, R_).map(q => [c[0] - U_ / 2 + q[0], c[1] - U_ / 2 + q[1], q[2], 0, q[3] * .95, 0, 0, (R_() - .5) * 26]);
      fill(arr, pools[o], sl, R_); const low = Math.max(...sl.map(q => q[1])); OPEN[o] = { x: c[0], y: c[1], low, r: U_ * .52 }; lab(b, `<b style="color:${COL[o]}">${ORG[o].n}</b>`, 'mid sm', { x: c[0], y: low + (phone ? 5 : 9), ax: -.5, free: 1 }); }
    st.open = arr; }

  // the shared stream: reads, quality control, workflows
  { const b = beat(1, gallery(0, 0), 0, 3); BEATS[b].fl = [1, 0, 0]; }
  { const b = beat(2, gallery(0, 0), 0, 5), xg = W / 2 + ((phone ? -W * .52 : S.x - W / 2) + W * .53) / 2; Object.assign(BEATS[b], { fl: [0, 1, 0], flat: 1 });
    const y0 = SG.y + SG.h * .06 - 4, y1 = SG.y + SG.h * .94 + 4;
    BEATS[b].draw = (c, a) => { c.globalAlpha = a; const g = c.createLinearGradient(xg - 26, 0, xg + 26, 0); g.addColorStop(0, 'rgba(232,238,240,0)'); g.addColorStop(.5, 'rgba(232,238,240,.22)'); g.addColorStop(1, 'rgba(232,238,240,0)'); c.fillStyle = g; c.fillRect(xg - 26, y0, 52, y1 - y0); c.strokeStyle = '#E8EEF0'; c.lineWidth = 1.5; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(xg, y0); c.lineTo(xg, y1); c.stroke(); c.setLineDash([]); };
    const ty = SG.y - (phone ? 6 : 14); lab(b, '<b>Raw</b>', 'sm', { x: phone ? SG.x : SG.x + 4, y: ty, free: 1 }); lab(b, '<b>QC</b>', 'mid sm', { x: xg, y: ty, ax: -.5, free: 1 }); lab(b, '<b>Clean</b>', 'sm', { x: SG.x + SG.w, y: ty, ax: -1, free: 1 });
    lab(b, `<span><i style="color:#FF7A6B;font-style:normal">Red tips</i>: adapters${phone ? '' : ' to trim'}</span>`, 'sm', { x: SG.x, y: y1 + 2, free: 1 }); lab(b, `<span>Grey, falling: removed</span>`, 'sm', { x: SG.x + SG.w, y: y1 + 2, ax: -1, free: 1 }); }
  { const b = beat(3, gallery(0, 0), 0, 6), rowH = SG.h / 3, x0 = phone ? SG.x : SG.x + 20, bw = phone ? SG.w * .27 : SG.w * .2, hh = phone ? Math.min(24, rowH * .17) : Math.min(38, rowH * .19), head = phone ? 40 : 46, xs = [0, 1, 2].map(k => phone ? SG.x + SG.w * (.1 + k * .315) : SG.x + SG.w * (.27 + k * .245));
    const RT = [['Tiled amplicons', [SARS, MEAS, MPOX], ['Map', 'Trim primers', 'Consensus']], ['Reference mapping', [FLU, TB], ['Map', 'Call variants', 'Consensus']], ['De novo assembly', [CPO, MRSA, CDIF], ['Assemble', 'Polish', 'Annotate']]], cy = [0, 1, 2].map(k => SG.y + k * rowH + head + 20 + hh + (rowH - head - 20 - hh * 2) * .3);
    route = { y: cy.map(q => H / 2 - q), h: hh }; Object.assign(BEATS[b], { fl: [0, 0, 1], flat: 1 });
    RT.forEach(([t, os, ps], k) => { lab(b, `<b>${t}</b><span>${os.map(o => `<i style="font-style:${o === CDIF || o === TB ? 'italic' : 'normal'};color:${COL[o]}">${ORG[o].n.replace(/<\/?em>/g, '')}</i>`).join(' &nbsp;')}</span>`, '', { x: phone ? SG.x : xs[0], y: SG.y + k * rowH, free: 1 }); ps.forEach((q, j) => lab(b, `<span>${q}</span>`, 'mid sm', { x: xs[j] + bw / 2, y: cy[k] - hh - 21, ax: -.5, free: 1 })); });
    BEATS[b].draw = (c, a) => { cy.forEach((y, k) => xs.forEach((x, j) => { const p_ = clamp(a * 3 - j * .7); c.globalAlpha = p_; c.fillStyle = 'rgba(143,169,181,.07)'; c.strokeStyle = 'rgba(185,202,210,.75)'; c.lineWidth = 1.2; c.beginPath(); c.roundRect(x, y - hh, bw, hh * 2, 8); c.fill(); c.stroke(); if (j < 2){ const e0 = x + bw + 5, e1 = xs[j + 1] - 5; if (e1 - e0 > 9){ c.beginPath(); c.moveTo(e1 - 5, y - 5); c.lineTo(e1, y); c.lineTo(e1 - 5, y + 5); c.stroke(); } } })); }; }

  // compute: one tile per sample, all running at once
  { const R_ = rng(31), arr = blank(), nx = phone ? 6 : 10, ny = phone ? 7 : 6, foot = 26, tw = SG.w / nx, th = (SG.h - foot) / ny, g = phone ? 5 : 8, tiles = [], by = Array.from({ length: 8 }, () => []);
    for (let k = 0; k < nx * ny; k++) tiles.push({ o: k % 8, p: .02 + R_() * .72, x: 0, y: 0 }); for (let k = tiles.length - 1; k > 0; k--){ const j = Math.floor(R_() * (k + 1)); [tiles[k], tiles[j]] = [tiles[j], tiles[k]]; }
    tiles.forEach((t, k) => { t.x = SG.x + (k % nx) * tw + g / 2; t.y = SG.y + Math.floor(k / nx) * th + g / 2; t.w = tw - g; t.h = th - g; const pitch = phone ? 5 : 6.5; for (let y = t.y + 8; y < t.y + t.h - 9; y += pitch){ let x = t.x + 6; while (x < t.x + t.w - 9){ const l = Math.min(t.x + t.w - 6 - x, 5 + R_() * 14); if (R_() < .84) by[t.o].push([x + l / 2, y, l, 0, .85, t.p, 0, 0]); x += l + 3; } } });
    by.forEach((q, o) => fill(arr, pools[o], q, R_)); st.grid = arr;
    const b = scene(4, 'grid', 5.2, { lo: .2, cw: phone ? 1.2 : 1.6, prog: 5 });
    BEATS[b].draw = (c, a, pr) => { tiles.forEach(t => { const q = clamp((pr - t.p) / .22); c.globalAlpha = a; c.lineWidth = 1; c.strokeStyle = q >= 1 ? 'rgba(185,202,210,.6)' : 'rgba(75,95,150,.6)'; c.strokeRect(t.x + .5, t.y + .5, t.w - 1, t.h - 1); if (q > 0){ c.fillStyle = q >= 1 ? COL[t.o] : '#B9CAD2'; c.fillRect(t.x, t.y + t.h - 3, t.w * q, 3); } }); };
    lab(b, '<span>One tile, one sample. A full bar means the job is done.</span>', 'sm', { x: SG.x, y: SG.y + SG.h - 20, free: 1 }); }

  // validation: eight reference samples, run again and again against the expected answer
  { const R_ = rng(41), arr = blank(), lw = phone ? 70 : 92, tk = phone ? 22 : 40, rowsN = 6, foot = phone ? 62 : 70, x0 = SG.x + lw, w8 = (SG.w - lw - tk) / 8, rh = (SG.h - foot - 26) / rowsN, y0 = SG.y + 26 + rh * .5, by = Array.from({ length: 8 }, () => []), marks = [];
    for (let o = 0; o < 8; o++){ const m = Array.from({ length: phone ? 2 : 3 }, (_, k) => (k + .25 + R_() * .5) / (phone ? 2 : 3)); marks.push(m); const a0 = x0 + o * w8 + 3, L = w8 - 6; for (let k = 0; k < rowsN; k++){ const y = y0 + k * rh, ph = k ? .04 + (k - 1) * .13 : 0; for (let q = 0; q < 5; q++) for (let x = a0; x < a0 + L - 1;){ const l = Math.min(a0 + L - x, 6 + R_() * 9); by[o].push([x + l / 2, y + (q - 2) * (phone ? 1.7 : 2.2), l, 0, .5, ph, 0, 0]); x += l; } m.forEach(f => { for (let q = 0; q < 6; q++) by[o].push([a0 + f * L, y, phone ? 11 : 15, Math.PI / 2, 1, ph, 2, 0]); }); } }
    by.forEach((q, o) => fill(arr, pools[o], q, R_)); st.valid = arr;
    const b = scene(5, 'valid', 5.8, { cw: phone ? 1.4 : 1.8, prog: 4.4 });
    for (let k = 0; k < rowsN; k++) lab(b, k ? `<span>Run ${k}</span>` : '<b>Expected</b>', 'sm', { x: SG.x, y: y0 + k * rh, ay: -.5, free: 1 });
    lab(b, '<span>Eight reference samples, one per pathogen</span>', 'sm', { x: x0, y: SG.y - 2, free: 1 });
    ['Accuracy', 'Repeatability', 'Reproducibility'].forEach((t, k) => lab(b, `<b>${t}</b>`, 'sm', { x: SG.x + (phone ? [0, .29, .62][k] : [.1, .4, .7][k]) * SG.w + 20, y: SG.y + SG.h - (phone ? 34 : 40), free: 1 }));
    const tick = (c, x, y, q) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 4, y + 4); c.lineTo(x + 11, y - 6); c.stroke(); };
    BEATS[b].draw = (c, a, pr) => { c.lineWidth = 1; c.setLineDash([2, 5]); c.strokeStyle = '#8FA9B5'; marks.forEach((m, o) => m.forEach(f => { const x = x0 + o * w8 + 3 + f * (w8 - 6), e = y0 + rh * Math.max(0, Math.min(5, (pr - .04) / .13)); c.globalAlpha = a * .7; c.beginPath(); c.moveTo(x, y0 + 9); c.lineTo(x, e); c.stroke(); })); c.setLineDash([]); c.strokeStyle = '#7EDC8A'; c.lineWidth = 2; for (let k = 1; k < rowsN; k++){ c.globalAlpha = a * clamp((pr - .1 - (k - 1) * .13) / .06); tick(c, SG.x + SG.w - 14, y0 + k * rh); } [0, 1, 2].forEach(k => { c.globalAlpha = a * clamp((pr - .74 - k * .08) / .06); tick(c, SG.x + (phone ? [0, .29, .62][k] : [.1, .4, .7][k]) * SG.w + 2, SG.y + SG.h - (phone ? 24 : 29)); }); }; }

  for (let p = 0; p < pages; p++) galLabs(beat(6, gallery(p, 0), 1, phone ? 2.6 : 4.5, 'gen'), p);
  for (let p = pages - 1; p >= 0; p--) galLabs(beat(7, gallery(p, 1), 1, phone ? 2.8 : 5, 'typ'), p);
  // M. tuberculosis
  { const L = []; L[TB] = TF({ x: C[0], y: C[1] - (phone ? 8 : 6), s: rad, rx: -.42, ry: phone ? 0 : -.12, al: .42, hl: 1, wd: phone ? 1.25 : 1.7, sn: .45, bo: 1.2, ds: .3 });
    const b = beat(8, away(L, 0), 1, 5);
    lab(b, '<b>Lineage 4</b><span>4.4 Mb</span>', 'big', { org: TB, at: 'o', ax: -.5, ay: -.5 });
    const x0 = S.x, x1 = S.x + S.w, y0 = S.y, y1 = S.y + S.h;
    lab(b, '<b><em>gyrA</em> D94G</b><span>31% of reads</span>', 'sig', { org: TB, at: 'gyrA', x: x0, y: y0, ex: 1 });
    lab(b, '<b><em>rpoB</em> S450L</b><span>rifampicin</span>', 'sig', { org: TB, at: 'rpoB', x: x1, y: y0, ax: -1, ex: .5, under: 1 });
    lab(b, '<b><em>katG</em> S315T</b><span>isoniazid</span>', 'sig', { org: TB, at: 'katG', x: x1, y: y1 - 38, ax: -1, ex: 0 }); }
  // carbapenemase producer
  { const L = [], s = phone ? Math.min(S.w * .27, S.h * .24) : rad * .72, p = phone ? s * .5 : rad * .38;
    L[CPO] = TF({ x: C[0] - S.w * (phone ? .15 : .17), y: C[1] - S.h * (phone ? .17 : .13), z: -60, s, rx: -.5, al: .4, hl: 1, wd: 1.3, sn: .5, ds: .25 });
    L[PLAS] = TF({ x: C[0] + S.w * (phone ? .24 : .25), y: C[1] + S.h * (phone ? .2 : .19), z: 60, s: p, rx: -.35, ry: -.15, al: .5, hl: 1, wd: phone ? 1.4 : 1.9, bo: 1 });
    const b = beat(9, away(L, 0), 1, 5);
    lab(b, '<b>Chromosome</b>', '', { org: CPO, at: 'o', ax: -.5, ay: -.5 }); lab(b, '<b>Plasmid</b>', '', { org: PLAS, at: 'o', ax: -.5, ay: -.5 });
    lab(b, '<b><em>bla</em>KPC-2</b><span>carbapenemase</span>', 'sig', { org: PLAS, at: 'kpc', ...(phone ? { x: S.x, y: S.y, ex: 1 } : { x: S.x + S.w, y: S.y, ax: -1, ex: .5, under: 1 }) });
    lab(b, '<span>White: long reads</span>', '', { x: S.x, y: S.y + S.h - 20, free: 1 }); }
  // influenza A
  { const L = [], left = 42, s = phone ? (S.w - left - 14) / 2 : Math.min(S.w * .4, 430), sy = Math.min(phone ? 2.6 : 2.3, (S.h - 60) / (s * .82));
    L[FLU] = TF({ x: C[0] + (phone ? left / 2 : 0), y: C[1] - 14, s, sy, rx: -.12, ry: phone ? 0 : -.16, al: .5, hl: 1, wd: phone ? 1.2 : 1.7, sn: 1, bo: .5 });
    const b = beat(10, away(L, 0), 1, 5);
    FLUSEG.forEach((g, k) => lab(b, `<b>${g[0]}</b>`, 'seg' + (k === 3 || k === 5 ? ' sig' : ''), { org: FLU, at: 's' + k, dx: -9, ax: -1, ay: -.6 }));
    lab(b, `<b>H5</b><span>${phone ? '' : 'clade '}2.3.4.4b</span>`, 'sig', { org: FLU, at: 'e3', dx: 10, ay: -.6 });
    lab(b, '<b>N1</b>', 'sig', { org: FLU, at: 'e5', dx: 10, ay: -.6 });
    lab(b, '<b>E627K</b>', 'sig', { org: FLU, at: 'e627', dx: 0, dy: -8, ax: -.5, ay: -1 }); }
  // the forest: eight trees in equal cells
  { const cols = phone ? 2 : 4, rws = 8 / cols, cw = SG.w / cols, ch = SG.h / rws, top = phone ? 22 : 34, order = [SARS, MEAS, MPOX, FLU, CPO, MRSA, CDIF, TB], pos = [];
    const forest = hl => { const t = []; order.forEach((o, k) => { const x = SG.x + (k % cols) * cw, y = SG.y + Math.floor(k / cols) * ch, s = cw / 2 - (phone ? 11 : 16), hh = (ch - top - (phone ? 12 : 34)) / 2, [wx, wy] = world(x + cw / 2, y + top + hh + 2); pos[o] = [x + cw / 2 - s, y];
        t[o] = TF({ x: wx, y: wy, s, sy: hh / (s * .62), rx: 0, ry: 0, al: hl && o !== MRSA ? .2 : .5, hl: hl && o === MRSA ? 1 : 0, fr: .7, wd: 1.05, tp: phone ? 3.6 : 5, bo: 1 }); }); t[PLAS] = { ...t[CPO] }; return t; };
    const names = b => order.forEach(o => { const el = lab(b, `<b style="color:${COL[o]}">${ORG[o].n}</b>`, '', {}); el.style.transform = `translate(${pos[o][0]}px,${pos[o][1]}px)`; });
    const a = beat(11, forest(0), 1, 4); names(a); BEATS[a].move = 2.6;
    const c = beat(11, forest(1), 1, 1.6); names(c); BEATS[c].move = 1.2;
    const s = phone ? S.w * .4 : Math.min(S.w * .34, 330), hh = Math.min(S.h / 2 - 56, s * (phone ? .95 : .8)), T_ = forest(1).map((q, o) => TF({ ...q, x: q.x * 1.9 + (o % 2 ? 260 : -60), y: q.y * 2.1, z: o % 3 ? 520 : -900, al: 0 }));
    T_[MRSA] = TF({ x: C[0] - (phone ? S.w * .08 : 20), y: C[1] + 10, s, sy: hh / (s * .6), rx: 0, ry: 0, al: .5, hl: 1, wd: phone ? 1.3 : 1.7, tp: phone ? 5 : 7, bo: 1, ds: .15 }); const tx = C[0] - (phone ? S.w * .08 : 20) + W / 2 - s;
    const d = beat(12, T_, 1, 5.5), bar = 5 * 2 * s / DEEP[MRSA], by = Math.min(S.y + S.h - 26, H / 2 - C[1] - 10 + hh + 26); BEATS[d].bar = [tx, by, bar];
    BEATS[d].bracket = phone ? 14 : 22; lab(d, `<b>Closely related</b><span>${phone ? '≤ ' : 'at most '}${DIST.within} SNPs apart</span>`, 'sig', { org: MRSA, at: 'clus', dx: phone ? 24 : 36, ay: -.5 });
    lab(d, `<b style="color:${COL[MRSA]}">MRSA</b>`, '', { x: tx, y: H / 2 - C[1] - 10 - hh - (phone ? 30 : 40), free: 1 });
    lab(d, '<span>5 SNPs</span>', '', { x: tx + bar + 10, y: by - 9, free: 1 });
    [a, c, d].forEach(b => { BEATS[b].tree = 1; BEATS[b].flat = 1; }); }
  // knowledge translation: the reads spell out the message
  { const R_ = rng(51), arr = blank(), lines = phone ? ['These cases', 'are genomically', 'linked.'] : ['These cases are', 'genomically linked.'], probe = document.createElement('canvas').getContext('2d'); probe.font = '800 100px Archivo, sans-serif'; const fs = Math.min(phone ? 60 : 92, 100 * SG.w * .98 / Math.max(...lines.map(l => probe.measureText(l).width))), lh = fs * 1.08, hT = lh * lines.length + fs * .3, top = SG.y + (phone ? SG.h * .1 : SG.h * .2), who = [['Infection prevention', 'where to look'], ['Clinicians', 'what it means for care'], ['Public health', 'who else may be at risk']];
    const sl = cut(SG.w, hT, x => { x.font = `800 ${fs}px Archivo, sans-serif`; x.textBaseline = 'alphabetic'; lines.forEach((l, k) => { const at = l.indexOf('linked'), y = fs * .9 + k * lh; x.fillStyle = '#fff'; if (at < 0) x.fillText(l, 0, y); else { x.fillText(l.slice(0, at), 0, y); x.fillStyle = '#00f'; x.fillText('linked.', x.measureText(l.slice(0, at)).width, y); } }); }, phone ? 2.6 : 3.5, phone ? 9 : 14, R_).map(q => [SG.x + q[0], top + q[1], q[2], 0, 1.5, 0, q[4] > 128 ? 2 : 1, 0]);
    fill(arr, ALLREADS, sl, R_); st.msg = arr;
    const b = scene(13, 'msg', 5.2, { cw: phone ? 2.1 : 2.9, prog: 2.4 }), y1 = top + hT + (phone ? 8 : 14), y2 = Math.min(SG.y + SG.h - (phone ? 62 : 60), y1 + (phone ? 70 : 96)), cw = SG.w / 3; lab(b, '<span>What the team receives</span>', 'sm', { x: SG.x + 2, y: top - (phone ? 22 : 26), free: 1 });
    who.forEach((q, k) => { const el = lab(b, `<b>${q[0]}</b><span>${q[1]}</span>`, 'mid wrap', { x: SG.x + (k + .5) * cw, y: y2 + 10, ax: -.5, free: 1 }); el.style.width = Math.min(cw - 8, 200) + 'px'; });
    BEATS[b].draw = (c, a, pr) => { const e = ease(clamp(pr * 1.6 - .2)), xm = SG.x + SG.w / 2; c.globalAlpha = a; c.strokeStyle = '#FFD166'; c.fillStyle = '#FFD166'; c.lineWidth = 1.4; [0, 1, 2].forEach(k => { const x = SG.x + (k + .5) * cw, ym = (y1 + y2) / 2; c.beginPath(); for (let q = 0; q <= 24; q++){ const t = q / 24 * e, bx = lerp(xm, x, t * t * (3 - 2 * t)), yy = lerp(y1, y2, t); q ? c.lineTo(bx, yy) : c.moveTo(bx, yy); } c.stroke(); if (e > .97){ c.beginPath(); c.arc(x, y2, 3.5, 0, TAU); c.fill(); } }); }; }
  // action: an illustrative epidemic curve
  { const R_ = rng(61), arr = blank(), hs = [1, 1, 2, 3, 4, 6, 5, 4, 3, 2, 1, 1], cutAt = 6, top = SG.y + (phone ? 58 : 70), bot = SG.y + SG.h - (phone ? 34 : 60), x0 = phone ? SG.x : SG.x + SG.w * .06, wB = phone ? SG.w : SG.w * .88, bw = wB / hs.length, bh = Math.min((bot - top) / 6, bw * 1.15), yb = Math.min(bot, top + bh * 6 + (bot - top - bh * 6) / 2), sl = [];
    hs.forEach((n, k) => { for (let q = 0; q < n; q++){ const X0 = x0 + k * bw + 2, X1 = x0 + (k + 1) * bw - 2, Y1 = yb - q * bh - 2, Y0 = Y1 - bh + 4, ph = k < cutAt ? k * .07 : .5 + (k - cutAt) * .065; for (let y = Y0 + 1.5; y < Y1; y += phone ? 2.6 : 3.3) for (let x = X0; x < X1 - 1;){ const l = Math.min(X1 - x, 6 + R_() * 14); sl.push([x + l / 2, y, Math.max(1, l - 1), 0, k < cutAt ? .85 : .75, ph, k < cutAt ? 1 : 3, 0]); x += l; } } });
    fill(arr, ALLREADS, sl, R_); st.act = arr;
    const b = scene(14, 'act', 6, { cw: phone ? 1.6 : 2.1, prog: 4 }), xm = x0 + cutAt * bw, yt = yb - bh * 6 - 34; lab(b, '<span>New linked cases over time</span>', 'sm', { x: x0 + 2, y: SG.y - 2, free: 1 }); lab(b, '<b>Cluster reported</b>', '', { x: xm + 8, y: yt, free: 1 }); lab(b, '<b>New cases fall</b>', '', { x: x0 + 9.3 * bw, y: yb - bh * 3.6, free: 1, ax: phone ? -.35 : 0 }); lab(b, '<span>Illustrative</span>', 'sm', { x: x0 + 2, y: yb + 8, free: 1 });
    BEATS[b].draw = (c, a, pr) => { c.globalAlpha = a; c.strokeStyle = 'rgba(143,169,181,.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, yb + .5); c.lineTo(x0 + wB, yb + .5); c.stroke(); c.globalAlpha = a * clamp((pr - .42) / .06); c.strokeStyle = '#E8EEF0'; c.lineWidth = 1.5; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(xm, yt + 4); c.lineTo(xm, yb); c.stroke(); c.setLineDash([]); }; }
  for (const k in st){ VB[k] = VB[k] || gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, VB[k]); gl.bufferData(gl.ARRAY_BUFFER, st[k], gl.STATIC_DRAW); }
  if (slotB) useSlots();

  // the box the shared stream runs through
  box = [phone ? -W * .52 : S.x - W / 2, W * .53, H / 2 - (S.y + S.h / 2), S.h * .44];
}
const OPEN = [];                                    // where each pathogen sits, for clicks
let box, route = { y: [0, 0, 0], h: 20 };

// ---------- small matrix helpers (column major) ----------
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
function rot(rx, ry, rz){ const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  const X = [1,0,0,0, 0,a,b,0, 0,-b,a,0, 0,0,0,1], Y = [c,0,-d,0, 0,1,0,0, d,0,c,0, 0,0,0,1], Z = [e,f,0,0, -f,e,0,0, 0,0,1,0, 0,0,0,1]; return mul(mul(X, Y), Z); }
const model = q => { const m = rot(q.rx, q.ry, q.rz), sy = q.s * q.sy; for (let r = 0; r < 3; r++){ m[r] *= q.s; m[4 + r] *= sy; m[8 + r] *= q.s; } m[12] = q.x; m[13] = q.y; m[14] = q.z; return m; };
const point = (m, p) => [0, 1, 2, 3].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
function project(vp, m, p){ const w = point(m, p), c = point(vp, w); return [(c[0] / c[3] * .5 + .5) * W, (.5 - c[1] / c[3] * .5) * H]; }

// ---------- timeline ----------
let tree0 = 0, treeN = 0, cus0 = 0, cusN = 0, abN = 1, progN = 1, flat0 = 0, flatN = 0, fl0 = [1, 0, 0], flN = [1, 0, 0], cwN = 1.5, cw0 = 1.5; let from = null, now_ = null, u = 1, mix0 = 0, mixN = 0, hold = 0, playing = !reduce, clock = 0;
const steps = [['Opening', 0], ['Reads', 1], ['Quality control', 2], ['Workflows', 3], ['Compute', 4], ['Validation', 5], ['Genomes', 6], ['Typing', 7], ['Relatedness', 11], ['Signal', 12], ['Knowledge translation', 13], ['Action', 14]];
$('dots').innerHTML = steps.map(s => `<button type="button" aria-label="Go to ${s[0]}"><i></i></button>`).join('');
const dots = [...$('dots').children]; dots.forEach((d, k) => d.onclick = () => jump(BEATS.findIndex(b => b.step === steps[k][1])));
// the page's scroll position chooses the scene; the tour and the buttons work by moving the scroll
const span = () => Math.max(1, story.offsetHeight - stage.offsetHeight), atScroll = () => Math.round(clamp((scrollY - story.offsetTop) / span()) * (BEATS.length - 1));
const jump = k => { k = clamp(k, 0, BEATS.length - 1); scrollTo({ top: story.offsetTop + k / (BEATS.length - 1) * span(), behavior: 'instant' }); go(k); };
const copy = t => t.map(q => ({ ...q }));
function go(k, instant){
  k = clamp(k, 0, BEATS.length - 1); const B = BEATS[k], was = now_ && BEATS[cur]; cur = k; u = instant || reduce ? 1 : 0; hold = 0;
  if (B.cus){                                       // a set scene: fly from wherever the reads are now
    if (!now_) now_ = copy(BEATS.find(b => b.tf).tf); if (cusN < .02 || !was){ slotA = slotB = B.cus; abN = 1; if (!was) cusN = 1; } else if (slotB !== B.cus){ slotA = slotB; slotB = B.cus; abN = u; }
    useSlots(); progN = reduce || !B.prog ? 1 : 0;
  } else if (cusN > .98 || !now_){ now_ = copy(B.tf); mixN = B.mix; treeN = B.tree; if (B.fl) flN = B.fl; }   // nothing else is showing, so set the next scene up behind it
  from = copy(now_); mix0 = mixN; tree0 = treeN; cus0 = cusN; flat0 = flatN; fl0 = flN; cw0 = cwN;
  stage.classList.toggle('gen', B.cls === 'gen'); stage.classList.toggle('typ', B.cls === 'typ');
  caps.forEach((c, i) => c.classList.toggle('on', i === B.step)); const at = steps.reduce((m, q, i) => q[1] <= B.step ? i : m, 0); dots.forEach((d, i) => d.setAttribute('aria-current', i === at));
  BEATS.forEach((b, i) => b.labs.forEach(l => l.el.classList.toggle('on', i === k)));
  if (!playing) setPlay(false);
}
function setPlay(p){ playing = p; const done = !p && cur === BEATS.length - 1, w = p ? 'Pause' : done ? 'Replay' : 'Play'; playBtn.dataset.state = p ? 'playing' : 'paused'; playBtn.querySelector('span').textContent = w; playBtn.setAttribute('aria-label', w + ' the animated tour'); }
playBtn.onclick = () => { if (!playing && cur === BEATS.length - 1) jump(0); else if (!playing) jump(cur); setPlay(!playing); };
let skipping = 0;
$('skipintro').onclick = () => { setPlay(false); skipping = 1; setTimeout(() => skipping = 0, 1600); $('about').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); };
// as soon as the visitor scrolls, the tour hands over to them
const takeOver = () => { if (playing) setPlay(false); }, inStory = () => story.getBoundingClientRect().bottom > H * .6;
addEventListener('wheel', takeOver, { passive: true });
let ty = 0; addEventListener('touchstart', e => ty = e.touches[0].clientY, { passive: true }); addEventListener('touchmove', e => { if (Math.abs(e.touches[0].clientY - ty) > 10) takeOver(); }, { passive: true });
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key) || (e.key === ' ' && !e.target.closest('button'))) takeOver();
  if (inStory() && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')){ e.preventDefault(); jump(cur + (e.key === 'ArrowRight' ? 1 : -1)); }
});
let mx = -1e4, my = -1e4, px = 0, py = 0, down = null; const rip = new Float32Array(16).fill(-99); let ripN = 0;
const ripple = (x, y) => { if (!reduce) rip.set([x, H - y, clock, 1], ripN++ % 4 * 4); }, at = e => { const q = stage.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; };
stage.addEventListener('pointermove', e => { if (e.pointerType !== 'touch' || down) [mx, my] = at(e); }, { passive: true });
stage.addEventListener('pointerleave', () => mx = my = -1e4);
stage.addEventListener('pointerdown', e => { if (!e.target.closest('button,a')) down = at(e); });
addEventListener('pointerup', e => { if (!down) return; const [x, y] = at(e), dx = x - down[0], dy = y - down[1];
  if (e.pointerType === 'touch' && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) jump(cur + (dx < 0 ? 1 : -1)); else if (Math.hypot(dx, dy) < 10) tap(x, y);
  down = null; if (e.pointerType === 'touch') mx = my = -1e4; });
addEventListener('pointercancel', () => { down = null; mx = my = -1e4; });

// ---------- hidden extras ----------
// Click a pathogen: a fact. Click the sky in the opening, or type 747: airliner. Type bike: the ride. Type cat.
// Three clicks on one spot: a culture plate. Five quick clicks: chain reaction. Type nextflow, aurora, or g for a Gram stain.
const EG = { found: new Set(), cat: null, plane: null, bike: null, dish: null, aurora: false, gram: false, clicks: [], keys: '', gT: 0, idle: 0, rode: false }, TOTAL = 9;
let SH = null, toastT = 0, factT = 0; const toastEl = $('toast'), factEl = $('fact');
function found(n, title){ const fresh = !EG.found.has(n); EG.found.add(n); toastEl.innerHTML = `<b>${title}</b>${fresh ? ` · ${EG.found.size} of ${TOTAL} found` : ''}`; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 3400); hold = 0; }
const FACTS = ['Its RNA genome is about 30,000 bases long, one of the largest of any RNA virus.', 'One of the most contagious viruses known: one case can infect 12 to 18 susceptible people.', 'A large DNA virus, with a genome of about 197,000 bases.', 'Its genome comes in eight separate segments, which can reshuffle when two strains infect the same cell.', 'Carbapenemase genes often travel on plasmids, so resistance can jump between bacterial species.', 'Grows in grape-like clusters. Staphyle is Greek for a bunch of grapes.', 'Forms tough spores that survive alcohol hand rub, which is why soap and water matter.', 'Divides only about once a day, so culture takes weeks. Genomics can get answers faster.'];
function fact(o){ const q = OPEN[o]; factEl.innerHTML = `<b style="color:${COL[o]}">${ORG[o].n}</b>${FACTS[o]}`; const w = phone ? 220 : 260; factEl.style.width = w + 'px'; const h = factEl.offsetHeight, x = clamp(q.x - w / 2, 12, W - w - 12), y = q.low + 30 + h > H - 90 ? q.y - q.r - h - 6 : q.low + 28; factEl.style.transform = `translate(${x}px,${Math.max(56, y)}px)`; factEl.classList.add('on'); clearTimeout(factT); factT = setTimeout(() => factEl.classList.remove('on'), 5500); found(1, 'Pathogen facts'); hold = -4; }

// shapes drawn off screen and cut into short strokes; the red channel marks each part
function strokes(w, h, paint, row, R_){
  const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); const x = c.getContext('2d', { willReadFrequently: true }); x.lineCap = x.lineJoin = 'round'; paint(x);
  const d = x.getImageData(0, 0, c.width, c.height).data, out = [];
  for (let y = 0; y < c.height; y += row){ const yy = Math.round(y); let a = -1, g0 = -1;
    for (let X = 0; X <= c.width; X++){ const k = (yy * c.width + X) * 4, on = X < c.width && d[k + 3] > 128, g = on ? Math.round((d[k] - 40) / 25) : -1;
      if (on && a < 0){ a = X; g0 = g; } else if (a >= 0 && (!on || g !== g0)){ let p = a; while (p < X - 1){ let L = Math.min(X - p, 3 + R_() * 6); if (X - p - L < 2.5) L = X - p; out.push([p + L / 2 - w / 2, yy - h / 2, Math.max(1.2, L - 1), g0]); p += L; } a = on ? X : -1; g0 = g; } } }
  return out;
}
const pc = g => `rgb(${40 + g * 25},0,0)`;
function makeExtras(){
  const R_ = rng(61), k = phone ? .66 : 1, cw = 170 * k, ch = 118 * k, pw = 230 * k, ph = 190 * k, bw = 170 * k, bh = 106 * k, wr = bh * .3;
  const cat = strokes(cw, ch, x => {
    const el = (a, b, c, d, e) => { x.beginPath(); x.ellipse(cw * a, ch * b, c, d, e, 0, TAU); x.fill(); };
    x.fillStyle = pc(0); el(.46, .56, cw * .23, ch * .14, -.04); el(.64, .47, cw * .08, ch * .13, -.5); el(.75, .32, ch * .13, ch * .115, 0);
    [[[.69, .26], [.695, .09], [.745, .22]], [[.77, .22], [.82, .08], [.835, .27]]].forEach(t => { x.beginPath(); t.forEach(p => x.lineTo(cw * p[0], ch * p[1])); x.fill(); }); el(.835, .36, cw * .03, ch * .035, 0);
    x.strokeStyle = pc(1); x.lineWidth = ch * .045; x.beginPath(); x.moveTo(cw * .25, ch * .52); x.bezierCurveTo(cw * .1, ch * .58, cw * .03, ch * .36, cw * .1, ch * .14); x.stroke();
    [[.6, 2], [.545, 3], [.335, 2], [.28, 3]].forEach(([q, g]) => { x.strokeStyle = pc(g); x.lineWidth = cw * .028; x.beginPath(); x.moveTo(cw * q, ch * .62); x.lineTo(cw * (q + .005), ch * .9); x.stroke(); });
  }, 2.5, R_);
  const plane = strokes(pw, ph, x => {
    x.fillStyle = pc(0); const poly = t => { x.beginPath(); t.forEach(p => x.lineTo(pw * p[0], ph * p[1])); x.fill(); };
    x.beginPath(); x.roundRect(pw * .06, ph * .46, pw * .88, ph * .08, ph * .04); x.fill();
    poly([[.56, .47], [.36, .03], [.3, .05], [.42, .47]]); poly([[.56, .53], [.36, .97], [.3, .95], [.42, .53]]); poly([[.17, .47], [.08, .29], [.05, .3], [.11, .47]]); poly([[.17, .53], [.08, .71], [.05, .7], [.11, .53]]);
    x.fillStyle = pc(1); [[.47, .32], [.4, .18], [.47, .68], [.4, .82]].forEach(([a, b]) => { x.beginPath(); x.ellipse(pw * a, ph * b, pw * .04, ph * .02, 0, 0, TAU); x.fill(); });
  }, 2.4, R_);
  const bike = strokes(bw, bh, x => {
    [[.2, 1], [.8, 2]].forEach(([a, g]) => { x.strokeStyle = pc(g); x.lineWidth = 3.2 * k; x.beginPath(); x.arc(bw * a, bh * .68, wr, 0, TAU); x.stroke(); x.lineWidth = 1.3; for (let n = 0; n < 3; n++){ const q = n * Math.PI / 3; x.beginPath(); x.moveTo(bw * a - Math.cos(q) * wr, bh * .68 - Math.sin(q) * wr); x.lineTo(bw * a + Math.cos(q) * wr, bh * .68 + Math.sin(q) * wr); x.stroke(); } });
    x.strokeStyle = pc(0); x.lineWidth = 3.4 * k; const seg = (a, b) => { x.beginPath(); x.moveTo(bw * a[0], bh * a[1]); x.lineTo(bw * b[0], bh * b[1]); x.stroke(); }, rear = [.2, .68], bb = [.46, .7], seat = [.39, .27], head = [.7, .27];
    [[rear, bb], [bb, seat], [seat, rear], [seat, head], [head, bb], [head, [.8, .68]], [[.33, .2], [.45, .2]], [seat, [.39, .2]], [head, [.73, .16]], [[.73, .16], [.82, .17]]].forEach(q => seg(...q));
    x.beginPath(); x.moveTo(bw * .82, bh * .17); x.quadraticCurveTo(bw * .88, bh * .2, bw * .83, bh * .32); x.stroke();
  }, 2.3, R_);
  const trail = Array.from({ length: phone ? 260 : 480 }, (_, n) => [n, R_()]);
  SH = { cat, plane, bike, trail, cw, ch, pw, ph, bw, bh, wr, eng: [[.43, .32], [.36, .18], [.43, .68], [.36, .82]].map(q => [(q[0] - .5) * pw, (q[1] - .5) * ph]), wh: [[-.3 * bw, .18 * bh], [.3 * bw, .18 * bh]] };
}
// the cat and the bike keep to a strip that clears the headline: low on a wide screen, just above the text on a phone
const groundY = h => phone ? H - 66 - caps[cur].offsetHeight - 14 - h / 2 : H * .84;
const startCat = () => { if (!EG.cat) EG.cat = { age: 0, x: -80, dir: 1, dist: 0, state: 'walk', sit: 0 }; }, startBike = () => { if (!EG.bike) EG.bike = { age: 0, dur: phone ? 7 : 10 }; }, startPlane = () => { if (!EG.plane) EG.plane = { age: 0, dur: 7.5 }; };
const planeAt = a => [-SH.pw + (W + 2 * SH.pw) * a / 7.5, H * .16 + Math.sin(a * .7) * 8];
function stepExtras(dt){
  const c = EG.cat;
  if (c){
    c.age += dt; const near = my > H * .4 && Math.abs(mx - c.x) < 320; let v = 46;
    if (c.age > 16){ c.state = 'leave'; c.dir = 1; v = 116; }
    else if (c.state === 'sit'){ v = 0; if ((c.sit -= dt) < 0) c.state = 'walk'; }
    else if (near){ const d = mx - c.x; c.dir = d >= 0 ? 1 : -1; if (Math.abs(d) < 40){ c.state = 'sit'; c.sit = 2.6; v = 0; } else v = 120; }
    else if (c.x > W + 60) c.dir = -1; else if (c.x < -60) c.dir = 1;
    c.x += c.dir * v * dt; c.dist += v * dt; if (c.state === 'leave' && c.x > W + 140) EG.cat = null;
  }
  if (EG.bike && (EG.bike.age += dt) > EG.bike.dur) EG.bike = null;
  if (EG.plane && (EG.plane.age += dt) > EG.plane.dur + 3) EG.plane = null;
  if (EG.dish && (EG.dish.age += dt) > 7) EG.dish = null;
  // left alone at the opening: the bike rides through, and the cat may follow
  if (cur === 0 && !playing && !reduce){ EG.idle += dt; if (EG.idle > 9 && !EG.rode){ EG.rode = true; startBike(); } if (EG.idle > 4 && EG.idle < 4.1 && EG.found.size > 2) startCat(); } else EG.idle = 0;
}
function drawExtras(){
  const T = clock, put = (list, col, al, w) => { lc.globalAlpha = al; lc.strokeStyle = col; lc.lineWidth = w; lc.beginPath(); for (const q of list){ lc.moveTo(q[0] - q[2] / 2, q[1]); lc.lineTo(q[0] + q[2] / 2, q[1]); } lc.stroke(); }, spin = (x, y, cx, cy, a) => { const dx = x - cx, dy = y - cy, C_ = Math.cos(a), S_ = Math.sin(a); return [cx + dx * C_ - dy * S_, cy + dx * S_ + dy * C_]; };
  sc.clearRect(0, 0, W, H);
  if (EG.aurora && !reduce){ sc.globalCompositeOperation = 'lighter';
    [['63,208,201', .11, 0], ['126,220,138', .085, 1.7], ['180,155,255', .06, 3.1]].forEach(([rgb, a, p]) => { for (let k = 0; k < 3; k++){ const y0 = H * (.12 + k * .06), g = sc.createLinearGradient(0, y0 - 80, 0, y0 + 120); g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(.5, `rgba(${rgb},${a / (k + 1)})`); g.addColorStop(1, `rgba(${rgb},0)`); sc.strokeStyle = g; sc.lineWidth = 70 - k * 15; sc.beginPath(); for (let x = 0; x <= W + 16; x += 16) sc.lineTo(x, y0 + Math.sin(x * .004 + T * .25 + p + k) * 40 + Math.sin(x * .011 - T * .4 + p) * 14); sc.stroke(); } });
    sc.globalCompositeOperation = 'source-over'; }
  const c = EG.cat;
  if (c){ const sit = c.state === 'sit', y0 = c.y = groundY(SH.ch), body = [], tail = [];
    for (const s of SH.cat){ let [x, y, l, g] = s; if (g > 1 && !sit){ const p = Math.sin(c.dist * .11) * (g === 2 ? 1 : -1); x += p * 3.5; y -= Math.max(0, p) * 2; } if (g === 1) [x, y] = spin(x, y, -SH.cw * .27, 0, Math.sin(T * (sit ? 6 : 3)) * (sit ? .45 : .25)); (g === 1 ? tail : body).push([c.x + x * c.dir, y0 + y + (sit ? 0 : Math.sin(c.dist * .22) * .8), l]); }
    const w = clamp(c.age / .8); put(body, '#E8EEF0', .8 * w, 1.5); put(tail, '#B9CAD2', .8 * w, 1.5); }
  const b = EG.bike;
  if (b){ const v = (W + 2 * SH.bw) / b.dur, dist = b.age * v, x0 = b.x = -SH.bw + dist, y0 = b.y = groundY(SH.bh), frame_ = [], wheel = [];
    for (const s of SH.bike){ let [x, y, l, g] = s; if (g) [x, y] = spin(x, y, SH.wh[g - 1][0], SH.wh[g - 1][1], dist / SH.wr); (g ? wheel : frame_).push([x0 + x, y0 + y, l]); }
    const w = clamp(b.age / .4) * clamp((b.dur - b.age) / .4); put(frame_, '#E8EEF0', .9 * w, 1.6); put(wheel, '#8FA9B5', .9 * w, 1.5); }
  const p = EG.plane;
  if (p){ if (p.age < p.dur){ const [x0, y0] = planeAt(p.age); put(SH.plane.map(s => [x0 + s[0], y0 + s[1], s[2]]), '#E8EEF0', .85, 1.6); }
    const bands = [[], [], [], []]; for (const [n, r_] of SH.trail){ const tau = n / SH.trail.length * 2.8, a = p.age - tau; if (a < 0 || a > p.dur) continue; const [x0, y0] = planeAt(a), e = SH.eng[n % 4]; bands[Math.min(3, Math.floor(tau / .7))].push([x0 + e[0] - 6 - (r_ - .5) * 6, y0 + e[1] + tau * 5 + Math.sin(tau * 3 + n) * tau * 2.5, 6 + tau * 3]); }
    bands.forEach((q, k) => put(q, '#E8EEF0', .45 * (1 - (k + .5) / 4), 1.4 + k * .35)); }
  const d = EG.dish;
  if (d){ const al = clamp(d.age / .4) * clamp((7 - d.age) / .8), grow = ease(clamp(d.age / 2.4)); lc.globalAlpha = al; lc.fillStyle = 'rgba(233,201,143,.08)'; lc.strokeStyle = 'rgba(232,238,240,.55)'; lc.lineWidth = 1.5; lc.beginPath(); lc.arc(d.x, d.y, d.r, 0, TAU); lc.fill(); lc.stroke(); lc.strokeStyle = 'rgba(232,238,240,.25)'; lc.beginPath(); lc.arc(d.x, d.y, d.r + 5, 0, TAU); lc.stroke();
    d.col.forEach(q => { const n = Math.round(q.r * 4), L = []; for (let k = 0; k < n; k++){ const rr = Math.sqrt((k + .5) / n) * q.r * grow, th = k * 2.399; L.push([d.x + q.x + Math.cos(th) * rr, d.y + q.y + Math.sin(th) * rr, 3]); } put(L, q.c, .85 * al, 1.6); }); }
}
function tap(x, y){
  hold = Math.min(hold, 0); const c = EG.cat, b = EG.bike, now = performance.now() / 1000;
  if (c && Math.abs(x - c.x) < SH.cw * .5 && Math.abs(y - c.y) < SH.ch * .5){ ripple(x, y); found(8, 'Mrrp.'); return; }
  if (b && Math.abs(x - b.x) < SH.bw * .5 && Math.abs(y - b.y) < SH.bh * .5){ found(10, 'Out for a ride: opening the Gear Up 4 CF page'); setTimeout(() => location.href = 'personal-projects/gearup4cf/', 1100); return; }
  ripple(x, y); EG.clicks.push({ t: now, x, y }); EG.clicks = EG.clicks.filter(q => now - q.t < 1.6);
  if (EG.clicks.length > 4 && EG.clicks.some(q => Math.hypot(q.x - x, q.y - y) > 60)){ EG.clicks = []; for (let k = 0; k < 9; k++) setTimeout(() => ripple(W * (.08 + Math.random() * .84), H * (.08 + Math.random() * .84)), 150 + k * 190); found(12, 'Chain reaction'); return; }
  if (!EG.dish && EG.clicks.filter(q => now - q.t < .9 && Math.hypot(q.x - x, q.y - y) < 30).length > 2){ const r_ = phone ? 52 : 72; factEl.classList.remove('on'); EG.dish = { x, y, r: r_, age: 0, col: Array.from({ length: 7 }, (_, k) => { const a = k * 2.4 + Math.random(), q = Math.sqrt(Math.random()) * r_ * .62; return { x: Math.cos(a) * q, y: Math.sin(a) * q, r: 6 + Math.random() * 11, c: ['#E8EEF0', '#E9C98F', '#FFD166'][k % 3] }; }) }; found(5, 'Something is growing'); return; }
  if (cur === 0 && u >= 1 && EG.clicks.length === 1){ const o = OPEN.findIndex(q => Math.hypot(q.x - x, q.y - y) < q.r); if (o >= 0) fact(o); else if (y < H * .2){ startPlane(); found(9, 'Cleared for take-off'); } }
}
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1 || !inStory()) return;
  EG.keys = (EG.keys + e.key.toLowerCase()).slice(-12); clearTimeout(EG.gT); const typed = w => EG.keys.endsWith(w) && !(EG.keys = '');
  if (typed('747')){ startPlane(); found(9, 'Cleared for take-off'); } else if (typed('meow') || typed('cat')){ startCat(); found(8, 'Here, kitty'); } else if (typed('bike') || typed('ride')){ startBike(); found(10, 'Out for a ride'); }
  else if (typed('nextflow')){ jump(BEATS.findIndex(b => b.step === 3)); found(7, 'nextflow run'); } else if (typed('aurora')){ EG.aurora = !EG.aurora; found(13, EG.aurora ? 'Northern lights' : 'Northern lights off'); }
  else if (EG.keys.endsWith('g')) EG.gT = setTimeout(() => { EG.gram = !EG.gram; const P_ = '#9A7BFF', G_ = '#8FA9B5', C_ = EG.gram ? [G_, G_, G_, G_, '#FF7FB0', P_, P_, G_, '#FF7FB0', G_] : COL; gl.useProgram(P1.p); gl.uniform3fv(P1.u.uCol, C_.flatMap(hex)); found(4, EG.gram ? 'Gram stain: purple positive, pink negative, grey no stain' : 'Stain washed off'); }, 450);
});
{ const h = new Date().getHours(); if ((h >= 21 || h < 5) && !reduce){ EG.aurora = true; setTimeout(() => found(13, 'Northern lights, for the night owls'), 1600); } }

const PACE = .85;                                   // below 1 is quicker; scales how long every scene stays up
function step(dt){
  clock += reduce ? 0 : dt; const B = BEATS[cur];
  if (u < 1) u = Math.min(1, u + dt / B.move); else if (playing){ hold += dt / PACE; if (hold > B.hold){ if (cur < BEATS.length - 1) jump(cur + 1); else setPlay(false); } }
  const e = ease(u), go_ = (a, b) => a === b ? b : lerp(a, b, u);
  cusN = go_(cus0, B.cus ? 1 : 0); flatN = lerp(flat0, B.flat, e); if (abN < 1) abN = Math.min(1, abN + dt / B.move);
  if (B.cus){ cwN = cus0 < .02 ? B.cw : lerp(cw0, B.cw, e); if (B.prog && u > .6) progN = Math.min(1, progN + dt / B.prog / PACE); return; }
  mixN = go_(mix0, B.mix); treeN = go_(tree0, B.tree); if (B.fl) flN = B.fl.map((q, i) => lerp(fl0[i], q, e));
  now_ = B.tf.map((q, o) => { const r = {}; KEYS.forEach(k => r[k] = lerp(from[o][k], q[k], e)); return r; });
}
function draw(){
  const t = clock; px += ((mx > 0 ? mx / W - .5 : 0) - px) * .05; py += ((my > 0 ? my / H - .5 : 0) - py) * .05;
  const f = camZ / (H / 2), n = 20, fr = 8000, pr = [f * H / W,0,0,0, 0,f,0,0, 0,0,(fr + n) / (n - fr),-1, 0,0,2 * fr * n / (n - fr),0];
  // trees hold still and square to the screen; everything else drifts
  const flat = 1 - flatN, v = rot((py * .1 + Math.sin(t * .21) * .02) * flat, (px * .16 + Math.sin(t * .16) * .035) * flat, 0); v[14] = -camZ; const vp = mul(pr, v);
  const M = now_.map((q, o) => model({ ...q, rz: q.rz + (o < 4 ? 0 : Math.sin(t * .22 + o) * (BEATS[cur].tree ? 0 : BEATS[cur].step > 7 ? .05 : .16)), ry: q.ry + Math.sin(t * .3 + o * 1.3) * .07 * flat }));
  gl.bindFramebuffer(gl.FRAMEBUFFER, FBO[0].f); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(P1.p); gl.bindVertexArray(v1);
  const U = P1.u; gl.uniformMatrix4fv(U.uVP, false, vp); const all = new Float32Array(144); M.forEach((m, o) => all.set(m, o * 16)); gl.uniformMatrix4fv(U.uM, false, all);
  gl.uniform4fv(U.uO, now_.flatMap(q => [q.al, q.hl, q.wd, q.fr])); gl.uniform4fv(U.uP, now_.flatMap(q => [q.sn, q.bo, q.ds, q.tp]));
  gl.uniform2f(U.res, W, H); gl.uniform2f(U.mouse, mx, H - my); gl.uniform4fv(U.box, box); gl.uniform4fv(U.rip, rip); gl.uniform1f(U.T, t); gl.uniform1f(U.uMix, mixN); gl.uniform1f(U.uTree, treeN); gl.uniform1f(U.uCus, cusN); gl.uniform1f(U.uAB, abN); gl.uniform1f(U.uProg, progN); gl.uniform1f(U.uLo, BEATS[cur].lo || 0); gl.uniform1f(U.uCw, cwN); gl.uniform3fv(U.uFl, flN); gl.uniform3fv(U.uRy, route.y); gl.uniform1f(U.uRh, route.h); gl.uniform1f(U.uFan, phone ? 1 : 0); gl.uniform1f(U.uDim, phone ? .8 : 1); gl.uniform1f(U.camZ, camZ); gl.uniform1f(U.dpr, dpr);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
  // soft glow, blurred at a third of the size
  gl.disable(gl.BLEND); gl.bindVertexArray(v2); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, FBO[0].t); gl.generateMipmap(gl.TEXTURE_2D); gl.useProgram(PB.p); gl.uniform1i(PB.u.tex, 0); gl.viewport(0, 0, FBO[1].w, FBO[1].h);
  [[1, 0, 1, 0], [2, 1, 0, 1], [1, 2, 1.4, 0], [2, 1, 0, 1.4], [1, 2, 1.9, 0], [2, 1, 0, 1.9]].forEach(([to, src, x, y]) => { gl.bindFramebuffer(gl.FRAMEBUFFER, FBO[to].f); gl.bindTexture(gl.TEXTURE_2D, FBO[src].t); gl.uniform2f(PB.u.d, x / FBO[1].w, y / FBO[1].h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); });
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(PC.p); gl.uniform1i(PC.u.tex, 0); gl.uniform1i(PC.u.glow, 1);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, FBO[2].t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, FBO[0].t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  // labels and leader lines follow the genomes
  lc.clearRect(0, 0, W, H); const a = clamp((u - .55) / .4);
  BEATS[cur].labs.forEach(l => {
    if (l.free){ l.el.style.transform = `translate(${l.x}px,${l.y}px) translate(${(l.ax || 0) * 100}%,${(l.ay || 0) * 100}%)`; return; } if (!l.at) return;
    const p = project(vp, M[l.org], ANCH[l.at]);
    if (l.x === undefined){ l.el.style.transform = `translate(${p[0] + (l.dx || 0)}px,${p[1] + (l.dy || 0)}px) translate(${(l.ax || 0) * 100}%,${(l.ay || 0) * 100}%)`; return; }
    const w = l.el._w, h = l.el.offsetHeight, x = l.x + (l.ax || 0) * w; l.el.style.transform = `translate(${x}px,${l.y}px)`;
    const sx = l.under ? x + w * l.ex : l.ex ? x + w + 6 : x - 6, sy = l.under ? l.y + h + 4 : l.y + 11;
    lc.globalAlpha = a; lc.strokeStyle = '#FFD166'; lc.fillStyle = '#FFD166'; lc.lineWidth = 1.2; lc.beginPath(); lc.moveTo(sx, sy); lc.lineTo(p[0], p[1]); lc.stroke(); lc.beginPath(); lc.arc(p[0], p[1], 2.6, 0, TAU); lc.fill();
  });
  if (BEATS[cur].draw){ BEATS[cur].draw(lc, a, progN); lc.globalAlpha = 1; }
  if (BEATS[cur].bracket){ const g = BEATS[cur].bracket, p0 = project(vp, M[MRSA], ANCH.c0), p1 = project(vp, M[MRSA], ANCH.c1), x = p0[0] + g; lc.globalAlpha = a; lc.strokeStyle = '#FFD166'; lc.lineWidth = 1.4; lc.beginPath(); lc.moveTo(x - 6, p0[1] - 5); lc.lineTo(x, p0[1] - 5); lc.lineTo(x, p1[1] + 5); lc.lineTo(x - 6, p1[1] + 5); lc.stroke(); }
  const sb = BEATS[cur].bar;
  if (sb){ lc.globalAlpha = a; lc.strokeStyle = '#E8EEF0'; lc.lineWidth = 1.5; lc.beginPath(); lc.moveTo(sb[0], sb[1] - 4); lc.lineTo(sb[0], sb[1] + 4); lc.moveTo(sb[0], sb[1]); lc.lineTo(sb[0] + sb[2], sb[1]); lc.moveTo(sb[0] + sb[2], sb[1] - 4); lc.lineTo(sb[0] + sb[2], sb[1] + 4); lc.stroke(); }
  lc.globalAlpha = 1; drawExtras(); lc.globalAlpha = 1;
}
let last = null, want = 0, wantT = 0, slow = 0;
function frame(ms){
  if (dead) return; requestAnimationFrame(frame);
  const t = ms / 1000, end = story.offsetTop + span();
  nav.classList.toggle('solid', scrollY > end - 10); nav.classList.toggle('scrolled', cur > 0 || scrollY > end - 10);
  if (stage.getBoundingClientRect().bottom < 1){ last = null; if (playing) setPlay(false); return; }        // scrolled past: rest
  const real = last === null ? 0 : t - last, dt = Math.min(.12, real); last = t;
  // slow graphics: draw at a lower resolution rather than stutter
  slow = real > .034 && real < .5 ? slow + 1 : Math.max(0, slow - 2);
  if (slow > 45 && sharp > 1){ sharp = sharp > 1.5 ? 1.5 : 1; slow = 0; const d = Math.min(sharp, devicePixelRatio || 1); if (d !== dpr){ dpr = d; sizeCanvases(); } }
  const k = atScroll(); if (k !== want){ want = k; wantT = t; }
  if (k !== cur && !skipping && t - wantT > .06){ takeOver(); go(k); }
  step(dt); stepExtras(dt); draw();
  const open = cur === 0 && u >= 1, over = cur === BEATS.length - 1 && !playing && u >= 1; hint.classList.toggle('on', !phone && (open || over));
  const say = over ? 'Scroll to explore ↓' : hint.dataset.open; if (hint.textContent !== say) hint.textContent = say;
}
// a phone's address bar sliding away must not restart anything, so only a real change of size counts
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (dead || (stage.clientWidth === W && stage.clientHeight === H)) return; const s = BEATS[cur].step, away = scrollY > story.offsetTop + span() + 4; setHeight(); layout(); makeExtras(); now_ = null; const k = BEATS.findIndex(b => b.step === s); go(k, true); if (!away) jump(k); }, 150); });
Promise.race([document.fonts.load('800 40px Archivo'), new Promise(r => setTimeout(r, 1500))]).catch(() => {}).finally(() => {
  layout(); makeExtras(); const k = atScroll(); if (scrollY > story.offsetTop + 8) playing = false;
  if (k === 0 && !reduce){ go(1, true); go(0); } else go(k, true);      // from the top: loose reads gather into the eight pathogens
  setPlay(playing); requestAnimationFrame(frame);
});
})();
