import * as THREE from "three";

export const VEHICLE_CATALOG = [
  {
    id: "scooter_01",
    name: "シティ電動キックボード",
    price: 0,
    maxSpeed: 13.5,
    accel: 16,
    turnRate: 2.7,
    radius: 0.55,
    seatOffset: { y: 0.35, z: -0.05 },
    defaultColor: "#38bdf8",
    desc: "小回り最強。路地や歩道沿いの移動、配達にぴったり。",
  },
  {
    id: "kei_van",
    name: "アーバン軽バン",
    price: 180000,
    maxSpeed: 18.5,
    accel: 12,
    turnRate: 2.1,
    radius: 1.25,
    seatOffset: { y: 0.55, z: 0.1 },
    defaultColor: "#f8fafc",
    desc: "日本の街に一番馴染む実用軽バン。配達や日常の足に。",
  },
  {
    id: "sport_bike",
    name: "ストリートスポーツバイク",
    price: 380000,
    maxSpeed: 26.0,
    accel: 22,
    turnRate: 2.5,
    radius: 0.72,
    seatOffset: { y: 0.62, z: -0.1 },
    defaultColor: "#ef4444",
    desc: "スリムで鋭い加速。大通りを駆け抜ける快感。",
  },
  {
    id: "city_coupe",
    name: "アーバンスポーツクーペ",
    price: 680000,
    maxSpeed: 29.0,
    accel: 20,
    turnRate: 2.0,
    radius: 1.35,
    seatOffset: { y: 0.42, z: -0.05 },
    defaultColor: "#6366f1",
    desc: "洗練された流線型クーペ。タクシー送迎ジョブの報酬もアップ。",
  },
  {
    id: "cyber_gt",
    name: "ネオンGTスーパーカー",
    price: 1500000,
    maxSpeed: 35.0,
    accel: 28,
    turnRate: 2.2,
    radius: 1.4,
    seatOffset: { y: 0.38, z: -0.08 },
    defaultColor: "#ec4899",
    desc: "アンダーネオン搭載のフラッグシップGT。夜の濡れた大通りで映える一台。",
  },
];

export function getVehicleSpec(id) {
  return VEHICLE_CATALOG.find((v) => v.id === id) || VEHICLE_CATALOG[0];
}

