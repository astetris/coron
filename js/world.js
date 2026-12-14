import * as THREE from "three";

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.ambGain = null;
    this.rainGain = null;
    this.started = false;
  }

  unlock() {
    if (this.started) {
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.started = true;

    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const ambSrc = this.ctx.createBufferSource();
    ambSrc.buffer = buffer;
    ambSrc.loop = true;
    const ambFilter = this.ctx.createBiquadFilter();
    ambFilter.type = "lowpass";
    ambFilter.frequency.value = 340;
    this.ambGain = this.ctx.createGain();
    this.ambGain.gain.value = this.enabled ? 0.018 : 0;
    ambSrc.connect(ambFilter).connect(this.ambGain).connect(this.ctx.destination);
    ambSrc.start();

    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = buffer;
    rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = "bandpass";
    rainFilter.frequency.value = 1400;
    rainFilter.Q.value = 0.7;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSrc.connect(rainFilter).connect(this.rainGain).connect(this.ctx.destination);
    rainSrc.start();
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (!this.ctx || !this.ambGain) return;
    this.ambGain.gain.setTargetAtTime(flag ? 0.018 : 0, this.ctx.currentTime, 0.2);
    if (!flag && this.rainGain) this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
  }

  setRainLevel(isRaining) {
    if (!this.ctx || !this.rainGain) return;
    const target = this.enabled && isRaining ? 0.045 : 0;
    this.rainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
  }

  playTone(freq, duration = 0.09, type = "sine", vol = 0.06, delay = 0) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  playStep() { this.playTone(110 + Math.random() * 25, 0.045, "triangle", 0.022); }
  playSwitch() { this.playTone(640, 0.04, "square", 0.035); }
  playDoor() { this.playTone(220, 0.12, "triangle", 0.045); this.playTone(170, 0.14, "triangle", 0.035, 0.08); }
  playVending() { this.playTone(880, 0.08, "sine", 0.05); this.playTone(1174, 0.12, "sine", 0.05, 0.09); }
  playConbiniChime() {
    this.playTone(659.25, 0.18, "sine", 0.055, 0);
    this.playTone(523.25, 0.18, "sine", 0.055, 0.16);
    this.playTone(392.0, 0.22, "sine", 0.055, 0.32);
    this.playTone(523.25, 0.24, "sine", 0.055, 0.50);
  }
}

function makeTextSprite(text, bg = "rgba(18,22,30,0.85)", fg = "#ffffff") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 512, 128);
  ctx.font = "bold 34px sans-serif";
  const w = Math.min(480, ctx.measureText(text).width + 44);
  const x = (512 - w) / 2;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, 26, w, 72, 22);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 62, 450);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.5, 0.62, 1);
  return sprite;
}

function createCharacterMesh(avatar = {}) {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: "#f1c7a8", roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: avatar.hairColor || "#242228", roughness: 0.7 });
  const topMat = new THREE.MeshStandardMaterial({ color: avatar.topColor || "#4c6b8a", roughness: 0.75 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: avatar.bottomColor || "#2d3138", roughness: 0.85 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.32), topMat);
  body.position.y = 1.08;
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skinMat);
  head.position.y = 1.66;
  head.castShadow = true;
  group.add(head);

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.45), hairMat);
  hair.position.set(0, 1.82, -0.01);
  group.add(hair);

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, 0.24), bottomMat);
  legL.position.set(-0.14, 0.36, 0);
  legL.castShadow = true;
  group.add(legL);

  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, 0.24), bottomMat);
  legR.position.set(0.14, 0.36, 0);
  legR.castShadow = true;
  group.add(legR);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.18), topMat);
  armL.position.set(-0.37, 1.06, 0);
  group.add(armL);

  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.18), topMat);
  armR.position.set(0.37, 1.06, 0);
  group.add(armR);

  group.userData = { body, head, hair, legL, legR, armL, armR, hairMat, topMat, bottomMat };
  return group;
}

