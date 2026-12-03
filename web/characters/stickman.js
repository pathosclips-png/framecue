// True 3D Toon-Shaded Character System (ported from inkbeat-shorts/references/characters.md)
// Real 3D sculpted meshes lit by the scene + #1b1a2a inverted-hull character ink + 3/4 head decal emotions + 3D hand props!
import * as THREE from "../lib/three.module.js";

const CHAR_INK = "#1b1a2a";

// Smooth 256-px wrap-lit toon gradient ramp (never harsh 2-band, never flat unlit!)
function makeToonRamp() {
  const data = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    // Wrap-lit curve: rich shadow side (~0.48), crisp mid transition, bright lit side (~0.96, never clipped white!)
    const v = Math.round(255 * (0.46 + 0.50 * Math.pow(t, 0.72)));
    data[i * 4] = v; data[i * 4 + 1] = v; data[i * 4 + 2] = v; data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, 256, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
const TOON_RAMP = makeToonRamp();
const HULL_MAT = new THREE.MeshBasicMaterial({ color: CHAR_INK, side: THREE.BackSide });

function toonMat(color) {
  return new THREE.MeshToonMaterial({ color, gradientMap: TOON_RAMP });
}

function addHull(mesh, scale = 1.055) {
  const h = new THREE.Mesh(mesh.geometry, HULL_MAT);
  h.scale.setScalar(scale);
  mesh.add(h);
  return h;
}

// Draw bold, unmistakably readable facial emotions onto a 256x256 decal canvas mapped to the front of the 3D head!
function paintFaceCanvas(g, face, { blink = 0, speaking = false, localFrame = 0, mustache = false } = {}) {
  g.clearRect(0, 0, 256, 256);
  const eye = blink ? "closed" : (face.eyes || "open");
  let mouth = face.mouth || "flat";
  if (speaking && mouth !== "smile" && mouth !== "smirk") {
    const seq = ["open", "yell", "o", "open", "flat"];
    mouth = seq[Math.floor(localFrame / 3) % seq.length];
  }
  const brow = face.brows || "neutral";
  const lx = 86, rx = 170, ey = 112, by = 78, my = 166;

  // Optional warm cheek flush
  if (face.flush) {
    g.fillStyle = "rgba(235, 105, 95, 0.38)";
    g.beginPath(); g.ellipse(66, 146, 20, 12, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(190, 146, 20, 12, 0, 0, Math.PI * 2); g.fill();
  }

  // 1. Eyes (bold, high-contrast emotions readable at phone size!)
  g.strokeStyle = CHAR_INK; g.fillStyle = CHAR_INK; g.lineCap = "round"; g.lineJoin = "round";
  if (eye === "wide-ring" || eye === "wide") {
    for (const x of [lx, rx]) {
      g.fillStyle = "#ffffff"; g.strokeStyle = CHAR_INK; g.lineWidth = 8;
      g.beginPath(); g.arc(x, ey, 26, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = CHAR_INK; g.beginPath(); g.arc(x, ey, 7, 0, Math.PI * 2); g.fill();
    }
  } else if (eye === "low-lid" || eye === "half" || eye === "exhausted") {
    for (const x of [lx, rx]) {
      g.fillStyle = "#ffffff"; g.strokeStyle = CHAR_INK; g.lineWidth = 7;
      g.beginPath(); g.arc(x, ey + 2, 18, 0, Math.PI); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = CHAR_INK; g.beginPath(); g.arc(x, ey + 8, 6.5, 0, Math.PI * 2); g.fill();
      g.lineWidth = 8; g.beginPath(); g.moveTo(x - 22, ey + 1); g.lineTo(x + 22, ey + 1); g.stroke();
    }
  } else if (eye === "angry") {
    for (const [x, s] of [[lx, -1], [rx, 1]]) {
      g.fillStyle = "#ffffff"; g.strokeStyle = CHAR_INK; g.lineWidth = 7;
      g.beginPath(); g.arc(x, ey + 4, 19, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = CHAR_INK; g.beginPath(); g.arc(x, ey + 5, 7, 0, Math.PI * 2); g.fill();
      g.lineWidth = 9; g.beginPath(); g.moveTo(x - 24, ey - 10 - s * 8); g.lineTo(x + 24, ey - 10 + s * 8); g.stroke();
    }
  } else if (eye === "closed-arc" || eye === "happy") {
    g.lineWidth = 8;
    for (const x of [lx, rx]) { g.beginPath(); g.arc(x, ey + 10, 16, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); }
  } else if (eye === "closed") {
    g.lineWidth = 7;
    for (const x of [lx, rx]) { g.beginPath(); g.moveTo(x - 16, ey + 4); g.lineTo(x + 16, ey + 4); g.stroke(); }
  } else {
    // Expressive oval eyes with crisp upper lid & highlight (characters.md!)
    for (const x of [lx, rx]) {
      g.fillStyle = "#ffffff"; g.strokeStyle = CHAR_INK; g.lineWidth = 6.5;
      g.beginPath(); g.ellipse(x, ey, 16, 20, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = CHAR_INK; g.beginPath(); g.ellipse(x + 2, ey + 1, 7.5, 9.5, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x - 2, ey - 4, 3.2, 0, Math.PI * 2); g.fill();
    }
  }

  // 2. Thick Arched Brows (independent emotion signal!)
  g.strokeStyle = CHAR_INK; g.lineWidth = 8.5; g.lineCap = "round";
  if (brow === "angry" || brow === "furrowed") {
    g.beginPath(); g.moveTo(lx - 22, by - 6); g.lineTo(lx + 20, by + 10); g.stroke();
    g.beginPath(); g.moveTo(rx + 22, by - 6); g.lineTo(rx - 20, by + 10); g.stroke();
  } else if (brow === "raised") {
    g.beginPath(); g.moveTo(lx - 20, by - 4); g.quadraticCurveTo(lx, by - 20, lx + 20, by - 6); g.stroke();
    g.beginPath(); g.moveTo(rx - 20, by - 6); g.quadraticCurveTo(rx, by - 20, rx + 20, by - 4); g.stroke();
  } else if (brow === "worried") {
    g.beginPath(); g.moveTo(lx - 20, by + 6); g.quadraticCurveTo(lx, by - 4, lx + 18, by - 12); g.stroke();
    g.beginPath(); g.moveTo(rx + 20, by + 6); g.quadraticCurveTo(rx, by - 4, rx - 18, by - 12); g.stroke();
  } else if (brow !== "none") {
    g.beginPath(); g.moveTo(lx - 18, by); g.lineTo(lx + 18, by); g.stroke();
    g.beginPath(); g.moveTo(rx - 18, by); g.lineTo(rx + 18, by); g.stroke();
  }

  // 3. Small button nose
  g.strokeStyle = "rgba(40,28,24,0.65)"; g.lineWidth = 5;
  g.beginPath(); g.arc(128, 138, 6, 0.2, Math.PI - 0.2); g.stroke();

  // 4. Persistent Mustache
  if (mustache) {
    g.fillStyle = "#2b211e"; g.strokeStyle = CHAR_INK; g.lineWidth = 4;
    g.beginPath();
    g.moveTo(128, my - 16);
    g.quadraticCurveTo(100, my - 22, 82, my - 2);
    g.quadraticCurveTo(106, my + 8, 128, my - 4);
    g.quadraticCurveTo(150, my + 8, 174, my - 2);
    g.quadraticCurveTo(156, my - 22, 128, my - 16);
    g.closePath(); g.fill(); g.stroke();
  }

  // 5. Bold Expressive Mouth
  const mcy = mustache ? my + 16 : my;
  g.strokeStyle = CHAR_INK; g.lineWidth = 7; g.lineCap = "round";
  if (mouth === "yell" || mouth === "open" || mouth === "grin") {
    const mw = mouth === "yell" ? 32 : 26, mh = mouth === "yell" ? 24 : 18;
    g.fillStyle = "#2b1014";
    g.beginPath(); g.ellipse(128, mcy, mw, mh, 0, 0, Math.PI * 2); g.fill();
    g.save(); g.clip();
    g.fillStyle = "#ffffff"; g.fillRect(128 - mw, mcy - mh, mw * 2, mh * 0.55);
    g.fillStyle = "#e06072"; g.beginPath(); g.ellipse(128, mcy + mh * 0.65, mw * 0.6, mh * 0.55, 0, 0, Math.PI * 2); g.fill();
    g.restore();
    g.beginPath(); g.ellipse(128, mcy, mw, mh, 0, 0, Math.PI * 2); g.stroke();
  } else if (mouth === "o") {
    g.fillStyle = "#2b1014";
    g.beginPath(); g.ellipse(128, mcy, 15, 18, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  } else if (mouth === "grimace") {
    g.fillStyle = "#ffffff";
    g.beginPath(); g.roundRect(100, mcy - 10, 56, 20, 7); g.fill(); g.stroke();
    g.lineWidth = 3.5;
    for (const gx of [114, 128, 142]) { g.beginPath(); g.moveTo(gx, mcy - 9); g.lineTo(gx, mcy + 9); g.stroke(); }
  } else if (mouth === "smile" || mouth === "closed-smile") {
    g.beginPath(); g.arc(128, mcy - 10, 22, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
  } else if (mouth === "frown") {
    g.beginPath(); g.arc(128, mcy + 16, 20, Math.PI * 1.18, Math.PI * 1.82); g.stroke();
  } else if (mouth === "smirk") {
    g.beginPath(); g.moveTo(110, mcy + 2); g.quadraticCurveTo(132, mcy + 8, 150, mcy - 8); g.stroke();
  } else {
    g.beginPath(); g.moveTo(108, mcy); g.lineTo(148, mcy); g.stroke();
  }

  // Sweat drop for shock / exhaustion
  if (face.sweat) {
    g.fillStyle = "#9ad8ff"; g.strokeStyle = CHAR_INK; g.lineWidth = 4;
    g.beginPath(); g.moveTo(212, 72); g.quadraticCurveTo(226, 98, 212, 108); g.quadraticCurveTo(198, 98, 212, 72); g.closePath(); g.fill(); g.stroke();
  }
}

export class Character3D {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.visible = false;
    scene.add(this.root);

    // Grounded soft contact shadow under shoes
    const shMat = new THREE.MeshBasicMaterial({ color: "#14101a", transparent: true, opacity: 0.36, depthWrite: false });
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.32, 16), shMat);
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.015;
    this.root.add(this.shadow);

    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    // Materials (swapped per cast member)
    this.skinMat = toonMat("#f0cfb8");
    this.topMat = toonMat("#4c6648");
    this.botMat = toonMat("#2e343c");
    this.shoeMat = toonMat("#221e22");
    this.accentMat = toonMat("#c83232");

    // 1. Torso (sculpted 3D rounded capsule/tapered block!)
    const torsoGeo = new THREE.CylinderGeometry(0.18, 0.21, 0.50, 14);
    this.torso = new THREE.Mesh(torsoGeo, this.topMat);
    this.torso.position.y = 0.88; this.torso.castShadow = true; this.torso.receiveShadow = true;
    addHull(this.torso, 1.07);
    this.bodyPivot.add(this.torso);

    // Sash / belt band
    this.belt = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.21, 0.08, 14), this.accentMat);
    this.belt.position.y = -0.10;
    this.torso.add(this.belt);

    // Short 3D neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.12, 10), this.skinMat);
    neck.position.y = 0.28; this.torso.add(neck);

    // 2. Sculpted 3D Egg Head + Ears + Curved Face Decal + 3D Hats!
    this.headPivot = new THREE.Group();
    this.headPivot.position.y = 0.52;
    this.torso.add(this.headPivot);

    const headGeo = new THREE.SphereGeometry(0.24, 20, 16);
    headGeo.scale(1.0, 1.06, 0.94); // egg-shaped cartoon head!
    this.headMesh = new THREE.Mesh(headGeo, this.skinMat);
    this.headMesh.castShadow = true; this.headMesh.receiveShadow = true;
    addHull(this.headMesh, 1.06);
    this.headPivot.add(this.headMesh);

    // Small 3D ears
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), this.skinMat);
      ear.position.set(s * 0.23, -0.02, 0.0); ear.scale.set(0.6, 1.0, 0.7);
      addHull(ear, 1.12);
      this.headPivot.add(ear);
    }

    // Curved front face decal mapped seamlessly onto front of 3D head!
    this.faceC = document.createElement("canvas"); this.faceC.width = 256; this.faceC.height = 256;
    this.faceG = this.faceC.getContext("2d");
    this.faceTex = new THREE.CanvasTexture(this.faceC); this.faceTex.colorSpace = THREE.SRGBColorSpace;
    const faceGeo = new THREE.SphereGeometry(0.244, 18, 14, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.24, Math.PI * 0.54);
    faceGeo.scale(1.0, 1.06, 0.94);
    this.faceMesh = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: this.faceTex, transparent: true, depthWrite: false }));
    this.faceMesh.rotation.y = Math.PI / 2; // point toward +Z
    this.headPivot.add(this.faceMesh);

    // 3D Hats group (real 3D meshes casting shadows onto the head!)
    this.hatGroup = new THREE.Group();
    this.headPivot.add(this.hatGroup);
    this._buildHats();

    // 3. Two-Tone 3D Articulated Arms (Shoulder -> Upper Arm -> Forearm -> 3D Mitten Hand -> Hand Props!)
    this.armL = this._makeArm(-1);
    this.armR = this._makeArm(1);
    this.torso.add(this.armL.shoulder);
    this.torso.add(this.armR.shoulder);

    // 3D Hand Props attached directly to right mitten hand (never floating!)
    this.propGroup = new THREE.Group();
    this.armR.hand.add(this.propGroup);
    this._buildProps();

    // 4. Two-Tone 3D Articulated Legs + 3D Shoes
    this.legL = this._makeLeg(-1);
    this.legR = this._makeLeg(1);
    this.bodyPivot.add(this.legL.hip);
    this.bodyPivot.add(this.legR.hip);
  }

  _makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.21, 0.16, 0.02);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.24, 8), this.topMat);
    upper.position.y = -0.12; upper.castShadow = true; addHull(upper, 1.14);
    shoulder.add(upper);

    const elbow = new THREE.Group(); elbow.position.y = -0.23; shoulder.add(elbow);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.034, 0.22, 8), this.topMat);
    lower.position.y = -0.11; lower.castShadow = true; addHull(lower, 1.14);
    elbow.add(lower);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), this.skinMat);
    hand.position.y = -0.24; hand.castShadow = true; addHull(hand, 1.12);
    elbow.add(hand);
    return { shoulder, elbow, hand };
  }

  _makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.10, 0.64, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.30, 8), this.botMat);
    thigh.position.y = -0.15; thigh.castShadow = true; addHull(thigh, 1.12);
    hip.add(thigh);

    const knee = new THREE.Group(); knee.position.y = -0.29; hip.add(knee);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.30, 8), this.botMat);
    shin.position.y = -0.15; shin.castShadow = true; addHull(shin, 1.12);
    knee.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.19), this.shoeMat);
    shoe.position.set(0, -0.31, 0.04); shoe.castShadow = true; addHull(shoe, 1.09);
    knee.add(shoe);
    return { hip, knee, shoe };
  }

  _buildHats() {
    this.hats = {};
    // MP Helmet (olive dome + brim)
    const mp = new THREE.Group();
    const mpDome = new THREE.Mesh(new THREE.SphereGeometry(0.255, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.47), toonMat("#485e42"));
    mpDome.position.y = 0.11; mpDome.castShadow = true; addHull(mpDome, 1.06); mp.add(mpDome);
    this.hatGroup.add(mp); this.hats["mp-helm"] = mp;

    // Red Beret
    const beret = new THREE.Group();
    const bMesh = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 10), toonMat("#b82828"));
    bMesh.scale.set(1.08, 0.42, 1.02); bMesh.position.set(0.04, 0.22, 0); bMesh.rotation.z = -0.18; bMesh.castShadow = true; addHull(bMesh, 1.06); beret.add(bMesh);
    this.hatGroup.add(beret); this.hats["beret-red"] = beret;

    // French Kepi
    const kepi = new THREE.Group();
    const kTop = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.16, 14), toonMat("#283c66"));
    kTop.position.y = 0.24; kTop.castShadow = true; addHull(kTop, 1.06); kepi.add(kTop);
    const kBrim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.18), toonMat("#1c1c22"));
    kBrim.position.set(0, 0.17, 0.20); kBrim.castShadow = true; kepi.add(kBrim);
    this.hatGroup.add(kepi); this.hats["kepi"] = kepi;

    // Soviet Ushanka (fur cap + red star)
    const ush = new THREE.Group();
    const uBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.42), toonMat("#544b42"));
    uBody.position.y = 0.22; uBody.castShadow = true; addHull(uBody, 1.06); ush.add(uBody);
    const uStar = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), toonMat("#d82424"));
    uStar.position.set(0, 0.22, 0.22); ush.add(uStar);
    this.hatGroup.add(ush); this.hats["ushanka"] = ush;

    // Chef Toque (tall white pleated puff!)
    const chef = new THREE.Group();
    const cBand = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.21, 0.16, 14), toonMat("#f4f0e8"));
    cBand.position.y = 0.25; cBand.castShadow = true; addHull(cBand, 1.06); chef.add(cBand);
    const cPuff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), toonMat("#faf8f2"));
    cPuff.scale.set(1.1, 0.85, 1.0); cPuff.position.y = 0.40; cPuff.castShadow = true; addHull(cPuff, 1.06); chef.add(cPuff);
    this.hatGroup.add(chef); this.hats["chef-toque"] = chef;

    // Blue / Red Caps (cleaner & shopper)
    for (const [key, col] of [["cap-blue", "#34648c"], ["cap-red", "#d43232"]]) {
      const cap = new THREE.Group();
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), toonMat(col));
      dome.position.y = 0.05; dome.castShadow = true; addHull(dome, 1.06); cap.add(dome);
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.20), toonMat(col));
      brim.position.set(0, 0.11, 0.22); brim.castShadow = true; addHull(brim, 1.08); cap.add(brim);
      this.hatGroup.add(cap); this.hats[key] = cap;
    }

    // Elder Thin Gray Hair (Hess)
    const elder = new THREE.Group();
    for (const s of [-1, 1]) {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), toonMat("#8e929a"));
      tuft.scale.set(0.65, 1.1, 1.2); tuft.position.set(s * 0.21, 0.06, -0.02); addHull(tuft, 1.08); elder.add(tuft);
    }
    this.hatGroup.add(elder); this.hats["elder-thin"] = elder;
  }

  _buildProps() {
    this.props = {};
    // Silver Cloche Tray (Chef)
    const tray = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.03, 14), toonMat("#dce2ea"));
    plate.position.set(0, 0.04, 0.16); addHull(plate, 1.06); tray.add(plate);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), toonMat("#e6ecf2"));
    dome.position.set(0, 0.05, 0.16); addHull(dome, 1.06); tray.add(dome);
    this.propGroup.add(tray); this.props["tray"] = tray;

    // Wooden Mop (Cleaner)
    const mop = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 8), toonMat("#8c6239"));
    stick.position.set(0, -0.18, 0.24); stick.rotation.x = -0.35; addHull(stick, 1.12); mop.add(stick);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), toonMat("#ece4d0"));
    head.scale.set(1.3, 0.55, 1.1); head.position.set(0, -0.72, 0.44); addHull(head, 1.08); mop.add(head);
    this.propGroup.add(mop); this.props["mop"] = mop;

    // Oversized Brass Keyring (Guards)
    const keys = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 16), toonMat("#f2c438"));
    ring.position.set(0, -0.06, 0.10); keys.add(ring);
    for (const ox of [-0.04, 0.0, 0.04]) {
      const k = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.015), toonMat("#e8b628"));
      k.position.set(ox, -0.18, 0.10); keys.add(k);
    }
    this.propGroup.add(keys); this.props["keys"] = keys;

    // Red "NO" Stamp (Soviet Delegate)
    const stamp = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.16, 8), toonMat("#5e3622"));
    handle.position.set(0, 0.05, 0.08); stamp.add(handle);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.14), toonMat("#d42424"));
    pad.position.set(0, -0.04, 0.08); addHull(pad, 1.08); stamp.add(pad);
    this.propGroup.add(stamp); this.props["stamp"] = stamp;
  }

  update(def, st, camPos) {
    this.root.visible = true;
    this.root.position.set(st.x, st.y, st.z);
    const sc = st.scale || 1.0;
    this.root.scale.setScalar(sc);

    // Colors
    this.topMat.color.set(def.color || "#4c6648");
    this.botMat.color.set(def.pants || "#2e343c");
    this.skinMat.color.set(def.skin || "#f2d2bc");
    const sash = (def.extras || []).find((e) => e.startsWith("sash:"));
    this.belt.visible = !!sash;
    if (sash) this.accentMat.color.set(sash.split(":")[1]);

    // Toggle exact 3D hat
    const hatKey = def.hat || def.hair || "";
    for (const [k, m] of Object.entries(this.hats)) m.visible = (k === hatKey);
    // Toggle exact 3D hand prop
    for (const [k, m] of Object.entries(this.props)) m.visible = (k === (st.prop || ""));

    // Face decal
    paintFaceCanvas(this.faceG, st.face || {}, {
      blink: st.blink, speaking: st.speaking, localFrame: st.localFrame,
      mustache: (def.extras || []).includes("mustache")
    });
    this.faceTex.needsUpdate = true;

    // 3/4 Head & Body Orientation (characters.md: body halfway, head stops 24° short of dead frontal!)
    const dx = camPos.x - st.x, dz = camPos.z - st.z;
  
