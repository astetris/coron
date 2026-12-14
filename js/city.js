import * as THREE from "three";
import { TextureLab, createHighQualityAvatar, animateAvatar } from "./graphics.js";

export const CITY_SPOTS = [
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
  { id: "park", name: "河川敷公園", x: -64, z: 48, color: "#4ade80" },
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
    this.signalPhase = 0; // 0:東西青, 1:東西黄, 2:南北青, 3:南北黄

    this.buildGroundAndRoads();
    this.buildSignalsAndProps();
    this.buildApartment();
    this.buildConbini();
    this.buildCafe();
    this.buildRamenShop();
    this.buildApparelShop();
    this.buildFurnitureShop();
    this.buildCarDealer();
    this.buildRealtyOffice();
    this.buildSkylineAndDistricts();
    this.buildWaterfrontPark();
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
    if (opts.isRoad) {
      this.gfx.roadMaterials.push(mat);
    }
    return mesh;
  }

  addSignBoard(w, h, x, y, z, rotY, title, sub, bg, fg, accent) {
    const tex = TextureLab.shopSign(title, sub, bg, fg, accent);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: tex,
      emissiveIntensity: 0.75,
      roughness: 0.35,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    this.scene.add(mesh);
    this.gfx.nightEmissives.push({ mat, maxIntensity: 1.25, alwaysOn: true });
    return mesh;
  }

  // ==========================================
  // 1. 地面・メイン大通り・外周環状道路・歩道
  // ==========================================
  buildGroundAndRoads() {
    // 都市ベース地面（220m x 220m）
    this.addBox(230, 0.5, 230, 0, -0.25, 0, "#3b4340", { castShadow: false, cameraObstacle: false });

    // 外周の自然な境界ガードウォール
    this.addBox(216, 2.4, 0.8, 0, 1.2, -108, "#334155", { collide: true });
    this.addBox(216, 2.4, 0.8, 0, 1.2, 108, "#334155", { collide: true });
    this.addBox(0.8, 2.4, 216, -108, 1.2, 0, "#334155", { collide: true });
    this.addBox(0.8, 2.4, 216, 108, 1.2, 0, "#334155", { collide: true });

    // 中央メイン大通り（東西・南北、幅14m）
    const roadEW = TextureLab.asphalt(24, 2);
    const roadNS = TextureLab.asphalt(2, 24);
    this.addBox(212, 0.06, 14, 0, 0.03, 0, "#ffffff", { map: roadEW, isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(14, 0.06, 212, 0, 0.032, 0, "#ffffff", { map: roadNS, isRoad: true, castShadow: false, cameraObstacle: false });

    // 外周ドライブ環状道路（x = ±76, z = ±76、幅11m）
    const ringH = TextureLab.asphalt(18, 2);
    const ringV = TextureLab.asphalt(2, 18);
    this.addBox(164, 0.055, 11, 0, 0.028, -76, "#ffffff", { map: ringH, isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(164, 0.055, 11, 0, 0.028, 76, "#ffffff", { map: ringH, isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(11, 0.055, 164, -76, 0.029, 0, "#ffffff", { map: ringV, isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(11, 0.055, 164, 76, 0.029, 0, "#ffffff", { map: ringV, isRoad: true, castShadow: false, cameraObstacle: false });

    // 歩道（点字ブロック付きタイル）
    const swH = TextureLab.sidewalk(32, 1);
    const swV = TextureLab.sidewalk(1, 32);
    this.addBox(210, 0.14, 3.2, 0, 0.07, -8.6, "#ffffff", { map: swH, castShadow: false, cameraObstacle: false });
    this.addBox(210, 0.14, 3.2, 0, 0.07, 8.6, "#ffffff", { map: swH, castShadow: false, cameraObstacle: false });
    this.addBox(3.2, 0.14, 210, -8.6, 0.071, 0, "#ffffff", { map: swV, castShadow: false, cameraObstacle: false });
    this.addBox(3.2, 0.14, 210, 8.6, 0.071, 0, "#ffffff", { map: swV, castShadow: false, cameraObstacle: false });

    // 車線白線・中央破線
    for (let v = -96; v <= 96; v += 7) {
      if (Math.abs(v) < 11 || Math.abs(Math.abs(v) - 76) < 8) continue;
      this.addBox(3.4, 0.07, 0.22, v, 0.04, 0, "#f1f5f9", { castShadow: false, cameraObstacle: false });
      this.addBox(0.22, 0.07, 3.4, 0, 0.04, v, "#f1f5f9", { castShadow: false, cameraObstacle: false });
    }

    // 中央スクランブル交差点の横断歩道
    for (let i = -5; i <= 5; i++) {
      this.addBox(0.65, 0.075, 2.8, i * 1.15, 0.042, -9.2, "#f8fafc", { castShadow: false, cameraObstacle: false });
      this.addBox(0.65, 0.075, 2.8, i * 1.15, 0.042, 9.2, "#f8fafc", { castShadow: false, cameraObstacle: false });
      this.addBox(2.8, 0.075, 0.65, -9.2, 0.042, i * 1.15, "#f8fafc", { castShadow: false, cameraObstacle: false });
      this.addBox(2.8, 0.075, 0.65, 9.2, 0.042, i * 1.15, "#f8fafc", { castShadow: false, cameraObstacle: false });
    }
  }

  // ==========================================
  // 2. 信号機・街灯・ネオンアーチ
  // ==========================================
  buildSignalsAndProps() {
    // 交差点の4隅に信号機を配置
    const corners = [
      { x: -8.5, z: -8.5, axis: "ew" },
      { x: 8.5, z: 8.5, axis: "ew" },
      { x: 8.5, z: -8.5, axis: "ns" },
      { x: -8.5, z: 8.5, axis: "ns" },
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

    // モダン街灯（夜になると暖色＆クールLEDが点灯）
    const lampPositions = [
      [-55, -10.2], [-30, -10.2], [-15, -10.2], [15, -10.2], [35, -10.2], [58, -10.2],
      [-55, 10.2], [-30, 10.2], [15, 10.2], [35, 10.2], [58, 10.2],
      [-10.2, -35], [-10.2, 35], [10.2, -35], [10.2, 35],
    ];
    for (const [lx, lz] of lampPositions) {
      this.addBox(0.18, 6.8, 0.18, lx, 3.4, lz, "#475569", { collide: true, cameraObstacle: false });
      this.addBox(1.1, 0.14, 0.24, lx, 6.75, lz, "#94a3b8", { cameraObstacle: false });
      this.addBox(0.55, 0.12, 0.2, lx, 6.65, lz, "#fff7ed", {
        nightEmissive: "#fde68a",
        nightIntensity: 2.2,
        castShadow: false,
        cameraObstacle: false,
      });
      // ライト数を抑えつつ明るい光溜まりを作る
      if (Math.abs(lx) <= 40 && Math.abs(lz) <= 40) {
        const pt = new THREE.PointLight("#ffe8b6", 0, 22);
        pt.position.set(lx, 6.2, lz);
        pt.userData.baseIntensity = 2.6;
        this.scene.add(pt);
        this.gfx.nightLights.push(pt);
      }
    }
  }

  // ==========================================
  // 3. 自宅モダンマンション（1階角部屋シームレス入退室）
  // 範囲: x = -39..-29, z = -31..-21（初期座標 -34, -26）
  // ==========================================
  buildApartment() {
    const wood = TextureLab.woodFloor(4, 4);
    this.addBox(10.2, 0.16, 10.2, -34, 0.08, -26, "#ffffff", { map: wood, castShadow: false, cameraObstacle: false });
    // 天井 & 上階タワーマンション外観
    this.addBox(10.6, 0.3, 10.6, -34, 3.55, -26, "#e2e8f0", { cameraObstacle: true });
    const upperTex = TextureLab.buildingFacade("modern", 4, 6);
    this.addBox(10.4, 15, 10.4, -34, 11.2, -26, "#ffffff", { map: upperTex.map, emissiveMap: upperTex.emissiveMap, nightIntensity: 1.1 });

    // 1階壁（北・西・東）
    this.addBox(10.2, 3.4, 0.28, -34, 1.8, -31, "#f1f5f9", { collide: true });
    this.addBox(0.28, 3.4, 10.2, -39, 1.8, -26, "#f1f5f9", { collide: true });
    this.addBox(0.28, 3.4, 10.2, -29, 1.8, -26, "#f1f5f9", { collide: true });
    // 南壁（玄関ドア開口 x = -34.7..-33.3）
    this.addBox(4.3, 3.4, 0.28, -36.85, 1.8, -21, "#e2e8f0", { collide: true });
    this.addBox(4.3, 3.4, 0.28, -31.15, 1.8, -21, "#e2e8f0", { collide: true });
    this.addBox(1.6, 1.0, 0.28, -34, 3.0, -21, "#e2e8f0", { cameraObstacle: true });
    // 大型パノラマ窓
    this.addBox(2.8, 1.8, 0.32, -31.2, 1.85, -21, "#bae6fd", { transparent: true, opacity: 0.35, castShadow: false, cameraObstacle: false });

    this.addSignBoard(3.8, 0.75, -36.6, 3.1, -20.8, 0, "RESIDENCE CORON", "MY ROOM 101", "#1e293b", "#ffffff", "#38bdf8");

    // 玄関ドア（開閉）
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

    // 室内照明（間接照明風＋シーリング）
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

    // クローゼット（着替え）
    this.addBox(1.5, 2.2, 0.65, -37.8, 1.15, -22.2, "#475569", { collide: true });
    this.interactables.push({ id: "room_closet", label: "クローゼットで着替える", x: -37.2, z: -23.0, radius: 2.2 });

    // 冷蔵庫・ミニキッチン
    this.addBox(0.85, 1.85, 0.85, -29.8, 1.0, -22.5, "#e2e8f0", { collide: true });

    // 模様替え・着座・PC操作用インタラクト（家具位置と同期）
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
      // plant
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
  // 4. 24時間営業コンビニ「CORON MART」
  // ==========================================
  buildConbini() {
    this.addBox(22, 0.08, 12, 25, 0.04, -14, "#3b424d", { isRoad: true, castShadow: false, cameraObstacle: false });
    this.addBox(16, 0.14, 12, 25, 0.07, -26, "#e2e8f0", { castShadow: false, cameraObstacle: false });
    this.addBox(16.6, 0.4, 12.6, 25, 3.8, -26, "#f8fafc", { cameraObstacle: true });

    this.addSignBoard(14, 1.0, 25, 3.6, -19.6, 0, "CORON MART 24h", "FOOD • COFFEE • ATM • PART-TIME", "#0f172a", "#ffffff", "#22c55e");

    // 壁
    this.addBox(16, 3.7, 0.28, 25, 1.9, -32, "#e2e8f0", { collide: true });
    this.addBox(0.28, 3.7, 12, 17, 1.9, -26, "#e2e8f0", { collide: true });
    this.addBox(0.28, 3.7, 12, 33, 1.9, -26, "#e2e8f0", { collide: true });
    this.addBox(6.2, 3.7, 0.2, 20.1, 1.9, -20, "#bae6fd", { collide: true, transparent: true, opacity: 0.4 });
    this.addBox(6.2, 3.7, 0.2, 29.9, 1.9, -20, "#bae6fd", { collide: true, transparent: true, opacity: 0.4 });

    // 自動ドア
    this.conbiniDoorL = this.addBox(1.8, 2.6, 0.1, 24.1, 1.35, -20, "#e0f2fe", { transparent: true, opacity: 0.55, cameraObstacle: false });
    this.conbiniDoorR = this.addBox(1.8, 2.6, 0.1, 25.9, 1.35, -20, "#e0f2fe", { transparent: true, opacity: 0.55, cameraObstacle: false });

    const cLight = new THREE.PointLight("#f0f9ff", 1.8, 20);
    cLight.position.set(25, 3.3, -26);
    this.scene.add(cLight);

    // 棚・ATM・レジ・店員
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

  // ==========================================
  // 5. 駅前カフェ「CAFÉ LUMINA」
  // ==========================================
  buildCafe() {
    this.addBox(12, 4.4, 11, -15, 2.2, -28, "#292524", { collide: true });
    this.addBox(12.4, 0.3, 11.4, -15, 4.5, -28, "#1c1917");
    this.addBox(10.5, 2.8, 0.2, -15, 1.8, -22.4, "#fef3c7", { nightEmissive: "#fde68a", nightIntensity: 1.0, alwaysOn: true, cameraObstacle: false });
    this.addSignBoard(8.2, 1.1, -15, 3.9, -22.3, 0, "CAFÉ LUMINA", "SPECIALTY COFFEE & SWEETS", "#1c1917", "#fef3c7", "#f472b6");

    // テラス席
    this.addBox(1.4, 0.72, 1.4, -18, 0.36, -19.2, "#78350f", { collide: true, cameraObstacle: false });
    this.addBox(1.4, 0.72, 1.4, -12, 0.36, -19.2, "#78350f", { collide: true, cameraObstacle: false });

    this.interactables.push({ id: "cafe_shop", label: "CAFÉ LUMINAで注文する", x: -15, z: -21.2, radius: 2.8 });
    this.interactables.push({ id: "cafe_work", label: "バリスタのバイトをする", x: -11.2, z: -21.2, radius: 2.5 });
    this.interactables.push({ id: "cafe_seat", label: "カフェのテラス席に座る", x: -18, z: -18.2, radius: 2.1 });
  }

  // ==========================================
  // 6. ラーメン屋「麺屋 暁」
  // ==========================================
  buildRamenShop() {
    this.addBox(12, 4.2, 10, 24, 2.1, 22, "#3f2e26", { collide: true });
    this.addSignBoard(7.5, 1.1, 24, 3.6, 16.9, Math.PI, "麺屋 暁", "深夜営業・濃厚豚骨＆醤油", "#7f1d1d", "#fef2f2", "#fbbf24");
    this.addBox(0.5, 0.8, 0.5, 20, 2.3, 16.6, "#ef4444", { nightEmissive: "#f87171", nightIntensity: 1.8, alwaysOn: true, cameraObstacle: false });
    this.addBox(0.5, 0.8, 0.5, 28, 2.3, 16.6, "#ef4444", { nightEmissive: "#f87171", nightIntensity: 1.8, alwaysOn: true, cameraObstacle: false });
    this.interactables.push({ id: "ramen_shop", label: "麺屋 暁で食事する", x: 24, z: 15.6, radius: 3.0 });
  }

  // ==========================================
  // 7. アパレル＆ヘアサロン「STYLE LAB」
  // ==========================================
  buildApparelShop() {
    const f = TextureLab.buildingFacade("glass", 4, 3);
    this.addBox(14, 5.2, 11, -27, 2.6, 22, "#ffffff", { map: f.map, emissiveMap: f.emissiveMap, collide: true, nightIntensity: 1.2 });
    this.addSignBoard(9.2, 1.15, -27, 4.5, 16.4, Math.PI, "STYLE LAB", "FASHION & HAIR SALON", "#1e1b4b", "#ffffff", "#c084fc");
    this.interactables.push({ id: "apparel_shop", label: "STYLE LAB（服・髪型購入）", x: -27, z: 15.2, radius: 3.2 });
  }

  // ==========================================
  // 8. インテリア家具ストア「MODERN HOME」
  // ==========================================
  buildFurnitureShop() {
    const f = TextureLab.buildingFacade("modern", 5, 3);
    this.addBox(14, 5.0, 12, 52, 2.5, -22, "#ffffff", { map: f.map, emissiveMap: f.emissiveMap, collide: true, nightIntensity: 1.0 });
    this.addSignBoard(9.5, 1.15, 52, 4.3, -15.9, 0, "MODERN HOME", "INTERIOR & FURNITURE", "#134e4a", "#f0fdfa", "#2dd4bf");
    this.interactables.push({ id: "furniture_shop", label: "MODERN HOME（家具を買う）", x: 52, z: -14.6, radius: 3.2 });
  }

  // ==========================================
  // 9. カー＆バイクディーラー「NEO MOTORS」
  // ==========================================
  buildCarDealer() {
    const f = TextureLab.buildingFacade("cyber", 5, 3);
    this.addBox(16, 5.6, 13, 52, 2.8, 25, "#ffffff", { map: f.map, emissiveMap: f.emissiveMap, collide: true, nightIntensity: 1.4 });
    this.addSignBoard(11.5, 1.25, 52, 5.0, 18.4, Math.PI, "NEO MOTORS", "CAR • BIKE • CUSTOM GARAGE", "#0c1528", "#ffffff", "#38bdf8");
    this.interactables.push({ id: "vehicle_dealer", label: "NEO MOTORS（車・バイク購入＆召喚）", x: 52, z: 17.0, radius: 3.6 });
  }

  // ==========================================
  // 10. 不動産・店舗投資オフィス「CORON REALTY」
  // ==========================================
  buildRealtyOffice() {
    const f = TextureLab.buildingFacade("office", 5, 6);
    this.addBox(13, 14, 12, -52, 7.0, -25, "#ffffff", { map: f.map, emissiveMap: f.emissiveMap, collide: true, nightIntensity: 1.2 });
    this.addSignBoard(9.5, 1.1, -52, 3.8, -18.9, 0, "CORON REALTY", "不動産・店舗オーナー投資", "#1e293b", "#fef9c3", "#facc15");
    this.interactables.push({ id: "realty_office", label: "CORON REALTY（物件購入・家賃回収）", x: -52, z: -17.5, radius: 3.2 });
  }

  // ==========================================
  // 11. 高層ビル群・巨大ネオンビジョン（NTE/ANANTA風の都市感）
  // ==========================================
  buildSkylineAndDistricts() {
    const towers = [
      // [x, z, w, h, d, style, neonAccent]
      [-22, -52, 16, 30, 14, "cyber", "#38bdf8"],
      [24, -52, 18, 36, 15, "glass", "#f472b6"],
      [54, -52, 16, 26, 14, "office", "#a78bfa"],
      [-54, -52, 15, 24, 14, "modern", "#34d399"],
      [24, 52, 18, 28, 15, "cyber", "#fb7185"],
      [54, 52, 16, 22, 14, "glass", "#38bdf8"],
      [-24, 52, 16, 20, 14, "office", "#fbbf24"],
      [92, -32, 14, 34, 18, "glass", "#38bdf8"],
      [92, 24, 14, 28, 18, "cyber", "#c084fc"],
      [-92, -32, 14, 26, 18, "office", "#60a5fa"],
      [0, -94, 26, 42, 14, "cyber", "#38bdf8"],
    ];

    for (const [x, z, w, h, d, style, accent] of towers) {
      const f = TextureLab.buildingFacade(style, 6, Math.max(4, Math.floor(h / 3.5)));
      this.addBox(w, h, d, x, h / 2, z, "#ffffff", {
        map: f.map,
        emissiveMap: f.emissiveMap,
        collide: true,
        nightIntensity: 1.35,
        roughness: style === "glass" ? 0.25 : 0.72,
        metalness: style === "glass" ? 0.35 : 0.1,
      });
      // 屋上ネオンライン
      this.addBox(w + 0.2, 0.32, d + 0.2, x, h - 0.3, z, accent, {
        nightEmissive: accent,
        nightIntensity: 2.0,
        alwaysOn: true,
        castShadow: false,
        cameraObstacle: false,
      });
    }

    // 駅前巨大LEDビジョン
    this.addSignBoard(14, 6.2, 24, 12, -44.3, 0, "WELCOME TO CORON", "24H REALTIME OPEN WORLD CITY", "#090d1a", "#ffffff", "#38bdf8");
    this.addSignBoard(12, 5.2, -22, 11, -44.8, 0, "CORON LIVE", "DRIVE • WORK • RELAX", "#1a0b2e", "#fdf4ff", "#f472b6");
  }

  // ==========================================
  // 12. 河川敷＆ウォーターフロント公園（南西）
  // ==========================================
  buildWaterfrontPark() {
    // 芝生エリア
    this.addBox(52, 0.12, 52, -58, 0.06, 46, "#4d7850", { castShadow: false, cameraObstacle: false });
    // 川・池（水面の光沢表現）
    const water = this.addBox(16, 0.08, 60, -94, 0.02, 50, "#1e4b6e", {
      roughness: 0.12,
      metalness: 0.55,
      transparent: true,
      opacity: 0.88,
      castShadow: false,
      cameraObstacle: false,
    });
    this.gfx.roadMaterials.push(water.material);

    // 公園のベンチ（座って夜景・川を眺められる）
    this.addBox(2.6, 0.48, 0.72, -62, 0.26, 46, "#78350f", { collide: true, cameraObstacle: false });
    this.addBox(2.6, 0.5, 0.14, -62, 0.7, 46.3, "#78350f", { cameraObstacle: false });
    this.interactables.push({ id: "park_bench", label: "河川敷のベンチに座る", x: -62, z: 45.0, radius: 2.4 });

    // 公園の木々
    const trees = [
      [-48, 32], [-58, 30], [-72, 34], [-48, 58], [-68, 60], [-54, 48], [-82, 42], [-82, 58],
    ];
    for (const [tx, tz] of trees) {
      this.addBox(0.55, 3.0, 0.55, tx, 1.5, tz, "#5c4028", { collide: true, cameraObstacle: false });
      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.2),
        new THREE.MeshStandardMaterial({ color: "#2d6a4f", roughness: 0.85 })
      );
      crown.position.set(tx, 4.1, tz);
      crown.castShadow = true;
      this.scene.add(crown);
    }
  }

  // ==========================================
  // 13. 配達拠点・タクシー乗り場・自販機
  // ==========================================
  buildJobHubsAndVending() {
    // フード配達ステーション
    this.addBox(3.4, 2.5, 2.2, -12, 1.25, 13.5, "#ea580c", { collide: true });
    this.addSignBoard(3.2, 0.8, -12, 2.9, 12.3, Math.PI, "CORON EATS", "フード配達バイト", "#431407", "#fff7ed", "#fb923c");
    this.interactables.push({ id: "delivery_hub", label: "フード配達バイトを受ける", x: -12, z: 11.4, radius: 2.8 });

    // タクシー乗り場
    this.addBox(0.24, 2.8, 0.24, 12, 1.4, -11.5, "#facc15", { collide: true, cameraObstacle: false });
    this.addSignBoard(2.4, 0.75, 12, 2.8, -11.4, 0, "TAXI", "送迎ジョブ開始", "#1e293b", "#fef08a", "#facc15");
    this.interactables.push({ id: "taxi_stand", label: "タクシー送迎バイトを始める", x: 12, z: -10.2, radius: 2.8 });

    // 自販機3台（自宅近く・駅前・公園）
    const vends = [
      { x: -24.5, z: -11.6, rot: 0 },
      { x: 13.2, z: 11.6, rot: Math.PI },
      { x: -46, z: 38, rot: 0 },
    ];
    vends.forEach((v, idx) => {
      this.addBox(1.35, 2.15, 0.88, v.x, 1.08, v.z, "#e2e8f0", { collide: true });
      this.addBox(1.12, 1.05, 0.08, v.x, 1.38, v.z + (v.rot === 0 ? 0.43 : -0.43), "#ffffff", {
        nightEmissive: "#bae6fd",
        nightIntensity: 1.7,
        alwaysOn: true,
        castShadow: false,
        cameraObstacle: false,
      });
      this.interactables.push({ id: `vending_${idx}`, type: "vending", label: "自動販売機を見る", x: v.x, z: v.z + (v.rot === 0 ? 1.1 : -1.1), radius: 2.3 });
    });
  }

  // ==========================================
  // 14. 街を歩く市民NPC & 環状道路のAI走行車
  // ==========================================
  buildNPCs() {
    const list = [
      { name: "通勤中の会社員", hair: "#1e293b", top: "#334155", bot: "#0f172a", ax: -48, az: -8.6, bx: 48, bz: -8.6, speed: 1.7, line: "駅前、夜になるとネオンが綺麗ですよね。" },
      { name: "カフェ常連の学生", hair: "#4a3228", top: "#ec4899", bot: "#1e293b", ax: 44, az: 8.6, bx: -44, bz: 8.6, speed: 1.55, line: "CAFÉ LUMINAのラテ、バイトの合間によく飲んでます！" },
      { name: "散歩中の住民", hair: "#3f3f46", top: "#0ea5e9", bot: "#1e293b", ax: -8.6, az: -42, bx: -8.6, bz: 42, speed: 1.4, line: "NEO MOTORSに新しいスーパーカーが入ったらしいですよ。" },
      { name: "ランニング中のランナー", hair: "#18181b", top: "#22c55e", bot: "#111827", ax: -46, az: 38, bx: -74, bz: 58, speed: 2.6, line: "河川敷の風、最高に気持ちいいですよ！" },
      { name: "買い物帰りの住民", hair: "#27272a", top: "#f59e0b", bot: "#27272a", ax: 8.6, az: 42, bx: 8.6, bz: -42, speed: 1.5, line: "麺屋 暁のラーメン、深夜に食べると沁みるんですよね。" },
    ];
    list.forEach((c, idx) => {
      const mesh = createHighQualityAvatar({ hairColor: c.hair, topColor: c.top, bottomColor: c.bot });
      mesh.position.set(c.ax, 0.14, c.az);
      this.scene.add(mesh);
      this.npcs.push({ ...c, id: `npc_${idx}`, mesh, t: Math.random(), dir: 1 });
    });
  }

  buildAICars() {
    const colors = ["#e2e8f0", "#ef4444", "#3b82f6", "#f59e0b"];
    // 外周環状道路をぐるっと周回するウェイポイント
    const loopPts = [
      { x: -73, z: -73 },
      { x: 73, z: -73 },
      { x: 73, z: 73 },
      { x: -73, z: 73 },
    ];
    colors.forEach((col, i) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.72, 4.0),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.25, metalness: 0.55 })
      );
      body.position.y = 0.55;
      body.castShadow = true;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.62, 0.55, 2.0),
        new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.15, metalness: 0.4 })
      );
      cabin.position.set(0, 1.1, -0.15);
      const hl = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.16, 0.1),
        new THREE.MeshBasicMaterial({ color: "#fef9c3" })
      );
      hl.position.set(0, 0.56, 2.01);
      const tl = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.16, 0.1),
        new THREE.MeshBasicMaterial({ color: "#ef4444" })
      );
      tl.position.set(0, 0.56, -2.01);
      g.add(body, cabin, hl, tl);

      const seg = i % loopPts.length;
      const p0 = loopPts[seg];
      g.position.set(p0.x, 0.04, p0.z);
      this.scene.add(g);
      this.aiCars.push({ mesh: g, seg, t: 0.15 + i * 0.18, speed: 9.5 + i * 0.7, loopPts });
    });
  }

  // 配達・タクシー用の目的地光の柱ビーコン
  buildDestinationBeacon() {
    this.beaconGroup = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.35, 36, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 18;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.6, 24),
      new THREE.MeshBasicMaterial({ color: "#7dd3fc", side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.16;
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
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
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
    if (pos.x <= -40 && pos.z >= 20) return "河川敷ウォーターフロント公園";
    if (Math.abs(pos.x) < 16 && Math.abs(pos.z) < 16) return "中央ネオン交差点";
    if (pos.z < -12) return "駅前商業ストリート";
    if (pos.x > 36) return "ロードサイド・モーター街";
    return "コロン・シティ";
  }

  update(dt, playerPos) {
    // コンビニ自動ドア
    const nearConbini = Math.hypot(playerPos.x - 25, playerPos.z - -20) < 3.8;
    if (nearConbini && !this.wasNearConbini) this.sound.playConbiniChime();
    this.wasNearConbini = nearConbini;
    const off = nearConbini ? 1.5 : 0;
    this.conbiniDoorL.position.x += (24.1 - off - this.conbiniDoorL.position.x) * Math.min(1, dt * 7);
    this.conbiniDoorR.position.x += (25.9 + off - this.conbiniDoorR.position.x) * Math.min(1, dt * 7);

    // 信号機サイクル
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

    // 市民NPC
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
      animateAvatar(npc.mesh, npc.speed > 2.1 ? "run" : "walk", 1, tNow);
    }

    // AI走行車（プレイヤーが近いと減速して安全停止）
    for (const car of this.aiCars) {
      const distToPlayer = Math.hypot(car.mesh.position.x - playerPos.x, car.mesh.position.z - playerPos.z);
      if (distToPlayer < 6.5) continue;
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

    // 目的地ビーコンの回転アニメーション
    if (this.beaconGroup && this.beaconGroup.visible) {
      this.beaconGroup.rotation.y += dt * 1.6;
    }
  }
}
