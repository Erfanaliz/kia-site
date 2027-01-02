/* Online tools: the formulas (pure functions, no page access) and, below them, the page. Lengths in metres, weights in kg. */
const up = x => Math.ceil(x - 1e-9);                                  // round up, ignoring floating-point dust
const joints = len => Math.max(0, up(len / 6) - 1);                   // joints in a run made of 6 m tubes
export const tubeKg = (D, t) => (D - t) * t * 0.0246615;              // steel tube, kg per metre, D and t in mm

/* tube-and-clamp facade scaffold */
export function scaffold({L, H, rows = 2, bay = 2, lift = 2, w = 1.2, brace = true, tie = false, rails = 'top', spare = .05}) {
  const bays = up(L / bay), lines = bays + 1, lifts = up(H / lift), stds = lines * rows, guard = rails === 'all' ? lifts : 1, k = 1 + spare;
  const ties = tie ? up(L / 4) * up(H / 4) : 0, cross = rows === 2 && brace ? up(lines / 2) * lifts : 0, face = up(bays / 5) * lifts;
  const q = {
    foolad: 2 * rows * lines * lifts + 2 * lines * guard + ties * rows,   // ledger to standard and transom to ledger at every lift, two guard rails, the tie tube to each row
    swivel: 2 * face + 2 * cross,                                         // both ends of every facade brace and ledger brace
    pin: stds * joints(H + 1),                                            // standards run 1 m above the top platform for the rails
    sleeve: (rows * lifts + 2 * guard) * joints(L),
    base: stds,
    h: 2 * ties,                                                          // girder couplers work in pairs
  };
  const end = .3;                                                         // tube left over past the two couplers
  const m = {
    std: stds * (H + 1), ledger: rows * lifts * L, transom: lines * lifts * (w + end), guard: 2 * guard * L,
    brace: face * (Math.hypot(bay, lift) + end) + cross * (Math.hypot(w, lift) + end), tie: ties * (w + .5),
  };
  const net = Object.values(m).reduce((a, b) => a + b, 0), total = net * k;
  for (const i in q) q[i] = up(q[i] * k);
  return {q, m, net, total, bars: up(total / 6), bays, lines, lifts};
}

/* slab props: one prop for every sx by sy of slab; each prop carries one head */
export function props({L, W, area, sx, sy, t, spare = .1}) {
  const A = area || L * W, n = area ? up(A / (sx * sy)) : up(L / sx) * up(W / sy);
  const q = Math.max(t / 100 * 2500 + 300, 490);                          // concrete 2500 kg/m3, plus 300 kg/m2 for formwork and people, never below 490
  return {A, n, total: up(n * (1 + spare)), per: n / A, q, load: q * sx * sy};
}

/* building: floor area, perimeter, facade area and the scaffold run along the chosen sides */
export function building({L, W, H, sides, gap = .3, w = 1.2}) {
  const P = 2 * (L + W), run = {all: P, long: 2 * L, one: L}[sides];
  return {floor: L * W, P, face: run * H, run: sides === 'all' ? P + 8 * (gap + w) : run};   // around the building the outer row is longer by the four corners
}

