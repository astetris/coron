import * as THREE from "three";

export const VEHICLE_CATALOG = [
  {
    id: "scooter_01",
    name: "シティ電動キックボード",
    price: 0,
    maxSpeed: 17.5, // ~63km/h
    accel: 18,
    turnRate: 2.7,
    radius: 0.55,
    seatOffset: { y: 0.35, z: -0.05 },
    defaultColor: "#38bdf8",
    desc: "小回り最強。街中や高台PAの散策にぴったり。",
  },
  {
    id: "kei_van",
    name: "アーバン軽バン",
    price: 180000,
    maxSpeed: 28.0, // ~100km/h
    accel: 16,
    turnRate: 2.1,
    radius: 1.25,
    seatOffset: { y: 0.55, z: 0.1 },
    defaultColor: "#f8fafc",
    desc: "日本の街に一番馴染む実用軽バン。配達やドライブに。",
  },
  {
    id: "sport_bike",
    name: "ストリートスポーツバイク",
    price: 380000,
    maxSpeed: 42.0, // ~151km/h
    accel: 28,
    turnRate: 2.45,
    radius: 0.72,
    seatOffset: { y: 0.62, z: -0.1 },
    defaultColor: "#ef4444",
    desc: "鋭い加速で首都高を駆け抜けるストリートマシン。",
  },
  {
    id: "city_coupe",
    name: "アーバンスポーツクーペ",
    price: 680000,
    maxSpeed: 46.0, // ~165km/h
    accel: 26,
    turnRate: 2.0,
    radius: 1.35,
    seatOffset: { y: 0.42, z: -0.05 },
    defaultColor: "#6366f1",
    desc: "メタリック塗装が映える流線型クーペ。タクシー報酬UP。",
  },
  {
    id: "cyber_gt",
    name: "ネオンGTスーパーカー",
    price: 1500000,
    maxSpeed: 52.0, // ~187km/h (ニトロで 240km/h超！)
    accel: 34,
    turnRate: 2.15,
    radius: 1.4,
    seatOffset: { y: 0.38, z: -0.08 },
    defaultColor: "#ec4899",
    desc: "アンダーネオン＆ニトロ搭載。首都高とレインボー大橋の王者。",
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

  // IBL環境反射がギラリと映えるクリアコート調メタリック塗装
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: col,
    roughness: 0.14,
    metalness: 0.72,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.45, metalness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: "#0b1220", roughness: 0.06, metalness: 0.5, clearcoat: 1, transparent: true, opacity: 0.78 });
  const tireMat = new THREE.MeshStandardMaterial({ color: "#15171c", roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.16, metalness: 0.92 });

  const headLampMat = new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#e0f2fe", emissiveIntensity: 3.4 });
  const tailLampMat = new THREE.MeshStandardMaterial({ color: "#ff1e42", emissive: "#ff1e42", emissiveIntensity: 3.6 });

  function addWheel(x, y, z, r = 0.34, w = 0.22) {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.6, w + 0.02, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    wg.position.set(x, y, z);
    group.add(wg);
    wheels.push(wg);
  }

  let headlightIntensity = 2.6;

  if (typeId === "scooter_01") {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 1.15), paintMat);
    deck.position.set(0, 0.18, 0);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.05, 8), darkMat);
    stem.position.set(0, 0.68, 0.45);
    stem.rotation.x = -0.15;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.06), darkMat);
    bar.position.set(0, 1.18, 0.38);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.08), headLampMat);
    hl.position.set(0, 1.05, 0.48);
    group.add(deck, stem, bar, hl);
    addWheel(0, 0.16, 0.48, 0.16, 0.1);
    addWheel(0, 0.16, -0.48, 0.16, 0.1);
    headlightIntensity = 1.4;
  } else if (typeId === "sport_bike") {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 1.8), paintMat);
    frame.position.set(0, 0.66, 0);
    frame.castShadow = true;
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.44, 0.68), paintMat);
    cowl.position.set(0, 0.92, 0.58);
    cowl.rotation.x = 0.25;
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.32, 0.08), glassMat);
    screen.position.set(0, 1.15, 0.66);
    screen.rotation.x = -0.45;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.72), darkMat);
    seat.position.set(0, 0.92, -0.25);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.08), headLampMat);
    hl.position.set(0, 0.88, 0.94);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.08), tailLampMat);
    tl.position.set(0, 0.86, -0.92);
    group.add(frame, cowl, screen, seat, hl, tl);
    addWheel(0, 0.34, 0.74, 0.34, 0.16);
    addWheel(0, 0.34, -0.74, 0.34, 0.22);
  } else if (typeId === "kei_van") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.68, 1.48, 3.45), paintMat);
    body.position.set(0, 1.05, 0);
    body.castShadow = true;
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.62, 0.1), glassMat);
    frontGlass.position.set(0, 1.32, 1.71);
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.54, 2.2), glassMat);
    sideGlass.position.set(0, 1.32, -0.1);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 0.1), headLampMat);
    hl.position.set(0, 0.65, 1.74);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 0.1), tailLampMat);
    tl.position.set(0, 0.68, -1.74);
    group.add(body, frontGlass, sideGlass, hl, tl);
    addWheel(-0.84, 0.3, 1.15, 0.3, 0.18);
    addWheel(0.84, 0.3, 1.15, 0.3, 0.18);
    addWheel(-0.84, 0.3, -1.15, 0.3, 0.18);
    addWheel(0.84, 0.3, -1.15, 0.3, 0.18);
  } else {
    const isGT = typeId === "cyber_gt";
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(isGT ? 2.12 : 1.94, isGT ? 0.6 : 0.7, isGT ? 4.55 : 4.25), paintMat);
    chassis.position.set(0, isGT ? 0.5 : 0.58, 0);
    chassis.castShadow = true;
    const hood = new THREE.Mesh(new THREE.BoxGeometry(isGT ? 1.98 : 1.8, 0.18, 1.35), paintMat);
    hood.position.set(0, isGT ? 0.78 : 0.9, 1.25);
    hood.rotation.x = 0.08;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(isGT ? 1.66 : 1.6, isGT ? 0.48 : 0.56, 2.05), glassMat);
    cabin.position.set(0, isGT ? 0.98 : 1.1, -0.2);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(isGT ? 1.56 : 1.54, 0.08, 1.45), paintMat);
    roof.position.set(0, isGT ? 1.24 : 1.4, -0.22);

    const hl = new THREE.Mesh(new THREE.BoxGeometry(isGT ? 1.9 : 1.64, 0.13, 0.1), headLampMat);
    hl.position.set(0, 0.54, isGT ? 2.28 : 2.14);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(isGT ? 1.94 : 1.66, 0.14, 0.1), tailLampMat);
    tl.position.set(0, 0.58, isGT ? -2.28 : -2.14);
    group.add(chassis, hood, cabin, roof, hl, tl);

    if (isGT) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.08, 0.38), darkMat);
      wing.position.set(0, 1.06, -2.06);
      const neonMat = new THREE.MeshStandardMaterial({ color: "#f472b6", emissive: "#f472b6", emissiveIntensity: 3.2 });
      const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.05, 3.9), neonMat);
      neonStrip.position.set(0, 0.15, 0);
      const underGlow = new THREE.PointLight("#f472b6", 2.8, 11);
      underGlow.position.set(0, 0.35, 0);
      group.add(wing, neonStrip, underGlow);
    }

    const wx = isGT ? 1.06 : 0.97;
    const wz = isGT ? 1.4 : 1.32;
    addWheel(-wx, 0.34, wz, 0.34, 0.24);
    addWheel(wx, 0.34, wz, 0.34, 0.24);
    addWheel(-wx, 0.34, -wz, 0.34, 0.28);
    addWheel(wx, 0.34, -wz, 0.34, 0.28);
  }

  const headLight = new THREE.PointLight("#e8f4ff", headlightIntensity, 32);
  headLight.position.set(0, 0.9, 3.0);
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

    this.spawnedVehicle = null;
    this.isDriving = false;
  }

  spawnOrMove(typeId, colorHex, x, z, rotY = 0, curY = 0) {
    if (this.spawnedVehicle) {
      this.scene.remove(this.spawnedVehicle.mesh);
      this.spawnedVehicle = null;
    }
    const mesh = createVehicleMesh(typeId, colorHex);
    const gy = this.city.getGroundHeight(x, z, curY);
    mesh.position.set(x, gy + 0.04, z);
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
    this.sound.setEngineState(false, 0, false);
  }

  setColor(colorHex) {
    if (this.spawnedVehicle?.mesh?.userData?.paintMat) {
      this.spawnedVehicle.mesh.userData.paintMat.color.set(colorHex);
    }
  }

  canBoard(playerPos) {
    if (!this.spawnedVehicle || this.isDriving) return false;
    const vp = this.spawnedVehicle.mesh.position;
    return Math.hypot(playerPos.x - vp.x, playerPos.z - vp.z) < 3.6 && Math.abs(playerPos.y - vp.y) < 2.5;
  }

  enter(playerMesh) {
    if (!this.spawnedVehicle) return false;
    this.isDriving = true;
    const spec = getVehicleSpec(this.spawnedVehicle.id);
    this.gfx.yaw = this.spawnedVehicle.heading + Math.PI;
    this.sound.playDoor();
    playerMesh.visible = this.spawnedVehicle.id === "scooter_01" || this.spawnedVehicle.id === "sport_bike";
    return spec;
  }

  exit(playerMesh) {
    if (!this.spawnedVehicle) return;
    this.isDriving = false;
    this.spawnedVehicle.speed = 0;
    this.sound.setEngineState(false, 0, false);
    this.sound.playDoor();
    const vp = this.spawnedVehicle.mesh.position;
    const h = this.spawnedVehicle.heading;
    const lx = vp.x + Math.cos(h) * 2.0;
    const lz = vp.z - Math.sin(h) * 2.0;
    const gy = this.city.getGroundHeight(lx, lz, vp.y);
    if (!this.city.collidesAt(lx, lz, 0.4, gy)) {
      playerMesh.position.set(lx, gy, lz);
    } else {
      const rx = vp.x - Math.cos(h) * 2.0;
      const rz = vp.z + Math.sin(h) * 2.0;
      playerMesh.position.set(rx, this.city.getGroundHeight(rx, rz, vp.y), rz);
    }
    playerMesh.visible = true;
  }

  updateDriving(throttle, steer, dt, playerMesh, isBoost = false) {
    if (!this.isDriving || !this.spawnedVehicle) return { speedKmh: 0 };
    const v = this.spawnedVehicle;
    const spec = getVehicleSpec(v.id);
    const maxS = isBoost ? spec.maxSpeed * 1.32 : spec.maxSpeed;
    const acc = isBoost ? spec.accel * 1.65 : spec.accel;

    if (Math.abs(throttle) > 0.05) {
      v.speed += throttle * acc * dt;
    } else {
      v.speed *= Math.max(0, 1 - dt * 2.2);
      if (Math.abs(v.speed) < 0.08) v.speed = 0;
    }
    v.speed = Math.max(-spec.maxSpeed * 0.35, Math.min(maxS, v.speed));

    if (Math.abs(v.speed) > 0.25 && Math.abs(steer) > 0.05) {
      const dirSign = v.speed >= 0 ? 1 : -1;
      const turnFactor = Math.min(1, Math.abs(v.speed) / 6);
      // 高速域ではステアリングが少し落ち着いて直進安定する
      const highSpeedDamp = 1 / (1 + Math.abs(v.speed) * 0.015);
      v.heading -= steer * spec.turnRate * turnFactor * highSpeedDamp * dirSign * dt;
    }

    const vx = Math.sin(v.heading) * v.speed * dt;
    const vz = Math.cos(v.heading) * v.speed * dt;
    const pos = v.mesh.position;

    let hit = false;
    if (!this.city.collidesAt(pos.x + vx, pos.z, spec.radius, pos.y)) pos.x += vx;
    else hit = true;
    if (!this.city.collidesAt(pos.x, pos.z + vz, spec.radius, pos.y)) pos.z += vz;
    else hit = true;
    if (hit) v.speed *= -0.2;

    // 首都高スロープ・レインボーブリッジ・高台PAへの滑らかな高さ追従＋車体ピッチ傾き
    const targetY = this.city.getGroundHeight(pos.x, pos.z, pos.y) + 0.04;
    pos.y += (targetY - pos.y) * Math.min(1, dt * 16);

    const aheadX = pos.x + Math.sin(v.heading) * 2.0;
    const aheadZ = pos.z + Math.cos(v.heading) * 2.0;
    const aheadY = this.city.getGroundHeight(aheadX, aheadZ, pos.y);
    const slopePitch = -Math.atan2(aheadY - (targetY - 0.04), 2.0);
    v.mesh.rotation.order = "YXZ";
    v.mesh.rotation.y = v.heading;
    v.mesh.rotation.x += (slopePitch - v.mesh.rotation.x) * Math.min(1, dt * 10);

    for (const w of v.mesh.userData.wheels) {
      w.rotation.x += (v.speed * dt) / 0.32;
    }

    playerMesh.position.set(pos.x, pos.y + spec.seatOffset.y, pos.z);
    playerMesh.rotation.y = v.heading;

    // 速度に合わせて視野角(FOV)を広げ、疾走感を演出！
    const speedRatio = Math.min(1.3, Math.abs(v.speed) / spec.maxSpeed);
    const targetFov = 62 + speedRatio * 14 + (isBoost ? 6 : 0);
    this.gfx.camera.fov += (targetFov - this.gfx.camera.fov) * Math.min(1, dt * 6);
    this.gfx.camera.updateProjectionMatrix();

    if (Math.abs(v.speed) > 1.8 && this.gfx.cameraMode === "third") {
      const targetYaw = v.heading + Math.PI;
      let diff = ((targetYaw - this.gfx.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.gfx.yaw += diff * Math.min(1, dt * 2.1);
    }

    this.sound.setEngineState(true, speedRatio, isBoost);
    return { speedKmh: Math.round(Math.abs(v.speed) * 3.6) };
  }
}
