import * as THREE from "three";

// ==========================================
// Web Audio API 環境音・生活音・車両エンジン音
// ==========================================
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.started = false;
    this.ambGain = null;
    this.rainGain = null;
    this.engineOsc = null;
    this.engineGain = null;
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

    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;

    // 都市の穏やかな遠音
    const amb = this.ctx.createBufferSource();
    amb.buffer = buf;
    amb.loop = true;
    const ambF = this.ctx.createBiquadFilter();
    ambF.type = "lowpass";
    ambF.frequency.value = 300;
    this.ambGain = this.ctx.createGain();
    this.ambGain.gain.value = this.enabled ? 0.016 : 0;
    amb.connect(ambF).connect(this.ambGain).connect(this.ctx.destination);
    amb.start();

    // 雨音
    const rain = this.ctx.createBufferSource();
    rain.buffer = buf;
    rain.loop = true;
    const rainF = this.ctx.createBiquadFilter();
    rainF.type = "bandpass";
    rainF.frequency.value = 1500;
    rainF.Q.value = 0.65;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    rain.connect(rainF).connect(this.rainGain).connect(this.ctx.destination);
    rain.start();

    // 乗り物エンジン（走行時のみ音量ON）
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineOsc.frequency.value = 55;
    const engF = this.ctx.createBiquadFilter();
    engF.type = "lowpass";
    engF.frequency.value = 210;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(engF).connect(this.engineGain).connect(this.ctx.destination);
    this.engineOsc.start();
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (!this.ctx) return;
    this.ambGain?.gain.setTargetAtTime(flag ? 0.016 : 0, this.ctx.currentTime, 0.2);
    if (!flag) {
      this.rainGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
      this.engineGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    }
  }

  setRainLevel(isRain) {
    if (!this.ctx || !this.rainGain) return;
    this.rainGain.gain.setTargetAtTime(this.enabled && isRain ? 0.048 : 0, this.ctx.currentTime, 0.4);
  }

  setEngineState(driving, speedRatio = 0) {
    if (!this.ctx || !this.engineGain || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const vol = this.enabled && driving ? 0.028 + Math.min(0.03, speedRatio * 0.03) : 0;
    const freq = 52 + Math.min(130, speedRatio * 115);
    this.engineGain.gain.setTargetAtTime(vol, t, 0.08);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.08);
  }

  playTone(freq, dur = 0.09, type = "sine", vol = 0.055, delay = 0) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  playStep() { this.playTone(105 + Math.random() * 22, 0.04, "triangle", 0.02); }
  playClick() { this.playTone(680, 0.045, "sine", 0.035); }
  playDoor() { this.playTone(210, 0.11, "triangle", 0.045); this.playTone(165, 0.14, "triangle", 0.03, 0.08); }
  playCash() { this.playTone(987, 0.07, "sine", 0.05); this.playTone(1318, 0.14, "sine", 0.05, 0.07); }
  playHorn() { this.playTone(392, 0.22, "sawtooth", 0.04); this.playTone(493.88, 0.22, "sawtooth", 0.04); }
  playConbiniChime() {
    this.playTone(659.25, 0.18, "sine", 0.05, 0);
    this.playTone(523.25, 0.18, "sine", 0.05, 0.16);
    this.playTone(392.0, 0.22, "sine", 0.05, 0.32);
    this.playTone(523.25, 0.24, "sine", 0.05, 0.50);
  }
}

