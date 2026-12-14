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
    const vol = this.enabled && driving ? 0.028 + Math.min(0.032, speedRatio * 0.032) : 0;
    const freq = 52 + Math.min(135, speedRatio * 120);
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
      ctx.fillStyle = "#292e36";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 4200; i++) {
        const v = 32 + Math.floor(Math.random() * 28);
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
        danchi: "#d8dde3",
        house: "#cfc8bc",
        warehouse: "#4b5563",
      };
      ctx.fillStyle = baseColors[style] || "#384152";
      ctx.fillRect(0, 0, w, h);
      const cw = w / cols;
      const ch = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillStyle = style === "glass" ? "#2d4c70" : style === "danchi" ? "#334155" : "#1f2a3a";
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
      ctx.font = "bold 52px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(title, w / 2, sub ? 64 : 82, w - 44);
      if (sub) {
        ctx.fillStyle = accent;
        ctx.font = "bold 24px sans-serif";
        ctx.fillText(sub, w / 2, 120, w - 44);
      }
    }, 1, 1);
  },

  // リアルフェイステクスチャ（球面UV中央 u=0.5 が正面になるよう描画）
  faceTexture(skinTone = "#f5cfb3", eyeColor = "#38bdf8", hairColor = "#1f1d28") {
    const key = `face_${skinTone}_${eyeColor}_${hairColor}`;
    return this._make(key, 512, 512, (ctx, w, h) => {
      // ベース肌色＋立体陰影グラデーション
      ctx.fillStyle = skinTone;
      ctx.fillRect(0, 0, w, h);
      const cheekG = ctx.createRadialGradient(256, 275, 18, 256, 275, 130);
      cheekG.addColorStop(0, "rgba(255,245,235,0.18)");
      cheekG.addColorStop(0.65, "rgba(220,145,120,0.08)");
      cheekG.addColorStop(1, "rgba(105,65,50,0.18)");
      ctx.fillStyle = cheekG;
      ctx.fillRect(0, 0, w, h);

      // 淡い頬の血色
      for (const side of [-1, 1]) {
        const bl = ctx.createRadialGradient(256 + side * 44, 286, 4, 256 + side * 44, 286, 24);
        bl.addColorStop(0, "rgba(238,132,126,0.22)");
        bl.addColorStop(1, "rgba(238,132,126,0)");
        ctx.fillStyle = bl;
        ctx.beginPath();
        ctx.arc(256 + side * 44, 286, 24, 0, Math.PI * 2);
        ctx.fill();
      }

      // 両目（白目・虹彩グラデ・瞳孔・二重ライン・まつ毛・複数ハイライト）
      for (const side of [-1, 1]) {
        const ex = 256 + side * 34;
        const ey = 254;

        // まぶたの影＆二重ライン
        ctx.strokeStyle = "rgba(95,62,48,0.48)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(ex, ey + 3, 21, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();

        // 白目（アーモンド形）
        ctx.fillStyle = "#f9fafb";
        ctx.beginPath();
        ctx.ellipse(ex, ey, 17, 11.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // 虹彩（外縁暗め＋カラー）
        const irisG = ctx.createRadialGradient(ex, ey + 2, 2, ex, ey, 10.5);
        irisG.addColorStop(0, "#0b1120");
        irisG.addColorStop(0.38, eyeColor);
        irisG.addColorStop(0.82, eyeColor);
        irisG.addColorStop(1, "#0f172a");
        ctx.fillStyle = irisG;
        ctx.beginPath();
        ctx.arc(ex, ey + 0.5, 10.2, 0, Math.PI * 2);
        ctx.fill();

        // 瞳孔
        ctx.fillStyle = "#090d16";
        ctx.beginPath();
        ctx.arc(ex, ey + 0.5, 4.4, 0, Math.PI * 2);
        ctx.fill();

        // ハイライト（大小2点）
        ctx.fillStyle = "rgba(255,255,255,0.95)";
        ctx.beginPath();
        ctx.arc(ex - 3.2, ey - 3.2, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + 3.6, ey + 3.0, 1.3, 0, Math.PI * 2);
        ctx.fill();

        // 上まつ毛ライン
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 3.8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(ex - 17, ey + 1);
        ctx.quadraticCurveTo(ex, ey - 14.5, ex + 17, ey + 1);
        ctx.stroke();

        // 眉毛
        ctx.strokeStyle = hairColor;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(ex - 16 * side, ey - 20);
        ctx.quadraticCurveTo(ex, ey - 26, ex + 18 * side, ey - 18);
        ctx.stroke();
      }

      // 鼻筋の繊細な陰影と小鼻
      ctx.strokeStyle = "rgba(120,78,58,0.28)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(254, 256);
      ctx.lineTo(253, 286);
      ctx.stroke();
      ctx.fillStyle = "rgba(115,72,54,0.34)";
      ctx.beginPath();
      ctx.ellipse(251, 290, 2.5, 1.5, 0, 0, Math.PI * 2);
      ctx.ellipse(261, 290, 2.5, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 自然な唇（上唇・下唇の陰影＋ハイライト）
      ctx.fillStyle = "rgba(205,112,110,0.68)";
      ctx.beginPath();
      ctx.moveTo(240, 314);
      ctx.quadraticCurveTo(256, 308, 272, 314);
      ctx.quadraticCurveTo(256, 323, 240, 314);
      ctx.fill();
      ctx.strokeStyle = "rgba(130,62,62,0.52)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(241, 314.5);
      ctx.quadraticCurveTo(256, 316.5, 271, 314.5);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,235,230,0.38)";
      ctx.beginPath();
      ctx.ellipse(256, 318.2, 6, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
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
// リアル頭身＆2関節アニメ対応アバター（身長 約1.74m）
// ==========================================
export function createHighQualityAvatar(avatar = {}) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinTone = avatar.skinTone || "#f5cfb3";
  const hairColor = avatar.hairColor || "#1f1d28";
  const eyeColor = avatar.eyeColor || "#38bdf8";

  const skinMat = new THREE.MeshStandardMaterial({ color: skinTone, roughness: 0.58, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: TextureLab.faceTexture(skinTone, eyeColor, hairColor),
    roughness: 0.54,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.36, metalness: 0.14 });
  const topMat = new THREE.MeshStandardMaterial({ color: avatar.topColor || "#3b5998", roughness: 0.58, metalness: 0.06 });
  const innerMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.72 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: avatar.bottomColor || "#232833", roughness: 0.76 });
  const beltMat = new THREE.MeshStandardMaterial({ color: "#18181b", roughness: 0.45, metalness: 0.25 });
  const buckleMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.25, metalness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: avatar.shoeColor || "#e5e7eb", roughness: 0.45 });
  const soleMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.75 });

  // 骨盤＆ウエスト・ベルト
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.17, 14), bottomMat);
  hips.position.y = 0.88;
  hips.scale.set(1.15, 1, 0.78);
  hips.castShadow = true;
  bodyPivot.add(hips);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.042, 14), beltMat);
  belt.position.y = 0.96;
  belt.scale.set(1.16, 1, 0.8);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.044, 0.02), buckleMat);
  buckle.position.set(0, 0.96, 0.125);
  bodyPivot.add(belt, buckle);

  // 上半身（胸板・ウエスト絞り・レイヤードジャケット＋襟）
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.97;
  bodyPivot.add(torsoPivot);

  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.14, 0.24, 14), topMat);
  waist.position.y = 0.12;
  waist.scale.set(1.18, 1, 0.74);
  waist.castShadow = true;
  torsoPivot.add(waist);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.26, 14), topMat);
  chest.position.y = 0.34;
  chest.scale.set(1.22, 1, 0.76);
  chest.castShadow = true;
  torsoPivot.add(chest);

  // 肩パッド＆インナーシャツ＆ジャケット襟
  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.3, 6, 10), topMat);
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.set(0, 0.43, 0);
  torsoPivot.add(shoulders);

  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.44, 0.04), innerMat);
  innerShirt.position.set(0, 0.24, 0.132);
  torsoPivot.add(innerShirt);

  for (const s of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.26, 0.03), topMat);
    lapel.position.set(s * 0.082, 0.32, 0.14);
    lapel.rotation.z = -s * 0.16;
    torsoPivot.add(lapel);
  }

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.022, 8, 14, Math.PI * 1.45), topMat);
  collar.rotation.x = Math.PI / 2;
  collar.rotation.z = Math.PI * 0.78;
  collar.position.set(0, 0.48, -0.01);
  torsoPivot.add(collar);

  // 首・頭部（リアル造形＋高精細フェイステクスチャ）
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.12, 12), skinMat);
  neck.position.y = 0.51;
  torsoPivot.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.65;
  torsoPivot.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.125, 24, 20), faceMat);
  headMesh.scale.set(0.92, 1.1, 0.98);
  // UV中央(u=0.5)を正確に正面(+Z)へ向ける
  headMesh.rotation.y = -Math.PI / 2;
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // 立体的な鼻・顎ライン・左右の耳
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.038, 6), skinMat);
  nose.rotation.x = Math.PI * 0.45;
  nose.position.set(0, -0.012, 0.122);
  headGroup.add(nose);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), skinMat);
    ear.scale.set(0.45, 1.15, 0.72);
    ear.position.set(s * 0.114, -0.008, -0.006);
    headGroup.add(ear);
  }

  // レイヤー構造の髪（トップ・前髪房・サイド・バック）
  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hairCrown.scale.set(0.96, 1.12, 1.03);
  hairCrown.position.set(0, 0.016, -0.008);
  headGroup.add(hairCrown);

  // 前髪（3房で立体的な流れ）
  const bangAngles = [-0.22, 0, 0.22];
  bangAngles.forEach((ang, idx) => {
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, idx === 1 ? 0.055 : 0.065, 4, 8), hairMat);
    b.position.set(ang * 0.22, 0.072, 0.108 - Math.abs(ang) * 0.06);
    b.rotation.z = ang * 0.9;
    b.rotation.x = 0.24;
    headGroup.add(b);
  });

  // サイドヘア（もみあげ・顔周り）
  const sideHairs = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.14, 5, 8), hairMat);
    sh.position.set(s * 0.112, -0.03, 0.03);
    sh.rotation.z = -s * 0.08;
    headGroup.add(sh);
    sideHairs.push(sh);
  }

  // 後頭部ヘア（髪型で長さとシルエットを変化）
  const backHair = new THREE.Mesh(new THREE.CapsuleGeometry(0.118, 0.18, 6, 14), hairMat);
  backHair.scale.set(1.02, 1, 0.72);
  backHair.position.set(0, -0.06, -0.072);
  headGroup.add(backHair);

  // 2関節の腕（肩 → 上腕 → 肘 → 前腕 → 手）
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.235, 0.42, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.22, 6, 10), topMat);
    upper.position.y = -0.13;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.27;
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.21, 6, 10), topMat);
    fore.position.y = -0.12;
    fore.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 10), innerMat);
    cuff.position.y = -0.23;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), skinMat);
    hand.scale.set(0.85, 1.15, 0.65);
    hand.position.y = -0.28;
    elbow.add(fore, cuff, hand);
    shoulder.add(elbow);
    torsoPivot.add(shoulder);
    return { shoulder, elbow };
  }
  const armL = buildArm(-1);
  const armR = buildArm(1);

  // 2関節の脚（股関節 → 太もも → 膝 → すね → 立体スニーカー）
  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.1, 0.84, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.3, 6, 12), bottomMat);
    thigh.position.y = -0.19;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.4;
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.3, 6, 12), bottomMat);
    shin.position.y = -0.18;
    shin.castShadow = true;

    // 立体スニーカー（ソール＋アッパー＋つま先）
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.39, 0.035);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.036, 0.245), soleMat);
    sole.position.y = -0.032;
    const upperShoe = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.072, 0.21), shoeMat);
    upperShoe.position.set(0, 0.015, -0.01);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), shoeMat);
    toe.scale.set(0.95, 0.62, 1.05);
    toe.position.set(0, 0.005, 0.095);
    shoeGroup.add(sole, upperShoe, toe);

    knee.add(shin, shoeGroup);
    hip.add(knee);
    bodyPivot.add(hip);
    return { hip, knee };
  }
  const legL = buildLeg(-1);
  const legR = buildLeg(1);

  root.userData = {
    bodyPivot,
    torsoPivot,
    headGroup,
    backHair,
    sideHairs,
    armL,
    armR,
    legL,
    legR,
    mats: { skinMat, faceMat, hairMat, topMat, bottomMat, shoeMat },
    styleKey: `${skinTone}_${eyeColor}_${hairColor}`,
  };
  applyAvatarStyle(root, avatar);
  return root;
}

