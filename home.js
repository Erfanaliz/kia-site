/* Home page scene. Units: metres. A refinery at golden hour during a turnaround: a distillation column wrapped in a
   tube-and-clamp tower scaffold, a pipe rack beside it with an access scaffold tied to its steel columns, storage tanks,
   a fired heater, a flare burning on the horizon and the rest of the plant in haze. A truck crane brings tubes up.
   Scroll walks the camera from the plant road to the foot of the scaffold, up to the newest lift, into a node, to the
   top of the column and down to the pipe rack. Every product of the catalogue is there in the place it is used, and
   every fitting the camera comes close to is the real part:
     base plate under a standard · joint pin in the top of a standard · fixed couplers (Foolad Bast and COUBLER) on
     ledgers and guard rails · two-bolt coupler on a transom · swivel coupler on a brace · sleeve coupler joining two
     ledgers · H coupler gripping the flange of a pipe-rack column and holding a tie tube. */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const $ = id => document.getElementById(id);
const TEST = /[?&]test/.test(location.search);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 600;
const breathe = () => new Promise(r => setTimeout(r, 0));   // the scene is built in pieces, so taps and scrolling get through in between
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1), QI = new THREE.Quaternion();
const clamp01 = x => Math.min(1, Math.max(0, x));
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
let seed = 11;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const R = (a, b) => a + (b - a) * rnd();
const pick = a => a[Math.floor(rnd() * a.length)];
const setLoad = p => document.querySelector('.load i')?.style.setProperty('--p', Math.round(p * 100) + '%');
const BRAND = 0xe9b500;

/* ======================================================================= renderer, sky, light */
const canvas = $('scene');
/* integrated and mobile GPUs: no multisampling (it costs them most) and a lighter starting resolution; adaptive scaling
   takes it from there. Discrete GPUs keep full quality. */
const GPU = (() => { try { const g = document.createElement('canvas').getContext('webgl'), e = g && g.getExtension('WEBGL_debug_renderer_info');
  return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; } catch (err) { return ''; } })();
const WEAK = /Intel|Radeon\(TM\)|Vega|Mali|Adreno|PowerVR|SwiftShader|llvmpipe|Microsoft Basic/i.test(GPU) && !/RTX|GTX|Radeon RX|Arc A/i.test(GPU);
const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});   // clean edges on the castings, on every GPU
let DPR = TEST ? 1 : WEAK ? Math.min(devicePixelRatio, .85) : Math.min(devicePixelRatio, small ? 1 : 1.25);
renderer.setPixelRatio(DPR);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, .05, 6000);

const SUN = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(78), THREE.MathUtils.degToRad(-58));
/* the clouds are worked out once, into a small tiling texture, so the sky costs one lookup a pixel per frame */
const CLOUD = (() => { const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N);
  const P = new Float32Array(64 * 64); for (let i = 0; i < P.length; i++) P[i] = Math.random();
  const ns = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), h = (a, b) => P[((a & 63) * 64 + (b & 63))];
    return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v; };
  const fbm = (x, y) => { let s = 0, a = .5; for (let k = 0; k < 5; k++) { s += a * ns(x, y); x = x * 2 + 17.1; y = y * 2 + 9.3; a *= .5; } return s; };
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * 8, v = y / N * 8;   // tiles cleanly: the noise table wraps every 64 cells
    const cir = fbm(u * .9, v * 3.2), cum = fbm(u * 1.6 + 11, v * 1.6 + 11), m = ss(.56, .82, cir) * .55 + ss(.6, .78, cum) * .8, sh = .82 + .25 * fbm(u * 4, v * 4);
    const i = (y * N + x) * 4; im.data[i] = Math.min(255, m * 255); im.data[i + 1] = Math.min(255, sh * 200); im.data[i + 2] = 0; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; return t; })();
/* golden-hour sky: deep blue overhead, warm dusty haze at the horizon, a bright glow around a low sun */
const makeSky = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {sun: {value: SUN}, cloudT: {value: CLOUD}},
  vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 vD; uniform vec3 sun; uniform sampler2D cloudT;
    void main(){
      vec3 d = normalize(vD); float h = d.y, s = max(dot(d, normalize(sun)), 0.);
      vec3 zen = vec3(.14, .28, .56), mid = vec3(.44, .55, .72), hor = vec3(1.0, .72, .48), low = vec3(.82, .68, .55);
      vec3 c = h > 0. ? mix(mix(hor, mid, smoothstep(0., .2, h)), zen, smoothstep(.14, .8, h)) : low;
      c = mix(c, vec3(1.0, .64, .34), pow(s, 6.) * (1. - smoothstep(0., .5, h)) * .85);
      // high thin cloud: streaks of cirrus and a few cumulus banks, lit warm on the sun side, thinning to the horizon haze
      if (h > 0.) { vec2 uv = d.xz / (h + .1); vec4 k = texture2D(cloudT, uv / 8.);
        float m = k.r * smoothstep(.015, .16, h) * (1. - smoothstep(.55, .95, h));
        vec3 cc = mix(vec3(.93, .88, .84), vec3(1.0, .86, .68), pow(s, 3.)) * (k.g * 1.275);
        c = mix(c, cc, clamp(m, 0., .85)); }
      c += vec3(1.0, .72, .42) * (pow(s, 64.) * .9 + pow(s, 900.) * 8.);
      gl_FragColor = vec4(c * 1.25, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
})); m.renderOrder = -1; m.frustumCulled = false; m.onBeforeRender = (r, s, cam) => m.position.copy(cam.position); return m; };
scene.add(makeSky());
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene(); envScene.add(makeSky());
scene.environment = pmrem.fromScene(envScene).texture;
scene.fog = new THREE.Fog(0xdcc3a6, 140, 2200);

const CENTER = V(4, 18, -2);
const sun = new THREE.DirectionalLight(0xffc894, 5.2);
sun.position.copy(SUN).multiplyScalar(260).add(CENTER); sun.target.position.copy(CENTER);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);   // shadows redraw only when the scaffold grows, so a sharper map costs little
sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;   // redrawn from frame(): a few times a second is enough for the traffic and the crane
Object.assign(sun.shadow.camera, {left: -70, right: 70, top: 70, bottom: -70, near: 80, far: 460});
sun.shadow.bias = -.0002; sun.shadow.normalBias = .03;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xb4c8e0, 0x8a7a64, 1.05));

await breathe();
/* ======================================================================= painted textures */
function paint(w, h, draw, srgb = true){
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
}
function blotches(g, w, h, n, rMin, rMax, dark, light){
  for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = R(rMin, rMax), gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rnd() < .5 ? dark : light); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr;
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) g.fillRect(x - r + ox, y - r + oy, r * 2, r * 2); }   // wraps, so it tiles
}
function grain(g, w, h, amt){
  const d = g.getImageData(0, 0, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const n = (rnd() - .5) * amt; a[i] += n; a[i + 1] += n; a[i + 2] += n; }
  g.putImageData(d, 0, 0);
}
/* paving concrete, 6 m per tile: panel joints, oil stains */
const pavingTex = paint(1024, 1024, (g, w, h) => {
  g.fillStyle = '#b1aa9f'; g.fillRect(0, 0, w, h);
  // each cast panel cured a little differently
  for (const [x, y] of [[0, 0], [w / 2, 0], [0, h / 2], [w / 2, h / 2]]) { g.fillStyle = `rgba(${R(90, 140) | 0},${R(84, 130) | 0},${R(74, 118) | 0},${R(.04, .12)})`; g.fillRect(x, y, w / 2, h / 2); }
  blotches(g, w, h, 900, 8, 90, 'rgba(78,70,60,.08)', 'rgba(255,250,238,.08)');
  // trowel and broom marks across each panel
  g.strokeStyle = 'rgba(80,72,62,.05)'; g.lineWidth = 2; for (let y = 0; y < h; y += 5) { g.beginPath(); g.moveTo(0, y + R(-1, 1)); g.lineTo(w, y + R(-2, 2)); g.stroke(); }
  // aggregate showing through the worn surface
  for (let i = 0; i < 26000; i++) { const c = R(70, 210) | 0; g.fillStyle = `rgba(${c},${c - 6 | 0},${c - 14 | 0},${R(.15, .5)})`; const s = R(.6, 2.4); g.fillRect(rnd() * w, rnd() * h, s, s); }
  // oil and diesel drips, rust bleed under old steel, a few dark patches
  blotches(g, w, h, 18, 12, 70, 'rgba(35,32,28,.28)', 'rgba(45,40,34,.18)');
  blotches(g, w, h, 10, 8, 40, 'rgba(120,70,35,.20)', 'rgba(120,70,35,.12)');
  // hairline shrinkage cracks
  g.strokeStyle = 'rgba(55,50,44,.45)'; g.lineWidth = 1.2;
  for (let i = 0; i < 9; i++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) { x += R(-18, 18); y += R(-18, 18); g.lineTo(x, y); } g.stroke(); }
  // wind-blown sand along the joints, and the sawn joints themselves
  g.fillStyle = 'rgba(190,165,125,.22)'; for (const p of [0, w / 2]) { g.fillRect(p - 8, 0, 16, h); g.fillRect(0, p - 8, w, 16); }
  g.fillStyle = 'rgba(60,55,48,.55)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(0, h / 2 - 1, w, 3); g.fillRect(w / 2 - 1, 0, 3, h);
  grain(g, w, h, 16);
});
/* desert gravel, 20 m per tile */
const gravelTex = paint(1024, 1024, (g, w, h) => {
  g.fillStyle = '#b39f84'; g.fillRect(0, 0, w, h);
  blotches(g, w, h, 900, 10, 90, 'rgba(110,92,70,.12)', 'rgba(230,214,190,.12)');
  g.strokeStyle = 'rgba(90,74,56,.16)'; g.lineWidth = 9;
  for (let i = 0; i < 5; i++) { let x = rnd() * w, y = 0; g.beginPath(); g.moveTo(x, y); for (; y <= h; y += 32) { x += R(-6, 6); g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 16000; i++) { g.fillStyle = `rgba(${R(80, 220) | 0},${R(70, 200) | 0},${R(60, 175) | 0},${R(.25, .7)})`; const s = R(.8, 3); g.fillRect(rnd() * w, rnd() * h, s, s); }
  grain(g, w, h, 22);
});
/* large-scale ground variation, 400 m per tile: patches of darker compacted soil, lighter wind-blown sand, tyre-worn
   tracks; laid over the gravel so its 20 m tile never reads as a repeat */
const macroTex = paint(512, 512, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  blotches(g, w, h, 260, 20, 140, 'rgba(60,50,40,.16)', 'rgba(255,245,225,.16)');
  blotches(g, w, h, 60, 60, 200, 'rgba(70,58,44,.12)', 'rgba(250,240,215,.14)');
  g.strokeStyle = 'rgba(70,60,50,.10)'; g.lineWidth = 6;
  for (let i = 0; i < 14; i++) { g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 20; k++) { x += R(-14, 14) + 10; y += R(-14, 14); g.lineTo(x, y); } g.stroke(); }
}, false);
/* plant road: asphalt with edge lines, 8 m along by 8 m across */
const roadTex = paint(512, 512, (g, w, h) => {
  g.fillStyle = '#4c4b4a'; g.fillRect(0, 0, w, h);
  blotches(g, w, h, 400, 6, 50, 'rgba(25,25,26,.16)', 'rgba(150,150,150,.07)');
  g.fillStyle = 'rgba(232,226,210,.75)'; g.fillRect(0, 20, w, 7); g.fillRect(0, h - 27, w, 7);
  g.fillStyle = 'rgba(233,181,0,.8)'; g.fillRect(0, h / 2 - 4, w * .55, 8);
  grain(g, w, h, 30);
});
/* aluminium insulation jacketing, 2.4 m per tile: overlapping sheets, bands, slight dents */
const jacketTex = paint(512, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#c2c7cb'); gr.addColorStop(.5, '#d4d8db'); gr.addColorStop(1, '#bfc4c8');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  blotches(g, w, h, 160, 8, 40, 'rgba(90,96,100,.10)', 'rgba(255,255,255,.12)');
  for (let y = 0; y < h; y += h / 2.4) { g.fillStyle = 'rgba(70,74,78,.4)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, y + 3, w, 2); }
  for (let x = 0; x < w; x += w / 2) { g.fillStyle = 'rgba(70,74,78,.3)'; g.fillRect(x, 0, 2, h); }
  for (let i = 0; i < 26; i++) { const x = rnd() * w, len = R(30, 160), gr2 = g.createLinearGradient(0, 0, 0, len); gr2.addColorStop(0, 'rgba(110,90,60,.16)'); gr2.addColorStop(1, 'rgba(110,90,60,0)'); g.fillStyle = gr2; g.fillRect(x, rnd() * h, R(2, 8), len); }
  grain(g, w, h, 10);
});
/* painted steel, weathered: 2.4 m per tile */
const paintTex = paint(256, 256, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  blotches(g, w, h, 140, 4, 26, 'rgba(70,60,50,.12)', 'rgba(255,255,255,.1)');
  for (let i = 0; i < 18; i++) { const x = rnd() * w, len = R(20, 120), gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, 'rgba(120,70,40,.2)'); gr.addColorStop(1, 'rgba(120,70,40,0)'); g.fillStyle = gr; g.fillRect(x, rnd() * h, R(1, 4), len); }
  grain(g, w, h, 12);
});
/* steel grating for platforms, 1 m per tile */
const gratingTex = paint(128, 128, (g, w, h) => {
  g.fillStyle = '#2e3134'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#7d848a'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 3, h); for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 2);
  grain(g, w, h, 14);
});
/* scaffold board: one board per tile, grain along the length */
const woodTex = paint(1024, 64, (g, w, h) => {
  g.fillStyle = '#b58a55'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(${R(80, 120) | 0},${R(52, 70) | 0},30,${R(.12, .38)})`; g.lineWidth = R(.5, 2.4);
    let y = rnd() * h; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) { y += R(-1.2, 1.2); g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = 'rgba(128,118,104,.28)'; g.fillRect(0, 0, w, h);
  blotches(g, w, h, 30, 4, 20, 'rgba(50,35,20,.2)', 'rgba(240,225,200,.1)');
  g.fillStyle = 'rgba(40,40,40,.5)'; g.fillRect(0, 0, 18, h); g.fillRect(w - 18, 0, 18, h);       // steel band at each end
  grain(g, w, h, 18);
});
/* tank shell: white paint with rust runs and weld seams, 6 m per tile */
const tankTex = paint(512, 512, (g, w, h) => {
  g.fillStyle = '#e9e7e1'; g.fillRect(0, 0, w, h);
  blotches(g, w, h, 300, 8, 60, 'rgba(120,110,95,.08)', 'rgba(255,255,255,.08)');
  g.fillStyle = 'rgba(110,105,96,.3)'; for (let y = 0; y < h; y += h / 2.5) g.fillRect(0, y, w, 2); for (let x = 0; x < w; x += w / 2) g.fillRect(x, 0, 2, h);
  for (let i = 0; i < 30; i++) { const x = rnd() * w, len = R(30, 200), gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, 'rgba(140,80,40,.22)'); gr.addColorStop(1, 'rgba(140,80,40,0)'); g.fillStyle = gr; g.fillRect(x, rnd() * h * .5, R(2, 6), len); }
  grain(g, w, h, 10);
});
/* refractory-lined heater casing and stacks: red and white aviation bands come from geometry */
const latticeTex = paint(64, 64, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(3, 0, w - 6, h);
  g.lineWidth = 3; g.beginPath(); g.moveTo(3, 0); g.lineTo(w - 3, h); g.moveTo(3, h); g.lineTo(w - 3, 0); g.stroke();
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, 4);
}, false);
/* soft contact shadow, laid on the ground under heavy things */
const aoTex = paint(128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(.55, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.clearRect(0, 0, w, h); g.fillStyle = gr; g.fillRect(0, 0, w, h);
}, false);
/* flare flame */
const flameTex = paint(64, 128, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h * .75, 2, w / 2, h * .6, h * .6); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(.25, 'rgba(255,190,80,.9)'); gr.addColorStop(.6, 'rgba(255,110,30,.5)'); gr.addColorStop(1, 'rgba(255,80,20,0)');
  g.clearRect(0, 0, w, h); g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
/* cast-iron grain from the products' own photo texture */
const castGrain = new THREE.TextureLoader().load('img/cast.jpg');
castGrain.colorSpace = THREE.SRGBColorSpace; castGrain.wrapS = castGrain.wrapT = THREE.RepeatWrapping; castGrain.repeat.set(4, 4);

await breathe();
/* ======================================================================= materials */
const std = o => new THREE.MeshStandardMaterial(o);
const painted = (color, rough = .6, metal = .35) => std({color, map: paintTex, roughness: rough, metalness: metal, envMapIntensity: .7});
const M = {
  paving: std({map: pavingTex, roughness: .9, envMapIntensity: .4}),
  concrete: std({map: pavingTex, color: 0xcfcac2, roughness: .92, envMapIntensity: .4}),
  gravel: std({map: gravelTex, roughness: 1, envMapIntensity: .3}),
  road: std({map: roadTex, roughness: .95, envMapIntensity: .3}),
  jacket: std({map: jacketTex, metalness: .55, roughness: .38, envMapIntensity: 1.2}),
  shell: painted(0x8e979e, .55, .45),
  tank: std({map: tankTex, roughness: .55, metalness: .2, envMapIntensity: .7}),
  rackSteel: painted(0x6c7c88, .6, .45),
  yellow: painted(0xe2b007, .5, .3),
  grating: std({map: gratingTex, roughness: .6, metalness: .6}),
  pipeGrey: painted(0x9aa2a8, .45, .55), pipeYellow: painted(0xd8b21c), pipeGreen: painted(0x557f5d), pipeRed: painted(0xa83a2c), pipeBlue: painted(0x4e7395),
  red: painted(0xb4382b), white: painted(0xe9e6df, .55, .2), dark: painted(0x3b3e41, .6, .4), refractory: painted(0x8a8580, .8, .2),
  wood: std({map: woodTex, roughness: .86, envMapIntensity: .4}),
  steel: std({color: 0xb7bbc0, metalness: .85, roughness: .32, envMapIntensity: 1, side: THREE.DoubleSide}),
  iron: std({color: 0x9aa0a8, map: castGrain, bumpMap: castGrain, bumpScale: .0012, metalness: .45, roughness: .6, envMapIntensity: .8}),
  zinc: std({color: 0xc8b47a, metalness: .85, roughness: .3, envMapIntensity: 1}),
  crane: painted(BRAND, .5, .25),
  glass: std({color: 0x22303a, metalness: .2, roughness: .08, envMapIntensity: 1.4}),
  rope: std({color: 0x2a2a2a, roughness: .7, metalness: .4}),
  rubber: std({color: 0x1d1d1e, roughness: .9}),
  ao: new THREE.MeshBasicMaterial({map: aoTex, transparent: true, depthWrite: false, opacity: .85}),
  flame: new THREE.MeshBasicMaterial({map: flameTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false}),
};
gravelTex.repeat.set(3000 / 20, 3000 / 20);
// paving: the same large patches, so the repeated panels pick up dirt and sun-bleach unevenly
M.paving.onBeforeCompile = sh => { sh.uniforms.macroMap = {value: macroTex};
  sh.fragmentShader = 'uniform sampler2D macroMap;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    diffuseColor.rgb *= .62 + .76 * texture2D(macroMap, vMapUv * .13 + .5).rgb;`); };
