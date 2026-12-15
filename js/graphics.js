import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// ==========================================
// Web Audio API（環境音・雨・エンジン・ニトロ）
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
    ambF.frequency.value = 280;
    this.ambGain = this.ctx.createGain();
    this.ambGain.gain.value = this.enabled ? 0.015 : 0;
    amb.connect(ambF).connect(this.ambGain).connect(this.ctx.destination);
    amb.start();

    const rain = this.ctx.createBufferSource();
    rain.buffer = buf;
    rain.loop = true;
    const rainF = this.ctx.createBiquadFilter();
    rainF.type = "bandpass";
    rainF.frequency.value = 1550;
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
    engF.frequency.value = 240;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(engF).connect(this.engineGain).connect(this.ctx.destination);
    this.engineOsc.start();
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (!this.ctx) return;
    this.ambGain?.gain.setTargetAtTime(flag ? 0.015 : 0, this.ctx.currentTime, 0.2);
    if (!flag) {
      this.rainGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
      this.engineGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    }
  }

  setRainLevel(isRain) {
    if (!this.ctx || !this.rainGain) return;
    this.rainGain.gain.setTargetAtTime(this.enabled && isRain ? 0.048 : 0, this.ctx.currentTime, 0.4);
  }

  setEngineState(driving, speedRatio = 0, boost = false) {
    if (!this.ctx || !this.engineGain || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const vol = this.enabled && driving ? 0.026 + Math.min(0.036, speedRatio * 0.035) + (boost ? 0.015 : 0) : 0;
    const freq = 50 + Math.min(165, speedRatio * 140) + (boost ? 45 : 0);
    this.engineGain.gain.setTargetAtTime(vol, t, 0.07);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.07);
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
  playCrossingBell(volScale = 1) {
    if (!this.enabled || !this.ctx || volScale <= 0.04) return;
    const v = 0.048 * Math.min(1, volScale);
    this.playTone(712, 0.26, "sine", v, 0);
    this.playTone(758, 0.26, "sine", v * 0.8, 0);
    this.playTone(1424, 0.14, "triangle", v * 0.25, 0);
  }
  playTrainHorn() {
    this.playTone(311, 0.45, "sawtooth", 0.032, 0);
    this.playTone(392, 0.45, "sawtooth", 0.032, 0);
  }
  playConbiniChime() {
    this.playTone(659.25, 0.18, "sine", 0.05, 0);
    this.playTone(523.25, 0.18, "sine", 0.05, 0.16);
    this.playTone(392.0, 0.22, "sine", 0.05, 0.32);
    this.playTone(523.25, 0.24, "sine", 0.05, 0.50);
  }
}

