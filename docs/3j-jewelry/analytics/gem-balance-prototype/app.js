{
const $ = (id) => document.getElementById(id), E = window.GemBalance, KEY = 'gb:v1';
const PV = window.GB_PROVINCES;
const TH = { wood: 'ไม้', fire: 'ไฟ', earth: 'ดิน', metal: 'ทอง', water: 'น้ำ' };
const HAN = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' };
const COL = { peridot: '#8DB62F', garnet: '#A3162B', amethyst: '#8A55BF', citrine: '#E8A91E', white_topaz: '#DDE7EC', blue_topaz: '#3E9BD6' };
const ECOL = { wood: '#5E8C31', fire: '#C23B22', earth: '#B98312', metal: '#8B98A0', water: '#2C78B0' };
const MONTHS = 'มกราคม กุมภาพันธ์ มีนาคม เมษายน พฤษภาคม มิถุนายน กรกฎาคม สิงหาคม กันยายน ตุลาคม พฤศจิกายน ธันวาคม'.split(' ');
const GOALS = [['balance', 'สมดุลโดยรวม'], ['wealth', 'การเงิน'], ['career', 'การงาน'], ['expression', 'การสื่อสาร'], ['learning', 'การเรียนรู้'], ['confidence', 'ความมั่นใจ กล้าลงมือ'], ['focus', 'สติและสมาธิ']];
const SM = '甲乙丙丁戊己庚辛壬癸', BR = '子丑寅卯辰巳午未申酉戌亥', ANI = 'ชวด ฉลู ขาล เถาะ มะโรง มะเส็ง มะเมีย มะแม วอก ระกา จอ กุน'.split(' ');
const GN = Object.fromEntries(GOALS);
const ST = { recommended: 'แนะนำ', suitable: 'เหมาะ', caution: 'ใช้อย่างระวัง', not_recommended: 'ไม่แนะนำ' };
const LV = { strong: 'แข็ง', balanced: 'สมดุล', weak: 'อ่อน' };
const CF = { high: 'สูง', medium: 'ปานกลาง', low: 'ต่ำ' };
const G = E && Object.fromEntries(E.GEMS.map((g) => [g.id, g]));
let cur = null; // { input, goal }
let cal = null; // { y, m, d } shown in the calendar

const gemSvg = (c, x = 0, y = 0, k = 1) => { // round brilliant, light from upper left
  const P = (r, n, o = 0) => Array.from({ length: n }, (_, i) => { const a = (i + o) * 2 * Math.PI / n - Math.PI / 2; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; });
  const o = P(46, 16), m = P(35, 8, .5), t = P(24, 8), s = (a) => a.map((p) => p.map((v) => v.toFixed(1)).join()).join(' ');
  let f = '';
  for (let i = 0; i < 8; i++) {
    const l = Math.cos((i + .5) * Math.PI / 4 + Math.PI / 4), col = l > 0 ? '#fff' : '#000', op = (Math.abs(l) * .3 + .04).toFixed(2);
    f += `<polygon points="${s([o[i * 2], o[i * 2 + 1], o[(i * 2 + 2) % 16], m[i]])}" fill="${col}" opacity="${op}"/><polygon points="${s([t[i], m[i], t[(i + 1) % 8]])}" fill="${col}" opacity="${(op * .6).toFixed(2)}"/>`;
  }
  return `<g transform="translate(${x} ${y}) scale(${k})"><circle cx="50" cy="50" r="47" fill="${c}" stroke="#0003"/>${f}<polygon points="${s(t)}" fill="#fff" opacity=".2"/><path d="M38 33l10-4-6 14z" fill="#fff" opacity=".65"/></g>`;
};
const gem = (id) => `<svg viewBox="0 0 100 100" aria-hidden="true">${gemSvg(COL[id])}</svg>`;
const wheelPos = (i, r) => { const a = i * 2 * Math.PI / 5 - Math.PI / 2; return [160 + r * Math.cos(a), 160 + r * Math.sin(a)]; };
const arcs = (c, id) => [0, 1, 2, 3, 4].map((i) => { const a = i * 72 - 90 + 24, b = i * 72 - 90 + 48, p = (d) => [160 + 112 * Math.cos(d * Math.PI / 180), 160 + 112 * Math.sin(d * Math.PI / 180)]; const [x, y] = p(a), [u, v] = p(b); return `<path d="M${x.toFixed(1)} ${y.toFixed(1)}A112 112 0 0 1 ${u.toFixed(1)} ${v.toFixed(1)}" fill="none" stroke="${c}" stroke-width="3" marker-end="url(#${id})"/>`; }).join('');
const mark = (c, id) => `<defs><marker id="${id}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0l10 5-10 5z" fill="${c}"/></marker></defs>`;

$('art').innerHTML = `<svg viewBox="0 0 320 320" role="img" aria-label="พลอยห้าธาตุเรียงตามวงจร ไม้ ไฟ ดิน ทอง น้ำ">${mark('#E9BE86', 'a1')}${arcs('#E9BE86', 'a1')}${['peridot', 'garnet', 'citrine', 'white_topaz', 'blue_topaz'].map((g, i) => { const [x, y] = wheelPos(i, 112); return gemSvg(COL[g], x - 38, y - 38, .76); }).join('')}<text x="160" y="153" text-anchor="middle" fill="#FFF6EF" font-family="Noto Serif Thai,serif" font-weight="700" font-size="25">ห้าธาตุ</text><text x="160" y="184" text-anchor="middle" fill="#F3D3B0" font-family="Noto Serif Thai,serif" font-size="22">五行</text></svg>`;

const opt = (v, t) => `<option value="${v}">${t}</option>`, rng = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), p2 = (n) => String(n).padStart(2, '0');
const nowY = new Date().getFullYear();
$('dd').innerHTML = opt('', 'วันที่') + rng(1, 31).map((n) => opt(n, n)).join('');
$('mo').innerHTML = opt('', 'เดือน') + MONTHS.map((m, i) => opt(i + 1, m)).join('');
$('yy').innerHTML = opt('', 'ปี พ.ศ.') + rng(1925, nowY).reverse().map((n) => opt(n, n + 543)).join('');
$('hh').innerHTML = opt('', 'ชั่วโมง') + rng(0, 23).map((n) => opt(n, p2(n) + ' น.')).join('');
$('mm').innerHTML = opt('', 'นาที') + rng(0, 59).map((n) => opt(n, p2(n))).join('');
$('pv').innerHTML = opt('', 'เลือกจังหวัด') + PV.map(([n]) => opt(n, n)).join('');
$('goals').innerHTML = GOALS.map(([k, t], i) => `<label><input type="radio" name="goal" id="g-${k}" value="${k}"${i ? '' : ' checked'}>${t}</label>`).join('');