export function applyAvatarStyle(avatarRoot, av = {}) {
  const u = avatarRoot?.userData;
  if (!u) return;
  const skinTone = av.skinTone || "#f5cfb3";
  const hairColor = av.hairColor || "#1f1d28";
  const eyeColor = av.eyeColor || "#38bdf8";

  u.mats.skinMat.color.set(skinTone);
  u.mats.hairMat.color.set(hairColor);
  if (av.topColor) u.mats.topMat.color.set(av.topColor);
  if (av.bottomColor) u.mats.bottomMat.color.set(av.bottomColor);
  if (av.shoeColor) u.mats.shoeMat.color.set(av.shoeColor);

  const newKey = `${skinTone}_${eyeColor}_${hairColor}`;
  if (u.styleKey !== newKey) {
    u.styleKey = newKey;
    u.mats.faceMat.map = TextureLab.faceTexture(skinTone, eyeColor, hairColor);
    u.mats.faceMat.needsUpdate = true;
  }

  const hs = av.hairStyle || "medium";
  if (hs === "short") {
    u.backHair.visible = true;
    u.backHair.scale.set(0.96, 0.52, 0.65);
    u.backHair.position.set(0, 0.0, -0.068);
    u.sideHairs.forEach((s) => { s.scale.set(0.85, 0.55, 0.85); s.position.y = 0.01; });
  } else if (hs === "long") {
    u.backHair.visible = true;
    u.backHair.scale.set(1.08, 1.85, 0.78);
    u.backHair.position.set(0, -0.19, -0.078);
    u.sideHairs.forEach((s) => { s.scale.set(1.05, 1.45, 1.05); s.position.y = -0.09; });
  } else {
    u.backHair.visible = true;
    u.backHair.scale.set(1.02, 1.0, 0.72);
    u.backHair.position.set(0, -0.06, -0.072);
    u.sideHairs.forEach((s) => { s.scale.set(1.0, 0.92, 1.0); s.position.y = -0.03; });
  }
}

