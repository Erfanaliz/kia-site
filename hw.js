/* Yellow-zinc hardware for Foolad Bast: hammer-head bolt M12 x 60, hex nut M12 (AF 19, 12 high), washer 24/12.5 x 3.
   Real geometry rather than stand-ins: a helical ISO thread (pitch 1.75) on the bolt and inside the nut,
   30-degree chamfered nut corners, rounded washer edges. Colour comes from the photos of the user's own parts. */
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const ld = new THREE.TextureLoader();
const tex = f => { const t = ld.load(f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const ZINC = {roughness: .55, metalness: .55, envMapIntensity: .55, color: 0x8c8c8a};   // plain dark steel, as on the 4-bolt Coubler photo
let M = null;
function mats(){
  if (M) return M;
  const boltT = tex('hw/bolt.jpg'), faceT = tex('hw/nutface.jpg'), sideT = tex('hw/nutside.jpg'), washT = tex('hw/washer.jpg');
  const gold = new THREE.Color().setRGB(.36, .36, .35, THREE.SRGBColorSpace);   // muted zinc-yellow, as in the studio photos
  return M = {
    bolt: new THREE.MeshStandardMaterial({map: boltT, bumpMap: boltT, bumpScale: .35, ...ZINC}),
    nutSide: new THREE.MeshStandardMaterial({map: sideT, ...ZINC}),   // photo is a touch hotter than the part
    nutFace: new THREE.MeshStandardMaterial({map: faceT, ...ZINC}),
    bore: new THREE.MeshStandardMaterial({...ZINC, color: gold.clone().multiplyScalar(.6), roughness: .45}),
    washer: new THREE.MeshStandardMaterial({map: washT, ...ZINC}),
  };
}

/* a surface given as radius r(theta, y) over a grid; uvf(theta, r, y) gives its photo coordinates */
function polarSurface(thetaN, ys, rf, uvf, inward = false){
  const pos = [], uv = [], idx = [], W = thetaN + 1;
  for (let j = 0; j < ys.length; j++) for (let i = 0; i <= thetaN; i++) {
    const th = i / thetaN * Math.PI * 2, y = ys[j], r = rf(th, y);
    pos.push(Math.sin(th) * r, y, Math.cos(th) * r); const [u, v] = uvf(th, r, y); uv.push(u, v);
  }
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < thetaN; i++) {
    const a = j * W + i, b = a + W;
    if (inward) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const range = (a, b, n) => Array.from({length: n + 1}, (_, k) => a + (b - a) * k / n);
/* ISO metric thread: depth h = 0.613 P; rounded crest and root so it catches light like rolled thread */
const P = 1.75, H3 = .613 * P;
function threadR(major, th, y, sign){
  const f = ((y / P + sign * th / (Math.PI * 2)) % 1 + 1) % 1;                 // helix phase
  const tri = Math.abs(f - .5) * 2;                                          // 0 at root middle .. 1 at crest
  const s = Math.min(1, Math.max(0, (tri - .12) / .76)), sm = s * s * (3 - 2 * s);
  return major - H3 * (1 - sm);
}

/* ---------------- bolt: hammer head (oval dome), plain shank, 33 mm of thread, chamfered tip; axis +y, under-head at y=0 */
let BOLT = null;
function boltGeos(){
  if (BOLT) return BOLT;
  const photoUV = (th, r, y) => { const sx = Math.sin(th) * Math.abs(r) * 16.2; return [(232 + sx * (Math.cos(th) < 0 ? -1 : 1)) / 460, 1 - (7 + (12 - y) * 16.2) / 1180]; };
  // head: oval dome (narrow across, as on the real part), with a small fillet into the shank
  const headP = [[0, 12], [3, 11.85], [6, 11.2], [8.6, 10], [10.6, 8.2], [11.9, 6], [12.5, 3.8], [12.6, 2.2], [12.3, 1], [11.6, .3], [10.4, 0], [7.2, 0], [6.4, -.35], [6.05, -.9]];
  const head = new THREE.LatheGeometry(headP.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 72);
  { const p = head.attributes.position, u = head.attributes.uv; for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = p.getY(i), r = Math.hypot(x, z), th = Math.atan2(x, z), k = r > 6.4 ? .62 + .38 * Math.max(0, (7.2 - r) / .8) : 1;
      p.setZ(i, z * Math.min(1, k)); const [uu, vv] = photoUV(th, r, y); u.setXY(i, uu, vv); } head.computeVertexNormals(); }
  // shank and thread: one surface, the thread runs out over one turn where it starts
  const ys = [...range(-.9, -24, 24), ...range(-24.2, -58.2, Math.round(34 / P * 14)), ...range(-58.4, -60, 4)];
  const shank = polarSurface(48, ys, (th, y) => {
    if (y > -24) return 6;
    const run = Math.min(1, (-24 - y) / P), tr = threadR(6, th, y, 1);
    let r = 6 + (tr - 6) * run;
    if (y < -58.2) r = Math.min(r, 5.1 - (-58.2 - y) * .9);                     // chamfered end
    return r;
  }, photoUV);
  const tip = new THREE.CircleGeometry(3.6, 32); tip.rotateX(Math.PI / 2); tip.translate(0, -60, 0);
  { const p = tip.attributes.position, u = tip.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, ...photoUV(Math.atan2(p.getX(i), p.getZ(i)), Math.hypot(p.getX(i), p.getZ(i)), -59)); }
  return BOLT = [head, shank, tip];
}
export function bolt(){ const m = mats(), g = new THREE.Group(); boltGeos().forEach(x => g.add(new THREE.Mesh(x, m.bolt))); return shade(g); }

/* ---------------- nut: hex AF 19, 12 high, 30-degree chamfer on both faces (the curved arcs on every flat), threaded bore */
let NUT = null;
function nutGeos(){
  if (NUT) return NUT;
  const Hh = 12, AF = 19, R = AF / Math.sqrt(3), rc = AF / 2 * .96, t30 = Math.tan(Math.PI / 6);
  const hexR = th => { const a = ((th + Math.PI / 6) % (Math.PI / 3) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6; return AF / 2 / Math.cos(a); };
  const coneR = y => rc + Math.min(y, Hh - y) / t30;
  const outerR = (th, y) => Math.min(hexR(th), coneR(y));
  // flats: photo of the nut side laid across each flat
  const flatUV = (th, r, y) => { const a = ((th + Math.PI / 6) % (Math.PI / 3) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6; return [.5 + Math.tan(a) * AF / 2 / R * .5, y / Hh]; };
  const outer = polarSurface(360, [...range(0, 1.2, 8), ...range(1.4, 10.6, 12), ...range(10.8, 12, 8)], outerR, flatUV, true);
  const faceUV = (x, z) => [.5 + x / (AF * 1.18), .5 - z / (AF * 1.18)];
  const faces = [0, Hh].map(y => {
    const N = 120, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) { const th = i / N * Math.PI * 2, ro = outerR(th, y), ri = 6.75;
      for (const r of [ri, ro]) { const x = Math.sin(th) * r, z = Math.cos(th) * r; pos.push(x, y, z); uv.push(...faceUV(x, z)); } }
    for (let i = 0; i < N; i++) { const a = i * 2; if (y > 0) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  });
  // bore: countersink at each face into an internal ISO thread
  const bore = polarSurface(48, range(0, Hh, Math.round(Hh / P * 14)), (th, y) => {
    const d = Math.min(y, Hh - y), cs = 6.75 - d * 1.2;                          // 120-degree countersink
    return Math.max(Math.min(cs, 6.75), threadR(6.05, th, y, 1));               // same helix as the bolt, a hair of clearance
  }, (th, r, y) => [th / (Math.PI * 2), y / Hh]);
  return NUT = {outer, faces, bore};
}
export function nut(paint = null){
  const m = mats(), G = nutGeos(), g = new THREE.Group();
  g.add(new THREE.Mesh(G.outer, paint || m.nutSide)); G.faces.forEach(f => g.add(new THREE.Mesh(f, paint || m.nutFace))); g.add(new THREE.Mesh(G.bore, m.bore));
  return shade(g);
}

/* ---------------- washer: 24 / 12.5, 4 thick, edges broken by stamping (rounded) */
let WASH = null;
export function washer(){
  const m = mats();
  if (!WASH) {
    const ri = 6.25, ro = 12, t = 3, e = .5, prof = [];   // 3 mm washer
    const arc = (cx, cy, a0, a1) => { for (let k = 0; k <= 5; k++) { const a = a0 + (a1 - a0) * k / 5; prof.push([cx + Math.cos(a) * e, cy + Math.sin(a) * e]); } };
    arc(ri + e, e, Math.PI, Math.PI * 1.5); arc(ro - e, e, -Math.PI / 2, 0); arc(ro - e, t - e, 0, Math.PI / 2); arc(ri + e, t - e, Math.PI / 2, Math.PI); prof.push(prof[0]);
    WASH = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 72);
    const p = WASH.attributes.position, u = WASH.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, .5 + p.getX(i) / 25, .5 - p.getZ(i) / 25);
  }
  return shade(new THREE.Group().add(new THREE.Mesh(WASH, m.washer)));
}
function shade(o){ o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; }

/* ---------------- hex-head set bolt M12 for the sleeve coupler: head AF 19 x 8 (chamfered top), thread to the tip */
export function hexBolt(L = 28, paint = null){
  const m = mats(), g = new THREE.Group();
  const AF = 20, R = AF / Math.sqrt(3), H = 10;
  const head = new THREE.CylinderGeometry(R, R, H, 6, 1); head.rotateY(Math.PI / 6); head.translate(0, H / 2, 0);
  { const p = head.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), r = Math.hypot(x, z);
      if (y > H - .01) { const k = Math.min(1, (AF / 2 * .95) / r); p.setX(i, x * k); p.setZ(i, z * k); } } head.computeVertexNormals(); }
  g.add(new THREE.Mesh(head, paint || m.nutSide));
  const top = new THREE.CircleGeometry(AF / 2 * .95, 6); top.rotateX(-Math.PI / 2); top.rotateY(Math.PI / 6); top.translate(0, H + .01, 0); g.add(new THREE.Mesh(top, paint || m.nutFace));
  const ys = range(0, -L, Math.round(L / P * 14));
  const shank = polarSurface(48, ys, (th, y) => { let r = threadR(6, th, y, 1); if (y < -L + 1.5) r = Math.min(r, 5.1 - (-L + 1.5 - y) * .9); return r; }, (th, r, y) => [th / (Math.PI * 2), -y / L]);
  g.add(new THREE.Mesh(shank, m.bolt));
  return shade(g);
}

