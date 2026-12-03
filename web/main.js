// inkbeat-shorts Engine: True 3D Character3D Pool + Sky Drone Dive + Folded Beat-Camera Rig + 10 Distinct 3D Sets
import * as THREE from "./lib/three.module.js";
import { Character3D } from "./characters/stickman.js";
import { buildAllSets } from "./sets/sets.js";

const FILM = window.FILM || window.__FILM__;
const FPS = FILM.fps || 30;
const W = 720, H = 1280;

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOutCubic = (x) => { const c = clamp(x); return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2; };
const easeOutQuart = (x) => 1 - Math.pow(1 - clamp(x), 4);

const canvas = document.getElementById("c") || document.createElement("canvas");
if (!canvas.parentNode) document.body.appendChild(canvas);
canvas.width = W; canvas.height = H;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H, false);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, W / H, 0.1, 160);

const hemi = new THREE.HemisphereLight("#c8d8f0", "#4a4e58", 0.78); scene.add(hemi);
const keyLight = new THREE.DirectionalLight("#fff4e0", 1.90);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.bias = -0.0005;
scene.add(keyLight); scene.add(keyLight.target);
const fillLight = new THREE.DirectionalLight("#7094cc", 0.52);
fillLight.position.set(-4, 3, 5); scene.add(fillLight);

const MOODS = {
  cold:   { sky: "#8ea4be", fog: "#a8bad0", hemiSky: "#b8d0ec", hemiGnd: "#444c5a", hemiI: 0.78, keyCol: "#e0ecfc", keyI: 1.75, keyDir: [0.55, 0.85, 0.5], fillCol: "#627eb0", fillI: 0.52, vig: 0.22 },
  lamp:   { sky: "#181e2c", fog: "#1e2436", hemiSky: "#627cb0", hemiGnd: "#443024", hemiI: 0.62, keyCol: "#ffc878", keyI: 2.05, keyDir: [0.45, 0.72, 0.6], fillCol: "#4a6aa4", fillI: 0.55, vig: 0.30 },
  day:    { sky: "#8ec0ec", fog: "#c8dcf0", hemiSky: "#dceeff", hemiGnd: "#70685c", hemiI: 0.84, keyCol: "#fff6e6", keyI: 2.05, keyDir: [0.6, 0.9, 0.5], fillCol: "#7aa0d8", fillI: 0.48, vig: 0.14 },
  dusk:   { sky: "#745478", fog: "#94748c", hemiSky: "#ae88ae", hemiGnd: "#4e3a34", hemiI: 0.74, keyCol: "#ffc07c", keyI: 1.95, keyDir: [-0.55, 0.65, 0.6], fillCol: "#5c70b0", fillI: 0.52, vig: 0.24 },
  night:  { sky: "#142656", fog: "#1a2f66", hemiSky: "#6f86ff", hemiGnd: "#222846", hemiI: 0.82, keyCol: "#7a94ff", keyI: 1.80, keyDir: [-0.4, 0.85, 0.5], fillCol: "#425894", fillI: 0.52, vig: 0.34 },
  golden: { sky: "#e8a878", fog: "#f4cca0", hemiSky: "#ffe6be", hemiGnd: "#725e4e", hemiI: 0.88, keyCol: "#ffd490", keyI: 2.20, keyDir: [0.55, 0.78, 0.55], fillCol: "#7898cc", fillI: 0.52, vig: 0.12 },
};

const SETS = buildAllSets(scene);
const charPool = Array.from({ length: 5 }, () => new Character3D(scene));

const ovC = document.createElement("canvas"); ovC.width = W; ovC.height = H;
const ovG = ovC.getContext("2d");
const ovTex = new THREE.CanvasTexture(ovC); ovTex.colorSpace = THREE.SRGBColorSpace;
const ovScene = new THREE.Scene(), ovCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
ovScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: ovTex, transparent: true, depthTest: false, depthWrite: false })));

function setupAtTime(t) {
  for (const s of FILM.setups) if (t >= s.t0 && t < s.t1) return s;
  return FILM.setups[FILM.setups.length - 1];
}
function activeWord(t) {
  const te = t + 2 / FPS;
  for (const w of FILM.words) if (te >= w.t0 && te <= w.t1 + 0.06) return w;
  return null;
}