export function createVehicleMesh(typeId, colorHex) {
  const spec = getVehicleSpec(typeId);
  const col = colorHex || spec.defaultColor;
  const group = new THREE.Group();
  const wheels = [];

  const paintMat = new THREE.MeshStandardMaterial({
    color: col,
    roughness: 0.22,
    metalness: 0.62,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.6, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.1, metalness: 0.65, transparent: true, opacity: 0.72 });
  const tireMat = new THREE.MeshStandardMaterial({ color: "#18181b", roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.25, metalness: 0.85 });

  function addWheel(x, y, z, r = 0.34, w = 0.22) {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), tireMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.02, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    wg.position.set(x, y, z);
    group.add(wg);
    wheels.push(wg);
  }

  let headlightIntensity = 1.8;

  if (typeId === "scooter_01") {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 1.15), paintMat);
    deck.position.set(0, 0.18, 0);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.05, 8), darkMat);
    stem.position.set(0, 0.68, 0.45);
    stem.rotation.x = -0.15;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.06), darkMat);
    bar.position.set(0, 1.18, 0.38);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: "#fef9c3" }));
    hl.position.set(0, 1.05, 0.48);
    group.add(deck, stem, bar, hl);
    addWheel(0, 0.16, 0.48, 0.16, 0.1);
    addWheel(0, 0.16, -0.48, 0.16, 0.1);
    headlightIntensity = 1.1;
  } else if (typeId === "sport_bike") {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 1.75), paintMat);
    frame.position.set(0, 0.66, 0);
    frame.castShadow = true;
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.65), paintMat);
    cowl.position.set(0, 0.92, 0.58);
    cowl.rotation.x = 0.25;
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.08), glassMat);
    screen.position.set(0, 1.15, 0.66);
    screen.rotation.x = -0.45;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.72), darkMat);
    seat.position.set(0, 0.92, -0.25);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.08), new THREE.MeshBasicMaterial({ color: "#e0f2fe" }));
    hl.position.set(0, 0.88, 0.92);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.08), new THREE.MeshBasicMaterial({ color: "#ef4444" }));
    tl.position.set(0, 0.86, -0.9);
    group.add(frame, cowl, screen, seat, hl, tl);
    addWheel(0, 0.34, 0.74, 0.34, 0.16);
    addWheel(0, 0.34, -0.74, 0.34, 0.2);
  } else if (typeId === "kei_van") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.68, 1.48, 3.45), paintMat);
    body.position.set(0, 1.05, 0);
    body.castShadow = true;
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.62, 0.1), glassMat);
    frontGlass.position.set(0, 1.32, 1.71);
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.54, 2.2), glassMat);
    sideGlass.position.set(0, 1.32, -0.1);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 0.1), new THREE.MeshBasicMaterial({ color: "#fef9c3" }));
    hl.position.set(0, 0.65, 1.73);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 0.1), new THREE.MeshBasicMaterial({ color: "#ef4444" }));
    tl.position.set(0, 0.68, -1.73);
    group.add(body, frontGlass, sideGlass, hl, tl);
    addWheel(-0.84, 0.3, 1.15, 0.3, 0.18);
    addWheel(0.84, 0.3, 1.15, 0.3, 0.18);
    addWheel(-0.84, 0.3, -1.15, 0.3, 0.18);
    addWheel(0.84, 0.3, -1.15, 0.3, 0.18);
  } else {
    // city_coupe / cyber_gt
    const isGT = typeId === "cyber_gt";
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(isGT ? 2.08 : 1.92, isGT ? 0.62 : 0.72, isGT ? 4.45 : 4.2), paintMat);
    chassis.position.set(0, isGT ? 0.52 : 0.58, 0);
    chassis.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(isGT ? 1.65 : 1.6, isGT ? 0.48 : 0.56, 2.05), glassMat);
    cabin.position.set(0, isGT ? 0.98 : 1.1, -0.18);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(isGT ? 1.56 : 1.54, 0.08, 1.45), paintMat);
    roof.position.set(0, isGT ? 1.24 : 1.4, -0.2);

    const hl = new THREE.Mesh(new THREE.BoxGeometry(isGT ? 1.85 : 1.62, 0.13, 0.1), new THREE.MeshBasicMaterial({ color: isGT ? "#7dd3fc" : "#fef9c3" }));
    hl.position.set(0, 0.55, isGT ? 2.23 : 2.11);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(isGT ? 1.9 : 1.62, 0.14, 0.1), new THREE.MeshBasicMaterial({ color: "#ff2a55" }));
    tl.position.set(0, 0.58, isGT ? -2.23 : -2.11);
    group.add(chassis, cabin, roof, hl, tl);

    if (isGT) {
      // リアウイング & アンダーネオン
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.08, 0.36), darkMat);
      wing.position.set(0, 1.05, -2.02);
      const neonStrip = new THREE.Mesh(
        new THREE.BoxGeometry(1.88, 0.05, 3.8),
        new THREE.MeshBasicMaterial({ color: "#f472b6" })
      );
      neonStrip.position.set(0, 0.16, 0);
      const underGlow = new THREE.PointLight("#f472b6", 2.0, 9);
      underGlow.position.set(0, 0.35, 0);
      group.add(wing, neonStrip, underGlow);
    }

    const wx = isGT ? 1.04 : 0.96;
    const wz = isGT ? 1.38 : 1.3;
    addWheel(-wx, 0.34, wz, 0.34, 0.24);
    addWheel(wx, 0.34, wz, 0.34, 0.24);
    addWheel(-wx, 0.34, -wz, 0.34, 0.26);
    addWheel(wx, 0.34, -wz, 0.34, 0.26);
  }

  // 前照灯（夜間ドライブで路面を照らす）
  const headLight = new THREE.PointLight("#fff7e0", headlightIntensity, 24);
  headLight.position.set(0, 0.85, 2.7);
  group.add(headLight);

  group.userData = { typeId, paintMat, wheels, headLight };
  return group;
}

export class VehicleManager {
  constructor(gfx, city, sound) {
    this.gfx = gfx;
    this.scene = gfx.scene;
    this.city = city;
    this.sound = sound;

    this.spawnedVehicle = null; // { id, mesh, speed, heading }
    this.isDriving = false;
  }

  spawnOrMove(typeId, colorHex, x, z, rotY = 0) {
    if (this.spawnedVehicle) {
      this.scene.remove(this.spawnedVehicle.mesh);
      this.spawnedVehicle = null;
    }
    const mesh = createVehicleMesh(typeId, colorHex);
    mesh.position.set(x, 0.04, z);
    mesh.rotation.y = rotY;
    this.scene.add(mesh);
    this.spawnedVehicle = { id: typeId, mesh, speed: 0, heading: rotY };
    return this.spawnedVehicle;
  }