/* ------------------------------------------------------------------ page */
if (typeof document !== 'undefined' && document.getElementById('tools')) {
  const $ = id => document.getElementById(id), fa = (n, d = 0) => n.toLocaleString('fa-IR', {maximumFractionDigits: d}), WA = '989056724097';
  const ITEMS = [['foolad', 'بست چهارپیچ ثابت · فولاد بست', 'KGC-04B'], ['swivel', 'بست چهارپیچ گردان', 'KGC-04S'], ['pin', 'مغزی لوله', 'KGC-JP'], ['sleeve', 'اتصال رابط', 'KGC-SL'], ['base', 'کفشک داربست', 'KGC-BP'], ['h', 'بست آهنگیر (H)', 'KGC-BR']];
  const KG = {foolad: 1.57, coubler: 1.35, swivel: 1.9, hinge: 1.2, h: 1.5, pin: .51, sleeve: .82, base: 1}, SACK = new Set(['foolad', 'coubler', 'swivel', 'hinge', 'h']);
  let tool = 'bast';
  /* read a field, keep it inside its min and max and say so when it had to be changed */
  const reader = warn => id => { const el = $(id), min = +el.min, max = +el.max, v = +el.value, name = el.closest('label').firstChild.textContent.trim();
    if (el.value.trim() === '' || !isFinite(v)) { warn.push(`${name} وارد نشده؛ ${fa(min, 2)} در نظر گرفته شد.`); return min; }
    if (v < min) { warn.push(`${name} کمتر از ${fa(min, 2)} است؛ ${fa(min, 2)} در نظر گرفته شد.`); return min; }
    if (v > max) { warn.push(`${name} بیشتر از ${fa(max, 2)} است؛ ${fa(max, 2)} در نظر گرفته شد.`); return max; }
    return v; };
  /* rows: [name, small text, value, small text under the value] */
  const show = (rows, sum, intro, warn) => {
    $('tWarn').hidden = !warn.length; $('tWarn').textContent = warn.join(' ');
    $('ct').tBodies[0].innerHTML = rows.map(([n, c, v, g]) => `<tr><th>${n}${c ? `<small>${c}</small>` : ''}</th><td>${v}${g ? `<small>${g}</small>` : ''}</td></tr>`).join('');
    $('cSumK').textContent = sum[0]; $('cSum').textContent = sum[1];
    const msg = `سلام، ${intro}\n` + rows.map(([n, c, v, g]) => `• ${n}: ${v}${g ? ` (${g})` : ''}`).join('\n');
    $('cWa').href = `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`; $('cCopy').dataset.msg = msg; };
  const scaf = num => ({L: num('cL'), H: num('cH'), rows: +$('cR').value, bay: +$('cBay').value, lift: +$('cLift').value, w: num('cWd'), brace: $('cB').checked, tie: $('cT').checked, rails: $('cG').value, spare: $('cS').checked ? .05 : 0});
  const RUN = {
    bast() { const warn = [], o = scaf(reader(warn)), r = scaffold(o); let n = 0, kg = 0;
      const rows = ITEMS.filter(([k]) => r.q[k] > 0).map(([k, name, c]) => { const v = r.q[k]; n += v; kg += v * KG[k]; return [name, c, `${fa(v)} عدد`, SACK.has(k) ? `${fa(up(v / 20))} گونی` : '']; });
      rows.push(['وزن تقریبی این قطعه‌ها', '', `${fa(up(kg))} کیلوگرم`, '']);
      show(rows, ['جمع قطعه‌ها', `${fa(n)} عدد`], `برای داربست به طول ${fa(o.L, 1)} و ارتفاع ${fa(o.H, 1)} متر استعلام قیمت دارم:`, warn); },
    lule() { const warn = [], num = reader(warn), o = scaf(num), r = scaffold(o), t = +$('cTh').value;
      const rows = [['پایه‌ها (عمودی)', 'std'], ['لولهٔ افقی طولی', 'ledger'], ['لولهٔ عرضی', 'transom'], ['نردهٔ حفاظتی', 'guard'], ['بادبند و مهاربند', 'brace'], ['لولهٔ مهار به سازه', 'tie']].filter(([, k]) => r.m[k] > 0).map(([n, k]) => [n, '', `${fa(up(r.m[k]))} متر`, '']);
      if (o.spare) rows.push(['۵٪ اضافه برای برش و جایگزینی', '', `${fa(up(r.total - r.net))} متر`, '']);
      rows.push(['جمع طول لوله', '', `${fa(up(r.total))} متر`, `${fa(up(r.total * tubeKg(48.3, t)))} کیلوگرم با ضخامت ${fa(t, 1)}`]);
      show(rows, ['شاخهٔ ۶ متری', `${fa(r.bars)} شاخه`], `برای داربست به طول ${fa(o.L, 1)} و ارتفاع ${fa(o.H, 1)} متر، ${fa(r.bars)} شاخه لولهٔ ۶ متری لازم دارم:`, warn); },
    jack() { const warn = [], num = reader(warn), by = $('jM').value; document.querySelectorAll('[data-jm]').forEach(e => e.hidden = e.dataset.jm !== by);
      const d = by === 'dim' ? {L: num('jL'), W: num('jW')} : {area: num('jA')};
      const r = props({...d, sx: num('jX') / 100, sy: num('jY') / 100, t: num('jT'), spare: $('jS').checked ? .1 : 0});
      show([['مساحت سقف', '', `${fa(r.A, 1)} متر مربع`, ''], ['جک سقفی', 'زیر سقف، بدون زیر تیرها', `${fa(r.total)} عدد`, `${fa(r.per, 2)} جک در هر متر مربع`], ['سرجک', 'برای هر جک یک عدد', `${fa(r.total)} عدد`, ''], ['مهره جک سقفی', 'KGC-JN · برای هر جک یک عدد', `${fa(r.total)} عدد`, ''], ['بار تقریبی روی هر جک', 'بتن، قالب و نفرات', `${fa(up(r.load / 10) * 10)} کیلوگرم`, '']],
        ['سرجک لازم', `${fa(r.total)} عدد`], `برای سقف ${fa(r.A, 1)} متر مربعی این قطعه‌ها را لازم دارم:`, warn); },
    masahat() { const warn = [], num = reader(warn), o = {L: num('bL'), W: num('bW'), H: num('bH'), sides: $('bS').value}, r = building(o); RUN.last = {L: r.run, H: o.H};
      show([['مساحت هر طبقه', 'طول × عرض', `${fa(r.floor, 1)} متر مربع`, ''], ['محیط ساختمان', '۲ × (طول + عرض)', `${fa(r.P, 1)} متر`, ''], ['مساحت نما برای داربست', 'طول نماهای انتخاب‌شده × ارتفاع', `${fa(r.face, 1)} متر مربع`, ''], ['طول داربست', o.sides === 'all' ? 'با چهار گوشه' : '', `${fa(r.run, 1)} متر`, '']],
        ['متراژ داربست', `${fa(r.face, 1)} متر مربع`], `برای ساختمان ${fa(o.L, 1)} در ${fa(o.W, 1)} متر به ارتفاع ${fa(o.H, 1)} متر داربست لازم دارم:`, warn); },
    vazn() { const warn = [], num = reader(warn), D = num('wD'), t = num('wT'), l = num('wL'), n = num('wN'), k = $('wK').value, c = num('wC'), m = tubeKg(D, t), a = m * l * n, b = KG[k] * c, name = $('wK').selectedOptions[0].textContent;
      if (t * 2 >= D) { warn.push('ضخامت با قطر لوله جور نیست.'); }
      const rows = [['وزن هر متر لوله', `قطر ${fa(D, 1)}، ضخامت ${fa(t, 2)} میلی‌متر`, `${fa(m, 2)} کیلوگرم`, ''], ['وزن هر شاخه', `${fa(l, 1)} متری`, `${fa(m * l, 1)} کیلوگرم`, ''], ['وزن لوله‌ها', `${fa(n)} شاخه`, `${fa(a, 0)} کیلوگرم`, '']];
      if (c > 0) rows.push([`وزن ${name}`, `${fa(c)} عدد`, `${fa(b, 0)} کیلوگرم`, SACK.has(k) ? `${fa(up(c / 20))} گونی` : '']);
      show(rows, ['وزن کل بار', `${fa(a + b, 0)} کیلوگرم`], 'برای این بار استعلام دارم:', warn); },
  };
  const run = () => { const one = $('cR').value === '1'; $('cB').disabled = one; $('cB').closest('label').classList.toggle('off', one); RUN[tool](); };
  const open = (id, push) => { if (!RUN[id] || id === 'last') id = 'bast'; tool = id;
    document.querySelectorAll('.tool-tabs a').forEach(a => a.getAttribute('href') === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    document.querySelectorAll('[data-for]').forEach(e => e.hidden = !e.dataset.for.split(' ').includes(id));
    if (push) history.replaceState(null, '', '#' + id); run(); };
  document.querySelector('.tool-tabs').addEventListener('click', e => { const a = e.target.closest('a'); if (a) { e.preventDefault(); open(a.getAttribute('href').slice(1), true); } });
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (RUN[h]) open(h); });
  /* a thicker slab brings the props closer; the visitor can still change the spacing */
  $('jT').addEventListener('input', () => { const t = +$('jT').value, s = t <= 10 ? 110 : t <= 15 ? 90 : 65; $('jX').value = $('jY').value = s; });
  $('cf').addEventListener('input', run); $('cf').addEventListener('submit', e => e.preventDefault());
  document.querySelectorAll('[data-send]').forEach(b => b.onclick = () => { const r = RUN.last; $('cL').value = Math.ceil(r.L * 10) / 10; $('cH').value = r.H; open(b.dataset.send, true); });
  $('cCopy').onclick = e => { e.preventDefault(); navigator.clipboard && navigator.clipboard.writeText($('cCopy').dataset.msg).then(() => { $('cCopy').textContent = 'کپی شد ✓'; setTimeout(() => $('cCopy').textContent = 'کپی فهرست', 1800); }); };
  open(location.hash.slice(1));
}