// break the gravel's repeat: a second, rotated sample of the same gravel at another scale, and the large patch map on top
M.gravel.onBeforeCompile = sh => { sh.uniforms.macroMap = {value: macroTex};
  sh.fragmentShader = 'uniform sampler2D macroMap;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
    vec2 uvA = vMapUv; vec2 uvB = mat2(.8,-.6,.6,.8) * vMapUv * .37 + .21;
    vec4 tA = texture2D(map, uvA), tB = texture2D(map, uvB);
    float k = texture2D(macroMap, vMapUv * .061).g;
    vec4 sampledDiffuseColor = mix(tA, tB, smoothstep(.35, .65, k));
    diffuseColor *= sampledDiffuseColor;
    diffuseColor.rgb *= .55 + .9 * texture2D(macroMap, vMapUv * .047 + .3).rgb;`); };

/* box whose texture keeps a fixed size in metres on every face */
function boxW(w, h, d, s = 2.4){
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / s, uv.getY(i) * dims[f][1] / s); }
  return g;
}
/* cylinder whose texture keeps a fixed size in metres */
function cylW(r, h, seg = 48, s = 2.4, open = false){
  const g = new THREE.CylinderGeometry(r, r, h, seg, 1, open), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * r / s, uv.getY(i) * h / s);
  return g;
}
const mesh = (geo, mat, x, y, z, parent = scene, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.st = true;
  m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; };
const aoGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const ao = (x, z, w, d) => { const m = new THREE.Mesh(aoGeo, M.ao); m.position.set(x, .012, z); m.scale.set(w, 1, d); m.renderOrder = 1; m.userData.st = true; scene.add(m); };
/* every static mesh built with mesh()/ao() is merged, per material and shadow flags, into one mesh once the plant is
   built: hundreds of draw calls become a few dozen. Anything under a group marked dyn (the crane's hook) is left alone. */
function mergeStatic(){
  scene.updateMatrixWorld(true); const groups = new Map();
  scene.traverse(m => { if (!m.isMesh || m.isInstancedMesh || !m.userData.st) return; for (let p = m.parent; p; p = p.parent) if (p.userData.dyn) return;
    const k = m.material.uuid + (m.castShadow ? 's' : '') + (m.receiveShadow ? 'r' : '') + m.renderOrder; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m); });
  let saved = 0;
  for (const list of groups.values()) { if (list.length < 2) continue;
    const geos = list.map(m => { let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrixWorld);
      for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
      if (!g.attributes.normal) g.computeVertexNormals(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.morphAttributes = {}; g.clearGroups(); return g; });
    const merged = mergeGeometries(geos); if (!merged) continue;
    const o = new THREE.Mesh(merged, list[0].material); Object.assign(o, {castShadow: list[0].castShadow, receiveShadow: list[0].receiveShadow, renderOrder: list[0].renderOrder});
    scene.add(o); list.forEach(m => m.parent.remove(m)); saved += list.length - 1; }
  return saved;
}

/* instanced members that can grow in: each instance appears between a0 and a1 of the erection value L, stretching
   along its grow axis (or scaling up whole when grow is -1), and leaves again once L passes b (if given) */
const _m = new THREE.Matrix4(), _s = new THREE.Vector3();
class Inst {
  constructor(geo, mat, shadow = true){ this.geo = geo; this.mat = mat; this.list = []; this.shadow = shadow; }
  add(pos, quat, scale, a0 = -9, a1 = -8, grow = 1, col = null, b = Infinity){ const e = {pos, quat, scale, a0, a1, grow, col, b, s: -1}; this.list.push(e); return e; }
  build(parent){
    const m = this.mesh = new THREE.InstancedMesh(this.geo, this.mat, Math.max(1, this.list.length)); m.count = this.list.length;
    m.castShadow = this.shadow; m.receiveShadow = this.far ? false : true; m.frustumCulled = false;
    if (this.list.some(e => e.col)) { const w = new THREE.Color(1, 1, 1); this.list.forEach((e, i) => m.setColorAt(i, e.col || w)); }
    parent.add(m); this.update(-1e9); this.update(1e9);
    if (this.far) { m.computeBoundingSphere(); m.frustumCulled = true; }   // static, far off: let the camera skip what it does not see
    return this;
  }
  update(L, force){
    let dirty = false;
    this.list.forEach((e, i) => { const s = e.hidden || L >= e.b ? 0 : clamp01((L - e.a0) / (e.a1 - e.a0)); if (s === e.s && !force) return; e.s = s;
      if (s <= 0) _s.set(0, 0, 0); else { _s.copy(e.scale); if (e.grow >= 0) _s.setComponent(e.grow, e.scale.getComponent(e.grow) * s); else _s.multiplyScalar(.6 + .4 * s); }
      _m.compose(e.pos, e.quat, _s); this.mesh.setMatrixAt(i, _m); dirty = true; });
    if (dirty) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = this.list.some(e => e.s > 0); }   // all hidden (the real parts took over): skip the draw
  }
}
/* the far complex, split into 200 m chunks so each one can be skipped when out of view; no shadow work out there */
const FAR_MINOR = [];
function cullFar(p){ for (const m of FAR_MINOR) { const s = m.boundingSphere; if (s) m.visible = s.center.distanceTo(p) - s.radius < 260; } }
class CInst {
  // far sets: a cheaper Lambert surface (at hundreds of metres the PBR terms do not show); small parts in 200 m chunks
  // that switch off beyond the distance they could be seen at
  constructor(geo, mat, minor = false){ this.geo = geo; this.minor = minor; this.parts = new Map(); this.size = minor ? 200 : 600;
    this.mat = new THREE.MeshLambertMaterial({color: mat.color ? mat.color.clone() : 0xffffff, map: mat.map || null, side: mat.side}); }
  add(pos, ...a){ const k = Math.floor((pos.x + this.size / 2) / this.size) + ',' + Math.floor((pos.z + this.size / 2) / this.size); let I = this.parts.get(k);   // 600 m chunks: the near ring is one, the far quarters the rest
    if (!I) { I = new Inst(this.geo, this.mat, false); I.far = true; this.parts.set(k, I); } return I.add(pos, ...a); }
  build(parent){ this.parts.forEach(I => { I.build(parent); if (this.minor) FAR_MINOR.push(I.mesh); }); return this; }
}
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, .5, 0);
const CYLC = new THREE.CylinderGeometry(1, 1, 1, 20, 1).translate(0, .5, 0);
const CYL6 = new THREE.CylinderGeometry(1, 1, 1, 6, 1).translate(0, .5, 0);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const BOXX = new THREE.BoxGeometry(1, 1, 1).translate(.5, 0, 0);
const qFrom = (axis, d) => new THREE.Quaternion().setFromUnitVectors(axis, d.clone().normalize());
const qBasis = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
const qSide = z => qBasis(Y.clone().cross(z).normalize(), Y, z.clone().normalize());          // x along the tube, z toward the side the tube is on
function tube(I, a, b, r, a0, a1, bEnd){ const d = b.clone().sub(a); return I.add(a.clone(), qFrom(Y, d), V(r, d.length(), r), a0, a1, 1, null, bEnd); }

/* ======================================================================= the fittings, built to the catalogue's shapes
   Every fitting is cast iron (group 0) with zinc-plated bolts, nuts and washers (group 1). Tube Ø48.3; where two
   tubes cross, their axes are 63.3 mm apart, as on the real couplers. `seg` sets the roundness: coarse for the
   thousands of joints seen from afar, fine for the ones the camera visits. Right-angle couplers near the camera are
   replaced by the real Foolad Bast and COUBLER models. */
const TR = .02415, GAP = .0633;
const ring = (seg, rIn, rOut, len) => new THREE.LatheGeometry([V(rIn, -len / 2, 0), V(rOut, -len / 2, 0), V(rOut + .002, -len / 2 + .004, 0), V(rOut + .002, len / 2 - .004, 0), V(rOut, len / 2, 0), V(rIn, len / 2, 0), V(rIn, -len / 2, 0)].map(p => new THREE.Vector2(p.x, p.y)), seg);
const along = (g, axis) => axis === 'x' ? g.rotateZ(-Math.PI / 2) : axis === 'z' ? g.rotateX(Math.PI / 2) : g;
function fixings(seg, list){   // list of [x, y, z, axis, length]: bolt shank with a nut and washer at its outer end
  const out = [];
  for (const [x, y, z, ax, len] of list) {
    const sh = along(new THREE.CylinderGeometry(.006, .006, len, Math.max(6, seg / 2)), ax);
    const nut = along(new THREE.CylinderGeometry(.0105, .0105, .011, 6), ax), wa = along(new THREE.CylinderGeometry(.012, .012, .003, seg), ax);
    const o = len / 2 - .006, d = ax === 'x' ? X : ax === 'y' ? Y : Z;
    sh.translate(x, y, z); nut.translate(x + d.x * o, y + d.y * o, z + d.z * o); wa.translate(x + d.x * (o - .007), y + d.y * (o - .007), z + d.z * (o - .007));
    out.push(sh, nut, wa);
  }
  return out;
}
const merge2 = (iron, zinc) => mergeGeometries([mergeGeometries(iron.map(g => g.toNonIndexed())), mergeGeometries(zinc.map(g => g.toNonIndexed()))], true);
const PART_MAT = [M.iron, M.zinc];
/* right-angle coupler (stand-in seen from afar): standard (y) at z = -GAP/2, ledger (x) at z = +GAP/2 */
function gCoupler(seg){
  const a = ring(seg, TR, .033, .072).translate(0, 0, -GAP / 2), b = along(ring(seg, TR, .033, .072), 'x').translate(0, 0, GAP / 2);
  const body = new THREE.BoxGeometry(.056, .056, .026);
  const lugs = [[.045, 0, -GAP / 2], [-.045, 0, -GAP / 2], [0, .045, GAP / 2], [0, -.045, GAP / 2]].map(([x, y, z]) => new THREE.BoxGeometry(x ? .02 : .05, x ? .05 : .02, .03).translate(x, y, z));
  return merge2([a, b, body, ...lugs], fixings(seg, [[.045, 0, -GAP / 2 + .012, 'z', .055], [-.045, 0, -GAP / 2 + .012, 'z', .055], [0, .045, GAP / 2 + .012, 'z', .055], [0, -.045, GAP / 2 + .012, 'z', .055]]));
}
/* two-bolt coupler with a hinged jaw (KGC-HL): ledger (x) below at y = -GAP/2, transom (z) above at y = +GAP/2.
   One cast body with a COUBLER panel; each tube held by a jaw hinged on a steel pin and closed by one bolt. */
function gTwoBolt(seg){
  const a = along(ring(seg, TR, .034, .07), 'x').translate(0, -GAP / 2, 0), b = along(ring(seg, TR, .034, .07), 'z').translate(0, GAP / 2, 0);
  const body = new THREE.BoxGeometry(.074, .03, .074), panel = new THREE.BoxGeometry(.06, .022, .006).translate(0, 0, .04);
  const hinge = [along(new THREE.CylinderGeometry(.008, .008, .07, seg), 'x').translate(0, -GAP / 2 - .012, -.04), along(new THREE.CylinderGeometry(.008, .008, .07, seg), 'z').translate(-.04, GAP / 2 + .012, 0)];
  const lugs = [new THREE.BoxGeometry(.06, .022, .024).translate(0, -GAP / 2 - .008, .046), new THREE.BoxGeometry(.024, .022, .06).translate(.046, GAP / 2 + .008, 0)];
  return merge2([a, b, body, panel, ...hinge, ...lugs], fixings(seg, [[0, -GAP / 2 + .012, .046, 'y', .065], [.046, GAP / 2 + .03, 0, 'y', .065]]));
}
/* swivel coupler (KGC-04S): half on the standard (y) at z = -GAP/2, half on the brace at z = +GAP/2 turned by `ang`,
   each half a body with a leaf and two bolts, the halves joined by a steel rivet */
function gSwivel(seg, ang){
  const half = () => [ring(seg, TR, .034, .07), new THREE.BoxGeometry(.03, .066, .03).translate(.034, 0, 0), new THREE.BoxGeometry(.03, .066, .03).translate(-.034, 0, 0),
    new THREE.BoxGeometry(.05, .02, .022).translate(0, .03, .03 * 0)];
  const turn = (gs, a, z) => gs.map(g => g.rotateZ(a).translate(0, 0, z));
  const A = turn(half(), 0, -GAP / 2), B = turn(half(), ang - Math.PI / 2, GAP / 2);
  const rivet = along(new THREE.CylinderGeometry(.013, .013, .034, seg), 'z'), disc = [-.014, .014].map(z => along(new THREE.CylinderGeometry(.026, .026, .007, seg), 'z').translate(0, 0, z));
  const fx = (a, z) => fixings(seg, [[.034, .02, .012, 'z', .06], [-.034, -.02, .012, 'z', .06]]).map(g => g.rotateZ(a).translate(0, 0, z));
  return merge2([...A, ...B, rivet, ...disc], [...fx(0, -GAP / 2), ...fx(ang - Math.PI / 2, GAP / 2)]);
}
/* sleeve coupler (KGC-SL): steel sleeve 200 x 60 round two butted tubes (x), two bolts on welded bosses */
function gSleeve(seg){
  const s = along(ring(seg, TR, .03, .2), 'x');
  const boss = [-.06, .06].map(x => new THREE.CylinderGeometry(.013, .015, .016, seg).translate(x, .036, 0));
  const lip = [-.1, .1].map(x => along(new THREE.CylinderGeometry(.031, .031, .006, seg), 'x').translate(x * .98, 0, 0));
  return merge2([s, ...boss, ...lip], [-.06, .06].flatMap(x => [new THREE.CylinderGeometry(.006, .006, .03, 8).translate(x, .05, 0), new THREE.CylinderGeometry(.011, .011, .01, 6).translate(x, .052, 0), new THREE.CylinderGeometry(.012, .012, .003, 12).translate(x, .046, 0)]));
}
const BRACE = Math.atan2(1.5, 2.2), SWG = .072;
const G = {coupler: gCoupler(10), twoBolt: gTwoBolt(10), swivelUp: gSwivel(10, BRACE), swivelDn: gSwivel(10, Math.PI - BRACE)};

await breathe();
/* ======================================================================= ground, roads, far plant, mountains */
M.gravel.polygonOffset = true; M.gravel.polygonOffsetFactor = 4; M.gravel.polygonOffsetUnits = 4;   // the gravel sits a hair behind the paving and plots that lie flush on it: no flicker between them
const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), M.gravel); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
mesh(boxW(60, .12, 56, 6), M.paving, 6, -.058, -4);                   // the unit's paving, flush with the ground the scaffold stands on
const roadG = (len, w) => { const g = new THREE.PlaneGeometry(len, w); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 8, uv.getY(i)); return g; };
roadTex.wrapS = THREE.RepeatWrapping;
{ const r1 = new THREE.Mesh(roadG(800, 8), M.road); r1.rotation.x = -Math.PI / 2; r1.position.set(0, .03, 30); r1.receiveShadow = true; scene.add(r1);
  const r2 = new THREE.Mesh(roadG(600, 8), M.road); r2.rotation.set(-Math.PI / 2, 0, Math.PI / 2); r2.position.set(-30, .031, -100); r2.receiveShadow = true; scene.add(r2); }
{ // the mountains to the north, half lost in haze, snow on the peaks
  const n = 260, pos = [], col = [], idx = [], c0 = new THREE.Color(0xe2cdb4), c1 = new THREE.Color(0xeef0f3), rock = new THREE.Color(0x9c9ca6);   // foot lost in the dust haze, rock above, snow on the peaks
  for (let i = 0; i <= n; i++) {
    const x = -2600 + 5200 * i / n, u = i / n;
    const top = .42 * (160 + 140 * Math.sin(u * 9.1) * Math.sin(u * 3.3 + 1) + 90 * Math.sin(u * 23 + 2) + 45 * Math.sin(u * 51) + 300 * Math.exp(-((u - .42) ** 2) / .003));
    pos.push(x, -20, 0, x, Math.max(30, top), 0);
    col.push(...c0.toArray(), ...(top > 120 ? c1.clone().lerp(c0, .25) : rock.clone().lerp(c0, .5 - Math.min(.3, top / 400))).toArray());
    if (i < n) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const mtn = new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors: true, fog: false})); mtn.position.set(-300, 0, -2000); scene.add(mtn);
}

await breathe();
/* ======================================================================= steel helpers */
/* an I-section of depth d and width b, centred at c, running along `ax`, its web in the plane of ax and `up` */
function iSec(I, c, len, ax, up, d = .3, b = .3){
  const side = ax.clone().cross(up).normalize(), q = qBasis(ax.clone().normalize(), up.clone().normalize(), side);
  I.add(c.clone(), q, V(len, d - .04, .012));
  for (const s of [-1, 1]) I.add(c.clone().addScaledVector(up, s * (d / 2 - .01)), q, V(len, .02, b));
}
/* yellow handrail: posts, top and knee rail along a polyline */
function handrail(I, pts, y0, close = false){
  const n = pts.length, segs = close ? n : n - 1;
  for (let i = 0; i < segs; i++) { const a = pts[i], b = pts[(i + 1) % n];
    for (const hh of [.55, 1.1]) tube(I, V(a.x, y0 + hh, a.z), V(b.x, y0 + hh, b.z), .021);
    tube(I, V(a.x, y0, a.z), V(a.x, y0 + 1.1, a.z), .024); }
}

await breathe();
/* ======================================================================= the distillation column */
const COL = {x: 0, z: 0, r: 2.6, rj: 2.75, h: 52, skirt: 6}, OR_ = 4.4, RACK_T2 = 8.5;
{
  const g = new THREE.Group(); g.position.set(COL.x, 0, COL.z); scene.add(g);
  mesh(new THREE.CylinderGeometry(4, 4.2, .6, 40), M.concrete, 0, .3, 0, g);                         // foundation
  mesh(cylW(COL.r, COL.skirt, 48), M.shell, 0, .6 + COL.skirt / 2, 0, g);                             // skirt, painted
  for (let i = 0; i < 2; i++) mesh(new THREE.BoxGeometry(.9, 1.4, .3), M.dark, Math.cos(i * 2.6) * COL.r, 1.5, Math.sin(i * 2.6) * COL.r, g).rotation.y = -i * 2.6;   // skirt access openings
  const shellH = COL.h - COL.skirt;
  mesh(cylW(COL.rj, shellH, 64), M.jacket, 0, .6 + COL.skirt + shellH / 2, 0, g);                     // insulated shell
  const head = new THREE.SphereGeometry(COL.rj, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2); head.scale(1, .5, 1);
  mesh(head, M.jacket, 0, .6 + COL.h, 0, g);
  // stiffening / insulation support rings every 3 m
  const rings = new Inst(new THREE.TorusGeometry(1, .035, 6, 64).rotateX(Math.PI / 2), M.jacket);
  for (let y = COL.skirt + 3; y < COL.h; y += 3) rings.add(V(0, y + .6, 0), QI, V(COL.rj + .01, 1, COL.rj + .01));
  rings.build(g);
  // nozzles with blind flanges and manways
  const noz = new Inst(CYLC, M.shell);
  for (const [y, a, r] of [[10, .4, .25], [15, 2.2, .35], [21, -1.1, .2], [27, 3.6, .3], [33, .9, .25], [39, -2.4, .2], [45, 1.8, .35], [12.5, -2.8, .3]]) {
    const d = V(Math.cos(a), 0, Math.sin(a)); tube(noz, d.clone().multiplyScalar(COL.rj - .1).setY(y), d.clone().multiplyScalar(COL.rj + .26).setY(y), r);
    tube(noz, d.clone().multiplyScalar(COL.rj + .26).setY(y), d.clone().multiplyScalar(COL.rj + .34).setY(y), r + .09);
  }
  noz.build(g);
  // circular platforms at the back half (the scaffold covers the front), with brackets, grating, handrail and caged ladder
  const rails = new Inst(CYL6, M.yellow), brk = new Inst(BOX, M.yellow);
  // the column's own platforms on the back half (the scaffold stands outside them), grating, brackets, handrail, ladder
  for (const y of [14, 22, 30, 38, 46]) {
    const a0 = Math.PI * 1.05, a1 = Math.PI * 1.95, rin = COL.rj + .05, rout = COL.rj + .42;
    const plat = new THREE.RingGeometry(rin, rout, 40, 1, a0, a1 - a0).rotateX(Math.PI / 2);      // rotateX(+90) keeps angle a at z = +sin(a), the back
    const uv = plat.attributes.uv, p = plat.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
    const top = mesh(plat, M.grating, 0, y, 0, g); top.material = M.grating.clone(); top.material.side = THREE.DoubleSide;
    const pts = []; for (let a = a0; a <= a1 + 1e-6; a += (a1 - a0) / 10) pts.push(V(Math.cos(a) * (rout - .03), 0, Math.sin(a) * (rout - .03)));
    handrail(rails, pts, y);
    for (let a = a0; a <= a1; a += (a1 - a0) / 5) brk.add(V(Math.cos(a) * (COL.rj + .22), y - .3, Math.sin(a) * (COL.rj + .22)), new THREE.Quaternion().setFromAxisAngle(Y, -a), V(.44, .5, .06));
  }
  const la = Math.PI * 1.5, lr = COL.rj + .22, lp = V(Math.cos(la) * lr, 0, Math.sin(la) * lr), lt = V(1, 0, 0);
  for (const s of [-1, 1]) tube(rails, lp.clone().addScaledVector(lt, s * .22).setY(COL.skirt + 1), lp.clone().addScaledVector(lt, s * .22).setY(47), .025);
  for (let y = COL.skirt + 1.3; y < 47; y += .3) tube(rails, lp.clone().addScaledVector(lt, -.22).setY(y), lp.clone().addScaledVector(lt, .22).setY(y), .012);
  rails.build(g); brk.build(g);
  // the overhead line: vapour pipe over the top of the scaffold, down outside it on the east and across to the pipe rack
  const vp = new Inst(CYLC, M.jacket), ex = OR_ + 1.3, ez = -1.6, ty = COL.h + 2.2;
  tube(vp, V(0, COL.h + .9, 0), V(0, ty, 0), .4); tube(vp, V(0, ty, 0), V(ex, ty, ez), .4);
  tube(vp, V(ex, ty, ez), V(ex, RACK_T2 + 1.2, ez), .4); tube(vp, V(ex, RACK_T2 + 1.2, ez), V(18.5, RACK_T2 + 1.2, ez), .4);
  for (const y of [12, 24, 36, 48]) { mesh(boxW(.16, .16, 1.2), M.dark, ex, y, ez + .6, g); }
  vp.build(g);
  ao(0, 0, 12, 12);
}

/* ======================================================================= the tower scaffold round the column
   Two square rings of standards: the inner ring 3.3 m from the column axis, the outer 4.4 m, standards 2.2 m apart.
   Ledgers run round each ring (outside the outer standards, inside the inner ones); the east-west sides carry their
   ledgers one coupler-spacing higher than the north-south sides, as on a real tower where tubes cross. Transoms run
   across from ring to ring and carry the boards; braces zig-zag up the outer faces. */
const NL = 22, LH = 2, IR = 3.3, OR = 4.4;
const S = {tube: new Inst(CYL, M.steel), wood: new Inst(BOXX, M.wood), plate: new Inst(BOX, M.iron), pin: new Inst(CYL6, M.iron),
  cpl: new Inst(G.coupler, PART_MAT), two: new Inst(G.twoBolt, PART_MAT), swUp: new Inst(G.swivelUp, PART_MAT), swDn: new Inst(G.swivelDn, PART_MAT)};
const boardTone = () => new THREE.Color().setHSL(.08, R(.1, .3), R(.62, .8));
const C0 = V(COL.x, 0, COL.z);
const SIDES = [   // centre of side direction (outward), the direction along it, height step of its ledgers
  {out: Z, dir: X, lv: 0}, {out: Z.clone().negate(), dir: X.clone().negate(), lv: 0},
  {out: X, dir: Z.clone().negate(), lv: 1}, {out: X.clone().negate(), dir: Z, lv: 1}];
/* chapter spots: all on the north (front, +z) face, outer ring */
const SPOT = {base: {t: -2.2}, pin: {t: 0, k: 8}, node: {t: 2.2, k: 5}};
const NODE = {};
const ringPts = hs => { const n = Math.round(2 * hs / 2.2), out = []; for (let i = 0; i <= n; i++) out.push(-hs + i * 2.2); return out; };
const sidePt = (s, hs, t, y, off = 0) => C0.clone().addScaledVector(s.out, hs + off).addScaledVector(s.dir, t).setY(y);
const isFront = s => s === SIDES[0];
{
  // standards, base plates, sole boards, joint pins
  const stds = new Map();
  for (const [hs] of [[IR], [OR]]) for (const s of SIDES) for (const t of ringPts(hs)) { const p = sidePt(s, hs, t, 0), key = p.x.toFixed(2) + ',' + p.z.toFixed(2); if (!stds.has(key)) stds.set(key, {p, hs, s, t}); }
  for (const {p, hs, s, t} of stds.values()) {
    const special = isFront(s) && hs === OR;
    S.wood.add(p.clone().setY(.019).addScaledVector(s.out, -.3), qFrom(X, s.out), V(.6, .038, .225));
    if (!(special && Math.abs(t - SPOT.base.t) < .01)) { S.plate.add(p.clone().setY(.043), QI, V(.11, .01, .11)); S.pin.add(p.clone().setY(.048), QI, V(.017, .07, .017)); }
    for (let k = 0; k < NL; k++) tube(S.tube, p.clone().setY(.048 + k * LH), p.clone().setY((k + 1) * LH + (k === NL - 1 ? 1.15 : .048)), TR, k, k + .6);
    for (let k = 0; k < NL - 1; k++)
      S.pin.add(p.clone().setY((k + 1) * LH + .048), QI, V(.019, .09, .019), k + .6, k + .65, -1, null, k + 1.02);
  }
  const seen = new Set(), once = (p, f) => { const key = p.toArray().map(v => v.toFixed(3)).join(); if (!seen.has(key)) { seen.add(key); f(); } };
  for (let k = -1; k < NL; k++) {
    const base = k < 0 ? .3 : (k + 1) * LH, a0 = k < 0 ? 0 : k + .5, a1 = k < 0 ? .4 : k + .9;
    for (const s of SIDES) {
      const h = base + s.lv * GAP;
      for (const [hs, sg] of [[IR, -1], [OR, 1]]) {
        const ts = ringPts(hs), off = sg * GAP;
        for (let i = 0; i < ts.length - 1; i++) {                                         // ledgers
          const a = sidePt(s, hs, ts[i] - .1, h, off), b = sidePt(s, hs, ts[i + 1] + .1, h, off);
          if (isFront(s) && sg > 0 && k === SPOT.node.k && Math.abs(ts[i] - SPOT.node.t) < .01) {   // the node's ledger: butted in a sleeve
            const m = sidePt(s, hs, ts[i] + .45, h, off); NODE.sleeve = m;
            tube(S.tube, a, m.clone().addScaledVector(s.dir, -.002), TR, a0, a1); tube(S.tube, m.clone().addScaledVector(s.dir, .002), b, TR, a0, a1); continue;
          }
          if (isFront(s) && sg > 0 && k === SPOT.pin.k && Math.abs(ts[i] - SPOT.pin.t) < .01) {    // the newest ledger, still being run out: a joint pin
            const e = sidePt(s, hs, ts[i] + .9, h, off); SPOT.pin.end = e; SPOT.pin.far = b;       // waits, lying in its open end, for the next tube
            tube(S.tube, a, e, TR, a0, a1); continue;
          }
          tube(S.tube, a, b, TR, a0, a1);
        }
        for (const t of ts) {                                                               // right-angle couplers, ledger to standard
          const pos = sidePt(s, hs, t, h, off / 2);
          if (isFront(s) && sg > 0 && k === SPOT.node.k && Math.abs(t - SPOT.node.t) < .01) { NODE.foolad = {pos, q: qSide(s.out)}; continue; }
          once(pos, () => S.cpl.add(pos, qSide(s.out.clone().multiplyScalar(sg)), V(1, 1, 1), a1, a1 + .15, -1));
        }
      }
      if (k < 0) continue;
      // transoms from ring to ring, two-bolt couplers where they sit on the ledgers
      const y = h + GAP;
      for (let t = -3.3; t <= 3.31; t += 1.1) {
        const tt = t + .1, a = sidePt(s, IR, tt, y, -GAP - .15), b = sidePt(s, OR, tt, y, GAP + .15);
        tube(S.tube, a, b, TR, k + .65, k + 1);
        for (const [hs, sg] of [[IR, -1], [OR, 1]]) {
          const pos = sidePt(s, hs, tt, h + GAP / 2, sg * GAP);
          const qq = qBasis(Y.clone().cross(s.out).normalize(), Y, s.out);
          if (isFront(s) && sg > 0 && k === SPOT.node.k && Math.abs(t - SPOT.node.t) < .01) { NODE.two = {pos, q: qq}; continue; }
          S.two.add(pos, qq, V(1, 1, 1), k + 1, k + 1.15, -1);
        }
      }
      if (k % 2 === 1 || k === NL - 1) {                                                   // boards, toe board, guard rails
        const by = y + TR + .019, inner = IR - GAP, outer = OR + GAP, tMax = s.lv ? IR - GAP - .02 : OR + .1;
        for (let t0 = -tMax; t0 < tMax - .01; t0 += 2.2) {
          if (isFront(s) && k === SPOT.node.k && t0 > SPOT.node.t - .3 && t0 < SPOT.node.t + .3) continue;   // the node's bay is not boarded yet: light and a clear view onto it
          const len = Math.min(2.2, tMax - t0) - .03, nb = 6;
          for (let j = 0; j < nb; j++) S.wood.add(sidePt(s, inner, t0 + .015, by, (j + .5) * (outer - inner) / nb + .01), qFrom(X, s.dir), V(len, .038, (outer - inner) / nb - .008), k + .95, k + 1.25, 0, boardTone());
          S.wood.add(sidePt(s, OR, t0 + .015, by + .09, -.03), qFrom(X, s.dir), V(len, .15, .025), k + 1.1, k + 1.3, 0, boardTone());
        }
        const ts = ringPts(OR);
        for (const gy of [.55, 1.05]) {
          for (let i = 0; i < ts.length - 1; i++) tube(S.tube, sidePt(s, OR, ts[i] - .05, by + gy, -GAP), sidePt(s, OR, ts[i + 1] + .05, by + gy, -GAP), TR, k + 1, k + 1.3);
          for (const t of ts) {
            const pos = sidePt(s, OR, t, by + gy, -GAP / 2);
            if (isFront(s) && k === SPOT.node.k && gy === .55 && Math.abs(t - SPOT.node.t) < .01) { NODE.rail = {pos, q: qSide(s.out.clone().negate())}; continue; }
            once(pos, () => S.cpl.add(pos, qSide(s.out.clone().negate()), V(1, 1, 1), k + 1.3, k + 1.4, -1));
          }
        }
      }
      // zig-zag braces on the outer face, swivel couplers at both ends
      const ts = ringPts(OR);
      for (let i = 0; i < ts.length - 1; i++) {
        const node = isFront(s) && k === SPOT.node.k && Math.abs(ts[i] - SPOT.node.t) < .01;
        if (i % 2 !== (k % 2) && !node) continue;
        const up = node || (i + k) % 4 < 2, lo = k * LH + .35 + s.lv * .1, hi = (k + 1) * LH - .15 + s.lv * .1;
        const tl = up ? ts[i] : ts[i + 1], th = up ? ts[i + 1] : ts[i], sgn = up ? 1 : -1;
        const sl = sidePt(s, OR, tl, lo, SWG), sh = sidePt(s, OR, th, hi, SWG), d = sh.clone().sub(sl).normalize();   // the swivel's halves hold their tubes 72 mm apart
        tube(S.tube, sl.clone().addScaledVector(d, -.15), sh.clone().addScaledVector(d, .15), TR, k + .55, k + 1);
        const q = qSide(s.out), I = up ? S.swUp : S.swDn;
        if (node) NODE.swivel = {pos: sidePt(s, OR, tl, lo, SWG / 2), q}; else I.add(sidePt(s, OR, tl, lo, SWG / 2), q, V(1, 1, 1), k + 1, k + 1.15, -1);
        I.add(sidePt(s, OR, th, hi, SWG / 2), q, V(1, 1, 1), k + 1, k + 1.15, -1);
      }
    }
  }
}
/* the next tube: scrolling on from the joint pin, it slides along the ledger's line onto the pin's outer half until
   its end meets the collar, and runs on into the coupler waiting at the next standard */
const NEXT = (() => {
  const a = SPOT.pin.end.clone().addScaledVector(X, .009), len = SPOT.pin.far.x - a.x;
  const m = new THREE.Mesh(CYL, M.steel); m.quaternion.copy(qFrom(Y, X)); m.scale.set(TR, len, TR); m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m);
  const cap = new THREE.Mesh(new THREE.RingGeometry(TR - .0032, TR, 24), M.steel); cap.rotation.y = -Math.PI / 2; m.add(cap); cap.scale.set(1 / TR, 1 / len, 1 / TR);   // the tube's open end, wall 3.2 mm
  return {m, a};
})();
/* ======================================================================= the crew
   Scaffolders and plant workers in coveralls, hi-vis vests, hard hats and boots; those on the scaffold wear
   harnesses with a lanyard. Three poses (standing, signalling with a raised arm, bent over to the work), two suit
   colours. Each is one merged, vertex-coloured mesh, instanced: the whole crew costs a handful of draw calls. */
const CREW = (() => {
  /* built on a skeleton (hips, knees, ankles, shoulders, elbows, wrists): limbs taper from joint to joint like a thigh
     or a forearm, the torso narrows from shoulders to waist, worn coveralls carry a cloth texture, a belt and a collar,
     the vest has pockets and dulled reflective tape, faces have hair and beards in a few shades */
  const part = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, col = new Float32Array(n * 3), cc = new THREE.Color(c);
    for (let i = 0; i < n; i++) cc.toArray(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; };
  const limb = (a, b, r1, r2, c) => { const d = b.clone().sub(a), L = d.length(), g = new THREE.CylinderGeometry(r2, r1, L, 8, 1).translate(0, L / 2, 0);
    g.applyQuaternion(qFrom(Y, d)); g.translate(a.x, a.y, a.z); return part(g, c); };
  const ball = (p, r, c, sx = 1, sy = 1, sz = 1) => part(new THREE.SphereGeometry(r, 9, 6).scale(sx, sy, sz).translate(p.x, p.y, p.z), c);
  const box = (p, w, h, d, c) => part(new THREE.BoxGeometry(w, h, d).translate(p.x, p.y, p.z), c);
  const make = (suit, pose, skin, hair) => {
    const vest = 0xa9b146, refl = 0x9c9e99, boot = 0x2b2620, glove = 0x4a463c, hat = pose === 1 ? 0xe4e2db : 0xcfa835, belt = 0x22201d;
    const bend = pose === 2, g = [], up = [], hipY = bend ? .84 : .94;
    for (const s of [-1, 1]) { const hip = V(s * .1, hipY, 0), kn = V(s * .11, .5, bend ? .13 : (s > 0 ? .03 : -.02)), an = V(s * .115, .1, s > 0 ? .02 : -.05);
      g.push(ball(hip, .088, suit), limb(hip, kn, .088, .066, suit), ball(kn, .066, suit), limb(kn, an, .064, .05, suit));
      g.push(ball(an.clone().setY(.07).setZ(an.z + .03), .062, boot, 1, .75, 1.75), box(an.clone().setY(.012).setZ(an.z + .035), .1, .024, .27, 0x1b1916)); }   // boots and soles
    const T = V(0, hipY, 0);
    up.push(part(new THREE.CylinderGeometry(.188, .16, .52, 12, 1).scale(1, 1, .6).translate(0, hipY + .3, 0), suit));                     // torso
    up.push(part(new THREE.CylinderGeometry(.163, .163, .05, 18).scale(1, 1, .62).translate(0, hipY + .06, 0), belt));                      // belt
    up.push(part(new THREE.CylinderGeometry(.195, .168, .34, 12, 1, true).scale(1, 1, .63).translate(0, hipY + .36, 0), vest));            // vest
    for (const y of [hipY + .27, hipY + .42]) up.push(part(new THREE.CylinderGeometry(.199, .196, .026, 18, 1, true).scale(1, 1, .64).translate(0, y, 0), refl));
    for (const s of [-1, 1]) up.push(box(V(s * .075, hipY + .3, .108), .07, .06, .012, 0x8e9440));                                         // vest pockets
    up.push(ball(V(0, hipY + .55, 0), .175, suit, 1.12, .42, .66));                                                                       // shoulders
    up.push(part(new THREE.CylinderGeometry(.07, .08, .05, 14).translate(0, hipY + .6, .005), suit));                                     // collar
    up.push(limb(V(0, hipY + .58, 0), V(0, hipY + .67, .012), .048, .045, skin));                                                         // neck
    const head = V(0, hipY + .77, .018);
    up.push(ball(head, .095, skin, .9, 1.12, 1.03), ball(head.clone().add(V(0, -.012, .092)), .017, skin, 1, 1.2, 1));                     // head, nose
    up.push(ball(head.clone().add(V(0, -.05, .035)), .08, hair, .95, .62, .85), ball(head.clone().add(V(0, .03, -.02)), .094, hair, .96, .8, 1));   // beard, hair below the hat
    for (const s of [-1, 1]) up.push(ball(head.clone().add(V(s * .088, -.005, 0)), .022, skin, .5, 1, .8));                               // ears
    up.push(part(new THREE.SphereGeometry(.12, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .85, 1.12).translate(head.x, head.y + .045, head.z), hat));   // hard hat
    up.push(part(new THREE.CylinderGeometry(.128, .128, .012, 18).scale(1, 1, 1.28).translate(head.x, head.y + .045, head.z + .035), hat));                  // brim
    for (const s of [-1, 1]) { const sh = V(s * .205, hipY + .52, 0); let el, wr;
      if (pose === 1 && s > 0) { el = V(.32, hipY + .74, .02); wr = V(.35, hipY + 1.0, .06); }                                            // signalling to the crane
      else if (bend) { el = V(s * .24, hipY + .27, .2); wr = V(s * .15, hipY + .12, .38); }                                                 // hands at the work
      else { el = V(s * .25, hipY + .27, s > 0 ? .02 : -.03); wr = V(s * .24, hipY + .03, s > 0 ? .09 : .05); }                             // arms hanging, a little bent
      up.push(ball(sh, .062, suit), limb(sh, el, .062, .05, suit), ball(el, .05, suit), limb(el, wr, .05, .04, suit),
        ball(wr.clone().addScaledVector(wr.clone().sub(el).normalize(), .045), .047, glove, 1, 1.3, .75)); }
    const upper = mergeGeometries(up); if (bend) upper.translate(-T.x, -T.y, -T.z).rotateX(.62).translate(T.x, T.y - .02, T.z - .04);
    return mergeGeometries([...g, upper]);   // each piece keeps its own smooth normals
  };
  // worn cloth: fine weave, darker creases and dust, as a map under the vertex colours
  const cloth = paint(256, 256, (gx, w, h) => { gx.fillStyle = '#fff'; gx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { gx.fillStyle = `rgba(0,0,0,${R(.015, .035)})`; gx.fillRect(0, y, w, 1); }
    blotches(gx, w, h, 40, 20, 70, 'rgba(60,50,40,.05)', 'rgba(255,250,240,.05)'); grain(gx, w, h, 8); });
  cloth.repeat.set(6, 6);
  const mat = std({vertexColors: true, map: cloth, roughness: .9, metalness: 0, envMapIntensity: .3}); const NOSHADOW = true;
  const SUITS = [0x2e3d4f, 0x9c5a32, 0x5f5a45], SKINS = [0xb48064, 0x9a6a4e, 0xc9997a], HAIR = [0x1d1814, 0x2e241c, 0x4a4038];
  const sets = []; SUITS.forEach((suit, i) => { for (const pose of [0, 1, 2]) sets.push(new Inst(make(suit, pose, SKINS[(i + pose) % 3], HAIR[(i + 2 * pose) % 3]), mat)); });
  const add = (pos, face, pose = 0, suit = Math.floor(rnd() * 3), a0 = -9, a1 = -8) => sets[suit * 3 + pose].add(pos, new THREE.Quaternion().setFromAxisAngle(Y, face + R(-.25, .25)), V(1, R(.96, 1.04), 1), a0, a1, -1);
  return {sets, add};
})();
{ // scaffolders on the boards of the side and back faces, appearing as their lift is boarded; never on the camera's front face
  const boardTop = (s, k) => (k + 1) * LH + s.lv * GAP + GAP + TR + .038;
  for (const [si, k, t, pose, face] of [[2, 3, -1.2, 2, 0], [2, 7, 1.4, 0, Math.PI], [3, 5, .4, 2, Math.PI / 2], [1, 9, -1.6, 0, 0], [2, 11, -.4, 1, Math.PI / 2],
      [3, 13, 1.8, 2, 0], [1, 15, .6, 0, Math.PI], [2, 17, 2, 2, -Math.PI / 2], [3, 19, -1.4, 0, Math.PI / 2], [1, 21, 1.2, 2, 0], [2, 21, -2.2, 0, Math.PI]]) {
    const s = SIDES[si], p = C0.clone().addScaledVector(s.out, 3.85).addScaledVector(s.dir, t).setY(boardTop(s, k));
    CREW.add(p, face + Math.atan2(s.out.x, s.out.z), pose, undefined, k + 1.25, k + 1.35);
  }
  // on the ground: a banksman under the crane, two by the scaffold's foot with a tube, the pump row, the rack walkway
  for (const [x, z, face, pose] of [[-6.5, 11.5, 2.6, 1], [-4, 13.5, -2.2, 0], [-6.2, 3.5, .4, 0], [-7.4, 4.6, 1.9, 2], [21.2, -33, 1.6, 2], [21.4, -37.5, -1.4, 0],
      [42.5, -9.6, 3, 2], [44.6, -10.2, -.4, 0], [8, -40, 1, 0], [-20, 9, -2.8, 1], [26, 6, 3.1, 0]]) CREW.add(V(x, 0, z), face, pose);
  CREW.add(V(20.55, RACK_T2 + .05, -18), Math.PI, 0); CREW.add(V(20.55, RACK_T2 + .05, -14.5), 0, 2);
  CREW.sets.forEach(I => { I.shadow = false; I.build(scene); });
}
const scaffold = new THREE.Group(); scene.add(scaffold);
Object.values(S).forEach(I => I.build(scaffold));
ao(0, 0, 13, 13);

await breathe();
/* ======================================================================= the pipe rack, with an access scaffold tied to it */
const RACK = {x0: 14, x1: 20, z0: -48, z1: 42, bay: 6, t1: 5.5, t2: 8.5};
const HBAY = 6;                                                  // the bay (z 6..12) whose west beam carries the H coupler
const HC = {tieZ: 8.4};                                          // the H coupler the camera visits
const access = {tube: new Inst(CYL, M.steel), wood: new Inst(BOXX, M.wood), cpl: new Inst(G.coupler, PART_MAT), plate: new Inst(BOX, M.iron), pin: new Inst(CYL6, M.iron)};
{
  const st = new Inst(BOX, M.rackSteel);
  for (let z = RACK.z0; z <= RACK.z1; z += RACK.bay) {
    for (const x of [RACK.x0, RACK.x1]) { iSec(st, V(x, (RACK.t2 + .6) / 2, z), RACK.t2 + .6, Y, X, .3, .3); mesh(boxW(.7, .3, .7), M.concrete, x, .15, z); }
    for (const y of [RACK.t1, RACK.t2]) iSec(st, V((RACK.x0 + RACK.x1) / 2, y - .15, z), RACK.x1 - RACK.x0 + .3, X, Y, .3, .15);
    if (z < RACK.z1) for (const x of [RACK.x0, RACK.x1]) if (!(x === RACK.x0 && z === HBAY)) iSec(st, V(x, RACK.t2 - .15, z + RACK.bay / 2), RACK.bay, Z, Y, .25, .13);
  }
  st.build(scene);
  // pipes: grey bare, aluminium-jacketed, yellow gas, green water, red fire water, blue air
  const mats = [M.pipeGrey, M.jacket, M.pipeYellow, M.pipeGrey, M.pipeGreen, M.jacket, M.pipeRed, M.pipeBlue, M.pipeGrey];
  const pipes = new Map();
  for (const [y, list] of [[RACK.t1, [.3, .2, .45, .15, .25, .35, .2, .12, .3]], [RACK.t2, [.4, .25, .15, .3, .2, .5]]]) {
    let x = RACK.x0 + .45;
    list.forEach((r, i) => { const m = mats[(i + (y > 6 ? 3 : 0)) % mats.length]; if (!pipes.has(m)) pipes.set(m, new Inst(CYLC, m));
      tube(pipes.get(m), V(x, y + r, RACK.z0 - 2), V(x, y + r, RACK.z1 + 2), r); x += r * 2 + .3; });
  }
  pipes.forEach(I => I.build(scene));
  ao((RACK.x0 + RACK.x1) / 2, (RACK.z0 + RACK.z1) / 2, 9, RACK.z1 - RACK.z0 + 6);
  /* access scaffold on the west side of the rack, two bays long. At the top it is tied to the rack's west longitudinal
     beam: a tie tube runs east, 90 degrees to the beam, under its bottom flange, and an H coupler grips the flange edge
     and holds the tube, as in the catalogue's model (the coupler is the products page's model; an IPE 200 carries it) */
  const xs = [9.6, 11.6], zs = [HC.tieZ - GAP - 1.3, HC.tieZ - GAP];   // standards; the tie runs GAP north of the second row
  for (const x of xs) for (const z of zs) {
    access.plate.add(V(x, .043, z), QI, V(.11, .01, .11)); access.pin.add(V(x, .048, z), QI, V(.017, .07, .017)); access.wood.add(V(x - .3, .019, z), QI, V(.6, .038, .225));
    tube(access.tube, V(x, .048, z), V(x, 10.6, z), TR);
  }
  for (let k = 0; k < 5; k++) { const h = (k + 1) * 2;
    for (const z of zs) { tube(access.tube, V(xs[0] - .1, h, z - GAP), V(xs[1] + .1, h, z - GAP), TR);
      for (const x of xs) access.cpl.add(V(x, h, z - GAP / 2), qSide(Z.clone().negate()), V(1, 1, 1)); }
    for (const x of xs) tube(access.tube, V(x + .1, h + GAP, zs[0] - GAP - .15), V(x + .1, h + GAP, zs[1] + .03), TR);
    if (k % 2 === 1 || k === 4) for (let j = 0; j < 6; j++) access.wood.add(V(xs[0] - .05, h + GAP + TR + .019, zs[0] - GAP + .1 + j * .22), QI, V(2.1, .038, .2), -9, -8, 0, boardTone());
  }
  Object.values(access).forEach(I => I.build(scene));
  HC.xs = xs; HC.std = zs[1];
  HC.pos = V(RACK.x0, RACK.t2 - .4, HC.tieZ);                    // until the model has loaded
}

await breathe();
/* ======================================================================= storage tanks, heater, vessels, flare */
function tank(x, z, r, h){
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  mesh(new THREE.CylinderGeometry(r + .6, r + .9, .5, 64), M.concrete, 0, .25, 0, g);
  mesh(cylW(r, h, 96, 6), M.tank, 0, .5 + h / 2, 0, g);
  mesh(new THREE.ConeGeometry(r + .15, r * .2, 96, 1, true), M.tank, 0, .5 + h + r * .1, 0, g).material.side = THREE.DoubleSide;
  mesh(new THREE.TorusGeometry(r + .25, .1, 6, 96).rotateX(Math.PI / 2), M.white, 0, .5 + h - 1.2, 0, g);
  const st = new Inst(BOX, M.yellow), rl = new Inst(CYL6, M.yellow), n = Math.ceil(h / .22);
  for (let i = 0; i < n; i++) { const a = .3 + i * (Math.PI * .9 / n), y = .7 + i * .22; st.add(V(Math.cos(a) * (r + .5), y, Math.sin(a) * (r + .5)), new THREE.Quaternion().setFromAxisAngle(Y, -a), V(.9, .04, .28)); }
  for (let i = 0; i < n; i += 4) { const a = .3 + i * (Math.PI * .9 / n), y = .7 + i * .22; tube(rl, V(Math.cos(a) * (r + .95), y, Math.sin(a) * (r + .95)), V(Math.cos(a) * (r + .95), y + 1, Math.sin(a) * (r + .95)), .02); }
  const top = []; for (let a = 0; a <= Math.PI * 2 + .01; a += Math.PI / 24) top.push(V(Math.cos(a) * (r - .1), 0, Math.sin(a) * (r - .1)));
  handrail(rl, top, .5 + h); st.build(g); rl.build(g);
  mesh(boxW(r * 2 + 14, .9, .35), M.concrete, 0, .45, r + 7, g); mesh(boxW(r * 2 + 14, .9, .35), M.concrete, 0, .45, -r - 7, g);
  mesh(boxW(.35, .9, r * 2 + 14), M.concrete, r + 7, .45, 0, g); mesh(boxW(.35, .9, r * 2 + 14), M.concrete, -r - 7, .45, 0, g);
  ao(x, z, r * 2.6, r * 2.6);
}
tank(-46, -42, 17, 15); tank(-8, -78, 14, 13); tank(-62, 6, 11, 12);
{ // fired heater with its stack, red and white bands at the top
  const x = -24, z = 14, g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  mesh(boxW(9, 12, 7, 2.4), M.refractory, 0, 6.6, 0, g); mesh(boxW(10, .6, 8), M.concrete, 0, .3, 0, g);
  for (let i = -3; i <= 3; i++) mesh(boxW(.2, 12, .2), M.dark, i * 1.45, 6.6, 3.6, g);
  mesh(boxW(5, 4, 4, 2.4), M.refractory, 0, 14.6, 0, g);
  const H = 46; mesh(cylW(1.1, H - 16, 32), M.refractory, 0, 16.6 + (H - 16) / 2, 0, g);
  for (let i = 0; i < 4; i++) mesh(cylW(1.12, 2, 32), i % 2 ? M.white : M.red, 0, H + 1.6 - i * 2 - 1, 0, g);
  const rl = new Inst(CYL6, M.yellow); const pts = []; for (let a = 0; a <= Math.PI * 2 + .01; a += Math.PI / 10) pts.push(V(Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9));
  mesh(new THREE.RingGeometry(1.1, 1.9, 32).rotateX(-Math.PI / 2), M.grating, 0, 30, 0, g); handrail(rl, pts, 30, true); rl.build(g);
  ao(x, z, 14, 12);
}
{ // smaller columns, a horizontal drum and exchangers on saddles
  for (const [x, z, r, h] of [[30, -26, 1.5, 36], [36, -14, 1.2, 28], [-14, -26, 1.8, 30]]) {
    mesh(new THREE.CylinderGeometry(r + 1, r + 1.1, .5, 32), M.concrete, x, .25, z);
    mesh(cylW(r, 4, 32), M.shell, x, 2.5, z); mesh(cylW(r + .1, h - 4, 40), M.jacket, x, 4.5 + (h - 4) / 2, z);
    const hd = new THREE.SphereGeometry(r + .1, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2); hd.scale(1, .5, 1); mesh(hd, M.jacket, x, h + .5, z);
    const rl = new Inst(CYL6, M.yellow), pts = []; for (let a = Math.PI; a <= Math.PI * 2 + .01; a += Math.PI / 8) pts.push(V(x + Math.cos(a) * (r + 1), 0, z + Math.sin(a) * (r + 1)));
    for (const y of [h * .45, h * .8]) { mesh(new THREE.RingGeometry(r + .1, r + 1, 32, 1, Math.PI, Math.PI).rotateX(-Math.PI / 2), M.grating, x, y, z); handrail(rl, pts, y); }
    rl.build(scene); ao(x, z, r * 4, r * 4);
  }
  const drum = (x, y, z, r, len, ry, mat) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
    mesh(cylW(r, len, 32).rotateZ(Math.PI / 2), mat, 0, 0, 0, g);
    for (const s of [-1, 1]) { const hd = new THREE.SphereGeometry(r, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2); hd.scale(1, .45, 1); hd.rotateZ(-s * Math.PI / 2); mesh(hd, mat, s * len / 2, 0, 0, g);
      mesh(boxW(.4, y, r * 1.6), M.concrete, s * len * .32, -y / 2, 0, g); } };
  drum(28, 3.2, 10, 1.4, 9, .1, M.white); drum(26, 1.6, 20, .7, 6, 0, M.shell); drum(31, 1.6, 20, .7, 6, 0, M.shell); drum(-16, 2.2, -6, 1, 7, Math.PI / 2, M.jacket);
}
/* the equipment's fittings-out: what a real tank, column, heater and drum carry, instanced in a few sets */
{
  const D = {pipe: new Inst(CYLC, M.pipeGrey), jk: new Inst(CYLC, M.jacket), fl: new Inst(new THREE.TorusGeometry(1, .18, 6, 20), M.pipeGrey), rail: new Inst(CYL6, M.yellow),
    hoop: new Inst(new THREE.TorusGeometry(1, .04, 4, 16, Math.PI * 1.3), M.yellow), dark: new Inst(BOX, M.dark), wh: new Inst(new THREE.TorusGeometry(1, .12, 4, 12), M.red),
    red: new Inst(CYLC, M.red), wht: new Inst(BOX, M.white), yel: new Inst(BOX, M.yellow), ring: new Inst(new THREE.TorusGeometry(1, .03, 4, 48).rotateX(Math.PI / 2), M.jacket), wc: new Inst(CYLC, M.white)};
  const qx = new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2), qz = new THREE.Quaternion().setFromAxisAngle(Z, Math.PI / 2);
  const flange = (p, d, r) => D.fl.add(p.clone(), qFrom(Z, d), V(r + .06, r + .06, r + .06));
  const valve = (p, d, r) => { flange(p.clone().addScaledVector(d, -.12), d, r); flange(p.clone().addScaledVector(d, .12), d, r); D.dark.add(p.clone().setY(p.y + r + .2), QI, V(r * 1.2, .35, r * 1.2));
    tube(D.pipe, p.clone().setY(p.y + r + .35), p.clone().setY(p.y + r + .8), .025); D.wh.add(p.clone().setY(p.y + r + .82), qx, V(r + .12, r + .12, r + .12)); };
  // a caged ladder up a round shell at angle a, from y0 to y1
  const ladder = (cx, cz, r, a, y0, y1) => { const o = V(Math.cos(a), 0, Math.sin(a)), t = V(-Math.sin(a), 0, Math.cos(a)), b = V(cx, 0, cz).addScaledVector(o, r + .25);
    for (const s of [-1, 1]) tube(D.rail, b.clone().addScaledVector(t, s * .22).setY(y0), b.clone().addScaledVector(t, s * .22).setY(y1), .022);
    for (let y = y0 + .3; y < y1; y += .3) tube(D.rail, b.clone().addScaledVector(t, -.22).setY(y), b.clone().addScaledVector(t, .22).setY(y), .011);
    for (let y = y0 + 2.4; y < y1; y += .9) D.hoop.add(b.clone().addScaledVector(o, .35).setY(y), new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2).premultiply(new THREE.Quaternion().setFromAxisAngle(Y, -a + Math.PI * .85)), V(.38, .38, .38));
    for (let y = y0 + 2.4; y < y1; y += 2.7) for (const s of [-1, 0, 1]) tube(D.rail, b.clone().addScaledVector(o, .35).addScaledVector(t, s * .36).setY(y), b.clone().addScaledVector(o, .35).addScaledVector(t, s * .36).setY(Math.min(y1, y + 2.7)), .01); };
  // storage tanks: inlet and outlet nozzles with valves and lines out over the bund, manways, roof vents, foam chambers, a level gauge
  for (const [x, z, r, h] of [[-46, -42, 17, 15], [-8, -78, 14, 13], [-62, 6, 11, 12]]) {
    for (const [a, pr] of [[.2, .3], [.55, .25], [2.9, .35]]) { const d = V(Math.cos(a), 0, Math.sin(a)), p0 = V(x, 1.4, z).addScaledVector(d, r), p1 = p0.clone().addScaledVector(d, 2.2);
      tube(D.pipe, p0, p1, pr); flange(p0.clone().addScaledVector(d, .05), d, pr); valve(p0.clone().addScaledVector(d, 1.1), d, pr);
      const p2 = p1.clone().addScaledVector(d, 4.6); tube(D.pipe, p1, p2, pr); tube(D.pipe, p2, p2.clone().setY(1.4 + 1.6), pr); tube(D.pipe, p2.clone().setY(3), p2.clone().addScaledVector(d, 2.6).setY(3), pr);
      D.dark.add(p1.clone().addScaledVector(d, 2).setY(.4), QI, V(.5, .8, .6)); }
    for (const a of [1.4, 4.2]) { const d = V(Math.cos(a), 0, Math.sin(a)), p = V(x, 1.1, z).addScaledVector(d, r + .08); D.fl.add(p, qFrom(Z, d), V(.42, .42, .42)); tube(D.pipe, p.clone().addScaledVector(d, -.05), p.clone().addScaledVector(d, .12), .38); }
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .6, p = V(x + Math.cos(a) * r * .55, .5 + h + r * .1 * .45, z + Math.sin(a) * r * .55); tube(D.pipe, p, p.clone().setY(p.y + .8), .15); D.dark.add(p.clone().setY(p.y + .9), QI, V(.45, .2, .45)); }
    for (const a of [1, 3.3, 5.2]) { const d = V(Math.cos(a), 0, Math.sin(a)), p = V(x, h - .4, z).addScaledVector(d, r + .3); D.red.add(p.clone().setY(h - 1), QI, V(.25, .7, .25)); tube(D.red, p.clone().setY(h - 1), p.clone().setY(.6), .05); }
    { const d = V(Math.cos(2.2), 0, Math.sin(2.2)), p = V(x, 0, z).addScaledVector(d, r + .2); tube(D.wc, p.clone().setY(.8), p.clone().setY(h), .05); D.wht.add(p.clone().setY(1.6).addScaledVector(d, .1), qFrom(Z, d), V(.6, .8, .1)); }
  }
  // the smaller columns: caged ladders, insulation rings, nozzles with flanges and lines dropping to grade, relief valve and davit at the top
  for (const [x, z, r, h] of [[30, -26, 1.5, 36], [36, -14, 1.2, 28], [-14, -26, 1.8, 30]]) {
    ladder(x, z, r + .1, Math.PI * 1.5, 1, h - .5);
    for (let y = 6; y < h; y += 2.4) D.ring.add(V(x, y, z), QI, V(r + .12, 1, r + .12));
    for (const [y, a, pr] of [[h * .3, .3, .25], [h * .55, 2.6, .2], [h * .7, .9, .3], [h * .2, 3.8, .35], [3, 5.2, .3]]) { const d = V(Math.cos(a), 0, Math.sin(a)), p0 = V(x, y, z).addScaledVector(d, r + .1), p1 = p0.clone().addScaledVector(d, .9);
      tube(D.pipe, p0, p1, pr); flange(p1, d, pr); const p2 = p1.clone().addScaledVector(d, .4); tube(D.jk, p1, p2, pr + .05); tube(D.jk, p2, p2.clone().setY(1.2), pr + .05); tube(D.jk, p2.clone().setY(1.2), p2.clone().setY(1.2).addScaledVector(d, 3), pr + .05);
      for (let yy = 4; yy < y - 1; yy += 4) D.dark.add(p2.clone().setY(yy).addScaledVector(d, -.25), qFrom(Z, d), V(.12, .12, .5)); }
    tube(D.pipe, V(x, h + r * .5, z), V(x, h + r * .5 + 1.4, z), .2); valve(V(x, h + r * .5 + 1.6, z).addScaledVector(X, .01), X, .18);
    tube(D.rail, V(x + .4, h + r * .5, z), V(x + .4, h + r * .5 + 3, z), .05); tube(D.rail, V(x + .4, h + r * .5 + 3, z), V(x + 2.2, h + r * .5 + 3, z), .04);
    for (let k = 0; k < 3; k++) { const a = k * 2.1, p = V(x + Math.cos(a) * (r - .2), 1.2, z + Math.sin(a) * (r - .2)); D.dark.add(p, QI, V(.25, .4, .25)); }    // anchor-bolt chairs
  }
  // the fired heater: burners under the floor with their fuel lines, sight doors, header boxes, crossover ducts, a stair to the convection deck
  { const x = -24, z = 14;
    for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) { const p = V(x + i * 1.2, .9, z + s * 1.6); D.dark.add(p, QI, V(.45, .5, .45)); tube(D.pipe, p.clone().setY(.65), V(p.x, .65, z + s * 4.2), .05); }
    tube(D.pipe, V(x - 4, .65, z + 4.2), V(x + 4, .65, z + 4.2), .1); tube(D.pipe, V(x - 4, .65, z - 4.2), V(x + 4, .65, z - 4.2), .1);
    for (let i = -3; i <= 3; i++) for (const y of [3, 6.5, 10]) { D.dark.add(V(x + i * 1.3, y, z + 3.56), QI, V(.35, .35, .08)); D.dark.add(V(x - 4.56, y, z + i * .9), QI, V(.08, .35, .35)); }
    for (const s of [-1, 1]) { D.wht.add(V(x + s * 2.9, 14.6, z), QI, V(.8, 3, 4.4)); tube(D.pipe, V(x + s * 2.9, 13, z + 1.6), V(x + s * 6, 13, z + 1.6), .3); tube(D.pipe, V(x + s * 6, 13, z + 1.6), V(x + s * 6, .6, z + 1.6), .3); }
    for (let k = 0; k < 24; k++) D.yel.add(V(x + 5.4, k * .5 + .25, z - 3 + k * .26), QI, V(1, .05, .3));
    D.dark.add(V(x, 12.85, z), QI, V(10.4, .12, 8.4)); for (let i = -5; i <= 5; i += 1.25) tube(D.rail, V(x + i, 12.9, z + 4.2), V(x + i, 14, z + 4.2), .025);
    tube(D.rail, V(x - 5, 14, z + 4.2), V(x + 5, 14, z + 4.2), .025); tube(D.rail, V(x - 5, 13.45, z + 4.2), V(x + 5, 13.45, z + 4.2), .02);
  }
  // drums: nozzles on top with flanges, relief valves, level gauges at the heads, a ladder to the top
  for (const [x, y, z, r, len, ry] of [[28, 3.2, 10, 1.4, 9, .1], [26, 1.6, 20, .7, 6, 0], [31, 1.6, 20, .7, 6, 0], [-16, 2.2, -6, 1, 7, Math.PI / 2]]) {
    const ax = V(Math.cos(ry), 0, -Math.sin(ry));
    for (const t of [-.3, 0, .3]) { const p = V(x, y + r, z).addScaledVector(ax, t * len); tube(D.pipe, p, p.clone().setY(y + r + .5), .14); flange(p.clone().setY(y + r + .5), Y, .14); }
    const pv = V(x, y + r, z).addScaledVector(ax, -.4 * len); tube(D.red, pv, pv.clone().setY(y + r + .9), .1);
    const pg = V(x, y, z).addScaledVector(ax, .5 * len + .3); tube(D.wc, pg.clone().setY(y - r * .6), pg.clone().setY(y + r * .6), .04);
  }
  Object.values(D).forEach(I => { I.shadow = false; I.build(scene); });
}
const FLARE = [], PLUME = [], ANIM = [];
/* ---- life in the unit: the air-cooler fans turning on the rack, a pickup and a vacuum truck working the plant road */
{
  // fin-fan blades: four per fan, instanced, turned every frame
  const fans = []; for (let z = -36; z <= 24; z += 6) for (const dz of [1.5, 4.5]) fans.push(V((RACK.x0 + RACK.x1) / 2, RACK.t2 + 3.72, z + dz));
  const blade = new THREE.BoxGeometry(1.25, .02, .16).translate(.66, 0, 0); blade.rotateX(.25);
  const B = new THREE.InstancedMesh(blade, M.dark, fans.length * 4); B.castShadow = false; scene.add(B);
  const hub = new THREE.InstancedMesh(new THREE.CylinderGeometry(.14, .14, .12, 12), M.dark, fans.length); const _q = new THREE.Quaternion(), _mb = new THREE.Matrix4();
  fans.forEach((p, i) => { _mb.makeTranslation(p.x, p.y, p.z); hub.setMatrixAt(i, _mb); }); scene.add(hub);
  const phase = fans.map((_, i) => (i * 2.399) % 6.283), speed = fans.map((_, i) => i % 7 === 3 ? 0 : 5 + (i * .618) % 2);   // fixed per fan, so the plant's layout stays the same   // one fan stopped for service
  const setFans = t => { fans.forEach((p, i) => { for (let k = 0; k < 4; k++) { _q.setFromAxisAngle(Y, phase[i] + t * speed[i] + k * Math.PI / 2); _mb.compose(p, _q, V(1, 1, 1)); B.setMatrixAt(i * 4 + k, _mb); } }); B.instanceMatrix.needsUpdate = true; };
  setFans(0); ANIM.push(t => setFans(t));
  // vehicles on the plant road (z = 30): a white pickup one way, a vacuum truck the other, looping out of sight
  const vehicle = (body) => { const g = new THREE.Group(); g.userData.dyn = true; scene.add(g); body(g); return g; };
  const wheels = (g, xs) => { for (const wx of xs) for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.38, .38, .28, 16).rotateX(Math.PI / 2), M.rubber, wx, .38, s * .85, g); };
  const pickup = vehicle(g => { mesh(boxW(2.4, 1.1, 1.85), M.white, -1, .95, 0, g); mesh(boxW(1.9, .95, 1.8), M.white, .9, 1.5, 0, g); mesh(boxW(1.4, .5, 1.85), M.white, 1.8, .8, 0, g);
    mesh(new THREE.BoxGeometry(.04, .55, 1.6), M.glass, 1.86, 1.62, 0, g); mesh(boxW(.12, .25, 1.6), M.yellow, 1.1, 2.05, 0, g); wheels(g, [-1.4, 1.5]); });
  const vac = vehicle(g => { mesh(boxW(2.2, 2.1, 2.3), painted(0xa8432f, .5, .3), 3.3, 1.55, 0, g); mesh(new THREE.BoxGeometry(.04, .8, 2), M.glass, 4.42, 2, 0, g); mesh(boxW(7.6, .35, 2.1), M.dark, 0, .75, 0, g);
    mesh(new THREE.CylinderGeometry(1.05, 1.05, 5.6, 24).rotateZ(Math.PI / 2), painted(0xe9e6df, .45, .35), -.9, 2.05, 0, g); wheels(g, [-3, -1.8, 3.3]); });
  const lanes = [{o: pickup, z: 31.6, dir: 1, v: 9, x0: 40}, {o: vac, z: 28.4, dir: -1, v: 6, x0: -120}];
  ANIM.push((t) => { for (const L of lanes) { const span = 520, x = ((L.x0 + L.dir * L.v * t) % span + span) % span - 260; L.o.position.set(x, 0, L.z); L.o.rotation.y = L.dir > 0 ? 0 : Math.PI; } });
  lanes.forEach(L => { L.o.position.set(L.x0, 0, L.z); L.o.rotation.y = L.dir > 0 ? 0 : Math.PI; });
}
/* ======================================================================= the unit's own fittings-out, close to the camera
   Process lines climbing the column behind the scaffold on stand-off brackets, with flanges and valves at each platform;
   insulated lines on the rack with their cladding bands and guide shoes, steam tracing, a cable ladder; and on the paving:
   painted walkways, drain gratings and catch basins, safety signs, extinguishers, a hose reel, an eyewash station, and
   wisps of steam from the vents and traps. */
{
  const E = {pipe: new Inst(CYLC, M.pipeGrey), jk: new Inst(CYLC, M.jacket), band: new Inst(new THREE.TorusGeometry(1, .06, 4, 20), M.jacket),
    fl: new Inst(new THREE.TorusGeometry(1, .2, 6, 20), M.pipeGrey), wh: new Inst(new THREE.TorusGeometry(1, .12, 4, 12), M.red), dark: new Inst(BOX, M.dark),
    yel: new Inst(BOX, M.yellow), red: new Inst(CYLC, M.red), tr: new Inst(CYL6, painted(0xb87333, .4, .7)), wht: new Inst(BOX, M.white),
    grn: new Inst(BOX, painted(0x2f7a4a, .6, .2)), blu: new Inst(BOX, painted(0x2f5d8a, .6, .2)), line: new Inst(BOX, painted(0xe2b007, .8, .05)), grate: new Inst(BOX, M.grating)};
  const qy = a => new THREE.Quaternion().setFromAxisAngle(Y, a), qX90 = new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2);
  // process lines up the back of the column, between the shell and the scaffold's inner ring
  for (const [a, r, top, mat] of [[-1.95, .16, 44, 'jk'], [-2.25, .11, 36, 'pipe'], [-1.65, .12, 33, 'pipe'], [-2.55, .15, 41, 'jk']]) {
    const d = V(Math.cos(a), 0, Math.sin(a)), R0 = COL.rj + .28, b = d.clone().multiplyScalar(R0);
    tube(E[mat], b.clone().setY(.6), b.clone().setY(top), r);
    tube(E[mat], b.clone().setY(top), d.clone().multiplyScalar(COL.rj).setY(top), r);                       // into its nozzle
    for (let y = 3; y < top; y += 3) { E.dark.add(d.clone().multiplyScalar(COL.rj + .14).setY(y), qy(-a), V(.3, .07, .06)); if (mat === 'jk') E.band.add(b.clone().setY(y + 1.5), qX90, V(r + .005, r + .005, r + .005)); }
    for (const y of [14, 22, 30, 38]) if (y < top) { E.fl.add(b.clone().setY(y + .9), qX90, V(r + .06, r + .06, r + .06)); E.fl.add(b.clone().setY(y + 1.15), qX90, V(r + .06, r + .06, r + .06));
      E.dark.add(b.clone().setY(y + 1.02).addScaledVector(d, r + .12), qy(-a), V(.16, .22, .16)); E.wh.add(b.clone().setY(y + 1.02).addScaledVector(d, r + .34), new THREE.Quaternion().setFromUnitVectors(Z, d), V(.18, .18, .18)); }
    tube(E.tr, b.clone().setY(.6).addScaledVector(d, r + .02), b.clone().setY(top).addScaledVector(d, r + .02), .008);   // copper steam tracing
  }
  // insulated rack lines: cladding bands every metre, guide shoes at each frame, tracing along the bottom
  for (const [x, y, r] of [[RACK.x0 + .9, RACK.t1 + .55, .45], [RACK.x0 + 2.6, RACK.t2 + .55, .45]]) {
    for (let z = RACK.z0; z < RACK.z1; z += 1.2) E.band.add(V(x, y, z), QI, V(r + .012, r + .012, r + .012));
    for (let z = RACK.z0; z <= RACK.z1; z += RACK.bay) { E.dark.add(V(x, y - r - .08, z), QI, V(.3, .16, .4)); E.yel.add(V(x - r - .1, y - r - .02, z), QI, V(.04, .2, .3)); E.yel.add(V(x + r + .1, y - r - .02, z), QI, V(.04, .2, .3)); }
    tube(E.tr, V(x, y - r - .015, RACK.z0), V(x, y - r - .015, RACK.z1), .01);
  }
  for (let z = RACK.z0; z < RACK.z1; z += 3) { E.dark.add(V(RACK.x1 - .4, RACK.t2 + .35, z + 1.5), QI, V(.6, .06, 3)); for (const s of [-1, 1]) E.dark.add(V(RACK.x1 - .4 + s * .3, RACK.t2 + .42, z + 1.5), QI, V(.03, .12, 3)); }   // cable ladder
  // paving: painted walkway, drain gratings and catch basins along the rack, an oil trap cover
  for (const [x0, z0, x1, z1] of [[-6.5, 8.5, 26, 8.5], [-6.5, -12, 26, -12], [-6.5, -12, -6.5, 8.5], [26, -12, 26, 8.5]]) {
    const len = Math.hypot(x1 - x0, z1 - z0), ax = Math.abs(x1 - x0) > 1, c = V((x0 + x1) / 2, .006, (z0 + z1) / 2);
    E.line.add(c, QI, V(ax ? len : .1, .01, ax ? .1 : len)); E.line.add(c.clone().add(ax ? V(0, 0, 1.2) : V(1.2, 0, 0)), QI, V(ax ? len : .1, .01, ax ? .1 : len)); }
  for (let z = -40; z <= 36; z += 4) E.grate.add(V(RACK.x0 - 1.4, .008, z), QI, V(.5, .016, 3.4));
  for (let z = -38; z <= 34; z += 12) { E.dark.add(V(RACK.x0 - 1.4, .01, z), QI, V(.9, .02, .9)); }
  // safety: signs on posts, extinguishers on stands, a hose reel cabinet, an eyewash station with its green sign
  for (const [x, z, a, kind] of [[-6, 6.5, 2.4, 'grn'], [7.5, 9.5, 3.4, 'blu'], [-7.5, -9, 1.2, 'blu'], [24, 7, 3.6, 'grn'], [12, -13.5, .2, 'red']]) {
    tube(E.pipe, V(x, 0, z), V(x, 2.1, z), .03);
    if (kind === 'red') E.red.add(V(x, 1.7, z + .02), QI, V(.25, .4, .02)); else E[kind].add(V(x, 1.85, z + .02), qy(a), V(.45, .45, .02)); E.wht.add(V(x, 1.85, z + .035), qy(a), V(.25, .25, .006)); }
  for (const [x, z] of [[-5.5, 7.4], [8.5, 8.6], [21.6, -30], [-5.8, -10.5], [27, 3]]) { E.red.add(V(x, .05, z), QI, V(.09, .55, .09)); E.dark.add(V(x, .62, z), QI, V(.06, .08, .06)); E.dark.add(V(x, .03, z), QI, V(.36, .06, .36)); }
  E.red.add(V(-6.8, 0, -4), QI, V(.01, .01, .01)); E.wht.add(V(-6.8, .7, -4), QI, V(.7, 1.4, .3)); E.red.add(V(-6.8, .6, -3.84), new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2), V(.45, .04, .45));   // hose reel cabinet
  E.grn.add(V(25, 1.1, -6), QI, V(.08, 2.2, .08)); E.grn.add(V(25, 1, -5.7), QI, V(.5, .05, .4)); E.grn.add(V(25, 2.25, -5.85), QI, V(.35, .06, .35));   // eyewash and shower
  // rack lines: flange pairs at every bay, identification bands beside them, a run of small-bore lines on the top tier
  const qZ = new THREE.Quaternion();   // torus normal is z: the rack lines run along z already
  for (const [y, list] of [[RACK.t1, [.3, .2, .45, .15, .25, .35, .2, .12, .3]], [RACK.t2, [.4, .25, .15, .3, .2, .5]]]) {
    let x = RACK.x0 + .45;
    list.forEach((r, i) => { for (let z = RACK.z0 + 3 + (i % 2) * 3; z < RACK.z1; z += 6) { E.fl.add(V(x, y + r, z - .06), qZ, V(r + .06, r + .06, r + .06)); E.fl.add(V(x, y + r, z + .06), qZ, V(r + .06, r + .06, r + .06));
        if (i % 3 === 0) E.band.add(V(x, y + r, z + .9), qZ, V(r + .01, r + .01, r + .01)); }
      x += r * 2 + .3; });
  }
  for (let k = 0; k < 6; k++) tube(E.pipe, V(RACK.x1 - 1.7 + k * .22, RACK.t2 + .1, RACK.z0 - 2), V(RACK.x1 - 1.7 + k * .22, RACK.t2 + .1, RACK.z1 + 2), .035 + (k % 3) * .012);
  // the heater: two service platforms all round with handrails, a cat ladder between them, burner-row walkway at grade
  { const x = -24, z = 14;
    for (const y of [4.6, 8.8]) { E.grate.add(V(x, y, z), QI, V(10.6, .06, 8.6));
      for (const [a, b] of [[V(x - 5.3, 0, z - 4.3), V(x + 5.3, 0, z - 4.3)], [V(x - 5.3, 0, z + 4.3), V(x + 5.3, 0, z + 4.3)], [V(x - 5.3, 0, z - 4.3), V(x - 5.3, 0, z + 4.3)], [V(x + 5.3, 0, z - 4.3), V(x + 5.3, 0, z + 4.3)]]) {
        for (const hh of [.5, 1.05]) tube(E.yel, a.clone().setY(y + hh), b.clone().setY(y + hh), .02);
        const L = a.distanceTo(b); for (let t = 0; t <= L; t += 1.6) { const p = a.clone().lerp(b, t / L); E.yel.add(p.setY(y + .55), QI, V(.04, 1.1, .04)); } } }
    for (const s of [-.22, .22]) tube(E.pipe, V(x - 5.6, .6, z + s), V(x - 5.6, 9.9, z + s), .025);
    for (let y = .9; y < 9.8; y += .3) E.dark.add(V(x - 5.6, y, z), QI, V(.04, .025, .46)); }
  // drums: cladding bands along each shell, a platform with handrail on the big one
  for (const [x, y, z, r, len, ry] of [[28, 3.2, 10, 1.4, 9, .1], [26, 1.6, 20, .7, 6, 0], [31, 1.6, 20, .7, 6, 0], [-16, 2.2, -6, 1, 7, Math.PI / 2]]) {
    const ax = V(Math.cos(ry), 0, -Math.sin(ry)), q = new THREE.Quaternion().setFromUnitVectors(Z, ax);
    for (let t = -len / 2 + .6; t < len / 2; t += 1) E.band.add(V(x, y, z).addScaledVector(ax, t), q, V(r + .015, r + .015, r + .015)); }
  E.grate.add(V(28, 4.75, 10), new THREE.Quaternion().setFromAxisAngle(Y, .1), V(4, .06, 1.4));
  Object.values(E).forEach(I => { I.shadow = false; I.build(scene); });

  /* ---- the big tanks: shell courses and vertical seams, roof plates, roof walkway to the centre with its handrail,
     manholes and breather valves, a gauge hatch, the annular bottom plate, a crossover stair on the bund wall, and the
     tank number painted large on the shell */
  const W = {seam: new Inst(BOX, painted(0xc4c1ba, .55, .35)), dark: new Inst(BOX, M.dark), yel: new Inst(CYL6, M.yellow), yelB: new Inst(BOX, M.yellow),
    grey: new Inst(CYLC, M.pipeGrey), conc: new Inst(BOX, M.concrete), ring: new Inst(new THREE.TorusGeometry(1, .02, 4, 96).rotateX(Math.PI / 2), painted(0x9a968e, .6, .3)),
    lap: new Inst(new THREE.TorusGeometry(1, .0011, 3, 128).rotateX(Math.PI / 2), painted(0x8f8c86, .6, .3))};   // weld laps: thin at any tank radius
  const label = (txt) => { const t = paint(512, 160, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#1f1e1c'; g.font = 'bold 120px "Oswald", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 6); });
    return new THREE.MeshStandardMaterial({map: t, transparent: true, roughness: .7, metalness: .1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2}); };
  [[-46, -42, 17, 15, 'TK-101', .83], [-8, -78, 14, 13, 'TK-102', 1.16], [-62, 6, 11, 12, 'TK-103', .5]].forEach(([x, z, r, h, name, face]) => {
    const top = .5 + h;
    for (let y = .5 + 2.4; y < top - .3; y += 2.4) W.lap.add(V(x, y, z), QI, V(r + .01, 1, r + .01));                                      // shell courses
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2 + (Math.floor(k / 2) % 2) * .06; for (let y = .5; y < top - .3; y += 2.4) W.seam.add(V(x + Math.cos(a) * (r + .012), y + 1.2, z + Math.sin(a) * (r + .012)), new THREE.Quaternion().setFromAxisAngle(Y, -a), V(.01, 2.4, .025)); }
    W.ring.add(V(x, .52, z), QI, V(r + .35, 1, r + .35)); W.conc.add(V(x, .2, z), QI, V(.01, .01, .01));
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; W.seam.add(V(x + Math.cos(a) * r * .5, top + r * .1 * .5 + .01, z + Math.sin(a) * r * .5), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, -Math.atan2(r * .2, r) * 1)), V(r, .02, .03)); }   // roof plate laps
    // roof walkway from the stair head to the centre, handrail both sides, a platform at the gauge hatch
    const sa = .3 + Math.PI * .9, d = V(Math.cos(sa), 0, Math.sin(sa)), p0 = V(x, top + .05, z).addScaledVector(d, r - .2), p1 = V(x, top + r * .2 + .05, z);
    const mid = p0.clone().lerp(p1, .5), L = p0.distanceTo(p1), q = new THREE.Quaternion().setFromUnitVectors(X, p1.clone().sub(p0).normalize());
    W.yelB.add(mid, q, V(L, .05, .8)); const side = V(-d.z, 0, d.x);
    for (const s of [-1, 1]) for (const hh of [.55, 1.1]) tube(W.yel, p0.clone().addScaledVector(side, s * .4).setY(p0.y + hh), p1.clone().addScaledVector(side, s * .4).setY(p1.y + hh), .02);
    for (let t = 0; t <= 1.001; t += .2) for (const s of [-1, 1]) { const p = p0.clone().lerp(p1, t).addScaledVector(side, s * .4); tube(W.yel, p, p.clone().setY(p.y + 1.1), .022); }
    W.yelB.add(p1.clone().setY(p1.y - .02), QI, V(2.2, .05, 2.2)); W.grey.add(p1.clone().add(V(.5, 0, .3)), QI, V(.25, .6, .25)); W.dark.add(p1.clone().add(V(.5, .65, .3)), QI, V(.4, .1, .4));   // gauge hatch
    for (const k of [0, 1, 2]) { const a = sa + 2 + k * 1.3, pr = V(x + Math.cos(a) * r * .65, top + r * .07, z + Math.sin(a) * r * .65); W.grey.add(pr, QI, V(.35, .5, .35)); W.dark.add(pr.clone().setY(pr.y + .55), QI, V(.6, .25, .6)); }   // breather valves
    for (const a of [sa + .6, sa + 3.6]) W.dark.add(V(x + Math.cos(a) * r * .4, top + r * .12, z + Math.sin(a) * r * .4), QI, V(.9, .1, .9));                    // roof manholes
    // crossover stair on the bund wall in front of the tank
    const bx = x + Math.cos(face) * (r + 7), bz = z + Math.sin(face) * (r + 7), qb = new THREE.Quaternion().setFromAxisAngle(Y, -face);
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) W.yelB.add(V(bx, .15 * (k + 1), bz).add(V(Math.cos(face), 0, Math.sin(face)).multiplyScalar(s * (1.6 - k * .27))), qb, V(.27, .05, 1));
    // the tank number on the shell, facing out toward the road
    const lm = label(name), arc = 5.5 / r, g = new THREE.CylinderGeometry(r + .03, r + .03, 1.9, 24, 1, true, Math.PI / 2 - face - arc / 2, arc);
    const m = new THREE.Mesh(g, lm); m.position.set(x, .5 + h * .62, z); scene.add(m);
  });
  /* ---- the main column: vertical cladding laps all the way up, fireproofed skirt with its anchor chairs and grout,
     a nameplate, the top: davit for lifting trays, relief valve with its discharge riser, the head's lifting lugs */
  { const R0 = COL.rj + .01, y0 = .6 + COL.skirt, y1 = .6 + COL.h;
    for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2; W.seam.add(V(Math.cos(a) * R0, (y0 + y1) / 2, Math.sin(a) * R0), new THREE.Quaternion().setFromAxisAngle(Y, -a), V(.006, y1 - y0, .02)); }
    for (let y = y0 + 1.5; y < y1; y += 3) W.lap.add(V(0, y, 0), QI, V(R0 + .005, 1, R0 + .005));                            // sheet laps between the support rings
    const sk = new THREE.Mesh(cylW(COL.r + .07, COL.skirt - .2, 48, 3, true), M.concrete); sk.position.y = .6 + (COL.skirt - .2) / 2 + .1; sk.userData.st = true; scene.add(sk);   // fireproofing
    W.conc.add(V(0, .66, 0), QI, V(.01, .01, .01));
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, p = V(Math.cos(a) * (COL.r + .18), .75, Math.sin(a) * (COL.r + .18)), q = new THREE.Quaternion().setFromAxisAngle(Y, -a);
      W.dark.add(p, q, V(.22, .3, .26)); W.grey.add(p.clone().setY(.9), QI, V(.035, .12, .035)); }                               // anchor chairs and bolts
    W.dark.add(V(Math.cos(.9) * (COL.rj + .03), 2.2, Math.sin(.9) * (COL.rj + .03)), new THREE.Quaternion().setFromAxisAngle(Y, -.9 + Math.PI / 2), V(.6, .4, .02));   // nameplate
    const top = y1 + COL.rj * .5;
    tube(W.yel, V(1, top - .3, 1), V(1, top + 2.2, 1), .07); tube(W.yel, V(1, top + 2.2, 1), V(2.6, top + 2.2, 1), .06); tube(W.yel, V(2.6, top + 2.2, 1), V(2.6, top + 1.4, 1), .015);   // tray davit
    W.grey.add(V(-1, top - .4, -.6), QI, V(.2, .7, .2)); W.dark.add(V(-1, top + .4, -.6), QI, V(.45, .4, .35)); tube(W.grey, V(-1, top + .6, -.6), V(-1, top + 4.5, -.6), .1);   // relief valve, discharge riser
    for (let k = 0; k < 2; k++) { const a = k * Math.PI; W.dark.add(V(Math.cos(a) * 1.4, top - .35, Math.sin(a) * 1.4), new THREE.Quaternion().setFromAxisAngle(Y, -a), V(.3, .5, .06)); }   // lifting lugs
  }

  /* ---- the ground: kerbs round the unit's paving, oil stains, puddles by the drains, manhole covers, a covered cable
     trench across to the heater, sand drifted against the kerbs and tufts of desert grass in the cracks */
  { const PX0 = -24, PX1 = 36, PZ0 = -32, PZ1 = 24;
    for (const [a, b] of [[V(PX0, 0, PZ0), V(PX1, 0, PZ0)], [V(PX0, 0, PZ1), V(PX1, 0, PZ1)], [V(PX0, 0, PZ0), V(PX0, 0, PZ1)], [V(PX1, 0, PZ0), V(PX1, 0, PZ1)]]) {
      const len = a.distanceTo(b), ax = Math.abs(a.x - b.x) > 1, c = a.clone().lerp(b, .5);
      W.conc.add(c.clone().setY(.08), QI, V(ax ? len : .25, .16, ax ? .25 : len));
      for (let t = 0; t < len; t += 2) { const p = a.clone().lerp(b, t / len); W.yelB.add(p.clone().setY(.165), QI, V(ax ? 1 : .26, .005, ax ? .26 : 1)); } }   // painted kerb
    for (let x = -22; x < -5; x += 1.6) W.conc.add(V(x, .03, 20.5), QI, V(1.55, .06, .9));                                                 // cable trench covers to the heater
    for (const [x, z] of [[-10, -20], [4, 18], [30, -26], [-18, 2], [20, 20]]) { W.dark.add(V(x, .012, z), QI, V(.8, .02, .8)); W.ring.add(V(x, .025, z), QI, V(.42, 1, .42)); }   // manholes
    const stainT = paint(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(25,20,15,.6)'); gr.addColorStop(.6, 'rgba(25,20,15,.25)'); gr.addColorStop(1, 'rgba(25,20,15,0)'); g.clearRect(0, 0, w, h); g.fillStyle = gr; g.beginPath(); for (let k = 0; k < 9; k++) { g.moveTo(w / 2, h / 2); g.arc(w / 2 + R(-20, 20), h / 2 + R(-20, 20), R(20, 50), 0, 7); } g.fill(); }, true);
    const stain = new THREE.MeshBasicMaterial({map: stainT, transparent: true, depthWrite: false, opacity: .8}), plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const St = new THREE.InstancedMesh(plane, stain, 46); const mm = new THREE.Matrix4();
    for (let k = 0; k < 46; k++) { const near = k < 30, x = near ? R(8, 24) : R(PX0 + 2, PX1 - 2), z = near ? R(-46, 40) : R(PZ0 + 2, PZ1 - 2), s = R(.6, 2.2);
      mm.compose(V(x, .014 + k * .0002, z), new THREE.Quaternion().setFromAxisAngle(Y, R(0, 6)), V(s, 1, s * R(.6, 1.2))); St.setMatrixAt(k, mm); }
    St.renderOrder = 1; scene.add(St);
    const water = std({color: 0x6d6a64, roughness: .03, metalness: .2, envMapIntensity: 1.6, transparent: true, opacity: .45, depthWrite: false});
    const Pd = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), water, 7);
    [[RACK.x0 - 1.4, -30], [RACK.x0 - 1.6, -6], [RACK.x0 - 1.2, 14], [-6, -14], [2, 12], [24, -10], [-14, 8]].forEach(([x, z], k) => { mm.compose(V(x, .016, z), QI, V(R(.4, .9), 1, R(.25, .55))); Pd.setMatrixAt(k, mm); });
    Pd.receiveShadow = true; scene.add(Pd);
    const sand = std({color: 0xc8b08a, roughness: 1, transparent: true, opacity: .55, depthWrite: false});
    const Sd = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sand, 24);
    for (let k = 0; k < 24; k++) { const side = k % 4, t = R(0, 1), x = side < 2 ? PX0 + t * (PX1 - PX0) : (side === 2 ? PX0 + .6 : PX1 - .6), z = side < 2 ? (side ? PZ1 - .6 : PZ0 + .6) : PZ0 + t * (PZ1 - PZ0);
      mm.compose(V(x, .013, z), QI, side < 2 ? V(R(3, 7), 1, R(.6, 1.2)) : V(R(.6, 1.2), 1, R(3, 7))); Sd.setMatrixAt(k, mm); }
    scene.add(Sd);
    const grass = new Inst(new THREE.ConeGeometry(1, 1, 5, 1, true).translate(0, .5, 0), std({color: 0x8a8550, roughness: 1, side: THREE.DoubleSide}));
    for (let k = 0; k < 420; k++) { const side = k % 4, t = R(0, 1), off = R(.2, 1.6), x = side < 2 ? PX0 + t * (PX1 - PX0) : (side === 2 ? PX0 - off : PX1 + off), z = side < 2 ? (side ? PZ1 + off : PZ0 - off) : PZ0 + t * (PZ1 - PZ0);
      const s = R(.08, .22); grass.add(V(x, 0, z), new THREE.Quaternion().setFromAxisAngle(Y, R(0, 6)), V(s, s * R(1.2, 2.2), s), -9, -8, 1, new THREE.Color().setHSL(R(.12, .2), R(.2, .4), R(.3, .5))); }
    grass.build(scene);
  }
  // rack columns fireproofed in concrete up to the first tier, as refinery codes ask, with chamfered tops; grout under the base plates
  for (let z = RACK.z0; z <= RACK.z1; z += RACK.bay) for (const x of [RACK.x0, RACK.x1]) { if (x === RACK.x0 && Math.abs(z - HBAY) < 1) continue;
    W.conc.add(V(x, RACK.t1 / 2 - .1, z), QI, V(.5, RACK.t1 - .2, .5)); W.conc.add(V(x, RACK.t1 - .15, z), new THREE.Quaternion().setFromAxisAngle(Y, Math.PI / 4), V(.42, .12, .42)); }
  // the scaffold's green inspection tag at the foot of the front face: inspected, safe to use
  W.seam.add(V(1.1, 1.45, OR + .06), QI, V(.13, .18, .01)); { const tg = new THREE.Mesh(new THREE.PlaneGeometry(.12, .17), std({color: 0x2f9e5a, roughness: .6})); tg.position.set(1.1, 1.45, OR + .068); tg.userData.st = true; scene.add(tg); }
  Object.values(W).forEach(I => { I.shadow = false; I.build(scene); });
  // wisps of steam from trap discharges and the column's vent, drifting up and thinning
  const wisp = new THREE.SpriteMaterial({map: paint(64, 64, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.clearRect(0, 0, w, h); g.fillStyle = gr; g.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false, fog: true});
  for (const [x, y, z, n, s] of [[RACK.x0 + .9, RACK.t1 + .2, -20, 4, .8], [RACK.x0 + 2.6, RACK.t2 + .2, 14, 4, .9], [0, COL.h + 3.4, 0, 5, 1.6], [-24, 47, 14, 5, 3]]) {
    for (let k = 0; k < n; k++) { const sp = new THREE.Sprite(wisp.clone()); sp.position.set(x + k * .12, y + k * s * .5, z + k * .05); sp.scale.setScalar(s * (1 + k * .45)); sp.material.opacity = .5 - k * .08; scene.add(sp); PLUME.push(sp); } }
}
{ // flare stack on the horizon, burning
  const x = 160, z = -260, H = 90, g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const mat = new THREE.MeshStandardMaterial({color: 0xc23a2a, map: latticeTex, alphaMap: latticeTex, alphaTest: .5, side: THREE.DoubleSide, roughness: .6});
  latticeTex.wrapS = latticeTex.wrapT = THREE.RepeatWrapping;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 3.4, H, 3, 1, true), mat.clone()); mast.material.map = latticeTex.clone(); mast.material.map.repeat.set(3, H / 3); mast.material.alphaMap = mast.material.map; mast.position.y = H / 2; g.add(mast);
  mesh(new THREE.CylinderGeometry(.6, .6, H + 4, 16), M.dark, 0, (H + 4) / 2, 0, g, false);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(9, 18), M.flame); fl.position.y = H + 11; g.add(fl); g.userData.flame = fl; FLARE.push(fl);
  const fl2 = fl.clone(); fl2.rotation.y = Math.PI / 2; g.add(fl2); FLARE.push(fl2);
}
/* ======================================================================= process details, all instanced (a few draw calls)
   LPG spheres on legs, a fin-fan air cooler on the rack, a row of pumps with their motors and suction/discharge lines,
   flanges and gate valves along the rack, pipe shoes, interconnecting lines from the column to the rack, a cooling
   tower with its plume, lighting masts, fire hydrants and monitors, cable trays and a control-room block */
{
  const ring = new THREE.TorusGeometry(1, .14, 6, 20);
  const I = {
    steel: new Inst(BOX, M.rackSteel), yel: new Inst(BOX, M.yellow), white: new Inst(CYLC, M.white), grey: new Inst(CYLC, M.pipeGrey),
    jacket: new Inst(CYLC, M.jacket), red: new Inst(CYLC, M.red), dark: new Inst(BOX, M.dark), conc: new Inst(BOX, M.concrete),
    flange: new Inst(ring, M.pipeGrey), wheel: new Inst(new THREE.TorusGeometry(1, .1, 4, 12), M.red), pole: new Inst(CYL6, M.pipeGrey),
    yrail: new Inst(CYL6, M.yellow), sph: new Inst(new THREE.SphereGeometry(1, 40, 24), M.tank), blue: new Inst(CYLC, M.pipeBlue), green: new Inst(BOX, painted(0x557f5d)),
  };
  const box = (Ii, c, s, q = QI) => Ii.add(c.clone(), q, s);
  const cyl = (Ii, a, b, r) => tube(Ii, a, b, r);

  // LPG / propylene spheres on legs, with a stair tower between them
  for (const [x, z, r] of [[52, -38, 7], [70, -30, 6.2], [60, -56, 7]]) {
    const cy = r + 2.2; I.sph.add(V(x, cy, z), QI, V(r, r, r));
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, lx = x + Math.cos(a) * r * .92, lz = z + Math.sin(a) * r * .92;
      cyl(I.white, V(lx, 0, lz), V(lx, cy, lz), .32); box(I.conc, V(lx, .3, lz), V(1.2, .6, 1.2));
      const b = (k + 1) % 8, bx = x + Math.cos(b / 8 * Math.PI * 2) * r * .92, bz = z + Math.sin(b / 8 * Math.PI * 2) * r * .92;
      cyl(I.pole, V(lx, 1, lz), V(bx, cy * .75, bz), .06); }
    const ring2 = []; for (let a = 0; a <= Math.PI * 2 + .01; a += Math.PI / 12) ring2.push(V(x + Math.cos(a) * r * .55, 0, z + Math.sin(a) * r * .55));
    handrail(I.yrail, ring2, cy + r * .83, true);
    cyl(I.grey, V(x, .4, z), V(x, cy - r, z), .25);
    ao(x, z, r * 2.6, r * 2.6);
  }
  { const sx = 61, sz = -44;                     // stair tower
    for (const dx of [-1.2, 1.2]) for (const dz of [-1.2, 1.2]) box(I.steel, V(sx + dx, 8, sz + dz), V(.2, 16, .2));
    for (let y = 2; y < 16; y += 2) { box(I.yel, V(sx, y, sz), V(2.6, .06, 2.6)); cyl(I.yrail, V(sx - 1.3, y + 1, sz - 1.3), V(sx + 1.3, y + 1, sz - 1.3), .02); } }

  // fin-fan air cooler on top of the pipe rack: plenum boxes, fan rings, motor stools, header boxes
  for (let z = -36; z <= 24; z += 6) {
    for (const x of [RACK.x0, RACK.x1]) box(I.steel, V(x, RACK.t2 + 1.6, z), V(.25, 3.2, .25));
    box(I.dark, V((RACK.x0 + RACK.x1) / 2, RACK.t2 + 3.3, z + 3), V(RACK.x1 - RACK.x0 + .6, .5, 5.8));               // tube bundle
    box(I.steel, V(RACK.x0 - .1, RACK.t2 + 3.3, z + 3), V(.5, .9, 5.8)); box(I.steel, V(RACK.x1 + .1, RACK.t2 + 3.3, z + 3), V(.5, .9, 5.8));   // headers
    for (const dz of [1.5, 4.5]) { I.flange.add(V((RACK.x0 + RACK.x1) / 2, RACK.t2 + 3.65, z + dz), new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2), V(1.35, 1.35, 1.35));
      box(I.dark, V((RACK.x0 + RACK.x1) / 2, RACK.t2 + 4.05, z + dz), V(.5, .55, .5)); }
    for (const x of [RACK.x0 - .3, RACK.x1 + .3]) cyl(I.yrail, V(x, RACK.t2 + 4.1, z), V(x, RACK.t2 + 4.1, z + 6), .022);
  }

  // flanges and gate valves along the rack pipes, pipe shoes at every frame
  for (let z = RACK.z0 + 3; z < RACK.z1; z += 12) for (const [x, y, r] of [[RACK.x0 + .75, RACK.t1 + .3, .3], [RACK.x0 + 2.9, RACK.t1 + .45, .45], [RACK.x0 + .85, RACK.t2 + .4, .4]]) {
    for (const dz of [-.12, .12]) I.flange.add(V(x, y, z + dz), QI, V(r + .1, r + .1, r + .1));
    box(I.dark, V(x, y + r + .25, z), V(.35, .4, .3)); cyl(I.pole, V(x, y + r + .45, z), V(x, y + r + .85, z), .03);
    I.wheel.add(V(x, y + r + .88, z), new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2), V(.32, .32, .32));
  }
  for (let z = RACK.z0; z <= RACK.z1; z += RACK.bay) for (let x = RACK.x0 + .5; x < RACK.x1 - .3; x += .9) for (const y of [RACK.t1, RACK.t2]) box(I.dark, V(x, y + .05, z), V(.18, .1, .3));

  // pumps on a plinth row beside the rack: base frame, pump casing, motor, suction and discharge lines up to the rack
  for (let k = 0; k < 6; k++) {
    const z = -40 + k * 4.2, x = 22.6;
    box(I.conc, V(x, .2, z), V(3.4, .4, 1.6)); box(I.dark, V(x, .5, z), V(3, .2, 1.1));
    cyl(I.grey, V(x - .7, .6, z), V(x + .3, .6, z), .38).pos; box(I.green, V(x + 1, .9, z), V(1.3, .8, .8));
    cyl(I.grey, V(x - 1, .9, z), V(x - 1, RACK.t1 + .2, z), .14); cyl(I.grey, V(x - 1, RACK.t1 + .2, z), V(RACK.x1 - .2, RACK.t1 + .2, z), .14);
    for (const y of [1.6, 3.5]) I.flange.add(V(x - 1, y, z), new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2), V(.22, .22, .22));
    I.wheel.add(V(x - 1.25, 2.4, z), new THREE.Quaternion().setFromAxisAngle(Z, Math.PI / 2), V(.25, .25, .25));
    ao(x, z, 4.5, 2.6);
  }

  // interconnecting lines: two column nozzles down to grade, along a sleeper and up into the rack
  for (const [a, h, col] of [[-.6, 10, 'jacket'], [.2, 15, 'grey'], [-.25, 21, 'blue']]) {
    const d = V(Math.cos(a), 0, Math.sin(a)), p0 = d.clone().multiplyScalar(COL.rj + .35).setY(h), p1 = d.clone().multiplyScalar(OR_ + 1.6).setY(h);
    const p2 = p1.clone().setY(1.1), p3 = V(RACK.x0 - .4, 1.1, p1.z), p4 = V(RACK.x0 - .4, RACK.t1 + .5, p1.z), p5 = V(RACK.x0 + 1.4, RACK.t1 + .5, p1.z);
    const r = col === 'jacket' ? .2 : .14; [[p0, p1], [p1, p2], [p2, p3], [p3, p4], [p4, p5]].forEach(([u, w]) => cyl(I[col], u, w, r));
    for (const p of [p1, p2, p3, p4]) I.flange.add(p, QI, V(r + .05, r + .05, r + .05));
    for (let y = 3; y < h; y += 4) box(I.steel, p1.clone().setY(y).addScaledVector(d, -.4), V(.12, .12, 1));
  }
  for (let x = 7.5; x < RACK.x0 - .6; x += 3) box(I.conc, V(x, .45, -1), V(.5, .9, 6));          // sleepers under the lines

  // cooling tower (induced draught cells) far left, with its plume
  { const x = -78, z = -40;
    for (let c = 0; c < 3; c++) { const cz = z + c * 13;
      box(I.conc, V(x, 6, cz), V(12, 12, 12)); I.white.add(V(x, 12, cz), QI, V(4.4, 3.2, 4.4)); I.flange.add(V(x, 15.2, cz), new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2), V(4.4, 4.4, 4.4)); }
    const plume = new THREE.MeshBasicMaterial({map: paint(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.clearRect(0, 0, w, h); g.fillStyle = gr; g.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false, fog: true});
    for (let c = 0; c < 3; c++) for (let k = 0; k < 4; k++) { const s = new THREE.Sprite(plume); s.position.set(x + k * 2.5, 19 + k * 5, z + c * 13 + k * 1.5); s.scale.setScalar(9 + k * 5); s.material.opacity = .55 - k * .1; scene.add(s); PLUME.push(s); }
    ao(x, z + 13, 18, 44);
  }

  // lighting masts, hydrants with monitors, cable trays, control room
  for (const [x, z] of [[30, 32], [-30, 30], [42, -6], [-36, -18], [8, -40]]) {
    cyl(I.pole, V(x, 0, z), V(x, 18, z), .14); box(I.dark, V(x, 18.4, z), V(1.6, .5, .5)); box(I.conc, V(x, .2, z), V(.9, .4, .9)); }
  for (const [x, z] of [[9, 18], [25, -2], [-12, 22], [33, -32], [-28, -4], [10, -24]]) {
    cyl(I.red, V(x, 0, z), V(x, .9, z), .1); cyl(I.red, V(x, .7, z), V(x + .25, .7, z), .06); cyl(I.red, V(x, .9, z), V(x, 1.4, z + .35), .05); }
  for (let z = -46; z <= 40; z += 2) { box(I.steel, V(RACK.x0 + 3, RACK.t1 - .55, z + 1), V(.8, .06, 2)); }                     // cable tray under the rack
  box(I.conc, V(-44, 3, 30), V(16, 6, 10)); box(I.white, V(-44, 6.2, 30), V(16.4, .4, 10.4));
  for (let k = 0; k < 5; k++) box(I.dark, V(-50 + k * 3, 3.5, 35.05), V(1.6, 1.4, .1));
  box(I.yel, V(-44, 1.2, 35.05), V(1.4, 2.4, .1));

  // shell-and-tube exchangers stacked in pairs on saddles, with channel heads, nozzles and bolted covers
  for (let k = 0; k < 4; k++) { const z = -12 - k * 4.4, x0 = 40, x1 = 47;
    for (const y of [1.4, 3.1]) { cyl(I.white, V(x0, y, z), V(x1, y, z), .7); cyl(I.grey, V(x1, y, z), V(x1 + .9, y, z), .74);
      I.flange.add(V(x1 + .02, y, z), new THREE.Quaternion().setFromAxisAngle(Y, Math.PI / 2), V(.82, .82, .82)); I.flange.add(V(x1 + .92, y, z), new THREE.Quaternion().setFromAxisAngle(Y, Math.PI / 2), V(.82, .82, .82));
      for (const nx of [x0 + 1.2, x1 - 1.2]) cyl(I.grey, V(nx, y + .65, z), V(nx, y + 1, z), .14); }
    for (const sx of [x0 + 1, x1 - 1]) box(I.conc, V(sx, .4, z), V(.5, .8, 1.6));
    cyl(I.grey, V(x0 + 1.2, 4.1, z), V(x0 + 1.2, RACK.t1 + .2, z), .12); }
  // pipe bridge over the plant road, with its pipes
  for (const x of [-4, 4]) for (const z of [24.5, 35.5]) box(I.steel, V(x, 3.4, z), V(.3, 6.8, .3));
  for (const z of [24.5, 35.5]) box(I.steel, V(0, 6.8, z), V(8.4, .3, .3));
  for (const [y, r, m] of [[7.1, .25, 'grey'], [7.1, .18, 'blue'], [7.1, .3, 'jacket']]) { const x = m === 'grey' ? -2.6 : m === 'blue' ? -1.6 : -.2; cyl(I[m], V(x, y + r, 18), V(x, y + r, 42), r); }
  // fire-water ring main on low sleepers along the roads, with hydrant risers
  cyl(I.red, V(-60, .45, 25.5), V(60, .45, 25.5), .2); for (let x = -58; x <= 58; x += 6) box(I.conc, V(x, .15, 25.5), V(.4, .3, .9));
  for (let x = -50; x <= 50; x += 20) { cyl(I.red, V(x, .45, 25.5), V(x, 1.2, 25.5), .1); I.wheel.add(V(x, 1.25, 25.5), new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2), V(.2, .2, .2)); }
  // instrument junction boxes and cable risers on the rack columns
  for (let z = RACK.z0; z <= RACK.z1; z += RACK.bay * 2) { box(I.white, V(RACK.x1 + .32, 1.6, z), V(.2, .6, .5)); box(I.steel, V(RACK.x1 + .28, RACK.t1 / 2, z + .3), V(.08, RACK.t1, .3)); }
  // stair tower up to the rack walkway, and the walkway along its top
  for (const dx of [-1, 1]) for (const dz of [-1.2, 1.2]) box(I.steel, V(RACK.x1 + 2.2 + dx, RACK.t2 / 2, -44 + dz), V(.18, RACK.t2, .18));
  for (let y = 1.5; y < RACK.t2; y += 1.5) box(I.yel, V(RACK.x1 + 2.2, y, -44), V(2, .06, 2.4));
  for (let z = RACK.z0; z < RACK.z1; z += 2) box(I.yel, V(RACK.x1 + .55, RACK.t2 + .02, z + 1), V(.8, .05, 2));
  for (const y of [.55, 1.1]) cyl(I.yrail, V(RACK.x1 + .95, RACK.t2 + y, RACK.z0), V(RACK.x1 + .95, RACK.t2 + y, RACK.z1), .02);
  // electrical substation with transformers behind a fence
  box(I.conc, V(-44, 2.5, 48), V(14, 5, 8)); box(I.white, V(-44, 5.1, 48), V(14.4, .3, 8.4));
  for (let k = 0; k < 3; k++) { const x = -49 + k * 5; box(I.green, V(x, 1.3, 55), V(2.2, 2.2, 1.8)); for (let f = 0; f < 6; f++) box(I.dark, V(x - 1 + f * .4, 1.3, 56), V(.06, 1.8, .4));
    for (const dx of [-.6, 0, .6]) cyl(I.white, V(x + dx, 2.4, 55), V(x + dx, 3, 55), .07); }
  for (let x = -54; x <= -34; x += 2.5) cyl(I.pole, V(x, 0, 59), V(x, 2.2, 59), .03); cyl(I.pole, V(-54, 2.2, 59), V(-34, 2.2, 59), .02);
  // vehicles: a tanker truck and two service pickups on the plant road
  for (const [x, z, tanker] of [[-24, 28.5, true], [34, 29, false], [-6, 31.5, false]]) {
    box(I.white, V(x + (tanker ? 4.2 : 1.6), 1.3, z), V(2.2, 1.8, 2.3)); box(I.dark, V(x + (tanker ? 4.2 : 1.6) + 1.1, 1.6, z), V(.05, .8, 2));
    if (tanker) { cyl(I.white, V(x - 4, 1.9, z), V(x + 2.9, 1.9, z), 1.15); box(I.dark, V(x - .5, .7, z), V(8, .3, 1.8)); }
    else box(I.white, V(x - .7, .95, z), V(2.6, .7, 2.1));
    for (const wx of tanker ? [x - 3, x - 1.8, x + 4.6] : [x - 1.2, x + 1.7]) for (const s of [-1, 1]) cyl(I.pole, V(wx, .45, z + s * 1.1), V(wx, .45, z + s * 1.25), .45);
  }
  // --- more petrochemical detail, still in the same instanced sets (no new draw calls)
  // twin reactors on skirts, with platforms at three levels, caged ladders, top relief valves and outlet lines
  for (const [x, z, r, h] of [[30, -60, 2.2, 22], [37, -62, 2.2, 22]]) {
    cyl(I.jacket, V(x, 3, z), V(x, h, z), r); cyl(I.grey, V(x, 0, z), V(x, 3, z), r * .95);
    I.sph.add(V(x, h, z), QI, V(r, r * .5, r));
    for (const y of [8, 14, h - 1]) { const pts = []; for (let a = 0; a <= Math.PI * 2 + .01; a += Math.PI / 10) pts.push(V(x + Math.cos(a) * (r + .9), 0, z + Math.sin(a) * (r + .9)));
      handrail(I.yrail, pts, y, true); box(I.yel, V(x, y - .05, z + r + .45), V(2.4, .06, .9)); }
    const lx = x - r - .45; cyl(I.yrail, V(lx, 1, z - .25), V(lx, h - 1, z - .25), .025); cyl(I.yrail, V(lx, 1, z + .25), V(lx, h - 1, z + .25), .025);
    for (let y = 3; y < h - 1; y += .9) I.flange.add(V(lx - .35, y, z), new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2), V(.45, .45, .45));   // ladder cage hoops
    cyl(I.grey, V(x, h + r * .5, z), V(x, h + r * .5 + 1.2, z), .15); I.wheel.add(V(x, h + r * .5 + 1.25, z), new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2), V(.22, .22, .22));
    cyl(I.grey, V(x + r, 4, z), V(RACK.x0 + 6, 4, z), .22); cyl(I.grey, V(RACK.x0 + 6, 4, z), V(RACK.x0 + 6, RACK.t1 + .3, z), .22);
    ao(x, z, r * 4, r * 4);
  }
  // caged ladders and relief valves on the LPG spheres
  for (const [x, z, r] of [[52, -38, 7], [70, -30, 6.2], [60, -56, 7]]) { const cy = r + 2.2;
    for (const vx of [-.6, .6]) { cyl(I.grey, V(x + vx, cy + r, z), V(x + vx, cy + r + 1, z), .14); I.flange.add(V(x + vx, cy + r + 1, z), QI, V(.2, .2, .2)); }
    cyl(I.grey, V(x, cy + r + 1, z), V(x, cy + r + 2.4, z), .08); }
  // bund wall round the sphere area
  for (const [a, b] of [[V(42, 0, -66), V(80, 0, -66)], [V(80, 0, -66), V(80, 0, -20)], [V(80, 0, -20), V(42, 0, -20)], [V(42, 0, -20), V(42, 0, -66)]]) {
    const c = a.clone().lerp(b, .5), len = a.distanceTo(b), alongX = Math.abs(a.x - b.x) > 1; box(I.conc, c.setY(.45), alongX ? V(len, .9, .3) : V(.3, .9, len)); }
  // expansion loops on the rack's top tier
  for (const z of [-24, 0, 20]) { const x = RACK.x0 + .85, y = RACK.t2 + .4;
    cyl(I.grey, V(x, y, z - 1.5), V(x, y + 3, z - 1.5), .25); cyl(I.grey, V(x, y + 3, z - 1.5), V(x, y + 3, z + 1.5), .25); cyl(I.grey, V(x, y + 3, z + 1.5), V(x, y, z + 1.5), .25); }
  // knock-out drums and vertical separators beside the pumps
  for (const [x, z, r, h] of [[18, -44, 1.1, 6], [18, -36, .9, 5], [18, -28, 1.1, 6]]) {
    cyl(I.white, V(x, 1, z), V(x, h, z), r); I.sph.add(V(x, h, z), QI, V(r, r * .5, r)); box(I.conc, V(x, .5, z), V(r * 2.4, 1, r * 2.4));
    cyl(I.grey, V(x, h + r * .5, z), V(x, RACK.t2 + .4, z), .1); cyl(I.grey, V(x, RACK.t2 + .4, z), V(RACK.x0, RACK.t2 + .4, z), .1); }
  // safety showers (green) and wind socks on masts
  for (const [x, z] of [[24, -48], [44, -24], [12, 10]]) { cyl(I.pole, V(x, 0, z), V(x, 2.4, z), .05); box(I.green, V(x, 2.45, z + .2), V(.5, .08, .5)); box(I.green, V(x, 1.2, z + .25), V(.4, .04, .3)); }
  for (const [x, z] of [[50, -14], [-20, -30]]) { cyl(I.pole, V(x, 0, z), V(x, 12, z), .06); cyl(I.red, V(x, 11.6, z), V(x + 1.6, 11.4, z), .22); }
  Object.values(I).forEach(Ii => Ii.build(scene));
}
{ /* the rest of the complex: whole process units laid out on plots along a road grid, each built from its real parts.
     Crude and vacuum distillation with columns, platforms, structures and air coolers; tank farms with floating
     roofs, wind girders, stairs and bunds; LPG sphere parks; cracking furnaces with stacks; cooling towers; flares;
     substations, control rooms and warehouses; and the long pipe racks that tie the units together. */
  const BOXB = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), DOME = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2); const CYLF = new THREE.CylinderGeometry(1, 1, 1, 10, 1).translate(0, .5, 0);
  const F = {
    col: new CInst(CYLF, M.jacket, false), colW: new CInst(CYLF, M.white, false), tank: new CInst(CYLF, M.tank, false), dome: new CInst(DOME, M.jacket, false),
    domeW: new CInst(DOME, M.tank, false), sph: new CInst(new THREE.SphereGeometry(1, 14, 9), M.tank, false), steel: new CInst(BOXB, M.rackSteel, false),
    yel: new CInst(BOXB, M.yellow, false, true), dark: new CInst(BOXB, M.dark, false, true), conc: new CInst(BOXB, M.concrete, false), wall: new CInst(BOXB, M.white, false),
    refr: new CInst(BOXB, M.refractory, false), stack: new CInst(CYLF, M.refractory, false), red: new CInst(CYLF, M.red, false, true), wht: new CInst(CYLF, M.white, false, true),
    pipe: new CInst(CYL6, M.pipeGrey, false, true), pipeB: new CInst(CYL6, M.pipeBlue, false, true), pipeY: new CInst(CYL6, M.pipeYellow, false, true), pipeG: new CInst(CYL6, M.pipeGreen, false, true),
    ring: new CInst(new THREE.TorusGeometry(1, .04, 3, 14).rotateX(Math.PI / 2), M.yellow, true), green: new CInst(BOXB, M.pipeGreen, false, true), road: new CInst(BOXB, painted(0x55534f, .95, .05), false), plat: new CInst(CYLF, M.dark, true),
  };
  const PIPES = [F.pipe, F.pipe, F.pipeB, F.pipeY, F.pipeG];
  // a unit's local frame: origin, turn about Y
  const U = (ox, oz, ang) => { const q = new THREE.Quaternion().setFromAxisAngle(Y, ang), c = Math.cos(ang), s = Math.sin(ang);
    const p = (x, y, z) => V(ox + x * c + z * s, y, oz - x * s + z * c);
    return {q, p,
      box: (I, x, y, z, w, h, d) => I.add(p(x, y, z), q, V(w, h, d)),
      cyl: (I, x, y, z, r, h) => I.add(p(x, y, z), QI, V(r, h, r)),
      line: (I, a, b, r) => tube(I, p(...a), p(...b), r)}; };
  const column = (u, x, z, r, h, sk = true) => {
    u.cyl(F.col, x, sk ? 3 : 0, z, r, h - (sk ? 3 : 0)); if (sk) u.cyl(F.stack, x, 0, z, r * .96, 3); u.cyl(F.dome, x, h, z, r).scale.y = r * .5;
    for (let y = 8; y < h - 1; y += R(5, 8)) { u.cyl(F.plat, x, y, z, r + 1.1, .12); F.ring.add(u.p(x, y + 1.1, z), QI, V(r + 1.1, 1, r + 1.1)); }
    u.line(F.yel, [x - r - .5, 0, z], [x - r - .5, h, z], .06);                                   // caged ladder
    u.cyl(F.pipe, x, h + r * .5, z, .25, 2.5);                                                   // overhead vapour line, up
    u.line(F.pipe, [x, h + r * .5 + 2.5, z], [x + r + 4, h + r * .5 + 2.5, z], .25); u.line(F.pipe, [x + r + 4, h + r * .5 + 2.5, z], [x + r + 4, 12, z], .25);
  };
  const structure = (u, x, z, w, d, lv, hl = 6) => {                                             // open steel structure, grated floors
    for (let i = 0; i <= w; i += 6) for (let j = 0; j <= d; j += 6) u.box(F.steel, x + i, 0, z + j, .45, lv * hl, .45);
    for (let k = 1; k <= lv; k++) { u.box(F.dark, x + w / 2, k * hl - .25, z + d / 2, w + .5, .25, d + .5); u.box(F.yel, x + w / 2, k * hl + 1, z - .1, w, .06, .06); u.box(F.yel, x + w / 2, k * hl + 1, z + d + .1, w, .06, .06);
      for (let j = 0; j < 4; j++) u.box(F.colW, x + R(1, w - 2), k * hl, z + R(1, d - 2), R(1.5, 3), R(1.5, 3), R(1.5, 3)); }   // vessels and exchangers on the floors
    for (let i = 0; i < w; i += 6) u.line(F.steel, [x + i, 0, z], [x + i + 6, hl, z], .14);    // bracing
  };
  const aircooler = (u, x, y, z, len) => { for (let i = 0; i < len; i += 6) { u.box(F.dark, x + i + 3, y, z, 6, 1.2, 10); for (const dz of [-2.5, 2.5]) F.ring.add(u.p(x + i + 3, y + 1.3, z + dz), QI, V(2.2, 1, 2.2)); u.box(F.steel, x + i, 0, z - 5, .35, y, .35); u.box(F.steel, x + i, 0, z + 5, .35, y, .35); } };
  const rack = (u, x0, z0, x1, tiers = 2, w = 7) => {                                            // pipe rack along local x
    for (let x = x0; x <= x1; x += 6) { u.box(F.steel, x, 0, z0 - w / 2, .4, tiers * 4 + 1, .4); u.box(F.steel, x, 0, z0 + w / 2, .4, tiers * 4 + 1, .4);
      for (let t = 1; t <= tiers; t++) u.box(F.steel, x, t * 4, z0, .35, .35, w + .4); }
    for (let t = 1; t <= tiers; t++) for (let k = 0; k < 6; k++) { const r = R(.12, .45), zz = z0 - w / 2 + .6 + k * (w - 1.2) / 5; u.line(PIPES[k % 5], [x0, t * 4 + .35 + r, zz], [x1, t * 4 + .35 + r, zz], r); }
  };
  const tankFarm = (u, n, r, h) => { const cols = Math.ceil(Math.sqrt(n)), sp = r * 2 + 18;
    for (let k = 0; k < n; k++) { const x = (k % cols) * sp, z = Math.floor(k / cols) * sp, rr = r * R(.8, 1.1), hh = h * R(.85, 1.1);
      u.cyl(F.conc, x, 0, z, rr + .8, .5); u.cyl(F.tank, x, .5, z, rr, hh); u.cyl(F.wht, x, .5 + hh - 1.3, z, rr + .35, .25);   // shell, wind girder
      if (rnd() < .5) u.cyl(F.domeW, x, .5 + hh, z, rr).scale.y = rr * .18; else u.cyl(F.dark, x, .5 + hh - .8, z, rr - .3, .3);      // fixed cone roof or floating roof
      for (let s = 0; s < 14; s++) { const a = s * .11; u.box(F.yel, x + Math.cos(a) * (rr + .7), .6 + s * hh / 14, z + Math.sin(a) * (rr + .7), .9, .08, .5); }   // stair round the shell
      for (const [dx, dz, w, d] of [[0, -sp / 2, sp, .4], [0, sp / 2, sp, .4], [-sp / 2, 0, .4, sp], [sp / 2, 0, .4, sp]]) u.box(F.conc, x + dx, 0, z + dz, w, 1.1, d);   // bund
      u.line(F.pipe, [x + rr, 1.2, z], [x + sp / 2, 1.2, z], .3); }
  };
  const spheres = (u, n) => { for (let k = 0; k < n; k++) { const x = k * 22, r = R(6, 8), cy = r + 2.4; u.cyl(F.sph, x, cy, 0, r).scale.y = r;
    for (let l = 0; l < 8; l++) { const a = l / 8 * Math.PI * 2; u.box(F.wht, x + Math.cos(a) * r * .92, 0, Math.sin(a) * r * .92, .6, cy, .6); }
    F.ring.add(u.p(x, cy + r * .82, 0), QI, V(r * .55, 1, r * .55)); u.line(F.yel, [x + r + 1, 0, 0], [x + r * .3, cy + r, 0], .08); } };
  const furnace = (u, x, z, n) => { for (let k = 0; k < n; k++) { const zz = z + k * 14;
    u.box(F.refr, x, 0, zz, 16, 18, 9); u.box(F.dark, x, 18, zz, 16.4, .5, 9.4); u.box(F.refr, x, 18.5, zz, 6, 6, 5);
    for (let i = -7; i <= 7; i += 1.75) u.box(F.dark, x + i, 0, zz + 4.6, .25, 18, .25);
    u.cyl(F.stack, x, 24, zz, 1.4, 38); for (let b = 0; b < 3; b++) u.cyl(b % 2 ? F.wht : F.red, x, 56 + b * 2, zz, 1.45, 2);
    u.box(F.yel, x, 9, zz - 5, 16, .1, 1.4); u.box(F.yel, x, 16, zz - 5, 16, .1, 1.4); } };
  const building = (u, x, z, w, d, h, roofCol = F.wall) => { u.box(F.wall, x, 0, z, w, h, d); u.box(roofCol, x, h, z, w + .4, .4, d + .4);
    for (let i = -w / 2 + 2; i < w / 2 - 1; i += 3) u.box(F.dark, x + i, h * .45, z + d / 2 + .02, 1.6, h * .3, .1);
    for (let i = -w / 2 + 3; i < w / 2; i += 6) u.box(F.steel, x + i, h + .4, z, 1.5, 1, 1.5); };              // windows, roof units
  const coolingTower = (u, x, z, n) => { for (let c = 0; c < n; c++) { u.box(F.conc, x + c * 13, 0, z, 12.5, 11, 12.5); u.cyl(F.wht, x + c * 13, 11, z, 4.4, 3.4);
    for (let i = -5; i < 6; i += 1.2) u.box(F.dark, x + c * 13 + i, 1, z + 6.3, .6, 4, .1); } };
  const flare = (u, x, z) => { u.cyl(F.stack, x, 0, z, .9, 70); for (let b = 0; b < 3; b++) u.cyl(b % 2 ? F.wht : F.red, x, 64 + b * 2, z, .95, 2);
    for (let a = 0; a < 3; a++) { const an = a * 2.1; u.line(F.pipe, [x + Math.cos(an) * 24, 0, z + Math.sin(an) * 24], [x, 50, z], .05); } };
  const substation = (u, x, z) => { u.box(F.conc, x, 0, z, 26, .3, 18); for (let k = 0; k < 4; k++) { u.box(F.green, x - 9 + k * 6, .3, z, 3.2, 3, 2.6); for (let f = 0; f < 6; f++) u.box(F.dark, x - 10.2 + k * 6 + f * .5, .6, z + 1.5, .08, 2.2, .5); }
    for (let k = 0; k < 6; k++) { u.box(F.steel, x - 12 + k * 5, 0, z - 7, .3, 10, .3); u.box(F.steel, x - 12 + k * 5, 10, z - 7, .3, .3, 6); } };

  // plots on a grid of plant roads; the scaffold's own unit sits in the middle and the camera's road stays clear
  const plots = [], G = 115;
  for (let gx = -7; gx <= 7; gx++) for (let gz = -7; gz <= 7; gz++) {
    const cx = gx * G + R(-6, 6), cz = gz * G + R(-6, 6), r = Math.hypot(cx, cz);
    if (r < 118 || r > 820) continue;
    if (cz > 40 && Math.abs(Math.atan2(cx - 60, cz - 70)) < .55 && r < 420) continue;              // behind the opening camera
    if (Math.hypot(cx - 58, cz - 72) < 100) continue;                                               // and nothing standing at its elbow
    plots.push([cx, cz, r]);
  }
  for (let gx = -8; gx <= 7; gx++) { const c = gx * G + G / 2; if (Math.abs(c) < 100) continue;              // the near roads are the plant's own
    for (const s of [-1, 1]) { F.road.add(V(c, .02, s * 475), QI, V(9, .05, 720)); F.road.add(V(s * 475, .02, c), QI, V(720, .05, 9));
      for (let t = 120; t < 840; t += 32) { const k = s * t; F.pipe.add(V(c + 5.5, 0, k), QI, V(.12, 11, .12)); F.dark.add(V(c + 4.8, 11, k), QI, V(1.6, .3, .4)); } } }   // road lighting
  const cap = small ? 60 : 220; let n = 0;
  const pad = painted(0xc4bdb2, .95, .05); F.pad = new CInst(BOXB, pad, false);
  for (const [cx, cz, r] of plots) { if (n++ >= cap) break;
    F.pad.add(V(cx, -.05, cz), QI, V(G - 14, .1, G - 14));                                         // each unit on its own paved plot, kerbed
    for (const [dx, dz, w, d] of [[0, -(G - 14) / 2, G - 14, .3], [0, (G - 14) / 2, G - 14, .3], [-(G - 14) / 2, 0, .3, G - 14], [(G - 14) / 2, 0, .3, G - 14]]) F.conc.add(V(cx + dx, 0, cz + dz), QI, V(w, .35, d));
    const u = U(cx - 45, cz - 40, (Math.round(R(0, 3)) * Math.PI) / 2), kind = rnd(), detail = r < 450;
    // the plot's second, smaller occupant in the corner the main unit leaves
    { const u2 = U(cx + 22, cz + 22, (Math.round(R(0, 3)) * Math.PI) / 2), k2 = rnd();
      if (k2 < .3) building(u2, 0, 0, 18, 12, 6); else if (k2 < .55) substation(u2, 0, 0); else if (k2 < .75) { u2.cyl(F.tank, 0, 0, 0, 7, 10); u2.cyl(F.domeW, 0, 10, 0, 7).scale.y = 1.4; u2.cyl(F.tank, 18, 0, 0, 5, 8); }
      else { for (let k = 0; k < 4; k++) { u2.line(F.wht, [k * 4, 2, 0], [k * 4 + .01, 2, 12], 1.2); u2.box(F.conc, k * 4, 0, 2, .6, 1, 1.4); u2.box(F.conc, k * 4, 0, 10, .6, 1, 1.4); } } }
    if (kind < .26) {                                                                           // distillation unit
      structure(u, 30, 10, 24, 18, 4); for (let c = 0; c < (detail ? 4 : 2); c++) column(u, 6 + c * 7, 8 + (c % 2) * 9, R(1.6, 3.4), R(30, 62));
      rack(u, 0, 40, 90, 3); aircooler(u, 10, 13, 40, 60); u.box(F.wall, 70, 0, 12, 14, 7, 10);
      if (detail) furnace(u, 70, 55, 1);
    } else if (kind < .46) tankFarm(u, detail ? 9 : 6, R(10, 16), R(11, 16));
    else if (kind < .58) { spheres(u, 4); rack(u, -5, 18, 80, 2, 5); }
    else if (kind < .68) { furnace(u, 20, 10, 3); rack(u, 0, 52, 90, 2); structure(u, 50, 10, 24, 30, 3); }
    else if (kind < .76) { coolingTower(u, 10, 20, 5); u.line(F.pipeG, [5, 1, 35], [80, 1, 35], .9); }
    else if (kind < .84) { building(u, 30, 20, 40, 24, 9); building(u, 70, 50, 22, 14, 5); substation(u, 30, 60); }
    else if (kind < .92) { structure(u, 10, 10, 30, 24, 5); column(u, 60, 20, 2.4, 48); column(u, 68, 20, 1.8, 36); rack(u, 0, 50, 90, 2); }
    else if (r > 480) { flare(u, 40, 40); building(u, 10, 10, 14, 10, 4); }                       // flares only far out, as in a real plant
    else { building(u, 30, 20, 40, 24, 9); substation(u, 30, 60); }
  }
  /* the ring between the scaffold's own unit and the outer plots: laydown yards, site cabins, containers, parking,
     small vessels and pipe stacks, so no bare ground is left around the unit. Each piece keeps clear of what the
     near plant already has and of the camera's road. */
  const busy = [[-30, 30, -50, 45], [8, 26, -50, 44], [40, 84, -70, -16], [26, 50, -66, -8], [-66, -26, -62, -22], [-24, 8, -94, -62], [-75, -48, -6, 18], [-70, -22, -66, -18], [-30, 14, -100, -56], [-80, -44, -12, 24],
    [-32, -16, 6, 22], [-86, -70, -48, 0], [-54, -32, 24, 62], [-6, 6, 16, 44], [-900, 900, 24, 36], [-36, -24, -900, 900]];
  const free = (x, z, rr) => !busy.some(([x0, x1, z0, z1]) => x > x0 - rr && x < x1 + rr && z > z0 - rr && z < z1 + rr)
    && segDist(x, z, 58, 72, 8, 4) > rr + 30 && Math.hypot(x - 58, z - 72) > rr + 55;   // keep the opening view down the road clear
  function segDist(px, pz, ax, az, bx, bz){ const vx = bx - ax, vz = bz - az, t = clamp01(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz)); return Math.hypot(px - ax - t * vx, pz - az - t * vz); }
  /* shipping containers: corrugated side walls, door bars, rust at the seams, faded paint */
  const contTex = paint(512, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, 0, 5, h); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x + 8, 0, 3, h); }
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 6, w, 6); g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
    blotches(g, w, h, 40, 4, 22, 'rgba(110,60,30,.22)', 'rgba(230,230,220,.12)'); grain(g, w, h, 14); });
  const CONT = [0x3e5a72, 0x8a4a3a, 0x4d6650, 0x9a8456, 0x8a8a86].map(c => new CInst(BOXB, std({color: c, map: contTex, roughness: .75, metalness: .25, envMapIntensity: .5}), true)); CONT.forEach((I, k) => F['cont' + k] = I);
  const yard = {
    laydown: u => { for (let r = 0; r < 4; r++) for (let k = 0; k < 6 - r; k++) u.line(PIPES[r % 5], [0, .35 + r * .62 + (k % 2) * .1, k * .65 + r * .32], [12, .35 + r * .62, k * .65 + r * .32], .3);   // pipe stack on sleepers
      for (const x of [1, 6, 11]) u.box(F.conc, x, 0, 2, .3, .3, 5);
      for (let k = 0; k < 6; k++) u.box(F.steel, 16 + (k % 3) * 2.2, 0, (k / 3 | 0) * 2.5, 1.6, R(.6, 1.4), 1.8); },           // spools and fittings on pallets
    cabins: u => { for (let k = 0; k < 4; k++) { u.box(F.wall, k * 7, 0, 0, 6, 2.6, 2.4); u.box(F.dark, k * 7, 2.6, 0, 6.2, .15, 2.6); u.box(F.dark, k * 7 - 1.5, .9, 1.22, 1, 1, .05); u.box(F.yel, k * 7 + 1.8, 0, 1.25, .9, 2, .05); }
      u.box(F.wall, 6, 0, 8, 12, 2.6, 2.4); u.box(F.green, 18, 0, 8, 1.2, 2.2, 1.2); },                                          // site offices, a toilet block
    containers: u => { for (let k = 0; k < 8; k++) { const stackH = k % 3 === 0 ? 2 : 1; for (let s = 0; s < stackH; s++) u.box(CONT[(k + s * 2) % 5], (k % 4) * 6.4, s * 2.6, (k / 4 | 0) * 2.8, 6.06, 2.59, 2.44); } },
    parking: u => { u.box(F.road, 10, .01, 6, 24, .04, 14); for (let k = 0; k < 6; k++) { const x = k * 3.6 + 1, c = CONT[k % 5]; u.box(c, x, .35, 2, 1.8, .9, 4.4); u.box(F.dark, x, 1.25, 2.3, 1.6, .6, 2.2); }
      u.box(F.wht, 6, .4, 10, 2.4, 2.4, 6); u.box(F.wht, 6, .4, 14, 2.4, 2.6, 2.2); },                                                // pickups, a service truck
    vessels: u => { for (let k = 0; k < 3; k++) { u.line(F.wht, [0, 2, k * 5], [9, 2, k * 5], 1.4); u.box(F.conc, 1.5, 0, k * 5, .6, 1, 2.6); u.box(F.conc, 7.5, 0, k * 5, .6, 1, 2.6); u.cyl(F.pipe, 3, 3.4, k * 5, .15, 1.2); }
      u.cyl(F.col, 14, 0, 4, 1.4, 12); u.cyl(F.dome, 14, 12, 4, 1.4).scale.y = .7; u.line(F.pipe, [14, 11, 4], [14, 11, -3], .15); },
    pumps: u => { u.box(F.conc, 6, 0, 2, 14, .3, 5); for (let k = 0; k < 4; k++) { u.line(F.pipe, [k * 3.4 + 1, .8, 1.5], [k * 3.4 + 2.2, .8, 1.5], .35); u.box(F.green, k * 3.4 + 2.8, .4, 1.5, 1.2, .8, .8);
      u.cyl(F.pipe, k * 3.4 + 1, .8, 1.5, .12, 5); } rack(u, -2, 7, 16, 1, 4); },
  };
  const kinds = Object.values(yard);
  plots.slice(0, cap).forEach(([cx, cz]) => busy.push([cx - G / 2 + 6, cx + G / 2 - 6, cz - G / 2 + 6, cz + G / 2 - 6]));
  for (const S of [40, 26]) for (let k = 0; k < 1500; k++) {                                       // big yards first, then small ones in what is left
    const a = R(-Math.PI, Math.PI), r = R(34, 230), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!free(x, z, S / 2)) continue; busy.push([x - S / 2, x + S / 2, z - S / 2, z + S / 2]);
    F.pad.add(V(x, -.04, z), QI, V(S - 1, .1, S - 1));
    const sub = S > 30 ? [[-14, -14], [4, -14], [-14, 4], [4, 4]] : [[-8, -6]];
    for (const [dx, dz] of sub) kinds[(rnd() * kinds.length) | 0](U(x + dx, z + dz, (Math.round(R(0, 3)) * Math.PI) / 2)); }
  // a few long inter-unit racks crossing the complex along the roads
  for (const z of [-3, 2, 4]) { const u = U(-700, z * G + G / 2 + 9, 0); rack(u, 0, 0, 1400, 2, 6); }        // beside the roads
  for (const x of [-4, 3]) { const u = U(x * G + G / 2 + 9, 700, Math.PI / 2); rack(u, 0, 0, 1400, 2, 6); }
  Object.values(F).forEach(I => I.build(scene));
}

await breathe();
/* ======================================================================= truck crane bringing up tubes */
const crane = {};
{
  const x = -11, z = 15, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = .35; scene.add(g);
  mesh(boxW(13, 1.2, 2.6), M.crane, 0, 1.6, 0, g); mesh(boxW(2.4, 2, 2.5), M.crane, 6.2, 2.6, 0, g); mesh(new THREE.BoxGeometry(.05, .9, 2), M.glass, 7.43, 3, 0, g);
  for (const wx of [-4.6, -3.2, 2, 3.4, 5.6]) for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.55, .55, .5, 20).rotateX(Math.PI / 2), M.rubber, wx, .55, s * 1.1, g);
  for (const ox of [-5.4, 4.2]) for (const s of [-1, 1]) { mesh(boxW(.3, .3, 3.6), M.crane, ox, 1, s * 2.6, g); mesh(boxW(.7, .12, .7), M.dark, ox, .1, s * 4.3, g); mesh(boxW(.18, 1, .18), M.dark, ox, .6, s * 4.3, g); }
  const turret = new THREE.Group(); turret.position.set(-2.5, 2.2, 0); g.add(turret);
  mesh(boxW(4.5, 1.4, 2.6), M.crane, -.8, .7, 0, turret); mesh(boxW(1.4, 1.6, 2.4), M.dark, -3.2, .8, 0, turret);
  const boom = new THREE.Group(); boom.position.set(.6, 1.4, 0); turret.add(boom);
  const L = 58, secs = 5; for (let i = 0; i < secs; i++) { const w = 1.3 - i * .17, l = L / secs + 1; mesh(boxW(l, w, w * .85), M.crane, i * (L / secs) + l / 2, 0, 0, boom); }
  // the crane in its working detail: carrier deck plates, cab windows and mirrors, steps, hydraulic outrigger jacks on
  // timber mats, the luffing ram under the boom, telescopic section collars and the sheave head, operator cab on the turret
  for (let i = -6; i < 5; i += 1.6) mesh(boxW(1.5, .04, 2.5), M.grating, i + .8, 2.22, 0, g);                                          // deck plates
  mesh(new THREE.BoxGeometry(2.3, .7, .04), M.glass, 6.2, 3.1, 1.26, g); mesh(new THREE.BoxGeometry(2.3, .7, .04), M.glass, 6.2, 3.1, -1.26, g);   // cab side windows
  for (const s of [-1, 1]) { mesh(boxW(.08, .35, .25), M.dark, 7.45, 3.2, s * 1.45, g); mesh(boxW(.6, .06, .5), M.grating, 5.4, .9, s * 1.35, g); }   // mirrors, steps
  mesh(boxW(.2, .25, 2.6), M.dark, 7.42, 1.5, 0, g); mesh(boxW(.1, .3, 2.2), M.white, 7.45, 1.9, 0, g);                              // bumper, grille
  for (const ox of [-5.4, 4.2]) for (const s of [-1, 1]) { mesh(new THREE.CylinderGeometry(.13, .13, .9, 12), M.steel, ox, .55, s * 4.3, g); mesh(boxW(1.2, .15, 1.2), M.wood, ox, .02, s * 4.3, g); }   // jacks, mats
  mesh(boxW(1.9, 2, 1.7), M.crane, -.5, 2.4, -1.65, turret); mesh(new THREE.BoxGeometry(1.6, 1.1, .04), M.glass, -.4, 2.6, -2.51, turret); mesh(new THREE.BoxGeometry(.04, 1.1, 1.3), M.glass, .46, 2.6, -1.65, turret);   // operator cab
  { const ram = new THREE.Group(); ram.position.set(-.4, .9, 0); ram.rotation.z = boom.rotation.z || Math.acos(14 / L) + .12; turret.add(ram);
    mesh(new THREE.CylinderGeometry(.22, .22, 4.6, 16).rotateZ(-Math.PI / 2).translate(2.3, 0, 0), M.dark, 0, 0, 0, ram); mesh(new THREE.CylinderGeometry(.12, .12, 3.4, 12).rotateZ(-Math.PI / 2).translate(6.2, 0, 0), M.steel, 0, 0, 0, ram); }   // luffing ram
  for (let i = 1; i < secs; i++) { const w = 1.3 - (i - 1) * .17; mesh(boxW(.35, w + .12, w * .85 + .12), M.dark, i * (L / secs) + .2, 0, 0, boom); }                  // section collars
  mesh(boxW(1.2, .9, .7), M.dark, L + .1, 0, 0, boom); mesh(new THREE.CylinderGeometry(.42, .42, .3, 18).rotateX(Math.PI / 2), M.steel, L + .45, -.15, 0, boom);       // sheave head
  boom.rotation.z = Math.acos(14 / L);          // tip 14 m out from the turret, over the scaffold's south-west corner
  turret.rotation.y = .6;
  const tip = new THREE.Object3D(); tip.position.set(L + .5, 0, 0); boom.add(tip);
  const rope = mesh(new THREE.CylinderGeometry(.018, .018, 1, 5).translate(0, -.5, 0), M.rope, 0, 0, 0, scene, false);
  rope.userData.st = false;
  const hook = new THREE.Group(); hook.userData.dyn = true; scene.add(hook); mesh(new THREE.BoxGeometry(.5, .8, .4), M.crane, 0, 0, 0, hook);
  const bundle = new THREE.Group(); bundle.position.y = -2.4; hook.add(bundle);
  for (const s of [-1, 1]) { const d = V(s * 2.2, -1.9, 0); const m = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, d.length(), 5).translate(0, d.length() / 2, 0), M.rope); m.position.set(0, 1.9, 0); m.quaternion.copy(qFrom(Y, d)); bundle.add(m); }
  const tb = new Inst(CYL, M.steel); for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI * 2, rr = i ? .055 : 0; tube(tb, V(-3, Math.sin(a) * rr, Math.cos(a) * rr), V(3, Math.sin(a) * rr, Math.cos(a) * rr), TR); }
  tb.build(bundle);
  Object.assign(crane, {tip, rope, hook, bundle, ph: 1.3});
  ao(x, z, 16, 9);
}

await breathe();
/* ======================================================================= the real parts, in their places */
const real = {}, clones = [], SWAP = {list: [], make: null, sets: {}, far: {}}, PIN_SLEEVE = {o: null};
const callouts = {};      // stop index -> [{obj, t, d, img}]
const anchorAt = pos => { const o = new THREE.Object3D(); o.position.copy(pos); scene.add(o); return o; };
const Q_RA = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, Math.PI, 0, 'YXZ')));   // turned half round about the face normal so the cast lettering reads upright   // real coupler -> stand-in frame
const Q_TR = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI / 2);                              // real coupler on two crossing horizontals
async function loadReal(){
  const m = await import('./models.js');
  const {iBeam} = await import('./hw.js');
  /* the cast parts are modelled in millimetres; in a metre scene their photo relief would be 1000x too strong */
  const fit = o => { o.root.scale.setScalar(.001); o.root.traverse(n => { if (!n.isMesh) return; n.castShadow = n.receiveShadow = true;
    for (const mat of [].concat(n.material)) { if (mat.userData.metres) continue; mat.userData.metres = true;
      if (mat.bumpMap) mat.bumpScale *= .001;
      if (mat.userData.cast) { const ob = mat.onBeforeCompile; mat.onBeforeCompile = (sh, r) => { ob.call(mat, sh, r); sh.uniforms.bump.value = .9e-3; }; }
      mat.needsUpdate = true; } }); return o; };
  const flat = o => { o.open(0); if (o.root.children[0]) o.root.children[0].rotation.set(0, 0, 0); return o; };
  /* the products' models come with their own tube stubs and steel profile for the catalogue view: on the scaffold the
     real tubes and the rack's beam take their place */
  const bare = o => { (o.parts || []).forEach(p => { if (p.id.startsWith('pipe') || p.id === 'profile') p.obj.visible = false; });
    o.root.traverse(n => { if (n.isMesh && n.material && n.material.color && [0x6f7377, 0x55595c].includes(n.material.color.getHex())) n.visible = false; }); return o; };
  const [base, pin, fb, cb, sw, hg, sl, hc] = await Promise.all([m.buildBase(), m.buildPin(), m.buildFoolad(), m.buildCoubler(), m.buildSwivel(), m.buildHinge(), m.buildSleeve(), m.buildHclamp()].map(p => p.then(fit)));
  await precompile([base, pin, fb, cb, sw, hg, sl, hc].map(o => o.root));
  base.open(0); base.root.updateMatrixWorld(true); pin.open(0);
  [fb, cb, sw, hg, sl, hc].forEach(o => bare(flat(o)));
  /* the swivel: its second half turned to the brace's angle about the rivet (the halves sit 72 mm apart) */
  const swHalf = sw.root.children[0].children[0].children[2];
  const baseLift = (() => { const bb = new THREE.Box3().setFromObject(base.root); return .038 - bb.min.y; })();
  const place = (src, pos, q, a = -9, b = Infinity) => { const o = src.root.clone(); o.position.copy(pos); o.quaternion.copy(q); scene.add(o); clones.push({o, a, b}); return o; };
  const swivel = (pos, q, up, a, b) => { swHalf.rotation.y = up ? SW_UP : SW_DN; return place(sw, pos, q.clone().multiply(Q_RA), a, b); };

  const BP = sidePt(SIDES[0], OR, SPOT.base.t, 0), PP = sidePt(SIDES[0], OR, SPOT.pin.t, (SPOT.pin.k + 1) * LH + .048);
  // the base plate the camera visits, and every base plate near it
  const baseQ = new THREE.Quaternion(), main = (src, pos, q, a = -9, b = Infinity) => { src.root.position.copy(pos); src.root.quaternion.copy(q); scene.add(src.root); clones.push({o: src.root, a, b}); return src.root; };
  S.plate.list.forEach(e => { if (e.pos.distanceTo(BP.clone().setY(.043)) < 3.2) { e.hidden = true; const sp = S.pin.list.find(p => p.a0 < 0 && p.pos.distanceTo(e.pos.clone().setY(.048)) < .01); if (sp) sp.hidden = true; place(base, e.pos.clone().setY(baseLift), baseQ); } });
  main(base, BP.clone().setY(baseLift), baseQ);
  callouts[1] = base.info;
  // the joint pin the camera visits, and the pins in the neighbouring standards
  const pinQ = new THREE.Quaternion().setFromAxisAngle(Z, Math.PI / 2);
  S.pin.list.forEach(e => { if (e.a0 === SPOT.pin.k + .6 && e.pos.distanceTo(PP) < 3.2) { e.hidden = true; place(pin, e.pos.clone().setY(e.pos.y + .004), pinQ, e.a0, e.b); } });
  main(pin, SPOT.pin.end.clone().addScaledVector(X, .003), new THREE.Quaternion(), SPOT.pin.k + .9);   // lying along the ledger, collar on the tube's end
  // the node: Foolad Bast on the ledger, COUBLER on the guard rail, the two-bolt on the transom, the sleeve, the swivel
  const nf = place(fb, NODE.foolad.pos, NODE.foolad.q.clone().multiply(Q_RA), SPOT.node.k + 1);
  const nc = place(cb, NODE.rail.pos, NODE.rail.q.clone().multiply(Q_RA), SPOT.node.k + 1.3);
  NODE.twoMesh = place(hg, NODE.two.pos, NODE.two.q, SPOT.node.k + 1);
  NODE.sleeveMesh = place(sl, NODE.sleeve, qSide(Z), SPOT.node.k + .9);
  NODE.swivelMesh = swivel(NODE.swivel.pos, NODE.swivel.q, true, SPOT.node.k + 1);
  // every fitting near a stop is the real part: right-angle couplers alternate the two designs
  const stops = [BP.clone().setY(1), PP, NODE.foolad.pos];
  let alt = 0;
  /* every fitting that comes within a few metres of the camera, wherever it is on the way, swaps its stand-in for
     the real casting; the real ones are made once, when first needed, and kept */
  const make = c => c.I === S.cpl ? place(c.set === 'cb' ? cb : fb, c.e.pos, c.q) : c.I === S.two ? place(hg, c.e.pos, c.q) : swivel(c.e.pos, c.e.quat, c.I === S.swUp);
  const cnt = I => I.list.length;
  for (const [key, coarse] of [['sets', false], ['far', true]]) { const capOf = n => coarse ? n : Math.min(n, 700);
    SWAP[key] = {fb: lodSet(fb.root, coarse, capOf(cnt(S.cpl))), cb: lodSet(cb.root, coarse, capOf(cnt(S.cpl))), hg: lodSet(hg.root, coarse, capOf(cnt(S.two)))};
    swHalf.rotation.y = SW_UP; SWAP[key].swUp = lodSet(sw.root, coarse, capOf(cnt(S.swUp))); swHalf.rotation.y = SW_DN; SWAP[key].swDn = lodSet(sw.root, coarse, capOf(cnt(S.swDn))); }
  /* the joint pin's sleeve: once the next tube is on the pin, a sleeve coupler slides along it over the joint */
  PIN_SLEEVE.o = place(sl, SPOT.pin.end.clone().addScaledVector(X, .004), qSide(Z)); clones.splice(clones.findIndex(x => x.o === PIN_SLEEVE.o), 1); PIN_SLEEVE.o.visible = false;
  SWAP.list = [S.cpl, S.two, S.swUp, S.swDn].flatMap(I => I.list.map((e, i) => ({I, e, o: null, tier: -2,
    set: I === S.cpl ? (i % 4 === 3 ? 'cb' : 'fb') : I === S.two ? 'hg' : I === S.swUp ? 'swUp' : 'swDn',
    q: I === S.two ? e.quat : e.quat.clone().multiply(Q_RA)})));
  SWAP.make = c => { const o = make(c); clones.splice(clones.findIndex(x => x.o === o), 1); return o; };
  /* the H coupler on the rack: an IPE 200 takes the place of the west beam in this bay; the coupler grips the edge of
     its bottom flange (as in the catalogue model) and holds the tie tube at 90 degrees under it */
  {
    const top = RACK.t2 - .15 + .125, P = V(RACK.x0 - .051, top - .238, HC.tieZ), q = new THREE.Quaternion().setFromAxisAngle(Y, -Math.PI / 2);   // COUBLER face to the west
    main(hc, P, q);
    const beam = iBeam(RACK.bay * 1000, M.rackSteel); beam.scale.setScalar(.001); beam.quaternion.copy(q); beam.position.set(RACK.x0, P.y + .038, HBAY + RACK.bay / 2); scene.add(beam);
    // tied at both of its rows, an H coupler on each tie, as a real tie pattern is
    place(hc, P.clone().setZ(HC.tieZ - 1.3), q);
    const tie = new Inst(CYL, M.steel);
    for (const dz of [0, -1.3]) { tube(tie, V(HC.xs[0] - .15, P.y, HC.tieZ + dz), V(RACK.x0 + .45, P.y, HC.tieZ + dz), TR);
      for (const x of HC.xs) place(fb, V(x, P.y, HC.std + dz + GAP / 2), qSide(Z).multiply(Q_RA)); }
    tie.build(scene);
    hc.root.updateMatrixWorld(true);
    const body = hc.parts.find(p => p.id === 'body').obj; HC.pos = new THREE.Box3().setFromObject(body).getCenter(V());
    STOPS[5].p = HC.pos.clone().add(V(-.62, .06, .3)); STOPS[5].t = HC.pos.clone().add(V(0, .0, .05));
    const pick = id => hc.info.find(i => i.obj === hc.parts.find(p => p.id === id).obj);
    callouts[5] = [
      {...pick('body'), img: 'img/h-n.webp'}, pick('tbolt'), pick('jaw'), pick('bolt'),
      {obj: anchorAt(V(RACK.x0, top - .02, HC.tieZ + .4)), t: 'تیرآهن طولی پایپ‌رک', d: 'IPE 200؛ بال پایین در دهانهٔ پشت بست، بدون جوشکاری و سوراخ‌کاری.'},
    ].filter(Boolean);
  }
  callouts[2] = pin.info;
  callouts[3] = [
    {obj: nf, t: 'بست چهارپیچ ثابت · فولاد بست', d: 'افقی را به عمود قفل می‌کند. KGC-04B', img: 'img/foolad-n.webp'},
    {obj: NODE.twoMesh, t: 'بست دو پیچ', d: 'عرضی را روی افقی می‌بندد. KGC-HL', img: 'img/hinge-n.webp'},
    {obj: NODE.sleeveMesh, t: 'اتصال رابط', d: 'دو لولهٔ افقی را در امتداد هم نگه می‌دارد. KGC-SL', img: 'img/sleeve-n.webp'},
    {obj: NODE.swivelMesh, t: 'بست چهارپیچ گردان', d: 'مهاربند مورب را با هر زاویه‌ای به عمود می‌بندد. KGC-04S', img: 'img/swivel-n.webp'},
    {obj: nc, t: 'بست چهارپیچ ثابت · COUBLER', d: 'نردهٔ حفاظتی را به عمود می‌بندد. KGC-04C', img: 'img/coubler-n.webp'},
  ];
  Object.values(S).forEach(I => I.update(Ls, true)); Lcur = -1;
}
const SW_UP = Math.PI / 2 - BRACE, SW_DN = Math.PI / 2 + BRACE;     // angle between the swivel's halves on rising and falling braces

await breathe();
/* ======================================================================= erection */
let Lcur = -1;
function setErection(L){
  if (Math.abs(L - Lcur) < .002) return; Lcur = L;
  Object.values(S).forEach(I => I.update(L)); CREW.sets.forEach(I => I.update(L));
  for (const c of clones) c.o.visible = L >= (c.a ?? -9) && L < (c.b ?? Infinity);
}

await breathe();
/* ======================================================================= catalogue callouts */
const labelsEl = $('labels'); let LB = [], lbStop = -1;
function buildLabels(stop){
  labelsEl.innerHTML = ''; lbStop = stop;
  LB = (callouts[stop] || []).filter(i => i.obj).map(i => { const el = document.createElement('div'); el.className = 'lb' + (i.img ? ' ph' : '');
    el.innerHTML = `<i class="ln"></i><i class="dot"></i><div class="box">${i.img ? `<img src="${i.img}" alt="">` : ''}<div><b>${i.t}</b><span>${i.d}</span></div></div>`; labelsEl.appendChild(el); return {i, el}; });
}
const v3 = new THREE.Vector3();
function placeLabels(show){
  labelsEl.style.opacity = show; if (show <= .001) return;
  const w = innerWidth, h = innerHeight, mob = w < 760, list = [];
  LB.forEach(o => { o.i.obj.getWorldPosition(v3); v3.project(camera); list.push({o, x: (v3.x + 1) / 2 * w, y: (1 - v3.y) / 2 * h}); });
  list.sort((a, b) => a.y - b.y);
  const ph = LB.some(o => o.i.img), bw = mob ? 128 : ph ? 260 : 230, n = list.length, colX = mob ? w - bw - 12 : Math.max(24, w * .04);   // on a phone the notes stand on the right, clear of the part
  // stacked by their real heights (a two-line name is taller), measured once per stop, width and font state
  const hk = w + document.fonts.status; let sum = 0;
  for (const o of LB) { if (o.hk !== hk) { o.hk = hk; o.bh = o.el.querySelector('.box').offsetHeight; } sum += o.bh; }
  const lo = mob ? 84 : 80, room = h - 128 - lo - sum, gap = mob ? 8 : Math.max(4, Math.min(16, room / Math.max(1, n - 1))), tall = sum + gap * (n - 1);   // on a desktop clear of the menu above and the call buttons below
  let byp = mob ? lo : Math.max(lo, Math.min(h - 128 - tall, list.reduce((s, q) => s + q.y, 0) / Math.max(1, n) - tall / 2));
  list.forEach(({o, x, y}) => {
    o.el.style.transform = `translate(${x}px,${y}px)`;
    const b = o.el.querySelector('.box'); b.style.left = (colX - x) + 'px'; b.style.top = (byp - y) + 'px';
    const tx = (mob ? colX : colX + bw) - x, ty = byp - y + (mob ? 14 : 20), ln = o.el.querySelector('.ln');
    ln.style.width = Math.hypot(tx, ty) + 'px'; ln.style.transform = `rotate(${Math.atan2(ty, tx)}rad)`; byp += o.bh + gap; });
}

await breathe();
/* ======================================================================= scroll -> camera */
const BPc = sidePt(SIDES[0], OR, SPOT.base.t, .1), PPc = SPOT.pin.end.clone(), NPc = sidePt(SIDES[0], OR, SPOT.node.t + .22, (SPOT.node.k + 1) * LH + .3);
const STOPS = [
  {p: V(58, 9, 72), t: V(2, 24, -6), L: 9},                                                // the plant road at golden hour
  {p: BPc.clone().add(V(.36, .26, .5)), t: BPc.clone().add(V(-.07, -.02, 0)), L: 9},       // base plates under the standards
  {p: PPc.clone().add(V(.5, .14, .5)), t: PPc.clone().add(V(.16, -.01, 0)), L: 9},      // the top of the scaffold: a joint pin in the end of the newest ledger
  {p: NPc.clone().add(V(.5, .22, 1.5)), t: NPc.clone().add(V(.06, .02, 0)), L: 11},        // a node: five fittings
  {p: V(14, 50, 24), t: V(0, 40, 0), L: 22.3},                                             // the top of the column
  {p: null, t: null, L: 22.3},                                                             // the pipe rack: H coupler (set below)
  {p: V(78, 34, 74), t: V(4, 18, -4), L: 22.3},
  {p: V(20, 36, 100), t: V(4, 18, -4), L: 22.3},
  {p: V(-74, 22, 70), t: V(4, 18, -4), L: 22.3},
  {p: V(-96, 92, 120), t: V(4, 14, -4), L: 22.3},
];
STOPS[5].p = HC.pos.clone().add(V(-.62, .14, -.3)); STOPS[5].t = HC.pos.clone().add(V(.02, .02, .07));   // from beside the tie, so the tube does not hide the cheek
const PIN_WIDE = (() => { const mid = SPOT.pin.end.clone().lerp(SPOT.pin.far, .5); return {p: mid.clone().add(V(.15, .38, 1.75)), t: mid.clone().add(V(0, -.05, 0)), L: STOPS[2].L}; })();
const secs = [...document.querySelectorAll('[data-stop]')];
let centers = [];
const measure = () => { centers = secs.map(s => s.offsetTop + s.offsetHeight / 2); };
function stopT(){
  const y = scrollY + innerHeight / 2;
  if (y <= centers[0]) return 0;
  for (let i = 0; i < centers.length - 1; i++) if (y < centers[i + 1]) {
    const f = (y - centers[i]) / (centers[i + 1] - centers[i]);
    if (i === 2 || i >= 6) return i + f;                     // the pin's tube-and-sleeve run and the content pages keep their own pace
    // a short hold at each product, then a quick move to the next: the first and last 22% of the way stay on the stop
    const H = .23, u = clamp01((f - H) / (1 - 2 * H)); return i + u * u * (3 - 2 * u);
  }
  return centers.length - 1;
}
const rail = [...document.querySelectorAll('#rail a')], railStop = [1, 2, 3, 4, 5, 6, 9];

await breathe();
/* ======================================================================= frame */
const camPos = STOPS[0].p.clone(), camTgt = STOPS[0].t.clone(), wantP = V(), wantT = V();
let tCur = 0, time = 0, last = performance.now(), Ls = STOPS[0].L;
camera.position.copy(camPos);
const fill = new THREE.PointLight(0xfff1dc, 0, 6, 1.6); fill.position.set(.15, .25, 0); camera.add(fill); scene.add(camera);
function size(){
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = w / h < .8 ? 52 : w / h < 1.2 ? 44 : 35; camera.updateProjectionMatrix(); measure();
}
// on a phone the address bar slides in and out while scrolling and fires resize: redraw at once so the canvas never shows empty
size(); addEventListener('resize', () => { size(); if (frameN) renderer.render(scene, camera); }); addEventListener('load', measure);
const _tip = V();

const FINE = matchMedia('(pointer: fine)').matches && !reduce, ptr = {x: 0, y: 0}, ptrT = {x: 0, y: 0}, _side = new THREE.Vector3();
if (FINE) addEventListener('pointermove', e => { ptrT.x = e.clientX / innerWidth * 2 - 1; ptrT.y = -(e.clientY / innerHeight * 2 - 1); }, {passive: true});
function frame(now, dtFixed){
  const dt = dtFixed ?? Math.min(.05, (now - last) / 1000); last = now; time += dt;
  const snap = !!dtFixed || reduce;
  const target = stopT();
  tCur = snap ? target : tCur + (target - tCur) * (1 - Math.exp(-dt * 4));
  // at the joint pin the camera holds still for the first half of the way on, while the next tube slides onto the pin
  // past the joint pin the camera steps back along the new tube so the whole joint shows: pin, tube and the coupler
  // that takes the tube's other end at the next standard; then it goes on to the node
  let i = Math.min(STOPS.length - 2, Math.floor(tCur)), fr = clamp01(tCur - i), A0 = STOPS[i], B0 = STOPS[i + 1];
  if (i === 2) { if (fr < .4) { B0 = PIN_WIDE; fr = fr / .4; } else if (fr < .68) { A0 = B0 = PIN_WIDE; fr = 0; } else { A0 = PIN_WIDE; fr = (fr - .68) / .32; } }
  const f = ease(fr);
  wantP.lerpVectors(A0.p, B0.p, f); wantT.lerpVectors(A0.t, B0.t, f);
  wantP.y += Math.sin(Math.PI * f) * Math.min(12, A0.p.distanceTo(B0.p) * .1);            // arc over the pipe rack and the scaffold
  if (innerWidth / innerHeight < .8) {
    if (Math.round(tCur) === 2 && tCur < 2.15) wantT.lerp(SPOT.pin.end, .8);   // the pin itself in the middle of the narrow frame
    wantP.sub(wantT).multiplyScalar(callouts[Math.round(tCur)] ? 1.35 : 1.12).add(wantT);
  }
  const near = !!callouts[Math.round(tCur)] && Math.abs(tCur - Math.round(tCur)) < .5;
  if (!snap) { const k = near ? .006 : .25; wantP.x += Math.sin(time * .21) * k; wantP.y += Math.sin(time * .17) * k * .5; }   // a slow hand-held drift
  if (!snap && FINE) {   // depth: the camera leans a little toward the pointer, more on the wide shots than at the parts
    ptr.x += (ptrT.x - ptr.x) * (1 - Math.exp(-dt * 3)); ptr.y += (ptrT.y - ptr.y) * (1 - Math.exp(-dt * 3));
    const d = wantP.distanceTo(wantT), s = d * (near ? .012 : .035);
    _side.subVectors(wantT, wantP).cross(Y).normalize(); wantP.addScaledVector(_side, ptr.x * s); wantP.y += ptr.y * s * .5; }
  const k = snap ? 1 : 1 - Math.exp(-dt * 5);
  if (wantP.y < .3) wantP.y = .3;                                        // never below eye height over the ground
  camPos.lerp(wantP, k); camTgt.lerp(wantT, k); if (camPos.y < .3) camPos.y = .3; camera.position.copy(camPos); camera.lookAt(camTgt);
  // on a phone the chapter card sits on the lower half: the part is drawn in the upper half, clear of it
  if (innerWidth / innerHeight < .8) { const s = sstep(.3, .8, tCur) * (1 - sstep(5.2, 5.6, tCur)); camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .25 * s, innerWidth, innerHeight); }
  else if (camera.view && camera.view.enabled) camera.clearViewOffset();
  const nearC = THREE.MathUtils.clamp(camPos.distanceTo(camTgt) * .04, .015, .6);
  if (Math.abs(camera.near - nearC) > .002) { camera.near = nearC; camera.updateProjectionMatrix(); }

  Ls += (THREE.MathUtils.lerp(A0.L, B0.L, f) - Ls) * (snap ? 1 : 1 - Math.exp(-dt * 3));
  setErection(Ls);

  // crane: the tube bundle hanging from the boom tip, swinging a little
  crane.tip.getWorldPosition(_tip);
  const hy = 49.5 + (reduce ? 0 : Math.sin(time * .1 + crane.ph) * 1.2);
  crane.rope.position.copy(_tip); crane.rope.scale.y = _tip.y - hy; crane.hook.position.set(_tip.x, hy, _tip.z);
  crane.bundle.rotation.z = reduce ? 0 : Math.sin(time * .9) * .02; crane.bundle.rotation.y = reduce ? .4 : .4 + Math.sin(time * .23) * .3;
  for (const p of PLUME) p.position.y += Math.sin(time * .3 + p.id) * .004;
  for (const fl of FLARE) { fl.scale.set(1 + Math.sin(time * 7.3 + fl.id) * .08, 1 + Math.sin(time * 5.1 + fl.id) * .12, 1); }
  if (!reduce) for (const f of ANIM) f(time, dt);   // fans turning, traffic on the plant road

  // catalogue callouts at the part stops
  const ns = Math.round(tCur), d = Math.abs(tCur - ns), op = callouts[ns] ? 1 - sstep(.12, .3, d) : 0;
  if (op > 0 && lbStop !== ns) buildLabels(ns);
  fill.intensity = (ns === 3 ? 9 : 3.2) * (callouts[ns] ? 1 - sstep(.1, .35, d) : 0);   // a soft fill from the camera, as for a catalogue shot; more in the node's shade
  document.body.classList.toggle('callouts', op > .05);
  document.body.classList.toggle('sheets', tCur > 5.6);                                // the rail steps aside for the content pages
  scene.updateMatrixWorld(); camera.updateMatrixWorld(); placeLabels(op);

  $('shade').style.opacity = (sstep(5.35, 5.95, tCur) * .9).toFixed(3);   // the plant fades behind the stone ground
  const on = railStop.reduce((b, s, j) => tCur > s - .5 ? j : b, -1);
  rail.forEach((a, j) => a.classList.toggle('on', j === on));
  if (PIN_SLEEVE.o) { const k = sstep(2.4, 2.62, tCur); PIN_SLEEVE.o.visible = tCur > 2.38;
    PIN_SLEEVE.o.position.copy(SPOT.pin.end).addScaledVector(X, .004 + .5 * (1 - k)); }
  { const k = sstep(2.08, 2.34, tCur); NEXT.m.visible = tCur > 2.02 && Ls > SPOT.pin.k + .9; NEXT.m.position.copy(NEXT.a).addScaledVector(X, 1.3 * (1 - k)); }
  // fittings are re-sorted every frame while the scaffold grows or the camera travels, so none shows up as a stand-in
  const moved = camPos.distanceToSquared(lastSwapCam) > .04 || Math.abs(Ls - lastSwapL) > .01;
  if (SWAP.make && (snap || moved || frameN % 30 === 0)) { swapNear(); collectHeavy(); lodHeavy(); cullFar(camPos); lastSwapCam.copy(camPos); lastSwapL = Ls; }
  // the shadows only change when the scaffold grows: redraw them in steps, not every frame
  frameN++; if (snap || (Math.abs(Ls - shadowL) > .12 && frameN - shadowF > 16)) { sun.shadow.needsUpdate = true; shadowL = Ls; shadowF = frameN; }
  if (frameN % (small ? 4 : 2) === 0) sun.shadow.needsUpdate = true;
  // behind the content pages the plant is under a near-opaque shade: once the camera has settled, stop drawing it
  const still = Math.abs(target - tCur) < .0005;
  if (!snap && tCur > 5.95 && still && drawnStill) return;
  drawnStill = tCur > 5.95 && still;
  renderer.render(scene, camera);
  // adaptive resolution: on a slow GPU the render scale steps down (to 0.5 at the least) until frames keep up, and back
  // up only after a long run of fast frames, so it never see-saws. At rest on a part the picture goes to full resolution,
  // so the casting is shown sharp; as soon as the scroll moves again the moving resolution comes back.
  // A resize clears the canvas: every change is drawn again at once, or the page would flash for a frame.
  if (snap) return;
  const atRest = performance.now() - lastScroll > 500 && Math.abs(target - tCur) < .003;   // the reader has stopped scrolling
  stillN = atRest ? stillN + 1 : 0;
  if (stillN === 15 && FULL - DPR >= .2) { moveDPR = DPR; setDPR(FULL); }
  if (!atRest && moveDPR) { const v = moveDPR; moveDPR = 0; setDPR(v); lastDpr = frameN; }
  if (atRest || still) { fastN = 0; return; }
  slowAvg = slowAvg * .9 + dt * .1; fastN = slowAvg < 1 / 55 ? fastN + 1 : 0;
  if (frameN - lastDpr > 30 && frameN > 45) {
    if (slowAvg > 1 / 38 && DPR > .5) { setDPR(Math.max(.5, +(DPR * .88).toFixed(2))); lastDpr = frameN; slowAvg = 1 / 50; fastN = 0; }
    else if (fastN > 240 && DPR < DPR0) { setDPR(Math.min(DPR0, +(DPR / .88).toFixed(2))); lastDpr = frameN; fastN = 0; } }
}
function setDPR(v){ if (v === DPR) return; DPR = v; renderer.setPixelRatio(v); size(); renderer.render(scene, camera); }
let frameN = 0, shadowL = -1, shadowF = 0, lastSwapL = -1, drawnStill = false, slowAvg = 1 / 60, lastDpr = 0, stillN = 0, moveDPR = 0, fastN = 0, lastScroll = 0; addEventListener('scroll', () => { lastScroll = performance.now(); }, {passive: true}); const DPR0 = DPR, FULL = TEST ? 1 : Math.max(1, Math.min(devicePixelRatio, 1.5)); const lastSwapCam = new THREE.Vector3(1e9, 0, 0);
/* three tiers for every fitting on the scaffold, all of them the real casting: within 2.8 m the full model; within
   13 m the same model simplified and instanced; farther, a coarser simplified copy. The plain stand-ins are never
   shown once the real parts are in, so a fitting never changes its look from plain to real. */
const R_REAL = 2.2 * 2.2, R_MID = 8 * 8;
/* every full-detail casting placed on its own (the parts at the stops, the swapped-in near ones) keeps its full mesh
   only up close; a few metres off it wears the clustered copy, farther the coarse one. Same look, a fraction of the
   triangles. */
const HEAVY = [], HEAVY_SEEN = new WeakSet(), FULL_OF = new WeakMap(); const _wp = new THREE.Vector3();
let heavyDirty = true;
function collectHeavy(){
  if (!heavyDirty) return; heavyDirty = false;
  scene.traverse(m => { if (!m.isMesh || m.isInstancedMesh || HEAVY_SEEN.has(m)) return; HEAVY_SEEN.add(m);
    const g = FULL_OF.get(m.geometry) || m.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3; if (t < 8000) return;
    m.geometry = g;   // a copy made from a part that was showing its simplified mesh starts again from the full one
    HEAVY.push({m, full: g, cast: !!(m.material && m.material.userData && m.material.userData.cast), wp: m.getWorldPosition(new THREE.Vector3())}); });
}
function lodHeavy(){
  for (const {m, full, cast, wp} of HEAVY) { const d = wp.distanceToSquared(camPos);
    let want = d < 3.2 * 3.2 ? full : d < 6 * 6 ? cluster(full, cast, 'fine') : cluster(full, cast, false);   // the parts the camera visits stay the full casting
    if (d >= 14 * 14) { const c = cluster(full, cast, true); if (c.index.count >= 3) want = c; }
    if (want !== full) FULL_OF.set(want, full);
    if (m.geometry !== want) m.geometry = want; }
  // bolts, nuts and washers of the real fittings: each is its own draw; beyond 5 m they are a pixel or two, so they rest
  const roots = clones.map(c => c.o); for (const c of SWAP.list) if (c.o) roots.push(c.o);
  for (const o of roots) { if (!o.userData.hw) { const hw = []; o.traverse(m => { if (!m.isMesh || (m.material && m.material.userData && m.material.userData.cast)) return;
        for (let p = m; p && p !== o; p = p.parent) if (!p.visible) return;   // the catalogue's own beam and tube stubs stay hidden
        hw.push(m); }); o.userData.hw = hw; o.userData.wp = o.getWorldPosition(new THREE.Vector3()); o.userData.hwOn = null; }
    const show = o.userData.wp.distanceToSquared(camPos) < 64; if (show === o.userData.hwOn) continue; o.userData.hwOn = show; for (const m of o.userData.hw) m.visible = show; }
}
function swapNear(){
  const touched = new Set(), dirty = new Set();
  for (const c of SWAP.list) {
    const d = c.e.pos.distanceToSquared(camPos), live = Ls >= c.e.a1 && Ls < c.e.b;
    const tier = !live ? -1 : d < R_REAL ? 2 : d < R_MID ? 1 : 0;
    if (tier === c.tier) continue;
    dirty.add(c.tier + c.set); dirty.add(tier + c.set);
    if (!c.e.hidden) { c.e.hidden = true; touched.add(c.I); }
    c.tier = tier;
    if (tier === 2 && !c.o) { c.o = SWAP.make(c); heavyDirty = true; }
    if (c.o) c.o.visible = tier === 2;
  }
  touched.forEach(I => I.update(Ls, true));
  if (dirty.size) for (const [tier, sets] of [[1, SWAP.sets], [0, SWAP.far]]) for (const [k, set] of Object.entries(sets)) {
    if (!dirty.has(tier + k)) continue;
    const items = SWAP.list.filter(c => c.tier === tier && c.set === k);
    set.meshes.forEach((im, j) => { const rel = set.parts[j].rel; let n = 0;
      for (const c of items) { if (n >= set.cap) break; _m.compose(c.e.pos, c.q, set.rs).multiply(rel); im.setMatrixAt(n++, _m); }
      im.count = n; im.instanceMatrix.needsUpdate = true; });
  }
}/* vertex clustering: merges every vertex inside one cell into one, drops the triangles that collapse. The photo
   surface of the castings is laid on from object-space position, so it survives untouched. */
const clusterCache = new Map();
function cluster(g, cast, coarse){
  const ck = g.uuid + (coarse === 'fine' ? 'f' : coarse ? 'c' : ''); if (clusterCache.has(ck)) return clusterCache.get(ck);
  g.computeBoundingSphere(); const r = g.boundingSphere.radius, cell = coarse === 'fine' ? Math.max(1.1, r / 60) : coarse ? Math.max(8, r / 3) : cast ? Math.max(4, r / 7) : Math.max(4, r / 3);   // bolts and nuts are a few pixels at this range
  const p = g.attributes.position, uv = g.attributes.uv, n = p.count, idx = g.index ? g.index.array : null;
  const map = new Map(), remap = new Uint32Array(n), sum = [], suv = [], cnt = [];
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = ((Math.round(x / cell) + 4096) * 8192 + Math.round(y / cell) + 4096) * 8192 + Math.round(z / cell) + 4096;
    let id = map.get(k); if (id === undefined) { id = cnt.length; map.set(k, id); cnt.push(0); sum.push(0, 0, 0); if (uv) suv.push(0, 0); }
    remap[i] = id; cnt[id]++; sum[id * 3] += x; sum[id * 3 + 1] += y; sum[id * 3 + 2] += z;
    if (uv) { suv[id * 2] += uv.getX(i); suv[id * 2 + 1] += uv.getY(i); }
  }
  const pos = new Float32Array(cnt.length * 3); for (let j = 0; j < cnt.length; j++) for (let a = 0; a < 3; a++) pos[j * 3 + a] = sum[j * 3 + a] / cnt[j];
  const tris = [], T = idx ? idx.length : n;
  for (let i = 0; i < T; i += 3) { const a = remap[idx ? idx[i] : i], b = remap[idx ? idx[i + 1] : i + 1], c = remap[idx ? idx[i + 2] : i + 2]; if (a !== b && b !== c && a !== c) tris.push(a, b, c); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (uv) { const u = new Float32Array(cnt.length * 2); for (let j = 0; j < cnt.length; j++) { u[j * 2] = suv[j * 2] / cnt[j]; u[j * 2 + 1] = suv[j * 2 + 1] / cnt[j]; } o.setAttribute('uv', new THREE.BufferAttribute(u, 2)); }
  o.setIndex(tris); o.computeVertexNormals(); clusterCache.set(ck, o); return o;
}
/* the simplified, instanced copy of a real fitting: one InstancedMesh per part, each keeping its place in the fitting */
const FAR_CAST = {}, farIron = () => FAR_CAST.iron || (FAR_CAST.iron = std({color: 0x55575a, roughness: .62, metalness: .45, envMapIntensity: .55}));
function lodSet(root, coarse, cap){
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), parts = [];
  root.traverse(m => { if (!m.isMesh) return; for (let o = m; o && o !== root; o = o.parent) if (!o.visible) return;
    const cast = !!(m.material && m.material.userData && m.material.userData.cast);
    if (coarse && !cast) return;                                     // far off, the bolts and nuts are below a pixel
    const geo = cluster(m.geometry, cast, coarse); if (geo.index.count < 3) return;
    parts.push({geo, mat: m.material, rel: inv.clone().multiply(m.matrixWorld), cast}); });
  // beyond 6.5 m a fitting is a few pixels: the coarse copies wear a plain cast-iron surface instead of the photo shader
  const farMat = coarse ? farIron() : null;
  const meshes = parts.map(p => { const im = new THREE.InstancedMesh(p.geo, p.mat, cap); im.count = 0; im.frustumCulled = false;
    im.castShadow = false; im.receiveShadow = !coarse; scene.add(im); return im; });
  return {parts, meshes, rs: root.scale.clone(), cap};
}

/* shaders of parts that are not in the scene yet, built by the driver in the background: a part drawn before its shader
   is ready stops the whole page until it is. Plain meshes and the instanced copies need different shaders. */
async function precompile(roots){
  const iron = farIron(), one = new THREE.Group(), many = new THREE.Group(), seen = new Set();
  for (const root of roots) root.traverse(m => { if (!m.isMesh) return;
    for (const mat of [].concat(m.material)) { const k = mat.uuid + (m.geometry.attributes.uv ? 'u' : ''); if (seen.has(k)) continue; seen.add(k);
      const a = new THREE.Mesh(m.geometry, mat); a.castShadow = a.receiveShadow = true; one.add(a);
      const b = new THREE.InstancedMesh(m.geometry, mat, 1); b.receiveShadow = true; many.add(b);
      if (mat.userData.cast) many.add(new THREE.InstancedMesh(m.geometry, iron, 1)); } });
  try { for (const g of [many, one]) await renderer.compileAsync(g, camera, scene); } catch (e) { console.warn(e); }
}
/* while the loader still shows: every shader, texture and simplified mesh goes to the GPU once, so nothing is compiled
   or uploaded mid-scroll (those were the jolts on the way down) */
async function warmGPU(){
  // one close-up fitting of every kind made now, so the first swap-in mid-scroll needs no new shader
  const kinds = new Set(); for (const c of SWAP.list) if (!c.o && !kinds.has(c.set)) { kinds.add(c.set); c.o = SWAP.make(c); c.o.visible = c.tier === 2; heavyDirty = true; }
  collectHeavy();
  const hidden = [], culled = []; scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } if (o.isMesh && o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
  const tmp = new THREE.Group(); camera.add(tmp);
  const seen = new Set();
  for (const h of HEAVY) for (const g of [h.full, ...['f', 'c', ''].map(s => clusterCache.get(h.full.uuid + s))]) {
    if (!g || seen.has(g) || !g.index || g.index.count < 3) continue; seen.add(g);
    const m = new THREE.Mesh(g, h.m.material); m.frustumCulled = false; m.position.z = -1; m.scale.setScalar(1e-4); tmp.add(m); }
  const restore = () => { camera.remove(tmp); for (const o of culled) o.frustumCulled = true; for (const o of hidden) o.visible = false; };
  // same shaders as the real frames (drawing into an off-screen target would build a second, unused set); the page stays live while the driver works
  let compiled; try { compiled = renderer.compileAsync(scene, camera); } catch (e) { console.warn(e); }
  restore(); await compiled;
  const pause = () => new Promise(r => setTimeout(r, 0)), texs = new Set();
  scene.traverse(o => { for (const mt of o.material ? [].concat(o.material) : []) for (const k in mt) { const v = mt[k]; if (v && v.isTexture) texs.add(v); } });
  for (const v of texs) { try { renderer.initTexture(v); } catch (e) { console.warn(e); } await pause(); }
  // the meshes go up a few at a time, each batch drawn as a speck and covered at once by the normal frame
  const list = [...tmp.children]; tmp.clear(); camera.add(tmp);
  while (list.length) { tmp.add(...list.splice(0, 3)); tmp.updateMatrixWorld(true); renderer.render(scene, camera); tmp.clear(); await pause(); }
  camera.remove(tmp);
}
/* first frame, then hand over to the loop; the real parts load right after */
const MERGED = mergeStatic();
setLoad(.6);
let ready;
renderer.compileAsync ? renderer.compileAsync(scene, camera).catch(() => {}).finally(start) : start();
function start(){
  frame(performance.now(), 0);
  // the live scene takes over from the picture as soon as the first frame is drawn; the real castings, their simplified versions and the GPU warm-up follow in the background, a piece at a time, so the page never freezes
  const load = $('load'); setLoad(.8);
  document.documentElement.classList.add('live'); setTimeout(() => $('poster')?.remove(), 1200);
  // only now the part data is fetched, so it never competes with the engine for the connection
  ready = loadReal().catch(e => console.error('parts failed to load', e));
  const yieldMain = () => new Promise(r => setTimeout(r, 0));
  ready.then(async () => { swapNear(); collectHeavy(); await yieldMain();
    for (const h of HEAVY) for (const lv of ['fine', false, true]) { cluster(h.full, h.cast, lv); await yieldMain(); }   // simplify every part once, early, not mid-scroll
    await warmGPU();
    setLoad(1); frame(performance.now(), 1 / 60);
    if (load) { load.style.opacity = 0; setTimeout(() => load.remove(), 700); } });
  if (TEST) { window.__go = t => { const i = Math.min(centers.length - 1, Math.floor(t)), y = centers[i] + (t - i) * ((centers[i + 1] ?? centers[i]) - centers[i]) - innerHeight / 2;
      scrollTo({top: Math.max(0, y), behavior: 'instant'}); frame(performance.now(), 1 / 30); frame(performance.now(), 1 / 30); return stopT(); };
    window.__ready = ready; window.__s = {scene, sun, renderer, camera, M, THREE, real, frame, SWAP}; return; }
  renderer.setAnimationLoop(frame);
}
