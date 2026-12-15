import * as THREE from "three";
import { populateDenseCity } from "./dense_city.js";
import { buildJapaneseBiomesAndExtraShops } from "./biomes_extra.js";
import { buildRailwaySystem } from "./railway.js";
import { buildDetailedRoadsAndOverpasses } from "./roads_detail.js";
import { TextureLab, createHighQualityAvatar, animateAvatar } from "./graphics.js";

export const WORLD_HALF = 1200; // 2,400m x 2,400m（面積 576万㎡ = v2.0比 119倍！）

export const CITY_SPOTS = [
  // 都心・駅前ネオン街
  { id: "home", name: "自宅マンション 101", x: -34, z: -26, color: "#f59e0b" },
  { id: "conbini", name: "24hコンビニ", x: 25, z: -26, color: "#22c55e" },
  { id: "cafe", name: "駅前カフェ LUMINA", x: -11, z: -29, color: "#ec4899" },
  { id: "ramen", name: "麺屋 暁", x: 24, z: 22, color: "#ef4444" },
  { id: "apparel", name: "STYLE LAB", x: -27, z: 23, color: "#a855f7" },
  { id: "furniture", name: "MODERN HOME", x: 52, z: -22, color: "#14b8a6" },
  { id: "dealer", name: "NEO MOTORS", x: 52, z: 26, color: "#38bdf8" },
  { id: "realty", name: "不動産オフィス", x: -50, z: -25, color: "#eab308" },
  { id: "delivery", name: "配達ステーション", x: -12, z: 14, color: "#fb923c" },
  { id: "taxi", name: "タクシー乗り場", x: 12, z: -12, color: "#facc15" },
  // 立体首都高・超広域ランドマーク
  { id: "skyway_ic", name: "首都高 東IC入口", x: 245, z: -20, color: "#38bdf8" },
  { id: "mall", name: "東・MEGA CORON MALL", x: 520, z: -36, color: "#06b6d4" },
  { id: "diner", name: "24hファミレス SKY DINER", x: 520, z: 36, color: "#f97316" },
  { id: "bay_bridge", name: "南・レインボー大橋", x: 0, z: 610, color: "#f472b6" },
  { id: "ferris", name: "臨海副都心・大観覧車", x: 85, z: 910, color: "#c084fc" },
  { id: "suburb", name: "西・広大な住宅街＆大公園", x: -560, z: -24, color: "#4ade80" },
  { id: "station_central", name: "🚆 コロン中央駅ビル", x: 46, z: -172, color: "#38bdf8" },
  { id: "overpass_1", name: "🚶 都心大通り歩道橋", x: 52, z: -12, color: "#93c5fd" },
  { id: "arcade", name: "🕹️ NEON ARCADE", x: 56, z: 38, color: "#f472b6" },
  { id: "denki", name: "💻 CORON DENKI", x: -56, z: 38, color: "#60a5fa" },
  { id: "sushi", name: "🍣 駅前・港寿司 龍", x: -28, z: -145, color: "#f59e0b" },
  { id: "gas", name: "⛽ 24hガソリンスタンド", x: 135, z: -10, color: "#ef4444" },
  { id: "harbor", name: "⚓ 港・コンテナ埠頭＆市場", x: 255, z: 425, color: "#0ea5e9" },
  { id: "beach", name: "🏖️ 浜辺・サンセットビーチ", x: -268, z: 452, color: "#fbbf24" },
  { id: "crossing_rural", name: "🚧 稲穂踏切＆無人駅", x: -820, z: -186, color: "#facc15" },
  { id: "shrine", name: "⛩️ 田んぼ＆稲穂神社", x: -680, z: -392, color: "#dc2626" },
  { id: "michinoeki", name: "🌾 道の駅 みのり直売所", x: -592, z: -504, color: "#84cc16" },
  { id: "night_pa", name: "北・標高24m 夜景展望PA", x: 0, z: -985, color: "#f43f5e" },
];

export class CityWorld {
  constructor(gfx, sound) {
    this.gfx = gfx;
    this.scene = gfx.scene;
    this.sound = sound;

    this.colliders = []; // { minX, maxX, minZ, maxZ, minY, maxY, tag }
    this.interactables = [];
    this.furnitureMeshes = new Map();
    this.npcs = [];
    this.aiCars = [];
    this.trafficSignals = [];
    this.beaconGroup = null;
    this.ferrisWheel = null;

    this.doorOpen = false;
    this.wasNearConbini = false;
    this.signalTimer = 0;
    this.signalPhase = 0;

    this.buildGroundAndRoadNetwork();
    this.buildElevatedSkyway();
    this.buildSignalsAndStreetLamps();
    this.buildApartment();
    this.buildConbini();
    this.buildCafe();
    this.buildRamenShop();
    this.buildApparelShop();
    this.buildFurnitureShop();
    this.buildCarDealer();
    this.buildRealtyOffice();
    this.buildCoreMetropolisSkyline();
    this.buildEastMegaRoadside();
    this.buildSouthBayBridgeAndFerrisWheel();
    this.buildWestVastSuburbs();
    this.buildNorthHighlandNightPA();
    this.buildJobHubsAndVending();
    this.buildNPCs();
    this.buildAICars();
    this.buildDestinationBeacon();
    this.roadsDetail = buildDetailedRoadsAndOverpasses(this, gfx);
    this.railway = buildRailwaySystem(this, gfx, sound);
    this.biomesExtra = buildJapaneseBiomesAndExtraShops(this, gfx);
    this.denseCity = populateDenseCity(this, gfx);
  }

