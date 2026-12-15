import * as THREE from "three";
import { TextureLab } from "./graphics.js";
import { CITY_SPOTS } from "./city.js";

function createRng(seed = 20261215) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function populateDenseCity(city, gfx) {
  const rng = createRng(20261215);
  const CELL = 48;
  const grid = new Map();
  const allBoxes = [];

  const existingBoxes = city.colliders.map((c) => ({
    minX: c.minX - 3.6,
    maxX: c.maxX + 3.6,
    minZ: c.minZ - 3.6,
    maxZ: c.maxZ + 3.6,
  }));

  function overlapsExisting(x, z, w, d) {
    const hw = w / 2;
    const hd = d / 2;
    const minX = x - hw;
    const maxX = x + hw;
    const minZ = z - hd;
    const maxZ = z + hd;

    if (minX < -1140 || maxX > 1140 || minZ < -1140 || maxZ > 1140) return true;

    // 幹線道路・歩道
    if (minZ < 21 && maxZ > -21) return true;
    if (minX < 21 && maxX > -21) return true;

    // 東西鉄道コリドー (z = -202) ＆ コロン中央駅広場 ＆ 稲穂駅
    if (maxZ > -226 && minZ < -176) return true;
    if (maxX > 6 && minX < 88 && maxZ > -228 && minZ < -154) return true;
    if (maxX > -860 && minX < -760 && maxZ > -228 && minZ < -174) return true;

    // 歩道橋2基の階段周辺
    if (maxX > 30 && minX < 56 && maxZ > -17 && minZ < 17) return true;
    if (maxX > -18 && minX < 18 && maxZ > -170 && minZ < -144) return true;

    // 環状道路 & 広域幹線 & 田舎の農道 (x = -840)
    if (maxX > -98 && minX < 98 && ((minZ < -68 && maxZ > -96) || (minZ < 96 && maxZ > 68))) return true;
    if (maxZ > -98 && minZ < 98 && ((minX < -68 && maxX > -96) || (minX < 96 && maxX > 68))) return true;
    if (maxX > -258 && minX < 258 && ((minZ < -226 && maxZ > -254) || (minZ < 254 && maxZ > 226))) return true;
    if (maxZ > -258 && minZ < 258 && ((minX < -226 && maxX > -254) || (minX < 254 && maxX > 226))) return true;
    if (minZ < 420 && maxZ > -620 && ((minX < -544 && maxX > -576) || (minX < 576 && maxX > 544))) return true;
    if (minX < -826 && maxX > -854) return true;

    // 首都高スカイウェイ本線 & ICスロープ
    if (maxX > -386 && minX < 386 && ((minZ < -342 && maxZ > -378) || (minZ < 378 && maxZ > 342))) return true;
    if (maxZ > -386 && minZ < 386 && ((minX < -342 && maxX > -378) || (minX < 378 && maxX > 342))) return true;
    if (maxX > 232 && minX < 368 && maxZ > -32 && minZ < -8) return true;
    if (maxX > -368 && minX < -232 && maxZ > 8 && minZ < 32) return true;
    if (maxX > 8 && minX < 32 && maxZ > 232 && minZ < 368) return true;
    if (maxX > -32 && minX < -8 && maxZ > -368 && minZ < -232) return true;

    // 南・東京湾（海）＋南東の港＆埠頭＋南西の浜辺＆ビーチリゾート
    if (maxZ > 400 && minZ < 738) return true;
    if (maxX > -30 && minX < 30 && maxZ > 440 && minZ < 780) return true;

    // 北西・田舎・田んぼ・稲穂神社・道の駅エリア（綺麗に田園風景を守る）
    if (minX < -392 && minZ < -248) return true;

    // 北・標高24mの山手スロープ＆夜景PA
    if (maxX > -128 && minX < 128 && minZ < -712) return true;

    // 東・MEGA MALL / SKY DINER / HOMEX ＆ ガソリンスタンド周辺
    if (maxX > 448 && minX < 802 && maxZ > -132 && minZ < 102) return true;
    if (maxX > 118 && minX < 154 && maxZ > -36 && minZ < -6) return true;

    // 西大公園 & 大観覧車広場 & 自宅/コンビニ/新店舗周辺
    if (maxX > -618 && minX < -502 && maxZ > -98 && minZ < -2) return true;
    if (maxX > 32 && minX < 148 && maxZ > 872 && minZ < 992) return true;
    if (maxX > -46 && minX < -22 && maxZ > -38 && minZ < -12) return true;
    if (maxX > 10 && minX < 40 && maxZ > -38 && minZ < -8) return true;
    if (maxX > -74 && minX < -38 && maxZ > 36 && minZ < 68) return true;
    if (maxX > 38 && minX < 74 && maxZ > 36 && minZ < 68) return true;
    if (maxX > -42 && minX < -14 && maxZ > -168 && minZ < -144) return true;

    for (const sp of CITY_SPOTS) {
      if (Math.hypot(x - sp.x, z - sp.z) < 15 + Math.max(hw, hd)) return true;
    }
    for (const b of existingBoxes) {
      if (maxX > b.minX && minX < b.maxX && maxZ > b.minZ && minZ < b.maxZ) return true;
    }
    return false;
  }

  function registerCollider(x, z, w, h, d) {
    const box = { id: allBoxes.length, minX: x - w / 2, maxX: x + w / 2, minY: 0, maxY: h, minZ: z - d / 2, maxZ: z + d / 2 };
    allBoxes.push(box);
    const x0 = Math.floor(box.minX / CELL);
    const x1 = Math.floor(box.maxX / CELL);
    const z0 = Math.floor(box.minZ / CELL);
    const z1 = Math.floor(box.maxZ / CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const key = `${cx},${cz}`;
        let arr = grid.get(key);
        if (!arr) { arr = []; grid.set(key, arr); }
        arr.push(box);
      }
    }
  }

  const buckets = {
    cyber: [], glass: [], office: [], modern: [], danchi: [], house: [],
    roof: [], penthouse: [], neonCyan: [], neonPink: [], neonAmber: [], trunks: [], crowns: [],
  };
  const neutralTints = ["#ffffff", "#edf2f7", "#e2e8f0", "#f3efe8", "#dce8f5", "#e8e4dc"];
  const houseTints = ["#f1ede6", "#e2ddd5", "#dce6f2", "#f6ebd8", "#e5e7eb", "#d6d3cd"];
  const roofTints = ["#334155", "#1e293b", "#475569", "#5c3a2e", "#2b3a4a"];

  function placeBuilding(px, pz, w, d, h, kind, isDowntown, isBayfront) {
    if (overlapsExisting(px, pz, w + 1.2, d + 1.2)) return;
    const tint = kind === "house"
      ? houseTints[Math.floor(rng() * houseTints.length)]
      : neutralTints[Math.floor(rng() * neutralTints.length)];
    buckets[kind].push({ x: px, y: h / 2, z: pz, w, h, d, color: tint });
    registerCollider(px, pz, w, h, d);

    if (kind === "house") {
      buckets.roof.push({ x: px, y: h + 0.42, z: pz, w: w + 0.9, h: 0.85, d: d + 0.9, color: roofTints[Math.floor(rng() * roofTints.length)] });
    } else {
      if (rng() < 0.72) {
        const pw = w * (0.35 + rng() * 0.25);
        const pd = d * (0.35 + rng() * 0.25);
        const ph = 2.2 + rng() * 3.8;
        buckets.penthouse.push({ x: px + (rng() - 0.5) * w * 0.18, y: h + ph / 2, z: pz + (rng() - 0.5) * d * 0.18, w: pw, h: ph, d: pd });
      }
      if ((isDowntown || isBayfront || kind === "cyber" || kind === "office") && rng() < (isDowntown ? 0.8 : 0.35)) {
        const nb = rng() < 0.38 ? buckets.neonCyan : rng() < 0.72 ? buckets.neonPink : buckets.neonAmber;
        nb.push({ x: px, y: h - 0.35, z: pz, w: w + 0.32, h: 0.45, d: d + 0.32 });
        if (h > 14 && rng() < 0.65) {
          const sx = rng() < 0.5 ? 1 : -1;
          const sh = Math.min(h * 0.55, 6 + rng() * 11);
          const sy = Math.max(6.5, h * (0.42 + rng() * 0.28));
          nb.push({ x: px + sx * (w / 2 + 0.65), y: sy, z: pz + (rng() - 0.5) * d * 0.5, w: 0.9, h: sh, d: 0.35 });
        }
      }
    }
  }

  // ==========================================
  // 1. 超高密度・都心コア（渋谷・新宿級の路地裏＆摩天楼密度：36m細密グリッド）
  // ==========================================
  for (let bx = -342; bx <= 342; bx += 36) {
    for (let bz = -342; bz <= 342; bz += 36) {
      if (Math.hypot(bx, bz) > 350) continue;
      for (const [ox, oz] of [[-8.2, -8.2], [8.2, -8.2], [-8.2, 8.2], [8.2, 8.2]]) {
        if (rng() < 0.04) continue;
        const px = bx + ox + (rng() - 0.5) * 1.2;
        const pz = bz + oz + (rng() - 0.5) * 1.2;
        const w = 10.5 + rng() * 4.4;
        const d = 10.5 + rng() * 4.4;
        const r = rng();
        let kind, h;
        if (r < 0.36) { kind = "cyber"; h = 38 + rng() * 82; }
        else if (r < 0.72) { kind = "glass"; h = 30 + rng() * 68; }
        else { kind = "office"; h = 16 + rng() * 30; }
        placeBuilding(px, pz, w, d, h, kind, true, false);
      }
    }
  }

  // ==========================================
  // 2. 中環・臨海副都心・住宅街（56mブロック高密度充填）
  // ==========================================
  const BLOCK = 56;
  for (let bx = -1092; bx <= 1092; bx += BLOCK) {
    for (let bz = -1092; bz <= 1092; bz += BLOCK) {
      const dist = Math.hypot(bx, bz);
      if (dist <= 350) continue; // 都心は上の細密パスで充填済み
      const isBayfront = bz > 740 && Math.abs(bx) < 680;
      const isMidRing = dist < 680 || isBayfront;

      for (const [ox, oz] of [[-11.5, -11.5], [11.5, -11.5], [-11.5, 11.5], [11.5, 11.5]]) {
        if (rng() < (isMidRing ? 0.08 : 0.14)) continue;
        const px = bx + ox + (rng() - 0.5) * 2.0;
        const pz = bz + oz + (rng() - 0.5) * 2.0;
        let w, d, h, kind;
        if (isMidRing) {
          w = 13 + rng() * 6.5;
          d = 12 + rng() * 6.5;
          const r = rng();
          if (isBayfront && r < 0.5) { kind = r < 0.25 ? "cyber" : "glass"; h = 34 + rng() * 62; }
          else if (r < 0.34) { kind = "office"; h = 16 + rng() * 28; }
          else if (r < 0.72) { kind = "modern"; h = 14 + rng() * 24; }
          else { kind = "danchi"; h = 13 + rng() * 15; }
        } else {
          w = 11.5 + rng() * 6.0;
          d = 10.5 + rng() * 6.0;
          const r = rng();
          if (r < 0.16) { kind = "danchi"; h = 12 + rng() * 10; }
          else if (r < 0.32) { kind = "modern"; h = 9.5 + rng() * 8; }
          else { kind = "house"; h = 6.0 + rng() * 4.2; }
        }
        placeBuilding(px, pz, w, d, h, kind, false, isBayfront);
      }

      if (rng() < 0.35) {
        const tx = bx + 22;
        const tz = bz + 22;
        if (!overlapsExisting(tx, tz, 4, 4)) {
          buckets.trunks.push({ x: tx, y: 1.7, z: tz, w: 0.45, h: 3.4, d: 0.45 });
          buckets.crowns.push({ x: tx, y: 4.3, z: tz, w: 3.4, h: 3.2, d: 3.4 });
        }
      }
    }
  }

  function buildFacadeInst(list, style, cols, rows, matOpts = {}) {
    if (!list.length) return;
    const tex = TextureLab.buildingFacade(style, cols, rows);
    const mat = new THREE.MeshStandardMaterial({
      map: tex.map, emissive: new THREE.Color("#ffffff"), emissiveMap: tex.emissiveMap,
      roughnessMap: tex.roughnessMap, emissiveIntensity: 0,
      roughness: matOpts.roughness ?? 0.65, metalness: matOpts.metalness ?? 0.2,
    });
    gfx.nightEmissives.push({ mat, maxIntensity: matOpts.nightIntensity ?? 1.55, alwaysOn: false });
    city.addInstancedBoxes(list, mat, { castShadow: Boolean(matOpts.castShadow), receiveShadow: true, collide: false });
  }

  buildFacadeInst(buckets.cyber, "cyber", 6, 14, { roughness: 0.16, metalness: 0.68, nightIntensity: 1.9, castShadow: true });
  buildFacadeInst(buckets.glass, "glass", 6, 12, { roughness: 0.18, metalness: 0.62, nightIntensity: 1.7, castShadow: true });
  buildFacadeInst(buckets.office, "office", 5, 7, { roughness: 0.55, metalness: 0.22, nightIntensity: 1.5, castShadow: true });
  buildFacadeInst(buckets.modern, "modern", 5, 6, { roughness: 0.72, metalness: 0.1, nightIntensity: 1.35, castShadow: false });
  buildFacadeInst(buckets.danchi, "danchi", 7, 5, { roughness: 0.8, metalness: 0.05, nightIntensity: 1.25, castShadow: false });
  buildFacadeInst(buckets.house, "house", 3, 2, { roughness: 0.85, metalness: 0.04, nightIntensity: 1.15, castShadow: false });

  city.addInstancedBoxes(buckets.roof, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.78 }), { castShadow: false, receiveShadow: true });
  city.addInstancedBoxes(buckets.penthouse, new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.75, metalness: 0.2 }), { castShadow: false, receiveShadow: true });

  function buildNeonInst(list, hex) {
    if (!list.length) return;
    const mat = new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 2.0, roughness: 0.2 });
    gfx.nightEmissives.push({ mat, maxIntensity: 2.75, alwaysOn: true });
    city.addInstancedBoxes(list, mat, { castShadow: false, receiveShadow: false });
  }
  buildNeonInst(buckets.neonCyan, "#38bdf8");
  buildNeonInst(buckets.neonPink, "#f472b6");
  buildNeonInst(buckets.neonAmber, "#fbbf24");
  city.addInstancedBoxes(buckets.trunks, new THREE.MeshStandardMaterial({ color: "#5c4028", roughness: 0.9 }), { castShadow: false });
  city.addInstancedBoxes(buckets.crowns, new THREE.MeshStandardMaterial({ color: "#2d6a4f", roughness: 0.85 }), { castShadow: false });

  console.log(`🏙️ v4.0 超密集メトロポリス生成完了: 建物 ${allBoxes.length}棟 / ネオン ${buckets.neonCyan.length + buckets.neonPink.length + buckets.neonAmber.length}`);

  function collidesAt(x, z, r = 0.36, y = 0) {
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
    const z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const arr = grid.get(`${cx},${cz}`);
        if (!arr) continue;
        for (const b of arr) {
          if (y + 1.6 < b.minY || y > b.maxY) continue;
          if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ) return true;
        }
      }
    }
    return false;
  }

  function raycastCamera(origin, dir, maxDist) {
    const endX = origin.x + dir.x * maxDist;
    const endZ = origin.z + dir.z * maxDist;
    const x0 = Math.floor(Math.min(origin.x, endX) / CELL), x1 = Math.floor(Math.max(origin.x, endX) / CELL);
    const z0 = Math.floor(Math.min(origin.z, endZ) / CELL), z1 = Math.floor(Math.max(origin.z, endZ) / CELL);
    let bestSafe = maxDist;
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const arr = grid.get(`${cx},${cz}`);
        if (!arr) continue;
        for (const b of arr) {
          let tmin = 0, tmax = maxDist;
          if (Math.abs(dir.x) < 1e-6) { if (origin.x < b.minX || origin.x > b.maxX) continue; }
          else { let t1 = (b.minX - origin.x) / dir.x, t2 = (b.maxX - origin.x) / dir.x; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) continue; }
          if (Math.abs(dir.y) < 1e-6) { if (origin.y < b.minY || origin.y > b.maxY) continue; }
          else { let t1 = (b.minY - origin.y) / dir.y, t2 = (b.maxY - origin.y) / dir.y; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) continue; }
          if (Math.abs(dir.z) < 1e-6) { if (origin.z < b.minZ || origin.z > b.maxZ) continue; }
          else { let t1 = (b.minZ - origin.z) / dir.z, t2 = (b.maxZ - origin.z) / dir.z; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) continue; }
          if (tmin > 0.01) { const cand = Math.max(0.42, tmin - 0.35); if (cand < bestSafe) bestSafe = cand; }
        }
      }
    }
    return bestSafe;
  }

  gfx.extraCameraRaycast = raycastCamera;
  return { collidesAt, raycastCamera, buildingCount: allBoxes.length };
}
