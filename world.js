/* Le village 3D : île, maisons, vélo de coursier, animations douces.
   Toutes les formes sont construites ici avec des primitives Three.js (aucun modèle externe). */
import * as THREE from 'three';

const UI = window.UI;
const SECTIONS = UI.sections;
const params = new URLSearchParams(location.search);
const SELFTEST = params.has('selftest') || params.has('self-test');
const SHOT = params.has('screenshot');
const AUTOMATED = SELFTEST || SHOT;
const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOW = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.hardwareConcurrency || 4) <= 2;

/* ---------- Réglages (voir MECHANICS.md / mechanics.json) ---------- */
const T = {
  maxSpeed: 6.5,        // m/s
  boost: 1.6,           // × vitesse avec Maj
  accel: 9,             // m/s²
  friction: 6,          // m/s² de freinage sans commande
  turnRate: 3.4,        // rad/s
  bikeRadius: 0.65,     // m
  bikeScale: 1.35,      // taille du vélo
  triggerRadius: 2.2,   // m : entrer dans le cercle jaune ouvre la fiche
  nearRadius: 4.2,      // m : message « Entrée pour ouvrir »
  leaveRadius: 5.5,     // m : la fiche se referme quand on s'éloigne
  islandRadius: 20.5,   // m
  houseRing: 11.5,      // m : distance des maisons au centre
  camFov: 32,           // degrés
  camYaw: 0.35,         // rad
  camPitch: 0.9,        // rad (~52°)
  camDist: 44,          // m
  camLerp: 3.5,
  zoomMin: 0.6, zoomMax: 1.5,
};

/* ---------- Rendu ---------- */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW, preserveDrawingBuffer: AUTOMATED, powerPreference: 'high-performance' });
renderer.setPixelRatio(SELFTEST ? 1 : Math.min(window.devicePixelRatio || 1, LOW ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = !LOW && !SELFTEST; // l'auto-test n'a pas besoin des ombres
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const SKY = new THREE.Color('#b4e1e9');
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 60, 120);

const camera = new THREE.PerspectiveCamera(T.camFov, 1, 0.5, 300);

scene.add(new THREE.HemisphereLight('#fff7e8', '#a9d69a', 1.7));
const sun = new THREE.DirectionalLight('#fff1d6', 2.3);
sun.position.set(-18, 30, 14);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 90 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;
scene.add(sun);

/* ---------- Petits outils ---------- */
const matCache = new Map();
function mat(color, extra) {
  const key = color + (extra ? JSON.stringify(extra) : '');
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial(Object.assign({ color, flatShading: true, roughness: 0.88, metalness: 0 }, extra || {})));
  }
  return matCache.get(key);
}
function mesh(geo, color, extra, shadows = true) {
  const m = new THREE.Mesh(geo, typeof color === 'string' ? mat(color, extra) : color);
  m.castShadow = shadows; m.receiveShadow = true;
  return m;
}
function at(obj, x, y, z) { obj.position.set(x, y, z); return obj; }
function rng(seed) { // mulberry32
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261204);
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/* Contour irrégulier de l'île */
function shore(theta) { return 1 + 0.05 * Math.sin(3 * theta + 0.4) + 0.035 * Math.sin(5 * theta + 1.3) + 0.02 * Math.sin(9 * theta); }
function deformShore(geo) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    if (Math.hypot(x, z) < 0.01) continue;
    const s = shore(Math.atan2(z, x));
    p.setX(i, x * s); p.setZ(i, z * s);
  }
  geo.computeVertexNormals();
  return geo;
}

/* Collisions : cercles et boîtes orientées */
const colliders = [];
function addCircle(x, z, r) { colliders.push({ type: 'c', x, z, r }); }
function addBox(x, z, rot, hw, hd) { colliders.push({ type: 'b', x, z, rot, hw, hd }); }

/* Animations ambiantes enregistrées */
const tickers = [];

/* ---------- Eau ---------- */
const waterGeo = new THREE.PlaneGeometry(170, 170, 44, 44);
waterGeo.rotateX(-Math.PI / 2);
const water = mesh(waterGeo, '#8fd3df', { roughness: 0.35 }, false);
water.position.y = -0.45;
scene.add(water);
const wPos = waterGeo.attributes.position;
const wBase = Float32Array.from(wPos.array);
tickers.push((t) => {
  if (REDUCED) return;
  for (let i = 0; i < wPos.count; i++) {
    const x = wBase[i * 3], z = wBase[i * 3 + 2];
    wPos.array[i * 3 + 1] = Math.sin(x * 0.22 + t * 0.9) * 0.12 + Math.cos(z * 0.27 + t * 0.7) * 0.1;
  }
  wPos.needsUpdate = true;
});

/* ---------- Île ---------- */
const island = new THREE.Group();
scene.add(island);
const grass = mesh(deformShore(new THREE.CylinderGeometry(T.islandRadius, T.islandRadius + 0.4, 0.6, 48, 1)), '#b5e09c', null, false);
grass.position.y = -0.3;
island.add(grass);
const sand = mesh(deformShore(new THREE.CylinderGeometry(T.islandRadius + 2.6, T.islandRadius + 3.2, 0.6, 48, 1)), '#f5e4b8', null, false);
sand.position.y = -0.52;
island.add(sand);
const cliff = mesh(deformShore(new THREE.CylinderGeometry(T.islandRadius + 3.2, 15, 6, 24, 1)), '#e3c99a', null, false);
cliff.position.y = -3.8;
island.add(cliff);
const foamGeo = deformShore(new THREE.RingGeometry(T.islandRadius + 2.9, T.islandRadius + 4.2, 48, 1).rotateX(-Math.PI / 2));
const foam = new THREE.Mesh(foamGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45, depthWrite: false }));
foam.position.y = -0.33;
scene.add(foam);
tickers.push((t) => {
  if (REDUCED) return;
  const s = 1 + Math.sin(t * 0.8) * 0.012;
  foam.scale.set(s, 1, s);
  foam.material.opacity = 0.35 + Math.sin(t * 0.8) * 0.12;
});

/* Place centrale et chemins */
const PATH = '#f8eed6';
const plaza = mesh(new THREE.CylinderGeometry(4.3, 4.3, 0.06, 28), PATH, null, false);
plaza.position.y = 0.03;
island.add(plaza);
const plazaRing = mesh(new THREE.TorusGeometry(4.3, 0.12, 4, 28), '#eadcb8', null, false);
plazaRing.rotation.x = -Math.PI / 2; plazaRing.position.y = 0.06;
island.add(plazaRing);

/* Fontaine centrale (avec une petite sphère jaune qui tourne) */
{
  const g = new THREE.Group();
  g.add(at(mesh(new THREE.CylinderGeometry(1.5, 1.65, 0.55, 10), '#ece5f5'), 0, 0.28, 0));
  g.add(at(mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.08, 10), '#9fdcec', { roughness: 0.3 }, false), 0, 0.53, 0));
  g.add(at(mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.3, 8), '#ece5f5'), 0, 1.1, 0));
  g.add(at(mesh(new THREE.CylinderGeometry(0.65, 0.3, 0.3, 8), '#ece5f5'), 0, 1.8, 0));
  const orb = at(mesh(new THREE.IcosahedronGeometry(0.32, 0), '#ffd23f', { emissive: '#7a5a00', emissiveIntensity: 0.25 }), 0, 2.35, 0);
  g.add(orb);
  tickers.push((t) => { orb.rotation.y = t * 0.8; orb.position.y = 2.35 + Math.sin(t * 1.6) * 0.08; });
  island.add(g);
  addCircle(0, 0, 1.7);
}