/* ---------------- long M12 hook bolt for the H-clamp: threaded its whole length, rounded tip, domed head under the jaw arm */
export function rodBolt(L = 88, paint = null){
  const m = mats(), g = new THREE.Group();
  const ys = range(0, -L, Math.round(L / P * 12));
  const rod = polarSurface(40, ys, (th, y) => { let r = threadR(6, th, y, 1); if (y < -L + 3) r = Math.min(r, Math.sqrt(Math.max(0, 9 - (y + L - 3) ** 2)) * 1.8 + .5); return r; }, (th, r, y) => [th / (Math.PI * 2), -y / L]);
  g.add(new THREE.Mesh(rod, paint || m.bolt));
  const head = new THREE.SphereGeometry(8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2); head.scale(1, .55, 1);
  g.add(new THREE.Mesh(head, paint || m.nutFace));
  return shade(g);
}

/* ---------------- M12 eye bolt for the H-clamp: 90 mm threaded shank, forged eye on top (hangs on a rivet) */
export function eyeBolt(L = 90, R = 6.5, r = 3.2, paint = null){
  const m = mats(), g = new THREE.Group();
  const ys = range(0, -L, Math.round(L / P * 12));
  const rod = polarSurface(40, ys, (th, y) => { let rr = threadR(6, th, y, 1); if (y < -L + 2.5) rr = Math.min(rr, 3.5 + (y + L) * 1.0); return Math.max(rr, .5); }, (th, rr, y) => [th / (Math.PI * 2), -y / L]);
  g.add(new THREE.Mesh(rod, paint || m.bolt));
  const neck = new THREE.CylinderGeometry(6.2, 6, 4, 32); neck.translate(0, 2, 0); g.add(new THREE.Mesh(neck, paint || m.nutSide));
  // forged eye, as on the real part: a chunky rounded block with the rivet hole through it (axis along z)
  const eye = new RoundedBoxGeometry(12, 2 * R + 2 * r - 3, 15, 3, 2.5); eye.translate(0, 4 + R, 0); g.add(new THREE.Mesh(eye, paint || m.nutSide));
  return shade(g);
}

/* ---------------- scaffold tube Ø48.3 x 3.2 wall, hollow, with square-cut ends; axis along y */
export function hollowPipe(len, mat){
  const R = 24.15, r = R - 3.2, h = len / 2;
  const prof = [[r, -h], [R, -h], [R, h], [r, h], [r, -h]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(prof, 72); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
/* ---------------- I-beam (IPE 200 section: 200 high, flanges 100 x 8.5, web 5.6), length along x */
export function iBeam(len, mat){
  const H = 200, B = 100, tf = 8.5, tw = 5.6, s = new THREE.Shape();
  const pts = [[-B / 2, 0], [B / 2, 0], [B / 2, tf], [tw / 2, tf], [tw / 2, H - tf], [B / 2, H - tf], [B / 2, H], [-B / 2, H], [-B / 2, H - tf], [-tw / 2, H - tf], [-tw / 2, tf], [-B / 2, tf]];
  s.moveTo(...pts[0]); pts.slice(1).forEach(p => s.lineTo(...p)); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {depth: len, bevelEnabled: false}); g.translate(0, 0, -len / 2); g.rotateY(Math.PI / 2);   // section in the y-z plane, runs along x
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