// ==========================================
// PBR プロシージャルテクスチャ＋法線マップ＋水たまり粗さマップ工房
// ==========================================
export const TextureLab = {
  _cache: new Map(),

  _make(key, w, h, drawFn, repeatX = 1, repeatY = 1, isSRGB = true) {
    if (this._cache.has(key)) return this._cache.get(key);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    this._cache.set(key, tex);
    return tex;
  },

  // アスファルト PBR セット（Color + Bump/Normal風 + 水たまりRoughness）
  asphaltPBR(rx = 1, ry = 1) {
    const map = this._make(`asph_c_${rx}_${ry}`, 512, 512, (ctx, w, h) => {
      ctx.fillStyle = "#22262e";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 12000; i++) {
        const v = 24 + Math.floor(Math.random() * 32);
        ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      // タイヤ痕とリアルな経年ムラ
      ctx.fillStyle = "rgba(10,12,16,0.18)";
      ctx.fillRect(w * 0.18, 0, w * 0.16, h);
      ctx.fillRect(w * 0.66, 0, w * 0.16, h);
      ctx.strokeStyle = "rgba(255,255,255,0.035)";
      for (let i = 0; i < 18; i++) {
        ctx.beginPath();
        ctx.moveTo(Math.random() * w, Math.random() * h);
        ctx.lineTo(Math.random() * w, Math.random() * h);
        ctx.stroke();
      }
    }, rx, ry, true);

    const roughnessMap = this._make(`asph_r_${rx}_${ry}`, 256, 256, (ctx, w, h) => {
      // 明るいほどザラザラ、暗いスポットが水たまり鏡面反射になる
      ctx.fillStyle = "#b8b8b8";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 14; i++) {
        const px = Math.random() * w;
        const py = Math.random() * h;
        const pr = 18 + Math.random() * 44;
        const g = ctx.createRadialGradient(px, py, 2, px, py, pr);
        g.addColorStop(0, "rgba(22,22,22,0.95)");
        g.addColorStop(0.65, "rgba(65,65,65,0.65)");
        g.addColorStop(1, "rgba(184,184,184,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
    }, rx, ry, false);

    const bumpMap = this._make(`asph_b_${rx}_${ry}`, 256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#808080";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 8000; i++) {
        const v = 95 + Math.floor(Math.random() * 65);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
    }, rx, ry, false);

    return { map, roughnessMap, bumpMap };
  },

  asphalt(rx = 1, ry = 1) {
    return this.asphaltPBR(rx, ry).map;
  },

  sidewalk(rx = 1, ry = 1) {
    return this._make(`sidewalk_${rx}_${ry}`, 512, 512, (ctx, w, h) => {
      ctx.fillStyle = "#8f96a2";
      ctx.fillRect(0, 0, w, h);
      const step = 64;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const s = 136 + Math.floor(Math.random() * 22);
          ctx.fillStyle = `rgb(${s},${s + 2},${s + 5})`;
          ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
          ctx.fillStyle = "rgba(255,255,255,0.06)";
          ctx.fillRect(x + 2, y + 2, step - 4, 4);
        }
      }
      ctx.fillStyle = "#eab308";
      ctx.fillRect(0, h - 68, w, 46);
      ctx.fillStyle = "#ca8a04";
      for (let x = 10; x < w; x += 28) {
        ctx.fillRect(x, h - 60, 14, 7);
        ctx.fillRect(x, h - 46, 14, 7);
        ctx.fillRect(x, h - 32, 14, 7);
      }
    }, rx, ry);
  },

  woodFloor(rx = 2, ry = 2) {
    return this._make(`wood_${rx}_${ry}`, 512, 512, (ctx, w, h) => {
      ctx.fillStyle = "#ab7f53";
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 48) {
        const v = (Math.random() - 0.5) * 20;
        ctx.fillStyle = `rgb(${172 + v},${128 + v * 0.8},${84 + v * 0.6})`;
        ctx.fillRect(0, y, w, 46);
        ctx.fillStyle = "rgba(55,30,12,0.28)";
        ctx.fillRect(0, y + 46, w, 2);
      }
    }, rx, ry);
  },

  // 高精細建築ファサード（窓枠の立体凹凸＋室内カーテン感＋金属反射マップ）
  buildingFacade(style = "office", cols = 6, rows = 8) {
    const map = this._make(`bldg3_m_${style}_${cols}_${rows}`, 512, 512, (ctx, w, h) => {
      const base = {
        office: "#263142",
        glass: "#16263d",
        modern: "#d4cec5",
        cyber: "#121827",
        danchi: "#dde2e8",
        house: "#d5cec3",
        warehouse: "#47515e",
      };
      ctx.fillStyle = base[style] || "#303a4b";
      ctx.fillRect(0, 0, w, h);
      const cw = w / cols;
      const ch = h / rows;
      for (let r = 0; r < rows; r++) {
        // フロア水平スラブライン
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        ctx.fillRect(0, r * ch, w, 3);
        for (let c = 0; c < cols; c++) {
          const x = c * cw + 5;
          const y = r * ch + 7;
          const ww = cw - 10;
          const wh = ch - 14;
          // 窓サッシ枠
          ctx.fillStyle = "rgba(15,23,42,0.65)";
          ctx.fillRect(x - 2, y - 2, ww + 4, wh + 4);
          // 窓ガラスグラデーション（空反射）
          const g = ctx.createLinearGradient(x, y, x + ww, y + wh);
          if (style === "glass" || style === "cyber") {
            g.addColorStop(0, "#385e8c");
            g.addColorStop(0.5, "#1b3354");
            g.addColorStop(1, "#0f1e36");
          } else {
            g.addColorStop(0, "#2f4159");
            g.addColorStop(1, "#182230");
          }
          ctx.fillStyle = g;
          ctx.fillRect(x, y, ww, wh);
          // 窓の斜めハイライト
          ctx.fillStyle = "rgba(210,238,255,0.18)";
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + ww * 0.55, y);
          ctx.lineTo(x, y + wh * 0.65);
          ctx.closePath();
          ctx.fill();
        }
      }
    }, 1, 1);

    const emissiveMap = this._make(`bldg3_e_${style}_${cols}_${rows}`, 512, 512, (ctx, w, h) => {
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, w, h);
      const cw = w / cols;
      const ch = h / rows;
      const pal = style === "cyber"
        ? ["#38bdf8", "#f472b6", "#fde68a", "#a78bfa", "#ffffff"]
        : ["#fff3c4", "#fde68a", "#dbeafe", "#fed7aa"];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (Math.random() > 0.44) continue;
          ctx.fillStyle = pal[Math.floor(Math.random() * pal.length)];
          ctx.fillRect(c * cw + 7, r * ch + 9, cw - 14, ch - 18);
          // ブラインド風の横スリット
          ctx.fillStyle = "rgba(0,0,0,0.22)";
          ctx.fillRect(c * cw + 7, r * ch + 9, cw - 14, (ch - 18) * 0.25);
        }
      }
    }, 1, 1);

    const roughnessMap = this._make(`bldg3_r_${style}_${cols}_${rows}`, 256, 256, (ctx, w, h) => {
      ctx.fillStyle = style === "glass" ? "#666666" : "#d0d0d0";
      ctx.fillRect(0, 0, w, h);
      const cw = w / cols;
      const ch = h / rows;
      // 窓ガラス部分だけ鏡面反射（roughness低）にする
      ctx.fillStyle = "#181818";
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillRect(c * cw + 3, r * ch + 4, cw - 6, ch - 8);
        }
      }
    }, 1, 1, false);

    return { map, emissiveMap, roughnessMap };
  },

  shopSign(title, sub, bg = "#0f172a", fg = "#ffffff", accent = "#38bdf8") {
    return this._make(`sign3_${title}_${accent}`, 512, 160, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, bg);
      g.addColorStop(1, "#050811");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.shadowColor = accent;
      ctx.shadowBlur = 18;
      ctx.fillStyle = fg;
      ctx.font = "bold 52px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(title, w / 2, sub ? 64 : 82, w - 44);
      if (sub) {
        ctx.shadowBlur = 8;
        ctx.fillStyle = accent;
        ctx.font = "bold 24px sans-serif";
        ctx.fillText(sub, w / 2, 122, w - 44);
      }
    }, 1, 1);
  },

  // 高精細アニメ＆リアル調フェイステクスチャ（NTE/ANANTA風の透明感）
  faceTexture(skinTone = "#f5cfb3", eyeColor = "#38bdf8", hairColor = "#1f1d28") {
    const key = `face3_${skinTone}_${eyeColor}_${hairColor}`;
    return this._make(key, 512, 512, (ctx, w, h) => {
      ctx.fillStyle = skinTone;
      ctx.fillRect(0, 0, w, h);
      const grad = ctx.createRadialGradient(256, 268, 22, 256, 275, 138);
      grad.addColorStop(0, "rgba(255,248,242,0.22)");
      grad.addColorStop(0.6, "rgba(225,150,128,0.06)");
      grad.addColorStop(1, "rgba(96,58,46,0.2)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      for (const side of [-1, 1]) {
        const bl = ctx.createRadialGradient(256 + side * 44, 286, 4, 256 + side * 44, 286, 24);
        bl.addColorStop(0, "rgba(242,126,130,0.24)");
        bl.addColorStop(1, "rgba(242,126,130,0)");
        ctx.fillStyle = bl;
        ctx.beginPath();
        ctx.arc(256 + side * 44, 286, 24, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const side of [-1, 1]) {
        const ex = 256 + side * 34;
        const ey = 252;

        // 二重ライン
        ctx.strokeStyle = "rgba(95,62,48,0.5)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(ex, ey + 2, 22, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();

        // 白目
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(ex, ey, 17.5, 12.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // 透明感のある虹彩グラデーション
        const irisG = ctx.createLinearGradient(ex, ey - 11, ex, ey + 11);
        irisG.addColorStop(0, "#0b1120");
        irisG.addColorStop(0.45, eyeColor);
        irisG.addColorStop(0.85, "#e0f2fe");
        irisG.addColorStop(1, eyeColor);
        ctx.fillStyle = irisG;
        ctx.beginPath();
        ctx.arc(ex, ey + 0.5, 10.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#070b14";
        ctx.beginPath();
        ctx.arc(ex, ey + 0.5, 4.6, 0, Math.PI * 2);
        ctx.fill();

        // ハイライト（宝石感）
        ctx.fillStyle = "rgba(255,255,255,0.98)";
        ctx.beginPath();
        ctx.arc(ex - 3.6, ey - 3.6, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + 4.0, ey + 3.2, 1.5, 0, Math.PI * 2);
        ctx.fill();

        // まつ毛
        ctx.strokeStyle = "#111318";
        ctx.lineWidth = 4.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(ex - 18, ey + 1.5);
        ctx.quadraticCurveTo(ex, ey - 15.5, ex + 18, ey + 1.5);
        ctx.stroke();

        // 眉
        ctx.strokeStyle = hairColor;
        ctx.lineWidth = 4.0;
        ctx.beginPath();
        ctx.moveTo(ex - 16 * side, ey - 20);
        ctx.quadraticCurveTo(ex, ey - 26, ex + 18 * side, ey - 18);
        ctx.stroke();
      }

      // 繊細な鼻の影
      ctx.strokeStyle = "rgba(120,76,58,0.28)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(254, 258);
      ctx.lineTo(253, 286);
      ctx.stroke();

      // 唇
      ctx.fillStyle = "rgba(214,116,120,0.7)";
      ctx.beginPath();
      ctx.moveTo(240, 314);
      ctx.quadraticCurveTo(256, 308, 272, 314);
      ctx.quadraticCurveTo(256, 323, 240, 314);
      ctx.fill();
      ctx.fillStyle = "rgba(255,240,238,0.42)";
      ctx.beginPath();
      ctx.ellipse(256, 318, 6.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }, 1, 1);
  },

  textSprite(text, bg = "rgba(12,18,28,0.88)", fg = "#ffffff") {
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
    ctx.strokeStyle = "rgba(125,211,252,0.4)";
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
// リアル頭身＆2関節アバター（環境反射対応マテリアル）
// ==========================================
export function createHighQualityAvatar(avatar = {}) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinTone = avatar.skinTone || "#f5cfb3";
  const hairColor = avatar.hairColor || "#1f1d28";
  const eyeColor = avatar.eyeColor || "#38bdf8";

  const skinMat = new THREE.MeshStandardMaterial({ color: skinTone, roughness: 0.56, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: TextureLab.faceTexture(skinTone, eyeColor, hairColor),
    roughness: 0.52,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.28, metalness: 0.22 });
  const topMat = new THREE.MeshStandardMaterial({ color: avatar.topColor || "#3b5998", roughness: 0.48, metalness: 0.1 });
  const innerMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.65 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: avatar.bottomColor || "#232833", roughness: 0.72 });
  const beltMat = new THREE.MeshStandardMaterial({ color: "#18181b", roughness: 0.4, metalness: 0.3 });
  const buckleMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.18, metalness: 0.9 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: avatar.shoeColor || "#e5e7eb", roughness: 0.38, metalness: 0.1 });
  const soleMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.7 });

  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.17, 16), bottomMat);
  hips.position.y = 0.88;
  hips.scale.set(1.15, 1, 0.78);
  hips.castShadow = true;
  bodyPivot.add(hips);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.042, 16), beltMat);
  belt.position.y = 0.96;
  belt.scale.set(1.16, 1, 0.8);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.044, 0.02), buckleMat);
  buckle.position.set(0, 0.96, 0.125);
  bodyPivot.add(belt, buckle);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.97;
  bodyPivot.add(torsoPivot);

  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.14, 0.24, 16), topMat);
  waist.position.y = 0.12;
  waist.scale.set(1.18, 1, 0.74);
  waist.castShadow = true;
  torsoPivot.add(waist);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.26, 16), topMat);
  chest.position.y = 0.34;
  chest.scale.set(1.22, 1, 0.76);
  chest.castShadow = true;
  torsoPivot.add(chest);

  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.3, 6, 12), topMat);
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

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.022, 8, 16, Math.PI * 1.45), topMat);
  collar.rotation.x = Math.PI / 2;
  collar.rotation.z = Math.PI * 0.78;
  collar.position.set(0, 0.48, -0.01);
  torsoPivot.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.12, 12), skinMat);
  neck.position.y = 0.51;
  torsoPivot.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.65;
  torsoPivot.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.125, 28, 22), faceMat);
  headMesh.scale.set(0.92, 1.1, 0.98);
  headMesh.rotation.y = -Math.PI / 2;
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.035, 6), skinMat);
  nose.rotation.x = Math.PI * 0.45;
  nose.position.set(0, -0.012, 0.122);
  headGroup.add(nose);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), skinMat);
    ear.scale.set(0.45, 1.15, 0.72);
    ear.position.set(s * 0.114, -0.008, -0.006);
    headGroup.add(ear);
  }

  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.135, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hairCrown.scale.set(0.96, 1.12, 1.03);
  hairCrown.position.set(0, 0.016, -0.008);
  headGroup.add(hairCrown);

  // 立体前髪（5房でアニメ・リアル調の毛束感）
  const bangAngles = [-0.34, -0.17, 0, 0.17, 0.34];
  bangAngles.forEach((ang, idx) => {
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, idx === 2 ? 0.055 : 0.068, 4, 8), hairMat);
    b.position.set(ang * 0.24, 0.072, 0.11 - Math.abs(ang) * 0.07);
    b.rotation.z = ang * 0.85;
    b.rotation.x = 0.24;
    headGroup.add(b);
  });

  const sideHairs = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.15, 5, 8), hairMat);
    sh.position.set(s * 0.112, -0.03, 0.03);
    sh.rotation.z = -s * 0.08;
    headGroup.add(sh);
    sideHairs.push(sh);
  }

  const backHair = new THREE.Mesh(new THREE.CapsuleGeometry(0.118, 0.18, 6, 14), hairMat);
  backHair.scale.set(1.02, 1, 0.72);
  backHair.position.set(0, -0.06, -0.072);
  headGroup.add(backHair);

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
    bodyPivot, torsoPivot, headGroup, backHair, sideHairs, armL, armR, legL, legR,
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
    u.legL.hip.rotation.x = s * amp;
    u.legR.hip.rotation.x = -s * amp;
    u.legL.knee.rotation.x = Math.max(0.04, -c * (isRun ? 1.15 : 0.62) + (isRun ? 0.35 : 0.14));
    u.legR.knee.rotation.x = Math.max(0.04, c * (isRun ? 1.15 : 0.62) + (isRun ? 0.35 : 0.14));
    u.armL.shoulder.rotation.x = -s * amp * 0.78;
    u.armR.shoulder.rotation.x = s * amp * 0.78;
    u.armL.elbow.rotation.x = isRun ? -1.05 : -0.28 - Math.max(0, -s) * 0.25;
    u.armR.elbow.rotation.x = isRun ? -1.05 : -0.28 - Math.max(0, s) * 0.25;
    u.bodyPivot.position.y = Math.abs(c) * (isRun ? 0.065 : 0.028);
  } else {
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
// グラフィックエンジン（IBL環境反射 + UnrealBloom + 雲＆遠景山並み + 壁回避カメラ）
// ==========================================
export class GraphicsEngine {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2("#9ec5ea", 0.00095);

    // 2.4km四方＋遠景山脈を見渡せるカメラ
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.15, 2200);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // 1. IBL環境反射マップを生成（これだけでガラス・車体・金属・路面が別次元にリアルになる）
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmrem.compileEquirectangularShader();
    this.envTexDay = this.buildProceduralEnvMap(false);
    this.envTexNight = this.buildProceduralEnvMap(true);
    this.scene.environment = this.envTexDay;
    this.currentEnvIsNight = false;

    // 2. ポストプロセス（UnrealBloomPass：ネオン・街灯・ヘッドライトが本物の光として滲む）
    this.useBloom = true;
    this.composer = null;
    this.bloomPass = null;
    try {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.52, // strength（ネオンのにじみ強度）
        0.48, // radius
        0.82  // threshold（明るい発光体だけ光らせる）
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } catch (e) {
      console.warn("Post-processing fallback:", e);
      this.composer = null;
    }

    // 3. 太陽光＋環境光
    this.hemiLight = new THREE.HemisphereLight("#dbeafe", "#3f4a44", 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight("#fff6e3", 1.75);
    this.sunLight.position.set(70, 110, 55);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 320;
    const sd = 95;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.scene.add(this.sunLight);

    this.buildSkyCloudsAndMountains();
    this.buildRain();

    // カメラ
    this.cameraMode = "third";
    this.yaw = 0;
    this.pitch = 0.2;
    this.desiredDist = 4.6;
    this.currentDist = 4.6;
    this.raycaster = new THREE.Raycaster();
    this.cameraObstacles = [];
    this.extraCameraRaycast = null;

    this.nightLights = [];
    this.nightEmissives = [];
    this.roadMaterials = [];
    this.quality = "high";
    this.wetRoad = true;
    this.currentWeather = "晴れ";
    this.weatherTimer = 0;

    window.addEventListener("resize", () => this.onResize());
  }

  // 昼・夜の都市環境反射マップ（IBL）をプロシージャル生成
  buildProceduralEnvMap(isNight) {
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(isNight ? "#0b1328" : "#8bc3f5");
    const panels = isNight
      ? [
          { col: "#38bdf8", pos: [14, 5, 0], s: [1, 8, 24] },
          { col: "#f472b6", pos: [-14, 6, 4], s: [1, 7, 20] },
          { col: "#fde68a", pos: [0, 7, -14], s: [24, 5, 1] },
          { col: "#6366f1", pos: [0, 16, 0], s: [28, 1, 28] },
        ]
      : [
          { col: "#ffffff", pos: [12, 14, 10], s: [14, 14, 1] },
          { col: "#bae6fd", pos: [0, 18, 0], s: [32, 1, 32] },
          { col: "#fef3c7", pos: [-14, 8, -10], s: [10, 10, 1] },
          { col: "#475569", pos: [0, -10, 0], s: [36, 1, 36] },
        ];
    for (const p of panels) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(p.s[0], p.s[1], p.s[2]),
        new THREE.MeshBasicMaterial({ color: p.col })
      );
      m.position.set(p.pos[0], p.pos[1], p.pos[2]);
      envScene.add(m);
    }
    const rt = this.pmrem.fromScene(envScene, 0.04);
    return rt.texture;
  }

  buildSkyCloudsAndMountains() {
    // 3色グラデーションスカイドーム（地平線の輝き付き）
    const skyGeo = new THREE.SphereGeometry(1850, 28, 18);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color("#1d4ed8") },
        midColor: { value: new THREE.Color("#60a5fa") },
        bottomColor: { value: new THREE.Color("#e0f2fe") },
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
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 col = mix(bottomColor, midColor, smoothstep(0.0, 0.25, h));
          col = mix(col, topColor, smoothstep(0.22, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(this.skyDome);

    // 太陽・月（Bloomで美しく光る）
    this.sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(28, 18, 18),
      new THREE.MeshBasicMaterial({ color: "#fff8d6" })
    );
    this.moonOrb = new THREE.Mesh(
      new THREE.SphereGeometry(18, 18, 18),
      new THREE.MeshBasicMaterial({ color: "#e2e8f0" })
    );
    this.scene.add(this.sunOrb, this.moonOrb);

    // 星空
    const starCount = 900;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI * 0.47;
      const r = 1650;
      starPos[i * 3] = Math.cos(th) * Math.cos(ph) * r;
      starPos[i * 3 + 1] = Math.sin(ph) * r + 40;
      starPos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * r;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({ color: "#ffffff", size: 4.5, transparent: true, opacity: 0 });
    this.stars = new THREE.Points(sGeo, this.starMat);
    this.scene.add(this.stars);

    // 流れる3Dクラウド群（InstancedMesh）
    const cloudGeo = new THREE.DodecahedronGeometry(1, 1);
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 1,
      metalness: 0,
      transparent: true,
      opacity: 0.72,
    });
    this.cloudCount = 46;
    this.clouds = new THREE.InstancedMesh(cloudGeo, this.cloudMat, this.cloudCount);
    this.cloudData = [];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < this.cloudCount; i++) {
      const d = {
        x: (Math.random() - 0.5) * 2400,
        y: 230 + Math.random() * 140,
        z: (Math.random() - 0.5) * 2400,
        sx: 55 + Math.random() * 95,
        sy: 14 + Math.random() * 20,
        sz: 36 + Math.random() * 65,
        spd: 3.5 + Math.random() * 4.5,
      };
      this.cloudData.push(d);
      dummy.position.set(d.x, d.y, d.z);
      dummy.scale.set(d.sx, d.sy, d.sz);
      dummy.updateMatrix();
      this.clouds.setMatrixAt(i, dummy.matrix);
    }
    this.clouds.instanceMatrix.needsUpdate = true;
    this.scene.add(this.clouds);

    // 周囲を囲む遠景の山並みシルエット（関東平野の遠景感）
    const mtGeo = new THREE.ConeGeometry(1, 1, 6);
    const mtMat = new THREE.MeshStandardMaterial({ color: "#2d3b4e", roughness: 0.95 });
    const mtCount = 34;
    const mts = new THREE.InstancedMesh(mtGeo, mtMat, mtCount);
    for (let i = 0; i < mtCount; i++) {
      const ang = (i / mtCount) * Math.PI * 2;
      const dist = 1380 + (i % 3) * 110;
      const h = 150 + (i * 57 % 190);
      const r = 180 + (i * 43 % 140);
      dummy.position.set(Math.cos(ang) * dist, h * 0.45 - 10, Math.sin(ang) * dist);
      dummy.scale.set(r, h, r);
      dummy.rotation.set(0, i, 0);
      dummy.updateMatrix();
      mts.setMatrixAt(i, dummy.matrix);
    }
    mts.instanceMatrix.needsUpdate = true;
    this.scene.add(mts);
  }

  buildRain() {
    const count = 1100;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 65;
      pos[i * 3 + 1] = Math.random() * 28;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 65;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.rainMat = new THREE.PointsMaterial({ color: "#dbeafe", size: 0.14, transparent: true, opacity: 0.65 });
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
      this.useBloom = false;
    } else if (q === "ultra") {
      this.renderer.shadowMap.enabled = true;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.useBloom = true;
      if (this.bloomPass) this.bloomPass.strength = 0.62;
    } else {
      this.renderer.shadowMap.enabled = true;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.useBloom = true;
      if (this.bloomPass) this.bloomPass.strength = 0.48;
    }
    this.onResize();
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

    this.sunOrb.position.set(centerPos.x + sunX * 1350, sunY * 1350, centerPos.z - 380);
    this.moonOrb.position.set(centerPos.x - sunX * 1350, -sunY * 1350, centerPos.z + 380);
    this.sunOrb.visible = sunY > -0.15;
    this.moonOrb.visible = sunY <= 0.15;

    const activeDirY = Math.max(0.22, Math.abs(sunY));
    const dirSign = sunY >= 0 ? 1 : -1;
    this.sunLight.position.set(
      centerPos.x + sunX * dirSign * 78,
      centerPos.y + activeDirY * 105,
      centerPos.z - 42 * dirSign
    );
    this.sunLight.target.position.set(centerPos.x, centerPos.y, centerPos.z);
    this.sunLight.target.updateMatrixWorld();

    const isNight = hour < 5.3 || hour >= 18.8 || this.currentWeather === "ネオン夜雨";
    const isTwilight = !isNight && ((hour >= 16.5 && hour < 18.8) || (hour >= 5.3 && hour < 7.0));
    const isRain = this.currentWeather === "小雨" || this.currentWeather === "ネオン夜雨";

    // 環境反射マップを昼／夜で自動切替
    if (isNight !== this.currentEnvIsNight) {
      this.currentEnvIsNight = isNight;
      this.scene.environment = isNight ? this.envTexNight : this.envTexDay;
    }

    let topHex = "#1d4ed8";
    let midHex = "#60a5fa";
    let botHex = "#d8f0ff";
    let fogHex = "#a8d2f4";
    let sunInt = 1.8;
    let hemiInt = 0.78;
    let sunCol = "#fff7e6";
    let cloudHex = "#ffffff";

    if (isNight) {
      topHex = "#030712";
      midHex = "#0f172a";
      botHex = "#1e2948";
      fogHex = "#0b1224";
      sunInt = 0.28;
      hemiInt = 0.36;
      sunCol = "#93c5fd";
      cloudHex = "#1e293b";
    } else if (isTwilight) {
      topHex = "#1e2754";
      midHex = "#8b4b73";
      botHex = "#fb923c";
      fogHex = "#d97d64";
      sunInt = 1.2;
      hemiInt = 0.56;
      sunCol = "#ffae70";
      cloudHex = "#fdba74";
    }

    if (this.currentWeather === "曇り") {
      topHex = isNight ? "#0b101b" : "#64748b";
      midHex = isNight ? "#161f2e" : "#8896a8";
      botHex = isNight ? "#1f293b" : "#a3b1c2";
      fogHex = botHex;
      sunInt *= 0.55;
    } else if (isRain) {
      topHex = isNight ? "#050914" : "#475569";
      midHex = isNight ? "#0f172a" : "#64748b";
      botHex = isNight ? "#1a2540" : "#8090a4";
      fogHex = botHex;
      sunInt *= 0.45;
    }

    this.skyMat.uniforms.topColor.value.lerp(new THREE.Color(topHex), dt * 2);
    this.skyMat.uniforms.midColor.value.lerp(new THREE.Color(midHex), dt * 2);
    this.skyMat.uniforms.bottomColor.value.lerp(new THREE.Color(botHex), dt * 2);
    this.scene.fog.color.lerp(new THREE.Color(fogHex), dt * 2);
    this.cloudMat.color.lerp(new THREE.Color(cloudHex), dt * 2);
    this.sunLight.color.lerp(new THREE.Color(sunCol), dt * 2);
    this.sunLight.intensity += (sunInt - this.sunLight.intensity) * dt * 2;
    this.hemiLight.intensity += (hemiInt - this.hemiLight.intensity) * dt * 2;

    const nightFactor = isNight ? 1 : isTwilight ? 0.58 : 0;
    this.starMat.opacity += (((isNight && !isRain) ? 0.92 : 0) - this.starMat.opacity) * dt * 2;

    // 夜はBloomを少し強めてNTE/ANANTA風の華やかなネオン夜景へ
    if (this.bloomPass) {
      const targetStr = isNight ? (this.quality === "ultra" ? 0.72 : 0.58) : 0.28;
      this.bloomPass.strength += (targetStr - this.bloomPass.strength) * dt * 2;
    }

    for (const pt of this.nightLights) pt.intensity = nightFactor * (pt.userData.baseIntensity || 2.4);
    for (const em of this.nightEmissives) {
      em.mat.emissiveIntensity = (em.alwaysOn ? 0.85 : 0) + nightFactor * (em.maxIntensity ?? 1.65);
    }

    // 濡れた路面のIBL鏡面反射（水たまり粗さマップと組み合わせて超リアルに反射）
    const wet = this.wetRoad && (isRain || this.currentWeather === "ネオン夜雨");
    for (const rMat of this.roadMaterials) {
      rMat.roughness = wet ? 0.24 : 0.88;
      rMat.metalness = wet ? 0.55 : 0.06;
      rMat.envMapIntensity = wet ? 1.85 : 0.55;
    }

    // 雲をゆっくり流す
    const dummy = new THREE.Object3D();
    for (let i = 0; i < this.cloudCount; i++) {
      const d = this.cloudData[i];
      d.x += d.spd * dt;
      if (d.x > 1300) d.x = -1300;
      dummy.position.set(d.x, d.y, d.z);
      dummy.scale.set(d.sx, d.sy, d.sz);
      dummy.updateMatrix();
      this.clouds.setMatrixAt(i, dummy.matrix);
    }
    this.clouds.instanceMatrix.needsUpdate = true;

    sound?.setRainLevel(isRain);
    if (this.rainPoints) {
      this.rainPoints.visible = isRain && this.quality !== "low";
      if (this.rainPoints.visible) {
        this.rainPoints.position.set(centerPos.x, centerPos.y, centerPos.z);
        const pos = this.rainPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) - dt * 22;
          if (y < 0) y = 28;
          pos.setY(i, y);
        }
        pos.needsUpdate = true;
      }
    }
  }

  // 一人称 ＆ 自動壁回避レイキャスト三人称カメラ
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

    const baseDist = isDriving ? Math.max(5.8, this.desiredDist + 1.6) : this.desiredDist;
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

    if (this.extraCameraRaycast) {
      const dHit = this.extraCameraRaycast(pivot, offsetDir, safeDist);
      if (dHit < safeDist) safeDist = dHit;
    }
    const lerpSpeed = safeDist < this.currentDist ? 18 : 6.5;
    this.currentDist += (safeDist - this.currentDist) * Math.min(1, dt * lerpSpeed);
    if (!isDriving) targetMesh.visible = this.currentDist > 0.62;

    const camPos = pivot.clone().addScaledVector(offsetDir, this.currentDist);
    camPos.y = Math.max(p.y + 0.32, camPos.y);
    this.camera.position.copy(camPos);
    this.camera.lookAt(pivot.x, pivot.y - 0.06, pivot.z);
  }

  render() {
    if (this.useBloom && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  capturePng() {
    this.render();
    return this.renderer.domElement.toDataURL("image/png");
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
      this.bloomPass?.setSize(w, h);
    }
  }
}