/* ---------- Maisons ---------- */
const houses = [];
function makeLabel(text, num) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const x = c.getContext('2d');
  x.font = '800 46px ui-rounded, "Segoe UI", system-ui, sans-serif';
  const w = Math.min(496, x.measureText(text).width + 130);
  const left = (512 - w) / 2;
  x.fillStyle = 'rgba(59,53,82,0.18)';
  roundRect(x, left + 4, 22, w - 8, 92, 46); x.fill();
  x.fillStyle = '#fffdf7';
  roundRect(x, left, 14, w, 92, 46); x.fill();
  x.lineWidth = 6; x.strokeStyle = '#ffd23f'; x.stroke();
  x.fillStyle = '#ffd23f';
  x.beginPath(); x.arc(left + 50, 60, 30, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#3b3552';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(String(num), left + 50, 62);
  x.textAlign = 'left';
  x.fillText(text, left + 94, 62);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(5.2, 1.3, 1);
  s.renderOrder = 10;
  return s;
}
function roundRect(x, l, t, w, h, r) {
  x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r);
  x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath();
}

function windowMesh() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.86, 0.86, 0.08), '#ffffff'));
  g.add(at(mesh(new THREE.BoxGeometry(0.66, 0.66, 0.06), '#fff6cf', { emissive: '#ffd87a', emissiveIntensity: 0.15 }, false), 0, 0, 0.03));
  g.add(at(mesh(new THREE.BoxGeometry(0.06, 0.66, 0.04), '#ffffff', null, false), 0, 0, 0.07));
  g.add(at(mesh(new THREE.BoxGeometry(0.66, 0.06, 0.04), '#ffffff', null, false), 0, 0, 0.07));
  return g;
}

/* Décor propre à chaque maison (indice visuel du thème) */
function decorFor(i, g, s) {
  const toWorld = (lx, lz) => {
    const v = new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y);
    return { x: g.position.x + v.x, z: g.position.z + v.z };
  };
  if (i === 0) { // À propos : petit drapeau jaune qui flotte + banc
    const pole = at(mesh(new THREE.CylinderGeometry(0.05, 0.06, 3, 6), '#ffffff'), 2.9, 1.5, 1.4);
    const flag = mesh(new THREE.BoxGeometry(0.9, 0.55, 0.04), '#ffd23f');
    flag.geometry.translate(0.45, 0, 0);
    at(flag, 2.92, 2.7, 1.4);
    g.add(pole, flag);
    tickers.push((t) => { flag.rotation.y = Math.sin(t * 2.4) * 0.35; flag.scale.x = 1 + Math.sin(t * 3.1) * 0.05; });
    const bench = new THREE.Group();
    bench.add(at(mesh(new THREE.BoxGeometry(1.4, 0.1, 0.45), '#c89a72'), 0, 0.45, 0));
    bench.add(at(mesh(new THREE.BoxGeometry(1.4, 0.4, 0.08), '#c89a72'), 0, 0.7, -0.2));
    bench.add(at(mesh(new THREE.BoxGeometry(0.08, 0.45, 0.4), '#8f7a9a'), -0.6, 0.22, 0));
    bench.add(at(mesh(new THREE.BoxGeometry(0.08, 0.45, 0.4), '#8f7a9a'), 0.6, 0.22, 0));
    at(bench, -3.1, 0, 1.2); bench.rotation.y = 0.5;
    g.add(bench);
    let p = toWorld(2.9, 1.4); addCircle(p.x, p.z, 0.25);
    p = toWorld(-3.1, 1.2); addCircle(p.x, p.z, 0.75);
  } else if (i === 1) { // Projets Power BI : sculpture en histogramme
    const base = at(mesh(new THREE.BoxGeometry(2.4, 0.2, 1), '#ffffff'), 3.4, 0.1, 0.6);
    g.add(base);
    const hs = [0.8, 1.5, 1.1, 2.1], cs = ['#9ad8c4', '#ffd23f', '#f5a3ae', '#b9a6ea'];
    hs.forEach((h, k) => {
      const bar = mesh(new THREE.BoxGeometry(0.42, h, 0.6), cs[k]);
      bar.geometry.translate(0, h / 2, 0);
      at(bar, 2.6 + k * 0.54, 0.2, 0.6);
      g.add(bar);
      tickers.push((t) => { if (!REDUCED) bar.scale.y = 1 + Math.sin(t * 1.3 + k * 1.1) * 0.12; });
    });
    const p = toWorld(3.4, 0.6); addCircle(p.x, p.z, 1.3);
  } else if (i === 2) { // Automatisation : engrenages qui tournent
    const gear = (r, teeth, color) => {
      const gg = new THREE.Group();
      const disc = mesh(new THREE.CylinderGeometry(r, r, 0.22, 14), color);
      disc.rotation.x = Math.PI / 2; gg.add(disc);
      const hub = mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.35, 0.3, 8), '#ffffff');
      hub.rotation.x = Math.PI / 2; gg.add(hub);
      for (let k = 0; k < teeth; k++) {
        const a = (k / teeth) * Math.PI * 2;
        const tooth = at(mesh(new THREE.BoxGeometry(0.26, 0.3, 0.22), color), Math.cos(a) * (r + 0.1), Math.sin(a) * (r + 0.1), 0);
        tooth.rotation.z = a;
        gg.add(tooth);
      }
      return gg;
    };
    const stand = at(mesh(new THREE.BoxGeometry(0.2, 1.6, 0.2), '#8f7a9a'), 3.2, 0.8, 0.8);
    const g1 = at(gear(0.75, 10, '#ffd23f'), 3.2, 1.9, 0.8);
    const g2 = at(gear(0.45, 7, '#7fc4a4'), 3.2 + 1.1, 1.4, 0.8);
    g.add(stand, g1, g2);
    tickers.push((t) => { g1.rotation.z = t * 0.8; g2.rotation.z = -t * 0.8 * (10 / 7) + 0.2; });
    const p = toWorld(3.6, 0.8); addCircle(p.x, p.z, 1.1);
  } else if (i === 3) { // Compétences : jardin en camembert + blocs empilés
    const pie = [[0, 2.4, '#ffd23f'], [2.4, 1.9, '#b9a6ea'], [4.3, 1.98, '#9ad8c4']];
    pie.forEach(([start, len, c]) => {
      const sl = mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.3, 16, 1, false, start, len), c);
      at(sl, -3.3, 0.15, 0.8); g.add(sl);
    });
    const blocks = ['#f5a3ae', '#fde3b8', '#cfe2f7'];
    blocks.forEach((c, k) => {
      const b = at(mesh(new THREE.BoxGeometry(0.6, 0.45, 0.6), c), 3.1, 0.23 + k * 0.46, 1.0);
      b.rotation.y = k * 0.35;
      g.add(b);
    });
    let p = toWorld(-3.3, 0.8); addCircle(p.x, p.z, 1.15);
    p = toWorld(3.1, 1.0); addCircle(p.x, p.z, 0.5);
  } else if (i === 4) { // Contact : boîte aux lettres + avion en papier qui tourne au-dessus
    const box = new THREE.Group();
    box.add(at(mesh(new THREE.BoxGeometry(0.12, 1, 0.12), '#c89a72'), 0, 0.5, 0));
    box.add(at(mesh(new THREE.BoxGeometry(0.55, 0.45, 0.8), '#86ade0'), 0, 1.15, 0));
    const lid = mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.8, 8, 1, false, 0, Math.PI), '#86ade0');
    lid.rotation.z = Math.PI / 2; lid.rotation.y = Math.PI / 2;
    box.add(at(lid, 0, 1.37, 0));
    const fl = at(mesh(new THREE.BoxGeometry(0.05, 0.35, 0.18), '#ffd23f'), 0.3, 1.45, 0.1);
    box.add(fl);
    at(box, 2.6, 0, 2.1); g.add(box);
    tickers.push((t) => { fl.rotation.x = Math.sin(t * 1.5) > 0.6 ? -0.9 : 0; });
    const plane = new THREE.Group();
    const wing = mesh(new THREE.ConeGeometry(0.35, 1.1, 3), '#ffffff');
    wing.rotation.x = Math.PI / 2; wing.scale.set(1.4, 1, 0.25);
    plane.add(wing);
    g.add(plane);
    tickers.push((t) => {
      const a = t * 0.9;
      plane.position.set(Math.cos(a) * 2.6, 5.2 + Math.sin(t * 1.7) * 0.3, Math.sin(a) * 2.6);
      plane.rotation.y = -a;
      plane.rotation.z = 0.35;
    });
    const p = toWorld(2.6, 2.1); addCircle(p.x, p.z, 0.45);
  }
}

