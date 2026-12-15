import * as THREE from "three";
import { TextureLab } from "./graphics.js";

export const RAIL_Z = -202; // 東西を貫く複線鉄道の中心Z座標

// 線路の高さプロファイル（都心 x∈[-130,130] は高架 y=7.5m、郊外＆田舎は地上 y=0.15m）
export function getTrackY(x) {
  const ax = Math.abs(x);
  if (ax <= 130) return 7.5;
  if (ax < 215) return 7.5 * (1 - (ax - 130) / 85) + 0.15 * ((ax - 130) / 85);
  return 0.15;
}

// 6両編成のリアル日本式通勤電車（ステンレス車体＋帯＋発光窓＋前照灯/尾灯＋屋根空調）
function createCommuterTrain(accentColor = "#22c55e") {
  const train = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.25, metalness: 0.72 });
  const roofMat = new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.7 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.35, metalness: 0.2 });
  const winMat = new THREE.MeshStandardMaterial({
    color: "#fef9c3",
    emissive: "#fde68a",
    emissiveIntensity: 1.45,
    roughness: 0.15,
  });
  const doorMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.3, metalness: 0.65 });
  const headMat = new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#fffbeb", emissiveIntensity: 3.4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: "#ef4444", emissive: "#ff1e42", emissiveIntensity: 3.2 });
  const darkMat = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.7 });

  const cars = [];
  const carLen = 17.5;
  const gap = 0.7;
  const numCars = 6;
  const totalLen = numCars * (carLen + gap);

  for (let i = 0; i < numCars; i++) {
    const car = new THREE.Group();
    const offsetX = (i - (numCars - 1) / 2) * (carLen + gap);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(carLen, 0.7, 2.75), darkMat);
    chassis.position.y = 0.55;
    const body = new THREE.Mesh(new THREE.BoxGeometry(carLen, 2.65, 2.9), bodyMat);
    body.position.y = 2.15;
    body.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.2, 0.22, 2.65), roofMat);
    roof.position.y = 3.55;
    const ac = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.34, 1.45), doorMat);
    ac.position.y = 3.78;

    // 路線カラー帯
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(carLen + 0.04, 0.32, 2.94), stripeMat);
    stripe.position.y = 1.48;

    // 発光する客室窓帯
    const win = new THREE.Mesh(new THREE.BoxGeometry(carLen - 1.4, 0.92, 2.93), winMat);
    win.position.y = 2.42;

    // 両先頭車の顔（運転席窓＋LED行先表示＋ヘッドライト＆テールライト）
    if (i === 0 || i === numCars - 1) {
      const side = i === numCars - 1 ? 1 : -1;
      const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 2.4), darkMat);
      frontGlass.position.set(side * (carLen / 2 + 0.02), 2.52, 0);
      const destLed = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.24, 1.2),
        new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#38bdf8", emissiveIntensity: 2.2 })
      );
      destLed.position.set(side * (carLen / 2 + 0.03), 3.16, 0);
      const lampL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.36), side > 0 ? headMat : tailMat);
      lampL.position.set(side * (carLen / 2 + 0.03), 1.42, -0.9);
      const lampR = lampL.clone();
      lampR.position.z = 0.9;
      car.add(frontGlass, destLed, lampL, lampR);
    }

    car.add(chassis, body, roof, ac, stripe, win);
    car.userData.offsetX = offsetX;
    train.add(car);
    cars.push(car);
  }

  return { group: train, cars, totalLen };
}