export function animateAvatar(avatarRoot, mode = "idle", speed = 1, t = performance.now() * 0.001) {
  const u = avatarRoot?.userData;
  if (!u) return;

  if (mode === "sit" || mode === "drive") {
    u.bodyPivot.position.y = -0.34;
    u.torsoPivot.rotation.x = mode === "drive" ? 0.14 : 0.04;
    u.legL.hip.rotation.x = -1.45;
    u.legR.hip.rotation.x = -1.45;
    u.legL.knee.rotation.x = 1.38;
    u.legR.knee.rotation.x = 1.38;
    u.armL.shoulder.rotation.x = mode === "drive" ? -0.82 : -0.22;
    u.armR.shoulder.rotation.x = mode === "drive" ? -0.82 : -0.22;
    u.armL.elbow.rotation.x = mode === "drive" ? -0.45 : -0.35;
    u.armR.elbow.rotation.x = mode === "drive" ? -0.45 : -0.35;
    u.armR.shoulder.rotation.z = 0;
    return;
  }

  u.bodyPivot.position.y = 0;
  if (mode === "wave") {
    u.torsoPivot.rotation.x *= 0.85;
    u.legL.hip.rotation.x *= 0.8;
    u.legR.hip.rotation.x *= 0.8;
    u.legL.knee.rotation.x *= 0.8;
    u.legR.knee.rotation.x *= 0.8;
    u.armL.shoulder.rotation.x *= 0.8;
    u.armL.elbow.rotation.x *= 0.8;
    u.armR.shoulder.rotation.x = -2.45;
    u.armR.shoulder.rotation.z = -0.3;
    u.armR.elbow.rotation.x = -0.4;
    u.armR.elbow.rotation.z = Math.sin(t * 10) * 0.42;
    return;
  }

  u.armR.shoulder.rotation.z *= 0.82;
  u.armR.elbow.rotation.z *= 0.82;

  if (mode === "walk" || mode === "run") {
    const isRun = mode === "run";
    const freq = isRun ? 11.2 : 7.0;
    const amp = isRun ? 0.82 : 0.48;
    const phase = t * freq * speed;
    const s = Math.sin(phase);
    const c = Math.cos(phase);

    u.torsoPivot.rotation.x = isRun ? 0.16 : 0.05;
    u.torsoPivot.rotation.y = -s * (isRun ? 0.12 : 0.06);

    // 脚の2関節アニメ（後ろへ蹴るとき膝が自然に曲がる）
    u.legL.hip.rotation.x = s * amp;
    u.legR.hip.rotation.x = -s * amp;
    u.legL.knee.rotation.x = Math.max(0.04, -c * (isRun ? 1.15 : 0.62) + (isRun ? 0.35 : 0.14));
    u.legR.knee.rotation.x = Math.max(0.04, c * (isRun ? 1.15 : 0.62) + (isRun ? 0.35 : 0.14));

    // 腕の2関節アニメ（肘が軽く曲がる）
    u.armL.shoulder.rotation.x = -s * amp * 0.78;
    u.armR.shoulder.rotation.x = s * amp * 0.78;
    u.armL.elbow.rotation.x = isRun ? -1.05 : -0.28 - Math.max(0, -s) * 0.25;
    u.armR.elbow.rotation.x = isRun ? -1.05 : -0.28 - Math.max(0, s) * 0.25;

    u.bodyPivot.position.y = Math.abs(c) * (isRun ? 0.065 : 0.028);
  } else {
    // 待機中の自然な呼吸とリラックス姿勢
    u.torsoPivot.rotation.x *= 0.85;
    u.torsoPivot.rotation.y *= 0.85;
    u.legL.hip.rotation.x *= 0.82;
    u.legR.hip.rotation.x *= 0.82;
    u.legL.knee.rotation.x *= 0.82;
    u.legR.knee.rotation.x *= 0.82;
    u.armL.shoulder.rotation.x *= 0.82;
    u.armR.shoulder.rotation.x *= 0.82;
    u.armL.elbow.rotation.x += (-0.12 - u.armL.elbow.rotation.x) * 0.15;
    u.armR.elbow.rotation.x += (-0.12 - u.armR.elbow.rotation.x) * 0.15;
    u.bodyPivot.position.y = Math.sin(t * 2.0) * 0.01;
    u.headGroup.rotation.y = Math.sin(t * 0.7) * 0.06;
  }
}