SECTIONS.forEach((s, i) => {
  const theta = -Math.PI / 2 - T.camYaw + (i * Math.PI * 2) / SECTIONS.length;
  const hx = Math.cos(theta) * T.houseRing, hz = Math.sin(theta) * T.houseRing;
  const g = new THREE.Group();
  g.position.set(hx, 0, hz);
  g.rotation.y = Math.atan2(-hx, -hz); // la porte regarde la place
  const body = new THREE.Group(); // partie qui « rebondit »
  g.add(body);

  body.add(at(mesh(new THREE.BoxGeometry(4.9, 0.3, 4.3), '#efe6d6'), 0, 0.15, 0));
  body.add(at(mesh(new THREE.BoxGeometry(4, 2.6, 3.4), s.wall || '#f9d3d6'), 0, 1.6, 0));
  const shape = new THREE.Shape();
  shape.moveTo(-2.45, 0); shape.lineTo(2.45, 0); shape.lineTo(0, 1.8); shape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: 4.0, bevelEnabled: false });
  roofGeo.translate(0, 0, -2.0);
  body.add(at(mesh(roofGeo, s.roof || '#e8939b'), 0, 2.9, 0));
  body.add(at(mesh(new THREE.BoxGeometry(0.2, 0.12, 4.1), '#ffd23f'), 0, 4.72, 0)); // faîtage jaune
  body.add(at(mesh(new THREE.BoxGeometry(0.5, 1.2, 0.5), '#efe6d6'), 1.2, 4.1, -0.7));
  // façade : porte jaune, fenêtres, jardinières
  body.add(at(mesh(new THREE.BoxGeometry(1.1, 1.7, 0.1), '#ffffff'), 0, 1.15, 1.71));
  body.add(at(mesh(new THREE.BoxGeometry(0.9, 1.55, 0.12), '#ffd23f'), 0, 1.1, 1.74));
  body.add(at(mesh(new THREE.SphereGeometry(0.06, 6, 4), '#7a5a00', null, false), 0.3, 1.1, 1.82));
  body.add(at(mesh(new THREE.BoxGeometry(1.6, 0.16, 0.8), '#efe6d6'), 0, 0.38, 2.15));
  [-1.35, 1.35].forEach((x) => {
    body.add(at(windowMesh(), x, 1.85, 1.72));
    body.add(at(mesh(new THREE.BoxGeometry(0.9, 0.2, 0.25), '#c89a72'), x, 1.35, 1.82));
    [-0.25, 0, 0.25].forEach((fx, k) => body.add(at(mesh(new THREE.IcosahedronGeometry(0.1, 0), ['#f5a3ae', '#ffd23f', '#ffffff'][k], null, false), x + fx, 1.5, 1.85)));
  });
  [-2.02, 2.02].forEach((x) => { const w = at(windowMesh(), x, 1.85, 0); w.rotation.y = Math.PI / 2; body.add(w); });

  const label = makeLabel(s.title, i + 1);
  label.position.set(0, 5.7, 0);
  g.add(label);

  // cercle d'arrivée devant la porte
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.5, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.85, depthWrite: false }));
  const dot = new THREE.Mesh(new THREE.CircleGeometry(1.15, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.35, depthWrite: false }));
  const doorDist = 1.7 + 2.3;
  ring.position.set(0, 0.08, doorDist); dot.position.set(0, 0.07, doorDist);
  g.add(ring, dot);

  scene.add(g);
  addBox(hx, hz, g.rotation.y, 2.45, 2.15);
  decorFor(i, g, s);

  const dir = new THREE.Vector2(-hx, -hz).normalize();
  const trig = { x: hx + dir.x * doorDist, z: hz + dir.y * doorDist };

  // chemin de la place à la porte
  const startR = 4.0, endR = T.houseRing - 2.1;
  const len = endR - startR;
  const path = mesh(new THREE.BoxGeometry(2.1, 0.05, len), PATH, null, false);
  path.position.set(Math.cos(theta) * (startR + len / 2), 0.025, Math.sin(theta) * (startR + len / 2));
  path.rotation.y = g.rotation.y;
  island.add(path);
  for (let k = 0; k < 3; k++) { // pas japonais
    const st = mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.06, 7), '#eadcb8', null, false);
    const r = startR + 1 + k * (len - 2) / 2, off = (k % 2 ? 0.55 : -0.55);
    st.position.set(Math.cos(theta) * r - Math.sin(theta) * off, 0.07, Math.sin(theta) * r + Math.cos(theta) * off);
    island.add(st);
  }

  houses.push({ id: s.id, index: i, group: g, body, ring, dot, label, theta, x: hx, z: hz, trig, bounce: 0 });
});

/* Lampadaires entre les chemins */
SECTIONS.forEach((s, i) => {
  const a = houses[i].theta + Math.PI / SECTIONS.length;
  const x = Math.cos(a) * 5.3, z = Math.sin(a) * 5.3;
  const g = new THREE.Group();
  g.add(at(mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.2, 6), '#6c6a86'), 0, 1.1, 0));
  g.add(at(mesh(new THREE.OctahedronGeometry(0.28, 0), '#fff3a8', { emissive: '#ffd23f', emissiveIntensity: 0.6 }), 0, 2.35, 0));
  g.add(at(mesh(new THREE.ConeGeometry(0.3, 0.2, 6), '#6c6a86'), 0, 2.65, 0));
  g.position.set(x, 0, z);
  scene.add(g);
  addCircle(x, z, 0.25);
});