// Folded inkbeat-shorts beat-camera rig + continuous sky drone dive support!
function poseAt(setup, t, f) {
  const dtSetup = Math.max(0, t - setup.t0);
  const uSetup = clamp(dtSetup / Math.max(setup.t1 - setup.t0, 0.001));
  const pos = new THREE.Vector3(...setup.baseCam.pos);
  const look = new THREE.Vector3(...setup.baseCam.look);
  let fov = setup.baseCam.fov || 60;
  let roll = 0;

  // Optional explicit drone/crane path (e.g. sky overview diving straight down into CELL #7!)
  if (setup.droneTo) {
    const k = easeInOutCubic(uSetup);
    pos.lerp(new THREE.Vector3(...setup.droneTo.pos), k);
    look.lerp(new THREE.Vector3(...setup.droneTo.look), k);
    if (setup.droneTo.fov) fov = lerp(fov, setup.droneTo.fov, k);
  } else {
    // Continuous subtle drift between beats (~3%/s push + ~1.8 deg/s lateral arc)
    const rel = pos.clone().sub(look);
    rel.applyAxisAngle(new THREE.Vector3(0, 1, 0), dtSetup * (1.8 * Math.PI / 180));
    rel.multiplyScalar(Math.max(0.76, 1.0 - dtSetup * 0.028));
    pos.copy(look).add(rel);
  }

  for (const b of (setup.beats || [])) {
    const uRaw = (t - (b.at - 0.16)) / Math.max(b.dur || 0.65, 0.08);
    if (uRaw <= 0) continue;
    const u = b.type === "PUNCH" ? easeOutQuart(clamp(uRaw)) : easeInOutCubic(clamp(uRaw));
    const v = pos.clone().sub(look);
    const dist = Math.max(0.8, v.length());
    const right = new THREE.Vector3(0, 1, 0).cross(v).normalize();

    if (b.type === "PUSH" || b.type === "PUNCH") { v.multiplyScalar(1.0 - (b.amt || 0.14) * u); pos.copy(look).add(v); }
    else if (b.type === "PULL") { v.multiplyScalar(1.0 + (b.amt || 0.16) * u); pos.copy(look).add(v); }
    else if (b.type === "ORBIT") {
      v.applyAxisAngle(new THREE.Vector3(0, 1, 0), ((b.amt || 14) * Math.PI / 180) * u);
      pos.copy(look).add(v);
      if (b.roll) roll += b.roll * Math.sin(clamp(uRaw) * Math.PI);
    } else if (b.type === "CRANE") { const dy = dist * (b.amt || 0.18) * u; pos.y += dy; look.y += dy * 0.45; }
    else if (b.type === "DOLLY") { const dx = dist * (b.amt || 0.18) * u; pos.addScaledVector(right, dx); look.addScaledVector(right, dx * 0.72); }

    if (b.shake && uRaw > 0.1 && uRaw < 1.3) {
      const decay = 1.0 - clamp((uRaw - 0.1) / 1.2);
      const sgn = (f % 2 === 0) ? 1 : -1;
      pos.x += sgn * b.shake * 0.06 * decay; pos.y += sgn * b.shake * 0.04 * decay; roll += sgn * b.shake * 2.2 * decay;
    }
  }

  if (setup.transitionIn === "push-through" && dtSetup < 0.25) {
    fov = lerp(fov * 0.76, fov, easeOutQuart(dtSetup / 0.25));
  } else if (setup.transitionIn === "whip" && dtSetup < 0.18) {
    const v = pos.clone().sub(look);
    v.applyAxisAngle(new THREE.Vector3(0, 1, 0), lerp(0.52, 0, easeOutQuart(dtSetup / 0.18)));
    pos.copy(look).add(v);
  }

  pos.y = Math.max(0.22, pos.y);
  return { pos, look, fov, roll };
}

function drawOverlay(f, t, setup, mood) {
  ovG.clearRect(0, 0, W, H);
  const vig = mood.vig || 0.20;
  const rg = ovG.createRadialGradient(W / 2, H / 2, W * 0.34, W / 2, H / 2, H * 0.72);
  rg.addColorStop(0, "rgba(0,0,0,0)"); rg.addColorStop(1, `rgba(8,10,16,${vig.toFixed(2)})`);
  ovG.fillStyle = rg; ovG.fillRect(0, 0, W, H);

  const dtIn = t - setup.t0;
  if (setup.transitionIn === "dissolve" && dtIn < 0.35) {
    ovG.fillStyle = `rgba(10,12,18,${(1 - dtIn / 0.35).toFixed(2)})`;
    ovG.fillRect(0, 0, W, H);
  }

  const word = activeWord(t);
  if (word) {
    const cy = Math.round(H * 0.70);
    ovG.save();
    ovG.translate(W / 2, cy);
    ovG.font = "900 62px 'DejaVu Sans', 'Liberation Sans', sans-serif";
    ovG.textAlign = "center"; ovG.textBaseline = "middle";
    ovG.lineJoin = "round"; ovG.miterLimit = 2;
    ovG.shadowColor = "rgba(0,0,0,0.45)"; ovG.shadowOffsetY = 4; ovG.shadowBlur = 6;
    ovG.strokeStyle = "#08080a"; ovG.lineWidth = 12; ovG.strokeText(word.w, 0, 0);
    ovG.shadowColor = "transparent";
    ovG.fillStyle = "#ffffff";
    ovG.fillText(word.w, 0, 0);
    ovG.restore();
  }
  ovTex.needsUpdate = true;
}

