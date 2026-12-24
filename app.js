// Nia & the Number Garden — Deluxe AR Book Experience
import { IS_IOS } from './compat.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { saveSound, b64ToBuf, FX, sfx, speak, stopSpeech, sound, updateTweens, tween, canvasTex, glowTexture, loadModels, NUM_COLORS, FONT } from './core.js';
import { EXPERIENCES, SPREAD_EXP, CHAPTERS, CH_SPREAD } from './exps.js';
import { makeStoryTree, makeBush, makeMushroom, makeRock, makeSunflower, makePetalFlower, grassField, bakeStatic } from './garden.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { winged, makeGate, num3D } from './core.js';
import { TEXT } from './narration.js';

{
/* ---------- pages ---------- */
const FILES = [1, 2, 3, 4, 6, 7, 8];
for (let p = 10; p <= 62; p++) FILES.push(p);
for (let p = 64; p <= 73; p++) FILES.push(p); // the 10 Activity Garden pages added Dec 2026
FILES.push('passport', 63);
const N = FILES.length, SHEETS = N / 2; // 72 pages, 36 sheets
const pdfPage = (i) => FILES[i] >= 64 ? FILES[i] - 1 : FILES[i]; // Activity Garden files 64–73 are printed as pages 63–72, before the back cover
const $ = (id) => document.getElementById(id);

/* ---------- progress (stars) ---------- */
const stars = new Set();
try { JSON.parse(localStorage.getItem('nia-stars') || '[]').forEach(s => stars.add(s)); } catch (e) { }
const saveStars = () => { try { localStorage.setItem('nia-stars', JSON.stringify([...stars])); } catch (e) { } };

/* ---------- renderer / scene ---------- */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_IOS ? 1.5 : 2)); // iPad screens are huge; full 2x runs out of memory and stutters
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.xr.enabled = true;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 60);
camera.position.set(0, 1.75, 2.35);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.32, 0); controls.enableDamping = true; controls.minDistance = 1; controls.maxDistance = 5;
controls.maxPolarAngle = Math.PI * 0.47; controls.enablePan = false;
// Gentle camera: slow drag-to-turn, little coasting, and no spinning all the way round (reported as dizzying)
controls.rotateSpeed = 0.4; controls.dampingFactor = 0.18; controls.zoomSpeed = 0.6;
controls.minAzimuthAngle = -Math.PI * 0.39; controls.maxAzimuthAngle = Math.PI * 0.39;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const pmrem = new THREE.PMREMGenerator(renderer);
const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envMap; scene.environmentIntensity = 0.55;
scene.add(new THREE.HemisphereLight('#fff7e0', '#5c8a3a', 1.2));
const sun = new THREE.DirectionalLight('#fff4d6', 2.2); sun.position.set(1.6, 3.2, 1.8); scene.add(sun);
sun.castShadow = true; sun.shadow.mapSize.set(IS_IOS ? 1024 : 2048, IS_IOS ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 8 });
const fill = new THREE.DirectionalLight('#c9e7ff', 0.6); fill.position.set(-2, 1.5, -1); scene.add(fill);

// Garden world (hidden in AR passthrough)
const world = new THREE.Group(); scene.add(world);
const skyTex = canvasTex(16, 256, (c) => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#2f8fe0'); g.addColorStop(0.35, '#6cc3ff'); g.addColorStop(0.5, '#bfe8ff'); g.addColorStop(0.56, '#fff3d6'); g.addColorStop(1, '#ffe7b0'); c.fillStyle = g; c.fillRect(0, 0, 16, 256); });
const sky = new THREE.Mesh(new THREE.SphereGeometry(45, 32, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false, fog: false }));
world.add(sky);
const grassT = canvasTex(512, 512, (c) => { c.fillStyle = '#b4dc98'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { const x = Math.random() * 512, y = Math.random() * 512, h = 4 + Math.random() * 8; c.strokeStyle = ['#9fca86', '#ffffff', '#b4d99b', '#e6f5da'][i % 4]; c.globalAlpha = 0.6; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (Math.random() - 0.5) * 3, y - h); c.stroke(); } c.globalAlpha = 1; });
grassT.wrapS = grassT.wrapT = THREE.RepeatWrapping; grassT.repeat.set(70, 70);
const groundG = new THREE.PlaneGeometry(60, 60, 120, 120); { const p = groundG.attributes.position, col = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), d = Math.hypot(x, y);
    const n = Math.sin(x * 0.35) * Math.cos(y * 0.4) + Math.sin(x * 0.9 + y * 0.7) * 0.5 + Math.sin(x * 2.1 - y * 1.7) * 0.25;
    if (d > 14) p.setZ(i, (d - 14) * 0.12 + n * 0.25); // gentle rise into hills at the edge
    c.setHSL(0.28 + n * 0.02, 0.6 + n * 0.05, 0.34 + n * 0.05); col.push(c.r, c.g, c.b); }
  groundG.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); groundG.computeVertexNormals(); }