/* ---------- Arbres, buissons, fleurs, rochers ---------- */
const trees = [];
const GREENS = ['#8cc97a', '#73b86f', '#a2d48a', '#94cf8e'];
function makeTree(kind, scale, color) {
  const g = new THREE.Group();
  const sway = new THREE.Group();
  g.add(sway);
  sway.add(at(mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.9, 6), '#b08665'), 0, 0.45, 0));
  if (kind === 'pine') {
    sway.add(at(mesh(new THREE.ConeGeometry(0.95, 1.4, 7), color), 0, 1.3, 0));
    sway.add(at(mesh(new THREE.ConeGeometry(0.72, 1.2, 7), color), 0, 1.95, 0));
    sway.add(at(mesh(new THREE.ConeGeometry(0.46, 0.9, 7), color), 0, 2.5, 0));
  } else {
    sway.add(at(mesh(new THREE.IcosahedronGeometry(0.85, 0), color), 0, 1.6, 0));
    sway.add(at(mesh(new THREE.IcosahedronGeometry(0.55, 0), color), 0.45, 1.25, 0.25));
  }
  g.scale.setScalar(scale);
  g.rotation.y = rand() * Math.PI * 2;
  return { g, sway, phase: rand() * Math.PI * 2 };
}
function distToSeg(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, wx = px - ax, wz = pz - az;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / (vx * vx + vz * vz)));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}
const placed = [];
function freeSpot(x, z, minR, clearance) {
  const r = Math.hypot(x, z);
  if (r > T.islandRadius * shore(Math.atan2(z, x)) - 1.3 || r < minR) return false;
  for (const h of houses) {
    if (Math.hypot(x - h.x, z - h.z) < 4.6) return false;
    if (distToSeg(x, z, 0, 0, h.x, h.z) < 2.3) return false;
    if (Math.hypot(x - h.trig.x, z - h.trig.z) < 3) return false;
  }
  for (const p of placed) if (Math.hypot(x - p.x, z - p.z) < p.r + clearance) return false;
  return true;
}
for (let k = 0, made = 0; k < 900 && made < 44; k++) {
  const r = 9.5 + Math.sqrt(rand()) * 10, a = rand() * Math.PI * 2;
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (!freeSpot(x, z, 9.5, 1.5)) continue;
  const blossom = rand() < 0.14;
  const tr = makeTree(rand() < 0.45 ? 'pine' : 'round', 0.85 + rand() * 0.5, blossom ? '#f7bfd0' : GREENS[Math.floor(rand() * GREENS.length)]);
  tr.g.position.set(x, 0, z);
  scene.add(tr.g);
  trees.push(tr);
  placed.push({ x, z, r: 0.6 });
  addCircle(x, z, 0.45);
  made++;
}
tickers.push((t) => {
  if (REDUCED) return;
  for (const tr of trees) {
    tr.sway.rotation.z = Math.sin(t * 1.3 + tr.phase) * 0.045;
    tr.sway.rotation.x = Math.cos(t * 1.05 + tr.phase) * 0.03;
  }
});
// buissons
for (let k = 0, made = 0; k < 500 && made < 26; k++) {
  const r = 5 + rand() * 14, a = rand() * Math.PI * 2;
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (!freeSpot(x, z, 4.8, 0.8)) continue;
  const b = mesh(new THREE.IcosahedronGeometry(0.4 + rand() * 0.25, 0), GREENS[k % GREENS.length]);
  b.position.set(x, 0.25, z); b.scale.y = 0.75;
  scene.add(b);
  placed.push({ x, z, r: 0.4 });
  addCircle(x, z, 0.35);
  made++;
}
// fleurs (instanciées, sans collision)
{
  const geo = new THREE.IcosahedronGeometry(0.09, 0);
  const colors = ['#f5a3ae', '#ffd23f', '#ffffff', '#b9a6ea'];
  colors.forEach((c, ci) => {
    const inst = new THREE.InstancedMesh(geo, mat(c), 40);
    const m = new THREE.Matrix4();
    let n = 0;
    for (let k = 0; k < 400 && n < 40; k++) {
      const r = 4.6 + rand() * 15, a = rand() * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (r > T.islandRadius * shore(a) - 0.8) continue;
      let ok = true;
      for (const h of houses) if (Math.hypot(x - h.x, z - h.z) < 3) { ok = false; break; }
      if (!ok) continue;
      m.makeTranslation(x, 0.12 + (ci % 2) * 0.04, z);
      inst.setMatrixAt(n++, m);
    }
    inst.count = n;
    scene.add(inst);
  });
}
// rochers sur la plage
for (let k = 0; k < 14; k++) {
  const a = rand() * Math.PI * 2, r = (T.islandRadius + 1.2 + rand() * 1.4) * shore(a);
  const rock = mesh(new THREE.DodecahedronGeometry(0.4 + rand() * 0.5, 0), k % 3 ? '#d8d0e4' : '#c9c1d8');
  rock.position.set(Math.cos(a) * r, -0.25, Math.sin(a) * r);
  rock.scale.y = 0.6; rock.rotation.set(rand(), rand(), rand());
  scene.add(rock);
}

/* Ponton et petite barque */
{
  const a = Math.PI / 2 - T.camYaw + 0.25;
  const g = new THREE.Group();
  const r0 = T.islandRadius * shore(a) + 0.5;
  for (let k = 0; k < 7; k++) g.add(at(mesh(new THREE.BoxGeometry(1.7, 0.1, 0.62), k % 2 ? '#d9b38c' : '#cfa57c'), 0, -0.05, k * 0.68));
  [[-0.8, 0.5], [0.8, 0.5], [-0.8, 4.1], [0.8, 4.1]].forEach(([x, z]) => g.add(at(mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.2, 6), '#a47c5b'), x, -0.4, z)));
  g.position.set(Math.cos(a) * r0, 0, Math.sin(a) * r0);
  g.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
  scene.add(g);
  const boat = new THREE.Group();
  const hull = mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.6, 8, 1, false, Math.PI / 2, Math.PI), '#f5a3ae');
  hull.rotation.x = Math.PI / 2; hull.rotation.z = Math.PI;
  boat.add(hull);
  boat.add(at(mesh(new THREE.BoxGeometry(1.4, 0.08, 0.3), '#ffffff'), 0, 0.02, 0));
  boat.add(at(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 5), '#a47c5b'), 0, 0.7, 0.4));
  boat.add(at(mesh(new THREE.BoxGeometry(0.04, 0.4, 0.5), '#ffd23f'), 0, 1.15, 0.65));
  const bx = Math.cos(a) * (r0 + 3) + Math.cos(a + Math.PI / 2) * 1.9, bz = Math.sin(a) * (r0 + 3) + Math.sin(a + Math.PI / 2) * 1.9;
  boat.position.set(bx, -0.35, bz);
  boat.rotation.y = g.rotation.y;
  scene.add(boat);
  tickers.push((t) => {
    boat.position.y = -0.3 + Math.sin(t * 1.4) * 0.07;
    boat.rotation.z = Math.sin(t * 1.1) * 0.06;
    boat.rotation.x = Math.cos(t * 0.9) * 0.04;
  });
}

/* ---------- Nuages ---------- */
const clouds = [];
const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: 1, transparent: true, opacity: 0.92 });
for (let k = 0; k < 8; k++) {
  const g = new THREE.Group();
  const n = 3 + Math.floor(rand() * 3);
  for (let j = 0; j < n; j++) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), cloudMat.clone());
    puff.scale.setScalar(0.9 + rand() * 0.9);
    puff.position.set(j * 1.3 - n * 0.6, rand() * 0.5, (rand() - 0.5) * 1.2);
    puff.castShadow = true;
    g.add(puff);
  }
  g.position.set(-50 + rand() * 100, 9 + rand() * 2, -30 + rand() * 46);
  g.scale.setScalar(0.55 + rand() * 0.35);
  scene.add(g);
  clouds.push({ g, speed: 0.5 + rand() * 0.6 });
}