// ==========================================
// 高精細 PBR プロシージャルテクスチャ生成工房
// ==========================================
export const TextureLab = {
  _cache: new Map(),

  _make(key, w, h, drawFn, repeatX = 1, repeatY = 1) {
    if (this._cache.has(key)) return this._cache.get(key);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    this._cache.set(key, tex);
    return tex;
  },

  asphalt(rx = 1, ry = 1) {
    return this._make(`asphalt_${rx}_${ry}`, 256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#2b3038";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 4200; i++) {
        const v = 34 + Math.floor(Math.random() * 28);
        ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      ctx.strokeStyle = "rgba(255,255,255,0.03)";
      for (let i = 0; i < 12; i++) {
        ctx.beginPath();
        ctx.moveTo(0, Math.random() * h);
        ctx.lineTo(w, Math.random() * h);
        ctx.stroke();
      }
    }, rx, ry);
  },

  sidewalk(rx = 1, ry = 1) {
    return this._make(`sidewalk_${rx}_${ry}`, 256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#949aa4";
      ctx.fillRect(0, 0, w, h);
      const step = 32;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const shade = 138 + Math.floor(Math.random() * 18);
          ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
          ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
        }
      }
      // 日本の黄色い点字ブロック帯
      ctx.fillStyle = "#eab308";
      ctx.fillRect(0, h - 34, w, 24);
      ctx.fillStyle = "#ca8a04";
      for (let x = 6; x < w; x += 16) {
        ctx.fillRect(x, h - 30, 8, 4);
        ctx.fillRect(x, h - 22, 8, 4);
      }
    }, rx, ry);
  },

  woodFloor(rx = 2, ry = 2) {
    return this._make(`wood_${rx}_${ry}`, 256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#b08458";
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) {
        const v = (Math.random() - 0.5) * 18;
        ctx.fillStyle = `rgb(${176 + v},${132 + v * 0.8},${88 + v * 0.6})`;
        ctx.fillRect(0, y, w, 31);
        ctx.fillStyle = "rgba(60,35,15,0.22)";
        ctx.fillRect(0, y + 31, w, 1);
      }
    }, rx, ry);
  },

  buildingFacade(style = "office", cols = 6, rows = 8) {
    const map = this._make(`bldg_map_${style}_${cols}_${rows}`, 512, 512, (ctx, w, h) => {
      const baseColors = {
        office: "#2b3546",
        glass: "#1e2e44",
        modern: "#c9c4bc",
        cyber: "#181d2c",
      };
      ctx.fillStyle = baseColors[style] || "#384152";
      ctx.fillRect(0, 0, w, h);
      const cw = w / cols;
      const ch = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillStyle = style === "glass" ? "#2d4c70" : "#1f2a3a";
          ctx.fillRect(c * cw + 6, r * ch + 8, cw - 12, ch - 16);
          ctx.fillStyle = "rgba(180,225,255,0.16)";
          ctx.fillRect(c * cw + 8, r * ch + 10, (cw - 16) * 0.4, ch - 20);
        }
      }
    }, 1, 1);

    const emissiveMap = this._make(`bldg_em_${style}_${cols}_${rows}`, 512, 512, (ctx, w, h) => {
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, w, h);
      const cw = w / cols;
      const ch = h / rows;
      const palette = style === "cyber"
        ? ["#38bdf8", "#f472b6", "#fde68a", "#a78bfa"]
        : ["#fef3c7", "#fde68a", "#e0f2fe", "#fed7aa"];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (Math.random() > 0.42) continue;
          ctx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
          ctx.fillRect(c * cw + 8, r * ch + 10, cw - 16, ch - 20);
        }
      }
    }, 1, 1);

    return { map, emissiveMap };
  },

  shopSign(title, sub, bg = "#0f172a", fg = "#ffffff", accent = "#38bdf8") {
    return this._make(`sign_${title}_${accent}`, 512, 160, (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = fg;
      ctx.font = "bold 54px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(title, w / 2, sub ? 66 : 82, w - 44);
      if (sub) {
        ctx.fillStyle = accent;
        ctx.font = "bold 24px sans-serif";
        ctx.fillText(sub, w / 2, 120, w - 44);
      }
    }, 1, 1);
  },

  textSprite(text, bg = "rgba(14,19,28,0.86)", fg = "#ffffff") {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.font = "bold 32px sans-serif";
    const tw = Math.min(476, ctx.measureText(text).width + 44);
    const x = (512 - tw) / 2;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x, 26, tw, 72, 24);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.2)";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 62, 444);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(2.4, 0.6, 1);
    return sp;
  },
};