const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.input && s.goal in GN && PV.some((p) => p[0] === s.input.pv) && !check(s.input) ? s : null; } catch (e) { return null; } };
const wipe = () => { try { localStorage.removeItem(KEY); } catch (e) {} };
function check(i) {
  if (!i.y || !i.m || !i.d) return 'กรุณาเลือกวันเกิดให้ครบ';
  const d = new Date(i.y, i.m - 1, i.d);
  if (d.getMonth() !== i.m - 1) return 'ไม่มีวันที่นี้ในปฏิทิน กรุณาตรวจวันเกิดอีกครั้ง';
  if (d > new Date()) return 'วันเกิดยังมาไม่ถึง กรุณาตรวจอีกครั้ง';
  if ((i.hh === null) !== (i.mm === null)) return 'กรุณาเลือกเวลาเกิดให้ครบ หรือกด "ไม่ทราบเวลาเกิด"';
  if (!i.pv) return 'กรุณาเลือกจังหวัดที่เกิด';
  return '';
}
const show = (v) => { ['start', 'form', 'result', 'cal'].forEach((k) => { $('v-' + k).hidden = k !== v; }); $('home').hidden = v === 'start'; if (v === 'start') { const s = load(); $('saved').hidden = !s; if (s) $('savedText').textContent = `เกิด ${when(s.input)} · อยากเสริม${GN[s.goal]}`; } scrollTo(0, 0); };
const when = (i) => `${i.d} ${MONTHS[i.m - 1]} ${i.y + 543} ${i.hh === null ? '(ไม่ทราบเวลา)' : `เวลา ${p2(i.hh)}:${p2(i.mm)} น.`} ${i.pv}`;
const blank = () => { $('f').reset(); $('hh').disabled = $('mm').disabled = false; $('err').hidden = true; show('form'); };
const num = (id) => $(id).value === '' ? null : +$(id).value;

// Traditional image of each Day Master stem
const IMG = ['ต้นไม้ใหญ่', 'ไม้เลื้อยและดอกไม้', 'ดวงอาทิตย์', 'แสงเทียน', 'ภูเขา', 'ดินเพาะปลูก', 'โลหะดิบ', 'อัญมณี', 'มหาสมุทร', 'สายฝน'];
const EN = { wood: 'Wood', fire: 'Fire', earth: 'Earth', metal: 'Metal', water: 'Water' };
const PIC = [
  '<path d="M46 88c2-16 1-26-2-36h12c-3 10-4 20-2 36z" fill="#7A4E2D"/><circle cx="50" cy="32" r="21" fill="#4E7D35"/><circle cx="31" cy="44" r="14" fill="#5E9140"/><circle cx="69" cy="44" r="14" fill="#3F6A2B"/><circle cx="43" cy="26" r="9" fill="#7DB055"/>',
  '<path d="M50 90C30 70 72 58 48 40S56 20 50 12" fill="none" stroke="#5E8C31" stroke-width="5" stroke-linecap="round"/><path d="M44 68c-14 2-20-6-21-14 12-1 20 4 21 14zM58 56c2-13 11-17 20-16 0 11-8 18-20 16z" fill="#6FA53F"/><g fill="#E58AA0"><circle cx="50" cy="17" r="7"/><circle cx="40" cy="24" r="7"/><circle cx="60" cy="24" r="7"/><circle cx="44" cy="34" r="7"/><circle cx="56" cy="34" r="7"/></g><circle cx="50" cy="26" r="5" fill="#F4C542"/>',
  '<g stroke="#E8892B" stroke-width="6" stroke-linecap="round"><path d="M50 8v11M50 81v11M8 50h11M81 50h11M20 20l8 8M72 72l8 8M80 20l-8 8M28 72l-8 8"/></g><circle cx="50" cy="50" r="23" fill="#DA4A26"/><circle cx="43" cy="43" r="11" fill="#F08A4B"/>',
  '<circle cx="50" cy="32" r="27" fill="#F6C96B" opacity=".45"/><path d="M50 10c10 13 13 20 13 27a13 13 0 0 1-26 0c0-7 3-14 13-27z" fill="#E2632C"/><path d="M50 26c5 7 6 10 6 14a6 6 0 0 1-12 0c0-4 1-7 6-14z" fill="#FBE08A"/><path d="M38 54h24v36H38z" fill="#F3E4CF"/><path d="M54 54h8v36h-8z" fill="#DCC6A8"/>',
  '<path d="M6 86L38 26l32 60z" fill="#A97B34"/><path d="M38 26l32 60H46z" fill="#87602A"/><path d="M46 86l24-42 24 42z" fill="#C69748"/><path d="M38 26l9 17-8-4-10 4z" fill="#FFF7E8"/>',
  '<path d="M8 60h84v30H8z" fill="#A5732F"/><path d="M8 60q10-9 21 0t21 0 21 0 21 0v8H8z" fill="#C9954A"/><g stroke="#5E9140" stroke-width="4" stroke-linecap="round" fill="none"><path d="M28 58V40M28 46l-9-8M28 46l9-8M72 58V40M72 46l-9-8M72 46l9-8M50 56V30M50 38l-9-9M50 38l9-9"/></g>',
  '<path d="M20 62l18-34h32l12 22-14 32H34z" fill="#8B98A0"/><path d="M38 28h32L56 50H34z" fill="#C9D3D8"/><path d="M56 50l14-22 12 22-14 32z" fill="#6B7880"/>',
  '<path d="M26 24h48l16 20-40 44L10 44z" fill="#B9C9D2"/><path d="M26 24l10 20H10zM74 24l16 20H64z" fill="#DDE9EE"/><path d="M36 44h28L50 88z" fill="#8FA5B1"/><path d="M36 44l14-20 14 20z" fill="#F4FAFC"/>',
  '<path d="M6 40q11-14 22 0t22 0 22 0 22 0v50H6z" fill="#7DB7DC"/><path d="M6 56q11-14 22 0t22 0 22 0 22 0v34H6z" fill="#3E8BBF"/><path d="M6 72q11-14 22 0t22 0 22 0 22 0v18H6z" fill="#1F608F"/>',
  '<path d="M26 50a16 16 0 0 1 4-31 22 22 0 0 1 41 5 14 14 0 0 1 3 26z" fill="#A9BECB"/><g fill="#3E8BBF"><path d="M30 60q8 11 0 16-8-5 0-16zM50 66q8 11 0 16-8-5 0-16zM70 60q8 11 0 16-8-5 0-16z"/></g>'];
