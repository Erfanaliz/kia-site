/* Cast parts: each part is one continuous solid (signed-distance model with cast fillets and rounded edges),
   dressed with the photos of the real part. Every photo is projected along its own direction and blended by
   surface direction, so there is no seam between photo and photo, or photo and the cast grain used on the few
   faces no photo shows. The photo also drives the relief, so stamped lettering and sand grain catch the light. */
import * as THREE from 'three';

const ld = new THREE.TextureLoader();
const tex = (f, wrap = false) => { const t = ld.load(f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
let CAST = null;
const castTex = () => CAST || (CAST = tex('sleeve/skin.jpg', true));   // same real sand-cast skin on every part

/* GLSL per part: vec3 partCol(vec3 p, vec3 n, vec3 w, vec3 grain) returns the surface colour at object point p.
   tA..tD are the part's photos, cast is the triplanar cast grain at p. */
/* Surface quality as on the two-bolt coupler: every studio photo is held at the skin's own brightness (ph), so
   no studio glare or pale blotch shows and the sand-cast roughness reads the same on every part. */
const PH = 'vec3 ph(vec3 c){ return min(c, vec3(.6)); }\n';
const PARTS = {
  body: {maps: ['body/top.jpg', 'body/top.noname.jpg'], glsl: `
vec3 partCol(vec3 p, vec3 n, vec3 w, vec3 grain){
  // the underside is the same casting turned 90 degrees, so it wears the top photo turned to match, without the name
  vec2 uv = (p.xz + 58.) / 116., ub = (p.zx + 58.) / 116.;
  vec3 y = mix(ph(texture2D(tB, ub).rgb), ph(texture2D(tA, uv).rgb), smoothstep(-.1, .1, n.y));
  return y * w.y + grain * (w.x + w.z);
}`},
  leaf: {maps: ['leaf/top.jpg', 'leaf/bottom.jpg', 'leaf/endP.jpg', 'leaf/endN.jpg'], glsl: `
vec3 partCol(vec3 p, vec3 n, vec3 w, vec3 grain){
  vec2 uv = (p.xz + 60.) / 120.;
  vec3 y = mix(ph(texture2D(tB, uv).rgb), ph(texture2D(tA, uv).rgb), smoothstep(-.1, .1, n.y));
  vec2 ue = vec2((p.z + 34.) / 68., p.y / 40.);
  vec3 e = mix(ph(texture2D(tD, ue).rgb), ph(texture2D(tC, ue).rgb), step(0., n.x));
  float onEnd = smoothstep(41., 44., abs(p.x));                     // end photos only on the two arch ends
  vec3 x = mix(grain, e, onEnd);
  return y * w.y + x * w.x + grain * w.z;
}`},
  base: {maps: ['base/top.jpg'], glsl: `
vec3 partCol(vec3 p, vec3 n, vec3 w, vec3 grain){
  // only the COUBLER panel is taken from the studio photo; everywhere else the plate wears the same clean cast skin
  vec3 top = ph(texture2D(tA, vec2((p.x + 60.) / 120., 1. - (p.z + 60.) / 120.)).rgb);
  float panel = (1. - smoothstep(31., 35., abs(p.x))) * smoothstep(24., 28., p.z) * smoothstep(-.1, .3, n.y);
  return mix(grain, top, panel);
}`},
  swivel: {maps: ['swivel/skin.jpg'], wrap: [true], glsl: `
vec3 partCol(vec3 p, vec3 n, vec3 w, vec3 grain){
  // peened sand-cast skin taken from the studio photos (same surface as the leaf), laid on in every direction at true scale
  return ph(texture2D(tA, p.zy / 128.).rgb * w.x + texture2D(tA, p.xz / 128.).rgb * w.y + texture2D(tA, p.xy / 128.).rgb * w.z);
}`},
  sleeve: {maps: ['sleeve/skin.jpg'], wrap: [true], glsl: `
vec3 partCol(vec3 p, vec3 n, vec3 w, vec3 grain){
  // sand-cast skin cut from the studio photo of the sleeve itself, at its true size (tile = 136 mm)
  return ph(texture2D(tA, p.zy / 136.).rgb * w.x + texture2D(tA, p.xz / 136.).rgb * w.y + texture2D(tA, p.xy / 136.).rgb * w.z);
}`},
  hclamp: {maps: ['hclamp/front.jpg'], glsl: `
vec3 partCol(vec3 p, vec3 n, vec3 w, vec3 grain){
  // front face: the studio photo of the real H-clamp (COUBLER panel, registration number, rivets, cast skin), laid on straight
  vec3 photo = ph(texture2D(tA, vec2((p.x + 70.) / 140., (p.y + 100.) / 220.)).rgb);
  return mix(grain, photo, smoothstep(.35, .7, n.z));
}`},
  // two-bolt coupler: the studio photo (2 پیج کوبلر) laid back on through the camera it was taken with
  // (fitted: 10.3 px/mm, 16 degree tilt), so the COUBLER panel, rims, rivets and sand skin are the real casting's
  hingeJaw: {maps: ['hinge/photo.jpg'], glsl: `
vec3 partCol(vec3 p, vec3 n, vec3 w, vec3 grain){
  vec2 pp = vec2(640. + 10.3 * p.x, 629.6 + 9.89 * p.z - 2.83 * (p.y + 29.));
  vec3 c = min(texture2D(tA, vec2(pp.x / 1254., 1. - pp.y / 1254.)).rgb, vec3(.6));   // no studio rim-light flare at the silhouette
  return mix(grain, c, smoothstep(.55, .8, dot(n, vec3(0., .961, .276))));
}`},
  hingeBody: {maps: ['hinge/photo.jpg'], glsl: `
vec3 partCol(vec3 p, vec3 n, vec3 w, vec3 grain){
  vec2 pp = vec2(640. + 10.3 * p.x, 629.6 + 9.89 * p.z - 2.83 * p.y);
  vec3 c = min(texture2D(tA, vec2(pp.x / 1254., 1. - pp.y / 1254.)).rgb, vec3(.6));   // no studio rim-light flare at the silhouette
  float vis = smoothstep(22., 25., abs(p.z)) * step(p.y, 20.);                 // the cross arms the jaw does not hide
  return mix(grain, c, vis * smoothstep(.55, .8, dot(n, vec3(0., .961, .276))));
}`},
  pin: {maps: ['pin/top.jpg'], glsl: `
vec3 partCol(vec3 p, vec3 n, vec3 w, vec3 grain){
  // studio photo taken straight down on the pin: laid on every face that looks up or down
  vec3 photo = ph(texture2D(tA, vec2((95. - p.x) / 190., (p.z + 30.) / 60.)).rgb);
  return mix(grain, photo, smoothstep(.35, .7, abs(n.y)));
}`},
};

export function partMaterial(key, top = null){
  const P = PARTS[key], maps = P.maps.map((m, i) => tex(i === 0 && top ? top : m, P.wrap && P.wrap[i]));
  const mat = new THREE.MeshStandardMaterial({color: 0xa4a4a6, roughness: .6, metalness: .4, envMapIntensity: .55});   // charcoal as in the studio photos
  const U = {castMap: {value: castTex()}, sc: {value: 1 / 136}, bump: {value: .9}};
  ['tA', 'tB', 'tC', 'tD'].forEach((k, i) => U[k] = {value: maps[i] || maps[0]});
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vOP; varying vec3 vON; uniform sampler2D castMap, tA, tB, tC, tD; uniform float sc, bump; float hgt;
${PH}${P.glsl}
vec3 surface(){
  vec3 n = normalize(vON), w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z;
  vec3 grain = texture2D(castMap, vOP.zy * sc).rgb * w.x + texture2D(castMap, vOP.xz * sc).rgb * w.y + texture2D(castMap, vOP.xy * sc).rgb * w.z;
  return partCol(vOP, n, w, grain);
}
vec3 bumpN(vec3 p, vec3 nn, float h, float fd){
  vec3 sx = dFdx(p), sy = dFdy(p), r1 = cross(sy, nn), r2 = cross(nn, sx);
  float det = dot(sx, r1) * fd; vec3 grad = sign(det) * (dFdx(h) * bump * r1 + dFdy(h) * bump * r2);
  return normalize(abs(det) * nn - grad);
}`)
      .replace('#include <map_fragment>', 'vec3 tc = surface(); hgt = dot(tc, vec3(.333)); diffuseColor.rgb *= tc;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpN(-vViewPosition, normal, hgt, faceDirection);');
  };
  mat.customProgramCacheKey = () => 'photo-cast-' + key;   // same shader; only the photo differs
  mat.userData.cast = true;
  return mat;
}
export const castMaterial = () => partMaterial('pin');

// one download + decode per mesh file, however many parts reuse it (body, leaf are shared by several couplers)
const GEO = new Map();
export async function loadCast(path, key, top = null){
  if (!GEO.has(path)) GEO.set(path, decodeCast(path));
  const m = new THREE.Mesh(await GEO.get(path), partMaterial(key, top)); m.castShadow = m.receiveShadow = true;
  return m;
}
async function decodeCast(path){
  const meta = await fetch(path + '.json').then(r => r.json());
  // gzip-compressed binary mesh, unpacked by the browser; a server that already sent it gzip-encoded hands it over unpacked
  let buf = await fetch(path + '.gz').then(r => { if (!r.ok) throw new Error('missing ' + path); return r.arrayBuffer(); });
  const head = new Uint8Array(buf, 0, 2);
  if (head[0] === 0x1f && head[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const pos = new Float32Array(meta.verts * 3); let idx;
  if (meta.enc === 'v2') {   // zig-zag varint deltas: x of every vertex, then y, then z, then the triangle indices
    const b = new Uint8Array(buf); let o = 0;
    const next = () => { let z = 0, s = 1, c; do { c = b[o++]; z += (c & 127) * s; s *= 128; } while (c & 128); return z % 2 ? -(z + 1) / 2 : z / 2; };
    for (let a = 0; a < 3; a++) { let v = 0; for (let k = 0; k < meta.verts; k++) { v += next(); pos[k * 3 + a] = v / meta.scale; } }
    idx = new Uint32Array(meta.tris * 3); let p = 0; for (let k = 0; k < idx.length; k++) { p += next(); idx[k] = p; }
  } else {
    const q = new Int16Array(buf, 0, meta.verts * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = q[i] / meta.scale;
    idx = new Uint32Array(buf, Math.ceil(meta.verts * 6 / 4) * 4, meta.tris * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

export const loadBody = (variant = '') => loadCast('body/body2', 'body', variant === 'coubler' ? 'body/top.noname.jpg' : null);   // Coubler: no name on the body
export const loadLeaf = (variant = '') => loadCast('leaf/leaf3', 'leaf', variant === 'coubler' ? 'leaf/topC.jpg' : null);   // Coubler 4-bolt: same leaf, COUBLER panel
/* the base plate carries COUBLER the way the real one does: raised letters in a raised frame near the rim,
   read from outside, on the sloping face of the disc */
export const loadBasePlate = () => loadCast('base/base3', 'base');   // COUBLER panel comes with the studio photo, as on leaf and body

/* the pin carries COUBLER raised on one arm face (on the left half, read from above); same photo surface */
export const loadHingeParts = async () => { const [b, j] = await Promise.all([loadCast('hinge/body', 'hingeBody'), loadCast('hinge/jaw', 'hingeJaw')]); return {body: b, jaw: j}; };
export const loadSwivelHalf = () => loadCast('swivel/half', 'swivel');   // both halves of the swivel are the same casting
export const loadHclamp = async () => { const [b, j] = await Promise.all([loadCast('hclamp/body', 'hclamp'), loadCast('hclamp/jaw', 'hclamp')]); j.material = b.material; return {body: b, jaw: j}; };
export const loadPinBody = () => loadCast('pin/pin3', 'pin');   // lettering, rib and collar texture come from the studio photo

/* cast lettering: traced outlines (soft corners, letters a hair off line like a hand-set pattern) raised with a
   rounded shoulder; the letters wear the same photo surface as the part around them */
export async function castLettering(file, height = 1){
  const list = await fetch(file).then(r => r.json());
  const shapes = list.map(({o, h}) => { const sh = new THREE.Shape(o.map(([x, y]) => new THREE.Vector2(x, y)));
    h.forEach(hp => sh.holes.push(new THREE.Path(hp.map(([x, y]) => new THREE.Vector2(x, y))))); return sh; });
  const g = new THREE.ExtrudeGeometry(shapes, {depth: height * .35, bevelEnabled: true, bevelThickness: height * .5, bevelSize: .32, bevelOffset: -.32, bevelSegments: 4, curveSegments: 5});
  g.translate(0, 0, -height * .35); return g;
}