// ==========================================
// 高精細・スタイル化アバター生成（NTE/ANANTA風プロポーション）
// ==========================================
export function createHighQualityAvatar(avatar = {}) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: avatar.skinTone || "#f5cfb3", roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: avatar.hairColor || "#1f1d28", roughness: 0.45, metalness: 0.08 });
  const topMat = new THREE.MeshStandardMaterial({ color: avatar.topColor || "#3b5998", roughness: 0.6, metalness: 0.05 });
  const innerMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.7 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: avatar.bottomColor || "#232833", roughness: 0.75 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: avatar.shoeColor || "#e5e7eb", roughness: 0.5 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: avatar.eyeColor || "#38bdf8", roughness: 0.2, metalness: 0.2 });

  // 胴体（スマートなジャケット＋インナー）
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.36, 6, 12), topMat);
  torso.position.y = 1.07;
  torso.scale.set(1.08, 1, 0.72);
  torso.castShadow = true;
  bodyPivot.add(torso);

  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.06), innerMat);
  innerShirt.position.set(0, 1.09, 0.145);
  bodyPivot.add(innerShirt);

  // 首・頭部
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.14, 10), skinMat);
  neck.position.y = 1.42;
  bodyPivot.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.62;
  bodyPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 16), skinMat);
  head.scale.set(0.95, 1.04, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  // 目（ハイライト付き）
  const eyeGeo = new THREE.SphereGeometry(0.032, 10, 10);
  const hlMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const hlGeo = new THREE.SphereGeometry(0.011, 6, 6);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.072, -0.01, 0.185);
    eye.scale.set(0.85, 1.15, 0.5);
    headGroup.add(eye);
    const hl = new THREE.Mesh(hlGeo, hlMat);
    hl.position.set(side * 0.078, 0.006, 0.203);
    headGroup.add(hl);
  }

  // 髪（スタイル切替対応）
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.228, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hairCap.position.set(0, 0.02, -0.01);
  headGroup.add(hairCap);

  const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.12), hairMat);
  bangs.position.set(0, 0.11, 0.14);
  bangs.rotation.x = 0.2;
  headGroup.add(bangs);

  const backHair = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.28, 6, 12), hairMat);
  backHair.position.set(0, -0.1, -0.12);
  headGroup.add(backHair);

  // 腕（肩ピボット）
  const armLPivot = new THREE.Group();
  armLPivot.position.set(-0.27, 1.29, 0);
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.42, 6, 10), topMat);
  armL.position.y = -0.22;
  armL.castShadow = true;
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
  handL.position.y = -0.47;
  armLPivot.add(armL, handL);
  bodyPivot.add(armLPivot);

  const armRPivot = new THREE.Group();
  armRPivot.position.set(0.27, 1.29, 0);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.42, 6, 10), topMat);
  armR.position.y = -0.22;
  armR.castShadow = true;
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
  handR.position.y = -0.47;
  armRPivot.add(armR, handR);
  bodyPivot.add(armRPivot);

  // 脚（腰ピボット＋スニーカー）
  const legLPivot = new THREE.Group();
  legLPivot.position.set(-0.11, 0.76, 0);
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.52, 6, 10), bottomMat);
  legL.position.y = -0.32;
  legL.castShadow = true;
  const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.25), shoeMat);
  shoeL.position.set(0, -0.68, 0.04);
  legLPivot.add(legL, shoeL);
  bodyPivot.add(legLPivot);

  const legRPivot = new THREE.Group();
  legRPivot.position.set(0.11, 0.76, 0);
  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.52, 6, 10), bottomMat);
  legR.position.y = -0.32;
  legR.castShadow = true;
  const shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.25), shoeMat);
  shoeR.position.set(0, -0.68, 0.04);
  legRPivot.add(legR, shoeR);
  bodyPivot.add(legRPivot);

  root.userData = {
    bodyPivot,
    headGroup,
    backHair,
    torso,
    armLPivot,
    armRPivot,
    legLPivot,
    legRPivot,
    mats: { skinMat, hairMat, topMat, bottomMat, shoeMat, eyeMat },
  };
  applyAvatarStyle(root, avatar);
  return root;
}

export function applyAvatarStyle(avatarRoot, av = {}) {
  const u = avatarRoot?.userData;
  if (!u) return;
  if (av.skinTone) u.mats.skinMat.color.set(av.skinTone);
  if (av.hairColor) u.mats.hairMat.color.set(av.hairColor);
  if (av.topColor) u.mats.topMat.color.set(av.topColor);
  if (av.bottomColor) u.mats.bottomMat.color.set(av.bottomColor);
  if (av.shoeColor) u.mats.shoeMat.color.set(av.shoeColor);
  if (av.eyeColor) u.mats.eyeMat.color.set(av.eyeColor);

  const hs = av.hairStyle || "medium";
  if (hs === "short") {
    u.backHair.visible = false;
  } else if (hs === "long") {
    u.backHair.visible = true;
    u.backHair.scale.set(1.05, 1.55, 0.9);
    u.backHair.position.set(0, -0.22, -0.13);
  } else {
    u.backHair.visible = true;
    u.backHair.scale.set(0.95, 0.9, 0.85);
    u.backHair.position.set(0, -0.08, -0.12);
  }
}