function profile(r) {
  const k = SM.indexOf(r.dayMaster.stem), me = r.dayMaster.element, m = TH[me], lv = r.strength.level, tag = (e) => `<span class="tag" style="background:color-mix(in srgb,${ECOL[e]} 18%,transparent);color:var(--ink)">${TH[e]} ${EN[e]}</span>`;
  const sort = (a) => a.slice().sort((x, y) => (y === r.climate) - (x === r.climate) || (y === r.goalElement) - (x === r.goalElement));
  const up = sort(r.useful), extra = (e, ok) => (e === r.climate ? ` · ${ok ? '' : 'แม้จะ'}เข้ากับฤดูเกิด` : '') + (e === r.goalElement ? ` · ${ok ? '' : 'แม้จะ'}ตรงกับเรื่อง${GN[cur.goal]}` : '');
  const say = (e, ok) => { const d = (E.EL.indexOf(e) - E.EL.indexOf(me) + 5) % 5;
    return (ok ? [`ธาตุเดียวกัน ช่วยเพิ่มกำลังให้ธาตุ${m}`, `ช่วยระบายพลังธาตุ${m}ที่มีมาก`, `ช่วยใช้พลังธาตุ${m}ที่มีมาก`, `ช่วยควบคุมธาตุ${m}ที่มีมาก`, `ให้กำเนิดธาตุ${m} ช่วยเติมกำลัง`] : [`ธาตุ${m}มีมากแล้ว ไม่จำเป็นต้องเพิ่ม`, `ดึงกำลังออกจากธาตุ${m}ที่อ่อนอยู่`, `ทำให้ธาตุ${m}ที่อ่อนอยู่ต้องออกแรง`, `กดธาตุ${m}ที่อ่อนอยู่`, `ยิ่งเติมกำลังให้ธาตุ${m}ที่มีมากแล้ว`])[d] + extra(e, ok); };
  const list = (a, ok) => a.map((e) => `<div class="adv">${tag(e)}<p>${say(e, ok)}</p></div>`).join('');
  return `<section class="card"><div class="phead"><div><span class="soft">โปรไฟล์ธาตุของคุณ</span><h2><span lang="zh">${r.dayMaster.stem}${HAN[me]}</span> ${m}${k % 2 ? 'หยิน' : 'หยาง'}</h2><p class="soft">${k % 2 ? 'Yin' : 'Yang'} ${EN[me]} · เปรียบเหมือน${IMG[k]}</p></div><svg viewBox="0 0 100 100" role="img" aria-label="${IMG[k]}">${PIC[k]}</svg></div>
    <h3>สัดส่วนห้าธาตุในดวง</h3><div class="bars">${E.EL.map((e) => `<div><span>${TH[e]} ${EN[e]}${e === me ? ' <b>(ธาตุคุณ)</b>' : ''}</span><span>${r.shares[e]}%</span><i><u style="width:${r.shares[e]}%;background:${ECOL[e]}"></u></i></div>`).join('')}</div>
    <p class="small">${r.pillars.hour ? '' : 'คิดจาก 3 เสาที่ทราบ · '}ธาตุที่น้อยไม่ได้แปลว่าต้องเติมเสมอ ต้องดูความแข็งอ่อนของดวงประกอบ</p>
    ${up.length ? `<div class="two" style="margin-top:8px"><div><h3>ธาตุที่ควรส่งเสริม</h3>${list(up, true)}</div><div><h3>ธาตุที่ควรระวัง</h3>${list(sort(r.avoid), false)}</div></div>` : `<h3>ดวงค่อนข้างสมดุล</h3><p>ไม่มีธาตุที่ต้องส่งเสริมหรือระวังเป็นพิเศษ${r.climate ? ` ถ้าอยากเลือกสักธาตุ ธาตุ${TH[r.climate]}เข้ากับฤดูเกิดของคุณ` : ''}</p>`}</section>`;
}