const ground = new THREE.Mesh(groundG, new THREE.MeshStandardMaterial({ map: grassT, vertexColors: true, roughness: 0.95 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.62; ground.receiveShadow = true; world.add(ground);
const woodT = canvasTex(512, 512, (c) => { c.fillStyle = '#c58b52'; c.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) { c.strokeStyle = `rgba(${90 + Math.random() * 40},${50 + Math.random() * 20},20,${0.08 + Math.random() * 0.12})`; c.lineWidth = 1 + Math.random() * 2; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= 512; x += 32) c.lineTo(x, y + Math.sin(x * 0.02 + y * 0.05) * 3); c.stroke(); }
  c.fillStyle = 'rgba(60,30,10,.25)'; for (let x = 0; x < 512; x += 128) c.fillRect(x, 0, 2, 512); });
const table = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.08, 64), [new THREE.MeshStandardMaterial({ map: woodT, roughness: 0.6 }), new THREE.MeshStandardMaterial({ map: woodT, roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: '#8a5a2e' })]);
table.position.y = -0.06; table.receiveShadow = true; world.add(table);
const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 0.55, 24), new THREE.MeshStandardMaterial({ map: woodT, color: '#b98a5a', roughness: 0.7 })); tableLeg.position.y = -0.36; world.add(tableLeg);
// soft painted clouds
const cloudT = canvasTex(512, 256, (c) => { const puffs = []; for (let i = 0; i < 14; i++) { const x = 90 + Math.random() * 330, r = 34 + Math.random() * 46 - Math.abs(x - 256) * 0.12; puffs.push([x, 150 - r * 0.55 - Math.random() * 20, Math.max(26, r)]); }
  puffs.forEach(([x, y, r]) => { const g = c.createRadialGradient(x, y + r * 0.5, r * 0.2, x, y, r); g.addColorStop(0, 'rgba(196,214,236,.95)'); g.addColorStop(1, 'rgba(196,214,236,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y + 8, r, 0, 7); c.fill(); });
  puffs.forEach(([x, y, r]) => { const g = c.createRadialGradient(x - r * 0.25, y - r * 0.35, r * 0.1, x, y, r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.75, 'rgba(250,252,255,.92)'); g.addColorStop(1, 'rgba(250,252,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }); });
{ const sunT = canvasTex(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.12, 'rgba(255,248,200,1)'); g.addColorStop(0.3, 'rgba(255,230,140,.45)'); g.addColorStop(1, 'rgba(255,220,120,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); });
  const sunS = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunT, transparent: true, depthWrite: false, fog: false })); sunS.position.set(9, 11, -16); sunS.scale.setScalar(9); world.add(sunS); }
for (let i = 0; i < 12; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudT, transparent: true, depthWrite: false, fog: false })); const a = i / 12 * Math.PI * 2 + 0.3; s.position.set(Math.cos(a) * 20, 6 + Math.random() * 5, Math.sin(a) * 20); const k = 8 + Math.random() * 5; s.scale.set(k, k / 2, 1); s.userData.drift = 0.02 + Math.random() * 0.03; world.add(s); (world.userData.clouds = world.userData.clouds || []).push(s); }
// rolling hills
for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const h = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 12), new THREE.MeshStandardMaterial({ color: i % 2 ? '#5fb648' : '#79c95a', roughness: 1 })); h.scale.set(1.6, 0.35, 1); h.position.set(Math.cos(a) * 22, -1.4, Math.sin(a) * 22); world.add(h); }
const worldFog = new THREE.Fog('#dff1ff', 16, 40); scene.fog = worldFog;
{ // distant trees, bushes and drifting candy numerals
  const statics = new THREE.Group(); world.add(statics);
  // storybook trees in two rings, with bushes, mushrooms, rocks and sunflowers between
  for (let i = 0; i < 20; i++) { const ang = i / 20 * Math.PI * 2 + Math.random() * 0.15, r = 6.5 + Math.random() * 5;
    const tr = makeStoryTree(2.6 + Math.random() * 1.6, i % 4 === 0 ? { fruit: '#ef233c', far: true } : i % 4 === 2 ? { blossom: ['#ffb3d9', '#fff3b0', '#d0b3ff'][i % 3], far: true } : { far: true });
    tr.position.set(Math.cos(ang) * r, -0.62, Math.sin(ang) * r); tr.rotation.y = Math.random() * 6; statics.add(tr); }
  for (let i = 0; i < 16; i++) { const ang = i / 16 * Math.PI * 2 + 0.2, r = 3.2 + Math.random() * 2.2; const b = makeBush(0.35 + Math.random() * 0.3, NUM_COLORS[i % 10], true); b.position.set(Math.cos(ang) * r, -0.62, Math.sin(ang) * r); statics.add(b); }
  for (let i = 0; i < 9; i++) { const ang = Math.random() * Math.PI * 2, r = 2.2 + Math.random() * 3; const m = makeMushroom(0.18 + Math.random() * 0.2, ['#e63946', '#9b5de5', '#ff8c1a'][i % 3]); m.position.set(Math.cos(ang) * r, -0.62, Math.sin(ang) * r); statics.add(m); }
  for (let i = 0; i < 10; i++) { const ang = Math.random() * Math.PI * 2, r = 2 + Math.random() * 5; const rk = makeRock(0.15 + Math.random() * 0.25, true); rk.position.set(Math.cos(ang) * r, -0.6, Math.sin(ang) * r); rk.rotation.y = Math.random() * 6; statics.add(rk); }
  for (let i = 0; i < 8; i++) { const ang = -Math.PI / 2 + (i - 3.5) * 0.28, r = 4.5 + (i % 2) * 0.6; const sfl = makeSunflower(1.1 + Math.random() * 0.4); sfl.position.set(Math.cos(ang) * r, -0.62, Math.sin(ang) * r); sfl.lookAt(0, 0.6, 0); sfl.rotation.x = 0; statics.add(sfl); }
  for (let i = 0; i < 30; i++) { const ang = Math.random() * Math.PI * 2, r = 1.7 + Math.random() * 1.6; const f = makePetalFlower(NUM_COLORS[i % 10], 0.18 + Math.random() * 0.12, 6, '#ffd23f', 0.05); f.position.set(Math.cos(ang) * r, -0.62, Math.sin(ang) * r); f.rotation.y = Math.random() * 6; statics.add(f); }
  // stepping-stone path winding from the table toward the far gate
  for (let i = 0; i < 16; i++) { const t = i / 15, z = -1.7 - t * 9, x = Math.sin(t * 4) * 0.9; const st = makeRock(0.22 + Math.random() * 0.06, true); st.scale.y *= 0.25; st.position.set(x + (i % 2 ? 0.18 : -0.18), -0.6, z); statics.add(st); }
  // picket fence arc behind the meadow
  { const fm = new THREE.MeshStandardMaterial({ color: '#fbf7ef', roughness: 0.6 }), pk = new THREE.BoxGeometry(0.09, 0.55, 0.03), tip = new THREE.ConeGeometry(0.065, 0.08, 4);
    for (let i = 0; i < 90; i++) { const ang = Math.PI * 0.62 + i / 89 * Math.PI * 1.76; if (Math.abs(ang - Math.PI * 1.5) < 0.09) continue; const r = 5.6, x = Math.cos(ang) * r, z = Math.sin(ang) * r;
      const p = new THREE.Mesh(pk, fm); p.position.set(x, -0.35, z); p.lookAt(0, -0.35, 0); statics.add(p); const tp = new THREE.Mesh(tip, fm); tp.position.set(x, -0.04, z); tp.rotation.y = -ang + Math.PI / 4; statics.add(tp); }
    for (const h of [-0.47, -0.2]) for (let i = 0; i < 44; i++) { const a0 = Math.PI * 0.62 + i / 44 * Math.PI * 1.76, a1 = a0 + Math.PI * 1.76 / 44; const r = 5.58; const p0 = new THREE.Vector3(Math.cos(a0) * r, h, Math.sin(a0) * r), p1 = new THREE.Vector3(Math.cos(a1) * r, h, Math.sin(a1) * r);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, p0.distanceTo(p1)), fm); rail.position.copy(p0).add(p1).multiplyScalar(0.5); rail.lookAt(p1); statics.add(rail); } }
  { const baked = bakeStatic(statics, mergeGeometries); world.remove(statics); world.add(baked); }
  // lily pond
  { const pondT = canvasTex(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, '#5fd3f3'); g.addColorStop(0.8, '#2b9fd1'); g.addColorStop(0.95, '#7cc96a'); g.addColorStop(1, 'rgba(124,201,106,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); });
    const pond = new THREE.Mesh(new THREE.CircleGeometry(1.3, 48).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: pondT, transparent: true, roughness: 0.05, clearcoat: 1, metalness: 0.1 })); pond.scale.z = 0.6; pond.position.set(-3.6, -0.605, 1.6); world.add(pond);
    for (let i = 0; i < 6; i++) { const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.01, 20, 1, false, 0.3, Math.PI * 1.8), new THREE.MeshStandardMaterial({ color: '#3fae5a', roughness: 0.4 })); lp.position.set(-3.6 + Math.cos(i * 1.1) * 0.8, -0.598, 1.6 + Math.sin(i * 1.1) * 0.4); world.add(lp); }
    for (let i = 0; i < 14; i++) { const ang = i / 14 * Math.PI * 2, rk = makeRock(0.14, true); rk.position.set(-3.6 + Math.cos(ang) * 1.32, -0.6, 1.6 + Math.sin(ang) * 0.8); world.add(rk); } }
  // the Number Garden gate standing at the end of the path
  { const bigGate = makeGate(); bigGate.scale.setScalar(4.2); bigGate.position.set(0, -0.62, -12.6); world.add(bigGate);
    const g8 = num3D('8', '#ffd23f', 1.1); g8.position.set(0, 2.3, -12.4); g8.userData.billboard = false; world.add(g8); }
  const grassF = grassField(1800, 1.55, 8, -0.62, 0.24); world.add(grassF); world.userData.grass = grassF;
  // butterflies drifting around the garden
  world.userData.flutter = [];
  for (let i = 0; i < 6; i++) { const b = winged(['#ffd23f', '#ff9ec7', '#9be8ff', '#c9a7ff', '#ffb36b', '#b8f28a'][i], '#5a189a', '#ffffff', null, '#3c1361', 0.22); b.userData.ph = i * 1.3; b.userData.r = 1.9 + (i % 3) * 0.7; world.add(b); world.userData.flutter.push(b); }
  // pollen and fireflies drifting in the light
  const pg = new THREE.BufferGeometry(), pp = new Float32Array(240 * 3); for (let i = 0; i < 240; i++) pp.set([(Math.random() - 0.5) * 9, Math.random() * 3, (Math.random() - 0.5) * 9], i * 3);
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); const pollen = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.05, map: glowTexture(), color: '#fff3b0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); world.add(pollen); world.userData.pollen = pollen;
}
const floaters = [];
for (let i = 0; i < 14; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, (c) => { c.font = `700 110px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 10; c.strokeStyle = '#fff'; c.strokeText(String(i % 10), 64, 70); c.fillStyle = NUM_COLORS[i % 10]; c.fillText(String(i % 10), 64, 70); }), transparent: true, opacity: 0.85, depthWrite: false }));
  const a = i / 14 * Math.PI * 2; s.position.set(Math.cos(a) * 3.2, 0.6 + Math.random() * 1.6, Math.sin(a) * 3.2 - 0.5); s.scale.setScalar(0.35 + Math.random() * 0.3); s.userData.ph = Math.random() * 6; world.add(s); floaters.push(s);
}

/* ---------- the book ---------- */
const bookRoot = new THREE.Group(); scene.add(bookRoot); // placement per mode (AR anchor, VR table)
const book = new THREE.Group(); bookRoot.add(book);
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.4), new THREE.MeshBasicMaterial({ map: canvasTex(128, 64, (c) => { const g = c.createRadialGradient(64, 32, 4, 64, 32, 60); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 64); }), transparent: true, depthWrite: false }));
shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.005; book.add(shadow);
// hard covers (board edges peeking out under the pages)
const boardMat = new THREE.MeshLambertMaterial({ color: '#5a189a' });
const boardR = new THREE.Mesh(new THREE.BoxGeometry(1.03, 0.012, 1.04), boardMat); boardR.position.set(0.515, -0.004, 0); book.add(boardR);
const boardL = boardR.clone(); boardL.position.x = -0.515; book.add(boardL);
boardR.castShadow = boardL.castShadow = true; boardR.receiveShadow = boardL.receiveShadow = true;
const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.04, 16, 1, false, Math.PI, Math.PI), boardMat); spine.rotation.x = Math.PI / 2; spine.position.y = -0.004; book.add(spine);
const edgeT = canvasTex(64, 256, (c) => { c.fillStyle = '#fbf3df'; c.fillRect(0, 0, 64, 256); for (let y = 0; y < 256; y += 2) { c.fillStyle = `rgba(150,120,80,${0.08 + Math.random() * 0.14})`; c.fillRect(0, y, 64, 1); } });
edgeT.wrapS = edgeT.wrapT = THREE.RepeatWrapping;
const edgeMat = new THREE.MeshStandardMaterial({ map: edgeT, roughness: 0.9 });
const blockR = new THREE.Mesh(new THREE.BoxGeometry(0.995, 1, 0.995), [edgeMat, edgeMat, new THREE.MeshBasicMaterial({ visible: false }), edgeMat, edgeMat, edgeMat]); book.add(blockR);
const blockL = blockR.clone(); book.add(blockL);
const gutterT = canvasTex(256, 8, (c) => { const g = c.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, 'rgba(40,20,10,0)'); g.addColorStop(0.42, 'rgba(40,20,10,.22)'); g.addColorStop(0.5, 'rgba(40,20,10,.38)'); g.addColorStop(0.58, 'rgba(40,20,10,.22)'); g.addColorStop(1, 'rgba(40,20,10,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 8); });
const gutter = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: gutterT, transparent: true, depthWrite: false })); book.add(gutter);
const catcher = new THREE.Mesh(new THREE.PlaneGeometry(2, 1).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.22 })); catcher.receiveShadow = true; book.add(catcher);
function updateBlocks() {
  const settledR = sheets.filter(s => s.t >= 1 && s.to === 0).length, settledL = sheets.filter(s => s.t >= 1 && s.to === Math.PI).length;
  const hR = Math.max(0.0005, settledR * EPS), hL = Math.max(0.0005, settledL * EPS);
  blockR.scale.y = hR; blockR.position.set(0.5, 0.004 + hR / 2, 0); blockR.visible = settledR > 1;
  blockL.scale.y = hL; blockL.position.set(-0.5, 0.004 + hL / 2, 0); blockL.visible = settledL > 1;
  const top = SHEETS * EPS + 0.008; gutter.position.y = top; gutter.visible = cur > 0 && cur < SHEETS && sheets.every(s => s.t >= 1);
  catcher.position.y = top + 0.001; catcher.position.x = cur === 0 ? 0.5 : cur === SHEETS ? -0.5 : 0; catcher.scale.x = cur === 0 || cur === SHEETS ? 0.5 : 1;
}

const loader = new THREE.TextureLoader();
const blank = canvasTex(4, 4, (c) => { c.fillStyle = '#fdf6e3'; c.fillRect(0, 0, 4, 4); });
let passportTex = null;
function drawPassport() {
  if (!passportTex) passportTex = canvasTex(1024, 1024, () => { });
  const c = passportTex.userData.canvas.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 1024); g.addColorStop(0, '#7b2cbf'); g.addColorStop(1, '#3c1361'); c.fillStyle = g; c.fillRect(0, 0, 1024, 1024);
  c.fillStyle = '#ffd23f'; c.font = `700 70px ${FONT}`; c.textAlign = 'center'; c.fillText('My Number Garden Stars', 512, 120);
  c.font = `500 36px ${FONT}`; c.fillStyle = '#fff'; c.fillText(`${[...stars].filter(s => typeof s === 'number').length} of 18 chapter stars collected`, 512, 180);
  CHAPTERS.forEach((name, i) => {
    const col = i % 2, row = Math.floor(i / 2), x = 70 + col * 470, y = 230 + row * 82, got = stars.has(i + 1);
    c.fillStyle = got ? '#ffd23f' : 'rgba(255,255,255,.18)'; c.beginPath(); c.roundRect(x, y, 440, 66, 33); c.fill();
    c.fillStyle = got ? '#3c1361' : '#fff'; c.font = `700 30px ${FONT}`; c.textAlign = 'left';
    c.fillText((got ? '★ ' : '☆ ') + (i + 1) + '. ' + (name.length > 22 ? name.slice(0, 21) + '…' : name), x + 22, y + 44);
  });
  passportTex.needsUpdate = true;
}
drawPassport();
const texCache = new Map();
function tex(i) {
  if (FILES[i] === 'passport') return passportTex;
  if (!texCache.has(i)) {
    const t = loader.load('pages/p-' + String(FILES[i]).padStart(2, '0') + '.jpg', () => { t.needsUpdate = true; });
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); texCache.set(i, t);
  }
  return texCache.get(i);
}

const SEG = 24, EPS = 0.0022;
const sheets = [];
for (let s = 0; s < SHEETS; s++) {
  const pos = new Float32Array((SEG + 1) * 2 * 3), uvF = [], uvB = [], idx = [];
  for (let j = 0; j <= SEG; j++) for (let r = 0; r < 2; r++) { const d = j / SEG; pos.set([d, 0, r ? 0.5 : -0.5], (j * 2 + r) * 3); uvF.push(d, r ? 0 : 1); uvB.push(1 - d, r ? 0 : 1); }
  for (let j = 0; j < SEG; j++) { const a = j * 2, b = j * 2 + 1, c = j * 2 + 2, d = j * 2 + 3; idx.push(a, b, c, c, b, d); }
  const pa = new THREE.BufferAttribute(pos, 3);
  const gF = new THREE.BufferGeometry(); gF.setAttribute('position', pa); gF.setAttribute('uv', new THREE.Float32BufferAttribute(uvF, 2)); gF.setIndex(idx);
  const gB = new THREE.BufferGeometry(); gB.setAttribute('position', pa); gB.setAttribute('uv', new THREE.Float32BufferAttribute(uvB, 2)); gB.setIndex(idx);
  const mF = new THREE.MeshBasicMaterial({ map: blank, side: THREE.FrontSide, toneMapped: false }), mB = new THREE.MeshBasicMaterial({ map: blank, side: THREE.BackSide, toneMapped: false });
  const g = new THREE.Group(); const front = new THREE.Mesh(gF, mF), back = new THREE.Mesh(gB, mB);
  front.userData.page = 2 * s; back.userData.page = 2 * s + 1; g.add(front, back); book.add(g);
  sheets.push({ g, pa, mF, mB, angle: 0, from: 0, to: 0, t: 1, stiff: s === 0 || s === SHEETS - 1 });
}
function bend(sh, A, k) {
  const p = sh.pa.array;
  for (let j = 0; j <= SEG; j++) {
    const d = j / SEG; let x, y;
    if (Math.abs(k) < 1e-4) { x = d * Math.cos(A); y = d * Math.sin(A); }
    else { x = (Math.sin(A + k * d) - Math.sin(A)) / k; y = (Math.cos(A) - Math.cos(A + k * d)) / k; }
    for (let r = 0; r < 2; r++) { const o = (j * 2 + r) * 3; p[o] = x; p[o + 1] = y; }
  }
  sh.pa.needsUpdate = true; sh.g.children[0].geometry.computeBoundingSphere(); sh.g.children[1].geometry.computeBoundingSphere();
}
let cur = 0; // number of turned sheets
function refreshTextures() {
  sheets.forEach((sh, s) => {
    const near = Math.abs(s - cur) <= 2 || Math.abs(s + 1 - cur) <= 2 || s === 0 || s === SHEETS - 1;
    const f = near ? tex(2 * s) : blank, b = near ? tex(2 * s + 1) : blank;
    if (sh.mF.map !== f) { sh.mF.map = f; sh.mF.needsUpdate = true; }
    if (sh.mB.map !== b) { sh.mB.map = b; sh.mB.needsUpdate = true; }
  });
  for (const [i, t] of texCache) { const s = Math.floor(i / 2); if (Math.abs(s - cur) > 4 && s !== 0 && s !== SHEETS - 1) { t.dispose(); texCache.delete(i); } }
  // prefetch next/prev spread images
  [2 * cur + 1, 2 * cur + 2, 2 * cur - 2, 2 * cur - 3].forEach(i => { if (i >= 0 && i < N && FILES[i] !== 'passport') tex(i); });
}
function layoutSheets(dt) {
  sheets.forEach((sh, s) => {
    if (sh.t < 1) sh.t = Math.min(1, sh.t + dt / 0.85);
    const e = sh.t < 0.5 ? 4 * sh.t ** 3 : 1 - (-2 * sh.t + 2) ** 3 / 2;
    sh.angle = sh.from + (sh.to - sh.from) * e;
    const dir = Math.sign(sh.to - sh.from) || 1, flex = Math.sin(e * Math.PI) * (sh.stiff ? 0.15 : 1.5);
    bend(sh, sh.angle, -dir * flex);
    const turned = sh.angle / Math.PI;
    const yR = (SHEETS - s) * EPS, yL = s * EPS;
    sh.g.position.y = 0.004 + yR + (yL - yR) * turned + Math.sin(turned * Math.PI) * 0.01; // sits above the cover boards
  });
}
const bookShift = { x: -0.5 };
function setCur(n, instant = false) {
  n = Math.max(0, Math.min(SHEETS, n)); if (n === cur && !instant) return;
  const old = cur; cur = n; sfx.page(); stopSpeech();
  sheets.forEach((sh, s) => {
    const target = s < cur ? Math.PI : 0;
    if (sh.to !== target || instant) {
      const delay = Math.abs(s - (old < cur ? old : cur)) * 0.06;
      sh.from = sh.angle; sh.to = target; sh.t = instant ? 1 : -Math.min(delay, 0.8);
    }
  });
  tween(bookShift, { x: cur === 0 ? -0.5 : cur === SHEETS ? 0.5 : 0 }, 0.8, 'inOut');
  refreshTextures(); updateUI(); startExperience();
  try { history.replaceState(null, '', location.pathname + location.search.replace(/[?&](ch|page|p)=\d+/g, '').replace(/^&/, '?') + '#page-' + cur); } catch (e) { try { location.hash = 'page-' + cur; } catch (e2) { } }
}
const next = () => setCur(cur + 1), prev = () => setCur(cur - 1);

/* ---------- experiences ---------- */
let active = null; // {ctx, host}
const expHost = new THREE.Group(); book.add(expHost);
let popOn = true;
function makeCtx(root, fx) {
  const ups = [];
  const ctx = {
    root, fx, alive: true, stars, done: false,
    say(t) { $('say').textContent = t; $('bubble').classList.add('show'); speak(t); },
    speak: (t, o) => speak(t, o),
    good(p) { sfx.good(); if (p) fx.emit(p, '#ffd23f', 40, 0.5); const w = ['Great job!', 'You got it!', 'Brilliant!', 'Yes!', 'Super smart!'][Math.floor(Math.random() * 5)]; $('say').textContent = w; speak(w); },
    oops() { sfx.oops(); $('say').textContent = 'Not quite, try again!'; speak('Try again!'); },
    award(id) { if (!stars.has(id)) { stars.add(id); saveStars(); drawPassport(); toast(typeof id === 'number' ? `★ Chapter ${id} star earned!` : '★ Bonus star earned!'); } },
    onUpdate(fn) { ups.push(fn); }, ups,
    next, goto: (n) => setCur(n), openLink: (it) => openLink(it), coverTex: tex(0),
  };
  const emit = fx.emit.bind(fx);
  fx.emit = (p, ...a) => emit(p.w ? root.worldToLocal(p.clone()) : p, ...a); // world positions (from wpos) become host-local
  return ctx;
}
function clearExperience() {
  stopVideo(); if (!active) return; active.ctx.alive = false; active.host.parent && active.host.parent.remove(active.host);
  active.host.traverse(o => { if (o.geometry) o.geometry.dispose(); }); active = null;
}
function startExperience(parent = expHost, spread = cur) {
  clearExperience();
  const key = SPREAD_EXP[spread]; $('bubble').classList.remove('show');
  if (!key || !popOn) { $('exptitle').textContent = key ? EXPERIENCES[key].title : ''; return; }
  const host = new THREE.Group(); parent.add(host);
  const fx = new FX(host); const ctx = makeCtx(host, fx);
  active = { ctx, host, key };
  $('exptitle').textContent = EXPERIENCES[key].title;
  try { EXPERIENCES[key].build(ctx); } catch (e) { console.error(e); }
  addMediaBar(host, key, spread);
  host.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
  host.scale.setScalar(0.001); const hs = 0.85; tween(host.scale, { x: hs, y: hs, z: hs }, 0.7, 'outBack');
}
function updateExperience(t, dt, cam) {
  if (!active) return; const { ctx, host } = active;
  ctx.ups.forEach(f => { try { f(t, dt); } catch (e) { } });
  ctx.fx.update(dt);
  const cp = cam.getWorldPosition(new THREE.Vector3());
  host.traverse(o => {
    if (o.userData.billboard) { const p = o.getWorldPosition(new THREE.Vector3()); const l = o.parent.worldToLocal(new THREE.Vector3(cp.x, p.y, cp.z)); o.lookAt(o.parent.localToWorld(l)); }
    if (o.userData.idle && !o.userData._idleOwned) o.userData.idle(t);
  });
}



/* ---------- music: Nia's songs play softly under the book and duck under narration ---------- */
const SONGS = [{ file: 'music/number-garden.mp3', title: 'Number Garden' }, { file: 'music/rocket-ship.mp3', title: 'Rocket Ship to Number Land' }];
const bgm = new Audio(); bgm.preload = 'none'; let song = 0, musicOn = true, musicVol = 0.32;
try { musicOn = localStorage.getItem('nia-music') !== 'off'; } catch (e) { }
function loadSong(i) { song = (i + SONGS.length) % SONGS.length; bgm.src = SONGS[song].file; $('songname').textContent = SONGS[song].title; }
bgm.addEventListener('ended', () => { loadSong(song + 1); if (musicOn) bgm.play().catch(() => { }); });
function setMusic(on) { musicOn = on; $('musicbtn').setAttribute('aria-pressed', on); try { localStorage.setItem('nia-music', on ? 'on' : 'off'); } catch (e) { }
  if (on) { if (!bgm.src) loadSong(0); bgm.play().catch(() => { }); toast('♪ Now playing: ' + SONGS[song].title); } else bgm.pause(); }
function nextSong() { loadSong(song + 1); if (musicOn) bgm.play().catch(() => { }); toast('♪ Now playing: ' + SONGS[song].title); }
function duckMusic(dt) { const talking = (window.speechSynthesis && speechSynthesis.speaking) || (video && !video.paused); const mv = sound.master * sound.music; const target = !sound.on ? 0 : talking ? mv * 0.25 : mv; bgm.volume += (target - bgm.volume) * Math.min(1, dt * 4); }

/* ---------- social and share ---------- */
// Add each channel's link here; channels with an empty url are hidden.
const SOCIAL = [
  { name: 'Instagram', url: '' }, { name: 'TikTok', url: '' }, { name: 'YouTube', url: '' }, { name: 'Facebook', url: '' },
  { name: 'PenGame Publishing', url: 'https://www.pengamepublishing.com' },
  { name: 'Get the book on Amazon', url: 'https://www.amazon.com/Number-Garden-Bright-Minds-Explorers/dp/B0GDCNBFYL/' },
];
const SITE_URL = 'https://mrimagemakers.github.io/NiaNumberGardenAR/';
async function shareBook() {
  const data = { title: 'Nia & the Number Garden AR Book', text: 'Read, play and explore the Number Garden in 3D and AR!', url: SITE_URL };
  try { if (navigator.share) { await navigator.share(data); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(SITE_URL); toast('Link copied! Paste it anywhere to share.'); } catch (e) { showSheet('Share the book', 'Copy this link: <b>' + SITE_URL + '</b>'); }
}
async function socialSheet() {
  if (xrSession) { xrSession.end(); await new Promise(r => setTimeout(r, 400)); }
  if (!(await grownUpGate())) return;
  const live = SOCIAL.filter(s => s.url);
  showSheet('Follow & share', live.map(s => `<a class="go" style="margin:0 6px 8px 0" href="${s.url}" target="_blank" rel="noopener">${s.name}</a>`).join('') +
    `<br><button class="go" id="sharebtn2" style="border:0;margin-top:4px">Share this book</button>`);
  const b = document.getElementById('sharebtn2'); if (b) b.onclick = shareBook;
}


/* ---------- settings, safety, privacy, grown-up check ---------- */
const seen = (k) => { try { return localStorage.getItem('nia-seen-' + k) === '1'; } catch (e) { return false; } };
const markSeen = (k) => { try { localStorage.setItem('nia-seen-' + k, '1'); } catch (e) { } };
// shows a notice once per device; resolves true when the reader continues
function notice(key, title, html, okText = 'I understand') {
  return new Promise((res) => {
    if (seen(key)) return res(true);
    $('sheet-h').textContent = title; $('sheet-b').innerHTML = html; $('sheet-a').style.display = 'none';
    const ok = $('sheet-x'), cancel = $('sheet-cancel');
    ok.textContent = okText; cancel.style.display = 'inline-flex'; $('sheet').classList.add('show');
    const done = (v) => { ok.onclick = hideSheet; cancel.onclick = null; cancel.style.display = 'none'; ok.textContent = 'OK'; $('sheet').classList.remove('show'); if (v) markSeen(key); res(v); };
    ok.onclick = () => done(true); cancel.onclick = () => done(false);
  });
}
const SAFETY = {
  ar: ['Before you use AR', `<b>Grown-ups: please stay with young children.</b><br>• Look around first and clear the space: no stairs, furniture edges, pets or roads nearby.<br>• Stay in one spot. Don't walk while looking at the screen.<br>• Take a break every 15 minutes, or sooner if eyes feel tired.<br>• The book has sparkles and flashing effects. If anyone has a history of seizures, check with a doctor first.<br>• The camera picture stays on this device. Nothing is recorded or uploaded.`],
  vr: ['Before you use VR', `<b>Grown-ups: please supervise.</b><br>• Follow your headset maker's age rating and safety guide.<br>• Set up your play boundary and clear the area.<br>• Sit down if you feel dizzy, and stop if you feel sick, have eye strain or a headache.<br>• Take a break every 15 minutes.<br>• The book has sparkles and flashing effects. If anyone has a history of seizures, check with a doctor first.`],
  glasses: ['Before you use smart glasses', `<b>Grown-ups: please supervise.</b><br>• Follow your glasses maker's age rating and safety guide. Many makers say 3D viewing is for older children and adults only.<br>• Sit down while you play. Never walk, ride or cross a road wearing glasses.<br>• Take a break every 15 minutes, or sooner if eyes feel tired. Stop if you feel dizzy or get a headache.<br>• If 3D looks doubled or blurry, turn 3D off and use the flat view.<br>• The book has sparkles and flashing effects. If anyone has a history of seizures, check with a doctor first.`],
  camera: ['Using the camera', `This mode shows your camera picture behind the 3D garden.<br>• The camera picture stays on this device. Nothing is recorded, saved or uploaded.<br>• Your browser will ask for camera permission. You can say no and still read the book.<br>• Stay aware of your surroundings while holding your phone up.<br>• Grown-ups: please stay with young children.`],
};
async function safetyGate(kind) { const [t, h] = SAFETY[kind]; return notice('safety-' + kind, t, h, "We're ready"); }
// simple grown-up check before leaving the book
let gateOK = false;
function grownUpGate() {
  return new Promise((res) => {
    if (gateOK) return res(true);
    const a = 6 + Math.floor(Math.random() * 7), b = 5 + Math.floor(Math.random() * 7);
    $('sheet-h').textContent = 'Ask a grown-up'; $('sheet-a').style.display = 'none';
    $('sheet-b').innerHTML = `This button opens another website.<br><b>Grown-ups:</b> what is ${a} × ${b}?<br><input id="gate-in" inputmode="numeric" autocomplete="off" aria-label="Answer" style="font:inherit;font-size:20px;width:120px;margin-top:10px;padding:8px 12px;border-radius:12px;border:3px solid #7b2cbf">`;
    const ok = $('sheet-x'), cancel = $('sheet-cancel'); ok.textContent = 'Continue'; cancel.style.display = 'inline-flex'; $('sheet').classList.add('show');
    setTimeout(() => { const i = $('gate-in'); i && i.focus(); }, 50);
    const done = (v) => { ok.onclick = hideSheet; cancel.style.display = 'none'; ok.textContent = 'OK'; if (!v) hideSheet(); res(v); };
    ok.onclick = () => { if (+($('gate-in').value || '').trim() === a * b) { gateOK = true; done(true); } else { $('gate-in').value = ''; $('gate-in').placeholder = 'Try again'; } };
    cancel.onclick = () => done(false);
  });
}
function privacyHTML() {
  return `<b>Made for children, with grown-ups in mind.</b><br><br>
<b>What we save:</b> chapter stars, sound settings and which notices you've seen. They are saved only in this browser (local storage) so the book remembers you. Nothing is sent to us. There are <b>no ads, no accounts, no tracking or advertising cookies, and no analytics</b>.<br><br>
<b>Camera:</b> used only when you choose Camera, AR or Scan my book. The picture is processed on this device and is never recorded or uploaded.<br><br>
<b>Voice:</b> read-aloud uses your device's built-in voice. Nothing you say is heard; the book never uses the microphone.<br><br>
<b>Other services:</b> the 3D engine and fonts load from jsDelivr and Google Fonts, and the site is hosted on GitHub Pages. Like any website, these services may receive your IP address when files load.<br><br>
<b>Outside links:</b> buttons to other websites and stores ask a grown-up question first.<br><br>
<b>Safety:</b> grown-ups, please supervise AR and VR, clear the play space, and take breaks every 15 minutes. The book has sparkles and flashing effects; if anyone has a history of seizures, check with a doctor first.<br><br>
<button class="go" id="cleardata" style="border:0">Erase saved stars and settings</button><br><br>
<small>© 2026 PenGame Publishing, LLC · Bright Minds Explorers. Nia & the Number Garden, its story, art and characters © Darnell Clark. All rights reserved.<br>PenGame Publishing, LLC · 260 Peachtree Street, Suite 2229, Atlanta, GA 30303 · pengamepublishing.com</small>`;
}
function showPrivacy() {
  showSheet('Privacy & safety', privacyHTML());
  const b = document.getElementById('cleardata');
  if (b) b.onclick = () => { try { Object.keys(localStorage).filter(k => k.startsWith('nia-')).forEach(k => localStorage.removeItem(k)); } catch (e) { } stars.clear(); drawPassport(); updateUI(); b.textContent = 'Erased'; b.disabled = true; };
}
function openSettings() {
  const row = (id, label, val) => `<label style="display:grid;grid-template-columns:110px 1fr 46px;align-items:center;gap:10px;margin:8px 0"><span>${label}</span><input type="range" id="${id}" min="0" max="100" value="${Math.round(val * 100)}" style="width:100%;accent-color:#7b2cbf;height:28px"><b id="${id}-v">${Math.round(val * 100)}</b></label>`;
  showSheet('Sound & settings', row('v-master', 'All sound', sound.master) + row('v-music', 'Music', sound.music) + row('v-voice', 'Voice', sound.voice) + row('v-sfx', 'Effects', sound.sfx) +
    `<label style="display:grid;grid-template-columns:110px 1fr 46px;align-items:center;gap:10px;margin:8px 0"><span>Reading speed</span><input type="range" id="v-rate" min="60" max="120" value="${Math.round(sound.rate * 100)}" style="width:100%;accent-color:#1f9d55;height:28px"><b id="v-rate-v">${Math.round(sound.rate * 100)}</b></label>` +
    `<button class="go" id="v-test" style="border:0;margin-top:6px">Test sound</button> <button class="go" id="v-privacy" style="border:0;margin-top:6px;background:#7b2cbf">Privacy & safety</button>`);
  for (const k of ['master', 'music', 'voice', 'sfx', 'rate']) { const el = $('v-' + k); el.oninput = () => { sound[k] = el.value / 100; $('v-' + k + '-v').textContent = el.value; if (video) video.volume = Math.min(1, sound.master); saveSound(); }; }
  $('v-test').onclick = () => { sfx.good(); speak('One, two, three. The Number Garden sounds great!'); };
  $('v-privacy').onclick = showPrivacy;
}


/* ---------- iPhone / iPad AR: Apple AR Quick Look with a USDZ snapshot of the current page ---------- */
const quickLookOK = (() => { try { return document.createElement('a').relList.supports('ar'); } catch (e) { return false; } })();
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function stdMat(m, color) {
  if (!m) return new THREE.MeshStandardMaterial({ color: '#ffffff' });
  return new THREE.MeshStandardMaterial({ color: color || (m.color ? m.color.clone() : new THREE.Color('#ffffff')), map: m.map || null,
    roughness: m.roughness ?? 0.6, metalness: m.metalness ?? 0, emissive: m.emissive ? m.emissive.clone() : new THREE.Color(0), emissiveIntensity: m.emissiveIntensity ?? 1,
    transparent: !!m.transparent && (m.opacity ?? 1) < 0.99, opacity: m.opacity ?? 1, alphaTest: m.alphaTest || (m.map && m.transparent ? 0.3 : 0) });
}
// copy one mesh into export space (current pose for skinned meshes, baked transforms)
function bakeMesh(o, rel, out) {
  const src = o.geometry; const n = src.attributes.position.count;
  const pos = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { o.getVertexPosition(i, v); v.applyMatrix4(rel); pos.set([v.x, v.y, v.z], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (src.attributes.uv) g.setAttribute('uv', src.attributes.uv.clone()); if (src.index) g.setIndex(src.index.clone());
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  const col = src.attributes.color;
  if (col && mats[0] && mats[0].vertexColors && !mats[0].map) { // split vertex-coloured meshes into flat colour pieces
    const idx = src.index ? src.index.array : [...Array(n).keys()], buckets = new Map(), c = new THREE.Color();
    for (let t = 0; t < idx.length; t += 3) { c.setRGB(0, 0, 0); for (let k = 0; k < 3; k++) { const j = idx[t + k]; c.r += col.getX(j) / 3; c.g += col.getY(j) / 3; c.b += col.getZ(j) / 3; }
      const key = [c.r, c.g, c.b].map(x => Math.round(x * 4)).join(','); if (!buckets.has(key)) buckets.set(key, { c: c.clone(), list: [] }); buckets.get(key).list.push(idx[t], idx[t + 1], idx[t + 2]); }
    for (const { c: bc, list } of buckets.values()) { // compact: keep only the vertices this colour piece uses
      if (list.length < 9) continue;
      const map = new Map(), P = [], I = [];
      for (const j of list) { if (!map.has(j)) { map.set(j, map.size); P.push(pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]); } I.push(map.get(j)); }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setIndex(I); gg.computeVertexNormals();
      out.add(new THREE.Mesh(gg, stdMat(mats[0], bc))); }
    return;
  }
  g.computeVertexNormals();
  if (src.groups && src.groups.length && mats.length > 1) src.groups.forEach(gr => g.addGroup(gr.start, gr.count, gr.materialIndex));
  out.add(new THREE.Mesh(g, mats.length > 1 ? mats.map(m => stdMat(m)) : stdMat(mats[0])));
}
async function buildUSDZ() {
  const { USDZExporter } = await import('three/addons/exporters/USDZExporter.js');
  const out = new THREE.Group(); book.updateMatrixWorld(true);
  const toBook = new THREE.Matrix4().copy(book.matrixWorld).invert();
  // the open spread (or the cover) as two flat pages on a purple board
  const pageGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const addPage = (i, x) => { if (i < 0 || i >= N) return; const m = new THREE.Mesh(pageGeo, new THREE.MeshStandardMaterial({ map: tex(i), roughness: 0.85 })); m.position.set(x, 0.012, 0); out.add(m); };
  const shift = cur === 0 ? 0.5 : cur === SHEETS ? -0.5 : 0;
  if (cur === 0) addPage(0, 0.5); else if (cur === SHEETS) addPage(N - 1, -0.5); else { addPage(2 * cur - 1, -0.5); addPage(2 * cur, 0.5); }
  const board = new THREE.Mesh(new THREE.BoxGeometry(cur === 0 || cur === SHEETS ? 1.03 : 2.06, 0.02, 1.04), new THREE.MeshStandardMaterial({ color: '#5a189a', roughness: 0.5 }));
  board.position.set(cur === 0 ? 0.5 : cur === SHEETS ? -0.5 : 0, 0, 0); out.add(board);
  // the pop-up scene: meshes plus labels turned into flat signs
  if (active) {
    active.host.updateMatrixWorld(true);
    active.host.traverse(o => {
      let vis = true; for (let p = o; p; p = p.parent) if (p.visible === false || p.userData.noExport) { vis = false; break; } if (!vis || o.isPoints || o.isLine) return;
      const rel = new THREE.Matrix4().multiplyMatrices(toBook, o.matrixWorld);
      if (o.isMesh && !o.isInstancedMesh) bakeMesh(o, rel, out);
      else if (o.isSprite && o.material.map) { const p = new THREE.Vector3(), s = new THREE.Vector3(); rel.decompose(p, new THREE.Quaternion(), s);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: o.material.map, transparent: true, alphaTest: 0.3, roughness: 0.8 })); m.position.copy(p); m.scale.set(s.x, s.y, 1); m.rotation.x = -0.35; out.add(m); }
    });
  }
  const root = new THREE.Group(); out.position.x = -shift; out.scale.setScalar(1); root.add(out); root.scale.setScalar(0.16); // about 32 cm across for an open spread
  root.updateMatrixWorld(true);
  return await new USDZExporter().parse(root, { quickLookCompatible: true, ar: { anchoring: { type: 'plane' }, planeAnchoring: { alignment: 'horizontal' } } });
}
let qlURL = null;
async function startQuickLook() {
  if (!(await safetyGate('ar'))) return;
  showSheet('Building your AR scene…', 'Packing this page and its pop-up for Apple AR. This takes a few seconds.');
  try {
    const data = await buildUSDZ();
    if (qlURL) URL.revokeObjectURL(qlURL);
    qlURL = URL.createObjectURL(new Blob([data], { type: 'model/vnd.usdz+zip' }));
    const title = active ? EXPERIENCES[active.key].title : 'Nia & the Number Garden';
    showSheet('Ready for AR', `Tap the picture to place <b>${title}</b> on a table or the floor. Pinch to resize and drag to move it.<br><br>
      <a id="ql-link" rel="ar" href="${qlURL}" download="nia-number-garden.usdz" style="display:inline-block;border-radius:18px;overflow:hidden;border:4px solid #7b2cbf"><img src="pages/p-01.jpg" alt="Open in AR" style="width:180px;display:block"></a><br>
      <small>Tip: AR Quick Look shows the scene as a still 3D model. To play the math games in your room, use Camera.</small>`);
  } catch (e) { console.warn(e); showSheet('AR could not start', 'This device could not build the AR scene. Try Camera instead.'); }
}