  despawn() {
    if (this.spawnedVehicle) {
      this.scene.remove(this.spawnedVehicle.mesh);
      this.spawnedVehicle = null;
    }
    this.isDriving = false;
    this.sound.setEngineState(false, 0);
  }

  setColor(colorHex) {
    if (this.spawnedVehicle?.mesh?.userData?.paintMat) {
      this.spawnedVehicle.mesh.userData.paintMat.color.set(colorHex);
    }
  }

  canBoard(playerPos) {
    if (!this.spawnedVehicle || this.isDriving) return false;
    const vp = this.spawnedVehicle.mesh.position;
    return Math.hypot(playerPos.x - vp.x, playerPos.z - vp.z) < 3.4;
  }

  enter(playerMesh) {
    if (!this.spawnedVehicle) return false;
    this.isDriving = true;
    const spec = getVehicleSpec(this.spawnedVehicle.id);
    // カメラを車の進行方向後ろに合わせる
    this.gfx.yaw = this.spawnedVehicle.heading + Math.PI;
    this.sound.playDoor();
    // バイク・キックボードは乗っている姿を表示、車は座席へ収める
    playerMesh.visible = this.spawnedVehicle.id === "scooter_01" || this.spawnedVehicle.id === "sport_bike";
    return spec;
  }

  exit(playerMesh) {
    if (!this.spawnedVehicle) return;
    this.isDriving = false;
    this.spawnedVehicle.speed = 0;
    this.sound.setEngineState(false, 0);
    this.sound.playDoor();
    const vp = this.spawnedVehicle.mesh.position;
    const h = this.spawnedVehicle.heading;
    // 左側（壁があれば右側）へ降りる
    const lx = vp.x + Math.cos(h) * 1.9;
    const lz = vp.z - Math.sin(h) * 1.9;
    if (!this.city.collidesAt(lx, lz, 0.4)) {
      playerMesh.position.set(lx, 0, lz);
    } else {
      playerMesh.position.set(vp.x - Math.cos(h) * 1.9, 0, vp.z + Math.sin(h) * 1.9);
    }
    playerMesh.visible = true;
  }

  // throttle: -1..1 (前進が+1), steer: -1..1 (右が+1)
  updateDriving(throttle, steer, dt, playerMesh) {
    if (!this.isDriving || !this.spawnedVehicle) return { speedKmh: 0 };
    const v = this.spawnedVehicle;
    const spec = getVehicleSpec(v.id);

    if (Math.abs(throttle) > 0.05) {
      v.speed += throttle * spec.accel * dt;
    } else {
      // 自然減速
      v.speed *= Math.max(0, 1 - dt * 2.6);
      if (Math.abs(v.speed) < 0.08) v.speed = 0;
    }
    v.speed = Math.max(-spec.maxSpeed * 0.4, Math.min(spec.maxSpeed, v.speed));

    // ハンドリング（走っているほど曲がる）
    if (Math.abs(v.speed) > 0.25 && Math.abs(steer) > 0.05) {
      const dirSign = v.speed >= 0 ? 1 : -1;
      const turnFactor = Math.min(1, Math.abs(v.speed) / 5);
      v.heading -= steer * spec.turnRate * turnFactor * dirSign * dt;
    }

    const vx = Math.sin(v.heading) * v.speed * dt;
    const vz = Math.cos(v.heading) * v.speed * dt;
    const pos = v.mesh.position;

    let hit = false;
    if (!this.city.collidesAt(pos.x + vx, pos.z, spec.radius)) pos.x += vx;
    else hit = true;
    if (!this.city.collidesAt(pos.x, pos.z + vz, spec.radius)) pos.z += vz;
    else hit = true;
    if (hit) v.speed *= -0.25;

    v.mesh.rotation.y = v.heading;

    // ホイール回転
    for (const w of v.mesh.userData.wheels) {
      w.rotation.x += (v.speed * dt) / 0.32;
    }

    // プレイヤー座標を車に同期
    playerMesh.position.set(
      pos.x,
      spec.seatOffset.y,
      pos.z
    );
    playerMesh.rotation.y = v.heading;

    // カメラが緩やかに車の背後へ追従（運転しやすい）
    if (Math.abs(v.speed) > 1.5 && this.gfx.cameraMode === "third") {
      const targetYaw = v.heading + Math.PI;
      let diff = ((targetYaw - this.gfx.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.gfx.yaw += diff * Math.min(1, dt * 1.9);
    }

    const ratio = Math.abs(v.speed) / spec.maxSpeed;
    this.sound.setEngineState(true, ratio);
    return { speedKmh: Math.round(Math.abs(v.speed) * 3.6) };
  }
}