// ---- Result card as an image, 1080 x 1350. Never carries the birth date, time or province. ----
let card = null, cardRun = 0, cardKey = '';
const pic = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const svgPic = (body) => pic('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 100 100">${body}</svg>`));
const logoPic = async () => { const b = await (await fetch('logo.png')).blob(); return pic(await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); })); };
async function makeCard(r) {
  const SERIF = '"Noto Serif Thai",serif', SANS = '"IBM Plex Sans Thai",sans-serif';
  try { await Promise.all([`700 60px ${SERIF}`, `400 30px ${SANS}`, `600 30px ${SANS}`].map((f) => document.fonts.load(f, 'พลอย Gem'))); } catch (e) {}
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const x = c.getContext('2d'), k = SM.indexOf(r.dayMaster.stem), me = r.dayMaster.element, ids = r.top, n = ids.length;
  const T = (t, px, py, font, col, al) => { x.font = font; x.fillStyle = col; x.textAlign = al || 'left'; x.fillText(t, px, py); };
  const box = (a, b, w, h, q, col) => { x.fillStyle = col; x.beginPath(); x.roundRect ? x.roundRect(a, b, w, h, q) : x.rect(a, b, w, h); x.fill(); };
  x.fillStyle = '#FBF7F2'; x.fillRect(0, 0, 1080, 1350); x.fillStyle = '#8E1519'; x.fillRect(0, 0, 1080, 690);
  T('GEM BALANCE', 540, 92, `600 34px ${SANS}`, '#F3D3B0', 'center');
  T(r.gems[0].status === 'recommended' ? 'พลอยแนะนำของฉัน' : 'พลอยที่เหมาะกับฉัน', 540, 182, `700 66px ${SERIF}`, '#FFF6EF', 'center');
  const cell = Math.min(330, 960 / n), size = n === 1 ? 300 : Math.min(250, cell - 22), mid = 385;
  for (let i = 0; i < n; i++) {
    const cx = 540 + (i - (n - 1) / 2) * cell; x.fillStyle = '#F3D9B8'; x.beginPath(); x.arc(cx, mid, size * .47 + 5, 0, 7); x.fill(); x.drawImage(await svgPic(gemSvg(COL[ids[i]])), cx - size / 2, mid - size / 2, size, size);
    T(G[ids[i]].th, cx, 598, `700 ${n < 4 ? 50 : n < 6 ? 32 : 28}px ${SERIF}`, '#FFF6EF', 'center');
    T(n < 4 ? `${G[ids[i]].name} · ธาตุ${TH[G[ids[i]].element]}` : `ธาตุ${TH[G[ids[i]].element]}`, cx, 645, `400 ${n < 4 ? 30 : n < 6 ? 28 : 26}px ${SANS}`, '#F3D3B0', 'center');
  }
  box(72, 736, 136, 136, 30, '#F1E6D6'); x.drawImage(await svgPic(PIC[k]), 86, 750, 108, 108);
  T(`${r.dayMaster.stem}${HAN[me]} ${TH[me]}${k % 2 ? 'หยิน' : 'หยาง'}`, 240, 800, `700 56px ${SERIF}`, '#2B1E1E');
  T(`ธาตุประจำตัวฉัน เปรียบเหมือน${IMG[k]}`, 240, 854, `400 32px ${SANS}`, '#5C4D49');
  E.EL.forEach((e, i) => { const y = 950 + i * 52; T(TH[e], 72, y, `600 32px ${SANS}`, '#2B1E1E'); box(170, y - 23, 730, 24, 12, '#EFE1D8'); if (r.shares[e]) box(170, y - 23, Math.max(24, 730 * r.shares[e] / 100), 24, 12, ECOL[e]); T(r.shares[e] + '%', 1008, y, `600 32px ${SANS}`, '#2B1E1E', 'right'); });
  try { const l = await logoPic(); x.drawImage(l, 72, 1218, 96 * l.width / l.height, 96); } catch (e) { T('3J Jewelry', 72, 1282, `700 38px ${SERIF}`, '#8E1519'); }
  T('เป็นความเชื่อส่วนบุคคล', 1008, 1256, `400 28px ${SANS}`, '#5C4D49', 'right'); T('โปรดใช้วิจารณญาณ', 1008, 1296, `400 28px ${SANS}`, '#5C4D49', 'right');
  return c.toDataURL('image/png');
}
async function showCard(r) {
  const run = ++cardRun, key = JSON.stringify([r.top, r.gems[0].status, r.shares, r.dayMaster.stem]); let u = key === cardKey ? card : ''; card = null;
  if (!u) { try { u = await makeCard(r); } catch (e) {} }
  if (run !== cardRun || !$('cardImg')) return;
  if (!u) { $('cardMsg').textContent = 'ทำรูปไม่สำเร็จ ลองกดดูผลอีกครั้ง'; return; }
  card = u; cardKey = key; $('cardImg').src = u; $('cardImg').hidden = false; $('saveCard').disabled = false; $('cardMsg').textContent = 'หรือกดค้างที่รูป (คลิกขวาบนคอม) แล้วเลือกบันทึกหรือแชร์';
}
async function saveCard() {
  if (!card) return;
  const name = 'gem-balance.png', b = atob(card.split(',')[1]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  const blob = new Blob([a], { type: 'image/png' }), say = (t) => { $('cardMsg').textContent = t; }, hold = 'บันทึกจากปุ่มไม่ได้ กดค้างที่รูป (คลิกขวาบนคอม) แล้วเลือกบันทึก';
  if (window.claude && window.claude.use) { // this preview only
    try { const d = await window.claude.use('downloads'); if (!d) return say(hold); await d.save({ filename: name, data: blob }); say('ส่งรูปให้บันทึกแล้ว'); } catch (e) { say(hold); }
    return;
  }
  const f = new File([blob], name, { type: 'image/png' }); // real site: share sheet on phones, download on computers
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') say(hold); } return; }
  const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 5000);
  say('ถ้ารูปไม่ถูกบันทึก ให้กดค้างที่รูปแล้วเลือกบันทึก');
}

function why(g, r) {
  const e = TH[g.element], me = TH[r.dayMaster.element], out = [];
  const lv = r.strength.level, fit = g.why.some((w) => w.startsWith('supports'));
  if (lv === 'balanced') out.push(`ดวงนี้ธาตุ${me}ค่อนข้างสมดุล ไม่มีธาตุที่ต้องเน้นเป็นพิเศษ`);
  else if (fit) out.push(lv === 'weak' ? (g.element === r.dayMaster.element ? `เป็นธาตุเดียวกับคุณ ช่วยหนุนธาตุ${me}ที่อ่อนอยู่` : `ธาตุ${e}เป็นตัวให้กำเนิดธาตุ${me} ช่วยหนุนธาตุของคุณที่อ่อนอยู่`) : `ธาตุ${e}ช่วยถ่ายเทแรงของธาตุ${me}ที่แข็งอยู่แล้วให้สมดุลขึ้น`);
  else out.push(lv === 'weak' ? `ธาตุ${e}ดึงแรงออกจากธาตุ${me}ของคุณที่อ่อนอยู่` : `ธาตุ${e}ยิ่งเพิ่มแรงให้ธาตุ${me}ที่แข็งอยู่แล้ว`);
  const but = lv !== 'balanced' && !fit ? 'แม้จะ' : '';
  if (g.why.includes('season')) out.push(`${but}เข้ากับเดือนเกิดของคุณซึ่งเป็นฤดู${r.climate === 'fire' ? 'หนาว ธาตุไฟให้ความอุ่น' : 'ร้อน ธาตุน้ำให้ความเย็น'}`);
  if (g.why.includes('goal')) out.push(`${but}ตรงกับเรื่อง${GN[cur.goal]}ที่คุณเลือก`);
  if (g.lead && ['recommended', 'suitable'].includes(g.status)) out.push(g.id === 'garnet' ? `ในธาตุไฟด้วยกัน โกเมนเป็นไฟเชิงรุก (หยาง) เข้ากับเรื่อง${GN[cur.goal]}มากกว่าอเมทิสต์` : `ในธาตุไฟด้วยกัน อเมทิสต์เป็นไฟนุ่มนวล (หยิน) เข้ากับเรื่อง${GN[cur.goal]}มากกว่าโกเมน`);
  return out.join(' · ');
}
// One line on what the chosen goal does to THIS chart, so a status that does not move is not a surprise.
function goalNote(r) {
  if (cur.goal === 'balance') return 'ดูจากความสมดุลของดวงอย่างเดียว ไม่เน้นเรื่องใด';
  if (!r.goalElement) return `เรื่อง${GN[cur.goal]}ช่วยเลือกระหว่างโกเมนกับอเมทิสต์เท่านั้น สถานะของพลอยไม่เปลี่ยน`;
  const e = r.goalElement, g = r.gems.find((x) => x.element === e), head = `สำหรับดวงของคุณ เรื่อง${GN[cur.goal]}ตรงกับธาตุ${TH[e]}`;
  if (g.status === 'caution') return `${head} แต่ธาตุนี้ไม่ใช่ธาตุที่หนุนดวงคุณ จึงขึ้นว่าใช้อย่างระวัง`;
  return r.useful.includes(e) ? `${head} ซึ่งเป็นธาตุที่หนุนดวงคุณอยู่แล้ว` : `${head} ดวงคุณสมดุลอยู่แล้ว จึงเลือกตามเรื่องนี้ได้`;
}
const wheel = (r) => `<svg class="wheel" viewBox="0 0 320 320" role="img" aria-label="วงจรห้าธาตุ ธาตุของคุณคือ${TH[r.dayMaster.element]}${r.useful.length ? ' ธาตุที่หนุนคือ' + r.useful.map((u) => TH[u]).join(' ') : ''}">${mark('#B99A7A', 'a2')}${arcs('#B99A7A', 'a2')}${E.EL.map((e, i) => { const [x, y] = wheelPos(i, 112), me = e === r.dayMaster.element, u = r.useful.includes(e); return `<g opacity="${me || u || !r.useful.length ? 1 : .4}"><circle cx="${x}" cy="${y}" r="${me ? 42 : 34}" fill="${ECOL[e]}"/>${u ? `<circle cx="${x}" cy="${y}" r="${me ? 47 : 39}" fill="none" stroke="var(--act)" stroke-width="3" stroke-dasharray="5 4"/>` : ''}<text x="${x}" y="${y + 1}" text-anchor="middle" fill="#fff" font-weight="600" font-size="20">${TH[e]}</text><text x="${x}" y="${y + 21}" text-anchor="middle" fill="#fff" font-size="15">${me ? 'คุณ' : HAN[e]}</text></g>`; }).join('')}</svg>`;