/* ---------- Oiseaux ---------- */
const birds = [];
function makeBird() {
  const g = new THREE.Group();
  const body = mesh(new THREE.ConeGeometry(0.12, 0.55, 4), '#ffffff', null, false);
  body.rotation.x = Math.PI / 2;
  g.add(body);
  g.add(at(mesh(new THREE.ConeGeometry(0.05, 0.14, 4), '#ffd23f', null, false), 0, 0, 0.33)).children[1].rotation.x = Math.PI / 2;
  const wingGeo = new THREE.BoxGeometry(0.55, 0.02, 0.22);
  wingGeo.translate(0.28, 0, 0);
  const wl = mesh(wingGeo, '#f3f1fa', null, false), wr = mesh(wingGeo, '#f3f1fa', null, false);
  wr.rotation.y = Math.PI;
  g.add(wl, wr);
  return { g, wl, wr };
}
[[0, 3, 16, 9, 0.22], [1, 3, 24, 11, -0.16], [2, 1, 12, 8.5, 0.3]].forEach(([f, count, R, y, w]) => {
  const phase0 = rand() * Math.PI * 2;
  for (let k = 0; k < count; k++) {
    const b = makeBird();
    scene.add(b.g);
    b.g.scale.setScalar(0.8);
    birds.push({ ...b, R: R + (k % 2 ? 1 : -1) * k * 0.6, y: y + k * 0.15, w, phase: phase0 - k * 0.07 * Math.sign(w), flap: rand() * 6 });
  }
});

/* ---------- Le coursier à vélo ---------- */
// départ : en bas de la place, tourné vers la droite de l'écran
const bike = { x: Math.sin(T.camYaw) * 3.4, z: Math.cos(T.camYaw) * 3.4, heading: 0, speed: 0, lean: 0, wheel: 0, dist: 0 };
bike.heading = Math.atan2(Math.cos(T.camYaw), -Math.sin(T.camYaw));
const rider = new THREE.Group();
const leanG = new THREE.Group();
rider.add(leanG);
const YELLOW = '#ffcf33';
function wheel() {
  const w = new THREE.Group();
  const tire = mesh(new THREE.TorusGeometry(0.36, 0.07, 6, 14), '#3d3a4b');
  tire.rotation.y = Math.PI / 2;
  w.add(tire);
  for (let k = 0; k < 3; k++) {
    const sp = mesh(new THREE.BoxGeometry(0.03, 0.68, 0.03), '#d8d3e6', null, false);
    sp.rotation.x = (k * Math.PI) / 3;
    w.add(sp);
  }
  w.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 6).rotateZ(Math.PI / 2), YELLOW));
  return w;
}
const wFront = at(wheel(), 0, 0.43, 0.62);
const wBack = at(wheel(), 0, 0.43, -0.62);
leanG.add(wFront, wBack);
const tube = (len, x, y, z, rx) => { const m = at(mesh(new THREE.BoxGeometry(0.09, 0.09, len), YELLOW), x, y, z); m.rotation.x = rx; leanG.add(m); return m; };
tube(1.0, 0, 0.82, 0.02, 0.15);    // cadre haut
tube(0.85, 0, 0.62, 0.12, -0.75);  // cadre bas
tube(0.6, 0, 0.6, -0.42, 0.9);     // hauban
leanG.add(at(mesh(new THREE.BoxGeometry(0.08, 0.55, 0.08), YELLOW), 0, 0.72, 0.58)); // fourche
leanG.add(at(mesh(new THREE.BoxGeometry(0.7, 0.06, 0.06), '#3d3a4b'), 0, 1.08, 0.5)); // guidon
leanG.add(at(mesh(new THREE.BoxGeometry(0.22, 0.07, 0.34), '#3d3a4b'), 0, 1.0, -0.3)); // selle
leanG.add(at(mesh(new THREE.SphereGeometry(0.07, 6, 4), '#fff3a8', { emissive: '#ffd23f', emissiveIntensity: 0.8 }, false), 0, 0.95, 0.68)); // phare
// porte-bagage + caisse de livraison jaune
leanG.add(at(mesh(new THREE.BoxGeometry(0.42, 0.05, 0.5), '#3d3a4b'), 0, 0.9, -0.66));
const crate = new THREE.Group();
crate.add(mesh(new THREE.BoxGeometry(0.62, 0.5, 0.56), '#ffd23f'));
crate.add(at(mesh(new THREE.BoxGeometry(0.66, 0.08, 0.6), '#f2b705'), 0, 0.27, 0));
crate.add(at(mesh(new THREE.BoxGeometry(0.64, 0.1, 0.12), '#ffffff', null, false), 0, 0, 0.23));
leanG.add(at(crate, 0, 1.2, -0.7));
// cycliste
const body = new THREE.Group();
leanG.add(body);
const torso = at(mesh(new THREE.BoxGeometry(0.42, 0.55, 0.3), '#fffaf0'), 0, 1.38, -0.12);
torso.rotation.x = 0.35;
body.add(torso);
body.add(at(mesh(new THREE.BoxGeometry(0.44, 0.12, 0.32), '#ffd23f', null, false), 0, 1.22, -0.18)); // ceinture
const head = at(mesh(new THREE.IcosahedronGeometry(0.2, 1), '#f2c9a0'), 0, 1.82, 0.05);
body.add(head);
const cap = at(mesh(new THREE.SphereGeometry(0.215, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), '#ffd23f'), 0, 1.86, 0.05);
body.add(cap);
body.add(at(mesh(new THREE.BoxGeometry(0.3, 0.04, 0.2), '#f2b705'), 0, 1.87, 0.26)); // visière
const armL = at(mesh(new THREE.BoxGeometry(0.1, 0.1, 0.55), '#fffaf0'), -0.24, 1.33, 0.25);
const armR = at(mesh(new THREE.BoxGeometry(0.1, 0.1, 0.55), '#fffaf0'), 0.24, 1.33, 0.25);
armL.rotation.x = armR.rotation.x = 0.45;
body.add(armL, armR);
const legs = [];
[-0.13, 0.13].forEach((x) => {
  const hip = at(new THREE.Group(), x, 1.08, -0.2);
  const leg = at(mesh(new THREE.BoxGeometry(0.14, 0.62, 0.16), '#6f7fb8'), 0, -0.3, 0.08);
  const shoe = at(mesh(new THREE.BoxGeometry(0.15, 0.1, 0.24), '#3d3a4b'), 0, -0.6, 0.14);
  hip.add(leg, shoe);
  body.add(hip);
  legs.push(hip);
});
const shadowBlob = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3b3552', transparent: true, opacity: 0.12, depthWrite: false }));
shadowBlob.position.y = 0.09;
scene.add(shadowBlob);
rider.scale.setScalar(T.bikeScale);
scene.add(rider);

/* poussière derrière le vélo */
const dust = [];
const dustMat = new THREE.MeshStandardMaterial({ color: '#f6eedc', flatShading: true, roughness: 1 });
for (let k = 0; k < 22; k++) {
  const d = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), dustMat);
  d.visible = false; scene.add(d);
  dust.push({ m: d, life: 0 });
}
let dustTimer = 0, dustIdx = 0;