// ==========================================
// グラフィックエンジン・リアルタイム空・高速壁回避カメラ
// ==========================================
export class GraphicsEngine {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2("#9ec5ea", 0.0021);

    // 800m四方を見渡せる遠景クリップ距離
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.12, 920);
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

    this.hemiLight = new THREE.HemisphereLight("#dbeafe", "#3f4a44", 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight("#fff6e3", 1.55);
    this.sunLight.position.set(55, 85, 45);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 260;
    const sd = 85;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.scene.add(this.sunLight);

    this.buildSkyObjects();
    this.buildRain();

    this.cameraMode = "third";
    this.yaw = 0;
    this.pitch = 0.22;
    this.desiredDist = 4.6;
    this.currentDist = 4.6;
    this.raycaster = new THREE.Raycaster();
    this.cameraObstacles = []; // { mesh, cx, cy, cz, r }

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
    const skyGeo = new THREE.SphereGeometry(780, 24, 16);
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

    this.sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(14, 16, 16),
      new THREE.MeshBasicMaterial({ color: "#fff5cc" })
    );
    this.moonOrb = new THREE.Mesh(
      new THREE.SphereGeometry(10, 16, 16),
      new THREE.MeshBasicMaterial({ color: "#e2e8f0" })
    );
    this.scene.add(this.sunOrb, this.moonOrb);

    const starCount = 600;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI * 0.46;
      const r = 680;
      starPos[i * 3] = Math.cos(th) * Math.cos(ph) * r;
      starPos[i * 3 + 1] = Math.sin(ph) * r + 20;
      starPos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * r;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({ color: "#f8fafc", size: 2.6, transparent: true, opacity: 0 });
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
    if (!mesh) return;
    mesh.geometry.computeBoundingSphere();
    const bs = mesh.geometry.boundingSphere;
    this.cameraObstacles.push({
      mesh,
      cx: mesh.position.x,
      cy: mesh.position.y,
      cz: mesh.position.z,
      r: (bs ? bs.radius : 12) + 2,
    });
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

    this.sunOrb.position.set(centerPos.x + sunX * 520, sunY * 520, centerPos.z - 160);
    this.moonOrb.position.set(centerPos.x - sunX * 520, -sunY * 520, centerPos.z + 160);
    this.sunOrb.visible = sunY > -0.15;
    this.moonOrb.visible = sunY <= 0.15;

    const activeDirY = Math.max(0.2, Math.abs(sunY));
    const dirSign = sunY >= 0 ? 1 : -1;
    this.sunLight.position.set(
      centerPos.x + sunX * dirSign * 70,
      activeDirY * 88,
      centerPos.z - 38 * dirSign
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
      hemiInt = 0.34;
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

  // 一人称 ＆ 近傍フィルタ付き高速壁回避三人称カメラ
  updateCamera(targetMesh, dt, opts = {}) {
    const isDriving = Boolean(opts.isDriving);
    const pivotHeight = isDriving ? 1.55 : 1.56;
    const p = targetMesh.position;
    const pivot = new THREE.Vector3(p.x, p.y + pivotHeight, p.z);

    if (this.cameraMode === "first") {
      if (!isDriving) targetMesh.visible = false;
      this.camera.position.copy(pivot);
      if (isDriving) this.camera.position.y = p.y + 1.32;
      const lookDir = new THREE.Vector3(
        -Math.sin(this.yaw) * Math.cos(this.pitch),
        -Math.sin(this.pitch),
        -Math.cos(this.yaw) * Math.cos(this.pitch)
      );
      this.camera.lookAt(this.camera.position.clone().add(lookDir));
      return;
    }

    const baseDist = isDriving ? Math.max(5.8, this.desiredDist + 1.4) : this.desiredDist;
    const offsetDir = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)
    ).normalize();

    let safeDist = baseDist;
    if (this.cameraObstacles.length > 0) {
      const nearMeshes = [];
      for (const ob of this.cameraObstacles) {
        const dx = ob.cx - pivot.x;
        const dz = ob.cz - pivot.z;
        const lim = ob.r + baseDist + 2;
        if (dx * dx + dz * dz <= lim * lim) nearMeshes.push(ob.mesh);
      }
      if (nearMeshes.length > 0) {
        this.raycaster.set(pivot, offsetDir);
        this.raycaster.far = baseDist + 0.4;
        const hits = this.raycaster.intersectObjects(nearMeshes, false);
        if (hits.length > 0) {
          safeDist = Math.max(0.42, hits[0].distance - 0.35);
        }
      }
    }

    const lerpSpeed = safeDist < this.currentDist ? 18 : 6.5;
    this.currentDist += (safeDist - this.currentDist) * Math.min(1, dt * lerpSpeed);
    if (!isDriving) targetMesh.visible = this.currentDist > 0.62;

    const camPos = pivot.clone().addScaledVector(offsetDir, this.currentDist);
    camPos.y = Math.max(0.32, camPos.y);
    this.camera.position.copy(camPos);
    this.camera.lookAt(pivot.x, pivot.y - 0.06, pivot.z);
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
