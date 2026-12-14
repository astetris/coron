import * as THREE from "three";
import { TextureLab, createHighQualityAvatar, animateAvatar } from "./graphics.js";

export const WORLD_HALF = 400; // 800m x 800m (面積 640,000㎡ = 旧220m四方の約13.2倍)

export const CITY_SPOTS = [
  // 都心・駅前ネオン街
  { id: "home", name: "自宅マンション", x: -34, z: -26, color: "#f59e0b" },
  { id: "conbini", name: "24hコンビニ", x: 25, z: -26, color: "#22c55e" },
  { id: "cafe", name: "駅前カフェ", x: -11, z: -29, color: "#ec4899" },
  { id: "ramen", name: "麺屋 暁", x: 24, z: 22, color: "#ef4444" },
  { id: "apparel", name: "STYLE LAB", x: -27, z: 23, color: "#a855f7" },
  { id: "furniture", name: "MODERN HOME", x: 52, z: -22, color: "#14b8a6" },
  { id: "dealer", name: "NEO MOTORS", x: 52, z: 26, color: "#38bdf8" },
  { id: "realty", name: "不動産オフィス", x: -50, z: -25, color: "#eab308" },
  { id: "delivery", name: "配達ステーション", x: -12, z: 14, color: "#fb923c" },
  { id: "taxi", name: "タクシー乗り場", x: 12, z: -12, color: "#facc15" },
  // 拡張4大エリアの名所
  { id: "mall", name: "国道 CORON MALL", x: 185, z: -20, color: "#38bdf8" },
  { id: "diner", name: "24hファミレス SKY DINER", x: 185, z: 26, color: "#f97316" },
  { id: "bridge", name: "中央ライトアップ大橋", x: 0, z: 180, color: "#60a5fa" },
  { id: "danchi", name: "南・白樺団地＆大公園", x: -75, z: 280, color: "#4ade80" },
  { id: "suburb", name: "西・静かな郊外住宅街", x: -220, z: -18, color: "#a3e635" },
  { id: "warehouse", name: "北・臨海倉庫ストリート", x: 110, z: -220, color: "#94a3b8" },
  { id: "night_pa", name: "北の夜景パーキングエリア", x: 0, z: -332, color: "#f472b6" },
];

export class CityWorld {
  constructor(gfx, sound) {
    this.gfx = gfx;
    this.scene = gfx.scene;
    this.sound = sound;

    this.colliders = [];
    this.interactables = [];
    this.furnitureMeshes = new Map();
    this.npcs = [];
    this.aiCars = [];
    this.trafficSignals = [];
    this.beaconGroup = null;

    this.doorOpen = false;
    this.wasNearConbini = false;
    this.signalTimer = 0;
    this.signalPhase = 0;

    this.buildGroundAndRoadNetwork();
    this.buildSignalsAndStreetLamps();
    this.buildApartment();
    this.buildConbini();
    this.buildCafe();
    this.buildRamenShop();
    this.buildApparelShop();
    this.buildFurnitureShop();
    this.buildCarDealer();
    this.buildRealtyOffice();
    this.buildCoreSkyline();
    // 拡張4大エリア（計800m四方）
    this.buildEastRoadsideDistrict();
    this.buildSouthRiverAndDanchiDistrict();
    this.buildWestSuburbanHousingDistrict();
    this.buildNorthWarehouseAndNightPA();
    this.buildJobHubsAndVending();
    this.buildNPCs();
    this.buildAICars();
    this.buildDestinationBeacon();
  }