/* ---------- Commandes ---------- */
const keys = new Set();
const CODES = {
  up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
  boost: ['ShiftLeft', 'ShiftRight'],
};
const MOVE = new Set([].concat(CODES.up, CODES.down, CODES.left, CODES.right));
let zoom = 1, zoomTarget = 1;
let autoTarget = null; // { id, x, z, focus }
let stuck = 0, detour = 0;
let bells = 0, bubbleT = 0;
let paused = false;

function isTyping(el) { return el && el.closest && el.closest('input, textarea, select, [contenteditable="true"]'); }
function focusInCard() { const c = document.getElementById('card'); return c && !c.hidden && c.contains(document.activeElement); }

window.addEventListener('keydown', (e) => {
  if (paused || isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
  const code = e.code;
  if (MOVE.has(code)) {
    if (focusInCard() && code.startsWith('Arrow')) return; // laisser défiler la fiche
    keys.add(code);
    cancelRide();
    UI.dismissWelcome();
    if (code.startsWith('Arrow')) e.preventDefault();
    return;
  }
  if (code === 'ShiftLeft' || code === 'ShiftRight') { keys.add(code); return; }
  if (code === 'Space') {
    const tag = e.target && e.target.tagName;
    if (tag === 'BUTTON' || tag === 'A') return; // Espace active le bouton
    e.preventDefault();
    ringBell();
    return;
  }
  const m = /^(Digit|Numpad)([1-9])$/.exec(code);
  if (m) {
    const s = SECTIONS[Number(m[2]) - 1];
    if (s) { rideTo(s.id, { focus: false }); UI.dismissWelcome(); }
    return;
  }
  if (code === 'Enter' || code === 'NumpadEnter') {
    const tag = e.target && e.target.tagName;
    if (tag === 'BUTTON' || tag === 'A') return;
    if (UI.state.nearId && UI.state.openId !== UI.state.nearId) {
      UI.openSection(UI.state.nearId, { source: 'ride', focus: false });
      opened = UI.state.nearId;
    }
    return;
  }
  if (code === 'Equal' || code === 'NumpadAdd' || e.key === '+') zoomTarget = Math.max(T.zoomMin, zoomTarget - 0.15);
  if (code === 'Minus' || code === 'NumpadSubtract' || e.key === '-') zoomTarget = Math.min(T.zoomMax, zoomTarget + 0.15);
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); });
window.addEventListener('blur', () => keys.clear());
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoomTarget = Math.min(T.zoomMax, Math.max(T.zoomMin, zoomTarget + Math.sign(e.deltaY) * 0.08));
}, { passive: false });
// cliquer/toucher une maison dans la scène : y aller
const raycaster = new THREE.Raycaster();
canvas.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const r = canvas.getBoundingClientRect();
  const v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(v, camera);
  const hits = raycaster.intersectObjects(houses.map((h) => h.group), true);
  if (hits.length) {
    let o = hits[0].object;
    while (o && !houses.find((h) => h.group === o)) o = o.parent;
    const h = houses.find((hh) => hh.group === o);
    if (h) { rideTo(h.id, { focus: false }); UI.dismissWelcome(); }
  }
});

function rideTo(id, opts) {
  const h = houses.find((x) => x.id === id);
  if (!h) return;
  autoTarget = { id, x: h.trig.x, z: h.trig.z, focus: !!(opts && opts.focus) };
  stuck = 0; detour = 0;
  UI.setTarget(id);
}
function cancelRide() { if (autoTarget) { autoTarget = null; UI.setTarget(null); } }

let audio = null;
function ringBell() {
  bells++;
  UI.state.bells = bells;
  bubbleT = 1.1;
  UI.dismissWelcome();
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const now = audio.currentTime;
    [[1568, 0], [2093, 0.16]].forEach(([f, d]) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, now + d);
      g.gain.exponentialRampToValueAtTime(0.18, now + d + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + d + 0.7);
      o.connect(g).connect(audio.destination);
      o.start(now + d); o.stop(now + d + 0.75);
    });
  } catch (err) { /* pas de son, ce n'est pas grave */ }
}

/* ---------- Logique du vélo ---------- */
let opened = null;      // maison dont la fiche a été ouverte en roulant
const _tmp = new THREE.Vector3();

function collide(p) {
  for (const c of colliders) {
    if (c.type === 'c') {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + T.bikeRadius;
      if (d < min) {
        if (d < 1e-4) { p.x += min; continue; }
        p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min;
      }
    } else {
      const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
      const dx = p.x - c.x, dz = p.z - c.z;
      let lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
      const ew = c.hw + T.bikeRadius, ed = c.hd + T.bikeRadius;
      if (Math.abs(lx) < ew && Math.abs(lz) < ed) {
        if (ew - Math.abs(lx) < ed - Math.abs(lz)) lx = Math.sign(lx || 1) * ew; else lz = Math.sign(lz || 1) * ed;
        p.x = c.x + lx * cs + lz * sn; p.z = c.z - lx * sn + lz * cs;
      }
    }
  }
  const r = Math.hypot(p.x, p.z), lim = T.islandRadius * shore(Math.atan2(p.z, p.x)) - 1.0;
  if (r > lim) { p.x *= lim / r; p.z *= lim / r; }
}