/* ---------- in-AR media bar: videos, games, links, replay ---------- */
const VIDEO = { cover: 'gate', welcome: 'gwenda', map: 'character', butterfly: 'flowers', gate: 'gate', friends: 'gate', bridge: 'flowers', carlo: 'count10',
  subby: 'snail', shapes: 'greenhouse', bloom: 'flowers', milly: 'moth', everywhere: 'character', pattern: 'flowers', measure: 'flowers', time: 'gwenda',
  theater: 'character', market: 'money', skippy: 'squirrel', meet_freddy_addie: 'gate', meet_gwenda_carlo: 'gwenda', meet_milly_skippy: 'moth', meet_butterfly: 'flowers', heart: 'gwenda', goodbye: 'leaving', dreams: 'night', draw: 'night', design: 'greenhouse', sumgame: 'count10',
  parade: 'character', passport: 'goodbye', finale: 'goodbye' };
const HUB = 'https://mrimagemakers.github.io/NiaNumberGardenAR/hub/';
const GAMES = [
  { page: 50, title: "Nia's Number Dash XR", sub: 'Race through math worlds', url: HUB },
  { page: 51, title: "Addie's Tool Slice Math Dash", sub: 'Slice tools that make the target', url: HUB, inBook: 24 },
  { page: 52, title: "Nia's Bloom & Sum", sub: 'Grow flowers, solve math', url: HUB, inBook: 25 },
  { page: 49, title: "Nia's Learning Hub", sub: 'Stories, videos, music, academy', url: HUB },
  { page: 8, title: "Nia's VR World", sub: 'Explore the Magic Number Garden in 3D and VR', url: 'https://mrimagemakers.github.io/NiasVRWorld/' },
  { page: 6, title: 'Bright Minds Explorers World', sub: 'K–5 learning world with 17 Number Garden games', url: 'https://mrimagemakers.github.io/brightmindsacademy/' },
];
const LINKS = [
  { page: 49, title: 'Activity Hub', sub: 'Games, read-alongs and activities for every chapter', url: HUB },
  { page: 48, title: 'Coloring & Workbook', sub: 'The companion coloring and workbook flipbook', url: 'https://heyzine.com/flip-book/8b4e688d51.html' },
  { page: 61, title: 'Get the Book', sub: 'Find Nia & the Number Garden on Amazon', url: 'https://www.amazon.com/Number-Garden-Bright-Minds-Explorers/dp/B0GDCNBFYL/' },
  { page: 4, title: 'PenGame Publishing', sub: 'More books from Bright Minds Explorers', url: 'https://www.pengamepublishing.com' },
];
async function openLink(item) {
  if (xrSession) { xrSession.end(); await new Promise(r => setTimeout(r, 400)); } else if (mode === 'scan') stopScan();
  if (!(await grownUpGate())) return;
  const go = () => { $('sheet-a').href = item.url; $('sheet-a').textContent = 'Open ' + item.title; $('sheet-a').style.display = 'inline-flex';
    showSheet(item.title, item.sub + '.<br><small>' + item.url.replace(/^https?:\/\//, '') + '</small>'); };
  if (xrSession) { xrSession.end(); setTimeout(go, 400); } else if (mode === 'scan') { stopScan(); go(); } else go();
}
let video = null;
function stopVideo() { if (video) { video.pause(); video.removeAttribute('src'); video.load(); video = null; } }
function pageThumb(p) { const t = loader.load('pages/p-' + String(p).padStart(2, '0') + '.jpg'); t.colorSpace = THREE.SRGBColorSpace; return t; }
function addMediaBar(host, key, spread) {
  const bar = new THREE.Group(); bar.position.set(0, 1.2, -0.3); bar.userData.noExport = true; host.add(bar);
  const panel = new THREE.Group(); panel.userData.noExport = true; host.add(panel); // video screen / game cards appear here
  const clearPanel = () => { stopVideo(); panel.clear(); };
  const btn = (txt, x, fn, bg = '#ffffff') => { const b = labelSprite(txt, bg); b.position.set(x, 0, 0); b.userData.onTap = () => { sfx.pop(); fn(); }; bar.add(b); return b; };
  const items = [];
  const playClip = (name) => {
    clearPanel(); video = document.createElement('video');
    Object.assign(video, { src: 'videos/' + name + '.mp4', loop: true, playsInline: true, crossOrigin: 'anonymous', muted: !sound.on }); video.volume = Math.min(1, sound.master);
    video.setAttribute('playsinline', ''); video.setAttribute('webkit-playsinline', '');
    const v = video; v.play().catch(() => { v.muted = true; v.dataset.needsUnmute = sound.on ? '1' : ''; v.play().catch(() => { }); });
    const vt = new THREE.VideoTexture(video); vt.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Group(); scr.userData.billboard = true; scr.position.set(0, 0.55, 0.12);
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), new THREE.MeshBasicMaterial({ color: '#5a189a' })); scr.add(frame);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshBasicMaterial({ map: vt })); sc.position.z = 0.002; scr.add(sc);
    sc.userData.onTap = () => { if (video.paused) video.play(); else video.pause(); };
    const x = labelSprite('✕ Close', '#ffd23f'); x.position.set(0, -0.38, 0.01); x.userData.onTap = clearPanel; scr.add(x);
    panel.add(scr); scr.scale.setScalar(0.01); tween(scr.scale, { x: 1, y: 1, z: 1 }, 0.5, 'outBack');
  };
  host.userData.watch = playClip;
  if (VIDEO[key]) items.push(['▶ Watch', () => playClip(VIDEO[key])]);
  items.push(['Games', () => cards(GAMES, 'Tap a game to play')]);
  items.push(['Links', () => cards(LINKS, 'Tap to open')]);
  items.push(['♪ Music', () => { if (!musicOn) setMusic(true); else nextSong(); }]);
  items.push(['Follow', () => socialSheet()]);
  items.push(['↺ Replay', () => { clearPanel(); startExperience(host.parent, spread); }]);
  const W = 0.33; items.forEach(([t, f], i) => btn(t, (i - (items.length - 1) / 2) * W, f, i === 0 && VIDEO[key] ? '#ffd23f' : '#ffffff'));
  function cards(list, title) {
    clearPanel();
    const g = new THREE.Group(); g.position.set(0, 0.5, 0.15); g.userData.billboard = true; panel.add(g);
    const h = labelSprite(title, '#5a189a', '#ffffff'); h.position.set(0, 0.32, 0); g.add(h);
    const cols = Math.min(4, list.length);
    list.forEach((it, i) => {
      const c = new THREE.Group(); const row = Math.floor(i / cols), inRow = Math.min(cols, list.length - row * cols); c.position.set((i % cols - (inRow - 1) / 2) * 0.36, -row * 0.62, 0);
      const img = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), new THREE.MeshBasicMaterial({ map: pageThumb(it.page) })); c.add(img);
      const border = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ color: '#ffd23f' })); border.position.z = -0.002; c.add(border);
      const cap = labelSprite(it.title.length > 18 ? it.title.slice(0, 17) + '…' : it.title, '#ffffff', '#3c1361', 0.032); cap.position.set(0, -0.21, 0.01); c.add(cap);
      img.userData.onTap = () => openLink(it);
      if (it.inBook) { const pb = labelSprite('Play here', '#1f9d55', '#ffffff', 0.032); pb.position.set(0, -0.27, 0.01); pb.userData.onTap = () => setCur(it.inBook); c.add(pb); }
      c.scale.setScalar(0.01); setTimeout(() => tween(c.scale, { x: 1, y: 1, z: 1 }, 0.45, 'outBack'), i * 80); g.add(c);
    });
    const x = labelSprite('✕ Close', '#ffd23f'); x.position.set(0, -0.36 - Math.floor((list.length - 1) / cols) * 0.62, 0.01); x.userData.onTap = clearPanel; g.add(x);
    if (list.length > cols) g.position.y += 0.31;
  }
}
function labelSprite(text, bg = '#ffffff', fg = '#3c1361', size = 0.056) {
  const fs = 64, pad = 22, c0 = document.createElement('canvas').getContext('2d'); c0.font = `700 ${fs}px ${FONT}`;
  const w = Math.ceil(c0.measureText(text).width + pad * 2), h = fs + pad * 1.4;
  const t = canvasTex(w, h, (c) => { c.beginPath(); c.roundRect(3, 3, w - 6, h - 6, h / 2 - 3); c.fillStyle = bg; c.fill(); c.lineWidth = 6; c.strokeStyle = '#5a189a'; c.stroke(); c.font = `700 ${fs}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fg; c.fillText(text, w / 2, h / 2 + 3); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); const k = size / fs; s.scale.set(w * k, h * k, 1); s.renderOrder = 15; return s;
}

// iPad only lets a video play with sound from the end of a tap, so a clip started on touch-down
// begins muted and gets its sound back as the finger lifts.
function unmuteVideo() {
  if (!video || video.dataset.needsUnmute !== '1' || !sound.on) return;
  const v = video; v.dataset.needsUnmute = ''; v.muted = false;
  v.play().catch(() => { v.muted = true; v.play().catch(() => { }); });
}
['pointerup', 'touchend', 'click'].forEach(ev => addEventListener(ev, unmuteVideo, true));

/* ---------- input: taps, drags, XR controllers ---------- */
const ray = new THREE.Raycaster();
function findHandler(o, key) { while (o) { if (o.userData[key]) return o; o = o.parent; } return null; }
function pick(rc, roots) {
  const hits = rc.intersectObjects(roots, true).filter(h => h.object.visible !== false && !(h.object.isPoints));
  for (const h of hits) { const t = findHandler(h.object, 'onTap') || findHandler(h.object, 'onDrag'); if (t) return { h, t }; }
  return { h: hits[0] || null, t: null };
}
let dragTarget = null, downAt = null;
function pointerRay(e, cam, el) { const r = el.getBoundingClientRect(); let fx = (e.clientX - r.left) / r.width; if (glasses.on && glasses.sbs && el === canvas) fx = (fx * 2) % 1; ray.setFromCamera(new THREE.Vector2(fx * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), cam); ray.camera = cam; return ray; }
function handleDown(rc, roots) {
  sfx.unlock();
  const { h, t } = pick(rc, roots);
  if (t && t.userData.onDrag) { dragTarget = t; t.userData.onDrag(h, 'start'); return true; }
  if (t && t.userData.onTap) { const r = findHandler(h.object, 'react'); if (r) r.userData.react(Math.random() < 0.6 ? 'wave' : 'cheer'); t.userData.onTap(h); return true; }
  return false;
}
function handleMove(rc) { if (!dragTarget) return; const hits = rc.intersectObject(dragTarget, true); dragTarget.userData.onDrag(hits[0] || null, 'move'); }
function handleUp() { if (dragTarget) { dragTarget.userData.onDrag(null, 'end'); dragTarget = null; } }
function pageTapFallback(rc) { // tap a page's outer half to turn it
  const hits = rc.intersectObjects(sheets.map(s => s.g), true); if (!hits.length) return;
  const lp = book.worldToLocal(hits[0].point.clone()); if (lp.x > 0.55) next(); else if (lp.x < -0.55) prev();
}
canvas.addEventListener('pointerdown', (e) => {
  if (mode === 'xr') return;
  const rc = pointerRay(e, camera, canvas);
  downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (handleDown(rc, [expHost, navGroup])) { controls.enabled = false; canvas.setPointerCapture(e.pointerId); }
}, { capture: true });
canvas.addEventListener('pointermove', (e) => { if (dragTarget) handleMove(pointerRay(e, camera, canvas)); });
canvas.addEventListener('pointerup', (e) => {
  const wasDrag = !!dragTarget; handleUp(); controls.enabled = mode !== 'xr' && !gyroLive();
  if (!wasDrag && downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 8 && performance.now() - downAt.t < 350 && (controls.enabled || gyroLive())) pageTapFallback(pointerRay(e, camera, canvas));
  downAt = null;
});

// 3D page-turn arrows (work in every mode, including VR where there is no HTML)
const navGroup = new THREE.Group(); book.add(navGroup);
function arrow(dir) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, (c) => { c.fillStyle = '#7b2cbf'; c.beginPath(); c.arc(64, 64, 58, 0, 7); c.fill(); c.lineWidth = 8; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(64 + dir * 26, 64); c.lineTo(64 - dir * 16, 38); c.lineTo(64 - dir * 16, 90); c.fill(); }), depthWrite: false }));
  s.scale.setScalar(0.14); s.position.set(dir * 1.13, 0.08, 0.38); s.userData.onTap = () => dir > 0 ? next() : prev(); navGroup.add(s); return s;
}
const navR = arrow(1), navL = arrow(-1);

/* ---------- modes: book (default), AR (WebXR), VR (WebXR), camera window, scan printed book ---------- */
let mode = 'book', xrSession = null, hitSource = null, placed = false;
const reticle = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.09, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f' }));
reticle.matrixAutoUpdate = false; reticle.visible = false; scene.add(reticle);
const controllers = [0, 1].map(i => {
  const c = renderer.xr.getController(i); scene.add(c);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: '#ffd23f' }));
  line.scale.z = 3; line.visible = false; c.add(line); c.userData.line = line;
  const ctrlRay = () => { const m = new THREE.Matrix4().extractRotation(c.matrixWorld); ray.ray.origin.setFromMatrixPosition(c.matrixWorld); ray.ray.direction.set(0, 0, -1).applyMatrix4(m); ray.camera = renderer.xr.getCamera(); return ray; };
  c.addEventListener('selectstart', () => {
    if (mode !== 'xr') return;
    if (xrKind === 'ar' && !placed) { if (reticle.visible) { bookRoot.position.setFromMatrixPosition(reticle.matrix); const cp = renderer.xr.getCamera().getWorldPosition(new THREE.Vector3()); bookRoot.rotation.y = Math.atan2(cp.x - bookRoot.position.x, cp.z - bookRoot.position.z); bookRoot.visible = true; placed = true; reticle.visible = false; toast('Book placed! Tap the magic to play.'); startExperience(); } return; }
    const rc = ctrlRay(); c.userData.selecting = true;
    if (!handleDown(rc, [expHost, navGroup])) pageTapFallback(rc);
  });
  c.addEventListener('selectend', () => { c.userData.selecting = false; handleUp(); });
  c.userData.ray = ctrlRay;
  return c;
});
let xrKind = null, xrGlasses = false, autoPlace = false;
$('ui').addEventListener('beforexrselect', (e) => { if (e.target.closest('button')) e.preventDefault(); });
async function startXR(kind) {
  if (navigator.xr && kind !== 'glasses' && !(await safetyGate(kind))) return;
  if (!navigator.xr) return notSupported(kind);
  if (mode === 'camera') stopCamera();
  try {
    let sessType = kind === 'ar' ? 'immersive-ar' : 'immersive-vr', glassesXR = false;
    if (kind === 'glasses') { glassesXR = true; kind = (await navigator.xr.isSessionSupported('immersive-ar').catch(() => false)) ? 'ar' : 'vr'; sessType = 'immersive-' + kind; }
    const opts = glassesXR
      ? { optionalFeatures: ['local-floor', 'hand-tracking', 'hit-test', 'layers'] } // headsets and XR glasses: hands, pinch, gaze-and-pinch
      : kind === 'ar'
      ? { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay', 'local-floor', 'hand-tracking'], domOverlay: { root: $('ui') } }
      : { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] };
    const session = await navigator.xr.requestSession(sessType, opts);
    xrSession = session; xrKind = kind; mode = 'xr'; placed = false; xrGlasses = glassesXR;
    renderer.xr.setReferenceSpaceType('local-floor');
    await renderer.xr.setSession(session);
    document.body.classList.add('xr', 'xr-' + kind);
    if (kind === 'ar') {
      world.visible = false; scene.fog = null; scene.background = null; bookRoot.scale.setScalar(0.24); bookRoot.visible = false;
      if (glassesXR) { autoPlace = true; controllers.forEach(c => c.userData.line.visible = true); toast('Pinch, tap or pull the trigger to play. Point at the arrows to turn pages.'); }
      else { session.requestReferenceSpace('viewer').then(vs => session.requestHitTestSource({ space: vs })).then(s => hitSource = s).catch(() => { });
      toast('Move your phone slowly, then tap the yellow ring to place the book.'); }
    } else {
      world.visible = true; bookRoot.scale.setScalar(0.45); bookRoot.position.set(0, 0.95, -0.55); bookRoot.rotation.set(0.35, 0, 0);
      controllers.forEach(c => c.userData.line.visible = true);
    }
    session.addEventListener('end', endXR);
  } catch (e) { console.warn(e); notSupported(kind, e); }
}
function endXR() {
  mode = 'book'; xrSession = null; hitSource = null; reticle.visible = false; xrGlasses = false; autoPlace = false; caption.visible = false; world.visible = true; scene.fog = worldFog;
  bookRoot.position.set(0, 0, 0); bookRoot.rotation.set(0, 0, 0); bookRoot.scale.setScalar(1); bookRoot.visible = true;
  controllers.forEach(c => c.userData.line.visible = false);
  document.body.classList.remove('xr', 'xr-ar', 'xr-vr'); resize();
}
function notSupported(kind, e) {
  if (kind === 'glasses') return showSheet('No XR glasses found', 'This browser did not offer an immersive session. On display glasses (XREAL Air, VITURE, Rokid, RayNeo) choose <b>Display glasses</b> instead. On Apple Vision Pro, open this page in Safari.');
  const framed = window.top !== window.self;
  showSheet(kind === 'ar' ? 'AR needs a phone or headset' : 'VR needs a headset',
    (framed ? 'This preview runs inside a protected frame that blocks the camera and WebXR. Open the published book at mrimagemakers.github.io/NiaNumberGardenAR to use it.<br><br>' : '') +
    (kind === 'ar' ? 'Room-scale AR works in Chrome on Android and on Meta Quest. On iPhone and iPad, open this page in <b>Safari</b> to use Apple AR, or use <b>Camera</b> or <b>Scan my book</b>.' : 'VR works in the Meta Quest browser and other WebXR headsets.'));
}

// Camera "magic window": the garden floats over the live camera (iPad and iPhone friendly).
// Where the device has a gyroscope, the book stays put in the room as you move the tablet around it.
let camStream = null, gyro = null;
const camSaved = { pos: new THREE.Vector3(), q: new THREE.Quaternion() };
const gq = { e: new THREE.Euler(), dev: new THREE.Quaternion(), yaw: new THREE.Quaternion(), scr: new THREE.Quaternion(),
  fix: new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)), z: new THREE.Vector3(0, 0, 1), y: new THREE.Vector3(0, 1, 0), dir: new THREE.Vector3(0, 0.62, 1).normalize() };
function gyroLive() { return mode === 'camera' && !!(gyro && gyro.data); }
async function askMotion() { // iPad and iPhone ask for permission; it must be the first thing a tap does
  const D = window.DeviceOrientationEvent; if (!D) return false;
  if (typeof D.requestPermission === 'function') { try { return (await D.requestPermission()) === 'granted'; } catch (e) { return false; } }
  return true;
}
function screenAngle() { return typeof window.orientation === 'number' ? window.orientation : (screen.orientation && screen.orientation.angle) || 0; }
function onOrient(e) {
  if (!gyro || e.alpha == null || e.beta == null) return;
  if (!gyro.data) { controls.enabled = false; document.body.classList.add('gyro'); toast('Move around: the book stays on your table. Pinch to zoom.'); }
  gyro.data = { a: e.alpha, b: e.beta, g: e.gamma || 0 };
}
function applyGyro() {
  const d = gyro.data, R = THREE.MathUtils.degToRad;
  gq.e.set(R(d.b), R(d.a), -R(d.g), 'YXZ'); gq.dev.setFromEuler(gq.e).multiply(gq.fix).multiply(gq.scr.setFromAxisAngle(gq.z, -R(screenAngle())));
  if (gyro.heading == null) { // put the book straight ahead of wherever the tablet points first
    let f = new THREE.Vector3(0, 0, -1).applyQuaternion(gq.dev);
    if (Math.hypot(f.x, f.z) < 0.35) f = new THREE.Vector3(0, 1, 0).applyQuaternion(gq.dev); // held flat over the table: the top edge points ahead
    gyro.heading = Math.atan2(-f.x, -f.z);
  }
  camera.quaternion.copy(gq.yaw.setFromAxisAngle(gq.y, -gyro.heading)).multiply(gq.dev);
  camera.position.copy(controls.target).addScaledVector(gq.dir, gyro.dist);
}
const touchGap = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
let pinch = null;
canvas.addEventListener('touchstart', (e) => { if (gyroLive() && e.touches.length === 2) pinch = { d: touchGap(e), k: gyro.dist }; }, { passive: true });
canvas.addEventListener('touchmove', (e) => { if (pinch && gyroLive() && e.touches.length === 2) gyro.dist = THREE.MathUtils.clamp(pinch.k * pinch.d / touchGap(e), 1.1, 4.5); }, { passive: true });
canvas.addEventListener('touchend', (e) => { if (e.touches.length < 2) pinch = null; });
function setCamButtons(on) { $('cam').setAttribute('aria-pressed', on); }
let camBusy = false;
async function startCamera() {
  if (camBusy || mode === 'camera') return; camBusy = true;
  const motionOk = await askMotion(); // ask before the camera so the iPad still counts it as part of the tap
  try {
    if (mode === 'scan') stopScan();
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    const v = $('camvid'); v.muted = true; v.setAttribute('playsinline', ''); v.srcObject = camStream; await v.play();
    camSaved.pos.copy(camera.position); camSaved.q.copy(camera.quaternion);
    mode = 'camera'; world.visible = false; scene.fog = null; document.body.classList.add('camera'); setCamButtons(true);
    gyro = { data: null, heading: null, dist: 2.3 };
    if (motionOk) addEventListener('deviceorientation', onOrient);
    toast(motionOk ? 'Point your camera at a table. Tap the magic to play!' : 'Drag to look around the pop-up. Tap the magic to play!');
    if (!motionOk && IS_IOS) setTimeout(() => toast('Tip: allow Motion & Orientation so the book stays in your room.'), 3400);
  } catch (e) {
    console.warn(e); if (camStream) camStream.getTracks().forEach(t => t.stop()); camStream = null;
    showSheet('Camera not available', (window.top !== window.self ? 'This preview blocks the camera. ' : '') + 'Open the book in Safari or Chrome and allow camera access to see the garden pop up in your room. On iPad: Settings › Safari › Camera › Allow.');
  } finally { camBusy = false; }
}
function stopCamera() {
  removeEventListener('deviceorientation', onOrient);
  if (camStream) camStream.getTracks().forEach(t => t.stop()); camStream = null; $('camvid').srcObject = null;
  const was = mode === 'camera'; gyro = null; pinch = null; document.body.classList.remove('camera', 'gyro'); setCamButtons(false);
  if (was) { mode = 'book'; world.visible = true; scene.fog = worldFog; camera.position.copy(camSaved.pos); camera.quaternion.copy(camSaved.q); controls.enabled = true; controls.update(); }
}
$('recenter').onclick = () => { if (gyro) { gyro.heading = null; gyro.dist = 2.3; } };

// Scan the printed book: image tracking on the cover and 20 illustrated pages
const TARGET_SPREAD = [0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 36];
let mind = null;
let scanCam = null;
$('scan').addEventListener('pointerdown', (e) => { if (!active || !scanCam) return; const rc = pointerRay(e, scanCam, $('scan')); handleDown(rc, [active.host]); });
$('scan').addEventListener('pointermove', (e) => { if (dragTarget && scanCam) handleMove(pointerRay(e, scanCam, $('scan'))); });
$('scan').addEventListener('pointerup', handleUp);
async function startScan() {
  if (!(await safetyGate('camera'))) return;
  if (mode === 'camera') stopCamera(); // an iPad can only feed one camera view at a time
  showSheet('Getting the magic ready…', 'Loading the page tracker. Point your camera at the cover or any story picture in your printed book.');
  try {
    const { MindARThree } = await import('https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-three.prod.js');
    hideSheet(); stopSpeech(); clearExperience();
    $('scan').style.display = 'block'; document.body.classList.add('scanning'); mode = 'scan';
    const tsrc = URL.createObjectURL(new Blob([b64ToBuf((await import('./targets.js')).default)]));
    mind = new MindARThree({ container: $('scan'), imageTargetSrc: tsrc, maxTrack: 1, uiLoading: 'yes', uiScanning: 'yes', filterMinCF: 0.0001, filterBeta: 0.001 });
    const { renderer: mr, scene: ms, camera: mc } = mind; scanCam = mc;
    mr.setPixelRatio(Math.min(devicePixelRatio, IS_IOS ? 1.5 : 2));
    mr.outputColorSpace = THREE.SRGBColorSpace;
    ms.environment = new THREE.PMREMGenerator(mr).fromScene(new RoomEnvironment(), 0.04).texture; ms.environmentIntensity = 0.6;
    ms.add(new THREE.HemisphereLight('#fff7e0', '#5c8a3a', 1.4)); const dl = new THREE.DirectionalLight('#fff', 1.4); dl.position.set(0, 1, 2); ms.add(dl);
    TARGET_SPREAD.forEach((spread, i) => {
      const anchor = mind.addAnchor(i);
      const holder = new THREE.Group(); holder.rotation.x = Math.PI / 2; anchor.group.add(holder); // page plane -> pop-up space
      anchor.onTargetFound = () => { sfx.good(); cur = spread; updateUI(); startExperience(holder, spread); };
      anchor.onTargetLost = () => { };
    });
    await mind.start();
    const clock2 = new THREE.Clock();
    mr.setAnimationLoop(() => { const dt = Math.min(0.05, clock2.getDelta()); updateTweens(dt); updateExperience(clock2.elapsedTime, dt, mc); mr.render(ms, mc); });
  } catch (e) { console.warn(e); stopScan(); showSheet('Camera not available', (window.top !== window.self ? 'This preview blocks the camera. ' : '') + 'Open the book at mrimagemakers.github.io/NiaNumberGardenAR, allow the camera, and point it at your printed book.'); }
}
function stopScan() {
  try { if (mind) { mind.renderer.setAnimationLoop(null); mind.stop(); } } catch (e) { }
  try { if (mind) { mind.renderer.dispose(); mind.renderer.forceContextLoss(); mind.renderer.domElement.remove(); } } catch (e) { } // free the GPU so a second scan still works on iPad
  mind = null; scanCam = null; $('scan').innerHTML = ''; $('scan').style.display = 'none'; document.body.classList.remove('scanning'); mode = 'book'; startExperience();
}

/* ---------- UI ---------- */
function updateUI() {
  const l = 2 * cur - 1, r = 2 * cur;
  const label = cur === 0 ? 'Cover' : cur === SHEETS ? 'Back cover' : (FILES[r] && FILES[r] !== 'passport' ? `Pages ${pdfPage(l)}–${pdfPage(r)}` : `Page ${pdfPage(l)}`);
  $('pg').textContent = label;
  $('prev').disabled = cur === 0; $('next').disabled = cur === SHEETS;
  $('read').disabled = !narrationFor(cur);
  $('starcount').textContent = [...stars].filter(s => typeof s === 'number').length;
  navL.visible = cur > 0; navR.visible = cur < SHEETS;
}
function narrationFor(c) { const l = 2 * c - 1, r = 2 * c; return [TEXT[FILES[l]], TEXT[FILES[r]]].filter(Boolean).join(' '); }
let toastT;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 3200); }
function showSheet(h, html) { $('sheet-h').textContent = h; $('sheet-b').innerHTML = html; $('sheet').classList.add('show'); }
function hideSheet() { $('sheet').classList.remove('show'); $('sheet-a').style.display = 'none'; }
$('sheet-x').onclick = hideSheet;
$('prev').onclick = prev; $('next').onclick = next;
$('read').onclick = () => { const t = narrationFor(cur); if (t) { $('say').textContent = t.length > 160 ? t.slice(0, 157) + '…' : t; $('bubble').classList.add('show'); speak(t, { rate: 0.9, pitch: 1.1 }); } };
$('magic').onclick = () => { popOn = !popOn; $('magic').setAttribute('aria-pressed', popOn); if (popOn) startExperience(); else { clearExperience(); $('bubble').classList.remove('show'); } };
$('look').onclick = () => { // swing the camera overhead to read the printed page
  const top = $('look').getAttribute('aria-pressed') !== 'true'; $('look').setAttribute('aria-pressed', top);
  const p = top ? new THREE.Vector3(0, 2.35, 0.25) : new THREE.Vector3(0, 1.75, 2.35);
  tween(camera.position, { x: p.x, y: p.y, z: p.z }, 0.9, 'inOut'); if (top && active) active.host.visible = false; if (!top && active) active.host.visible = true;
};
$('snd').onclick = () => { sound.on = !sound.on; saveSound(); $('snd').setAttribute('aria-pressed', sound.on); if (!sound.on) stopSpeech(); if (video) { video.muted = !sound.on; if (sound.on) video.dataset.needsUnmute = ''; } };
$('snd').setAttribute('aria-pressed', sound.on);
$('map').onclick = () => setCur(3);
$('musicbtn').onclick = () => setMusic(!musicOn);
$('songname').onclick = () => nextSong();
$('follow').onclick = socialSheet;
$('settings').onclick = openSettings;
$('privacylink').onclick = (e) => { e.preventDefault(); showPrivacy(); };
$('sheet-cancel').onclick = hideSheet;
$('games').onclick = async () => { if (!(await grownUpGate())) return; const all = [...GAMES, ...LINKS.filter(l => l.title !== "Activity Hub")];
  $('sheet-a').style.display = 'none';
  showSheet('Games & links', all.map(g => `<a class="go" style="margin:0 6px 8px 0" href="${g.url}" target="_blank" rel="noopener">${g.title}</a>`).join('') + '<br><small>Inside the book, tap Games or Links under any pop-up.</small>'); };
$('bubble-x').onclick = () => { $('bubble').classList.remove('show'); stopSpeech(); };
$('ar').onclick = () => { if (mode === 'xr') return xrSession.end(); if (mode === 'camera') stopCamera(); if ($('ar').dataset.ok === 'true') return startXR('ar'); if (quickLookOK || isIOS) return startQuickLook(); startXR('ar'); };
$('vr').onclick = () => { if (mode === 'xr') return xrSession.end(); startXR('vr'); };
$('cam').onclick = () => mode === 'camera' ? stopCamera() : startCamera();
$('scanbtn').onclick = () => mode === 'scan' ? stopScan() : startScan();
$('exitscan').onclick = stopScan;
addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input,textarea')) return;
  const k = e.key;
  if (k === 'ArrowRight' || k === 'PageDown' || k === 'MediaTrackNext') { e.preventDefault(); next(); }
  else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'MediaTrackPrevious') { e.preventDefault(); prev(); }
  else if (k === 'Tab' || k === 'ArrowDown' || k === 'ArrowUp') { if ($('sheet').classList.contains('show') && k === 'Tab') return; e.preventDefault(); moveFocus(k === 'ArrowUp' || (k === 'Tab' && e.shiftKey) ? -1 : 1); }
  else if ((k === 'Enter' || k === ' ') && focusObj && !$('sheet').classList.contains('show') && !(document.activeElement && document.activeElement.tagName === 'BUTTON')) { e.preventDefault(); activateFocus(); }
  else if (k === 'Escape' && glasses.on) setGlasses(false);
  else if (k === 'MediaPlayPause') $('read').click();
});
// detect XR support to label buttons honestly
const xrSupport = (async () => {
  let ar = false, vr = false;
  try { if (navigator.xr) { ar = await navigator.xr.isSessionSupported('immersive-ar'); vr = await navigator.xr.isSessionSupported('immersive-vr'); } } catch (e) { }
  $('ar').dataset.ok = ar; $('vr').dataset.ok = vr;
  if (!vr) $('vr').classList.add('dim'); if (!ar && !(quickLookOK || isIOS)) $('ar').classList.add('dim');
  return { ar, vr };
})();


/* ---------- smart glasses ----------
   XR glasses & headsets (Apple Vision Pro, Android XR, Meta Quest, Pico, Snap Spectacles, XREAL with WebXR):
   an immersive session with hands, pinch, gaze-and-pinch and controller rays; the book floats in front of you.
   Display glasses (XREAL Air/One, VITURE, Rokid, RayNeo, plugged into a phone or laptop): side-by-side 3D,
   a black "float in my room" background and controller / ring / keyboard play. */
const glasses = (() => { try { return Object.assign({ on: false, sbs: true, squeeze: true, dark: true }, JSON.parse(localStorage.getItem('nia-glasses') || '{}'), { on: false }); } catch (e) { return { on: false, sbs: true, squeeze: true, dark: true }; } })();
const saveGlasses = () => { try { localStorage.setItem('nia-glasses', JSON.stringify({ sbs: glasses.sbs, squeeze: glasses.squeeze, dark: glasses.dark })); } catch (e) { } };
const stereo = new THREE.StereoCamera(); stereo.eyeSep = 0.09;
function renderSBS() {
  const sz = renderer.getSize(new THREE.Vector2()), w = sz.x, h = sz.y;
  camera.updateMatrixWorld(); stereo.update(camera);
  renderer.setScissorTest(true);
  renderer.setScissor(0, 0, w / 2, h); renderer.setViewport(0, 0, w / 2, h); renderer.render(scene, stereo.cameraL);
  renderer.setScissor(w / 2, 0, w / 2, h); renderer.setViewport(w / 2, 0, w / 2, h); renderer.render(scene, stereo.cameraR);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
}
// 3D caption: what the characters say, readable where there is no web page (headsets, side-by-side 3D)
const capCanvas = document.createElement('canvas'); capCanvas.width = 1024; capCanvas.height = 300;
const capTex = new THREE.CanvasTexture(capCanvas); capTex.colorSpace = THREE.SRGBColorSpace;
const caption = new THREE.Sprite(new THREE.SpriteMaterial({ map: capTex, transparent: true, depthTest: false, depthWrite: false }));
caption.renderOrder = 999; caption.scale.set(1.5, 0.44, 1); caption.position.set(0, 0.85, -0.7); caption.visible = false; bookRoot.add(caption);
let capText = '';
function drawCaption(t) {
  if (!t || t === capText) return; capText = t;
  const c = capCanvas.getContext('2d'); c.clearRect(0, 0, 1024, 300);
  c.beginPath(); c.roundRect(8, 8, 1008, 284, 48); c.fillStyle = 'rgba(255,250,240,.96)'; c.fill(); c.lineWidth = 10; c.strokeStyle = '#7b2cbf'; c.stroke();
  c.fillStyle = '#3c1361'; c.textAlign = 'center'; c.textBaseline = 'middle';
  let fs = 54, lines;
  do { c.font = `600 ${fs}px ${FONT}`; lines = []; let line = '';
    for (const word of t.split(/\s+/)) { const test = line ? line + ' ' + word : word; if (c.measureText(test).width > 930 && line) { lines.push(line); line = word; } else line = test; }
    lines.push(line); fs -= 4; } while (lines.length * fs * 1.25 > 250 && fs > 26);
  const lh = (fs + 4) * 1.22; lines.forEach((l, i) => c.fillText(l, 512, 150 + (i - (lines.length - 1) / 2) * lh));
  capTex.needsUpdate = true;
}
const wantCaption = () => (mode === 'xr' && !(xrSession && xrSession.domOverlayState)) || (glasses.on && glasses.sbs);
const capWatch = new MutationObserver(() => { const t = $('say').textContent; if (t && wantCaption()) { drawCaption(t); caption.visible = true; clearTimeout(drawCaption.t); drawCaption.t = setTimeout(() => caption.visible = false, Math.max(6000, t.length * 90)); } });
capWatch.observe($('say'), { childList: true, characterData: true, subtree: true });
const toastWatch = new MutationObserver(() => { const t = $('toast').textContent; if (t && wantCaption()) { drawCaption(t); caption.visible = true; clearTimeout(drawCaption.t); drawCaption.t = setTimeout(() => caption.visible = false, 4000); } });
toastWatch.observe($('toast'), { childList: true, characterData: true, subtree: true });

// headsets: float the book in front of the reader once the first head pose arrives
function placeInFront() {
  const xc = renderer.xr.getCamera(), p = xc.getWorldPosition(new THREE.Vector3()), d = xc.getWorldDirection(new THREE.Vector3());
  if (p.lengthSq() === 0 && d.z === -1) return; // no pose yet
  d.y = 0; if (d.lengthSq() < 1e-4) d.set(0, 0, -1); d.normalize();
  bookRoot.position.copy(p).addScaledVector(d, 0.6); bookRoot.position.y = p.y - 0.32;
  bookRoot.rotation.set(0, Math.atan2(-d.x, -d.z), 0); bookRoot.rotateX(0.5);
  bookRoot.scale.setScalar(0.26); bookRoot.visible = true; placed = true; autoPlace = false;
  if (!active) startExperience();
}
// XR controllers' thumbsticks turn pages; a long squeeze re-centres the book
let stickLatch = 0, squeezeT = 0;
function xrSticks() {
  const s = renderer.xr.getSession(); if (!s) return; let x = 0, sq = false;
  for (const src of s.inputSources) { const gp = src.gamepad; if (!gp) continue; const ax = gp.axes.length > 2 ? gp.axes[2] : gp.axes[0] || 0; if (Math.abs(ax) > Math.abs(x)) x = ax; if (gp.buttons[1] && gp.buttons[1].pressed) sq = true; }
  if (stickLatch === 0 && Math.abs(x) > 0.7) { stickLatch = Math.sign(x); x > 0 ? next() : prev(); } else if (Math.abs(x) < 0.3) stickLatch = 0;
  if (sq) { squeezeT += 1; if (squeezeT === 45 && xrGlasses) { autoPlace = true; toast('Book moved in front of you.'); } } else squeezeT = 0;
}

// controller / ring / keyboard play: move a glowing ring between things you can tap, press A or Enter to tap
let focusObj = null, focusIdx = -1, focusSeen = 0;
const focusRing = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, 256, (c) => { c.lineWidth = 18; c.strokeStyle = '#ffd23f'; c.shadowColor = '#fff3a0'; c.shadowBlur = 24; c.beginPath(); c.arc(128, 128, 100, 0, 7); c.stroke(); c.lineWidth = 6; c.strokeStyle = '#7b2cbf'; c.beginPath(); c.arc(128, 128, 112, 0, 7); c.stroke(); }), transparent: true, depthTest: false, depthWrite: false }));
focusRing.renderOrder = 998; focusRing.visible = false; scene.add(focusRing);
const _b = new THREE.Box3(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
function shown(o) { for (let p = o; p; p = p.parent) if (p.visible === false) return false; return true; }
function focusables() {
  const list = [], cam = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera;
  [expHost, navGroup].forEach(root => root.traverse(o => { if (o.userData.onTap && shown(o) && !list.some(p => { for (let q = o.parent; q; q = q.parent) if (q === p) return true; return false; })) list.push(o); }));
  return list.map(o => { _b.setFromObject(o); const c = _b.isEmpty() ? o.getWorldPosition(new THREE.Vector3()) : _b.getCenter(new THREE.Vector3()); const sc = c.clone().project(cam); return { o, c, sx: sc.x, sy: sc.y, z: sc.z }; })
    .filter(f => f.z < 1 && Math.abs(f.sx) < 1.15 && Math.abs(f.sy) < 1.15).sort((a, b) => (a.sx - b.sx) || (b.sy - a.sy));
}
function moveFocus(dir) {
  const L = focusables(); if (!L.length) { focusObj = null; toast('Nothing to tap here. Turn the page with ◀ ▶.'); return; }
  const i = focusObj ? L.findIndex(f => f.o === focusObj) : -1;
  focusIdx = i < 0 ? (dir > 0 ? 0 : L.length - 1) : (i + dir + L.length) % L.length;
  focusObj = L[focusIdx].o; focusSeen = performance.now(); sfx.unlock(); sfx.pop();
}
function activateFocus() {
  if (!focusObj || !shown(focusObj)) return moveFocus(1);
  sfx.unlock(); const o = focusObj; const p = o.getWorldPosition(new THREE.Vector3());
  const r = findHandler(o, 'react'); if (r) r.userData.react(Math.random() < 0.6 ? 'wave' : 'cheer');
  o.userData.onTap({ object: o, point: p }); focusSeen = performance.now();
  setTimeout(() => { if (focusObj && !shown(focusObj)) focusObj = null; }, 400);
}
function updateFocusRing(t) {
  const fresh = performance.now() - focusSeen < (glasses.on ? 60000 : 12000);
  if (!focusObj || !shown(focusObj) || !fresh) { focusRing.visible = false; return; }
  _b.setFromObject(focusObj); const c = _b.isEmpty() ? focusObj.getWorldPosition(_v) : _b.getCenter(_v); _b.getSize(_s);
  focusRing.position.copy(c); focusRing.scale.setScalar(Math.max(0.08, Math.min(0.9, Math.max(_s.x, _s.y, _s.z) * 1.25)) * (1 + Math.sin(t * 5) * 0.05)); focusRing.visible = true;
}
// Gamepads and Bluetooth controllers (outside XR): D-pad / stick = move, A = tap, B = close, LB RB = pages, Start = read aloud, right stick = look around
const padPrev = {}; let padLatch = 0;
function pollGamepads() {
  if (mode === 'xr' || !navigator.getGamepads) return;
  for (const gp of navigator.getGamepads()) {
    if (!gp || !gp.connected) continue;
    const was = padPrev[gp.index] || [], now = gp.buttons.map(b => b.pressed), hit = (i) => now[i] && !was[i];
    const sheetOpen = $('sheet').classList.contains('show');
    if (hit(0)) sheetOpen ? $('sheet-x').click() : activateFocus();
    if (hit(1)) sheetOpen ? ($('sheet-cancel').style.display !== 'none' ? $('sheet-cancel').click() : $('sheet-x').click()) : (glasses.on ? setGlasses(false) : $('bubble-x').click());
    if (hit(4) || hit(14)) prev(); if (hit(5) || hit(15)) next();
    if (hit(12)) moveFocus(-1); if (hit(13)) moveFocus(1);
    if (hit(9)) $('read').click(); if (hit(3)) $('magic').click();
    const ax = gp.axes[0] || 0;
    if (padLatch === 0 && Math.abs(ax) > 0.7) { padLatch = Math.sign(ax); moveFocus(padLatch); } else if (Math.abs(ax) < 0.3) padLatch = 0;
    const rx = gp.axes[2] || 0, ry = gp.axes[3] || 0;
    if (Math.abs(rx) > 0.2 || Math.abs(ry) > 0.2) { const off = camera.position.clone().sub(controls.target), sph = new THREE.Spherical().setFromVector3(off); sph.theta -= rx * 0.015; sph.phi = THREE.MathUtils.clamp(sph.phi + ry * 0.02, 0.25, 1.45); camera.position.copy(controls.target).add(off.setFromSpherical(sph)); }
    padPrev[gp.index] = now;
  }
}
addEventListener('gamepadconnected', () => { toast('🎮 Controller ready: D-pad to choose, A to tap, LB / RB to turn pages.'); if (!focusObj) moveFocus(1); });

// display-glasses mode on / off
function setGlasses(on) {
  glasses.on = on; document.body.classList.toggle('glasses', on); document.body.classList.toggle('sbs', on && glasses.sbs); document.body.classList.toggle('glasses-dark', on && glasses.dark);
  world.visible = !(on && glasses.dark); scene.fog = on && glasses.dark ? null : worldFog;
  renderer.setClearColor(0x000000, on && glasses.dark ? 1 : 0);
  $('glasses').setAttribute('aria-pressed', on);
  if (on) { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => { }); try { screen.orientation.lock('landscape').catch(() => { }); } catch (e) { }
    focusSeen = performance.now(); if (!focusObj) setTimeout(() => moveFocus(1), 600);
    toast(glasses.sbs ? '👓 3D glasses view on. Press Esc or B to leave.' : '👓 Glasses view on. Press Esc or B to leave.');
    if (glasses.sbs) { drawCaption(active ? EXPERIENCES[active.key].title : 'Nia & the Number Garden'); caption.visible = true; }
  } else { caption.visible = false; if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => { }); }
  resize.done = false; resize();
}
document.addEventListener('fullscreenchange', () => resize());
// tap the screen with two fingers (or double-tap) to leave side-by-side 3D, since the buttons are hidden there
let lastTapT = 0;
canvas.addEventListener('pointerup', () => { if (!(glasses.on && glasses.sbs)) return; const n = performance.now(); if (n - lastTapT < 300) setGlasses(false); lastTapT = n; });
async function openGlasses() {
  if (glasses.on) return setGlasses(false);
  let xrOK = false; try { xrOK = !!navigator.xr && ((await navigator.xr.isSessionSupported('immersive-ar')) || (await navigator.xr.isSessionSupported('immersive-vr'))); } catch (e) { }
  const ck = (id, on, label) => `<label style="display:flex;gap:10px;align-items:center;margin:6px 0;cursor:pointer"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} style="width:22px;height:22px;accent-color:#7b2cbf">${label}</label>`;
  $('sheet-a').style.display = 'none';
  showSheet('Play with smart glasses', `
    <b>XR glasses & headsets</b><br><small>Apple Vision Pro, Android XR, Meta Quest, Pico, Snap Spectacles, XREAL with an XR browser</small><br>
    <button class="go" id="g-xr" style="margin:8px 0 4px" ${xrOK ? '' : 'disabled'}>Float the book in front of me</button><br>
    <small>${xrOK ? 'Pinch, tap or use a controller to play. Thumbsticks turn pages. Hold grip to re-centre the book.' : 'Open this page in the browser on your glasses or headset to use this.'}</small>
    <hr style="border:0;border-top:2px solid #eadcff;margin:14px 0">
    <b>Display glasses</b><br><small>XREAL Air / One, VITURE, Rokid, RayNeo and others, plugged into a phone, tablet or computer</small>
    ${ck('g-sbs', glasses.sbs, '3D side-by-side (switch your glasses to 3D / SBS mode)')}
    ${ck('g-sq', glasses.squeeze, 'Half-width SBS (most glasses; untick for full SBS)')}
    ${ck('g-dark', glasses.dark, 'Float in my room (black background turns see-through)')}
    <button class="go" id="g-disp" style="margin:6px 0">Start glasses view</button><br>
    <small><b>Controls:</b> game controller or ring: D-pad to choose, A to tap, LB / RB to turn pages, B to leave. Keyboard: Tab to choose, Enter to tap, ◀ ▶ pages, Esc to leave. In 3D view, double-tap the phone screen to leave.</small>`);
  $('g-disp').onclick = async () => { glasses.sbs = $('g-sbs').checked; glasses.squeeze = $('g-sq').checked; glasses.dark = $('g-dark').checked; saveGlasses(); hideSheet(); if (!(await safetyGate('glasses'))) return; setGlasses(true); };
  if (xrOK) $('g-xr').onclick = async () => { hideSheet(); if (!(await safetyGate('glasses'))) return; startXR('glasses'); };
}
$('glasses').onclick = () => { if (mode === 'xr') return; openGlasses(); };

window.__nia = { glasses, caption, get focus() { return focusObj; }, get active() { return active; }, setCur, camera, controls, renderer, scene, buildUSDZ };
/* ---------- loop ---------- */
function resize() {
  const w = innerWidth, h = innerHeight; if (renderer.xr.isPresenting) return;
  renderer.setSize(w, h, false); camera.aspect = (glasses.on && glasses.sbs && !glasses.squeeze) ? w / 2 / h : w / h;
  const portrait = h > w; camera.fov = portrait ? 62 : 42; camera.updateProjectionMatrix();
  controls.minDistance = portrait ? 1.6 : 1;
  if (!gyroLive() && (!resize.done || resize.portrait !== portrait)) { // frame the open spread for this screen shape
    const d = camera.position.clone().sub(controls.target); d.setLength(portrait ? 3.4 : glasses.on ? 2.55 : 2.95); camera.position.copy(controls.target).add(d);
    resize.done = true; resize.portrait = portrait;
  }
}
addEventListener('resize', resize); resize();
/* keep the 3D scene in the clear space between the narration box and the bottom dock, so the box never covers the characters */
const view = { shift: 0, zoom: 1, tShift: 0, tZoom: 1 };
function measureView() {
  const h = innerHeight, bub = $('bubble'), dock = document.querySelector('.dock'), top = document.querySelector('#ui .top'), et = $('exptitle');
  document.body.classList.toggle('has-exp', !!et.textContent);
  let topY = top ? top.getBoundingClientRect().bottom : 60;
  if (et.textContent) topY = Math.max(topY, et.getBoundingClientRect().bottom);
  if (bub.classList.contains('show')) topY = Math.max(topY, bub.getBoundingClientRect().bottom);
  const botY = dock ? dock.getBoundingClientRect().top : h;
  const free = Math.max(120, botY - topY - 8);
  view.tShift = (topY + botY) / 2 - h / 2;
  view.tZoom = Math.min(1.4, Math.max(1, (h * 0.72) / free));
}
function applyView(dt) {
  if (renderer.xr.isPresenting || (glasses.on && glasses.sbs)) { if (camera.view && camera.view.enabled) { camera.clearViewOffset(); } return; }
  const k = Math.min(1, dt * 6); view.shift += (view.tShift - view.shift) * k; view.zoom += (view.tZoom - view.zoom) * k;
  if (Math.abs(view.shift) < 0.5 && Math.abs(view.zoom - 1) < 0.002) { if (camera.view && camera.view.enabled) camera.clearViewOffset(); return; }
  const w = innerWidth, h = innerHeight, z = view.zoom, vw = w * z, vh = h * z;
  camera.setViewOffset(w, h, -(vw - w) / 2, -(vh - h) / 2 - view.shift * z, vw, vh);
}
new MutationObserver(() => requestAnimationFrame(measureView)).observe($('bubble'), { attributes: true, attributeFilter: ['class'], childList: true, subtree: true, characterData: true });
new MutationObserver(() => requestAnimationFrame(measureView)).observe($('exptitle'), { childList: true, characterData: true, subtree: true });
addEventListener('resize', () => requestAnimationFrame(measureView)); if (window.ResizeObserver) new ResizeObserver(() => measureView()).observe(document.querySelector('.dock'));
measureView();
const clock = new THREE.Clock();
renderer.setAnimationLoop((time, frame) => {
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  if (mode === 'scan') return;
  updateTweens(dt); layoutSheets(dt); duckMusic(dt); applyView(dt);
  book.position.x = bookShift.x; boardL.visible = cur > 0; boardR.visible = cur < SHEETS; updateBlocks();
  if (world.userData.grass) world.userData.grass.userData.tick(t);
  if (world.userData.clouds) world.userData.clouds.forEach(c => { c.position.x += c.userData.drift * dt; if (c.position.x > 24) c.position.x = -24; });
  if (world.userData.flutter) world.userData.flutter.forEach(b => { const ph = t * 0.35 + b.userData.ph, r = b.userData.r; b.position.set(Math.cos(ph) * r, 0.35 + Math.sin(ph * 2.3) * 0.25, Math.sin(ph) * r - 0.3); b.rotation.y = -ph; b.userData.flap(t, 10); });
  if (world.userData.pollen) { world.userData.pollen.rotation.y = t * 0.02; world.userData.pollen.position.y = Math.sin(t * 0.5) * 0.05; }
  expHost.position.set(cur === 0 ? 0.5 : cur === SHEETS ? -0.5 : 0, SHEETS * EPS + 0.024, 0);
  floaters.forEach(f => { f.position.y += Math.sin(t + f.userData.ph) * 0.002; });
  if (frame && hitSource && xrKind === 'ar' && !placed) {
    const res = frame.getHitTestResults(hitSource);
    if (res.length) { const pose = res[0].getPose(renderer.xr.getReferenceSpace()); reticle.visible = true; reticle.matrix.fromArray(pose.transform.matrix); } else reticle.visible = false;
  }
  if (mode === 'xr') controllers.forEach(c => { if (c.userData.selecting && dragTarget) handleMove(c.userData.ray()); });
  if (mode === 'xr' && autoPlace && frame) placeInFront();
  if (mode === 'xr') xrSticks();
  pollGamepads(); updateFocusRing(t);
  const cam = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera;
  updateExperience(t, dt, cam);
  if (gyroLive()) applyGyro(); else if (!renderer.xr.isPresenting) controls.update();
  if (glasses.on && glasses.sbs && !renderer.xr.isPresenting) renderSBS(); else renderer.render(scene, camera);
});

/* ---------- deep links from the printed book's QR codes ---------- */
// accepts #page-12, ?page=12, ?p=12 (spread) and ?ch=5 / #chapter-5 (chapter number)
function linkedSpread() {
  const h = location.hash, q = new URLSearchParams(location.search);
  let m = /chapter-(\d+)/i.exec(h), ch = m ? +m[1] : +(q.get('ch') || 0);
  if (ch >= 1 && ch <= CH_SPREAD.length) return CH_SPREAD[ch - 1] - (ch === 1 ? 1 : 0);
  m = /page-(\d+)/i.exec(h); const n = m ? +m[1] : +(q.get('page') || q.get('p') || NaN);
  return Number.isFinite(n) ? Math.max(0, Math.min(SHEETS, Math.round(n))) : null;
}
function chapterAt(s) { for (let i = CH_SPREAD.length - 1; i >= 0; i--) if (s >= CH_SPREAD[i] - (i === 0 ? 1 : 0)) return i; return -1; }
function announceChapter(s) { const i = chapterAt(s); if (i >= 0 && s <= CH_SPREAD[CH_SPREAD.length - 1]) toast('📖 Chapter ' + (i + 1) + ': ' + CHAPTERS[i]); }
// a second QR scan in a tab that is already open only changes the address hash; follow it
addEventListener('hashchange', () => { const s = linkedSpread(); if (s != null && s !== cur) { setCur(s); announceChapter(s); } });
addEventListener('pageshow', e => { if (e.persisted) { const s = linkedSpread(); if (s != null && s !== cur) { setCur(s); announceChapter(s); } } });

/* ---------- boot ---------- */
(async () => {
  await Promise.race([document.fonts.load('700 40px Fredoka'), new Promise(r => setTimeout(r, 1500))]);
  $('loadmsg').textContent = 'Waking up Nia, Addie, Freddy and Gwenda…';
  await Promise.race([loadModels(), new Promise(r => setTimeout(r, 45000))]);
  let start = linkedSpread(); if (start == null) start = 0;
  sheets.forEach((sh, s) => { sh.angle = sh.from = sh.to = s < start ? Math.PI : 0; });
  cur = start; bookShift.x = cur === 0 ? -0.5 : cur === SHEETS ? 0.5 : 0;
  refreshTextures(); updateUI(); layoutSheets(0);
  $('loading').classList.add('done');
  $('start').onclick = () => { sfx.unlock(); $('loading').remove(); startExperience(); if (start > 0) setTimeout(() => announceChapter(start), 2200); loadSong(0); bgm.volume = 0; if (musicOn) setMusic(true); $('musicbtn').setAttribute('aria-pressed', musicOn); };
  $('start').disabled = false; $('start').textContent = 'Open the book';
})();
}