const compute = () => { const i = cur.input; return E.read({ y: i.y, m: i.m, d: i.d, hh: i.hh === null ? undefined : i.hh, mm: i.mm, lon: PV.find((p) => p[0] === i.pv)[1] }, cur.goal); };

const DAY = { support: 'หนุน', careful: 'ชง', normal: '' };
const ROLE = ['ตัวเอง เพื่อน และคนรอบตัว', 'การสื่อสารและการแสดงออก', 'การเงินและทรัพยากร', 'การงานและความรับผิดชอบ', 'การเรียนรู้และผู้สนับสนุน'];
const WD = 'อาทิตย์ จันทร์ อังคาร พุธ พฤหัสบดี ศุกร์ เสาร์'.split(' ');
const inkOf = (e) => `light-dark(${ECOL[e]},color-mix(in srgb,${ECOL[e]} 55%,#fff))`;
function openCal() { const t = new Date(); cal = { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() }; drawCal(); show('cal'); }
function drawCal() {
  const r = cur ? compute() : null, { y, m } = cal, len = new Date(y, m, 0).getDate(), first = new Date(y, m - 1, 1).getDay(), t = new Date();
  cal.d = Math.min(cal.d, len);
  const days = rng(1, len).map((d) => E.daily(r, y, m, d)), q = days[cal.d - 1], isT = (d) => d === t.getDate() && m === t.getMonth() + 1 && y === t.getFullYear();
  const good = r ? days.map((x, k) => x.level === 'support' ? k + 1 : 0).filter(Boolean) : [], bad = r ? days.map((x, k) => x.level === 'careful' ? k + 1 : 0).filter(Boolean) : [];
  const lines = [];
  if (r) {
    const me = TH[r.dayMaster.element], half = (e, h) => `ธาตุ${TH[e]}${h ? 'หนุนดวงคุณ' : r.useful.length ? 'ไม่ใช่ธาตุที่หนุนดวงคุณ' : ''}`;
    lines.push(`ราศีบน ${q.day[0]} ${half(q.stem, q.stemHelps)} · ราศีล่าง ${q.day[1]} ${half(q.branch, q.branchHelps)}`);
    if (!r.useful.length) lines.push(`ดวงคุณธาตุ${me}ค่อนข้างสมดุล ปฏิทินจึงดูจากการชงและการสมพงษ์เท่านั้น`);
    const who = { year: `ปีเกิด (${ANI[BR.indexOf(r.pillars.year[1])]})`, day: `ราศีล่างของวันเกิด (${r.pillars.day[1]})` }, an = ANI[BR.indexOf(q.day[1])];
    if (q.clash.length) lines.push(`วัน${an}ชงกับ${q.clash.map((k) => who[k]).join('และ')} ของคุณ ถ้ามีเรื่องสำคัญ เผื่อเวลาทบทวนอีกรอบ`);
    if (q.combine.length) lines.push(`วัน${an}สมพงษ์กับ${q.combine.map((k) => who[k]).join('และ')} ของคุณ`);
    lines.push(`เรื่องเด่นของวัน: ${ROLE[q.role]}${E.GOAL[cur.goal] === q.role ? ` ตรงกับเรื่อง${GN[cur.goal]}ที่คุณอยากเสริม` : ''}`);
  }
  if (q.term) lines.push(`เปลี่ยนเดือนตามปฏิทินสุริยคติจีน (${q.term.name}) เวลา ${p2(Math.floor(q.term.minute / 60))}:${p2(q.term.minute % 60)} น. เวลาไทย`);
  if ([1, 15].includes(q.lunarDay)) lines.push('วันพระจีน');
  const gg = q.gem && G[q.gem], gs = r && r.gems.find((g) => g.id === q.gem);
  $('v-cal').innerHTML = `<div class="wrap"><section class="card calcard"><h1 style="font-size:28px">${r ? 'ปฏิทินของคุณ' : 'ปฏิทินปาจื้อ'}</h1>
    <p class="soft">${r ? `เกิด ${when(cur.input)}` : 'ปฏิทินทั่วไป ทำแบบเต็มก่อน แล้วจะเห็นวันที่หนุนและวันที่ชงกับดวงคุณ'}</p>${r ? '' : '<button class="btn go" id="calfull" type="button">เริ่มแบบเต็ม</button>'}
    <div class="calnav"><button class="btn" id="cprev" type="button" aria-label="เดือนก่อน"${y <= 1950 && m === 1 ? ' disabled' : ''}>‹</button><h2 aria-live="polite">${MONTHS[m - 1]} ${y + 543}</h2><button class="btn" id="cnext" type="button" aria-label="เดือนถัดไป"${y >= 2099 && m === 12 ? ' disabled' : ''}>›</button></div>
    <div class="cal">${WD.map((w) => `<span>${['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'][WD.indexOf(w)]}</span>`).join('')}${days.map((x, k) => `<button type="button" data-d="${k + 1}" class="${x.level || ''}${isT(k + 1) ? ' today' : ''}" aria-pressed="${k + 1 === cal.d}" aria-label="${k + 1} ${MONTHS[m - 1]} ${x.day}${DAY[x.level] ? ' วัน' + DAY[x.level] : ''}${r ? ` ${x.score} คะแนน` : ''}"${k ? '' : ` style="grid-column:${first + 1}"`}><i>${k + 1}</i><b lang="zh"><span style="color:${inkOf(x.stem)}">${x.day[0]}</span><span style="color:${inkOf(x.branch)}">${x.day[1]}</span></b>${r ? `<u>${x.score}</u>` : ''}<em>${DAY[x.level] || ''}</em></button>`).join('')}</div>
</section>
  <section class="card main"><h2>วัน${WD[new Date(y, m - 1, cal.d).getDay()]}ที่ ${cal.d} ${MONTHS[m - 1]} ${y + 543}</h2>
    ${r ? `<div class="score ${q.level}"><span>คะแนนพลังงานของวัน</span><p><b>${q.score}</b>/100 <span class="tag ${{ support: 'suitable', careful: 'caution', normal: 'not_recommended' }[q.level]}">${{ support: 'วันหนุน', careful: 'วันชง', normal: 'วันปกติ' }[q.level]}</span></p><i><u style="width:${q.score}%"></u></i><span class="small">${r.useful.length ? 'คิดจากธาตุของวันที่หนุนดวงคุณ การชง และการสมพงษ์' : 'ดวงคุณสมดุลอยู่แล้ว คะแนนจึงเปลี่ยนเฉพาะวันที่ชงหรือสมพงษ์'}</span></div>` : ''}
    <p class="soft">วัน <span lang="zh">${q.day}</span> · เดือน <span lang="zh">${q.month}</span> · ปี <span lang="zh">${q.year}</span> · จันทรคติจีน วันที่ ${q.lunarDay} เดือน ${q.lunarMonth}${q.leap ? ' (เดือนอธิกมาส)' : ''}</p>
    ${lines.length ? `<ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}
    ${r ? `<div class="top">${gem(q.gem)}<div><span class="soft">พลอยของวันนี้</span><b>${gg.th}</b><span class="soft">${gg.name} · ธาตุ${TH[gg.element]}</span> <span class="tag ${gs.status}">${ST[gs.status]}</span></div></div><p class="soft">${q.gemWhy === 'natal' ? 'ธาตุของวันนี้ไม่ตรงกับพลอยที่เข้ากับดวงคุณ จึงใช้พลอยอันดับแรกของคุณตามเดิม' : `ธาตุ${TH[gg.element]}ตรงกับ${q.gemWhy === 'stem' ? 'ราศีบน' : 'ราศีล่าง'}ของวัน และเป็นพลอยที่เข้ากับดวงคุณอยู่แล้ว`}</p>` : ''}</section>
  ${r ? `<section class="two"><div class="card"><h3>วันหนุนในเดือนนี้</h3><p>${good.join(', ') || 'ไม่มี'}</p></div><div class="card"><h3>วันชงในเดือนนี้</h3><p>${bad.join(', ') || 'ไม่มี'}</p></div></section>${r.confidence === 'low' ? '<p class="err">ผลดวงนี้มีความมั่นใจต่ำ ปฏิทินที่คำนวณต่อจากดวงจึงไม่แน่นอนตามไปด้วย</p>' : ''}` : ''}
    <div class="acts"><button class="btn" id="ctoday" type="button">วันนี้</button>${r ? '<button class="btn" id="cback" type="button">กลับไปผลดวง</button>' : ''}</div>
  <p class="small">พลังรายวันเป็นเรื่องชั่วคราว ไม่เปลี่ยนธาตุประจำตัวหรือผลดวงของคุณ คะแนน วันหนุน และวันชงเป็นกติกาของ GEM BALANCE ไม่ใช่ฤกษ์ เป็นความเชื่อส่วนบุคคล โปรดใช้วิจารณญาณ</p></div>`;
}

function render() {
  const i = cur.input;
  const r = compute();
  const me = TH[r.dayMaster.element], s = r.strength, p = r.pillars, unk = i.hh === null, tops = r.gems.filter((g) => r.top.includes(g.id));
  const name = (id) => `${G[id].th} (${G[id].name})`;
  const notes = [];
  if (unk) notes.push(`ไม่ทราบเวลาเกิด จึงลองคำนวณครบ 12 ยาม ได้ระดับ "${LV[s.level]}" ตรงกัน ${r.hoursAgree} ยาม`);
  if (p.nearHourBoundary) notes.push('เวลาเกิดอยู่ใกล้รอยต่อยาม ถ้าเวลาคลาดไปเล็กน้อย ผลอาจเปลี่ยน');
  if (s.special) notes.push('ธาตุในดวงนี้เอียงไปทางเดียวมาก อาจเป็นโครงดวงพิเศษ ควรให้ผู้รู้ช่วยดู');
  if (!unk && !s.crossCheck) notes.push('วิธีดูความแข็งอ่อนสองวิธีให้คำตอบไม่ตรงกัน');
  const yes = (b) => b ? 'มี' : 'ไม่มี';
  const PK = [['year', 'ปี'], ['month', 'เดือน'], ['day', 'วัน'], ['hour', 'ยาม']];
  const cell = (k, n) => { const v = p[k]; if (!v) return '<td><b>?</b><span>ไม่ทราบ</span></td>'; const c = v[n], e = E.EL[E.STEM[n ? E.HIDDEN[c][0] : c]]; return `<td${k === 'day' && !n ? ' class="me"' : ''}><b lang="zh" style="color:light-dark(${ECOL[e]},color-mix(in srgb,${ECOL[e]} 55%,#fff))">${c}</b><span>${TH[e]}${n ? '' : SM.indexOf(c) % 2 ? 'หยิน' : 'หยาง'}</span>${n ? `<span>${ANI[BR.indexOf(c)]}</span>` : k === 'day' ? '<span>ตัวคุณ</span>' : ''}</td>`; };
  const line = (n) => PK.map(([k]) => p[k] ? p[k][n] : '?').join('  ');
  const chart = `<table class="pil"><thead><tr><td></td>${PK.map(([, t]) => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody><tr><th scope="row">ราศีบน<span lang="zh">天干</span></th>${PK.map(([k]) => cell(k, 0)).join('')}</tr><tr><th scope="row">ราศีล่าง<span lang="zh">地支</span></th>${PK.map(([k]) => cell(k, 1)).join('')}</tr></tbody></table>`;
  const sel = r.gems.find((g) => g.id === cur.sel) || tops[0];
  const text = [`GEM BALANCE ${r.version}`, `เกิด: ${when(i)}`, `อยากเสริม: ${GN[cur.goal]}`,
    'สี่เสา (ปี เดือน วัน ยาม)', `ราศีบน 天干: ${line(0)}`, `ราศีล่าง 地支: ${line(1)}`, `ธาตุแฝง 藏干: ${PK.map(([k]) => p[k] ? E.HIDDEN[p[k][1]] : '?').join(' / ')}`, `ธาตุประจำตัว: ${r.dayMaster.stem} ${me}`,
    `สัดส่วนธาตุ: ${E.EL.map((e) => `${TH[e]} ${r.shares[e]}%`).join(' · ')}`,
    `ความแข็งอ่อน: ${LV[s.level]}${unk ? ` (ตรงกัน ${r.hoursAgree}/12 ยาม)` : ` ${s.pct}% · 得令 ${yes(s.deLing)} · 得地 ${yes(s.deDi)} · 得勢 ${yes(s.deShi)}`}`,
    `ธาตุที่หนุน: ${r.useful.map((u) => TH[u]).join(' ') || '-'} · ธาตุตามฤดู: ${r.climate ? TH[r.climate] : '-'}`,
    ...r.gems.map((g) => `${name(g.id)}: ${ST[g.status]}`), `ความมั่นใจ: ${CF[r.confidence]}`,
    `ตั้งค่า: เวลาสุริยะ ${E.CONFIG.trueSolarTime ? `ใช้ (${p.solarShiftMinutes} นาที)` : 'ไม่ใช้'} · วันเปลี่ยน ${E.CONFIG.ziSect === 1 ? '23:00' : '00:00'}`, 'ความเห็นผู้ตรวจ: '].join('\n');
  const openChk = $('chk') && $('chk').open;
  $('v-result').innerHTML = `<div class="wrap">
  <section class="card main"><p class="soft">เกิด ${when(i)}</p>
    <h1 style="font-size:28px">อยากเสริมเรื่องอะไร</h1>
    <div class="pick" role="radiogroup" aria-label="อยากเสริมเรื่องอะไร">${GOALS.map(([k, t]) => `<label><input type="radio" name="goal2" id="r-${k}" value="${k}"${k === cur.goal ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>
    <h2 id="best">${tops.length === 6 ? 'เข้ากับดวงคุณเท่ากันทุกชนิด' : `${tops.length > 1 ? 'เข้ากับดวงคุณ<wbr><span class="nb">เท่ากัน</span>' : 'เข้ากับดวงคุณที่สุด'}: ${tops.map((g) => `<span class="nb">${G[g.id].th}</span>`).join(' ')}`}</h2>
    <p class="soft">${goalNote(r)}</p>
    <div class="six" role="group" aria-label="พลอยทั้ง 6 ชนิด แตะเพื่อดูเหตุผล">${E.GEMS.map((x) => r.gems.find((g) => g.id === x.id)).map((g) => `<button type="button" id="s-${g.id}" data-gem="${g.id}" aria-pressed="${g.id === sel.id}">${gem(g.id)}<b>${G[g.id].th}</b><span class="tag ${g.status}">${ST[g.status]}</span></button>`).join('')}</div>
    <div class="pickd"><p><b>${G[sel.id].th}</b> <span class="soft">${G[sel.id].name} · ธาตุ${TH[sel.element]}</span> <span class="tag ${sel.status}">${ST[sel.status]}</span></p><p>${why(sel, r)}${sel.id === 'white_topaz' ? ' · มี CZ ขาวเป็นอีกตัวเลือก ซึ่งไม่ใช่พลอยธรรมชาติ' : ''}</p></div>
    <div class="acts"><button class="btn go" id="ring" type="button">เลือกแบบแหวน${G[sel.id].th}</button><button class="btn" id="toCard" type="button">บันทึกผลเป็นรูป</button></div><p class="err" id="ringNote" role="status" hidden>ในระบบจริง ปุ่มนี้จะพาไปหน้าเลือกแบบแหวนของ 3J พร้อมพลอยที่คุณเลือก</p>
    <p class="small">การจับคู่พลอยกับธาตุเป็นสัญลักษณ์ของ GEM BALANCE ไม่ใช่มาตรฐานปาจื้อ เป็นความเชื่อส่วนบุคคล โปรดใช้วิจารณญาณ</p></section>
  ${profile(r)}
  <section class="two"><div class="card"><h2>วงจรห้าธาตุ</h2>${wheel(r)}<p class="small">ลูกศรคือธาตุที่ให้กำเนิดธาตุถัดไป${r.useful.length ? ' · เส้นประคือธาตุที่หนุนคุณ' : ''}</p></div>
    <div class="card"><h2>ธาตุ${me}ในดวงนี้${s.level === 'balanced' ? 'ค่อนข้าง' : ''}${LV[s.level]}</h2>
      ${unk ? '' : `<div class="bar" role="img" aria-label="แรงหนุน ${s.pct} เปอร์เซ็นต์"><i style="left:${s.pct}%"></i></div><div class="ends"><span>อ่อน</span><span>สมดุล</span><span>แข็ง</span></div>
      <ul><li>เดือนเกิด${s.deLing ? 'หนุน' : 'ไม่ได้หนุน'}ธาตุ${me}</li><li>${s.deDi ? 'มี' : 'ไม่มี'}รากของธาตุ${me}อยู่ในดวง</li><li>${s.deShi ? 'มี' : 'ไม่มี'}ธาตุรอบข้างที่ช่วยหนุน</li></ul>`}
      ${r.climate ? `<p>เกิดฤดู${r.climate === 'fire' ? 'หนาว' : 'ร้อน'}ตามปฏิทินจีน จึงดูธาตุ${TH[r.climate]}ประกอบด้วย</p>` : ''}
      <p>ความมั่นใจของผลนี้: <b>${CF[r.confidence]}</b></p>${notes.length ? `<ul class="soft">${notes.map((n) => `<li>${n}</li>`).join('')}</ul>` : ''}</div></section>
  <section class="card"><h2>สี่เสาของคุณ</h2>${chart}<p class="small">แถวบนของเสาวันคือธาตุประจำตัวคุณ คำนวณตามหลักปาจื้อสายสมดุลธาตุ (扶抑)</p></section>
  <section class="card" id="cardBox"><h2>การ์ดผลของคุณ</h2><p class="soft">บันทึกไว้ดู หรือส่งให้เพื่อนได้ ในรูปไม่มีวันเกิด เวลา หรือจังหวัดเกิดของคุณ</p>
    <img id="cardImg" class="cardimg" hidden alt="การ์ดผล ${tops.map((g) => G[g.id].th).join(' ')} ธาตุประจำตัว${me}"><button class="btn go" id="saveCard" type="button" disabled>บันทึกรูป</button><p class="small" id="cardMsg" role="status">กำลังทำรูป…</p></section>
  <div class="acts"><button class="btn go" id="mycal" type="button">ดูปฏิทินของฉัน</button><button class="btn" id="other" type="button">ทำแบบทดสอบของอีกคน</button><button class="btn" id="edit" type="button">แก้ข้อมูลเกิด</button>${load() ? '<button class="btn del" type="button">ลบข้อมูลของฉัน</button>' : ''}</div>
  <details class="card" id="chk"${openChk ? ' open' : ''}><summary>สำหรับผู้ตรวจดวง</summary>
    <p class="soft">ส่วนนี้มีเฉพาะตัวทดลอง ลองสลับกติกาแล้วดูว่าผลเปลี่ยนไหม</p>
    <label class="chk"><input type="checkbox" id="c-sun"${E.CONFIG.trueSolarTime ? ' checked' : ''}><span>ปรับเป็นเวลาสุริยะจริง${unk ? '' : ` (ตอนนี้ ${p.solarShiftMinutes} นาที)`}</span></label>
    <label class="chk"><input type="checkbox" id="c-zi"${E.CONFIG.ziSect === 1 ? ' checked' : ''}><span>เปลี่ยนวันตอน 23:00 (ไม่ติ๊ก = 00:00)</span></label>
    <label class="lab" for="sum">ผลสรุปไว้เทียบกับผู้รู้</label><textarea id="sum" readonly></textarea><button class="btn" id="copy" type="button">คัดลอกผลสรุป</button></details>
  <p class="small">ผลนี้คำนวณตามหลักปาจื้อและการเทียบสีพลอยกับธาตุของ GEM BALANCE เป็นความเชื่อส่วนบุคคล ไม่มีหลักฐานทางวิทยาศาสตร์รองรับ และไม่รับประกันผลด้านการเงิน การงาน ความรัก หรือสุขภาพ โปรดใช้วิจารณญาณ</p></div>`;
  $('sum').value = text;
  showCard(r);
}
const fill = () => { const i = cur.input; $('dd').value = i.d; $('mo').value = i.m; $('yy').value = i.y; $('unk').checked = i.hh === null; $('hh').value = i.hh === null ? '' : i.hh; $('mm').value = i.mm === null ? '' : i.mm; $('hh').disabled = $('mm').disabled = i.hh === null; $('pv').value = i.pv; $('g-' + cur.goal).checked = true; };

$('unk').onchange = () => { $('hh').disabled = $('mm').disabled = $('unk').checked; };
$('f').onchange = () => { $('err').hidden = true; };
$('f').onsubmit = (ev) => {
  ev.preventDefault();
  const u = $('unk').checked, i = { y: num('yy'), m: num('mo'), d: num('dd'), hh: u ? null : num('hh'), mm: u ? null : num('mm'), pv: $('pv').value };
  let m = check(i);
  if (!m && !u && i.hh === null) m = 'กรุณาเลือกเวลาเกิด หรือกด "ไม่ทราบเวลาเกิด"';
  if (!m && !$('ok').checked) m = 'กรุณากดยินยอมให้ใช้ข้อมูลเพื่อคำนวณผล';
  $('err').hidden = !m; $('err').textContent = m; if (m) return;
  cur = { input: i, goal: document.querySelector('[name=goal]:checked').value };
  if ($('keep').checked) { try { localStorage.setItem(KEY, JSON.stringify({ ...cur, engineVersion: E.CONFIG.version, savedAt: Date.now() })); } catch (e) {} }
  render(); show('result');
};
// Goal and gem are chosen on the result page itself, with no trip back to the form.
function redraw(id) { const y = scrollY; render(); scrollTo(0, y); $(id).focus({ preventScroll: true }); $('live').textContent = $('best').textContent; }
document.addEventListener('change', (ev) => {
  if (ev.target.name !== 'goal2') return;
  cur = { input: cur.input, goal: ev.target.value };
  const s = load(); // keep the remembered result in step, but only when it is this person's
  if (s && JSON.stringify(s.input) === JSON.stringify(cur.input)) { try { localStorage.setItem(KEY, JSON.stringify({ ...cur, engineVersion: E.CONFIG.version, savedAt: Date.now() })); } catch (e) {} }
  redraw('r-' + cur.goal);
});
$('home').onclick = () => show('start');
$('full').onclick = blank;
$('quick').onclick = () => { $('quickNote').hidden = false; };
$('again').onclick = () => { const s = load(); if (s) { cur = { input: s.input, goal: s.goal }; render(); show('result'); } };
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.classList.contains('del')) { wipe(); cur = null; $('f').reset(); show('start'); }
  if (b.id === 'other') { cur = null; blank(); }
  if (b.id === 'edit') { blank(); fill(); }
  if (b.dataset.gem) { cur.sel = b.dataset.gem; redraw(b.id); }
  if (b.id === 'toCard') $('cardBox').scrollIntoView({ block: 'start' });
  if (b.id === 'saveCard') saveCard();
  if (b.id === 'mycal') openCal();
  if (b.id === 'opencal') { const s = load(); cur = s ? { input: s.input, goal: s.goal } : null; openCal(); }
  if (b.id === 'calfull') blank();
  if (b.id === 'cback') { render(); show('result'); }
  if (b.id === 'ctoday' || b.id === 'cprev' || b.id === 'cnext' || b.dataset.d) {
    const t = new Date();
    if (b.dataset.d) cal.d = +b.dataset.d;
    else if (b.id === 'ctoday') cal = { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() };
    else { const n = new Date(cal.y, cal.m - 1 + (b.id === 'cnext' ? 1 : -1), 1); cal = { y: n.getFullYear(), m: n.getMonth() + 1, d: 1 }; }
    drawCal(); const f = b.dataset.d ? document.querySelector(`[data-d="${cal.d}"]`) : $(b.id); if (f) f.focus({ preventScroll: true });
    if (b.dataset.d) document.querySelector('#v-cal .main').scrollIntoView({ block: 'nearest' }); else if (b.id === 'ctoday') scrollTo(0, 0);
  }
  if (b.id === 'ring') $('ringNote').hidden = false;
  if (b.id === 'copy') { const t = $('sum'), done = () => { b.textContent = 'คัดลอกแล้ว'; }, no = () => { t.focus(); t.select(); b.textContent = 'เลือกข้อความให้แล้ว กดคัดลอกเอง'; }; try { navigator.clipboard.writeText(t.value).then(done, no); } catch (e) { no(); } }
});
$('v-result').addEventListener('change', (ev) => {
  if (ev.target.id === 'c-sun') E.CONFIG.trueSolarTime = ev.target.checked; else if (ev.target.id === 'c-zi') E.CONFIG.ziSect = ev.target.checked ? 1 : 2; else return;
  render();
});
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ cur, cal, view: ['start', 'form', 'result', 'cal'].find((v) => !$('v-' + v).hidden) }));
const boot = (d) => { if (d && d.cur) { cur = d.cur; fill(); if (d.view === 'result') render(); if (d.cal) cal = d.cal; if (d.view === 'cal') drawCal(); show(d.view || 'start'); } else show('start'); };
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
}