function updateBike(dt) {
  // commande « écran » → monde (caméra tournée de camYaw)
  let ix = 0, iy = 0;
  if (CODES.right.some((c) => keys.has(c))) ix += 1;
  if (CODES.left.some((c) => keys.has(c))) ix -= 1;
  if (CODES.up.some((c) => keys.has(c))) iy += 1;
  if (CODES.down.some((c) => keys.has(c))) iy -= 1;
  ix += UI.joy.x; iy += UI.joy.y;
  const cy = Math.cos(T.camYaw), sy = Math.sin(T.camYaw);
  let wx = ix * cy - iy * sy, wz = -ix * sy - iy * cy;
  let mag = Math.min(1, Math.hypot(wx, wz));
  let boost = CODES.boost.some((c) => keys.has(c));

  if (autoTarget && mag < 0.1) {
    let dx = autoTarget.x - bike.x, dz = autoTarget.z - bike.z;
    const d = Math.hypot(dx, dz);
    if (detour > 0) { // contourner un obstacle
      detour -= dt;
      const a = Math.atan2(dx, dz) + 1.2;
      dx = Math.sin(a); dz = Math.cos(a);
    }
    wx = dx; wz = dz;
    mag = Math.min(1, d / 2.5) * 0.95 + 0.05;
    boost = d > 8;
    if (d < 0.6) { wx = 0; wz = 0; mag = 0; }
  }

  if (mag > 0.08) {
    const desired = Math.atan2(wx, wz);
    const diff = wrapAngle(desired - bike.heading);
    const rate = T.turnRate * (1.35 - 0.45 * Math.min(1, bike.speed / T.maxSpeed));
    const turn = Math.max(-rate * dt, Math.min(rate * dt, diff));
    bike.heading = wrapAngle(bike.heading + turn);
    const target = T.maxSpeed * mag * (boost ? T.boost : 1) * (Math.abs(diff) > 1.9 ? 0.35 : 1);
    bike.speed = bike.speed < target ? Math.min(target, bike.speed + T.accel * dt) : Math.max(target, bike.speed - T.friction * dt);
    bike.lean = damp(bike.lean, -(turn / Math.max(dt, 1e-4)) / T.turnRate * 0.32 * Math.min(1, bike.speed / T.maxSpeed), 8, dt);
  } else {
    bike.speed = Math.max(0, bike.speed - T.friction * dt);
    bike.lean = damp(bike.lean, 0, 6, dt);
  }

  const before = { x: bike.x, z: bike.z };
  const p = { x: bike.x + Math.sin(bike.heading) * bike.speed * dt, z: bike.z + Math.cos(bike.heading) * bike.speed * dt };
  collide(p);
  const moved = Math.hypot(p.x - before.x, p.z - before.z);
  bike.x = p.x; bike.z = p.z;
  bike.dist += moved;
  if (dt > 0 && bike.speed > 0.5 && moved < bike.speed * dt * 0.35) {
    bike.speed = Math.max(moved / dt, bike.speed * 0.6);
    if (autoTarget) { stuck += dt; if (stuck > 0.35) { detour = 0.7; stuck = 0; } }
  } else stuck = Math.max(0, stuck - dt);

  bike.wheel += (bike.speed * dt) / 0.43;

  // pose du modèle
  rider.position.set(bike.x, 0, bike.z);
  rider.rotation.y = bike.heading;
  leanG.rotation.z = bike.lean;
  wFront.rotation.x = wBack.rotation.x = bike.wheel;
  const crank = bike.wheel * 0.55;
  legs[0].rotation.x = Math.sin(crank) * 0.55 - 0.2;
  legs[1].rotation.x = Math.sin(crank + Math.PI) * 0.55 - 0.2;
  body.position.y = bike.speed > 0.2 ? Math.abs(Math.sin(crank)) * 0.03 : 0;
  shadowBlob.position.set(bike.x, 0.09, bike.z);

  // poussière
  dustTimer -= dt;
  if (bike.speed > 4 && dustTimer <= 0 && !REDUCED) {
    dustTimer = 0.06;
    const d = dust[dustIdx++ % dust.length];
    d.life = 0.7; d.m.visible = true;
    d.m.position.set(bike.x - Math.sin(bike.heading) * 0.9 + (Math.random() - 0.5) * 0.3, 0.15, bike.z - Math.cos(bike.heading) * 0.9 + (Math.random() - 0.5) * 0.3);
  }
  for (const d of dust) {
    if (d.life <= 0) continue;
    d.life -= dt;
    const k = Math.max(0, d.life / 0.7);
    d.m.scale.setScalar(0.4 + (1 - k) * 1.2 * k + 0.2 * k);
    d.m.position.y += dt * 0.4;
    if (d.life <= 0) d.m.visible = false;
  }
}

function updateHouses(dt, t) {
  let nearest = null, nd = Infinity;
  for (const h of houses) {
    const d = Math.hypot(bike.x - h.trig.x, bike.z - h.trig.z);
    if (d < nd) { nd = d; nearest = h; }
    const active = UI.state.openId === h.id;
    const pulse = REDUCED ? 1 : 1 + Math.sin(t * 3 + h.index) * 0.06;
    h.ring.scale.set(pulse * (active ? 1.12 : 1), 1, pulse * (active ? 1.12 : 1));
    h.ring.material.opacity = active ? 1 : 0.75;
    h.dot.material.opacity = active ? 0.7 : 0.3;
    if (h.bounce > 0) {
      h.bounce = Math.max(0, h.bounce - dt);
      const k = h.bounce / 0.6;
      h.body.scale.set(1 - Math.sin(k * Math.PI) * 0.03, 1 + Math.sin(k * Math.PI) * 0.07, 1);
    }
    h.label.position.y = 5.7 + (REDUCED ? 0 : Math.sin(t * 1.6 + h.index) * 0.12);
  }
  // entrer dans le cercle → ouvrir la fiche
  const passingBy = autoTarget && nearest && autoTarget.id !== nearest.id; // en route vers une autre maison
  if (nearest && nd < T.triggerRadius && opened !== nearest.id && !passingBy) {
    opened = nearest.id;
    const viaKeyboard = autoTarget && autoTarget.id === nearest.id && autoTarget.focus;
    if (UI.state.openId !== nearest.id) UI.openSection(nearest.id, { source: 'ride', focus: viaKeyboard });
    nearest.bounce = 0.6;
    if (autoTarget && autoTarget.id === nearest.id) { autoTarget = null; UI.setTarget(null); }
  }
  // s'éloigner → refermer
  if (opened) {
    const h = houses.find((x) => x.id === opened);
    const d = Math.hypot(bike.x - h.trig.x, bike.z - h.trig.z);
    if (d > T.leaveRadius) {
      if (UI.state.openId === opened && !(autoTarget && autoTarget.id === opened)) {
        if (!focusInCard()) UI.closeCard({ byUser: false });
      }
      opened = null;
    }
  }
  const near = nearest && nd < T.nearRadius ? nearest.id : null;
  if (near !== UI.state.nearId) UI.setNear(near);
}

function updateAmbient(dt, t) {
  for (const f of tickers) f(t, dt);
  // nuages qui dérivent et deviennent transparents au-dessus du vélo
  for (const c of clouds) {
    if (!REDUCED) c.g.position.x += c.speed * dt;
    if (c.g.position.x > 55) c.g.position.x = -55;
    // plus le nuage est au centre de l'écran, plus il devient transparent (on voit toujours le vélo)
    _tmp.copy(c.g.position).project(camera);
    const nd = Math.hypot(_tmp.x, _tmp.y * 1.2);
    const k = Math.min(1, Math.max(0, (nd - 0.7) / 0.3));
    const o = k * 0.92;
    for (const p of c.g.children) p.material.opacity = AUTOMATED ? o : damp(p.material.opacity, o, 4, dt);
    c.g.visible = c.g.children[0].material.opacity > 0.3;
  }
  // oiseaux
  for (const b of birds) {
    const a = b.phase + t * b.w;
    b.g.position.set(Math.cos(a) * b.R, b.y + Math.sin(t * 0.9 + b.phase) * 0.4, Math.sin(a) * b.R);
    b.g.rotation.y = -a + (b.w > 0 ? Math.PI : 0);
    b.g.rotation.z = (b.w > 0 ? -1 : 1) * 0.2;
    const f = REDUCED ? 0.2 : Math.sin(t * 9 + b.flap) * 0.6;
    b.wl.rotation.z = f; b.wr.rotation.z = -f;
  }
}