window.renderFrame = function renderFrame(f) {
  const t = f / FPS;
  const setup = setupAtTime(t);
  const u = clamp((t - setup.t0) / Math.max(setup.t1 - setup.t0, 0.001));
  const mood = MOODS[setup.mood] || MOODS.cold;

  if (SETS.steamGroup) {
    SETS.steamGroup.children.forEach((p, idx) => {
      const k = (t * 0.9 + idx * 0.17) % 1.0;
      p.position.y = 1.40 + k * 1.4;
      p.scale.setScalar(0.6 + k * 0.8);
    });
  }
  if (SETS.wreckingPivot) {
    const impact = clamp((t - 31.8) / 0.75);
    SETS.wreckingPivot.rotation.z = t < 32.55 ? lerp(0.95, -0.35, easeInOutCubic(impact)) : -0.35 + Math.sin((t - 32.55) * 4) * 0.15;
    const hit = t >= 32.50, toPowder = t >= 34.15;
    SETS.brickWall.visible = !toPowder;
    SETS.brickWall.position.y = hit ? -clamp((t - 32.50) / 1.4) * 2.2 : 0;
    SETS.rubbleGroup.visible = hit && !toPowder;
    if (hit) SETS.rubbleGroup.position.y = Math.sin(clamp((t - 32.50) / 1.2) * Math.PI) * 0.85;
    SETS.powderMound.visible = toPowder;
    if (toPowder) SETS.powderMound.scale.setScalar(0.5 + 0.5 * easeOutQuart(clamp((t - 34.15) / 0.7)));
  }
  if (SETS.dustCloudPts) SETS.dustCloudPts.position.x = (t - 35.3) * 0.65;

  const { pos, look, fov, roll } = poseAt(setup, t, f);
  camera.fov = clamp(fov, 32, 82);
  camera.updateProjectionMatrix();
  camera.position.copy(pos);
  camera.lookAt(look);
  if (roll) camera.rotateZ((roll * Math.PI) / 180);

  scene.background = new THREE.Color(mood.sky);
  scene.fog = new THREE.Fog(mood.fog, 18, 72);
  if (SETS.skyDome) {
    SETS.skyDome.position.set(look.x, 0, look.z);
    SETS.skyDome.material.map = SETS.skyTex[setup.mood] || SETS.skyTex.cold;
    SETS.skyDome.material.needsUpdate = true;
  }
  hemi.color.set(mood.hemiSky); hemi.groundColor.set(mood.hemiGnd); hemi.intensity = mood.hemiI;
  keyLight.color.set(mood.keyCol); keyLight.intensity = mood.keyI;
  keyLight.position.set(look.x + mood.keyDir[0] * 12, look.y + mood.keyDir[1] * 12, look.z + mood.keyDir[2] * 12);
  keyLight.target.position.copy(look); keyLight.target.updateMatrixWorld();
  const sc = keyLight.shadow.camera;
  sc.left = -12; sc.right = 12; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 50; sc.updateProjectionMatrix();
  fillLight.color.set(mood.fillCol); fillLight.intensity = mood.fillI;

  // Update True 3D Characters
  const acts = setup.actors || [];
  charPool.forEach((ch, i) => {
    if (i < acts.length) {
      const a = acts[i];
      const def = FILM.cast[a.id] || FILM.cast.guard_us;
      const pNow = a.posTo ? [lerp(a.pos[0], a.posTo[0], u), lerp(a.pos[1], a.posTo[1], u), lerp(a.pos[2], a.posTo[2], u)] : a.pos;
      let face = { eyes: "open", brows: "neutral", mouth: "flat" };
      for (const fs of (a.faces || [])) if (t >= fs.at) face = fs;
      const blink = ((f + i * 37) % 115 < 4) ? 1 : 0;
      ch.update(def, {
        x: pNow[0], y: pNow[1], z: pNow[2], scale: a.scale || 1,
        pose: a.pose || "stand", facing: a.facing ?? 1, prop: a.prop || null,
        face, phase: t, localFrame: f, blink, shotU: u, speaking: !!(a.speaking && activeWord(t))
      }, camera.position);
    } else {
      ch.root.visible = false;
    }
  });

  renderer.autoClear = true;
  renderer.render(scene, camera);
  drawOverlay(f, t, setup, mood);
  renderer.autoClear = false;
  renderer.clearDepth();
  renderer.render(ovScene, ovCam);
  renderer.autoClear = true;
};

window.TOTAL = FILM.totalFrames || 1230;
window.ready = true;
