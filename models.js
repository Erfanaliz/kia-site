/* Product models shared by the products page: the photo-textured Foolad Bast assembly, base plate and joint pin.
   Same geometry and textures as the single-part viewers (foolad.html, base.html, pin.html). Units: mm. */
import * as THREE from 'three';
import {loadBody, loadLeaf, loadBasePlate, loadPinBody, loadSwivelHalf, partMaterial, loadHclamp, loadHingeParts, castLettering} from './body3d.js';
import {bolt, nut, washer, hexBolt, rodBolt, eyeBolt, hollowPipe, iBeam} from './hw.js';

const loader = new THREE.TextureLoader();
export const tex = f => { const t = loader.load(f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const castTex = (() => { const t = tex('img/cast.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
const castTexP = (() => { const t = castTex.clone(); t.repeat.set(.6, .6); t.needsUpdate = true; return t; })();
const photo = (t, extra = {}) => new THREE.MeshStandardMaterial({map: t, bumpMap: t, bumpScale: .8, roughness: .62, metalness: .42, envMapIntensity: .55, ...extra});
const shade = o => { o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; };

/* ======================================================================= Foolad Bast */
/* the full clamp. open(e): 0 = assembled (leaf facing the viewer), 1 = exploded side view */
export async function buildFoolad(variant = ''){
  const sw = variant === 'swivel';
  const LEAF = await loadLeaf(sw ? 'coubler' : variant);   // one casting: arch, lug and horns in a single filleted solid
  const TUBE_Y = sw ? 36 : 31.65, HOLE = 33.1, FLANGE = 14;
  const root = new THREE.Group(), pose = new THREE.Group(), clamp = new THREE.Group(); root.add(pose); pose.add(clamp); clamp.rotation.y = Math.PI / 2;
  const parts = [];
  let HALF = null, swivelGroup = null;
  if (sw) {   // swivel: two identical half-bodies on a steel rivet, a thin ring between them
    HALF = await loadSwivelHalf();
    const steel = new THREE.MeshStandardMaterial({color: 0x2e2f30, roughness: .5, metalness: .7, envMapIntensity: .5});
    const rivet = new THREE.Group(), headP = [[0, 3.6], [5, 3.4], [9, 2.6], [11.6, 1.4], [12.5, .2], [12.5, 0], [8, 0]].map(([r, y]) => new THREE.Vector2(r, y));
    for (const sy of [1, -1]) { const h = new THREE.Mesh(new THREE.LatheGeometry(headP.slice().reverse(), 48), HALF.material); h.position.y = sy * (TUBE_Y - 24.6 + .8); if (sy < 0) h.rotation.x = Math.PI; rivet.add(h); }
    rivet.add(new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 2 * (TUBE_Y - 24.6), 32), steel), new THREE.Mesh(new THREE.CylinderGeometry(44.5, 44.5, 1.6, 96), steel));
    clamp.add(rivet); parts.push({obj: rivet, dir: new THREE.Vector3(), dist: 0, id: 'body'});
  } else { const body = await loadBody(variant); clamp.add(body); parts.push({obj: body, dir: new THREE.Vector3(), dist: 0, id: 'body'}); }
  for (const lower of [false, true]) {
    const outer = new THREE.Group(), g = new THREE.Group(); outer.add(g); clamp.add(outer);
    if (lower) { g.rotation.x = Math.PI; outer.rotation.y = Math.PI / 2; if (sw) swivelGroup = outer; }
    if (sw) { const hb = HALF.clone(); hb.position.y = .8; g.add(hb); parts.push({obj: hb, dir: new THREE.Vector3(0, 1, 0), dist: 16, id: lower ? 'halfB' : 'halfA'}); }
    const lf = new THREE.Group().add(LEAF.clone()); lf.rotation.y = Math.PI / 2; lf.position.y = TUBE_Y; g.add(lf);
    parts.push({obj: lf, dir: new THREE.Vector3(0, 1, 0), dist: 62, id: lower ? 'leafB' : 'leafA'});
    for (const sx of [-1, 1]) {
      const x = sx * HOLE, seat = TUBE_Y + FLANGE;
      const w = washer(); w.position.set(x, seat, 0); g.add(w); parts.push({obj: w, dir: new THREE.Vector3(0, 1, 0), dist: 98, id: `wash${lower ? 'B' : 'A'}${sx}`});
      const n = nut(); n.position.set(x, seat + 3, 0); g.add(n); parts.push({obj: n, dir: new THREE.Vector3(0, 1, 0), dist: 128, id: `nut${lower ? 'B' : 'A'}${sx}`});
      const b = bolt(); b.rotation.set(0, Math.PI / 2, Math.PI); b.position.set(x, TUBE_Y - 25.15, 0); g.add(b);
      parts.push({obj: b, dir: new THREE.Vector3(sx * .35, -1, 0).normalize(), dist: 95, id: `bolt${lower ? 'B' : 'A'}${sx}`});
    }
  }
  parts.forEach(p => p.home = p.obj.position.clone());
  const byId = id => parts.find(p => p.id === id).obj;
  const info = [
    ...(sw ? [{obj: byId('halfA'), t: 'نیمه‌ی بدنه', d: 'چدن داکتیل، Ø90؛ دو نیمه‌ی یکسان، هر کدام با بستر یک لوله.'},
              {obj: byId('body'), t: 'پرچ گردان', d: 'پرچ فولادی با سر Ø25؛ دو نیمه حول آن ۳۶۰ درجه می‌چرخند.'}]
           : [{obj: byId('body'), t: 'بدنه', d: 'چدن داکتیل؛ دو بستر عمود بر هم، هر کدام برای یک لوله‌ی ۴۸٫۳.'}]),
    {obj: byId('leafA'), t: 'برگ', d: variant !== '' ? 'فک رویی با نشان COUBLER در قاب برجسته.' : 'فک رویی با نشان فولاد بست، ردهٔ B و شماره‌ی پروانه‌ی استاندارد.'},
    {obj: byId('boltA1'), t: 'پیچ سرچکشی M12', d: 'طول زیر سر ۶۰ میلی‌متر، آب‌کاری زرد؛ وزن ۵۵٫۵ گرم. سرش در بدنه قفل می‌شود.'},
    {obj: byId('washA-1'), t: 'واشر', d: 'قطر ۲۴، سوراخ ۱۲، ضخامت ۳ میلی‌متر.'},
    {obj: byId('nutA-1'), t: 'مهره', d: 'M12 شش‌گوش، ارتفاع ۱۲ میلی‌متر، آب‌کاری زرد؛ وزن ۲۲٫۵ گرم.'},
  ];
  const open = e => {
    parts.forEach(p => p.obj.position.copy(p.home).addScaledVector(p.dir, p.dist * e));
    if (swivelGroup) swivelGroup.rotation.y = Math.PI / 4 + (Math.PI / 4) * e;   // closed at 45 degrees; opening turns the halves about the rivet
    pose.rotation.order = 'YXZ'; pose.rotation.x = (Math.PI / 2 - .32) * (1 - e) + .22 * e; pose.rotation.y = -.45 * e;
  };
  open(0);
  return {root: shade(root), info, open, size: sw ? 135 : 100, openScale: .5};
}

/* ======================================================================= base plate and pin: one casting each */
const anchor = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };

export async function buildBase(){
  const root = new THREE.Group(), part = new THREE.Group(); root.add(part); part.position.y = -37;
  part.add(await loadBasePlate());
  const info = [
    {obj: anchor(part, 0, 62, 0), t: 'میله‌ی ستاره‌ای', d: 'داخل لوله‌ی عمودی می‌رود و جلوی لغزیدن و چرخیدن آن را می‌گیرد.'},
    {obj: anchor(part, -14, 17, 18), t: 'طوقه‌ی تقویتی', d: 'گوشه‌ی گرد ریخته‌گری پای میله؛ تنش را پخش می‌کند.'},
    {obj: anchor(part, 0, 14.5, 34), t: 'نشان COUBLER', d: 'نشان سازنده، ریخته‌شده روی صفحه.'},
    {obj: anchor(part, 54, 6, 0), t: 'صفحه‌ی Ø110', d: 'بار عمود را روی زمین یا زیرسری پخش می‌کند.'},
  ];
  const open = e => { part.rotation.x = .5 * e; part.rotation.y = -.6 * e; };
  return {root: shade(root), info, open, size: 110, openScale: 1};
}

export async function buildPin(){
  const root = new THREE.Group(), part = new THREE.Group(); root.add(part);
  part.add(await loadPinBody());
  const info = [
    {obj: anchor(part, 0, 27, 0), t: 'طوقه‌ی میانی Ø54', d: 'لبه‌ی دو لوله روی آن می‌نشیند و جای دقیق اتصال را نگه می‌دارد.'},
    {obj: anchor(part, 60, 10, -10), t: 'مقطع صلیبی ۴۰', d: 'چهار بازو داخل لوله‌ی Ø48.3 جا می‌گیرند و لوله را هم‌محور نگه می‌دارند.'},
    {obj: anchor(part, -45, 3.5, -11), t: 'نشان COUBLER', d: 'برجسته روی بازوی کناری.'},
    {obj: anchor(part, -89, 0, 0), t: 'طول ۱۸۰', d: 'نیمی داخل هر لوله؛ داربست را بدون افت استحکام بلندتر می‌کند.'},
  ];
  const open = e => { part.rotation.y = -.5 * e; part.rotation.x = .35 * e; };
  return {root: shade(root), info, open, size: 180, openScale: .9};
}

export const buildCoubler = () => buildFoolad('coubler');
export const buildSwivel = () => buildFoolad('swivel');   // swivel: two half-bodies on a rivet, Coubler leaves and hardware   // 4-bolt Coubler: Foolad Bast build, COUBLER leaf

/* ======================================================================= sleeve coupler (اتصال رابط)
   catalog: 60 x 200 for Ø48.3 tube. From the studio photo: set bolts 72 mm either side of the middle, welded nuts,
   sleeve, nuts and bolt heads all in the same black finish. Two tubes meet end to end inside it. */
export async function buildSleeve(){
  const root = new THREE.Group(), pose = new THREE.Group(), part = new THREE.Group(); root.add(pose); pose.add(part);
  const skin = partMaterial('sleeve');
  const RO = 30, RI = 25.4, HL = 100, c = 1.2;
  const prof = [[RI, -HL + c], [RI + c, -HL], [RO - c, -HL], [RO, -HL + c], [RO, HL - c], [RO - c, HL], [RI + c, HL], [RI, HL - c], [RI, -HL + c]].map(([r, y]) => new THREE.Vector2(r, y));
  const tg = new THREE.LatheGeometry(prof, 120); tg.rotateZ(Math.PI / 2);
  const tube = new THREE.Mesh(tg, skin); part.add(tube);
  const parts = [{obj: tube, dir: new THREE.Vector3(), dist: 0, id: 'sleeve'}];
  for (const sx of [-1, 1]) {
    const x = sx * 72;
    const n = nut(skin); n.position.set(x, RO - 1.5, 0); part.add(n);
    const bead = new THREE.TorusGeometry(11.8, 2.6, 10, 72); bead.rotateX(Math.PI / 2);   // weld round the foot of the nut
    { const p = bead.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .2 * Math.sin(a * 23) + .12 * Math.sin(a * 41 + 1.3);
        p.setY(i, p.getY(i) * k); p.setX(i, p.getX(i) * (1 + .03 * Math.sin(a * 7))); } bead.computeVertexNormals(); }
    const bm = new THREE.Mesh(bead, skin); bm.position.set(x, RO - .3, 0); part.add(bm);
    parts.push({obj: n, dir: new THREE.Vector3(), dist: 0, id: `nut${sx}`});
    const b = hexBolt(24, skin); b.position.set(x, RO - 1.5 + 12 + 2, 0); part.add(b);
    parts.push({obj: b, dir: new THREE.Vector3(0, 1, 0), dist: 50, id: `bolt${sx}`});
  }
  // the two scaffold tubes, end to end in the middle of the sleeve (galvanised steel)
  const pipeM = new THREE.MeshStandardMaterial({color: 0x6f7377, roughness: .5, metalness: .7, envMapIntensity: .55});
  for (const sx of [-1, 1]) {
    const pp = hollowPipe(230, pipeM); pp.rotation.z = Math.PI / 2; pp.position.x = sx * (115 + .6); part.add(pp);
    parts.push({obj: pp, dir: new THREE.Vector3(sx, 0, 0), dist: 110, id: `pipe${sx}`});
  }
  parts.forEach(p => p.home = p.obj.position.clone());
  const byId = id => parts.find(p => p.id === id).obj;
  const info = [
    {obj: byId('sleeve'), t: 'غلاف', d: 'قطر ۶۰، طول ۲۰۰ میلی‌متر؛ دو سر لوله‌ی ۴۸٫۳ داخل آن به هم می‌رسند.'},
    {obj: byId('nut1'), t: 'مهره‌ی جوشی', d: 'مهره‌ی M12 که روی غلاف جوش شده است.'},
    {obj: byId('bolt1'), t: 'پیچ قفل M12', d: 'با سفت شدن، لوله را درون غلاف محکم نگه می‌دارد؛ هر سر یک پیچ.'},
    {obj: byId('pipe1'), t: 'لوله‌ی داربست Ø48.3', d: 'دو لوله در امتداد هم، سر به سر داخل غلاف.'},
  ];
  const open = e => {
    parts.forEach(p => p.obj.position.copy(p.home).addScaledVector(p.dir, p.dist * e));
    pose.rotation.order = 'YXZ'; pose.rotation.x = .38 + .1 * e; pose.rotation.y = -.35 - .25 * e;
  };
  open(0);
  return {root: shade(root), info, open, size: 290, openScale: 1, parts};
}

/* ======================================================================= H-clamp (بست آهنگیر, KGC-BR)
   joins a scaffold tube to a steel profile at 90 degrees. catalog: 110 x 130, tube Ø48.3, 1.50 kg. From the photos:
   a C-shaped casting — the front web carries the COUBLER panel and registration number, the box at the bottom carries
   the upper half of the tube ring, and the lip at the top reaches back over the profile. The profile slides into the
   opening at the back and an M12 eye bolt through the lip is screwed down onto it. A lower jaw, hinged on the right
   rivet, closes the ring round the tube and hooks over the left rivet. */
export async function buildHclamp(){
  const root = new THREE.Group(), pose = new THREE.Group(), part = new THREE.Group(); root.add(pose); pose.add(part);
  const {body, jaw} = await loadHclamp(); part.add(body);
  const hinge = new THREE.Group(); hinge.position.set(39, 10, 0); part.add(hinge); jaw.position.set(-39, -10, 0); hinge.add(jaw);
  const steel = new THREE.MeshStandardMaterial({color: 0x3a3b3c, roughness: .5, metalness: .65, envMapIntensity: .5});
  const rivets = new THREE.Group();
  for (const [x, y] of [[-41, 5.7], [39, 10]]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 44, 20), steel); pin.rotation.x = Math.PI / 2; pin.position.set(x, y, -5); rivets.add(pin);
    for (const sz of [1, -1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(7.4, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), body.material);
      h.scale.set(1.08, .85, 1.08); h.rotation.x = sz * Math.PI / 2; h.position.set(x, y, sz > 0 ? 17 : -27); rivets.add(h); }
  }
  part.add(rivets);
  // set bolt: M12 hex bolt, 70 mm under the head, screwed down through the lip until it bears on the profile
  const tb = hexBolt(70); tb.position.set(0, 38 + 8.5 + 70, -12); part.add(tb);
  // eye bolt: 90 mm, its eye hangs on the left rivet; it drops into the fork of the jaw arm and a nut under the arm draws the jaw shut
  const eyePivot = new THREE.Group(); eyePivot.position.set(-41, 5.7, -6); part.add(eyePivot);
  const eb = eyeBolt(70); eb.position.set(0, -10.5, 0); eyePivot.add(eb);
  eb.children[1].material = eb.children[2].material = body.material;   // the forged neck and eye are cast-finish like the body   // 90 mm overall: 70 mm shank + neck and eye
  const en = nut(); en.position.set(0, -10.9 - 12 - 5.7, 0); eyePivot.add(en);   // nut against the underside of the arm (y -10.9)
  const metal = c => new THREE.MeshStandardMaterial({color: c, roughness: .5, metalness: .7, envMapIntensity: .55});
  const pipe = hollowPipe(230, metal(0x6f7377)); pipe.rotation.x = Math.PI / 2; part.add(pipe);
  // the steel beam: an IPE 200 whose lower flange edge sits in the C opening, at 90 degrees to the tube
  const prof = iBeam(300, metal(0x55595c)); prof.position.set(0, 38, -1 - 50); part.add(prof);   // flange edge against the web, resting on the ring housing
  const parts = [{obj: body, id: 'body'}, {obj: jaw, id: 'jaw'}, {obj: eb, id: 'bolt'}, {obj: tb, id: 'tbolt'}, {obj: pipe, id: 'pipe'}, {obj: rivets, id: 'rivet'}, {obj: prof, id: 'profile'}];
  const H = {tb: tb.position.clone(), en: en.position.clone(), pipe: pipe.position.clone(), prof: prof.position.clone()};
  const info = [
    {obj: body, t: 'بدنه‌ی H', d: 'چدن داکتیل ۱۱۰ × ۱۳۰. پشت آن دهانه‌ای است که پروفیل در آن می‌نشیند؛ نشان COUBLER و شماره‌ی ثبت ۱۳۰۹۶۴ روی آن ریخته شده است.'},
    {obj: tb, t: 'پیچ سفت‌کن پروفیل M12', d: 'طول زیر سر ۷۰ میلی‌متر؛ از سوراخ رزوه‌دار لبه‌ی بالا رد می‌شود و روی پروفیل سفت می‌شود.'},
    {obj: prof, t: 'تیرآهن (لبه)', d: 'لبه‌ی بال تیرآهن در دهانه‌ی پشت بدنه قرار می‌گیرد، عمود بر لوله.'},
    {obj: jaw, t: 'فک گرد', d: 'نیمه‌ی پایین حلقه؛ روی پرچ سمت راست لولا شده و دور لوله‌ی ۴۸٫۳ بسته می‌شود.'},
    {obj: eb, t: 'پیچ چشمی M12', d: 'طول ۹۰ میلی‌متر؛ چشمی آن روی پرچ چپ است و با مهره، فک را دور لوله سفت می‌کند.'},
    {obj: rivets, t: 'پرچ‌ها', d: 'پرچ لولای فک و پرچ پیچ چشمی.'},
    {obj: pipe, t: 'لوله‌ی داربست Ø48.3', d: 'لوله در حلقه قفل می‌شود.'},
  ];
  const open = e => {
    hinge.rotation.z = 1.05 * e;
    tb.position.copy(H.tb).add(new THREE.Vector3(0, 40 * e, 0)); tb.rotation.y = 3 * e;    // the set bolt unscrews upward
    en.position.copy(H.en).add(new THREE.Vector3(0, -38 * e, 0)); en.rotation.y = -3 * e;  // the nut runs down the eye bolt
    eyePivot.rotation.z = -.75 * Math.min(1, e * 1.4);                                     // the eye bolt swings out of the fork on its rivet
    prof.position.copy(H.prof).add(new THREE.Vector3(0, 0, -110 * e));                      // the profile slides out of the back
    pipe.position.copy(H.pipe).add(new THREE.Vector3(0, -70 * e, 0));                      // the tube drops out of the opened ring
    pose.rotation.order = 'YXZ'; pose.rotation.x = .18; pose.rotation.y = .62 + .12 * e;
  };
  open(0);
  return {root: shade(root), info, open, size: 260, openScale: 1, parts};
}

