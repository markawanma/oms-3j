(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('lunar-javascript'));
  else root.GemBalance = factory(root);
})(typeof self !== 'undefined' ? self : this, function (lib) {
'use strict';
// GEM BALANCE reference engine v0.5 — pure functions, runs in the browser, no server, no storage.
// Layer A = published BaZi methods · Layer B = GEM BALANCE rules · Layer C = symbolic gem mapping.
const Solar = lib.Solar;

const CONFIG = {
  version: 'gb-0.5',
  trueSolarTime: true, // longitude + equation of time, for day/hour pillars
  ziSect: 1,           // 1 = the day changes at 23:00, 2 = at 00:00
  boundaryMinutes: 15, // warn when this close to an hour-pillar boundary
  dayScore: { careful: [25, 44], normal: [45, 69], support: [70, 95] } // the label picks the band
};

const EL = ['wood', 'fire', 'earth', 'metal', 'water']; // each generates the next one
const STEM = {};
'甲乙丙丁戊己庚辛壬癸'.split('').forEach((s, i) => { STEM[s] = Math.floor(i / 2); });
// Hidden stems, main qi first
const HIDDEN = { 子: '癸', 丑: '己癸辛', 寅: '甲丙戊', 卯: '乙', 辰: '戊乙癸', 巳: '丙庚戊',
  午: '丁己', 未: '己丁乙', 申: '庚壬戊', 酉: '辛', 戌: '戊辛丁', 亥: '壬甲' };
const SPLIT = { 1: [1], 2: [0.7, 0.3], 3: [0.6, 0.3, 0.1] };
// Position weights of the percentage method (source: 8zi.tw)
const W = { year: [8, 8], month: [12, 36], day: [12, 16], hour: [10, 10] };

const GEMS = [
  { id: 'peridot', name: 'Peridot', th: 'เพริดอต', element: 'wood' },
  { id: 'garnet', name: 'Garnet', th: 'โกเมน', element: 'fire',
    symbolic_polarity: 'yang', symbolic_profile: 'active', intention: ['confidence', 'passion', 'action'] },
  { id: 'amethyst', name: 'Amethyst', th: 'อเมทิสต์', element: 'fire',
    symbolic_polarity: 'yin', symbolic_profile: 'gentle', intention: ['mindfulness', 'awareness', 'focus'] },
  { id: 'citrine', name: 'Citrine', th: 'ซิทริน', element: 'earth' },
  { id: 'white_topaz', name: 'White Topaz', th: 'โทแพซขาว', element: 'metal' },
  { id: 'blue_topaz', name: 'Blue Topaz', th: 'โทแพซฟ้า', element: 'water' }
];
// Intention -> element relative to the Day Master (0 peer, 1 output, 2 wealth, 3 officer, 4 resource)
// null = no BaZi element is claimed for this goal
const GOAL = { balance: null, wealth: 2, career: 3, expression: 1, learning: 4, confidence: null, focus: null };
// Goal -> which of two gems of the SAME element comes first. Never changes a status. (GEM BALANCE rule)
const POLARITY = { confidence: 'yang', wealth: 'yang', career: 'yang', expression: 'yang', focus: 'yin', learning: 'yin' };
const RANK = { recommended: 0, suitable: 1, caution: 2, not_recommended: 3 };

const MIN = 60000;
function equationOfTime(ms) {
  const d = new Date(ms);
  const n = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
  const b = 2 * Math.PI * (n - 81) / 364;
  return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
}
function eightChar(ms) { // ms holds wall-clock fields as if they were UTC
  const d = new Date(ms);
  const e = Solar.fromYmdHms(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(),
    d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()).getLunar().getEightChar();
  e.setSect(CONFIG.ziSect);
  return e;
}

// b = { y, m, d, hh, mm, lon, tz } — hh undefined means the birth time is unknown
function pillars(b) {
  const tz = b.tz === undefined ? 7 : b.tz;
  const known = b.hh !== undefined && b.hh !== null;
  const wall = Date.UTC(b.y, b.m - 1, b.d, known ? b.hh : 12, known ? b.mm || 0 : 0);
  // The library's solar terms are in China time (UTC+8), so year/month must be read at UTC+8.
  const cn = eightChar(wall + (8 - tz) * 60 * MIN);
  const shift = CONFIG.trueSolarTime && known ? (b.lon - tz * 15) * 4 + equationOfTime(wall) : 0;
  const local = eightChar(wall + shift * MIN);
  const minuteOfDay = known ? (((b.hh * 60 + (b.mm || 0) + shift) % 1440) + 1440) % 1440 : null;
  const toEdge = known ? Math.min((minuteOfDay + 60) % 120, 120 - (minuteOfDay + 60) % 120) : null;
  return {
    year: cn.getYear(), month: cn.getMonth(), day: local.getDay(), hour: known ? local.getTime() : null,
    solarShiftMinutes: Math.round(shift), nearHourBoundary: known && toEdge <= CONFIG.boundaryMinutes
  };
}

function strength(p) {
  const dm = STEM[p.day[0]];
  const helps = (el) => el === dm || (el + 1) % 5 === dm; // peer or resource
  const keys = ['year', 'month', 'day', 'hour'].filter((k) => p[k]);
  // Three conditions: used to explain the result and as a cross-check
  const deLing = helps(STEM[HIDDEN[p.month[1]][0]]);
  const deDi = keys.some((k) => HIDDEN[p[k][1]].split('').some((s) => STEM[s] === dm));
  const deShi = keys.filter((k) => k !== 'day').some((k) => helps(STEM[p[k][0]]));
  const count = [deLing, deDi, deShi].filter(Boolean).length;
  // Weighted share of supporting elements: decides the level (45-55 = balanced)
  let sum = 0, all = 0;
  keys.forEach((k) => {
    const h = HIDDEN[p[k][1]].split('');
    all += W[k][0] + W[k][1];
    if (helps(STEM[p[k][0]])) sum += W[k][0];
    h.forEach((s, i) => { if (helps(STEM[s])) sum += W[k][1] * SPLIT[h.length][i]; });
  });
  const pct = sum / all * 100;
  const level = pct >= 55 ? 'strong' : pct < 45 ? 'weak' : 'balanced';
  return { deLing, deDi, deShi, pct: Math.round(pct * 10) / 10,
    level, crossCheck: level === 'balanced' || (level === 'strong') === (count >= 2), special: pct >= 75 || pct < 25 };
}

// Share of each element in the chart, with the same weights as strength().
// Whole numbers that add up to 100. A description of the chart, NOT a list of what to add.
function shares(p) {
  const v = [0, 0, 0, 0, 0];
  ['year', 'month', 'day', 'hour'].filter((k) => p[k]).forEach((k) => {
    const h = HIDDEN[p[k][1]].split('');
    v[STEM[p[k][0]]] += W[k][0];
    h.forEach((s, i) => { v[STEM[s]] += W[k][1] * SPLIT[h.length][i]; });
  });
  const t = v.reduce((a, b) => a + b), x = v.map((n) => n / t * 100), out = x.map(Math.floor);
  const left = 100 - out.reduce((a, b) => a + b);
  x.map((n, i) => [n - out[i], i]).sort((a, b) => b[0] - a[0]).slice(0, left).forEach((q) => { out[q[1]] += 1; });
  return Object.fromEntries(EL.map((e, i) => [e, out[i]]));
}

function climate(p) { // simplified seasonal adjustment
  if ('亥子丑'.includes(p.month[1])) return 'fire';
  if ('巳午未'.includes(p.month[1])) return 'water';
  return null;
}

function analyse(p, goal) {
  if (!(goal in GOAL)) throw new Error('unknown goal: ' + goal);
  const dm = STEM[p.day[0]], s = strength(p), cl = climate(p);
  const roles = { strong: [1, 2, 3], weak: [4, 0], balanced: [] }[s.level];
  const useful = roles.map((r) => EL[(dm + r) % 5]);
  const goalEl = GOAL[goal] === null ? null : EL[(dm + GOAL[goal]) % 5];
  const gems = GEMS.map((g) => {
    const why = [];
    const fit = useful.includes(g.element), warm = g.element === cl, aim = g.element === goalEl;
    if (fit) why.push('supports_' + s.level); if (warm) why.push('season'); if (aim) why.push('goal');
    let status;
    // A goal alone never makes a gem 'recommended' (master spec 5.3)
    if (s.level === 'balanced') status = warm ? 'recommended' : 'suitable';
    else if (fit) status = warm || aim ? 'recommended' : 'suitable';
    else status = warm || aim ? 'caution' : 'not_recommended';
    const lead = Boolean(g.symbolic_polarity) && g.symbolic_polarity === POLARITY[goal];
    return { id: g.id, element: g.element, status, why, lead };
  });
  // Best first; ties: more reasons, then polarity. Equal gems keep the catalogue order and are flagged as a tie.
  const cmp = (x, y) => RANK[x.status] - RANK[y.status] || y.why.length - x.why.length || y.lead - x.lead;
  gems.sort(cmp);
  const top = gems.filter((g) => cmp(gems[0], g) === 0).map((g) => g.id);
  return { version: CONFIG.version, pillars: p, dayMaster: { stem: p.day[0], element: EL[dm] },
    strength: s, shares: shares(p), climate: cl, useful, avoid: useful.length ? EL.filter((e) => !useful.includes(e)) : [], goalElement: goalEl, gems, top };
}

function read(b, goal) {
  if (b.hh !== undefined && b.hh !== null) {
    const r = analyse(pillars(b), goal);
    r.confidence = r.strength.special ? 'low' : r.pillars.nearHourBoundary || !r.strength.crossCheck ? 'medium' : 'high';
    return r;
  }
  // Unknown time: show three pillars, and test all 12 hours to see how far the answer holds.
  const base = pillars(b), byLevel = {};
  for (let h = 0; h < 12; h++) {
    const stem = '甲乙丙丁戊己庚辛壬癸'[('甲乙丙丁戊己庚辛壬癸'.indexOf(base.day[0]) % 5 * 2 + h) % 10];
    const r = analyse(Object.assign({}, base, { hour: stem + '子丑寅卯辰巳午未申酉戌亥'[h] }), goal);
    (byLevel[r.strength.level] = byLevel[r.strength.level] || []).push(r);
  }
  const best = Object.values(byLevel).sort((x, y) => y.length - x.length)[0];
  const r = best[0];
  r.pillars = base;
  r.shares = shares(base); // three known pillars only
  r.strength = { level: r.strength.level, special: best.some((x) => x.strength.special) };
  r.hoursAgree = best.length;
  r.confidence = best.length === 12 && !r.strength.special ? 'medium' : 'low';
  return r;
}
// ---- Daily calendar (GEM BALANCE rule). It never changes the natal result. ----
const BR = '子丑寅卯辰巳午未申酉戌亥';
const clash = (a, b) => (BR.indexOf(a) + 6) % 12 === BR.indexOf(b);          // 六冲
const combine = (a, b) => (BR.indexOf(a) + BR.indexOf(b)) % 12 === 1;        // 六合
const JQ = '立春 惊蛰 清明 立夏 芒种 小暑 立秋 白露 寒露 立冬 大雪 小寒'.split(' ');

// Pillars of a calendar date, read at noon in Thailand
function dayInfo(y, m, d) {
  const e = eightChar(Date.UTC(y, m - 1, d, 12)), lunar = Solar.fromYmdHms(y, m, d, 12, 0, 0).getLunar();
  // A 节 changes the month pillar. Library time is UTC+8, shown here in Thai time.
  let term = null;
  const a = eightChar(Date.UTC(y, m - 1, d, 1)).getMonth(), b = eightChar(Date.UTC(y, m - 1, d + 1, 1)).getMonth();
  if (a !== b) {
    const lo0 = Date.UTC(y, m - 1, d, 1); let lo = 0, hi = 1440;
    while (hi - lo > 1) { const c = (lo + hi) >> 1; if (eightChar(lo0 + c * MIN).getMonth() === a) lo = c; else hi = c; }
    term = { name: JQ[(BR.indexOf(b[1]) + 10) % 12], minute: hi };
  }
  return { year: e.getYear(), month: e.getMonth(), day: e.getDay(), lunarMonth: Math.abs(lunar.getMonth()), leap: lunar.getMonth() < 0, lunarDay: lunar.getDay(), term };
}

function daily(natal, y, m, d) { // natal = result of read(), or null for the general calendar
  const info = dayInfo(y, m, d), stem = EL[STEM[info.day[0]]], branch = EL[STEM[HIDDEN[info.day[1]][0]]];
  const out = Object.assign(info, { stem, branch });
  if (!natal) return out;
  const z = info.day[1], p = natal.pillars, hit = (f) => ['year', 'day'].filter((k) => f(z, p[k][1]));
  out.clash = hit(clash); out.combine = hit(combine);
  out.stemHelps = natal.useful.includes(stem); out.branchHelps = natal.useful.includes(branch);
  const n = out.stemHelps + out.branchHelps;
  out.level = out.clash.length ? 'careful' : n === 2 || (out.combine.length && (n === 1 || !natal.useful.length)) ? 'support' : 'normal';
  // Day score (GEM BALANCE rule): the label picks the band, the share of supporting elements picks the place in it.
  // Same day-pillar weights as strength(). A balanced chart has no supporting element, so it starts mid-band.
  const hid = HIDDEN[z].split(''), helps = (s) => natal.useful.includes(EL[STEM[s]]) ? 1 : 0;
  const share = natal.useful.length ? (W.day[0] * helps(info.day[0]) + W.day[1] * hid.reduce((a, s, i) => a + helps(s) * SPLIT[hid.length][i], 0)) / (W.day[0] + W.day[1]) : 0.5;
  const at = Math.min(1, Math.max(0, share + 0.2 * out.combine.length - 0.2 * Math.max(0, out.clash.length - 1)));
  const [lo, hi] = CONFIG.dayScore[out.level];
  out.score = Math.round(lo + (hi - lo) * at);
  out.role = (EL.indexOf(stem) - EL.indexOf(natal.dayMaster.element) + 5) % 5; // same numbering as GOAL
  // The day may only reorder gems that already suit the natal chart.
  const ok = natal.gems.filter((g) => RANK[g.status] <= 1);
  const pick = ok.find((g) => g.element === stem) || ok.find((g) => g.element === branch);
  out.gem = (pick || ok[0]).id; out.gemWhy = !pick ? 'natal' : pick.element === stem ? 'stem' : 'branch';
  return out;
}

return { daily, read, analyse, pillars, strength, CONFIG, GEMS, GOAL, STEM, EL, HIDDEN };
});