export function animateAvatar(avatarRoot, mode = "idle", speed = 1, t = performance.now() * 0.001) {
  const u = avatarRoot?.userData;
  if (!u) return;

  if (mode === "sit" || mode === "drive") {
    u.bodyPivot.position.y = -0.28;
    u.legLPivot.rotation.x = -1.35;
    u.legRPivot.rotation.x = -1.35;
    u.armLPivot.rotation.x = mode === "drive" ? -0.95 : -0.25;
    u.armRPivot.rotation.x = mode === "drive" ? -0.95 : -0.25;
    u.armRPivot.rotation.z = 0;
    return;
  }

  u.bodyPivot.position.y = 0;
  if (mode === "wave") {
    u.legLPivot.rotation.x *= 0.8;
    u.legRPivot.rotation.x *= 0.8;
    u.armLPivot.rotation.x *= 0.8;
    u.armRPivot.rotation.x = -2.6;
    u.armRPivot.rotation.z = -0.35 + Math.sin(t * 9) * 0.35;
    return;
  }

  u.armRPivot.rotation.z *= 0.8;
  if (mode === "walk" || mode === "run") {
    const freq = mode === "run" ? 11.5 : 7.5;
    const amp = mode === "run" ? 0.78 : 0.48;
    const s = Math.sin(t * freq * speed);
    u.legLPivot.rotation.x = s * amp;
    u.legRPivot.rotation.x = -s * amp;
    u.armLPivot.rotation.x = -s * amp * 0.8;
    u.armRPivot.rotation.x = s * amp * 0.8;
    u.bodyPivot.position.y = Math.abs(Math.cos(t * freq * speed)) * (mode === "run" ? 0.07 : 0.03);
  } else {
    u.legLPivot.rotation.x *= 0.82;
    u.legRPivot.rotation.x *= 0.82;
    u.armLPivot.rotation.x *= 0.82;
    u.armRPivot.rotation.x *= 0.82;
    u.bodyPivot.position.y = Math.sin(t * 2.1) * 0.012;
  }
}