  addBox(w, h, d, x, y, z, color, opts = {}) {
    const matOpts = {
      color,
      roughness: opts.roughness ?? 0.78,
      metalness: opts.metalness ?? 0.08,
      transparent: Boolean(opts.transparent),
      opacity: opts.opacity ?? 1,
    };
    if (opts.map) matOpts.map = opts.map;
    if (opts.roughnessMap) matOpts.roughnessMap = opts.roughnessMap;
    if (opts.bumpMap) { matOpts.bumpMap = opts.bumpMap; matOpts.bumpScale = opts.bumpScale ?? 0.08; }
    if (opts.emissive) {
      matOpts.emissive = new THREE.Color(opts.emissive);
      matOpts.emissiveIntensity = opts.emissiveIntensity ?? 1.2;
    }
    if (opts.emissiveMap) {
      matOpts.emissive = new THREE.Color("#ffffff");
      matOpts.emissiveMap = opts.emissiveMap;
      matOpts.emissiveIntensity = opts.emissiveIntensity ?? 0;
    }
    const mat = new THREE.MeshStandardMaterial(matOpts);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    if (opts.rotX) mesh.rotation.x = opts.rotX;
    if (opts.rotY) mesh.rotation.y = opts.rotY;
    if (opts.rotZ) mesh.rotation.z = opts.rotZ;
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = opts.receiveShadow !== false;
    this.scene.add(mesh);

    if (opts.collide) {
      this.colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        minY: opts.minY ?? (y - h / 2),
        maxY: opts.maxY ?? (y + h / 2),
        tag: opts.tag || null,
      });
    }
    if (opts.cameraObstacle !== false && (opts.collide || opts.cameraObstacle === true)) {
      this.gfx.registerObstacle(mesh);
    }
    if (opts.nightEmissive || opts.emissiveMap) {
      if (opts.nightEmissive) mat.emissive = new THREE.Color(opts.nightEmissive);
      this.gfx.nightEmissives.push({
        mat,
        maxIntensity: opts.nightIntensity ?? 1.65,
        alwaysOn: Boolean(opts.alwaysOn),
      });
    }
    if (opts.isRoad) this.gfx.roadMaterials.push(mat);
    return mesh;
  }

  addSignBoard(w, h, x, y, z, rotY, title, sub, bg, fg, accent) {
    const tex = TextureLab.shopSign(title, sub, bg, fg, accent);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: tex,
      emissiveIntensity: 1.0,
      roughness: 0.25,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.22), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    this.scene.add(mesh);
    this.gfx.nightEmissives.push({ mat, maxIntensity: 1.65, alwaysOn: true });
    return mesh;
  }

  addInstancedBoxes(items, mat, opts = {}) {
    if (!items.length) return null;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const inst = new THREE.InstancedMesh(geo, mat, items.length);
    inst.castShadow = opts.castShadow !== false;
    inst.receiveShadow = opts.receiveShadow !== false;
    const dummy = new THREE.Object3D();
    items.forEach((it, idx) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.scale.set(it.w, it.h, it.d);
      dummy.rotation.set(it.rotX || 0, it.rotY || 0, it.rotZ || 0);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      if (it.color && inst.setColorAt) inst.setColorAt(idx, new THREE.Color(it.color));
      if (opts.collide) {
        this.colliders.push({
          minX: it.x - it.w / 2,
          maxX: it.x + it.w / 2,
          minZ: it.z - it.d / 2,
          maxZ: it.z + it.d / 2,
          minY: opts.minY ?? (it.y - it.h / 2),
          maxY: opts.maxY ?? (it.y + it.h / 2),
        });
      }
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.scene.add(inst);
    return inst;
  }

  // ==========================================
  // 地形・立体高架・大橋・高台PAの高さ判定エンジン
  // ==========================================
  getGroundHeight(x, z, curY = 0) {
    let h = 0;

    // 1. 北・標高24m 夜景展望PA＆山手スロープ（x: -95..95）
    if (Math.abs(x) <= 95 && z <= -740) {
      if (z >= -920) h = Math.max(h, ((-740 - z) / 180) * 24);
      else h = Math.max(h, 24);
    }

    // 2. 南・東京湾レインボーブリッジ（x: -12..12, z: 460..760）
    if (Math.abs(x) <= 12 && z >= 460 && z <= 760) {
      if (z < 540) h = Math.max(h, ((z - 460) / 80) * 14);
      else if (z <= 680) h = Math.max(h, 14);
      else h = Math.max(h, ((760 - z) / 80) * 14);
    }

    // 3. 首都高スカイウェイ・4つの直結ICスロープ（y: 0 -> 11）
    if (z >= -26 && z <= -14 && x >= 240 && x <= 355) {
      h = Math.max(h, ((x - 240) / 115) * 11);
    }
    if (z >= 14 && z <= 26 && x <= -240 && x >= -355) {
      h = Math.max(h, ((-240 - x) / 115) * 11);
    }
    if (x >= 14 && x <= 26 && z >= 240 && z <= 355) {
      h = Math.max(h, ((z - 240) / 115) * 11);
    }
    if (x >= -26 && x <= -14 && z <= -240 && z >= -355) {
      h = Math.max(h, ((-240 - z) / 115) * 11);
    }

    // 4. 首都高スカイウェイ本線ループ（地上11m、高架上にいるときのみ乗る）
    if (curY >= 6.5) {
      const onEW = Math.abs(x) <= 369 && Math.abs(Math.abs(z) - 360) <= 9.5;
      const onNS = Math.abs(z) <= 369 && Math.abs(Math.abs(x) - 360) <= 9.5;
      if (onEW || onNS) h = Math.max(h, 11);
    }

    if (this.roadsDetail) h = Math.max(h, this.roadsDetail.getGroundHeight(x, z, curY));
    if (this.railway) h = Math.max(h, this.railway.getGroundHeight(x, z, curY));
    return h;
  }

  // ==========================================
  // 1. 2.4km四方 地面＆幹線道路（PBR凹凸＋水たまり反射）
  // ==========================================
  buildGroundAndRoadNetwork() {
    // 2,500m四方ベース大地
    this.addBox(2500, 0.8, 2500, 0, -0.4, 0, "#38463c", { castShadow: false, cameraObstacle: false });
    // 都心アスファルト＆コンクリ基盤
    this.addBox(520, 0.04, 520, 0, 0.01, 0, "#3b424c", { castShadow: false, cameraObstacle: false });

    // 外周境界ガード（±1185m）
    this.addBox(2380, 4, 2, 0, 2, -1185, "#1e293b", { collide: true, cameraObstacle: false });
    this.addBox(2380, 4, 2, 0, 2, 1185, "#1e293b", { collide: true, cameraObstacle: false });
    this.addBox(2, 4, 2380, -1185, 2, 0, "#1e293b", { collide: true, cameraObstacle: false });
    this.addBox(2, 4, 2380, 1185, 2, 0, "#1e293b", { collide: true, cameraObstacle: false });

    // PBR水たまりアスファルト幹線道路
    const pbrEW = TextureLab.asphaltPBR(160, 2);
    const pbrNS = TextureLab.asphaltPBR(2, 160);
    // 東西メイン国道（全長 2,340m × 幅16m）
    this.addBox(2340, 0.06, 16, 0, 0.03, 0, "#ffffff", { ...pbrEW, isRoad: true, castShadow: false, cameraObstacle: false });
    // 南北メイン国道（北側 -745..465、南側島 755..1160）
    this.addBox(16, 0.06, 1210, 0, 0.032, -140, "#ffffff", { ...pbrNS, isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(16, 0.06, 420, 0, 0.032, 960, "#ffffff", { ...pbrNS, isRoad: true, castShadow: false, cameraObstacle: false });

    // 第1環状（±82m）・第2環状国道（±240m）・外周湾岸＆山手バイパス（±780m）
    const pbrLoopH = TextureLab.asphaltPBR(48, 2);
    const pbrLoopV = TextureLab.asphaltPBR(2, 48);
    for (const r of [82, 240]) {
      const len = r * 2 + 16;
      this.addBox(len, 0.055, 13, 0, 0.028, -r, "#ffffff", { ...pbrLoopH, isRoad: true, castShadow: false, cameraObstacle: false });
      this.addBox(len, 0.055, 13, 0, 0.028, r, "#ffffff", { ...pbrLoopH, isRoad: true, castShadow: false, cameraObstacle: false });
      this.addBox(13, 0.055, len, -r, 0.029, 0, "#ffffff", { ...pbrLoopV, isRoad: true, castShadow: false, cameraObstacle: false });
      this.addBox(13, 0.055, len, r, 0.029, 0, "#ffffff", { ...pbrLoopV, isRoad: true, castShadow: false, cameraObstacle: false });
    }
    // 広域幹線（x = ±560）
    this.addBox(15, 0.055, 960, -560, 0.028, -80, "#ffffff", { ...pbrLoopV, isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(15, 0.055, 960, 560, 0.028, -80, "#ffffff", { ...pbrLoopV, isRoad: true, castShadow: false, cameraObstacle: false });

    // 中心部のタイル歩道
    const swH = TextureLab.sidewalk(42, 1);
    const swV = TextureLab.sidewalk(1, 42);
    this.addBox(300, 0.14, 3.2, 0, 0.07, -9.6, "#ffffff", { map: swH, castShadow: false, cameraObstacle: false });
    this.addBox(300, 0.14, 3.2, 0, 0.07, 9.6, "#ffffff", { map: swH, castShadow: false, cameraObstacle: false });
    this.addBox(3.2, 0.14, 300, -9.6, 0.071, 0, "#ffffff", { map: swV, castShadow: false, cameraObstacle: false });
    this.addBox(3.2, 0.14, 300, 9.6, 0.071, 0, "#ffffff", { map: swV, castShadow: false, cameraObstacle: false });

    // 中央白線（InstancedMesh）
    const dashes = [];
    for (let v = -1100; v <= 1100; v += 14) {
      if (Math.abs(v) < 15) continue;
      dashes.push({ x: v, y: 0.05, z: 0, w: 5.5, h: 0.04, d: 0.25 });
      if (v > -730 && v < 450) dashes.push({ x: 0, y: 0.05, z: v, w: 0.25, h: 0.04, d: 5.5 });
    }
    this.addInstancedBoxes(dashes, new THREE.MeshBasicMaterial({ color: "#f1f5f9" }), { castShadow: false });
  }

  // ==========================================
  // 2. 立体・首都高スカイウェイ（地上11m・1周 2.88km・4箇所ICスロープ）
  // ==========================================
  buildElevatedSkyway() {
    const skyPBR = TextureLab.asphaltPBR(60, 2);
    const deckY = 11.0;

    // 4辺の高架本線（x = ±360, z = ±360、幅17m）
    this.addBox(737, 0.7, 17, 0, deckY - 0.35, -360, "#ffffff", { ...skyPBR, isRoad: true, cameraObstacle: false });
    this.addBox(737, 0.7, 17, 0, deckY - 0.35, 360, "#ffffff", { ...skyPBR, isRoad: true, cameraObstacle: false });
    this.addBox(17, 0.7, 737, -360, deckY - 0.35, 0, "#ffffff", { ...skyPBR, isRoad: true, cameraObstacle: false });
    this.addBox(17, 0.7, 737, 360, deckY - 0.35, 0, "#ffffff", { ...skyPBR, isRoad: true, cameraObstacle: false });

    // 高架の左右ネオンガイド＆コンクリ壁（高さ11m〜12.4mのみ衝突判定）
    const neonRailMat = new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#38bdf8", emissiveIntensity: 1.9 });
    this.gfx.nightEmissives.push({ mat: neonRailMat, maxIntensity: 2.2, alwaysOn: true });
    const rails = [
      { x: 0, y: deckY + 0.6, z: -368.3, w: 737, h: 1.1, d: 0.5 },
      { x: 0, y: deckY + 0.6, z: 368.3, w: 737, h: 1.1, d: 0.5 },
      { x: -368.3, y: deckY + 0.6, z: 0, w: 0.5, h: 1.1, d: 737 },
      { x: 368.3, y: deckY + 0.6, z: 0, w: 0.5, h: 1.1, d: 737 },
    ];
    this.addInstancedBoxes(rails, new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.6 }), { collide: true, minY: deckY - 0.2, maxY: deckY + 2.5 });
    const strips = [
      { x: 0, y: deckY + 1.2, z: -368.3, w: 737, h: 0.16, d: 0.2 },
      { x: 0, y: deckY + 1.2, z: 368.3, w: 737, h: 0.16, d: 0.2 },
      { x: -368.3, y: deckY + 1.2, z: 0, w: 0.2, h: 0.16, d: 737 },
      { x: 368.3, y: deckY + 1.2, z: 0, w: 0.2, h: 0.16, d: 737 },
    ];
    this.addInstancedBoxes(strips, neonRailMat, { castShadow: false });

    // 高架を支える巨大橋脚（地上 0..11m、InstancedMesh）
    const pillars = [];
    for (let v = -360; v <= 360; v += 45) {
      if (Math.abs(v) < 28) continue; // 幹線道路を塞がない
      pillars.push({ x: v, y: 5.3, z: -360, w: 2.6, h: 10.6, d: 2.6 });
      pillars.push({ x: v, y: 5.3, z: 360, w: 2.6, h: 10.6, d: 2.6 });
      pillars.push({ x: -360, y: 5.3, z: v, w: 2.6, h: 10.6, d: 2.6 });
      pillars.push({ x: 360, y: 5.3, z: v, w: 2.6, h: 10.6, d: 2.6 });
    }
    this.addInstancedBoxes(pillars, new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.85 }), { collide: true, minY: 0, maxY: 10.2 });

    // 4つの直結ICスロープ（長さ115m・滑らかに0m→11mへ登れる）
    const slopeLen = Math.hypot(115, 11);
    const slopeAng = Math.atan2(11, 115);
    const rampPBR = TextureLab.asphaltPBR(14, 1);
    // 東IC (x: 240->355, z: -20)
    this.addBox(slopeLen, 0.6, 11, 297.5, 5.2, -20, "#ffffff", { ...rampPBR, rotZ: slopeAng, isRoad: true, cameraObstacle: false });
    this.addSignBoard(9, 2.2, 240, 5.2, -20, -Math.PI / 2, "首都高 東IC", "SKYWAY ENTRANCE ↑", "#065f46", "#ffffff", "#34d399");
    // 西IC (x: -240->-355, z: +20)
    this.addBox(slopeLen, 0.6, 11, -297.5, 5.2, 20, "#ffffff", { ...rampPBR, rotZ: -slopeAng, isRoad: true, cameraObstacle: false });
    this.addSignBoard(9, 2.2, -240, 5.2, 20, Math.PI / 2, "首都高 西IC", "SKYWAY ENTRANCE ↑", "#065f46", "#ffffff", "#34d399");
    // 南IC (z: 240->355, x: +20)
    this.addBox(11, 0.6, slopeLen, 20, 5.2, 297.5, "#ffffff", { ...rampPBR, rotX: -slopeAng, isRoad: true, cameraObstacle: false });
    this.addSignBoard(9, 2.2, 20, 5.2, 240, Math.PI, "首都高 南IC", "SKYWAY ENTRANCE ↑", "#065f46", "#ffffff", "#34d399");
    // 北IC (z: -240->-355, x: -20)
    this.addBox(11, 0.6, slopeLen, -20, 5.2, -297.5, "#ffffff", { ...rampPBR, rotX: slopeAng, isRoad: true, cameraObstacle: false });
    this.addSignBoard(9, 2.2, -20, 5.2, -240, 0, "首都高 北IC", "SKYWAY ENTRANCE ↑", "#065f46", "#ffffff", "#34d399");
  }

  // ==========================================
  // 3. 信号機 & 広域LED街灯
  // ==========================================
  buildSignalsAndStreetLamps() {
    const corners = [
      { x: -9.5, z: -9.5, axis: "ew" },
      { x: 9.5, z: 9.5, axis: "ew" },
      { x: 9.5, z: -9.5, axis: "ns" },
      { x: -9.5, z: 9.5, axis: "ns" },
    ];
    for (const c of corners) {
      this.addBox(0.24, 6.2, 0.24, c.x, 3.1, c.z, "#64748b", { collide: true, cameraObstacle: false });
      const box = this.addBox(1.5, 0.55, 0.35, c.x, 5.6, c.z, "#1e293b", { cameraObstacle: false });
      if (c.axis === "ns") box.rotation.y = Math.PI / 2;

      const matG = new THREE.MeshBasicMaterial({ color: "#22c55e" });
      const matY = new THREE.MeshBasicMaterial({ color: "#451a03" });
      const matR = new THREE.MeshBasicMaterial({ color: "#450a0a" });
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), matG);
      const y = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), matY);
      const r = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), matR);
      if (c.axis === "ew") {
        g.position.set(c.x - 0.42, 5.6, c.z + (c.z < 0 ? 0.2 : -0.2));
        y.position.set(c.x, 5.6, c.z + (c.z < 0 ? 0.2 : -0.2));
        r.position.set(c.x + 0.42, 5.6, c.z + (c.z < 0 ? 0.2 : -0.2));
      } else {
        g.position.set(c.x + (c.x < 0 ? 0.2 : -0.2), 5.6, c.z - 0.42);
        y.position.set(c.x + (c.x < 0 ? 0.2 : -0.2), 5.6, c.z);
        r.position.set(c.x + (c.x < 0 ? 0.2 : -0.2), 5.6, c.z + 0.42);
      }
      this.scene.add(g, y, r);
      this.trafficSignals.push({ axis: c.axis, matG, matY, matR });
    }

    // 広域LED街灯（Bloomで美しく光る）
    const poles = [];
    const bulbs = [];
    for (let v = -960; v <= 960; v += 44) {
      if (Math.abs(v) < 18) continue;
      poles.push({ x: v, y: 3.6, z: -11.2, w: 0.22, h: 7.2, d: 0.22 });
      bulbs.push({ x: v, y: 7.1, z: -10.5, w: 0.85, h: 0.16, d: 0.35 });
      poles.push({ x: v, y: 3.6, z: 11.2, w: 0.22, h: 7.2, d: 0.22 });
      bulbs.push({ x: v, y: 7.1, z: 10.5, w: 0.85, h: 0.16, d: 0.35 });
      if (v > -720 && v < 440) {
        poles.push({ x: -11.2, y: 3.6, z: v, w: 0.22, h: 7.2, d: 0.22 });
        bulbs.push({ x: -10.5, y: 7.1, z: v, w: 0.35, h: 0.16, d: 0.85 });
        poles.push({ x: 11.2, y: 3.6, z: v, w: 0.22, h: 7.2, d: 0.22 });
        bulbs.push({ x: 10.5, y: 7.1, z: v, w: 0.35, h: 0.16, d: 0.85 });
      }
    }
    this.addInstancedBoxes(poles, new THREE.MeshStandardMaterial({ color: "#475569", metalness: 0.5, roughness: 0.45 }), { castShadow: false });
    const bulbMat = new THREE.MeshStandardMaterial({ color: "#fffbeb", emissive: "#fde68a", emissiveIntensity: 0 });
    this.gfx.nightEmissives.push({ mat: bulbMat, maxIntensity: 2.8, alwaysOn: false });
    this.addInstancedBoxes(bulbs, bulbMat, { castShadow: false });

    const keyLights = [[-30, 7, -11], [24, 7, -11], [-24, 7, 11], [24, 7, 11], [520, 9, -8], [0, 32, -985], [0, 22, 610]];
    for (const [lx, ly, lz] of keyLights) {
      const pt = new THREE.PointLight("#ffe8b6", 0, 44);
      pt.position.set(lx, ly, lz);
      pt.userData.baseIntensity = 3.2;
      this.scene.add(pt);
      this.gfx.nightLights.push(pt);
    }
  }

  // ==========================================
  // 4〜10. 都心（自宅マンション＆7店舗・既存座標と完全互換）
  // ==========================================
  buildApartment() {
    const wood = TextureLab.woodFloor(4, 4);
    this.addBox(10.2, 0.16, 10.2, -34, 0.08, -26, "#ffffff", { map: wood, castShadow: false, cameraObstacle: false });
    this.addBox(10.6, 0.3, 10.6, -34, 3.55, -26, "#e2e8f0", { cameraObstacle: true });
    const upperTex = TextureLab.buildingFacade("modern", 4, 7);
    this.addBox(10.4, 20, 10.4, -34, 13.7, -26, "#ffffff", { ...upperTex, nightIntensity: 1.3 });

    this.addBox(10.2, 3.4, 0.28, -34, 1.8, -31, "#f1f5f9", { collide: true });
    this.addBox(0.28, 3.4, 10.2, -39, 1.8, -26, "#f1f5f9", { collide: true });
    this.addBox(0.28, 3.4, 10.2, -29, 1.8, -26, "#f1f5f9", { collide: true });
    this.addBox(4.3, 3.4, 0.28, -36.85, 1.8, -21, "#e2e8f0", { collide: true });
    this.addBox(4.3, 3.4, 0.28, -31.15, 1.8, -21, "#e2e8f0", { collide: true });
    this.addBox(1.6, 1.0, 0.28, -34, 3.0, -21, "#e2e8f0", { cameraObstacle: true });
    this.addBox(2.8, 1.8, 0.32, -31.2, 1.85, -21, "#bae6fd", { transparent: true, opacity: 0.35, castShadow: false, cameraObstacle: false });
    this.addSignBoard(3.8, 0.75, -36.6, 3.1, -20.8, 0, "RESIDENCE CORON", "MY ROOM 101", "#1e293b", "#ffffff", "#38bdf8");

    this.aptDoorPivot = new THREE.Group();
    this.aptDoorPivot.position.set(-34.7, 0, -21);
    const doorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 2.35, 0.14),
      new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.35, metalness: 0.35 })
    );
    doorMesh.position.set(0.7, 1.25, 0);
    this.aptDoorPivot.add(doorMesh);
    this.scene.add(this.aptDoorPivot);
    this.colliders.push({ minX: -34.75, maxX: -33.25, minZ: -21.2, maxZ: -20.8, minY: 0, maxY: 3.5, tag: "aptDoor" });
    this.interactables.push({ id: "apt_door", label: "玄関ドアを開ける", x: -34, z: -21, radius: 2.5 });

    this.roomLight = new THREE.PointLight("#fff1d6", 1.8, 15);
    this.roomLight.position.set(-34, 3.1, -26);
    this.scene.add(this.roomLight);
    this.roomCeilingLamp = this.addBox(1.1, 0.1, 1.1, -34, 3.35, -26, "#ffffff", {
      emissive: "#fff4d9", emissiveIntensity: 1.4, castShadow: false, cameraObstacle: false,
    });
    this.interactables.push({ id: "room_light", label: "部屋の照明を切替", x: -32.6, z: -21.8, radius: 2.1 });
    this.addBox(1.5, 2.2, 0.65, -37.8, 1.15, -22.2, "#475569", { collide: true });
    this.interactables.push({ id: "room_closet", label: "クローゼットで着替える", x: -37.2, z: -23.0, radius: 2.2 });
    this.addBox(0.85, 1.85, 0.85, -29.8, 1.0, -22.5, "#e2e8f0", { collide: true });
    this.interactables.push({ id: "room_bed", label: "ベッドで休む・座る", x: -36.6, z: -29.2, radius: 2.3 });
    this.interactables.push({ id: "room_pc", label: "PCデスク（株・物件・設定）", x: -30.8, z: -28.8, radius: 2.3 });
    this.interactables.push({ id: "room_decorate", label: "部屋を模様替えする", x: -33.8, z: -27.5, radius: 2.3 });
  }

  buildFurnitureMesh(type) {
    const g = new THREE.Group();
    if (type === "bed") {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.45, 2.25), new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.7 }));
      base.position.y = 0.28;
      const mat = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.24, 2.12), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.85 }));
      mat.position.y = 0.6;
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.14, 1.2), new THREE.MeshStandardMaterial({ color: "#38bdf8", roughness: 0.8 }));
      blanket.position.set(0, 0.7, 0.4);
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 0.4), new THREE.MeshStandardMaterial({ color: "#cbd5e1" }));
      pillow.position.set(0, 0.76, -0.75);
      g.add(base, mat, blanket, pillow);
    } else if (type === "table") {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.9), new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.5 }));
      leg.position.y = 0.22;
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.0), new THREE.MeshStandardMaterial({ color: "#93c5fd", transparent: true, opacity: 0.55, roughness: 0.08, metalness: 0.2 }));
      top.position.y = 0.46;
      g.add(leg, top);
    } else if (type === "desk") {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.78), new THREE.MeshStandardMaterial({ color: "#1e293b" }));
      top.position.y = 0.76;
      const mon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.06), new THREE.MeshStandardMaterial({ color: "#0f172a", emissive: "#38bdf8", emissiveIntensity: 1.5 }));
      mon.position.set(0, 1.15, -0.2);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.68), new THREE.MeshStandardMaterial({ color: "#475569" }));
      legL.position.set(-0.66, 0.37, 0);
      const legR = legL.clone(); legR.position.x = 0.66;
      g.add(top, mon, legL, legR);
    } else if (type === "sofa") {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.46, 0.9), new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.85 }));
      seat.position.y = 0.28;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.56, 0.22), new THREE.MeshStandardMaterial({ color: "#334155" }));
      back.position.set(0, 0.7, -0.34);
      g.add(seat, back);
    } else if (type === "neon_lamp") {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.16, 1.65, 10), new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.6 }));
      pole.position.y = 0.85;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 10, 20), new THREE.MeshStandardMaterial({ color: "#f472b6", emissive: "#f472b6", emissiveIntensity: 2.5 }));
      ring.position.y = 1.65;
      g.add(pole, ring);
    } else if (type === "tv") {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 0.52), new THREE.MeshStandardMaterial({ color: "#27272a" }));
      rack.position.y = 0.25;
      const scr = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.82, 0.07), new THREE.MeshStandardMaterial({ color: "#111827", emissive: "#60a5fa", emissiveIntensity: 1.2 }));
      scr.position.set(0, 0.95, 0);
      g.add(rack, scr);
    } else {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.45, 10), new THREE.MeshStandardMaterial({ color: "#d6d3d1" }));
      pot.position.y = 0.25;
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48), new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.75 }));
      leaf.position.y = 0.88;
      g.add(pot, leaf);
    }
    return g;
  }

  applyFurnitureLayout(list) {
    const keepIds = new Set();
    for (const f of list || []) {
      keepIds.add(f.id);
      let mesh = this.furnitureMeshes.get(f.id);
      if (!mesh) {
        mesh = this.buildFurnitureMesh(f.type || "plant");
        this.scene.add(mesh);
        this.furnitureMeshes.set(f.id, mesh);
      }
      mesh.position.set(f.x, 0.16, f.z);
      mesh.rotation.y = f.rotY || 0;
      if (f.type === "bed") { const it = this.interactables.find((i) => i.id === "room_bed"); if (it) { it.x = f.x + 0.6; it.z = f.z; } }
      else if (f.type === "desk") { const it = this.interactables.find((i) => i.id === "room_pc"); if (it) { it.x = f.x; it.z = f.z + 0.8; } }
      else if (f.type === "table") { const it = this.interactables.find((i) => i.id === "room_decorate"); if (it) { it.x = f.x; it.z = f.z; } }
    }
    for (const [id, mesh] of this.furnitureMeshes.entries()) {
      if (!keepIds.has(id)) { this.scene.remove(mesh); this.furnitureMeshes.delete(id); }
    }
  }

  setRoomLight(on) {
    this.roomLight.intensity = on ? 1.8 : 0;
    this.roomCeilingLamp.material.emissiveIntensity = on ? 1.4 : 0;
  }

  toggleApartmentDoor() {
    this.doorOpen = !this.doorOpen;
    this.aptDoorPivot.rotation.y = this.doorOpen ? -Math.PI * 0.48 : 0;
    const it = this.interactables.find((i) => i.id === "apt_door");
    if (it) it.label = this.doorOpen ? "玄関ドアを閉める" : "玄関ドアを開ける";
    this.sound.playDoor();
  }

  buildConbini() {
    this.addBox(22, 0.08, 12, 25, 0.04, -14, "#3b424d", { isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(16, 0.14, 12, 25, 0.07, -26, "#e2e8f0", { castShadow: false, cameraObstacle: false });
    this.addBox(16.6, 0.4, 12.6, 25, 3.8, -26, "#f8fafc", { cameraObstacle: true });
    this.addSignBoard(14, 1.0, 25, 3.6, -19.6, 0, "CORON MART 24h", "FOOD • COFFEE • ATM • PART-TIME", "#0f172a", "#ffffff", "#22c55e");

    this.addBox(16, 3.7, 0.28, 25, 1.9, -32, "#e2e8f0", { collide: true });
    this.addBox(0.28, 3.7, 12, 17, 1.9, -26, "#e2e8f0", { collide: true });
    this.addBox(0.28, 3.7, 12, 33, 1.9, -26, "#e2e8f0", { collide: true });
    this.addBox(6.2, 3.7, 0.2, 20.1, 1.9, -20, "#bae6fd", { collide: true, transparent: true, opacity: 0.38, roughness: 0.1 });
    this.addBox(6.2, 3.7, 0.2, 29.9, 1.9, -20, "#bae6fd", { collide: true, transparent: true, opacity: 0.38, roughness: 0.1 });
    this.conbiniDoorL = this.addBox(1.8, 2.6, 0.1, 24.1, 1.35, -20, "#e0f2fe", { transparent: true, opacity: 0.5, cameraObstacle: false });
    this.conbiniDoorR = this.addBox(1.8, 2.6, 0.1, 25.9, 1.35, -20, "#e0f2fe", { transparent: true, opacity: 0.5, cameraObstacle: false });

    const cLight = new THREE.PointLight("#f0f9ff", 1.8, 20);
    cLight.position.set(25, 3.3, -26);
    this.scene.add(cLight);
    this.addBox(4.8, 1.4, 0.8, 21.2, 0.78, -25.2, "#cbd5e1", { collide: true });
    this.addBox(4.8, 1.4, 0.8, 28.8, 0.78, -25.2, "#cbd5e1", { collide: true });
    this.addBox(1.0, 1.65, 0.8, 18.2, 0.9, -21.6, "#1d4ed8", { collide: true, nightEmissive: "#3b82f6", nightIntensity: 1.5, alwaysOn: true });
    this.addBox(6.0, 1.05, 0.9, 25, 0.6, -29.8, "#94a3b8", { collide: true });
    const clerk = createHighQualityAvatar({ hairColor: "#111827", topColor: "#16a34a", bottomColor: "#1f2937" });
    clerk.position.set(25, 0.14, -30.8);
    this.scene.add(clerk);

    this.interactables.push({ id: "conbini_shop", label: "コンビニで買い物する", x: 25, z: -28.4, radius: 2.9 });
    this.interactables.push({ id: "conbini_work", label: "コンビニでバイトする", x: 28.2, z: -28.8, radius: 2.6 });
    this.interactables.push({ id: "atm_machine", label: "ATM（銀行入出金・送金）", x: 18.8, z: -22.2, radius: 2.2 });
  }

  buildCafe() {
    this.addBox(12, 4.4, 11, -15, 2.2, -28, "#292524", { collide: true });
    this.addBox(12.4, 0.3, 11.4, -15, 4.5, -28, "#1c1917");
    this.addBox(10.5, 2.8, 0.2, -15, 1.8, -22.4, "#fef3c7", { nightEmissive: "#fde68a", nightIntensity: 1.6, alwaysOn: true, cameraObstacle: false });
    this.addSignBoard(8.2, 1.1, -15, 3.9, -22.3, 0, "CAFÉ LUMINA", "SPECIALTY COFFEE & SWEETS", "#1c1917", "#fef3c7", "#f472b6");
    this.addBox(1.4, 0.72, 1.4, -18, 0.36, -19.2, "#78350f", { collide: true, cameraObstacle: false });
    this.addBox(1.4, 0.72, 1.4, -12, 0.36, -19.2, "#78350f", { collide: true, cameraObstacle: false });
    this.interactables.push({ id: "cafe_shop", label: "CAFÉ LUMINAで注文する", x: -15, z: -21.2, radius: 2.8 });
    this.interactables.push({ id: "cafe_work", label: "バリスタのバイトをする", x: -11.2, z: -21.2, radius: 2.5 });
    this.interactables.push({ id: "cafe_seat", label: "カフェのテラス席に座る", x: -18, z: -18.2, radius: 2.1 });
  }

  buildRamenShop() {
    this.addBox(12, 4.2, 10, 24, 2.1, 22, "#3f2e26", { collide: true });
    this.addSignBoard(7.5, 1.1, 24, 3.6, 16.9, Math.PI, "麺屋 暁", "深夜営業・濃厚豚骨＆醤油", "#7f1d1d", "#fef2f2", "#fbbf24");
    this.addBox(0.5, 0.8, 0.5, 20, 2.3, 16.6, "#ef4444", { nightEmissive: "#f87171", nightIntensity: 2.4, alwaysOn: true, cameraObstacle: false });
    this.addBox(0.5, 0.8, 0.5, 28, 2.3, 16.6, "#ef4444", { nightEmissive: "#f87171", nightIntensity: 2.4, alwaysOn: true, cameraObstacle: false });
    this.interactables.push({ id: "ramen_shop", label: "麺屋 暁で食事する", x: 24, z: 15.6, radius: 3.0 });
  }

  buildApparelShop() {
    const f = TextureLab.buildingFacade("glass", 4, 3);
    this.addBox(14, 5.2, 11, -27, 2.6, 22, "#ffffff", { ...f, collide: true, nightIntensity: 1.4, roughness: 0.25, metalness: 0.4 });
    this.addSignBoard(9.2, 1.15, -27, 4.5, 16.4, Math.PI, "STYLE LAB", "FASHION & HAIR SALON", "#1e1b4b", "#ffffff", "#c084fc");
    this.interactables.push({ id: "apparel_shop", label: "STYLE LAB（服・髪型購入）", x: -27, z: 15.2, radius: 3.2 });
  }

  buildFurnitureShop() {
    const f = TextureLab.buildingFacade("modern", 5, 3);
    this.addBox(14, 5.0, 12, 52, 2.5, -22, "#ffffff", { ...f, collide: true, nightIntensity: 1.2 });
    this.addSignBoard(9.5, 1.15, 52, 4.3, -15.9, 0, "MODERN HOME", "INTERIOR & FURNITURE", "#134e4a", "#f0fdfa", "#2dd4bf");
    this.interactables.push({ id: "furniture_shop", label: "MODERN HOME（家具を買う）", x: 52, z: -14.6, radius: 3.2 });
  }

  buildCarDealer() {
    const f = TextureLab.buildingFacade("cyber", 5, 3);
    this.addBox(16, 5.6, 13, 52, 2.8, 25, "#ffffff", { ...f, collide: true, nightIntensity: 1.6, roughness: 0.2, metalness: 0.45 });
    this.addSignBoard(11.5, 1.25, 52, 5.0, 18.4, Math.PI, "NEO MOTORS", "CAR • BIKE • CUSTOM GARAGE", "#0c1528", "#ffffff", "#38bdf8");
    this.interactables.push({ id: "vehicle_dealer", label: "NEO MOTORS（車・バイク購入＆召喚）", x: 52, z: 17.0, radius: 3.6 });
  }

  buildRealtyOffice() {
    const f = TextureLab.buildingFacade("office", 5, 6);
    this.addBox(13, 14, 12, -52, 7.0, -25, "#ffffff", { ...f, collide: true, nightIntensity: 1.3 });
    this.addSignBoard(9.5, 1.1, -52, 3.8, -18.9, 0, "CORON REALTY", "不動産・店舗オーナー投資", "#1e293b", "#fef9c3", "#facc15");
    this.interactables.push({ id: "realty_office", label: "CORON REALTY（物件購入・家賃回収）", x: -52, z: -17.5, radius: 3.2 });
  }

  // ==========================================
  // 11. 超高層メトロポリス摩天楼群（最高118m級＋IBLガラス反射＋Bloomネオン）
  // ==========================================
  buildCoreMetropolisSkyline() {
    const towers = [
      [-22, -56, 18, 48, 16, "cyber", "#38bdf8"],
      [24, -56, 20, 64, 16, "glass", "#f472b6"],
      [56, -56, 18, 42, 16, "office", "#a78bfa"],
      [-56, -56, 16, 36, 16, "modern", "#34d399"],
      [24, 56, 20, 44, 16, "cyber", "#fb7185"],
      [56, 56, 18, 34, 16, "glass", "#38bdf8"],
      [-24, 56, 18, 32, 16, "office", "#fbbf24"],
      [118, -42, 22, 68, 22, "glass", "#38bdf8"],
      [118, 42, 22, 54, 22, "cyber", "#c084fc"],
      [-118, -42, 22, 50, 22, "office", "#60a5fa"],
      [-118, 42, 22, 42, 22, "modern", "#34d399"],
      // ランドマーク超高層ツインタワー（118m級）
      [-34, -124, 28, 118, 22, "cyber", "#38bdf8"],
      [56, -124, 26, 86, 22, "glass", "#f472b6"],
      [-56, -124, 26, 78, 22, "glass", "#a78bfa"],
      [155, -140, 28, 74, 24, "office", "#38bdf8"],
      [-155, -140, 28, 66, 24, "cyber", "#fb7185"],
      [160, 145, 28, 62, 24, "glass", "#38bdf8"],
      [-160, 145, 26, 52, 24, "office", "#facc15"],
    ];

    for (const [x, z, w, h, d, style, accent] of towers) {
      const f = TextureLab.buildingFacade(style, 6, Math.max(6, Math.floor(h / 4)));
      this.addBox(w, h, d, x, h / 2, z, "#ffffff", {
        ...f,
        collide: true,
        nightIntensity: 1.75,
        roughness: style === "glass" || style === "cyber" ? 0.16 : 0.62,
        metalness: style === "glass" || style === "cyber" ? 0.65 : 0.18,
      });
      // 屋上ネオンフレーム（Bloomで強烈に輝く）
      this.addBox(w + 0.35, 0.48, d + 0.35, x, h - 0.4, z, accent, {
        nightEmissive: accent, nightIntensity: 2.8, alwaysOn: true, castShadow: false, cameraObstacle: false,
      });
      // 垂直ネオンアクセントライン
      if (style === "cyber") {
        this.addBox(0.32, h * 0.85, 0.32, x + w / 2 + 0.1, h * 0.5, z + d / 2 + 0.1, accent, {
          nightEmissive: accent, nightIntensity: 2.5, alwaysOn: true, castShadow: false, cameraObstacle: false,
        });
      }
    }

    // 巨大LEDビジョン
    this.addSignBoard(18, 8.2, 24, 15, -47.6, 0, "CORON METROPOLIS", "2.4KM REALTIME OPEN WORLD", "#060a18", "#ffffff", "#38bdf8");
    this.addSignBoard(16, 7.2, -22, 14, -47.6, 0, "SKYWAY OPEN", "DRIVE • WORK • LIVE FREE", "#1a0a2e", "#fdf4ff", "#f472b6");
  }

  // ==========================================
  // 12. 【東エリア】メガロードサイド商業街＆臨海テストストレート
  // ==========================================
  buildEastMegaRoadside() {
    this.addBox(360, 0.06, 220, 620, 0.02, -110, "#323842", { isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(360, 0.06, 220, 620, 0.02, 110, "#323842", { isRoad: true, castShadow: false, cameraObstacle: false });

    const mallTex = TextureLab.buildingFacade("glass", 12, 4);
    this.addBox(96, 18, 48, 520, 9, -86, "#ffffff", { ...mallTex, collide: true, nightIntensity: 1.5, roughness: 0.2, metalness: 0.55 });
    this.addSignBoard(36, 3.8, 520, 15, -61.5, 0, "MEGA CORON MALL", "SHOPPING • CINEMA • ARCADE • FOOD", "#0b1224", "#ffffff", "#38bdf8");
    this.interactables.push({ id: "mall_shop", label: "MEGA CORON MALL（買い物）", x: 520, z: -57, radius: 5.5 });

    this.addBox(32, 6.2, 22, 520, 3.1, 58, "#f1f5f9", { collide: true });
    this.addBox(28, 3.0, 0.2, 520, 2.4, 46.8, "#fef3c7", { nightEmissive: "#fde68a", nightIntensity: 1.8, alwaysOn: true, cameraObstacle: false });
    this.addSignBoard(18, 2.2, 520, 5.8, 46.7, Math.PI, "SKY DINER 24h", "ドライブイン・ファミレス", "#7c2d12", "#fff7ed", "#fb923c");
    this.interactables.push({ id: "diner_shop", label: "SKY DINERで食事する", x: 520, z: 43, radius: 4.5 });

    const hcTex = TextureLab.buildingFacade("warehouse", 8, 2);
    this.addBox(86, 12, 46, 720, 6, -86, "#ffffff", { ...hcTex, collide: true, nightIntensity: 1.1 });
    this.addSignBoard(28, 3.0, 720, 10, -62.5, 0, "HOMEX MEGA", "大型ホームセンター＆インテリア", "#064e3b", "#ecfdf5", "#34d399");
    this.interactables.push({ id: "homex_shop", label: "HOMEX（家具を買う）", x: 720, z: -58, radius: 5.5 });

    // 東の工業・倉庫ストリート群（InstancedMesh）
    const whMat = new THREE.MeshStandardMaterial({ ...TextureLab.buildingFacade("warehouse", 5, 2), roughness: 0.72 });
    const whs = [];
    for (let x = 620; x <= 1040; x += 72) {
      whs.push({ x, y: 8, z: 165, w: 48, h: 16, d: 34 });
      whs.push({ x, y: 8, z: -260, w: 48, h: 16, d: 34 });
    }
    this.addInstancedBoxes(whs, whMat, { collide: true });
  }

  // ==========================================
  // 13. 【南エリア】幅180m東京湾・巨大レインボーブリッジ・臨海副都心＆回転する大観覧車
  // ==========================================
  buildSouthBayBridgeAndFerrisWheel() {
    // 広大な海（幅180m × 横2,400m、IBL水面反射）
    const seaMat = new THREE.MeshStandardMaterial({
      color: "#0c3c5c",
      roughness: 0.1,
      metalness: 0.78,
      envMapIntensity: 1.9,
      transparent: true,
      opacity: 0.92,
    });
    const sea = new THREE.Mesh(new THREE.BoxGeometry(2400, 0.15, 185), seaMat);
    sea.position.set(0, -0.05, 610);
    this.scene.add(sea);

    // 海への落下防止（橋 x=-12..12 以外）
    this.colliders.push({ minX: -1190, maxX: -324, minZ: 522, maxZ: 702, minY: 0, maxY: 20 });
    this.colliders.push({ minX: -316, maxX: -13, minZ: 522, maxZ: 702, minY: 0, maxY: 20 });
    this.colliders.push({ minX: -324, maxX: -316, minZ: 572, maxZ: 702, minY: 0, maxY: 20 });
    this.colliders.push({ minX: 13, maxX: 1190, minZ: 518, maxZ: 702, minY: 0, maxY: 20 });

    // 巨大レインボーブリッジ（z = 460..760、中央高さ14m、主塔高さ62m）
    const brPBR = TextureLab.asphaltPBR(2, 24);
    const upLen = Math.hypot(80, 14);
    const upAng = Math.atan2(14, 80);
    this.addBox(22, 0.8, upLen, 0, 6.6, 500, "#ffffff", { ...brPBR, rotX: -upAng, isRoad: true, cameraObstacle: false });
    this.addBox(22, 0.9, 142, 0, 13.6, 610, "#ffffff", { ...brPBR, isRoad: true, cameraObstacle: false });
    this.addBox(22, 0.8, upLen, 0, 6.6, 720, "#ffffff", { ...brPBR, rotX: upAng, isRoad: true, cameraObstacle: false });

    // 主塔2対（高さ62m）＋虹色ライトアップ主ケーブル
    const rainbowCols = ["#38bdf8", "#f472b6", "#a78bfa", "#34d399"];
    for (const tz of [555, 665]) {
      for (const sx of [-11.5, 11.5]) {
        this.addBox(2.8, 62, 2.8, sx, 31, tz, "#e2e8f0", { roughness: 0.3, metalness: 0.4, cameraObstacle: false });
      }
      this.addBox(24, 2.6, 2.6, 0, 56, tz, "#f1f5f9", { cameraObstacle: false });
      this.addBox(24, 0.5, 0.5, 0, 58, tz, "#38bdf8", { nightEmissive: "#38bdf8", nightIntensity: 2.8, alwaysOn: true, castShadow: false, cameraObstacle: false });
    }
    // 橋のサイドネオンライン
    for (const sx of [-11.2, 11.2]) {
      this.addBox(0.35, 0.45, 142, sx, 15.2, 610, "#f472b6", { nightEmissive: "#f472b6", nightIntensity: 2.6, alwaysOn: true, castShadow: false, cameraObstacle: false });
      this.addBox(0.5, 1.3, 142, sx, 14.4, 610, "#cbd5e1", { collide: true, minY: 13.5, maxY: 16.5, cameraObstacle: false });
    }

    // 対岸・臨海副都心＆回転する巨大観覧車（直径84m！）
    this.addBox(720, 0.14, 380, 0, 0.05, 950, "#414b57", { castShadow: false, cameraObstacle: false });
    const bayTowers = [
      [-140, 880, 32, 74, 26, "glass", "#38bdf8"],
      [-70, 960, 28, 58, 24, "cyber", "#f472b6"],
      [210, 920, 34, 82, 26, "glass", "#a78bfa"],
      [-240, 940, 30, 52, 24, "modern", "#34d399"],
    ];
    for (const [x, z, w, h, d, st, ac] of bayTowers) {
      const f = TextureLab.buildingFacade(st, 6, 10);
      this.addBox(w, h, d, x, h / 2, z, "#ffffff", { ...f, collide: true, nightIntensity: 1.6, roughness: 0.2, metalness: 0.6 });
      this.addBox(w + 0.3, 0.45, d + 0.3, x, h - 0.3, z, ac, { nightEmissive: ac, nightIntensity: 2.8, alwaysOn: true, castShadow: false, cameraObstacle: false });
    }

    // 巨大観覧車（x = 85, z = 930、中心高さ52m、半径40m）
    this.addBox(2.2, 54, 2.2, 72, 27, 930, "#cbd5e1", { rotZ: -0.25, cameraObstacle: false });
    this.addBox(2.2, 54, 2.2, 98, 27, 930, "#cbd5e1", { rotZ: 0.25, cameraObstacle: false });
    this.ferrisWheel = new THREE.Group();
    this.ferrisWheel.position.set(85, 52, 930);
    const rimMat = new THREE.MeshStandardMaterial({ color: "#f472b6", emissive: "#f472b6", emissiveIntensity: 2.2 });
    this.gfx.nightEmissives.push({ mat: rimMat, maxIntensity: 2.8, alwaysOn: true });
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(40, 0.9, 10, 48), rimMat);
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(26, 0.55, 8, 36), new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#38bdf8", emissiveIntensity: 2.0 }));
    this.ferrisWheel.add(outerRim, innerRim);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.45, 80, 0.45), new THREE.MeshStandardMaterial({ color: "#e2e8f0" }));
      spoke.rotation.z = a;
      this.ferrisWheel.add(spoke);
      const pod = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 3.6, 2.8),
        new THREE.MeshStandardMaterial({ color: rainbowCols[i % 4], emissive: rainbowCols[i % 4], emissiveIntensity: 1.8 })
      );
      pod.position.set(Math.cos(a) * 40, Math.sin(a) * 40, 0);
      this.ferrisWheel.add(pod);
    }
    this.scene.add(this.ferrisWheel);
    this.addSignBoard(22, 3.0, 85, 8, 895, Math.PI, "CORON BAY SKY WHEEL", "臨海副都心・大観覧車", "#1e1b4b", "#ffffff", "#f472b6");
  }

  // ==========================================
  // 14. 【西エリア】広大な住宅街（200棟超）・白樺団地・大公園（InstancedMesh超軽量）
  // ==========================================
  buildWestVastSuburbs() {
    const houseTex = TextureLab.buildingFacade("house", 3, 2);
    const wallMat = new THREE.MeshStandardMaterial({ ...houseTex, roughness: 0.85 });
    this.gfx.nightEmissives.push({ mat: wallMat, maxIntensity: 1.15, alwaysOn: false });
    const roofMat = new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.78 });

    const walls = [];
    const roofs = [];
    const tints = ["#e7e5e4", "#d6d3d1", "#dbeafe", "#fef3c7", "#e2e8f0"];
    for (let gx = -980; gx <= -150; gx += 46) {
      if (Math.abs(gx + 240) < 28 || Math.abs(gx + 360) < 28 || Math.abs(gx + 560) < 30) continue;
      for (let gz = -420; gz <= 420; gz += 44) {
        if (Math.abs(gz) < 28 || Math.abs(Math.abs(gz) - 240) < 26 || Math.abs(Math.abs(gz) - 360) < 26) continue;
        if (Math.hypot(gx + 560, gz + 24) < 52) continue; // 公園エリアを空ける
        const h = 5.6 + ((Math.abs(gx * gz) % 4) * 1.4);
        const w = 13 + (Math.abs(gx) % 4);
        const d = 11 + (Math.abs(gz) % 4);
        walls.push({ x: gx, y: h / 2, z: gz, w, h, d, color: tints[(Math.abs(gx + gz)) % tints.length] });
        roofs.push({ x: gx, y: h + 0.4, z: gz, w: w + 1, h: 0.8, d: d + 1 });
      }
    }
    this.addInstancedBoxes(walls, wallMat, { collide: true });
    this.addInstancedBoxes(roofs, roofMat);

    // 公園＆並木道（InstancedMesh）
    this.addBox(86, 0.14, 72, -560, 0.07, -48, "#4c7a50", { castShadow: false, cameraObstacle: false });
    this.addBox(3.0, 0.48, 0.75, -560, 0.26, -34, "#78350f", { collide: true, cameraObstacle: false });
    this.interactables.push({ id: "suburb_bench", label: "西大公園のベンチに座る", x: -560, z: -32.6, radius: 2.8 });

    const trunks = [];
    const crowns = [];
    for (let i = 0; i < 90; i++) {
      const tx = -595 + (i % 9) * 14 + (i % 2) * 3;
      const tz = -80 + Math.floor(i / 9) * 7;
      if (Math.hypot(tx + 560, tz + 34) < 12) continue;
      if (i % 3 !== 0) continue;
      trunks.push({ x: tx, y: 1.8, z: tz, w: 0.55, h: 3.6, d: 0.55 });
      crowns.push({ x: tx, y: 4.7, z: tz, w: 4.0, h: 3.6, d: 4.0 });
    }
    this.addInstancedBoxes(trunks, new THREE.MeshStandardMaterial({ color: "#5c4028" }));
    this.addInstancedBoxes(crowns, new THREE.MeshStandardMaterial({ color: "#2d6a4f" }));
  }

  // ==========================================
  // 15. 【北エリア】標高24mの山手スロープ＆夜景展望パーキングエリア(PA)
  // ==========================================
  buildNorthHighlandNightPA() {
    // 坂道（z: -740 -> -920, y: 0 -> 24）
    const hillLen = Math.hypot(180, 24);
    const hillAng = Math.atan2(24, 180);
    const hillPBR = TextureLab.asphaltPBR(3, 24);
    this.addBox(22, 1.0, hillLen, 0, 11.5, -830, "#ffffff", { ...hillPBR, rotX: hillAng, isRoad: true, cameraObstacle: false });
    // 坂道横の山肌法面
    this.addBox(170, 24, 190, 0, 11.5, -835, "#36473a", { rotX: hillAng, castShadow: false, cameraObstacle: false });

    // 高台PAプラトー（標高24m、幅190m × 奥行220m）
    this.addBox(190, 24, 220, 0, 12, -1030, "#2f3a34", { castShadow: false, cameraObstacle: false });
    this.addBox(120, 0.25, 110, 0, 24.05, -985, "#2f3540", { isRoad: true, castShadow: false, cameraObstacle: false });

    // PA 休憩棟（24h自販機＆展望カフェテラス）
    this.addBox(34, 6.2, 16, -24, 27.1, -1020, "#1e293b", { collide: true, minY: 24, maxY: 34 });
    this.addBox(28, 3.0, 0.2, -24, 26.2, -1011.8, "#e0f2fe", { nightEmissive: "#bae6fd", nightIntensity: 2.0, alwaysOn: true, cameraObstacle: false });
    this.addSignBoard(20, 2.2, -24, 29.5, -1011.6, 0, "CORON SKY PA (標高24m)", "24H NIGHT VIEW TERRACE", "#0b1224", "#ffffff", "#f43f5e");

    // 夜景展望デッキ（都心の超高層ビル群とレインボーブリッジを一望！）
    this.addBox(46, 0.35, 14, 28, 24.18, -935, "#475569", { castShadow: false, cameraObstacle: false });
    this.addBox(46, 1.0, 0.25, 28, 24.75, -928.2, "#94a3b8", { collide: true, minY: 24, maxY: 26, cameraObstacle: false });
    this.addBox(46, 0.14, 0.14, 28, 25.3, -928.2, "#38bdf8", { nightEmissive: "#38bdf8", nightIntensity: 2.4, alwaysOn: true, castShadow: false, cameraObstacle: false });
    this.addBox(3.4, 0.5, 0.78, 28, 24.45, -932, "#78350f", { collide: true, minY: 24, maxY: 25.5, cameraObstacle: false });
    this.interactables.push({ id: "pa_bench", label: "標高24m 展望ベンチで夜景を眺める", x: 28, z: -933.2, radius: 3.2 });
  }

  // ==========================================
  // 16. 配達拠点・タクシー・自販機
  // ==========================================
  buildJobHubsAndVending() {
    this.addBox(3.4, 2.5, 2.2, -12, 1.25, 13.5, "#ea580c", { collide: true });
    this.addSignBoard(3.2, 0.8, -12, 2.9, 12.3, Math.PI, "CORON EATS", "フード配達バイト", "#431407", "#fff7ed", "#fb923c");
    this.interactables.push({ id: "delivery_hub", label: "フード配達バイトを受ける", x: -12, z: 11.4, radius: 2.8 });

    this.addBox(0.24, 2.8, 0.24, 12, 1.4, -11.5, "#facc15", { collide: true, cameraObstacle: false });
    this.addSignBoard(2.4, 0.75, 12, 2.8, -11.4, 0, "TAXI", "送迎ジョブ開始", "#1e293b", "#fef08a", "#facc15");
    this.interactables.push({ id: "taxi_stand", label: "タクシー送迎バイトを始める", x: 12, z: -10.2, radius: 2.8 });

    const vends = [
      { x: -24.5, y: 0, z: -11.6, rot: 0 },
      { x: 13.2, y: 0, z: 11.6, rot: Math.PI },
      { x: 495, y: 0, z: -48, rot: 0 },
      { x: 4, y: 24, z: -1011.5, rot: 0 }, // 高台PAの24h自販機
    ];
    vends.forEach((v, idx) => {
      this.addBox(1.35, 2.15, 0.88, v.x, v.y + 1.08, v.z, "#e2e8f0", { collide: true, minY: v.y, maxY: v.y + 2.4 });
      this.addBox(1.12, 1.05, 0.08, v.x, v.y + 1.38, v.z + (v.rot === 0 ? 0.43 : -0.43), "#ffffff", {
        nightEmissive: "#bae6fd", nightIntensity: 2.3, alwaysOn: true, castShadow: false, cameraObstacle: false,
      });
      this.interactables.push({ id: `vending_${idx}`, type: "vending", label: "自動販売機を見る", x: v.x, z: v.z + (v.rot === 0 ? 1.3 : -1.3), radius: 2.5 });
    });
  }

  // ==========================================
  // 17. NPC & 地上＋立体首都高のAI交通
  // ==========================================
  buildNPCs() {
    const list = [
      { name: "通勤中の会社員", hair: "#1e293b", hairStyle: "short", top: "#334155", bot: "#0f172a", ax: -55, az: -9.6, bx: 55, bz: -9.6, y: 0.14, speed: 1.7, line: "新しく開通した首都高スカイウェイ、夜景ドライブが最高ですよ！" },
      { name: "カフェ常連の学生", hair: "#4a3228", hairStyle: "long", top: "#ec4899", bot: "#1e293b", ax: 48, az: 9.6, bx: -48, bz: 9.6, y: 0.14, speed: 1.55, line: "南のレインボー大橋の先にある大観覧車、もう行きました？" },
      { name: "散歩中の住民", hair: "#3f3f46", hairStyle: "medium", top: "#0ea5e9", bot: "#1e293b", ax: -9.6, az: -55, bx: -9.6, bz: 55, y: 0.14, speed: 1.4, line: "雨の日の路面反射がめちゃくちゃ綺麗ですよね。" },
      { name: "深夜ドライブ好き", hair: "#111827", hairStyle: "medium", top: "#1e3a8a", bot: "#111827", ax: -8, az: -965, bx: 24, bz: -965, y: 24.16, speed: 1.3, line: "標高24mのPAから見る2.4kmの街明かり、たまらないですね。" },
      { name: "臨海エリアの観光客", hair: "#5c4033", hairStyle: "long", top: "#a855f7", bot: "#1e293b", ax: 45, az: 890, bx: 115, bz: 890, y: 0.14, speed: 1.5, line: "観覧車のイルミネーション、海にも映って最高！" },
    ];
    list.forEach((c, idx) => {
      const mesh = createHighQualityAvatar({ hairColor: c.hair, hairStyle: c.hairStyle, topColor: c.top, bottomColor: c.bot });
      mesh.position.set(c.ax, c.y, c.az);
      this.scene.add(mesh);
      this.npcs.push({ ...c, id: `npc_${idx}`, mesh, t: Math.random(), dir: 1 });
    });
  }

  buildAICars() {
    const innerPts = [{ x: -79, z: -79 }, { x: 79, z: -79 }, { x: 79, z: 79 }, { x: -79, z: 79 }];
    const midPts = [{ x: -236, z: -236 }, { x: 236, z: -236 }, { x: 236, z: 236 }, { x: -236, z: 236 }];
    const skyPts = [{ x: -356, z: -356 }, { x: 356, z: -356 }, { x: 356, z: 356 }, { x: -356, z: 356 }];
    const specs = [
      { col: "#e2e8f0", pts: innerPts, y: 0.04, speed: 11 },
      { col: "#ef4444", pts: innerPts, y: 0.04, speed: 12 },
      { col: "#3b82f6", pts: midPts, y: 0.04, speed: 18 },
      { col: "#f59e0b", pts: midPts, y: 0.04, speed: 19 },
      { col: "#ec4899", pts: skyPts, y: 11.04, speed: 30 },
      { col: "#38bdf8", pts: skyPts, y: 11.04, speed: 34 },
      { col: "#f8fafc", pts: skyPts, y: 11.04, speed: 28 },
      { col: "#a855f7", pts: skyPts, y: 11.04, speed: 32 },
    ];
    specs.forEach((sp, i) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.72, 4.1),
        new THREE.MeshStandardMaterial({ color: sp.col, roughness: 0.16, metalness: 0.72 })
      );
      body.position.y = 0.55;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.62, 0.55, 2.0),
        new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.1, metalness: 0.65 })
      );
      cabin.position.set(0, 1.1, -0.15);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.1), new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#fef9c3", emissiveIntensity: 3.0 }));
      hl.position.set(0, 0.56, 2.06);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.1), new THREE.MeshStandardMaterial({ color: "#ff2a55", emissive: "#ff1e42", emissiveIntensity: 3.2 }));
      tl.position.set(0, 0.56, -2.06);
      g.add(body, cabin, hl, tl);
      const seg = i % 4;
      g.position.set(sp.pts[seg].x, sp.y, sp.pts[seg].z);
      this.scene.add(g);
      this.aiCars.push({ mesh: g, seg, t: (i * 0.27) % 1, speed: sp.speed, y: sp.y, loopPts: sp.pts });
    });
  }

  buildDestinationBeacon() {
    this.beaconGroup = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 2.1, 140, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 70;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2.4, 24),
      new THREE.MeshBasicMaterial({ color: "#7dd3fc", side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.25;
    this.beaconGroup.add(beam, ring);
    this.beaconGroup.visible = false;
    this.scene.add(this.beaconGroup);
  }

  setDestinationBeacon(pos, colorHex = "#38bdf8") {
    if (!pos) { this.beaconGroup.visible = false; return; }
    const gy = this.getGroundHeight(pos.x, pos.z, 12);
    this.beaconGroup.visible = true;
    this.beaconGroup.position.set(pos.x, gy, pos.z);
    this.beaconGroup.children[0].material.color.set(colorHex);
    this.beaconGroup.children[1].material.color.set(colorHex);
  }

  collidesAt(x, z, r = 0.36, y = 0) {
    if (this.denseCity && this.denseCity.collidesAt(x, z, r, y)) return true;
    for (const c of this.colliders) {
      if (c.tag === "aptDoor" && this.doorOpen) continue;
      if (y + 1.6 < c.minY || y > c.maxY) continue;
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
    }
    return false;
  }

  getNearestInteractable(pos) {
    let best = null;
    let bestDist = Infinity;
    for (const it of this.interactables) {
      const d = Math.hypot(pos.x - it.x, pos.z - it.z);
      if (d < it.radius && d < bestDist) { best = it; bestDist = d; }
    }
    for (const npc of this.npcs) {
      const d = Math.hypot(pos.x - npc.mesh.position.x, pos.z - npc.mesh.position.z);
      if (d < 2.5 && d < bestDist) { best = { id: npc.id, label: `${npc.name}に話しかける`, npc }; bestDist = d; }
    }
    return best;
  }

  getAreaLabel(pos) {
    if (pos.y >= 9.5 && Math.abs(Math.abs(pos.x) - 360) <= 14 || (pos.y >= 9.5 && Math.abs(Math.abs(pos.z) - 360) <= 14)) {
      return "首都高スカイウェイ（高架）";
    }
    if (pos.x >= -39 && pos.x <= -29 && pos.z >= -31 && pos.z <= -21) return "自宅マンション 101号室";
    if (pos.x >= 17 && pos.x <= 33 && pos.z >= -32 && pos.z <= -20) return "CORON MART 店内";
    if (pos.x >= 10 && pos.x <= 82 && pos.z >= -222 && pos.z <= -160) return "コロン中央駅ビル";
    if (pos.x <= -395 && pos.z <= -245) return "北西・田んぼ＆稲穂の里（田舎）";
    if (pos.x >= 120 && pos.z >= 415 && pos.z <= 550) return "南東・港＆コンテナ埠頭";
    if (pos.x <= -80 && pos.z >= 435 && pos.z <= 575) return "南西・サンセットビーチ（浜辺）";
    if (pos.z <= -880) return "北・標高24m 夜景展望PA";
    if (pos.z >= 480 && pos.z <= 740) return "南・レインボー大橋";
    if (pos.z > 740) return "臨海副都心・大観覧車エリア";
    if (pos.x >= 380) return "東・メガロードサイド商業街";
    if (pos.x <= -380) return "西・郊外住宅街＆大公園";
    if (Math.abs(pos.x) < 22 && Math.abs(pos.z) < 22) return "中央スクランブル交差点";
    return "コロン・メトロポリス都心";
  }

  update(dt, playerPos) {
    const nearConbini = Math.hypot(playerPos.x - 25, playerPos.z - -20) < 3.8 && playerPos.y < 3;
    if (nearConbini && !this.wasNearConbini) this.sound.playConbiniChime();
    this.wasNearConbini = nearConbini;
    const off = nearConbini ? 1.5 : 0;
    this.conbiniDoorL.position.x += (24.1 - off - this.conbiniDoorL.position.x) * Math.min(1, dt * 7);
    this.conbiniDoorR.position.x += (25.9 + off - this.conbiniDoorR.position.x) * Math.min(1, dt * 7);

    // 巨大観覧車をゆっくり回転
    if (this.ferrisWheel) this.ferrisWheel.rotation.z += dt * 0.08;
    if (this.railway) this.railway.update(dt, playerPos);
    if (this.biomesExtra) this.biomesExtra.update(dt);

    this.signalTimer += dt;
    const phaseDurs = [12, 2.5, 12, 2.5];
    if (this.signalTimer > phaseDurs[this.signalPhase]) {
      this.signalTimer = 0;
      this.signalPhase = (this.signalPhase + 1) % 4;
      for (const s of this.trafficSignals) {
        const isEW = s.axis === "ew";
        const green = (isEW && this.signalPhase === 0) || (!isEW && this.signalPhase === 2);
        const yellow = (isEW && this.signalPhase === 1) || (!isEW && this.signalPhase === 3);
        const red = !green && !yellow;
        s.matG.color.set(green ? "#22c55e" : "#052e16");
        s.matY.color.set(yellow ? "#facc15" : "#422006");
        s.matR.color.set(red ? "#ef4444" : "#450a0a");
      }
    }

    const tNow = performance.now() * 0.001;
    for (const npc of this.npcs) {
      const dist = Math.hypot(npc.bx - npc.ax, npc.bz - npc.az);
      npc.t += (npc.dir * npc.speed * dt) / dist;
      if (npc.t >= 1) { npc.t = 1; npc.dir = -1; }
      if (npc.t <= 0) { npc.t = 0; npc.dir = 1; }
      const x = npc.ax + (npc.bx - npc.ax) * npc.t;
      const z = npc.az + (npc.bz - npc.az) * npc.t;
      npc.mesh.position.set(x, npc.y, z);
      npc.mesh.rotation.y = Math.atan2((npc.bx - npc.ax) * npc.dir, (npc.bz - npc.az) * npc.dir);
      if (Math.hypot(x - playerPos.x, z - playerPos.z) < 90) animateAvatar(npc.mesh, "walk", 1, tNow);
    }

    for (const car of this.aiCars) {
      if (Math.hypot(car.mesh.position.x - playerPos.x, car.mesh.position.z - playerPos.z) < 8 && Math.abs(car.y - playerPos.y) < 4) continue;
      const p0 = car.loopPts[car.seg];
      const p1 = car.loopPts[(car.seg + 1) % car.loopPts.length];
      const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      car.t += (car.speed * dt) / segLen;
      if (car.t >= 1) { car.t -= 1; car.seg = (car.seg + 1) % car.loopPts.length; }
      const a = car.loopPts[car.seg];
      const b = car.loopPts[(car.seg + 1) % car.loopPts.length];
      car.mesh.position.set(a.x + (b.x - a.x) * car.t, car.y, a.z + (b.z - a.z) * car.t);
      car.mesh.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    }

    if (this.beaconGroup && this.beaconGroup.visible) this.beaconGroup.rotation.y += dt * 1.6;
  }
}