export function buildRailwaySystem(city, gfx, sound) {
  const scene = gfx.scene;
  const colliders = [];

  // ==========================================
  // 1. 複線線路（バラスト・枕木・2本レール・高架橋・架線柱）
  // ==========================================
  const ballastMat = new THREE.MeshStandardMaterial({ color: "#4b525c", roughness: 0.95 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: "#94a3b8", roughness: 0.8 });
  const steelMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.25, metalness: 0.88 });
  const tieMat = new THREE.MeshStandardMaterial({ color: "#3f3832", roughness: 0.9 });

  const sleepers = [];
  const rails = [];
  const poles = [];
  const viaductPillars = [];

  // 4m刻みで地形追従線路を生成（高架〜スロープ〜地上まで滑らかに繋がる）
  const SEG = 10;
  for (let x = -1140; x <= 1140; x += SEG) {
    const y0 = getTrackY(x - SEG / 2);
    const y1 = getTrackY(x + SEG / 2);
    const yMid = (y0 + y1) / 2;
    const slopeAng = Math.atan2(y1 - y0, SEG);
    const hyp = Math.hypot(SEG, y1 - y0);

    // 路盤（高架ならコンクリ桁、地上なら砂利バラスト）
    const isElev = yMid > 0.5;
    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(hyp + 0.15, isElev ? 0.9 : 0.22, 10.6),
      isElev ? concreteMat : ballastMat
    );
    bed.position.set(x, isElev ? yMid - 0.45 : yMid - 0.1, RAIL_Z);
    bed.rotation.z = slopeAng;
    bed.receiveShadow = true;
    scene.add(bed);

    // 複線の4本レール（上り z=-199.5, 下り z=-204.5）
    for (const rz of [RAIL_Z - 2.5 - 0.55, RAIL_Z - 2.5 + 0.55, RAIL_Z + 2.5 - 0.55, RAIL_Z + 2.5 + 0.55]) {
      rails.push({ x, y: yMid + 0.08, z: rz, w: hyp + 0.1, h: 0.12, d: 0.12, rotZ: slopeAng });
    }

    // 枕木
    for (let sx = -4; sx <= 4; sx += 2.5) {
      const sy = getTrackY(x + sx);
      sleepers.push({ x: x + sx, y: sy + 0.02, z: RAIL_Z - 2.5, w: 0.35, h: 0.08, d: 2.3 });
      sleepers.push({ x: x + sx, y: sy + 0.02, z: RAIL_Z + 2.5, w: 0.35, h: 0.08, d: 2.3 });
    }

    // 架線柱（40mごと）
    if (Math.abs(x) % 40 === 0 && !(x >= 10 && x <= 82)) {
      poles.push({ x, y: yMid + 3.2, z: RAIL_Z - 5.4, w: 0.24, h: 6.4, d: 0.24 });
      poles.push({ x, y: yMid + 3.2, z: RAIL_Z + 5.4, w: 0.24, h: 6.4, d: 0.24 });
      poles.push({ x, y: yMid + 6.2, z: RAIL_Z, w: 0.2, h: 0.24, d: 11.2 });
    }

    // 高架のコンクリ橋脚（道路 x=0, ±82 を避けて配置）
    if (isElev && Math.abs(x) % 30 === 0 && Math.abs(x) > 14 && Math.abs(Math.abs(x) - 82) > 14 && !(x >= 14 && x <= 78)) {
      viaductPillars.push({ x, y: yMid / 2 - 0.3, z: RAIL_Z - 3.6, w: 1.5, h: yMid - 0.4, d: 1.5 });
      viaductPillars.push({ x, y: yMid / 2 - 0.3, z: RAIL_Z + 3.6, w: 1.5, h: yMid - 0.4, d: 1.5 });
    }
  }

  city.addInstancedBoxes(rails, steelMat, { castShadow: false });
  city.addInstancedBoxes(sleepers, tieMat, { castShadow: false });
  city.addInstancedBoxes(poles, new THREE.MeshStandardMaterial({ color: "#64748b", metalness: 0.4 }), { castShadow: false });
  city.addInstancedBoxes(viaductPillars, concreteMat, { collide: true, minY: 0, maxY: 7.0 });

  // ==========================================
  // 2. 巨大ターミナル駅ビル「コロン中央駅」(x = 46, z = -202)
  // ==========================================
  const stX = 46;
  const glassTex = TextureLab.buildingFacade("glass", 10, 5);
  // 駅ビル上部本体（線路の上を覆う巨大ガラス駅ビル y=13..34m）
  city.addBox(64, 20, 32, stX, 23, RAIL_Z, "#ffffff", {
    ...glassTex,
    roughness: 0.16,
    metalness: 0.62,
    nightIntensity: 1.75,
    cameraObstacle: true,
  });
  // 屋上ネオン＆大看板
  city.addBox(64.5, 0.5, 32.5, stX, 33.1, RAIL_Z, "#38bdf8", { nightEmissive: "#38bdf8", nightIntensity: 2.8, alwaysOn: true, castShadow: false, cameraObstacle: false });
  city.addSignBoard(30, 3.8, stX, 16.2, RAIL_Z + 16.3, 0, "コロン中央駅", "CORON CENTRAL STATION • JR / METRO", "#0b1224", "#ffffff", "#38bdf8");
  // 駅ビルの大型丸時計
  const clockDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.4, 0.3, 24),
    new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#e0f2fe", emissiveIntensity: 1.6 })
  );
  clockDisc.rotation.x = Math.PI / 2;
  clockDisc.position.set(stX, 23.5, RAIL_Z + 16.2);
  scene.add(clockDisc);

  // 1階コンコース床＆駅前広場（歩けるオープン空間）
  city.addBox(70, 0.2, 48, stX, 0.1, RAIL_Z + 12, "#cbd5e1", { castShadow: false, cameraObstacle: false });
  // 駅ビル左右支柱
  city.addBox(4, 13, 30, stX - 30, 6.5, RAIL_Z, "#334155", { collide: true });
  city.addBox(4, 13, 30, stX + 30, 6.5, RAIL_Z, "#334155", { collide: true });

  // 改札機並び（発光するICタッチパネル風）
  for (let gx = stX - 10; gx <= stX + 10; gx += 3.2) {
    city.addBox(0.55, 1.05, 1.8, gx, 0.6, RAIL_Z + 10, "#1e293b", { collide: true, cameraObstacle: false });
    city.addBox(0.45, 0.08, 0.45, gx, 1.15, RAIL_Z + 10.6, "#38bdf8", { nightEmissive: "#38bdf8", nightIntensity: 2.2, alwaysOn: true, castShadow: false, cameraObstacle: false });
  }

  // 高架ホーム（y=7.5m、南側＆北側）＋ホームへ上がれる長い階段！
  city.addBox(64, 0.5, 5.2, stX, 7.6, RAIL_Z + 7.2, "#cbd5e1", { cameraObstacle: false });
  city.addBox(64, 0.5, 5.2, stX, 7.6, RAIL_Z - 7.2, "#cbd5e1", { cameraObstacle: false });
  // 黄色いホーム点字ライン
  city.addBox(62, 0.06, 0.4, stX, 7.88, RAIL_Z + 5.1, "#facc15", { castShadow: false, cameraObstacle: false });
  city.addBox(62, 0.06, 0.4, stX, 7.88, RAIL_Z - 5.1, "#facc15", { castShadow: false, cameraObstacle: false });

  // コンコース(y=0)から南ホーム(y=7.85)へ登る階段スロープ (x: 52 -> 68, z = RAIL_Z + 8.5)
  const stRampHyp = Math.hypot(16, 7.85);
  const stRampAng = Math.atan2(7.85, 16);
  city.addBox(stRampHyp, 0.35, 3.6, 60, 3.85, RAIL_Z + 9.2, "#94a3b8", { rotZ: stRampAng, cameraObstacle: false });

  city.interactables.push({ id: "station_central", label: "コロン中央駅（駅ビルショップ・電車案内）", x: stX, z: RAIL_Z + 13.5, radius: 4.5 });

  // ==========================================
  // 3. 田舎の無人駅「稲穂駅」(x = -790, z = -202)
  // ==========================================
  const rStX = -790;
  city.addBox(42, 1.1, 4.4, rStX, 0.55, RAIL_Z + 6.4, "#cbd5e1", { cameraObstacle: false });
  city.addBox(10, 3.2, 3.2, rStX, 2.7, RAIL_Z + 7.2, "#785a3c", { collide: true, minY: 1.1, maxY: 4.5 });
  city.addSignBoard(5.8, 1.4, rStX, 3.4, RAIL_Z + 5.2, 0, "い な ほ", "◀ 稲穂駅 (INAHO) ▶", "#f8fafc", "#1e293b", "#16a34a");
  city.interactables.push({ id: "station_inaho", label: "稲穂駅（無人駅・時刻表＆特急移動）", x: rStX, z: RAIL_Z + 9.8, radius: 3.8 });

  // ==========================================
  // 4. 自動踏切 5箇所（遮断機・交互点滅赤灯・カンカン警報音）
  // ==========================================
  const crossingXs = [-840, -560, -240, 240, 560];
  const crossings = [];

  for (const cx of crossingXs) {
    // 踏切舗装板（線路をスムーズに車で渡れる）
    city.addBox(16, 0.24, 11.4, cx, 0.14, RAIL_Z, "#334155", { castShadow: false, cameraObstacle: false });

    const arms = [];
    const lampsA = [];
    const lampsB = [];

    for (const [ox, oz, dirX] of [[-9.2, 6.8, 1], [9.2, -6.8, -1]]) {
      const postX = cx + ox;
      const postZ = RAIL_Z + oz;

      // 黄黒の警報柱＆X型踏切警標
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.4, 8), new THREE.MeshStandardMaterial({ color: "#facc15", roughness: 0.4 }));
      post.position.set(postX, 2.2, postZ);
      scene.add(post);

      const x1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 0.08), new THREE.MeshStandardMaterial({ color: "#facc15" }));
      x1.position.set(postX, 3.9, postZ);
      x1.rotation.z = 0.65;
      const x2 = x1.clone();
      x2.rotation.z = -0.65;
      scene.add(x1, x2);

      // 交互に赤く点滅する警報灯 2灯
      const matA = new THREE.MeshStandardMaterial({ color: "#450a0a", emissive: "#ff0022", emissiveIntensity: 0 });
      const matB = new THREE.MeshStandardMaterial({ color: "#450a0a", emissive: "#ff0022", emissiveIntensity: 0 });
      const lA = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), matA);
      lA.position.set(postX - 0.35, 3.05, postZ + (oz > 0 ? 0.18 : -0.18));
      const lB = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), matB);
      lB.position.set(postX + 0.35, 3.05, postZ + (oz > 0 ? 0.18 : -0.18));
      scene.add(lA, lB);
      lampsA.push(matA);
      lampsB.push(matB);

      // 動く遮断桿（ピボット回転で 90度上がっている状態 → 水平に降りる）
      const pivot = new THREE.Group();
      pivot.position.set(postX, 1.15, postZ);
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 8.6, 8),
        new THREE.MeshStandardMaterial({ color: "#facc15", emissive: "#f59e0b", emissiveIntensity: 0.35 })
      );
      bar.rotation.z = Math.PI / 2;
      bar.position.x = dirX * 4.3;
      // 黒の警告バンド
      for (let k = 1; k <= 7; k++) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 8), new THREE.MeshStandardMaterial({ color: "#111827" }));
        band.rotation.z = Math.PI / 2;
        band.position.x = dirX * (k * 1.1);
        pivot.add(band);
      }
      pivot.add(bar);
      pivot.rotation.z = dirX * (Math.PI * 0.46); // 初期は開（上向き）
      scene.add(pivot);
      arms.push({ pivot, dirX });
    }

    crossings.push({ x: cx, z: RAIL_Z, arms, lampsA, lampsB, angleRatio: 0, active: false });
  }

  // ==========================================
  // 5. 運行する2本の6両編成電車（上り・下り）
  // ==========================================
  const trainEast = createCommuterTrain("#22c55e"); // 山手・都市グリーンライン
  const trainWest = createCommuterTrain("#38bdf8"); // 臨海シアンライン
  scene.add(trainEast.group, trainWest.group);

  const trains = [
    { obj: trainEast, x: -500, z: RAIL_Z + 2.5, dir: 1, speed: 32, maxSpeed: 36, stopTimer: 0, lastStopIdx: -1 },
    { obj: trainWest, x: 520, z: RAIL_Z - 2.5, dir: -1, speed: 32, maxSpeed: 36, stopTimer: 0, lastStopIdx: -1 },
  ];
  const stationStops = [stX, rStX]; // コロン中央駅・稲穂駅

  let bellTimer = 0;

  function update(dt, playerPos) {
    // 電車運行＆駅停車ロジック
    for (const tr of trains) {
      if (tr.stopTimer > 0) {
        tr.stopTimer -= dt;
        tr.speed = 0;
      } else {
        // 駅に近づいたら滑らかに減速停車
        let targetSpeed = tr.maxSpeed;
        for (let si = 0; si < stationStops.length; si++) {
          const sx = stationStops[si];
          const distAhead = (sx - tr.x) * tr.dir;
          if (distAhead > 0 && distAhead < 120 && tr.lastStopIdx !== si) {
            targetSpeed = Math.max(3.5, (distAhead / 120) * tr.maxSpeed);
            if (distAhead < 3.5) {
              tr.x = sx;
              tr.speed = 0;
              tr.stopTimer = 5.5; // 5.5秒間駅に停車
              tr.lastStopIdx = si;
              break;
            }
          }
        }
        tr.speed += (targetSpeed - tr.speed) * Math.min(1, dt * 2.2);
        tr.x += tr.dir * tr.speed * dt;
        if (tr.x > 1130) { tr.x = -1130; tr.lastStopIdx = -1; }
        if (tr.x < -1130) { tr.x = 1130; tr.lastStopIdx = -1; }
      }

      // 6両それぞれの車両を線路の高さと勾配にぴったり追従させる
      for (const car of tr.obj.cars) {
        const cx = tr.x + car.userData.offsetX;
        const y0 = getTrackY(cx - 5);
        const y1 = getTrackY(cx + 5);
        car.position.set(cx, (y0 + y1) / 2 + 0.08, tr.z);
        car.rotation.z = Math.atan2(y1 - y0, 10);
      }
    }

    // 自動踏切（電車が140m以内に来たら警報灯点滅＋遮断機降下＋カンカン音）
    const flash = Math.floor(performance.now() / 360) % 2 === 0;
    let nearestActiveBellDist = Infinity;

    for (const cr of crossings) {
      let approaching = false;
      for (const tr of trains) {
        if (Math.abs(tr.x - cr.x) < 155) { approaching = true; break; }
      }
      cr.active = approaching;
      const targetR = approaching ? 1 : 0;
      cr.angleRatio += (targetR - cr.angleRatio) * Math.min(1, dt * 3.5);

      for (const a of cr.arms) {
        // 0 = 開(上向き 83°), 1 = 閉(水平 0°)
        a.pivot.rotation.z = a.dirX * (1 - cr.angleRatio) * (Math.PI * 0.46);
      }
      for (const m of cr.lampsA) m.emissiveIntensity = approaching && flash ? 4.0 : 0;
      for (const m of cr.lampsB) m.emissiveIntensity = approaching && !flash ? 4.0 : 0;

      if (approaching) {
        const d = Math.hypot(playerPos.x - cr.x, playerPos.z - cr.z);
        if (d < nearestActiveBellDist) nearestActiveBellDist = d;
      }
    }

    // 踏切の「カン・カン・カン」音
    if (nearestActiveBellDist < 72) {
      bellTimer += dt;
      if (bellTimer >= 0.48) {
        bellTimer = 0;
        const vol = Math.max(0.08, 1 - nearestActiveBellDist / 72);
        sound.playCrossingBell(vol);
      }
    } else {
      bellTimer = 0.45;
    }
  }

  // コロン中央駅のホーム階段＆高架ホーム歩行高さ判定
  function getGroundHeight(x, z, curY = 0) {
    let h = 0;
    // 階段 (x: 52 -> 68, z: RAIL_Z + 7.2 .. +11.2)
    if (x >= 51.5 && x <= 68.5 && z >= RAIL_Z + 7.2 && z <= RAIL_Z + 11.4) {
      const frac = Math.max(0, Math.min(1, (x - 52) / 16));
      h = Math.max(h, frac * 7.85);
    }
    // 高架ホーム上（すでに階段を登った状態）
    if (curY >= 4.5 && x >= stX - 32 && x <= stX + 32 && z >= RAIL_Z + 4.6 && z <= RAIL_Z + 10.2) {
      h = Math.max(h, 7.85);
    }
    return h;
  }

  return { update, getGroundHeight, colliders, crossings };
}
