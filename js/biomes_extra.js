import * as THREE from "three";
import { TextureLab } from "./graphics.js";

export function buildJapaneseBiomesAndExtraShops(city, gfx) {
  const scene = gfx.scene;
  let lighthouseBeam = null;
  const waveStrips = [];

  // ==========================================
  // 1. 【南東】港・コンテナ埠頭・ガントリークレーン・大型船・灯台・海鮮市場
  // 範囲: x = 130..960, z = 420..565
  // ==========================================
  // コンクリート岸壁エプロン
  city.addBox(820, 0.35, 115, 540, 0.16, 466, "#57606d", { castShadow: false, cameraObstacle: false });
  // 岸壁の黄黒安全ライン
  city.addBox(820, 0.06, 1.2, 540, 0.35, 521.5, "#facc15", { castShadow: false, cameraObstacle: false });

  // 巨大赤白ガントリークレーン 4基
  const craneRed = new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.45, metalness: 0.35 });
  const craneWhite = new THREE.MeshStandardMaterial({ color: "#f1f5f9", roughness: 0.45, metalness: 0.3 });
  for (const gx of [360, 440, 520, 620]) {
    const g = new THREE.Group();
    // 4本脚
    for (const [lx, lz] of [[-7, -6], [7, -6], [-7, 6], [7, 6]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 34, 1.4), craneRed);
      leg.position.set(lx, 17, lz);
      g.add(leg);
    }
    // 水平ブーム（海側へ大きくせり出す）
    const boom = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.4, 52), craneWhite);
    boom.position.set(0, 29, 14);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(16, 1.6, 14), craneRed);
    topBar.position.set(0, 34.5, 0);
    // 吊りケーブル
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 16, 6), new THREE.MeshStandardMaterial({ color: "#1e293b" }));
    cable.position.set(0, 20, 26);
    g.add(boom, topBar, cable);
    g.position.set(gx, 0.3, 506);
    scene.add(g);
  }

  // カラフルな積み上げ輸送コンテナ群（InstancedMeshで超軽量・約180個）
  const containers = [];
  const contCols = ["#dc2626", "#2563eb", "#ea580c", "#059669", "#0891b2", "#4f46e5", "#d97706"];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 14; col++) {
      const cx = 335 + col * 24 + (row % 2) * 3;
      const cz = 432 + row * 19;
      const stack = 1 + ((row * 7 + col * 3) % 3);
      for (let st = 0; st < stack; st++) {
        containers.push({
          x: cx,
          y: 0.35 + 1.55 + st * 3.1,
          z: cz,
          w: 12.2,
          h: 3.0,
          d: 4.8,
          color: contCols[(row * 5 + col + st * 2) % contCols.length],
        });
      }
    }
  }
  city.addInstancedBoxes(containers, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.55, metalness: 0.25 }), { collide: true });

  // 停泊中の巨大コンテナ船 (x=475, z=548)
  const ship = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(128, 12, 24), new THREE.MeshStandardMaterial({ color: "#991b1b", roughness: 0.5 }));
  hull.position.y = 5.2;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(126, 2, 24.4), new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.6 }));
  deck.position.y = 11.4;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(16, 22, 22), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.4 }));
  bridge.position.set(44, 22, 0);
  const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(16.4, 2.2, 22.4), new THREE.MeshStandardMaterial({ color: "#0f172a", emissive: "#38bdf8", emissiveIntensity: 1.4 }));
  bridgeWin.position.set(44, 28, 0);
  ship.add(hull, deck, bridge, bridgeWin);
  for (let i = 0; i < 6; i++) {
    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(13, 6.2, 18),
      new THREE.MeshStandardMaterial({ color: contCols[i % contCols.length], roughness: 0.5 })
    );
    cargo.position.set(-46 + i * 15, 15.4, 0);
    ship.add(cargo);
  }
  ship.position.set(475, 0, 548);
  scene.add(ship);

  // 白い大型旅客フェリー (x=235, z=544)
  const ferry = new THREE.Group();
  const fHull = new THREE.Mesh(new THREE.BoxGeometry(66, 7.5, 16), new THREE.MeshStandardMaterial({ color: "#1d4ed8", roughness: 0.35 }));
  fHull.position.y = 3.2;
  const fUpper = new THREE.Mesh(new THREE.BoxGeometry(58, 9.5, 15.2), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.3 }));
  fUpper.position.y = 11.2;
  const fWin = new THREE.Mesh(new THREE.BoxGeometry(52, 1.8, 15.4), new THREE.MeshStandardMaterial({ color: "#fef3c7", emissive: "#fde68a", emissiveIntensity: 1.6 }));
  fWin.position.y = 12.2;
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 6.5, 12), new THREE.MeshStandardMaterial({ color: "#ef4444" }));
  funnel.position.set(12, 18.5, 0);
  ferry.add(fHull, fUpper, fWin, funnel);
  ferry.position.set(235, 0, 544);
  scene.add(ferry);

  // コロン灯台（赤白ストライプ＋回転サーチライト）
  const lhX = 148, lhZ = 508;
  city.addBox(8, 2, 8, lhX, 1, lhZ, "#64748b", { collide: true });
  for (let i = 0; i < 6; i++) {
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2 - i * 0.14, 2.34 - i * 0.14, 4.2, 16),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? "#f8fafc" : "#dc2626", roughness: 0.35 })
    );
    cyl.position.set(lhX, 3.8 + i * 4.2, lhZ);
    scene.add(cyl);
  }
  const lampOrb = new THREE.Mesh(
    new THREE.SphereGeometry(1.5, 14, 14),
    new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#fef08a", emissiveIntensity: 3.8 })
  );
  lampOrb.position.set(lhX, 29.2, lhZ);
  scene.add(lampOrb);
  lighthouseBeam = new THREE.Group();
  lighthouseBeam.position.set(lhX, 29.2, lhZ);
  const beamCone = new THREE.Mesh(
    new THREE.ConeGeometry(8, 95, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: "#fef9c3", transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
  );
  beamCone.rotation.z = Math.PI / 2;
  beamCone.position.x = 48;
  lighthouseBeam.add(beamCone);
  scene.add(lighthouseBeam);

  // 港の海鮮市場「ベイサイド市場」 (x=255, z=446)
  city.addBox(34, 7.5, 22, 255, 3.9, 446, "#1e3a5f", { collide: true });
  city.addSignBoard(20, 2.6, 255, 6.8, 434.7, Math.PI, "港の海鮮市場", "FRESH SEAFOOD • 海鮮丼・浜焼き", "#0c4a6e", "#ffffff", "#38bdf8");
  city.interactables.push({ id: "harbor_market", label: "港の海鮮市場でグルメを買う", x: 255, z: 431.5, radius: 4.5 });

  // ==========================================
  // 2. 【南西】浜辺・サンセットビーチ・ヤシの木・波・木製桟橋・海の家
  // 範囲: x = -980..-80, z = 445..565
  // ==========================================
  // 黄金の砂浜
  city.addBox(880, 0.24, 82, -520, 0.1, 486, "#e5c998", { roughness: 0.94, castShadow: false, cameraObstacle: false });
  // 海沿いボードウォーク遊歩道
  city.addBox(880, 0.34, 7.5, -520, 0.17, 444, "#92623a", { castShadow: false, cameraObstacle: false });

  // 動く白波ライン（3本のさざ波が岸を行き来する）
  for (let i = 0; i < 3; i++) {
    const wMesh = new THREE.Mesh(
      new THREE.BoxGeometry(860, 0.08, 2.2),
      new THREE.MeshBasicMaterial({ color: "#e0f2fe", transparent: true, opacity: 0.48 - i * 0.1 })
    );
    wMesh.position.set(-520, 0.08, 521 + i * 3.5);
    scene.add(wMesh);
    waveStrips.push({ mesh: wMesh, baseZ: 521 + i * 3.5, phase: i * 1.9 });
  }

  // 海の上へ歩いて出られる木製桟橋 (x = -320, z = 515..570)
  city.addBox(6.8, 0.42, 58, -320, 0.45, 542, "#8c5b34", { castShadow: false, cameraObstacle: false });
  for (let pz = 520; pz <= 568; pz += 10) {
    city.addBox(0.32, 1.1, 0.32, -323.1, 1.0, pz, "#5c3b20", { cameraObstacle: false });
    city.addBox(0.32, 1.1, 0.32, -316.9, 1.0, pz, "#5c3b20", { cameraObstacle: false });
  }
  city.interactables.push({ id: "pier_view", label: "桟橋の先端で海風を感じる", x: -320, z: 566, radius: 3.5 });

  // 海の家「SUNSET BEACH」 (x = -268, z = 468)
  city.addBox(16, 4.2, 10, -268, 2.2, 468, "#fef3c7", { collide: true });
  city.addBox(17.2, 0.4, 11.4, -268, 4.4, 468, "#0284c7");
  city.addSignBoard(11, 1.6, -268, 3.8, 462.7, Math.PI, "SUNSET BEACH", "海の家・かき氷・焼きそば・トロピカル", "#0369a1", "#ffffff", "#fbbf24");
  city.interactables.push({ id: "beach_house", label: "海の家 SUNSET BEACHで注文", x: -268, z: 459.5, radius: 3.8 });

  // ヤシの木 ＆ カラフルビーチパラソル（InstancedMesh）
  const pTrunks = [];
  const pLeaves = [];
  const umbPoles = [];
  const umbTops = [];
  const umbCols = ["#ef4444", "#38bdf8", "#facc15", "#ec4899", "#22c55e"];
  for (let bx = -860; bx <= -120; bx += 38) {
    if (Math.abs(bx + 268) < 20 || Math.abs(bx + 320) < 12) continue;
    pTrunks.push({ x: bx, y: 3.2, z: 454, w: 0.48, h: 6.4, d: 0.48, rotZ: 0.08 });
    pLeaves.push({ x: bx + 0.3, y: 6.5, z: 454, w: 4.8, h: 1.0, d: 4.8 });
    umbPoles.push({ x: bx + 8, y: 1.4, z: 488, w: 0.12, h: 2.8, d: 0.12 });
    umbTops.push({ x: bx + 8, y: 2.75, z: 488, w: 3.6, h: 0.35, d: 3.6, color: umbCols[Math.abs(bx) % umbCols.length] });
  }
  city.addInstancedBoxes(pTrunks, new THREE.MeshStandardMaterial({ color: "#785134", roughness: 0.9 }));
  city.addInstancedBoxes(pLeaves, new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.8 }));
  city.addInstancedBoxes(umbPoles, new THREE.MeshStandardMaterial({ color: "#e2e8f0" }), { castShadow: false });
  city.addInstancedBoxes(umbTops, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6 }));

  // ==========================================
  // 3. 【北西】田舎・水田（田んぼ）・農家・ビニールハウス・稲穂神社・道の駅
  // 範囲: x = -1120..-400, z = -1060..-265
  // ==========================================
  // 田園の緑大地ベース
  city.addBox(740, 0.14, 800, -760, 0.05, -660, "#4f7744", { castShadow: false, cameraObstacle: false });

  // 田舎を南北に走る農道 (x = -840) で稲穂踏切(-840, -202)〜田んぼ〜浜辺まで直結
  const ruralRoadMat = new THREE.MeshStandardMaterial({ color: "#3d434c", roughness: 0.88 });
  const rRoad = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.07, 1460), ruralRoadMat);
  rRoad.position.set(-840, 0.06, -280);
  rRoad.receiveShadow = true;
  scene.add(rRoad);

  // 空を鏡のように映す水田（田んぼ）グリッド＆青々とした稲列（InstancedMesh）
  const paddyWater = [];
  const paddyRidges = [];
  const riceRows = [];
  for (let px = -1060; px <= -440; px += 62) {
    if (Math.abs(px + 560) < 38 || Math.abs(px + 840) < 34) continue;
    for (let pz = -980; pz <= -300; pz += 52) {
      // 神社(-680, -420)と道の駅(-595, -520)を空ける
      if (Math.hypot(px + 680, pz + 420) < 62) continue;
      if (Math.hypot(px + 595, pz + 520) < 58) continue;
      // 農家ブロックを点在させる
      if ((Math.abs(px + pz) % 5) === 0) continue;

      paddyWater.push({ x: px, y: 0.14, z: pz, w: 50, h: 0.06, d: 40 });
      paddyRidges.push({ x: px, y: 0.22, z: pz + 21, w: 54, h: 0.22, d: 2.2 });
      paddyRidges.push({ x: px + 26, y: 0.22, z: pz, w: 2.2, h: 0.22, d: 42 });
      // 田んぼの中の稲の列
      for (let r = -14; r <= 14; r += 7) {
        riceRows.push({ x: px, y: 0.36, z: pz + r, w: 46, h: 0.42, d: 1.8 });
      }
    }
  }
  const paddyMat = new THREE.MeshStandardMaterial({
    color: "#2b5c4f",
    roughness: 0.11,
    metalness: 0.65,
    envMapIntensity: 1.75,
  });
  city.addInstancedBoxes(paddyWater, paddyMat, { castShadow: false, receiveShadow: true });
  city.addInstancedBoxes(paddyRidges, new THREE.MeshStandardMaterial({ color: "#657d47", roughness: 0.92 }), { castShadow: false });
  city.addInstancedBoxes(riceRows, new THREE.MeshStandardMaterial({ color: "#65a30d", roughness: 0.85 }), { castShadow: false });

  // 瓦屋根の日本の農家 ＆ 白いビニールハウス群
  const farmWalls = [];
  const farmRoofs = [];
  const greenhouses = [];
  const farmSpots = [
    [-490, -350], [-490, -580], [-740, -640], [-930, -420], [-930, -680],
    [-1010, -540], [-740, -860], [-480, -820], [-960, -880],
  ];
  for (const [fx, fz] of farmSpots) {
    farmWalls.push({ x: fx, y: 2.4, z: fz, w: 14, h: 4.8, d: 10 });
    farmRoofs.push({ x: fx, y: 5.4, z: fz, w: 16.5, h: 1.4, d: 12.2 });
    greenhouses.push({ x: fx + 15, y: 1.8, z: fz, w: 11, h: 3.4, d: 20 });
  }
  city.addInstancedBoxes(farmWalls, new THREE.MeshStandardMaterial({ color: "#ece6db", roughness: 0.85 }), { collide: true });
  city.addInstancedBoxes(farmRoofs, new THREE.MeshStandardMaterial({ color: "#1f2937", roughness: 0.55, metalness: 0.18 }));
  city.addInstancedBoxes(greenhouses, new THREE.MeshStandardMaterial({ color: "#f1f5f9", transparent: true, opacity: 0.62, roughness: 0.2 }), { collide: true });

  // 赤い鳥居が連なる「稲穂神社」 (x = -680, z = -420)
  const shX = -680, shZ = -420;
  city.addBox(44, 0.2, 52, shX, 0.12, shZ, "#d6d3d1", { castShadow: false, cameraObstacle: false });
  const toriiRed = new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.45 });
  // 連なる赤い鳥居 5基
  for (let i = 0; i < 5; i++) {
    const tz = shZ + 22 - i * 6.2;
    city.addBox(0.55, 5.4, 0.55, shX - 2.6, 2.7, tz, "#dc2626", { cameraObstacle: false });
    city.addBox(0.55, 5.4, 0.55, shX + 2.6, 2.7, tz, "#dc2626", { cameraObstacle: false });
    city.addBox(7.2, 0.55, 0.65, shX, 5.4, tz, "#dc2626", { cameraObstacle: false });
    city.addBox(5.8, 0.35, 0.45, shX, 4.3, tz, "#dc2626", { cameraObstacle: false });
  }
  // 拝殿＆賽銭箱
  city.addBox(12, 5.2, 9, shX, 2.7, shZ - 14, "#78350f", { collide: true });
  city.addBox(14.5, 1.3, 11.2, shX, 5.8, shZ - 14, "#1f2937");
  city.addBox(2.2, 1.1, 1.2, shX, 0.65, shZ - 8.5, "#92400e", { collide: true, cameraObstacle: false });
  city.interactables.push({ id: "shrine_inaho", label: "稲穂神社で参拝・おみくじを引く（¥100）", x: shX, z: shZ - 6.8, radius: 3.4 });

  // 田舎の道の駅「みのり直売所」 (x = -598, z = -520)
  city.addBox(42, 0.12, 34, -598, 0.08, -512, "#3f4650", { isRoad: true, castShadow: false, cameraObstacle: false });
  city.addBox(24, 5.2, 14, -604, 2.6, -526, "#d6c7b2", { collide: true });
  city.addBox(26, 1.1, 16, -604, 5.6, -526, "#14532d");
  city.addSignBoard(14, 1.8, -604, 4.6, -518.7, 0, "道の駅 みのり", "採れたて野菜・ソフトクリーム・田舎弁当", "#14532d", "#fefce8", "#84cc16");
  city.interactables.push({ id: "michinoeki", label: "道の駅「みのり」でお買い物", x: -604, z: -515.2, radius: 4.2 });

  // ==========================================
  // 4. 【都心・ロードサイド】新しく増やす4つの大型店舗
  // ==========================================
  // 4-1. 大型家電＆ホビー量販店「CORON DENKI」 (x = -56, z = 54)
  const dkTex = TextureLab.buildingFacade("glass", 6, 4);
  city.addBox(22, 16, 16, -56, 8, 54, "#ffffff", { ...dkTex, collide: true, nightIntensity: 1.7, roughness: 0.2, metalness: 0.5 });
  city.addSignBoard(16, 2.4, -56, 11.5, 45.7, Math.PI, "CORON DENKI", "家電・PC・ゲーム・カメラ館", "#0c2461", "#ffffff", "#38bdf8");
  city.interactables.push({ id: "shop_electronics", label: "CORON DENKI（家電＆ガジェット購入）", x: -56, z: 43.2, radius: 4.2 });

  // 4-2. ゲームセンター＆カラオケ「NEON ARCADE」 (x = 56, z = 54)
  const arTex = TextureLab.buildingFacade("cyber", 6, 4);
  city.addBox(22, 16, 16, 56, 8, 54, "#ffffff", { ...arTex, collide: true, nightIntensity: 2.0, roughness: 0.18, metalness: 0.55 });
  city.addBox(22.4, 0.5, 16.4, 56, 15.8, 54, "#f472b6", { nightEmissive: "#f472b6", nightIntensity: 2.8, alwaysOn: true, castShadow: false, cameraObstacle: false });
  city.addSignBoard(16, 2.4, 56, 11.5, 45.7, Math.PI, "NEON ARCADE", "クレーンゲーム • 音ゲー • カラオケ", "#3b0764", "#ffffff", "#f472b6");
  city.interactables.push({ id: "shop_arcade", label: "NEON ARCADEで遊ぶ（気分回復＆景品）", x: 56, z: 43.2, radius: 4.2 });

  // 4-3. 駅前の回転寿司＆居酒屋「港寿司 龍」 (x = -28, z = -158)
  city.addBox(16, 5.2, 12, -28, 2.6, -158, "#292524", { collide: true });
  city.addSignBoard(11, 1.8, -28, 4.4, -151.7, 0, "港寿司 龍", "駅前・直送にぎり＆海鮮", "#1c1917", "#fef3c7", "#f59e0b");
  city.interactables.push({ id: "shop_sushi", label: "港寿司 龍で寿司を食べる", x: -28, z: -149.2, radius: 3.8 });

  // 4-4. 24hガソリンスタンド「CORON OIL」 (x = 135, z = -22)
  city.addBox(24, 0.1, 18, 135, 0.05, -20, "#333942", { isRoad: true, castShadow: false, cameraObstacle: false });
  city.addBox(20, 1.1, 12, 135, 5.4, -20, "#f8fafc", { cameraObstacle: false });
  city.addBox(20.4, 0.45, 12.4, 135, 5.4, -20, "#ef4444", { nightEmissive: "#f97316", nightIntensity: 1.8, alwaysOn: true, castShadow: false, cameraObstacle: false });
  for (const [px, pz] of [[128, -24], [142, -24], [128, -16], [142, -16]]) {
    city.addBox(0.6, 5.2, 0.6, px, 2.6, pz, "#e2e8f0", { collide: true, cameraObstacle: false });
  }
  city.addBox(1.2, 1.8, 0.8, 132, 0.9, -20, "#dc2626", { collide: true, cameraObstacle: false });
  city.addBox(1.2, 1.8, 0.8, 138, 0.9, -20, "#dc2626", { collide: true, cameraObstacle: false });
  city.addSignBoard(12, 1.6, 135, 6.4, -13.7, 0, "CORON OIL 24h", "セルフ給油・コーティング洗車", "#991b1b", "#ffffff", "#fbbf24");
  city.interactables.push({ id: "gas_station", label: "CORON OIL（愛車を洗車・給油）", x: 135, z: -12.5, radius: 4.5 });

  function update(dt) {
    if (lighthouseBeam) lighthouseBeam.rotation.y += dt * 0.75;
    const t = performance.now() * 0.001;
    for (const w of waveStrips) {
      w.mesh.position.z = w.baseZ + Math.sin(t * 1.4 + w.phase) * 1.8;
    }
  }

  return { update };
}