/* ======================================================================= hinged right-angle coupler (بست دو پیچ, KGC-HL)
   catalog: 100 x 100, tube Ø48.3, 1.20 kg, bolt 60 and washer 3. Each tube is held by its own jaw: hinged on one side,
   closed on the other by an eye bolt that swings up into the jaw's fork and is drawn down with a nut. The two sides
   are the same casting set, turned over and at 90 degrees, joined through the central block. */
export async function buildHinge(){
  const root = new THREE.Group(), pose = new THREE.Group(), part = new THREE.Group(); root.add(pose); pose.add(part);
  const P = await loadHingeParts(), mat = P.body.material, jmat = P.jaw.material;
  const metal = c => new THREE.MeshStandardMaterial({color: c, roughness: .5, metalness: .7, envMapIntensity: .55});
  const steel = new THREE.MeshStandardMaterial({color: 0x3a3b3c, roughness: .5, metalness: .65, envMapIntensity: .5});
  // fitted to the studio photo: tube axes 58 apart (29 each side of centre), hinge pin x -44, bolt axis x +37, pivot 17 below
  const D = 29, HX = -44, BX = 37, PY = -17, RO = 31;
  // COUBLER, raised on the crown of the jaw and bent round it, inside the raised frame (letters 48 x 15 as on the casting)
  const txt = await castLettering('base/text.json', 1.6);
  { const p = txt.attributes.position;
    for (let i = 0; i < p.count; i++) { const sx = p.getX(i) * 1.03 - 3.4, sy = p.getY(i) * 1.45, sz = p.getZ(i), th = sx / 45, rr = 45.75 + sz;   // on the flattened crown (R45, 14 below the axis)
      p.setXYZ(i, rr * Math.sin(th), rr * Math.cos(th) - 14, -sy); }
    txt.computeVertexNormals(); }
  part.add(P.body);                                                        // one casting, both seats
  const sides = [], parts = [{obj: P.body, id: 'body'}];
  for (const lower of [false, true]) {
    const outer = new THREE.Group(), g = new THREE.Group(); outer.add(g); part.add(outer);
    g.position.y = D; if (lower) outer.rotation.set(Math.PI, Math.PI / 2, 0);
    const hinge = new THREE.Group(); hinge.position.set(HX, 0, 0); g.add(hinge);
    const jaw = P.jaw.clone(); jaw.position.set(-HX, 0, 0); hinge.add(jaw);
    jaw.add(new THREE.Mesh(txt, jmat));
    for (const [x, y, len] of [[HX, 0, 40], [BX, PY, 41]]) {                // riveted steel pins, heads peened round
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, len, 20), steel); pin.rotation.x = Math.PI / 2; pin.position.set(x, y, 0); g.add(pin);
      for (const sz of [1, -1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(5.5, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat); h.scale.set(1, .55, 1); h.rotation.x = sz * Math.PI / 2; h.position.set(x, y, sz * len / 2); g.add(h); }
    }
    const piv = new THREE.Group(); piv.position.set(BX, PY, 0); g.add(piv);
    const eb = eyeBolt(36); eb.rotation.z = Math.PI; eb.position.y = 10.5; piv.add(eb);   // eye on the pivot pin in the window, shank up through the fork
    const w = washer(); w.position.set(0, 27, 0); piv.add(w);                             // on the fork (fork top 10 above the parting line)
    const n = nut(); n.position.set(0, 30, 0); piv.add(n);
    const tube = hollowPipe(200, metal(0x6f7377)); tube.rotation.x = Math.PI / 2; g.add(tube);
    sides.push({hinge, piv, w, n, tube, wH: w.position.clone(), nH: n.position.clone()});
    if (!lower) parts.push({obj: jaw, id: 'jaw'}, {obj: eb, id: 'bolt'}, {obj: n, id: 'nut'}, {obj: tube, id: 'pipe'});
  }
  const byId = id => parts.find(p => p.id === id).obj;
  const info = [
    {obj: byId('body'), t: 'بدنه', d: 'چدن داکتیل ۱۰۰ × ۱۰۰؛ یک ریخته‌گری با دو بستر عمود بر هم، هر کدام برای یک لوله‌ی ۴۸٫۳.'},
    {obj: byId('jaw'), t: 'فک لولایی COUBLER', d: 'روی پین فولادی پرچ‌شده لولا می‌شود؛ باز کنید، روی لوله بنشانید، ببندید.'},
    {obj: byId('bolt'), t: 'پیچ چشمی M12', d: 'طول ۶۰ میلی‌متر؛ روی پین داخل پنجره‌ی بدنه می‌چرخد و در دوشاخه‌ی فک می‌نشیند.'},
    {obj: byId('nut'), t: 'مهره و واشر', d: 'واشر ۳ میلی‌متر؛ مهره فک را روی لوله سفت می‌کند. گشتاور ۴۰ تا ۸۰ نیوتن‌متر.'},
    {obj: byId('pipe'), t: 'لوله‌ی داربست Ø48.3', d: 'دو لوله با زاویه‌ی ۹۰ درجه به هم قفل می‌شوند.'},
  ];
  const open = e => {
    const a = Math.min(1, e * 1.6), b = Math.max(0, (e - .3) / .7);
    for (const S of sides) {
      S.n.position.copy(S.nH).add(new THREE.Vector3(0, 14 * a, 0)); S.n.rotation.y = -4 * a;
      S.w.position.copy(S.wH).add(new THREE.Vector3(0, 10 * a, 0));
      S.piv.rotation.z = -.5 * a;                                         // the eye bolt swings out of the fork
      S.hinge.rotation.z = 1.7 * b;                                       // the jaw opens on its hinge
      S.tube.position.y = 75 * b;                                         // and the tube lifts out of the open seat
    }
    pose.rotation.order = 'YXZ'; pose.rotation.x = .5; pose.rotation.y = -.55 + .25 * e;
  };
  open(0);
  return {root: shade(root), info, open, size: 160, openScale: 1, parts};
}