export class CoronWorld {
  constructor(container, sound) {
    this.container = container;
    this.sound = sound;
    this.colliders = [];
    this.interactables = [];
    this.nightLights = [];
    this.nightEmissives = [];
    this.furnitureMeshes = new Map();
    this.remotePlayers = new Map();
    this.npcs = [];
    this.stepTimer = 0;

    this.gameMinutes = 8 * 60 + 30;
    this.timeMode = "accelerated";
    this.weatherMode = "auto";
    this.currentWeather = "晴れ";
    this.weatherTimer = 0;
    this.cameraMode = "third";
    this.yaw = 0;
    this.pitch = 0.22;
    this.doorOpen = false;
    this.wasNearConbini = false;
    this.sittingSpot = null;

    this.initRenderer();
    this.buildEnvironment();
    this.buildPlayer();
    this.buildRain();

    window.addEventListener("resize", () => this.onResize());
  }

  initRenderer() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#8ec5f0");
    this.scene.fog = new THREE.Fog("#a8d0ee", 36, 108);

    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 180);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.hemiLight = new THREE.HemisphereLight("#d8ecff", "#515a52", 0.8);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight("#fff5df", 1.15);
    this.sunLight.position.set(28, 42, 22);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 130;
    const d = 48;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);
  }

  setGraphicsQuality(mode) {
    const low = mode === "low";
    this.renderer.shadowMap.enabled = !low;
    this.renderer.setPixelRatio(low ? 1 : Math.min(window.devicePixelRatio, 2));
    if (this.rainPoints) this.rainPoints.visible = !low && this.currentWeather === "小雨";
  }

  addBox(w, h, d, x, y, z, color, opts = {}) {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.85,
      metalness: opts.metalness ?? 0.05,
      emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      transparent: Boolean(opts.transparent),
      opacity: opts.opacity ?? 1,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = opts.receiveShadow !== false;
    this.scene.add(mesh);

    if (opts.collide) {
      this.colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        tag: opts.tag || null,
      });
    }
    if (opts.nightEmissive) {
      this.nightEmissives.push({ mat, color: new THREE.Color(opts.nightEmissive), maxIntensity: opts.nightIntensity ?? 1.2 });
    }
    return mesh;
  }

  buildEnvironment() {
    this.addBox(104, 0.4, 104, 0, -0.2, 0, "#5e6a58", { castShadow: false });
    this.addBox(100, 2.2, 0.5, 0, 1.1, -48, "#6a7077", { collide: true });
    this.addBox(100, 2.2, 0.5, 0, 1.1, 48, "#6a7077", { collide: true });
    this.addBox(0.5, 2.2, 100, -48, 1.1, 0, "#6a7077", { collide: true });
    this.addBox(0.5, 2.2, 100, 48, 1.1, 0, "#6a7077", { collide: true });

    // アスファルト道路と歩道
    this.addBox(96, 0.06, 9, 0, 0.03, 0, "#3b4048", { castShadow: false });
    this.addBox(9, 0.06, 96, 0, 0.03, 0, "#3b4048", { castShadow: false });
    this.addBox(96, 0.14, 2.2, 0, 0.07, -5.6, "#8c929a", { castShadow: false });
    this.addBox(96, 0.14, 2.2, 0, 0.07, 5.6, "#8c929a", { castShadow: false });
    for (let x = -42; x <= 42; x += 6) {
      if (Math.abs(x) < 6) continue;
      this.addBox(3, 0.08, 0.2, x, 0.04, 0, "#e5e7eb", { castShadow: false });
    }

    this.buildApartment();
    this.buildConbini();

    // 自動販売機
    this.addBox(1.3, 2.1, 0.85, -8.5, 1.05, -7.2, "#e5eaef", { collide: true });
    this.addBox(1.1, 1.05, 0.06, -8.5, 1.35, -6.75, "#ffffff", { nightEmissive: "#d8f3ff", nightIntensity: 1.5, castShadow: false });
    this.addBox(1.1, 0.3, 0.06, -8.5, 0.55, -6.75, "#2b3038", { castShadow: false });
    this.interactables.push({ id: "vending", label: "自販機を見る", x: -8.5, z: -6.0, radius: 2.3 });

    this.buildPark();

    // バス停
    this.addBox(0.14, 2.4, 0.14, 7.5, 1.2, 6.2, "#cbd5e1", { collide: true });
    this.addBox(0.65, 0.65, 0.08, 7.5, 2.25, 6.2, "#2563eb", { castShadow: false });
    this.interactables.push({ id: "busstop", label: "バス停の時刻表を見る", x: 7.5, z: 5.5, radius: 2.4 });

    this.buildSurroundingHousesAndProps();
    this.buildNPCs();
  }

  buildApartment() {
    this.addBox(8.2, 0.16, 8.2, -16, 0.08, -14, "#b8956a", { castShadow: false });
    this.addBox(8.6, 0.28, 8.6, -16, 3.25, -14, "#d8d4cc");
    this.addBox(8.4, 2.8, 8.4, -16, 4.75, -14, "#d2cec6");
    this.addBox(8.8, 0.3, 8.8, -16, 6.25, -14, "#4b5563");

    this.addBox(8.2, 3.1, 0.25, -16, 1.65, -18, "#e8e4dc", { collide: true });
    this.addBox(0.25, 3.1, 8.2, -20, 1.65, -14, "#e8e4dc", { collide: true });
    this.addBox(0.25, 3.1, 8.2, -12, 1.65, -14, "#e8e4dc", { collide: true });
    this.addBox(3.4, 3.1, 0.25, -18.3, 1.65, -10, "#dcd8d0", { collide: true });
    this.addBox(3.4, 3.1, 0.25, -13.7, 1.65, -10, "#dcd8d0", { collide: true });
    this.addBox(1.4, 0.9, 0.25, -16, 2.75, -10, "#dcd8d0");
    this.addBox(1.8, 1.2, 0.3, -13.7, 1.8, -10, "#93c5fd", { transparent: true, opacity: 0.45, castShadow: false });

    this.aptDoorPivot = new THREE.Group();
    this.aptDoorPivot.position.set(-16.6, 0, -10);
    const doorMat = new THREE.MeshStandardMaterial({ color: "#525b66", roughness: 0.6 });
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 0.12), doorMat);
    doorMesh.position.set(0.6, 1.15, 0);
    this.aptDoorPivot.add(doorMesh);
    this.scene.add(this.aptDoorPivot);
    this.aptDoorCollider = { minX: -16.65, maxX: -15.35, minZ: -10.18, maxZ: -9.82, tag: "aptDoor" };
    this.colliders.push(this.aptDoorCollider);
    this.interactables.push({ id: "apt_door", label: "玄関ドアを開ける", x: -16, z: -10, radius: 2.3 });

    this.roomLight = new THREE.PointLight("#fff2d6", 1.35, 11);
    this.roomLight.position.set(-16, 2.9, -14);
    this.scene.add(this.roomLight);
    this.roomCeilingLamp = this.addBox(0.7, 0.1, 0.7, -16, 3.05, -14, "#ffffff", { emissive: "#fff3d1", emissiveIntensity: 1.0, castShadow: false });
    this.interactables.push({ id: "room_light", label: "部屋の照明を切替", x: -14.8, z: -10.7, radius: 2.0 });

    this.addBox(0.75, 1.65, 0.75, -12.6, 0.9, -12.2, "#e5e7eb", { collide: true });
    this.addBox(0.9, 0.85, 0.4, -17.3, 0.5, -10.5, "#785a3c", { collide: true });

    this.createMovableFurniture("table", -16, -15.2, 0);
    this.createMovableFurniture("plant", -12.6, -16.8, 0);
    this.createMovableFurniture("bed", -18.3, -15.6, 0);

    this.interactables.push({ id: "room_bed", label: "ベッドに座る", x: -17.6, z: -15.6, radius: 2.2 });
    this.interactables.push({ id: "room_decorate", label: "部屋を模様替えする", x: -16, z: -15.2, radius: 2.3 });
  }

  createMovableFurniture(id, x, z, rotY) {
    const g = new THREE.Group();
    if (id === "table") {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.85), new THREE.MeshStandardMaterial({ color: "#8c6239" }));
      top.position.y = 0.48;
      g.add(top);
    } else if (id === "plant") {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 8), new THREE.MeshStandardMaterial({ color: "#a16244" }));
      pot.position.y = 0.25;
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42), new THREE.MeshStandardMaterial({ color: "#3d7a47" }));
      leaf.position.y = 0.82;
      g.add(pot, leaf);
    } else if (id === "bed") {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.45, 2.15), new THREE.MeshStandardMaterial({ color: "#5c4938" }));
      frame.position.y = 0.28;
      const mat = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 2.02), new THREE.MeshStandardMaterial({ color: "#e8edf2" }));
      mat.position.y = 0.56;
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.38), new THREE.MeshStandardMaterial({ color: "#cbd5e1" }));
      pillow.position.set(0, 0.72, -0.72);
      g.add(frame, mat, pillow);
    }
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this.scene.add(g);
    this.furnitureMeshes.set(id, g);
  }

  applyFurnitureLayout(list) {
    for (const f of list || []) {
      const mesh = this.furnitureMeshes.get(f.id);
      if (mesh) {
        mesh.position.set(f.x, 0, f.z);
        mesh.rotation.y = f.rotY || 0;
        if (f.id === "bed") {
          const it = this.interactables.find((i) => i.id === "room_bed");
          if (it) { it.x = f.x + 0.7; it.z = f.z; }
        }
        if (f.id === "table") {
          const it = this.interactables.find((i) => i.id === "room_decorate");
          if (it) { it.x = f.x; it.z = f.z; }
        }
      }
    }
  }

  setRoomLight(on) {
    this.roomLight.intensity = on ? 1.35 : 0;
    this.roomCeilingLamp.material.emissiveIntensity = on ? 1.0 : 0;
  }

  toggleApartmentDoor() {
    this.doorOpen = !this.doorOpen;
    this.aptDoorPivot.rotation.y = this.doorOpen ? -Math.PI * 0.48 : 0;
    const it = this.interactables.find((i) => i.id === "apt_door");
    if (it) it.label = this.doorOpen ? "玄関ドアを閉める" : "玄関ドアを開ける";
    this.sound.playDoor();
  }

  buildConbini() {
    this.addBox(18, 0.08, 12, 18, 0.04, -12, "#4a515b", { castShadow: false });
    this.addBox(14, 0.14, 10, 18, 0.07, -20, "#dce1e7", { castShadow: false });
    this.addBox(14.4, 0.35, 10.4, 18, 3.6, -20, "#f1f5f9");
    this.addBox(14.5, 0.55, 0.2, 18, 3.35, -14.8, "#16a34a", { nightEmissive: "#22c55e", nightIntensity: 1.4 });
    this.addBox(14.5, 0.25, 0.2, 18, 2.95, -14.8, "#f97316", { nightEmissive: "#fb923c", nightIntensity: 1.3 });

    this.addBox(14, 3.5, 0.25, 18, 1.8, -25, "#e2e8f0", { collide: true });
    this.addBox(0.25, 3.5, 10, 11, 1.8, -20, "#e2e8f0", { collide: true });
    this.addBox(0.25, 3.5, 10, 25, 1.8, -20, "#e2e8f0", { collide: true });
    this.addBox(5.5, 3.5, 0.2, 13.75, 1.8, -15, "#bae6fd", { collide: true, transparent: true, opacity: 0.45 });
    this.addBox(5.5, 3.5, 0.2, 22.25, 1.8, -15, "#bae6fd", { collide: true, transparent: true, opacity: 0.45 });

    this.conbiniDoorL = this.addBox(1.5, 2.4, 0.1, 17.25, 1.25, -15, "#e0f2fe", { transparent: true, opacity: 0.6 });
    this.conbiniDoorR = this.addBox(1.5, 2.4, 0.1, 18.75, 1.25, -15, "#e0f2fe", { transparent: true, opacity: 0.6 });

    const cLight = new THREE.PointLight("#f0f9ff", 1.5, 18);
    cLight.position.set(18, 3.2, -20);
    this.scene.add(cLight);

    this.addBox(4.2, 1.3, 0.7, 15.2, 0.72, -19.5, "#cbd5e1", { collide: true });
    this.addBox(4.2, 1.3, 0.7, 20.8, 0.72, -19.5, "#cbd5e1", { collide: true });
    this.addBox(5.0, 1.0, 0.85, 18, 0.55, -23.1, "#94a3b8", { collide: true });
    const clerk = createCharacterMesh({ hairColor: "#1f2937", topColor: "#16a34a", bottomColor: "#1f2937" });
    clerk.position.set(18, 0.14, -24.0);
    this.scene.add(clerk);

    this.interactables.push({ id: "conbini_shop", label: "コンビニで買い物する", x: 18, z: -21.8, radius: 2.8 });
    this.interactables.push({ id: "conbini_work", label: "コンビニで短時間バイトする", x: 20.5, z: -22.2, radius: 2.5 });
  }

  buildPark() {
    this.addBox(20, 0.1, 18, -18, 0.05, 18, "#6a8759", { castShadow: false });
    this.addBox(5.2, 0.14, 4.2, -21, 0.09, 20, "#d8c39e", { castShadow: false });
    this.addBox(2.2, 0.45, 0.65, -14, 0.25, 14.5, "#8b5a2b", { collide: true });
    this.addBox(2.2, 0.45, 0.12, -14, 0.68, 14.78, "#8b5a2b");
    this.interactables.push({ id: "park_bench", label: "公園のベンチに座る", x: -14, z: 13.7, radius: 2.2 });

    const treeCoords = [[-25, 13], [-25, 24], [-11, 24], [-10, 13]];
    for (const [tx, tz] of treeCoords) {
      this.addBox(0.55, 2.8, 0.55, tx, 1.4, tz, "#6b4f35", { collide: true });
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9), new THREE.MeshStandardMaterial({ color: "#3b6e3f", roughness: 0.9 }));
      crown.position.set(tx, 3.6, tz);
      crown.castShadow = true;
      this.scene.add(crown);
    }
  }

  buildSurroundingHousesAndProps() {
    const houses = [
      [-33, -15, 9, 6.5, 8, "#d4cec3", "#475569"],
      [-33, -29, 10, 6.2, 9, "#c9c3b8", "#334155"],
      [-15, -31, 9, 6.0, 8, "#ded9d0", "#57534e"],
      [20, 17, 10, 6.2, 8.5, "#cfd6dd", "#3f4c5c"],
      [34, 17, 9, 6.4, 8, "#dfd8cc", "#4b5563"],
      [34, -18, 9, 6.0, 9, "#d6d3d1", "#44403c"],
    ];
    for (const [x, z, w, h, d, wall, roof] of houses) {
      this.addBox(w, h, d, x, h / 2, z, wall, { collide: true });
      this.addBox(w + 0.5, 0.4, d + 0.5, x, h + 0.2, z, roof);
    }

    this.addBox(1.8, 0.8, 3.7, 13.5, 0.5, -10.8, "#cbd5e1", { collide: true });
    this.addBox(1.6, 0.65, 2.0, 13.5, 1.15, -11.0, "#e2e8f0");

    const poleCoords = [[-24, -6.5], [-6, -6.5], [8, -6.5], [24, -6.5], [-16, 11.5]];
    const wirePoints = [];
    for (let i = 0; i < poleCoords.length; i++) {
      const [px, pz] = poleCoords[i];
      this.addBox(0.28, 7.2, 0.28, px, 3.6, pz, "#7c848e", { collide: true });
      this.addBox(0.9, 0.14, 0.22, px, 6.1, pz + 0.35, "#94a3b8");
      this.addBox(0.35, 0.12, 0.2, px, 6.0, pz + 0.5, "#fef3c7", { nightEmissive: "#fde68a", nightIntensity: 2.0, castShadow: false });
      const pt = new THREE.PointLight("#ffebb3", 0, 15);
      pt.position.set(px, 5.7, pz + 0.5);
      this.scene.add(pt);
      this.nightLights.push(pt);
      if (i < 4) wirePoints.push(new THREE.Vector3(px, 6.8, pz));
    }
    const wireGeo = new THREE.BufferGeometry().setFromPoints(wirePoints);
    const wireLine = new THREE.Line(wireGeo, new THREE.LineBasicMaterial({ color: "#1f242b" }));
    this.scene.add(wireLine);
  }

  buildNPCs() {
    const configs = [
      { name: "近所の散歩中の方", hair: "#3b3430", top: "#64748b", bot: "#1e293b", ax: -26, az: -5.4, bx: 24, bz: -5.4, speed: 1.45, line: "今日はちょうど歩きやすい気候ですね。" },
      { name: "買い物帰りの住民", hair: "#1f1b1a", top: "#9f6b53", bot: "#2c3440", ax: 24, az: 5.5, bx: -24, bz: 5.5, speed: 1.35, line: "夕方のコンビニ、お弁当がちょうど補充されてましたよ。" },
      { name: "公園の近くの学生", hair: "#2b2421", top: "#374151", bot: "#1f2937", ax: -5.4, az: -24, bx: -5.4, bz: 24, speed: 1.6, line: "この通り、夜になると意外と静かで好きなんですよね。" },
    ];
    configs.forEach((c, idx) => {
      const mesh = createCharacterMesh({ hairColor: c.hair, topColor: c.top, bottomColor: c.bot });
      mesh.position.set(c.ax, 0.14, c.az);
      this.scene.add(mesh);
      this.npcs.push({ ...c, id: `npc_${idx}`, mesh, t: Math.random(), dir: 1 });
    });
  }

  buildPlayer() {
    this.playerMesh = createCharacterMesh();
    this.scene.add(this.playerMesh);
    this.playerChatSprite = null;
    this.playerChatTimeout = null;
  }

  updatePlayerAppearance(avatar) {
    const u = this.playerMesh.userData;
    if (avatar?.hairColor) u.hairMat.color.set(avatar.hairColor);
    if (avatar?.topColor) u.topMat.color.set(avatar.topColor);
    if (avatar?.bottomColor) u.bottomMat.color.set(avatar.bottomColor);
  }

  showPlayerChatBubble(text) {
    if (this.playerChatSprite) {
      this.playerMesh.remove(this.playerChatSprite);
      this.playerChatSprite.material.map.dispose();
      this.playerChatSprite.material.dispose();
    }
    this.playerChatSprite = makeTextSprite(text, "rgba(255,255,255,0.92)", "#111827");
    this.playerChatSprite.position.set(0, 2.55, 0);
    this.playerMesh.add(this.playerChatSprite);
    clearTimeout(this.playerChatTimeout);
    this.playerChatTimeout = setTimeout(() => {
      if (this.playerChatSprite) {
        this.playerMesh.remove(this.playerChatSprite);
        this.playerChatSprite = null;
      }
    }, 6000);
  }

  buildRain() {
    const count = 550;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 18;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: "#cbd5e1", size: 0.14, transparent: true, opacity: 0.6 });
    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);
  }

  syncRemotePlayers(list) {
    const activeIds = new Set();
    for (const p of list) {
      activeIds.add(p.uid);
      let entry = this.remotePlayers.get(p.uid);
      if (!entry) {
        const mesh = createCharacterMesh(p.avatar);
        const nameTag = makeTextSprite(p.displayName || "住民", "rgba(18,22,30,0.72)", "#e2e8f0");
        nameTag.position.set(0, 2.25, 0);
        nameTag.scale.set(1.8, 0.45, 1);
        mesh.add(nameTag);
        mesh.position.set(p.position?.x || 0, p.position?.y || 0, p.position?.z || 0);
        this.scene.add(mesh);
        entry = { mesh, targetPos: mesh.position.clone(), targetRotY: p.rotationY || 0, isMoving: false, bubbleTs: 0, bubbleSprite: null };
        this.remotePlayers.set(p.uid, entry);
      }
      entry.targetPos.set(p.position?.x || 0, p.position?.y || 0, p.position?.z || 0);
      entry.targetRotY = p.rotationY || 0;
      entry.isMoving = Boolean(p.isMoving);
      const u = entry.mesh.userData;
      if (p.avatar?.hairColor) u.hairMat.color.set(p.avatar.hairColor);
      if (p.avatar?.topColor) u.topMat.color.set(p.avatar.topColor);
      if (p.avatar?.bottomColor) u.bottomMat.color.set(p.avatar.bottomColor);

      if (p.chatBubble && p.chatBubble.text && p.chatBubble.timestamp !== entry.bubbleTs && Date.now() - p.chatBubble.timestamp < 6500) {
        entry.bubbleTs = p.chatBubble.timestamp;
        if (entry.bubbleSprite) entry.mesh.remove(entry.bubbleSprite);
        entry.bubbleSprite = makeTextSprite(p.chatBubble.text, "rgba(255,255,255,0.92)", "#111827");
        entry.bubbleSprite.position.set(0, 2.75, 0);
        entry.mesh.add(entry.bubbleSprite);
      } else if (entry.bubbleSprite && Date.now() - entry.bubbleTs > 6500) {
        entry.mesh.remove(entry.bubbleSprite);
        entry.bubbleSprite = null;
      }
    }

    for (const [uid, entry] of this.remotePlayers.entries()) {
      if (!activeIds.has(uid)) {
        this.scene.remove(entry.mesh);
        this.remotePlayers.delete(uid);
      }
    }
  }

  collidesAt(x, z, r = 0.34) {
    for (const c of this.colliders) {
      if (c.tag === "aptDoor" && this.doorOpen) continue;
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  movePlayer(dx, dz, dt, isRunning = false) {
    if (this.sittingSpot && (Math.abs(dx) > 0.1 || Math.abs(dz) > 0.1)) {
      this.sittingSpot = null;
    }
    const len = Math.hypot(dx, dz);
    if (len < 0.01) {
      this.animateLimbs(this.playerMesh, false, dt);
      return false;
    }
    const speed = isRunning ? 5.8 : 3.6;
    const nx = dx / len;
    const nz = dz / len;
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const wx = (nx * cosY + nz * sinY) * speed * dt;
    const wz = (-nx * sinY + nz * cosY) * speed * dt;

    const p = this.playerMesh.position;
    if (!this.collidesAt(p.x + wx, p.z)) p.x += wx;
    if (!this.collidesAt(p.x, p.z + wz)) p.z += wz;
    this.playerMesh.rotation.y = Math.atan2(wx, wz);
    this.animateLimbs(this.playerMesh, true, dt);

    this.stepTimer += dt * (isRunning ? 1.45 : 1);
    if (this.stepTimer > 0.42) {
      this.stepTimer = 0;
      this.sound.playStep();
    }
    return true;
  }

  animateLimbs(mesh, moving, dt) {
    const u = mesh.userData;
    if (!moving) {
      u.legL.rotation.x *= 0.8;
      u.legR.rotation.x *= 0.8;
      u.armL.rotation.x *= 0.8;
      u.armR.rotation.x *= 0.8;
      return;
    }
    const t = performance.now() * 0.008;
    const swing = Math.sin(t) * 0.55;
    u.legL.rotation.x = swing;
    u.legR.rotation.x = -swing;
    u.armL.rotation.x = -swing * 0.7;
    u.armR.rotation.x = swing * 0.7;
  }

  sitAt(spotId, x, z, rotY) {
    this.sittingSpot = spotId;
    this.playerMesh.position.set(x, 0.22, z);
    this.playerMesh.rotation.y = rotY;
  }

  getNearestInteractable() {
    const p = this.playerMesh.position;
    let best = null;
    let bestDist = Infinity;
    for (const it of this.interactables) {
      const d = Math.hypot(p.x - it.x, p.z - it.z);
      if (d < it.radius && d < bestDist) {
        best = it;
        bestDist = d;
      }
    }
    for (const npc of this.npcs) {
      const d = Math.hypot(p.x - npc.mesh.position.x, p.z - npc.mesh.position.z);
      if (d < 2.2 && d < bestDist) {
        best = { id: npc.id, label: `${npc.name}に話しかける`, npc };
        bestDist = d;
      }
    }
    return best;
  }

  updateEnvironment(dt) {
    if (this.timeMode === "realtime") {
      const now = new Date();
      this.gameMinutes = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    } else {
      this.gameMinutes = (this.gameMinutes + dt * 2.0) % 1440;
    }

    if (this.weatherMode === "auto") {
      this.weatherTimer += dt;
      if (this.weatherTimer > 75) {
        this.weatherTimer = 0;
        const r = Math.random();
        this.currentWeather = r < 0.62 ? "晴れ" : r < 0.86 ? "曇り" : "小雨";
      }
    } else {
      this.currentWeather = this.weatherMode;
    }

    const hour = this.gameMinutes / 60;
    const isNight = hour < 5.5 || hour >= 18.5;
    const isSunset = (hour >= 16.5 && hour < 18.5) || (hour >= 5.5 && hour < 7.0);

    let skyHex = "#8ec5f0";
    let sunInt = 1.15;
    let hemiInt = 0.85;
    if (isNight) {
      skyHex = "#101829";
      sunInt = 0.14;
      hemiInt = 0.26;
    } else if (isSunset) {
      skyHex = "#e08e6d";
      sunInt = 0.72;
      hemiInt = 0.55;
    }
    if (this.currentWeather === "曇り") {
      skyHex = isNight ? "#141a24" : "#9aa8b8";
      sunInt *= 0.65;
    } else if (this.currentWeather === "小雨") {
      skyHex = isNight ? "#0e141f" : "#778596";
      sunInt *= 0.5;
    }

    const targetCol = new THREE.Color(skyHex);
    this.scene.background.lerp(targetCol, dt * 1.5);
    this.scene.fog.color.lerp(targetCol, dt * 1.5);
    this.sunLight.intensity += (sunInt - this.sunLight.intensity) * dt * 2;
    this.hemiLight.intensity += (hemiInt - this.hemiLight.intensity) * dt * 2;

    const nightFactor = isNight ? 1 : isSunset ? 0.45 : 0;
    for (const pt of this.nightLights) pt.intensity = nightFactor * 1.45;
    for (const em of this.nightEmissives) {
      em.mat.emissive.copy(em.color);
      em.mat.emissiveIntensity = nightFactor * em.maxIntensity;
    }

    const p = this.playerMesh.position;
    const nearConbini = Math.hypot(p.x - 18, p.z - -15) < 3.4;
    if (nearConbini && !this.wasNearConbini) this.sound.playConbiniChime();
    this.wasNearConbini = nearConbini;
    const targetOffset = nearConbini ? 1.25 : 0;
    this.conbiniDoorL.position.x += (17.25 - targetOffset - this.conbiniDoorL.position.x) * dt * 7;
    this.conbiniDoorR.position.x += (18.75 + targetOffset - this.conbiniDoorR.position.x) * dt * 7;

    const isRain = this.currentWeather === "小雨";
    this.sound.setRainLevel(isRain);
    if (this.rainPoints) {
      this.rainPoints.visible = isRain && this.renderer.shadowMap.enabled;
      if (this.rainPoints.visible) {
        this.rainPoints.position.set(p.x, 0, p.z);
        const pos = this.rainPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) - dt * 15;
          if (y < 0) y = 18;
          pos.setY(i, y);
        }
        pos.needsUpdate = true;
      }
    }

    for (const npc of this.npcs) {
      const dist = Math.hypot(npc.bx - npc.ax, npc.bz - npc.az);
      npc.t += (npc.dir * npc.speed * dt) / dist;
      if (npc.t >= 1) { npc.t = 1; npc.dir = -1; }
      if (npc.t <= 0) { npc.t = 0; npc.dir = 1; }
      const x = npc.ax + (npc.bx - npc.ax) * npc.t;
      const z = npc.az + (npc.bz - npc.az) * npc.t;
      const dx = (npc.bx - npc.ax) * npc.dir;
      const dz = (npc.bz - npc.az) * npc.dir;
      npc.mesh.position.set(x, 0.14, z);
      npc.mesh.rotation.y = Math.atan2(dx, dz);
      this.animateLimbs(npc.mesh, true, dt);
    }

    for (const entry of this.remotePlayers.values()) {
      entry.mesh.position.lerp(entry.targetPos, Math.min(1, dt * 8));
      entry.mesh.rotation.y += (entry.targetRotY - entry.mesh.rotation.y) * Math.min(1, dt * 8);
      this.animateLimbs(entry.mesh, entry.isMoving, dt);
    }
  }

  updateCamera() {
    const p = this.playerMesh.position;
    if (this.cameraMode === "first") {
      this.playerMesh.visible = false;
      this.camera.position.set(p.x, p.y + 1.68, p.z);
      const lx = p.x - Math.sin(this.yaw) * Math.cos(this.pitch) * 4;
      const ly = p.y + 1.68 - Math.sin(this.pitch) * 4;
      const lz = p.z - Math.cos(this.yaw) * Math.cos(this.pitch) * 4;
      this.camera.lookAt(lx, ly, lz);
    } else {
      this.playerMesh.visible = true;
      const dist = 5.2;
      const cx = p.x + Math.sin(this.yaw) * Math.cos(this.pitch) * dist;
      const cy = Math.max(0.8, p.y + 1.9 + Math.sin(this.pitch) * dist);
      const cz = p.z + Math.cos(this.yaw) * Math.cos(this.pitch) * dist;
      this.camera.position.set(cx, cy, cz);
      this.camera.lookAt(p.x, p.y + 1.35, p.z);
    }
  }

  getAreaLabel() {
    const p = this.playerMesh.position;
    if (p.x >= -20 && p.x <= -12 && p.z >= -18 && p.z <= -10) return "自宅（1Kアパート）";
    if (p.x >= 11 && p.x <= 25 && p.z >= -25 && p.z <= -15) return "コンビニ店内";
    if (p.x >= -28 && p.x <= -8 && p.z >= 10 && p.z <= 28) return "近所の公園";
    return "住宅街・1区画";
  }

  getFormattedTime() {
    const h = Math.floor(this.gameMinutes / 60) % 24;
    const m = Math.floor(this.gameMinutes % 60);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  render() {
    this.updateCamera();
    this.renderer.render(this.scene, this.camera);
  }

  capturePng() {
    this.render();
    return this.renderer.domElement.toDataURL("image/png");
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