// ==========================================
// グラフィックエンジン・リアルタイム空・壁回避カメラ
// ==========================================
export class GraphicsEngine {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2("#9ec5ea", 0.0055);

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.12, 340);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // ライティング
    this.hemiLight = new THREE.HemisphereLight("#dbeafe", "#3f4a44", 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight("#fff6e3", 1.55);
    this.sunLight.position.set(45, 70, 35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 220;
    const sd = 78;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.scene.add(this.sunLight);

    // 星空＆太陽・月ビジュアル
    this.buildSkyObjects();
    this.buildRain();

    // カメラ制御（一人称 ＆ 自動壁回避レイキャスト三人称）
    this.cameraMode = "third"; // "third" | "first"
    this.yaw = 0;
    this.pitch = 0.22;
    this.desiredDist = 4.6;
    this.currentDist = 4.6;
    this.raycaster = new THREE.Raycaster();
    this.cameraObstacles = [];

    this.nightLights = [];
    this.nightEmissives = [];
    this.roadMaterials = [];
    this.quality = "high";
    this.wetRoad = true;
    this.currentWeather = "晴れ";
    this.weatherTimer = 0;

    window.addEventListener("resize", () => this.onResize());
  }

  buildSkyObjects() {
    // グラデーションスカイドーム
    const skyGeo = new THREE.SphereGeometry(260, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color("#2b6cb0") },
        bottomColor: { value: new THREE.Color("#c4e1fa") },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, pow(h, 0.55)), 1.0);
        }
      `,
    });
    this.skyMat = skyMat;
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    // 太陽・月
    this.sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(6.5, 16, 16),
      new THREE.MeshBasicMaterial({ color: "#fff5cc" })
    );
    this.moonOrb = new THREE.Mesh(
      new THREE.SphereGeometry(4.5, 16, 16),
      new THREE.MeshBasicMaterial({ color: "#e2e8f0" })
    );
    this.scene.add(this.sunOrb, this.moonOrb);

    // 星空
    const starCount = 450;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI * 0.45;
      const r = 230;
      starPos[i * 3] = Math.cos(th) * Math.cos(ph) * r;
      starPos[i * 3 + 1] = Math.sin(ph) * r + 10;
      starPos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * r;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({ color: "#f8fafc", size: 1.5, transparent: true, opacity: 0 });
    this.stars = new THREE.Points(sGeo, this.starMat);
    this.scene.add(this.stars);
  }

  buildRain() {
    const count = 900;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 60;
      pos[i * 3 + 1] = Math.random() * 24;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.rainMat = new THREE.PointsMaterial({ color: "#cbd5e1", size: 0.14, transparent: true, opacity: 0.62 });
    this.rainPoints = new THREE.Points(geo, this.rainMat);
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);
  }

  registerObstacle(mesh) {
    if (mesh) this.cameraObstacles.push(mesh);
  }

  setQuality(q = "high") {
    this.quality = q;
    if (q === "low") {
      this.renderer.shadowMap.enabled = false;
      this.renderer.setPixelRatio(1);
    } else if (q === "ultra") {
      this.renderer.shadowMap.enabled = true;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.sunLight.shadow.mapSize.set(2048, 2048);
    } else {
      this.renderer.shadowMap.enabled = true;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    }
  }

  getRealHour(worldConfig) {
    if (worldConfig && typeof worldConfig.timeOverrideHour === "number") {
      return worldConfig.timeOverrideHour;
    }
    const now = new Date();
    return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  }

  getFormattedClock(worldConfig) {
    const hFloat = this.getRealHour(worldConfig);
    const h = Math.floor(hFloat) % 24;
    const m = Math.floor((hFloat - Math.floor(hFloat)) * 60);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  updateAtmosphere(dt, centerPos, worldConfig, sound) {
    // 天気更新
    const overrideW = worldConfig?.weatherOverride || "auto";
    if (overrideW === "auto") {
      this.weatherTimer += dt;
      if (this.weatherTimer > 120) {
        this.weatherTimer = 0;
        const r = Math.random();
        this.currentWeather = r < 0.65 ? "晴れ" : r < 0.85 ? "曇り" : "小雨";
      }
    } else {
      this.currentWeather = overrideW;
    }

    const hour = this.getRealHour(worldConfig);
    const sunAngle = ((hour - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);

    this.skyDome.position.set(centerPos.x, 0, centerPos.z);
    this.stars.position.set(centerPos.x, 0, centerPos.z);

    this.sunOrb.position.set(centerPos.x + sunX * 190, sunY * 190, centerPos.z - 60);
    this.moonOrb.position.set(centerPos.x - sunX * 190, -sunY * 190, centerPos.z + 60);
    this.sunOrb.visible = sunY > -0.15;
    this.moonOrb.visible = sunY <= 0.15;

    // 太陽・月ライト位置（影がプレイヤー周辺に綺麗に出るよう追従）
    const activeDirY = Math.max(0.2, Math.abs(sunY));
    const dirSign = sunY >= 0 ? 1 : -1;
    this.sunLight.position.set(
      centerPos.x + sunX * dirSign * 65,
      activeDirY * 80,
      centerPos.z - 35 * dirSign
    );
    this.sunLight.target.position.set(centerPos.x, 0, centerPos.z);
    this.sunLight.target.updateMatrixWorld();

    const isNight = hour < 5.3 || hour >= 18.8;
    const isTwilight = (hour >= 16.5 && hour < 18.8) || (hour >= 5.3 && hour < 7.0);
    const isRain = this.currentWeather === "小雨" || this.currentWeather === "ネオン夜雨";

    let topHex = "#2563eb";
    let botHex = "#bae6fd";
    let fogHex = "#a5ccf0";
    let sunInt = 1.6;
    let hemiInt = 0.82;
    let sunCol = "#fff7e6";

    if (isNight || this.currentWeather === "ネオン夜雨") {
      topHex = "#060a14";
      botHex = "#162038";
      fogHex = "#0e1526";
      sunInt = 0.25;
      hemiInt = 0.32;
      sunCol = "#93c5fd";
    } else if (isTwilight) {
      topHex = "#2e3561";
      botHex = "#f59e6c";
      fogHex = "#d88a6c";
      sunInt = 1.05;
      hemiInt = 0.56;
      sunCol = "#ffb37a";
    }

    if (this.currentWeather === "曇り") {
      topHex = isNight ? "#0d121c" : "#64748b";
      botHex = isNight ? "#1b2230" : "#94a3b8";
      fogHex = botHex;
      sunInt *= 0.58;
    } else if (isRain) {
      topHex = isNight ? "#070b14" : "#475569";
      botHex = isNight ? "#162136" : "#7c8ca1";
      fogHex = botHex;
      sunInt *= 0.45;
    }

    this.skyMat.uniforms.topColor.value.lerp(new THREE.Color(topHex), dt * 2);
    this.skyMat.uniforms.bottomColor.value.lerp(new THREE.Color(botHex), dt * 2);
    this.scene.fog.color.lerp(new THREE.Color(fogHex), dt * 2);
    this.sunLight.color.lerp(new THREE.Color(sunCol), dt * 2);
    this.sunLight.intensity += (sunInt - this.sunLight.intensity) * dt * 2;
    this.hemiLight.intensity += (hemiInt - this.hemiLight.intensity) * dt * 2;

    const nightFactor = (isNight || this.currentWeather === "ネオン夜雨") ? 1 : isTwilight ? 0.55 : 0;
    this.starMat.opacity += (((isNight && !isRain) ? 0.85 : 0) - this.starMat.opacity) * dt * 2;

    for (const pt of this.nightLights) pt.intensity = nightFactor * (pt.userData.baseIntensity || 2.0);
    for (const em of this.nightEmissives) {
      em.mat.emissiveIntensity = (em.alwaysOn ? 0.65 : 0) + nightFactor * (em.maxIntensity ?? 1.4);
    }

    // 濡れたアスファルトのNTE風ネオン反射質感
    const wet = this.wetRoad && (isRain || this.currentWeather === "ネオン夜雨");
    for (const rMat of this.roadMaterials) {
      rMat.roughness = wet ? 0.18 : 0.86;
      rMat.metalness = wet ? 0.42 : 0.04;
    }

    sound?.setRainLevel(isRain);
    if (this.rainPoints) {
      this.rainPoints.visible = isRain && this.quality !== "low";
      if (this.rainPoints.visible) {
        this.rainPoints.position.set(centerPos.x, 0, centerPos.z);
        const pos = this.rainPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) - dt * 20;
          if (y < 0) y = 24;
          pos.setY(i, y);
        }
        pos.needsUpdate = true;
      }
    }
  }

  // ==========================================
  // 一人称 ＆ 自動壁回避レイキャスト三人称カメラ
  // ==========================================
  updateCamera(targetMesh, dt, opts = {}) {
    const isDriving = Boolean(opts.isDriving);
    const pivotHeight = isDriving ? 1.55 : 1.56;
    const p = targetMesh.position;
    const pivot = new THREE.Vector3(p.x, p.y + pivotHeight, p.z);

    if (this.cameraMode === "first") {
      if (!isDriving) targetMesh.visible = false;
      this.camera.position.copy(pivot);
      if (isDriving) {
        // 運転席コックピット視点
        this.camera.position.y = p.y + 1.32;
      }
      const lookDir = new THREE.Vector3(
        -Math.sin(this.yaw) * Math.cos(this.pitch),
        -Math.sin(this.pitch),
        -Math.cos(this.yaw) * Math.cos(this.pitch)
      );
      this.camera.lookAt(this.camera.position.clone().add(lookDir));
      return;
    }

    // 三人称視点：希望位置へレイキャストし、壁・建物・屋根が手前にあれば自動で距離を近づける
    const baseDist = isDriving ? Math.max(5.8, this.desiredDist + 1.4) : this.desiredDist;
    const offsetDir = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)
    ).normalize();

    let safeDist = baseDist;
    if (this.cameraObstacles.length > 0) {
      this.raycaster.set(pivot, offsetDir);
      this.raycaster.far = baseDist + 0.4;
      const hits = this.raycaster.intersectObjects(this.cameraObstacles, false);
      if (hits.length > 0) {
        // 壁の手前 0.35m で止めて、絶対に壁でプレイヤーが隠れないようにする
        safeDist = Math.max(0.42, hits[0].distance - 0.35);
      }
    }

    // 近づくときは素早く（壁にめり込まない）、離れるときは滑らかに戻す
    const lerpSpeed = safeDist < this.currentDist ? 18 : 6.5;
    this.currentDist += (safeDist - this.currentDist) * Math.min(1, dt * lerpSpeed);

    // 極端に近づいたときだけ自分の頭の中が見えないよう一時非表示
    if (!isDriving) targetMesh.visible = this.currentDist > 0.62;

    const camPos = pivot.clone().addScaledVector(offsetDir, this.currentDist);
    camPos.y = Math.max(0.32, camPos.y);
    this.camera.position.copy(camPos);
    this.camera.lookAt(pivot.x, pivot.y - 0.08, pivot.z);
  }

  render() {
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