/* ---------- Caméra ---------- */
const camLook = new THREE.Vector3(bike.x * 0.8, 0, bike.z * 0.8);
let intro = AUTOMATED || REDUCED ? 0 : 1;
function resize() {
  const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

function updateCamera(dt) {
  zoom = damp(zoom, zoomTarget, 6, dt);
  if (intro > 0) intro = Math.max(0, intro - dt / 2.6);
  const ease = intro * intro * (3 - 2 * intro);
  const aspectBoost = camera.aspect < 1 ? 1 + (1 - camera.aspect) * 0.9 : 1;
  const dist = T.camDist * zoom * aspectBoost * (1 + ease * 0.9);
  const lead = Math.min(1.6, bike.speed * 0.25);
  // on vise un peu au-dessus du vélo (vers le haut de l'écran) pour laisser la place aux boutons du bas
  const up = 1.6;
  const tx = (bike.x + Math.sin(bike.heading) * lead) * 0.82 - Math.sin(T.camYaw) * up;
  const tz = (bike.z + Math.cos(bike.heading) * lead) * 0.82 - Math.cos(T.camYaw) * up;
  camLook.x = damp(camLook.x, tx, T.camLerp, dt);
  camLook.z = damp(camLook.z, tz, T.camLerp, dt);
  const pitch = T.camPitch + ease * 0.25, yaw = T.camYaw + ease * 0.6;
  camera.position.set(
    camLook.x + Math.sin(yaw) * Math.cos(pitch) * dist,
    Math.sin(pitch) * dist,
    camLook.z + Math.cos(yaw) * Math.cos(pitch) * dist
  );
  camera.lookAt(camLook.x, 0, camLook.z);
}

function updateBubble(dt) {
  if (bubbleT > 0) bubbleT -= dt;
  _tmp.set(bike.x, 2.5, bike.z).project(camera);
  const r = canvas.getBoundingClientRect();
  UI.bubble((_tmp.x * 0.5 + 0.5) * r.width, (-_tmp.y * 0.5 + 0.5) * r.height, bubbleT > 0);
}

/* ---------- Boucle ---------- */
let last = performance.now(), time = 0, frames = 0;
let lastFrameAt = 0;
function frame() {
  const now = performance.now();
  lastFrameAt = now;
  const real = Math.max(0, (now - last) / 1000);
  last = now;
  if (!paused) {
    // pas fixes : la simulation reste juste même si l'onglet est ralenti (en arrière-plan ou en test)
    const n = Math.min(AUTOMATED ? 8 : 3, Math.max(1, Math.ceil(real / 0.034)));
    const dt = Math.min(real / n, 0.05);
    for (let i = 0; i < n; i++) {
      time += dt;
      updateBike(dt);
      updateHouses(dt, time);
      updateAmbient(dt, time);
      updateCamera(dt);
    }
    updateBubble(dt);
    renderer.render(scene, camera);
  }
  frames++;
  if (frames === 120) {
    document.documentElement.setAttribute('data-frames-ready', '1');
    window.__READY__ = true;
  }
}
renderer.setAnimationLoop(frame);
// si le navigateur suspend l'animation (fenêtre cachée, capture automatique), on continue de dessiner
setInterval(() => { if (performance.now() - lastFrameAt > 120) frame(); }, 50);

/* ---------- API pour l'interface ---------- */
const api = {
  rideTo,
  cancelRide,
  ringBell,
  pause(p) { paused = !!p; if (p) keys.clear(); else last = performance.now(); },
  onCardOpen(id) { const h = houses.find((x) => x.id === id); if (h) h.bounce = 0.6; },
  onCardClose(id, byUser) { if (byUser && opened === id) { /* rester « ouverte » tant qu'on ne s'éloigne pas */ } },
  state() { return { x: bike.x, z: bike.z, speed: bike.speed, heading: bike.heading, dist: bike.dist, bells, frames, autoTarget: autoTarget && autoTarget.id }; },
  houses: houses.map((h) => ({ id: h.id, x: h.trig.x, z: h.trig.z })),
  tuning: T,
};
window.WORLD = api;
UI.worldReady(api);

/* Lien direct vers une maison : index.html#projets place le vélo devant la porte et ouvre la fiche */
function openFromHash() {
  const id = decodeURIComponent(location.hash.replace(/^#/, ''));
  const h = houses.find((x) => x.id === id);
  if (!h) return;
  const dir = Math.atan2(h.x - h.trig.x, h.z - h.trig.z);
  bike.x = h.trig.x - Math.sin(dir) * 0.6; bike.z = h.trig.z - Math.cos(dir) * 0.6; bike.heading = dir; bike.speed = 0;
  camLook.set(bike.x * 0.82, 0, bike.z * 0.82);
  intro = 0;
  UI.dismissWelcome();
}
if (!SELFTEST) openFromHash();
window.addEventListener('hashchange', openFromHash);

/* ---------- Auto-test (?selftest) : on pilote le vélo comme un joueur ---------- */
if (SELFTEST) runSelfTest();

function key(type, code) { window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true })); }
function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }
async function waitFor(fn, ms) { const t0 = performance.now(); while (performance.now() - t0 < ms) { if (fn()) return true; await wait(50); } return fn(); }
// attendre du temps « de jeu » (indépendant de la fluidité de la machine)
function waitSim(s) { const t0 = time; return waitFor(() => time - t0 >= s, 60000); }

async function runSelfTest() {
  const steps = [];
  await waitFor(() => frames > 30, 8000);
  // 1) rouler : maintenir « droite » 1,5 s puis « haut » (Z/W) 0,4 s
  const p0 = { x: bike.x, z: bike.z };
  key('keydown', 'ArrowRight');
  await waitSim(1.5);
  key('keyup', 'ArrowRight');
  key('keydown', 'KeyW');
  await waitSim(0.4);
  key('keyup', 'KeyW');
  const moved = Math.hypot(bike.x - p0.x, bike.z - p0.z);
  steps.push({ step: 'move', passed: moved > 3, detail: `le vélo a roulé ${moved.toFixed(1)} m (vitesse max ${T.maxSpeed} m/s), cap ${(bike.heading * 180 / Math.PI).toFixed(0)}°` });

  // 2) action : touche « 2 » → le vélo rejoint la maison Projets et sa fiche s'ouvre ; sonnette
  key('keydown', 'Digit2'); key('keyup', 'Digit2');
  const target = SECTIONS[1] && SECTIONS[1].id;
  const ok = await waitFor(() => UI.state.openId === target, 90000);
  const title = document.getElementById('card-title').textContent;
  key('keydown', 'Space'); key('keyup', 'Space');
  await wait(100);
  steps.push({ step: 'act', passed: ok && bells > 0, detail: ok ? `arrivé devant « ${title} », fiche ouverte ; sonnette ×${bells}` : `fiche non ouverte (position ${bike.x.toFixed(1)}, ${bike.z.toFixed(1)})` });

  // 3) interface : nom, boutons des maisons, aide, fiche
  const vis = (el) => el && !el.hidden && el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden';
  const navBtns = document.querySelectorAll('#house-nav-list button');
  const hudOk = vis(document.getElementById('brand-name')) && navBtns.length === SECTIONS.length && vis(document.getElementById('hint')) && vis(document.getElementById('card'));
  steps.push({ step: 'hud', passed: !!hudOk, detail: `nom « ${document.getElementById('brand-name').textContent} », ${navBtns.length} boutons de maisons, aide clavier, fiche « ${title} » affichée` });

  // 4) partir vers une autre maison (touche « 4 ») : la fiche se referme en s'éloignant
  key('keydown', 'Digit4'); key('keyup', 'Digit4');
  await waitFor(() => UI.state.openId !== target, 60000);
  steps.push({ step: 'leave', passed: UI.state.openId !== target, detail: UI.state.openId === target ? 'la fiche est restée ouverte' : 'la fiche se referme en s\'éloignant' });

  const result = { version: 1, steps };
  window.__SELF_TEST__ = result;
  const out = document.getElementById('self-test-output');
  out.textContent = JSON.stringify(result);
  document.documentElement.setAttribute('data-self-test', 'done');
  console.log('SELF_TEST ' + JSON.stringify(result));
  // le lanceur (main.py --self-test) récupère le résultat ici ; ailleurs cette requête échoue sans gêne
  fetch('__self-test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(result) }).catch(() => {});
}