/* ======================================================================= scaffold tube and coupler hardware,
   the same bolt, nut and washer that sit on the couplers above */
function loose(obj, size, rx, ry, info){
  const root = new THREE.Group(), pose = new THREE.Group(); root.add(pose); pose.add(obj);
  obj.position.sub(new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3()));
  const marks = info.map(([x, y, z, t, d]) => ({obj: anchor(pose, x, y, z), t, d}));
  const open = e => { pose.rotation.x = rx + .15 * e; pose.rotation.y = ry - .45 * e; };
  open(0);
  return {root: shade(root), info: marks, open, size, openScale: 1};
}
/* a strapped bundle of twelve tubes, 5-4-3 */
export async function buildTube(){
  const ro = 24.15, ri = 21, L = 430, rows = [5, 4, 3], g = new THREE.Group();
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = 'rgb(188,188,188)'; x.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 6000; i++) { const v = 188 + (rnd() - .5) * 90, r = 1 + rnd() * rnd() * 3; x.fillStyle = `rgba(${v},${v},${v},.35)`; x.beginPath(); x.ellipse(rnd() * 256, rnd() * 1024, r, r * 14, 0, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const skin = new THREE.MeshStandardMaterial({color: 0x8f9294, map: t, metalness: .8, roughness: .48, envMapIntensity: .7});
  const bore = new THREE.MeshStandardMaterial({color: 0x3a3a39, metalness: .6, roughness: .7, side: THREE.BackSide});
  const end = new THREE.MeshStandardMaterial({color: 0xa8aaac, metalness: .8, roughness: .4});
  const strap = new THREE.MeshStandardMaterial({color: 0x35383b, metalness: .8, roughness: .45, side: THREE.DoubleSide});
  const og = new THREE.CylinderGeometry(ro, ro, L, 48, 1, true), ig = new THREE.CylinderGeometry(ri, ri, L, 48, 1, true), rg = new THREE.RingGeometry(ri, ro, 48), pts = [];
  rows.forEach((n, r) => { for (let i = 0; i < n; i++) {
    const p = new THREE.Group(), o = new THREE.Mesh(og, skin); o.rotation.y = rnd() * 7; p.add(o, new THREE.Mesh(ig, bore));
    for (const s of [-1, 1]) { const e = new THREE.Mesh(rg, end); e.rotation.x = -s * Math.PI / 2; e.position.y = s * L / 2; p.add(e); }
    const z = (i - (n - 1) / 2) * ro * 2.01, y = ro + r * ro * 1.732; p.rotation.z = Math.PI / 2; p.position.set((rnd() - .5) * 22, y, z); g.add(p);
    for (let k = 0; k < 64; k++) { const q = k / 32 * Math.PI; pts.push([z + Math.cos(q) * (ro + .9), y + Math.sin(q) * (ro + .9)]); }
  } });
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = P => { const h = []; for (const p of P) { while (h.length > 1) { const [u, v] = h.slice(-2); if ((v[0] - u[0]) * (p[1] - u[1]) - (v[1] - u[1]) * (p[0] - u[0]) > 0) break; h.pop(); } h.push(p); } h.pop(); return h; };
  const hull = [...half(pts), ...half([...pts].reverse())];
  for (const x0 of [-125, 125]) { const pos = [], idx = [], n = hull.length; hull.forEach(([z, y]) => pos.push(x0 - 9, y, z, x0 + 9, y, z));
    for (let i = 0; i < n; i++) { const p = i * 2, q = (i + 1) % n * 2; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.setIndex(idx); s.computeVertexNormals(); g.add(new THREE.Mesh(s, strap)); }
  return loose(g, 430, .3, -.75, [[0, 62, 0, 'لولهٔ Ø48.3', 'لولهٔ استاندارد داربست؛ بست‌های ما برای همین قطر ساخته شده‌اند.']]);
}
export async function buildBolt(){
  const g = new THREE.Group(), b = bolt(); b.rotation.z = -Math.PI / 2.6; g.add(b);
  return loose(g, 100, .25, .5, [[0, 0, 0, 'پیچ سرچکشی M12', 'طول زیر سر ۶۰ میلی‌متر، سر آن در بدنهٔ بست قفل می‌شود.']]);
}
export async function buildNut(){
  const g = new THREE.Group(); g.add(nut());
  return loose(g, 44, .75, .35, [[0, 8, 0, 'مهرهٔ M12', 'شش‌گوش، ارتفاع ۱۲ میلی‌متر.']]);
}
export async function buildWasher(){
  const g = new THREE.Group(); g.add(washer());
  return loose(g, 44, .95, .3, [[10, 2, 0, 'واشر', 'قطر ۲۴، سوراخ ۱۲، ضخامت ۳ میلی‌متر.']]);
}