  addBox(w, h, d, x, y, z, color, opts = {}) {
    const matOpts = {
      color,
      roughness: opts.roughness ?? 0.82,
      metalness: opts.metalness ?? 0.06,
      transparent: Boolean(opts.transparent),
      opacity: opts.opacity ?? 1,
    };
    if (opts.map) matOpts.map = opts.map;
    if (opts.emissive) {
      matOpts.emissive = new THREE.Color(opts.emissive);
      matOpts.emissiveIntensity = opts.emissiveIntensity ?? 0.8;
    }
    if (opts.emissiveMap) {
      matOpts.emissive = new THREE.Color("#ffffff");
      matOpts.emissiveMap = opts.emissiveMap;
      matOpts.emissiveIntensity = opts.emissiveIntensity ?? 0;
    }
    const mat = new THREE.MeshStandardMaterial(matOpts);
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
    if (opts.cameraObstacle !== false && (opts.collide || opts.cameraObstacle === true)) {
      this.gfx.registerObstacle(mesh);
    }
    if (opts.nightEmissive || opts.emissiveMap) {
      if (opts.nightEmissive) mat.emissive = new THREE.Color(opts.nightEmissive);
      this.gfx.nightEmissives.push({
        mat,
        maxIntensity: opts.nightIntensity ?? 1.35,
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
      emissiveIntensity: 0.78,
      roughness: 0.35,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    this.scene.add(mesh);
    this.gfx.nightEmissives.push({ mat, maxIntensity: 1.25, alwaysOn: true });
    return mesh;
  }

  // 軽量 InstancedMesh ビルダー（数百棟の住宅や木々を1回の描画で処理）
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
      dummy.rotation.set(0, it.rotY || 0, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      if (it.color && inst.setColorAt) inst.setColorAt(idx, new THREE.Color(it.color));
      if (opts.collide) {
        this.colliders.push({
          minX: it.x - it.w / 2,
          maxX: it.x + it.w / 2,
          minZ: it.z - it.d / 2,
          maxZ: it.z + it.d / 2,
        });
      }
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.scene.add(inst);
    return inst;
  }

  // ==========================================
  // 1. 800m四方 地面＆3層道路ネットワーク
  // ==========================================
  buildGroundAndRoadNetwork() {
    // ベース大地（840m x 840m）
    this.addBox(840, 0.6, 840, 0, -0.3, 0, "#3d4a40", { castShadow: false, cameraObstacle: false });
    // 都心コンクリ舗装ベース
    this.addBox(230, 0.04, 230, 0, 0.01, 0, "#464d56", { castShadow: false, cameraObstacle: false });

    // 外周境界ガード壁（±396m）
    this.addBox(800, 3.0, 1.2, 0, 1.5, -396, "#334155", { collide: true, cameraObstacle: false });
    this.addBox(800, 3.0, 1.2, 0, 1.5, 396, "#334155", { collide: true, cameraObstacle: false });
    this.addBox(1.2, 3.0, 800, -396, 1.5, 0, "#334155", { collide: true, cameraObstacle: false });
    this.addBox(1.2, 3.0, 800, 396, 1.5, 0, "#334155", { collide: true, cameraObstacle: false });

    // メイン十字大通り（全長780m × 幅15m）
    const mainEW = TextureLab.asphalt(78, 2);
    const mainNS = TextureLab.asphalt(2, 78);
    this.addBox(780, 0.06, 15, 0, 0.03, 0, "#ffffff", { map: mainEW, isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(15, 0.06, 780, 0, 0.032, 0, "#ffffff", { map: mainNS, isRoad: true, castShadow: false, cameraObstacle: false });

    // 第1環状道路（都心ループ ±78m）
    const r1H = TextureLab.asphalt(20, 2);
    const r1V = TextureLab.asphalt(2, 20);
    this.addBox(170, 0.055, 11, 0, 0.028, -78, "#ffffff", { map: r1H, isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(170, 0.055, 11, 0, 0.028, 78, "#ffffff", { map: r1H, isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(11, 0.055, 170, -78, 0.029, 0, "#ffffff", { map: r1V, isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(11, 0.055, 170, 78, 0.029, 0, "#ffffff", { map: r1V, isRoad: true, castShadow: false, cameraObstacle: false });

    // 第2環状・国道バイパス（超広域ドライブループ ±240m、幅14m）
    const r2H = TextureLab.asphalt(52, 2);
    const r2V = TextureLab.asphalt(2, 52);
    this.addBox(496, 0.055, 14, 0, 0.027, -240, "#ffffff", { map: r2H, isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(496, 0.055, 14, 0, 0.027, 240, "#ffffff", { map: r2H, isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(14, 0.055, 496, -240, 0.028, 0, "#ffffff", { map: r2V, isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(14, 0.055, 496, 240, 0.028, 0, "#ffffff", { map: r2V, isRoad: true, castShadow: false, cameraObstacle: false });

    // 中心部の歩道（点字ブロック付きタイル）
    const swH = TextureLab.sidewalk(36, 1);
    const swV = TextureLab.sidewalk(1, 36);
    this.addBox(240, 0.14, 3.2, 0, 0.07, -9.1, "#ffffff", { map: swH, castShadow: false, cameraObstacle: false });
    this.addBox(240, 0.14, 3.2, 0, 0.07, 9.1, "#ffffff", { map: swH, castShadow: false, cameraObstacle: false });
    this.addBox(3.2, 0.14, 240, -9.1, 0.071, 0, "#ffffff", { map: swV, castShadow: false, cameraObstacle: false });
    this.addBox(3.2, 0.14, 240, 9.1, 0.071, 0, "#ffffff", { map: swV, castShadow: false, cameraObstacle: false });

    // センターライン破線（InstancedMeshで超軽量）
    const dashes = [];
    for (let v = -360; v <= 360; v += 10) {
      if (Math.abs(v) < 12 || Math.abs(Math.abs(v) - 78) < 10 || Math.abs(Math.abs(v) - 240) < 12) continue;
      dashes.push({ x: v, y: 0.045, z: 0, w: 4.5, h: 0.05, d: 0.24 });
      dashes.push({ x: 0, y: 0.045, z: v, w: 0.24, h: 0.05, d: 4.5 });
    }
    this.addInstancedBoxes(dashes, new THREE.MeshBasicMaterial({ color: "#f1f5f9" }), { castShadow: false });

    // 中央スクランブル交差点の横断歩道
    const stripes = [];
    for (let i = -5; i <= 5; i++) {
      stripes.push({ x: i * 1.2, y: 0.048, z: -9.8, w: 0.65, h: 0.05, d: 2.8 });
      stripes.push({ x: i * 1.2, y: 0.048, z: 9.8, w: 0.65, h: 0.05, d: 2.8 });
      stripes.push({ x: -9.8, y: 0.048, z: i * 1.2, w: 2.8, h: 0.05, d: 0.65 });
      stripes.push({ x: 9.8, y: 0.048, z: i * 1.2, w: 2.8, h: 0.05, d: 0.65 });
    }
    this.addInstancedBoxes(stripes, new THREE.MeshBasicMaterial({ color: "#f8fafc" }), { castShadow: false });
  }

  // ==========================================
  // 2. 信号機 & 全域街灯（InstancedMesh）
  // ==========================================
  buildSignalsAndStreetLamps() {
    const corners = [
      { x: -9, z: -9, axis: "ew" },
      { x: 9, z: 9, axis: "ew" },
      { x: 9, z: -9, axis: "ns" },
      { x: -9, z: 9, axis: "ns" },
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

    // 広域街灯ポール＆発光ランプ（InstancedMeshで超軽量化）
    const poles = [];
    const bulbs = [];
    for (let v = -320; v <= 320; v += 32) {
      if (Math.abs(v) < 16) continue;
      poles.push({ x: v, y: 3.5, z: -10.6, w: 0.2, h: 7.0, d: 0.2 });
      bulbs.push({ x: v, y: 6.9, z: -10.0, w: 0.75, h: 0.16, d: 0.3 });
      poles.push({ x: v, y: 3.5, z: 10.6, w: 0.2, h: 7.0, d: 0.2 });
      bulbs.push({ x: v, y: 6.9, z: 10.0, w: 0.75, h: 0.16, d: 0.3 });
      poles.push({ x: -10.6, y: 3.5, z: v, w: 0.2, h: 7.0, d: 0.2 });
      bulbs.push({ x: -10.0, y: 6.9, z: v, w: 0.3, h: 0.16, d: 0.75 });
      poles.push({ x: 10.6, y: 3.5, z: v, w: 0.2, h: 7.0, d: 0.2 });
      bulbs.push({ x: 10.0, y: 6.9, z: v, w: 0.3, h: 0.16, d: 0.75 });
    }
    this.addInstancedBoxes(poles, new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.6 }), { castShadow: false });
    const bulbMat = new THREE.MeshStandardMaterial({ color: "#fff7ed", emissive: "#fde68a", emissiveIntensity: 0 });
    this.gfx.nightEmissives.push({ mat: bulbMat, maxIntensity: 2.3, alwaysOn: false });
    this.addInstancedBoxes(bulbs, bulbMat, { castShadow: false });

    // 都心主要交差点の実際のPointLight（重くならない数に最適化）
    const keyLights = [[-30, -11], [24, -11], [-24, 11], [24, 11], [185, -8], [0, -330], [0, 180]];
    for (const [lx, lz] of keyLights) {
      const pt = new THREE.PointLight("#ffe8b6", 0, 34);
      pt.position.set(lx, 7.2, lz);
      pt.userData.baseIntensity = 2.8;
      this.scene.add(pt);
      this.gfx.nightLights.push(pt);
    }
  }

  // ==========================================
  // 3. 自宅マンション 101号室（既存座標と完全互換）
  // ==========================================
  buildApartment() {
    const wood = TextureLab.woodFloor(4, 4);
    this.addBox(10.2, 0.16, 10.2, -34, 0.08, -26, "#ffffff", { map: wood, castShadow: false, cameraObstacle: false });
    this.addBox(10.6, 0.3, 10.6, -34, 3.55, -26, "#e2e8f0", { cameraObstacle: true });
    const upperTex = TextureLab.buildingFacade("modern", 4, 6);
    this.addBox(10.4, 15, 10.4, -34, 11.2, -26, "#ffffff", { map: upperTex.map, emissiveMap: upperTex.emissiveMap, nightIntensity: 1.1 });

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
      new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.45, metalness: 0.2 })
    );
    doorMesh.position.set(0.7, 1.25, 0);
    this.aptDoorPivot.add(doorMesh);
    this.scene.add(this.aptDoorPivot);
    this.colliders.push({ minX: -34.75, maxX: -33.25, minZ: -21.2, maxZ: -20.8, tag: "aptDoor" });
    this.interactables.push({ id: "apt_door", label: "玄関ドアを開ける", x: -34, z: -21, radius: 2.5 });

    this.roomLight = new THREE.PointLight("#fff1d6", 1.7, 14);
    this.roomLight.position.set(-34, 3.1, -26);
    this.scene.add(this.roomLight);
    this.roomCeilingLamp = this.addBox(1.1, 0.1, 1.1, -34, 3.35, -26, "#ffffff", {
      emissive: "#fff4d9",
      emissiveIntensity: 1.1,
      castShadow: false,
      cameraObstacle: false,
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
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.9), new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.4 }));
      leg.position.y = 0.22;
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.0), new THREE.MeshStandardMaterial({ color: "#93c5fd", transparent: true, opacity: 0.6, roughness: 0.15 }));
      top.position.y = 0.46;
      g.add(leg, top);
    } else if (type === "desk") {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.78), new THREE.MeshStandardMaterial({ color: "#1e293b" }));
      top.position.y = 0.76;
      const mon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.06), new THREE.MeshStandardMaterial({ color: "#0f172a", emissive: "#38bdf8", emissiveIntensity: 0.9 }));
      mon.position.set(0, 1.15, -0.2);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.68), new THREE.MeshStandardMaterial({ color: "#475569" }));
      legL.position.set(-0.66, 0.37, 0);
      const legR = legL.clone();
      legR.position.x = 0.66;
      g.add(top, mon, legL, legR);
    } else if (type === "sofa") {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.46, 0.9), new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.85 }));
      seat.position.y = 0.28;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.56, 0.22), new THREE.MeshStandardMaterial({ color: "#334155" }));
      back.position.set(0, 0.7, -0.34);
      g.add(seat, back);
    } else if (type === "neon_lamp") {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.16, 1.65, 10), new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.5 }));
      pole.position.y = 0.85;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 10, 20), new THREE.MeshStandardMaterial({ color: "#f472b6", emissive: "#f472b6", emissiveIntensity: 1.8 }));
      ring.position.y = 1.65;
      g.add(pole, ring);
    } else if (type === "tv") {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 0.52), new THREE.MeshStandardMaterial({ color: "#27272a" }));
      rack.position.y = 0.25;
      const scr = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.82, 0.07), new THREE.MeshStandardMaterial({ color: "#111827", emissive: "#60a5fa", emissiveIntensity: 0.65 }));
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
      if (f.type === "bed") {
        const it = this.interactables.find((i) => i.id === "room_bed");
        if (it) { it.x = f.x + 0.6; it.z = f.z; }
      } else if (f.type === "desk") {
        const it = this.interactables.find((i) => i.id === "room_pc");
        if (it) { it.x = f.x; it.z = f.z + 0.8; }
      } else if (f.type === "table") {
        const it = this.interactables.find((i) => i.id === "room_decorate");
        if (it) { it.x = f.x; it.z = f.z; }
      }
    }
    for (const [id, mesh] of this.furnitureMeshes.entries()) {
      if (!keepIds.has(id)) {
        this.scene.remove(mesh);
        this.furnitureMeshes.delete(id);
      }
    }
  }

  setRoomLight(on) {
    this.roomLight.intensity = on ? 1.7 : 0;
    this.roomCeilingLamp.material.emissiveIntensity = on ? 1.1 : 0;
  }

  toggleApartmentDoor() {
    this.doorOpen = !this.doorOpen;
    this.aptDoorPivot.rotation.y = this.doorOpen ? -Math.PI * 0.48 : 0;
    const it = this.interactables.find((i) => i.id === "apt_door");
    if (it) it.label = this.doorOpen ? "玄関ドアを閉める" : "玄関ドアを開ける";
    this.sound.playDoor();
  }

  // ==========================================
  // 4〜10. 都心エリアの主要店舗群
  // ==========================================
  buildConbini() {
    this.addBox(22, 0.08, 12, 25, 0.04, -14, "#3b424d", { isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(16, 0.14, 12, 25, 0.07, -26, "#e2e8f0", { castShadow: false, cameraObstacle: false });
    this.addBox(16.6, 0.4, 12.6, 25, 3.8, -26, "#f8fafc", { cameraObstacle: true });
    this.addSignBoard(14, 1.0, 25, 3.6, -19.6, 0, "CORON MART 24h", "FOOD • COFFEE • ATM • PART-TIME", "#0f172a", "#ffffff", "#22c55e");

    this.addBox(16, 3.7, 0.28, 25, 1.9, -32, "#e2e8f0", { collide: true });
    this.addBox(0.28, 3.7, 12, 17, 1.9, -26, "#e2e8f0", { collide: true });
    this.addBox(0.28, 3.7, 12, 33, 1.9, -26, "#e2e8f0", { collide: true });
    this.addBox(6.2, 3.7, 0.2, 20.1, 1.9, -20, "#bae6fd", { collide: true, transparent: true, opacity: 0.4 });
    this.addBox(6.2, 3.7, 0.2, 29.9, 1.9, -20, "#bae6fd", { collide: true, transparent: true, opacity: 0.4 });

    this.conbiniDoorL = this.addBox(1.8, 2.6, 0.1, 24.1, 1.35, -20, "#e0f2fe", { transparent: true, opacity: 0.55, cameraObstacle: false });
    this.conbiniDoorR = this.addBox(1.8, 2.6, 0.1, 25.9, 1.35, -20, "#e0f2fe", { transparent: true, opacity: 0.55, cameraObstacle: false });

    const cLight = new THREE.PointLight("#f0f9ff", 1.8, 20);
    cLight.position.set(25, 3.3, -26);
    this.scene.add(cLight);

    this.addBox(4.8, 1.4, 0.8, 21.2, 0.78, -25.2, "#cbd5e1", { collide: true });
    this.addBox(4.8, 1.4, 0.8, 28.8, 0.78, -25.2, "#cbd5e1", { collide: true });
    this.addBox(1.0, 1.65, 0.8, 18.2, 0.9, -21.6, "#1d4ed8", { collide: true, nightEmissive: "#3b82f6", nightIntensity: 0.8, alwaysOn: true });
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
    this.addBox(10.5, 2.8, 0.2, -15, 1.8, -22.4, "#fef3c7", { nightEmissive: "#fde68a", nightIntensity: 1.0, alwaysOn: true, cameraObstacle: false });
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
    this.addBox(0.5, 0.8, 0.5, 20, 2.3, 16.6, "#ef4444", { nightEmissive: "#f87171", nightIntensity: 1.8, alwaysOn: true, cameraObstacle: false });
    this.addBox(0.5, 0.8, 0.5, 28, 2.3, 16.6, "#ef4444", { nightEmissive: "#f87171", nightIntensity: 1.8, alwaysOn: true, cameraObstacle: false });
    this.interactables.push({ id: "ramen_shop", label: "麺屋 暁で食事する", x: 24, z: 15.6, radius: 3.0 });
  }

  buildApparelShop() {
    const f = TextureLab.buildingFacade("glass", 4, 3);
    this.addBox(14, 5.2, 11, -27, 2.6, 22, "#ffffff", { map: f.map, emissiveMap: f.emissiveMap, collide: true, nightIntensity: 1.2 });
    this.addSignBoard(9.2, 1.15, -27, 4.5, 16.4, Math.PI, "STYLE LAB", "FASHION & HAIR SALON", "#1e1b4b", "#ffffff", "#c084fc");
    this.interactables.push({ id: "apparel_shop", label: "STYLE LAB（服・髪型購入）", x: -27, z: 15.2, radius: 3.2 });
  }

  buildFurnitureShop() {
    const f = TextureLab.buildingFacade("modern", 5, 3);
    this.addBox(14, 5.0, 12, 52, 2.5, -22, "#ffffff", { map: f.map, emissiveMap: f.emissiveMap, collide: true, nightIntensity: 1.0 });
    this.addSignBoard(9.5, 1.15, 52, 4.3, -15.9, 0, "MODERN HOME", "INTERIOR & FURNITURE", "#134e4a", "#f0fdfa", "#2dd4bf");
    this.interactables.push({ id: "furniture_shop", label: "MODERN HOME（家具を買う）", x: 52, z: -14.6, radius: 3.2 });
  }

  buildCarDealer() {
    const f = TextureLab.buildingFacade("cyber", 5, 3);
    this.addBox(16, 5.6, 13, 52, 2.8, 25, "#ffffff", { map: f.map, emissiveMap: f.emissiveMap, collide: true, nightIntensity: 1.4 });
    this.addSignBoard(11.5, 1.25, 52, 5.0, 18.4, Math.PI, "NEO MOTORS", "CAR • BIKE • CUSTOM GARAGE", "#0c1528", "#ffffff", "#38bdf8");
    this.interactables.push({ id: "vehicle_dealer", label: "NEO MOTORS（車・バイク購入＆召喚）", x: 52, z: 17.0, radius: 3.6 });
  }

  buildRealtyOffice() {
    const f = TextureLab.buildingFacade("office", 5, 6);
    this.addBox(13, 14, 12, -52, 7.0, -25, "#ffffff", { map: f.map, emissiveMap: f.emissiveMap, collide: true, nightIntensity: 1.2 });
    this.addSignBoard(9.5, 1.1, -52, 3.8, -18.9, 0, "CORON REALTY", "不動産・店舗オーナー投資", "#1e293b", "#fef9c3", "#facc15");
    this.interactables.push({ id: "realty_office", label: "CORON REALTY（物件購入・家賃回収）", x: -52, z: -17.5, radius: 3.2 });
  }

  // ==========================================
  // 11. 都心摩天楼＆巨大ネオンビジョン
  // ==========================================
  buildCoreSkyline() {
    const towers = [
      [-22, -54, 16, 38, 14, "cyber", "#38bdf8"],
      [24, -54, 18, 48, 15, "glass", "#f472b6"],
      [54, -54, 16, 32, 14, "office", "#a78bfa"],
      [-54, -54, 15, 28, 14, "modern", "#34d399"],
      [24, 54, 18, 34, 15, "cyber", "#fb7185"],
      [54, 54, 16, 26, 14, "glass", "#38bdf8"],
      [-24, 54, 16, 24, 14, "office", "#fbbf24"],
      [104, -40, 18, 44, 18, "glass", "#38bdf8"],
      [104, 40, 18, 36, 18, "cyber", "#c084fc"],
      [-104, -40, 18, 34, 18, "office", "#60a5fa"],
      [0, -108, 28, 56, 16, "cyber", "#38bdf8"],
      [42, -108, 22, 46, 16, "glass", "#f472b6"],
      [-42, -108, 22, 40, 16, "office", "#38bdf8"],
    ];

    for (const [x, z, w, h, d, style, accent] of towers) {
      const f = TextureLab.buildingFacade(style, 6, Math.max(5, Math.floor(h / 3.5)));
      this.addBox(w, h, d, x, h / 2, z, "#ffffff", {
        map: f.map,
        emissiveMap: f.emissiveMap,
        collide: true,
        nightIntensity: 1.4,
        roughness: style === "glass" ? 0.22 : 0.72,
        metalness: style === "glass" ? 0.35 : 0.1,
      });
      this.addBox(w + 0.25, 0.38, d + 0.25, x, h - 0.35, z, accent, {
        nightEmissive: accent,
        nightIntensity: 2.1,
        alwaysOn: true,
        castShadow: false,
        cameraObstacle: false,
      });
    }

    this.addSignBoard(14, 6.2, 24, 13, -46.2, 0, "WELCOME TO CORON", "800M REALTIME OPEN WORLD CITY", "#090d1a", "#ffffff", "#38bdf8");
    this.addSignBoard(12, 5.2, -22, 12, -46.7, 0, "CORON LIVE", "DRIVE • WORK • RELAX", "#1a0b2e", "#fdf4ff", "#f472b6");
  }

  // ==========================================
  // 12. 【東エリア】国道ロードサイド商業街（モール・ファミレス・ホームセンター）
  // ==========================================
  buildEastRoadsideDistrict() {
    // 広大な平面アスファルト駐車場
    this.addBox(180, 0.06, 120, 240, 0.02, -62, "#353b45", { isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(180, 0.06, 120, 240, 0.02, 62, "#353b45", { isRoad: true, castShadow: false, cameraObstacle: false });

    // 大型ショッピングモール「CORON MALL」
    const mallTex = TextureLab.buildingFacade("glass", 10, 4);
    this.addBox(56, 14, 34, 185, 7, -58, "#ffffff", { map: mallTex.map, emissiveMap: mallTex.emissiveMap, collide: true, nightIntensity: 1.25 });
    this.addSignBoard(26, 2.8, 185, 11.5, -40.8, 0, "CORON MALL", "SHOPPING • CINEMA • FOOD COURT", "#0f172a", "#ffffff", "#38bdf8");
    // 背の高い国道ポール看板
    this.addBox(0.8, 18, 0.8, 152, 9, -18, "#64748b", { collide: true, cameraObstacle: false });
    this.addSignBoard(8.5, 4.2, 152, 16, -17.4, 0, "CORON MALL", "駐車場完備 P", "#1e293b", "#ffffff", "#38bdf8");
    this.interactables.push({ id: "mall_shop", label: "CORON MALL（ファッション・雑貨）", x: 185, z: -38.5, radius: 4.5 });

    // 24時間ロードサイドファミレス「SKY DINER」
    this.addBox(26, 5.6, 18, 185, 2.8, 44, "#f1f5f9", { collide: true });
    this.addBox(24, 2.6, 0.2, 185, 2.2, 34.8, "#fef3c7", { nightEmissive: "#fde68a", nightIntensity: 1.2, alwaysOn: true, cameraObstacle: false });
    this.addSignBoard(14, 1.8, 185, 5.2, 34.8, Math.PI, "SKY DINER 24h", "ハンバーグ・パフェ・ドリンクバー", "#7c2d12", "#fff7ed", "#fb923c");
    this.interactables.push({ id: "diner_shop", label: "SKY DINERで食事する", x: 185, z: 32.5, radius: 4.0 });

    // 大型ホームセンター「HOMEX」 & 中古ショップ「REUSE PARK」
    const hcTex = TextureLab.buildingFacade("warehouse", 6, 2);
    this.addBox(52, 10, 32, 305, 5, -58, "#ffffff", { map: hcTex.map, emissiveMap: hcTex.emissiveMap, collide: true, nightIntensity: 1.0 });
    this.addSignBoard(22, 2.4, 305, 8.2, -41.8, 0, "HOMEX", "大型ホームセンター・DIY・家具", "#064e3b", "#ecfdf5", "#34d399");
    this.interactables.push({ id: "homex_shop", label: "HOMEX（家具・インテリアを見る）", x: 305, z: -39.5, radius: 4.5 });

    this.addBox(36, 7, 22, 305, 3.5, 48, "#334155", { collide: true });
    this.addSignBoard(16, 2.0, 305, 6.2, 36.8, Math.PI, "REUSE PARK", "中古ホビー・家電・アウトドア", "#1e1b4b", "#f8fafc", "#a78bfa");
  }

  // ==========================================
  // 13. 【南エリア】幅50mの大河・ライトアップ大橋・白樺団地＆大公園
  // ==========================================
  buildSouthRiverAndDanchiDistrict() {
    // 河川敷の芝生土手（南側一帯）
    this.addBox(760, 0.14, 34, 0, 0.07, 138, "#527d54", { castShadow: false, cameraObstacle: false });
    this.addBox(760, 0.14, 34, 0, 0.07, 222, "#527d54", { castShadow: false, cameraObstacle: false });

    // 東西を貫く幅50mの大きな川（z = 155..205）
    const riverMat = new THREE.MeshStandardMaterial({
      color: "#164e63",
      roughness: 0.14,
      metalness: 0.6,
      transparent: true,
      opacity: 0.9,
    });
    this.gfx.roadMaterials.push(riverMat);
    const river = new THREE.Mesh(new THREE.BoxGeometry(780, 0.12, 50), riverMat);
    river.position.set(0, -0.02, 180);
    this.scene.add(river);

    // 川の侵入防止（橋 x=0 と バイパス橋 x=±240 以外の水辺に透明ガード）
    this.colliders.push({ minX: -395, maxX: -248, minZ: 156, maxZ: 204 });
    this.colliders.push({ minX: -232, maxX: -9, minZ: 156, maxZ: 204 });
    this.colliders.push({ minX: 9, maxX: 232, minZ: 156, maxZ: 204 });
    this.colliders.push({ minX: 248, maxX: 395, minZ: 156, maxZ: 204 });

    // 3本の大橋（中央メイン橋 x=0、バイパス橋 x=-240 / +240）
    const bridgeXs = [-240, 0, 240];
    for (const bx of bridgeXs) {
      // 橋の路面
      this.addBox(16.4, 0.35, 58, bx, 0.16, 180, "#383e47", { isRoad: true, castShadow: false, cameraObstacle: false });
      // 左右の欄干と主塔＋ライトアップケーブル風ライン
      for (const s of [-1, 1]) {
        this.addBox(0.5, 1.3, 58, bx + s * 8.1, 0.85, 180, "#cbd5e1", { collide: true, cameraObstacle: false });
        if (bx === 0) {
          this.addBox(0.9, 14, 0.9, bx + s * 8.1, 7.0, 165, "#e2e8f0", { cameraObstacle: false });
          this.addBox(0.9, 14, 0.9, bx + s * 8.1, 7.0, 195, "#e2e8f0", { cameraObstacle: false });
          this.addBox(0.25, 0.25, 56, bx + s * 8.1, 12.5, 180, "#38bdf8", {
            nightEmissive: "#38bdf8",
            nightIntensity: 2.2,
            alwaysOn: true,
            castShadow: false,
            cameraObstacle: false,
          });
        }
      }
    }

    // 南・白樺団地群（白い集合住宅が整然と並ぶ日本の景色）
    const danchiTex = TextureLab.buildingFacade("danchi", 8, 5);
    const danchiMat = new THREE.MeshStandardMaterial({
      map: danchiTex.map,
      emissive: "#ffffff",
      emissiveMap: danchiTex.emissiveMap,
      emissiveIntensity: 0,
      roughness: 0.78,
    });
    this.gfx.nightEmissives.push({ mat: danchiMat, maxIntensity: 1.15, alwaysOn: false });
    const danchiList = [];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        danchiList.push({
          x: -180 + col * 42,
          y: 8.5,
          z: 278 + row * 34,
          w: 28,
          h: 17,
          d: 11,
        });
      }
    }
    this.addInstancedBoxes(danchiList, danchiMat, { collide: true });

    // 川沿いの展望公園＆ベンチ
    this.addBox(3.0, 0.48, 0.75, -24, 0.28, 145, "#78350f", { collide: true, cameraObstacle: false });
    this.interactables.push({ id: "park_bench", label: "河川敷のベンチに座る", x: -24, z: 143.8, radius: 2.6 });

    // 並木道＆公園の大量の木々（InstancedMeshで一括描画）
    const trunks = [];
    const crowns = [];
    for (let x = -340; x <= 340; x += 24) {
      if (Math.abs(x) < 18 || Math.abs(Math.abs(x) - 240) < 16) continue;
      trunks.push({ x, y: 1.7, z: 132, w: 0.55, h: 3.4, d: 0.55 });
      crowns.push({ x, y: 4.5, z: 132, w: 3.8, h: 3.4, d: 3.8 });
      trunks.push({ x, y: 1.7, z: 228, w: 0.55, h: 3.4, d: 0.55 });
      crowns.push({ x, y: 4.5, z: 228, w: 3.8, h: 3.4, d: 3.8 });
    }
    this.addInstancedBoxes(trunks, new THREE.MeshStandardMaterial({ color: "#5c4028", roughness: 0.9 }));
    this.addInstancedBoxes(crowns, new THREE.MeshStandardMaterial({ color: "#2d6a4f", roughness: 0.85 }));
  }

  // ==========================================
  // 14. 【西エリア】閑静な郊外住宅街（80棟超をInstancedMeshで超軽量描画）
  // ==========================================
  buildWestSuburbanHousingDistrict() {
    const houseTex = TextureLab.buildingFacade("house", 3, 2);
    const wallMat = new THREE.MeshStandardMaterial({
      map: houseTex.map,
      emissive: "#ffffff",
      emissiveMap: houseTex.emissiveMap,
      emissiveIntensity: 0,
      roughness: 0.85,
    });
    this.gfx.nightEmissives.push({ mat: wallMat, maxIntensity: 1.0, alwaysOn: false });
    const roofMat = new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.78 });

    const walls = [];
    const roofs = [];
    const xs = [-135, -162, -189, -216, -274, -302, -330, -356];
    const zs = [-115, -88, -60, -32, 32, 60, 88, 112];
    const tints = ["#e7e5e4", "#d6d3d1", "#dbeafe", "#fef3c7", "#e2e8f0"];

    for (const hx of xs) {
      for (const hz of zs) {
        if (Math.abs(hx + 220) < 16 && Math.abs(hz + 18) < 20) continue; // 住宅街の小さな広場を空ける
        const h = 5.4 + ((Math.abs(hx * hz) % 3) * 1.4);
        const w = 11 + (Math.abs(hx) % 4);
        const d = 9.5 + (Math.abs(hz) % 3);
        walls.push({ x: hx, y: h / 2, z: hz, w, h, d, color: tints[(Math.abs(hx + hz)) % tints.length] });
        roofs.push({ x: hx, y: h + 0.35, z: hz, w: w + 0.8, h: 0.7, d: d + 0.8 });
      }
    }
    this.addInstancedBoxes(walls, wallMat, { collide: true });
    this.addInstancedBoxes(roofs, roofMat);

    // 住宅街の小さな憩い広場
    this.addBox(24, 0.12, 22, -220, 0.06, -24, "#5f855c", { castShadow: false, cameraObstacle: false });
    this.addBox(2.4, 0.48, 0.7, -220, 0.26, -26, "#78350f", { collide: true, cameraObstacle: false });
    this.interactables.push({ id: "suburb_bench", label: "住宅街の公園ベンチに座る", x: -220, z: -24.8, radius: 2.5 });
  }

  // ==========================================
  // 15. 【北エリア】物流倉庫街 ＆ 高台の「北の夜景パーキングエリア(PA)」
  // ==========================================
  buildNorthWarehouseAndNightPA() {
    // 物流倉庫群（北東・北西）
    const whTex = TextureLab.buildingFacade("warehouse", 4, 2);
    const whMat = new THREE.MeshStandardMaterial({
      map: whTex.map,
      emissive: "#ffffff",
      emissiveMap: whTex.emissiveMap,
      emissiveIntensity: 0,
      roughness: 0.72,
    });
    this.gfx.nightEmissives.push({ mat: whMat, maxIntensity: 0.7, alwaysOn: false });
    const whList = [];
    for (let x = 60; x <= 200; x += 48) {
      whList.push({ x, y: 6.5, z: -175, w: 34, h: 13, d: 24 });
      whList.push({ x, y: 6.5, z: -285, w: 34, h: 13, d: 24 });
    }
    for (let x = -200; x <= -60; x += 48) {
      whList.push({ x, y: 6.5, z: -175, w: 34, h: 13, d: 24 });
    }
    this.addInstancedBoxes(whList, whMat, { collide: true });

    // 北の夜景パーキングエリア（z = -315..-365）
    this.addBox(74, 0.14, 52, 0, 0.07, -340, "#333942", { isRoad: true, castShadow: false, cameraObstacle: false });
    // PA 休憩棟（24時間自販機コーナー＆トイレ棟風）
    this.addBox(24, 4.6, 12, -14, 2.3, -356, "#1e293b", { collide: true });
    this.addBox(20, 2.4, 0.2, -14, 1.8, -349.8, "#e0f2fe", { nightEmissive: "#bae6fd", nightIntensity: 1.4, alwaysOn: true, cameraObstacle: false });
    this.addSignBoard(14, 1.5, -14, 4.4, -349.7, 0, "CORON NORTH PA", "24H REST AREA • NIGHT VIEW", "#0f172a", "#ffffff", "#f472b6");

    // 夜景展望テラス（都心の摩天楼を一望）
    this.addBox(26, 0.25, 10, 18, 0.16, -326, "#475569", { castShadow: false, cameraObstacle: false });
    this.addBox(26, 0.9, 0.2, 18, 0.65, -321.1, "#94a3b8", { collide: true, cameraObstacle: false });
    this.addBox(3.0, 0.48, 0.72, 18, 0.36, -324, "#78350f", { collide: true, cameraObstacle: false });
    this.interactables.push({ id: "pa_bench", label: "PA展望ベンチで夜景を眺める", x: 18, z: -325.2, radius: 2.8 });
  }

  // ==========================================
  // 16. 配達拠点・タクシー乗り場・各地の自販機
  // ==========================================
  buildJobHubsAndVending() {
    this.addBox(3.4, 2.5, 2.2, -12, 1.25, 13.5, "#ea580c", { collide: true });
    this.addSignBoard(3.2, 0.8, -12, 2.9, 12.3, Math.PI, "CORON EATS", "フード配達バイト", "#431407", "#fff7ed", "#fb923c");
    this.interactables.push({ id: "delivery_hub", label: "フード配達バイトを受ける", x: -12, z: 11.4, radius: 2.8 });

    this.addBox(0.24, 2.8, 0.24, 12, 1.4, -11.5, "#facc15", { collide: true, cameraObstacle: false });
    this.addSignBoard(2.4, 0.75, 12, 2.8, -11.4, 0, "TAXI", "送迎ジョブ開始", "#1e293b", "#fef08a", "#facc15");
    this.interactables.push({ id: "taxi_stand", label: "タクシー送迎バイトを始める", x: 12, z: -10.2, radius: 2.8 });

    const vends = [
      { x: -24.5, z: -11.6, rot: 0 },
      { x: 13.2, z: 11.6, rot: Math.PI },
      { x: -212, z: -26, rot: 0 },
      { x: 158, z: -16, rot: 0 },
      { x: 2, z: -349.5, rot: 0 }, // 夜景PAの深夜自販機！
    ];
    vends.forEach((v, idx) => {
      this.addBox(1.35, 2.15, 0.88, v.x, 1.08, v.z, "#e2e8f0", { collide: true });
      this.addBox(1.12, 1.05, 0.08, v.x, 1.38, v.z + (v.rot === 0 ? 0.43 : -0.43), "#ffffff", {
        nightEmissive: "#bae6fd",
        nightIntensity: 1.8,
        alwaysOn: true,
        castShadow: false,
        cameraObstacle: false,
      });
      this.interactables.push({ id: `vending_${idx}`, type: "vending", label: "自動販売機を見る", x: v.x, z: v.z + (v.rot === 0 ? 1.2 : -1.2), radius: 2.4 });
    });
  }

  // ==========================================
  // 17. 街を歩く市民NPC（10人）＆ 2系統AI走行車（8台）
  // ==========================================
  buildNPCs() {
    const list = [
      { name: "通勤中の会社員", hair: "#1e293b", hairStyle: "short", top: "#334155", bot: "#0f172a", ax: -55, az: -9.1, bx: 55, bz: -9.1, speed: 1.7, line: "駅前、夜になるとネオンが綺麗ですよね。" },
      { name: "カフェ常連の学生", hair: "#4a3228", hairStyle: "long", top: "#ec4899", bot: "#1e293b", ax: 48, az: 9.1, bx: -48, bz: 9.1, speed: 1.55, line: "CAFÉ LUMINAのラテ、バイトの合間によく飲んでます！" },
      { name: "散歩中の住民", hair: "#3f3f46", hairStyle: "medium", top: "#0ea5e9", bot: "#1e293b", ax: -9.1, az: -55, bx: -9.1, bz: 55, speed: 1.4, line: "東の国道に大きなモールができて買い物が便利になりましたね。" },
      { name: "河川敷ランナー", hair: "#18181b", hairStyle: "short", top: "#22c55e", bot: "#111827", ax: -90, az: 138, bx: 90, bz: 138, speed: 2.7, line: "川沿いの風、最高に気持ちいいですよ！" },
      { name: "買い物帰りの住民", hair: "#27272a", hairStyle: "medium", top: "#f59e0b", bot: "#27272a", ax: 9.1, az: 55, bx: 9.1, bz: -55, speed: 1.5, line: "麺屋 暁のラーメン、深夜に食べると沁みるんですよね。" },
      { name: "モール帰りの客", hair: "#5c4033", hairStyle: "long", top: "#a855f7", bot: "#1e293b", ax: 165, az: -26, bx: 215, bz: -26, speed: 1.5, line: "CORON MALL広すぎて一日いられそう。" },
      { name: "深夜ドライブ好き", hair: "#111827", hairStyle: "medium", top: "#1e3a8a", bot: "#111827", ax: -6, az: -338, bx: 24, bz: -338, speed: 1.25, line: "北のPAから見る都心の夜景、静かで落ち着きますよね。" },
      { name: "団地の住民", hair: "#3b3430", hairStyle: "short", top: "#64748b", bot: "#334155", ax: -140, az: 262, bx: -40, bz: 262, speed: 1.35, line: "橋を渡るとすぐ駅前だから住みやすいんですよ。" },
    ];
    list.forEach((c, idx) => {
      const mesh = createHighQualityAvatar({ hairColor: c.hair, hairStyle: c.hairStyle, topColor: c.top, bottomColor: c.bot });
      mesh.position.set(c.ax, 0.14, c.az);
      this.scene.add(mesh);
      this.npcs.push({ ...c, id: `npc_${idx}`, mesh, t: Math.random(), dir: 1 });
    });
  }

  buildAICars() {
    const innerPts = [{ x: -75, z: -75 }, { x: 75, z: -75 }, { x: 75, z: 75 }, { x: -75, z: 75 }];
    const outerPts = [{ x: -236, z: -236 }, { x: 236, z: -236 }, { x: 236, z: 236 }, { x: -236, z: 236 }];
    const specs = [
      { col: "#e2e8f0", pts: innerPts, speed: 10.5 },
      { col: "#ef4444", pts: innerPts, speed: 11.2 },
      { col: "#3b82f6", pts: innerPts, speed: 10.0 },
      { col: "#f59e0b", pts: innerPts, speed: 11.8 },
      { col: "#f8fafc", pts: outerPts, speed: 16.5 },
      { col: "#10b981", pts: outerPts, speed: 17.8 },
      { col: "#ec4899", pts: outerPts, speed: 18.5 },
      { col: "#6366f1", pts: outerPts, speed: 17.0 },
    ];
    specs.forEach((sp, i) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.72, 4.1),
        new THREE.MeshStandardMaterial({ color: sp.col, roughness: 0.24, metalness: 0.55 })
      );
      body.position.y = 0.55;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.62, 0.55, 2.0),
        new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.15, metalness: 0.4 })
      );
      cabin.position.set(0, 1.1, -0.15);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.1), new THREE.MeshBasicMaterial({ color: "#fef9c3" }));
      hl.position.set(0, 0.56, 2.06);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.1), new THREE.MeshBasicMaterial({ color: "#ef4444" }));
      tl.position.set(0, 0.56, -2.06);
      g.add(body, cabin, hl, tl);

      const seg = i % 4;
      const p0 = sp.pts[seg];
      g.position.set(p0.x, 0.04, p0.z);
      this.scene.add(g);
      this.aiCars.push({ mesh: g, seg, t: (i * 0.23) % 1, speed: sp.speed, loopPts: sp.pts });
    });
  }

  buildDestinationBeacon() {
    this.beaconGroup = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.7, 56, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 28;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.3, 2.0, 24),
      new THREE.MeshBasicMaterial({ color: "#7dd3fc", side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.18;
    this.beaconGroup.add(beam, ring);
    this.beaconGroup.visible = false;
    this.scene.add(this.beaconGroup);
  }

  setDestinationBeacon(pos, colorHex = "#38bdf8") {
    if (!pos) {
      this.beaconGroup.visible = false;
      return;
    }
    this.beaconGroup.visible = true;
    this.beaconGroup.position.set(pos.x, 0, pos.z);
    this.beaconGroup.children[0].material.color.set(colorHex);
    this.beaconGroup.children[1].material.color.set(colorHex);
  }

  collidesAt(x, z, r = 0.36) {
    for (const c of this.colliders) {
      if (c.tag === "aptDoor" && this.doorOpen) continue;
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
    }
    return false;
  }

  getNearestInteractable(pos) {
    let best = null;
    let bestDist = Infinity;
    for (const it of this.interactables) {
      const d = Math.hypot(pos.x - it.x, pos.z - it.z);
      if (d < it.radius && d < bestDist) {
        best = it;
        bestDist = d;
      }
    }
    for (const npc of this.npcs) {
      const d = Math.hypot(pos.x - npc.mesh.position.x, pos.z - npc.mesh.position.z);
      if (d < 2.4 && d < bestDist) {
        best = { id: npc.id, label: `${npc.name}に話しかける`, npc };
        bestDist = d;
      }
    }
    return best;
  }

  getAreaLabel(pos) {
    if (pos.x >= -39 && pos.x <= -29 && pos.z >= -31 && pos.z <= -21) return "自宅マンション 101号室";
    if (pos.x >= 17 && pos.x <= 33 && pos.z >= -32 && pos.z <= -20) return "CORON MART 店内";
    if (pos.z <= -305) return "北の夜景パーキングエリア (PA)";
    if (pos.z <= -135) return "北・臨海倉庫ストリート";
    if (pos.z >= 150 && pos.z <= 210) return "中央ライトアップ大橋";
    if (pos.z >= 210) return "南・白樺団地＆河川敷";
    if (pos.z >= 120) return "河川敷ウォーターフロント";
    if (pos.x >= 130) return "東・国道ロードサイド商業街";
    if (pos.x <= -125) return "西・閑静な郊外住宅街";
    if (Math.abs(pos.x) < 18 && Math.abs(pos.z) < 18) return "中央ネオン交差点";
    return "コロン都心・駅前エリア";
  }

  update(dt, playerPos) {
    const nearConbini = Math.hypot(playerPos.x - 25, playerPos.z - -20) < 3.8;
    if (nearConbini && !this.wasNearConbini) this.sound.playConbiniChime();
    this.wasNearConbini = nearConbini;
    const off = nearConbini ? 1.5 : 0;
    this.conbiniDoorL.position.x += (24.1 - off - this.conbiniDoorL.position.x) * Math.min(1, dt * 7);
    this.conbiniDoorR.position.x += (25.9 + off - this.conbiniDoorR.position.x) * Math.min(1, dt * 7);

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
      npc.mesh.position.set(x, 0.14, z);
      npc.mesh.rotation.y = Math.atan2((npc.bx - npc.ax) * npc.dir, (npc.bz - npc.az) * npc.dir);
      // 遠すぎるNPCの関節計算は省いて軽量化
      if (Math.hypot(x - playerPos.x, z - playerPos.z) < 90) {
        animateAvatar(npc.mesh, npc.speed > 2.1 ? "run" : "walk", 1, tNow);
      }
    }

    for (const car of this.aiCars) {
      const distToPlayer = Math.hypot(car.mesh.position.x - playerPos.x, car.mesh.position.z - playerPos.z);
      if (distToPlayer < 7.0) continue;
      const p0 = car.loopPts[car.seg];
      const p1 = car.loopPts[(car.seg + 1) % car.loopPts.length];
      const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      car.t += (car.speed * dt) / segLen;
      if (car.t >= 1) {
        car.t -= 1;
        car.seg = (car.seg + 1) % car.loopPts.length;
      }
      const a = car.loopPts[car.seg];
      const b = car.loopPts[(car.seg + 1) % car.loopPts.length];
      car.mesh.position.set(a.x + (b.x - a.x) * car.t, 0.04, a.z + (b.z - a.z) * car.t);
      car.mesh.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    }

    if (this.beaconGroup && this.beaconGroup.visible) {
      this.beaconGroup.rotation.y += dt * 1.6;
    }
  }
}
