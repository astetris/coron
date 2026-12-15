import * as THREE from "three";
import { TextureLab } from "./graphics.js";
import { CITY_SPOTS } from "./city.js";

// 全プレイヤーで完全に同じ街並みになる決定論的乱数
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

  // 既存ランドマーク・店舗の衝突ボックスをスナップショット（重複配置を完全防止）
  const existingBoxes = city.colliders.map((c) => ({
    minX: c.minX - 4.0,
    maxX: c.maxX + 4.0,
    minZ: c.minZ - 4.0,
    maxZ: c.maxZ + 4.0,
  }));

  function overlapsExisting(x, z, w, d) {
    const hw = w / 2;
    const hd = d / 2;
    const minX = x - hw;
    const maxX = x + hw;
    const minZ = z - hd;
    const maxZ = z + hd;

    // 外周ガード内
    if (minX < -1140 || maxX > 1140 || minZ < -1140 || maxZ > 1140) return true;

    // メイン十字幹線道路（歩道込みで余裕確保）
    if (minZ < 21 && maxZ > -21) return true;
    if (minX < 21 && maxX > -21) return true;

    // 第1環状(±82m)・第2環状(±240m)
    if (maxX > -98 && minX < 98 && ((minZ < -68 && maxZ > -96) || (minZ < 96 && maxZ > 68))) return true;
    if (maxZ > -98 && minZ < 98 && ((minX < -68 && maxX > -96) || (minX < 96 && maxX > 68))) return true;
    if (maxX > -258 && minX < 258 && ((minZ < -226 && maxZ > -254) || (minZ < 254 && maxZ > 226))) return true;
    if (maxZ > -258 && minZ < 258 && ((minX < -226 && maxX > -254) || (minX < 254 && maxX > 226))) return true;

    // 広域南北幹線（x = ±560）
    if (minZ < 420 && maxZ > -580 && ((minX < -544 && maxX > -576) || (minX < 576 && maxX > 544))) return true;

    // 首都高スカイウェイ本線（±360m）＆4箇所のICスロープ
    if (maxX > -386 && minX < 386 && ((minZ < -342 && maxZ > -378) || (minZ < 378 && maxZ > 342))) return true;
    if (maxZ > -386 && minZ < 386 && ((minX < -342 && maxX > -378) || (minX < 378 && maxX > 342))) return true;
    if (maxX > 232 && minX < 368 && maxZ > -32 && minZ < -8) return true;
    if (maxX > -368 && minX < -232 && maxZ > 8 && minZ < 32) return true;
    if (maxX > 8 && minX < 32 && maxZ > 232 && minZ < 368) return true;
    if (maxX > -32 && minX < -8 && maxZ > -368 && minZ < -232) return true;

    // 南・東京湾（海）＆レインボー大橋アプローチ
    if (maxZ > 492 && minZ < 736) return true;
    if (maxX > -30 && minX < 30 && maxZ > 445 && minZ < 780) return true;

    // 北・標高24mの山手スロープ＆夜景PAプラトー
    if (maxX > -128 && minX < 128 && minZ < -712) return true;

    // 東・MEGA CORON MALL / SKY DINER / HOMEX 駐車場帯
    if (maxX > 448 && minX < 802 && maxZ > -132 && minZ < 102) return true;

    // 西・大公園＆臨海・大観覧車広場
    if (maxX > -618 && minX < -502 && maxZ > -98 && minZ < -2) return true;
    if (maxX > 32 && minX < 148 && maxZ > 872 && minZ < 992) return true;

    // 自宅マンション＆コンビニ前広場（余裕をもって開ける）
    if (maxX > -46 && minX < -22 && maxZ > -38 && minZ < -12) return true;
    if (maxX > 10 && minX < 40 && maxZ > -38 && minZ < -8) return true;

    // 全テレポートスポット周辺
    for (const sp of CITY_SPOTS) {
      if (Math.hypot(x - sp.x, z - sp.z) < 16 + Math.max(hw, hd)) return true;
    }

    // 既存の建物・店舗・壁との重複チェック
    for (const b of existingBoxes) {
      if (maxX > b.minX && minX < b.maxX && maxZ > b.minZ && minZ < b.maxZ) return true;
    }

    return false;
  }

  function registerCollider(x, z, w, h, d) {
    const box = {
      id: allBoxes.length,
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: 0,
      maxY: h,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    };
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

  // カテゴリ別インスタンス配列
  const buckets = {
    cyber: [],      // 超高層サイバー＆ネオンビル
    glass: [],      // ガラス摩天楼・オフィス
    office: [],     // 中層商業ビル・雑居ビル
    modern: [],     // 都市型マンション・集合住宅
    danchi: [],     // 白い団地・大型マンション
    house: [],      // 郊外戸建て住宅
    roof: [],       // 住宅の屋根
    penthouse: [],  // 屋上機械室・塔屋（シルエットに立体感を出す）
    neonCyan: [],   // シアン色ネオン看板＆屋上ライン
    neonPink: [],   // ピンク色ネオン看板＆屋上ライン
    neonAmber: [],  // アンバー／ゴールド色ネオン看板
    trunks: [],     // 街路樹（幹）
    crowns: [],     // 街路樹（葉）
  };

  const neutralTints = ["#ffffff", "#edf2f7", "#e2e8f0", "#f3efe8", "#dce8f5", "#e8e4dc"];
  const houseTints = ["#f1ede6", "#e2ddd5", "#dce6f2", "#f6ebd8", "#e5e7eb", "#d6d3cd"];
  const roofTints = ["#334155", "#1e293b", "#475569", "#5c3a2e", "#2b3a4a"];

  // ==========================================
  // 2.4km全域を 58m ブロック単位で超高密度に充填
  // （各ブロックの間に約10mの生活道路・路地を自動で確保）
  // ==========================================
  const BLOCK = 58;
  for (let bx = -1102; bx <= 1102; bx += BLOCK) {
    for (let bz = -1102; bz <= 1102; bz += BLOCK) {
      const dist = Math.hypot(bx, bz);
      const isBayfront = bz > 750 && Math.abs(bx) < 620;
      const isDowntown = dist < 345;
      const isMidRing = !isDowntown && (dist < 670 || isBayfront);

      // 都心・中環は 2x2（4棟/ブロック）、郊外住宅街も 2x2 の高密度配置
      const subs = [
        [-11.5, -11.5],
        [11.5, -11.5],
        [-11.5, 11.5],
        [11.5, 11.5],
      ];

      for (const [ox, oz] of subs) {
        // 小さなポケット公園や駐車場的な抜けをほんの少しだけ作る
        if (rng() < (isDowntown ? 0.05 : isMidRing ? 0.1 : 0.14)) continue;

        const px = bx + ox + (rng() - 0.5) * 2.2;
        const pz = bz + oz + (rng() - 0.5) * 2.2;

        let w, d, h, kind;

        if (isDowntown) {
          // 都心：ペンシルビル〜115m超高層ビルまで高密度に林立
          w = 13 + rng() * 6.5;
          d = 13 + rng() * 6.5;
          const r = rng();
          if (r < 0.34) {
            kind = "cyber";
            h = 34 + rng() * 76;
          } else if (r < 0.68) {
            kind = "glass";
            h = 28 + rng() * 62;
          } else {
            kind = "office";
            h = 16 + rng() * 28;
          }
        } else if (isMidRing) {
          // 中環状・臨海副都心・商業帯：高層マンション・オフィス・商業ビル
          w = 13 + rng() * 6.5;
          d = 12 + rng() * 6.5;
          const r = rng();
          if (isBayfront && r < 0.45) {
            kind = r < 0.22 ? "cyber" : "glass";
            h = 32 + rng() * 58;
          } else if (r < 0.32) {
            kind = "office";
            h = 16 + rng() * 26;
          } else if (r < 0.7) {
            kind = "modern";
            h = 14 + rng() * 24;
          } else {
            kind = "danchi";
            h = 13 + rng() * 15;
          }
        } else {
          // 郊外住宅街：日本の密集住宅街＋低層アパート
          w = 11.5 + rng() * 6.0;
          d = 10.5 + rng() * 6.0;
          const r = rng();
          if (r < 0.16) {
            kind = "danchi";
            h = 12 + rng() * 10;
          } else if (r < 0.32) {
            kind = "modern";
            h = 9.5 + rng() * 8;
          } else {
            kind = "house";
            h = 6.0 + rng() * 4.2;
          }
        }

        if (overlapsExisting(px, pz, w + 1.5, d + 1.5)) continue;

        const tint = kind === "house"
          ? houseTints[Math.floor(rng() * houseTints.length)]
          : neutralTints[Math.floor(rng() * neutralTints.length)];

        buckets[kind].push({ x: px, y: h / 2, z: pz, w, h, d, color: tint });
        registerCollider(px, pz, w, h, d);

        // 建物ごとのディテール追加（箱っぽさを消して日本都市の密度を出す）
        if (kind === "house") {
          const rc = roofTints[Math.floor(rng() * roofTints.length)];
          buckets.roof.push({ x: px, y: h + 0.42, z: pz, w: w + 0.9, h: 0.85, d: d + 0.9, color: rc });
        } else {
          // 屋上ペントハウス（エレベーター塔屋・空調設備）
          if (rng() < 0.65) {
            const pw = w * (0.35 + rng() * 0.25);
            const pd = d * (0.35 + rng() * 0.25);
            const ph = 2.0 + rng() * 3.4;
            buckets.penthouse.push({
              x: px + (rng() - 0.5) * (w * 0.2),
              y: h + ph / 2,
              z: pz + (rng() - 0.5) * (d * 0.2),
              w: pw,
              h: ph,
              d: pd,
            });
          }

          // 都心・臨海・商業ビルのネオン装飾（Bloomで美しく滲む！）
          if ((isDowntown || isBayfront || kind === "cyber" || kind === "office") && rng() < (isDowntown ? 0.72 : 0.32)) {
            const neonBucket = rng() < 0.4 ? buckets.neonCyan : rng() < 0.72 ? buckets.neonPink : buckets.neonAmber;
            // 屋上ネオンライン
            neonBucket.push({ x: px, y: h - 0.35, z: pz, w: w + 0.3, h: 0.42, d: d + 0.3 });
            // 日本の繁華街風の縦型突き出しネオン看板
            if (h > 14 && rng() < 0.58) {
              const sideX = rng() < 0.5 ? 1 : -1;
              const signH = Math.min(h * 0.55, 6 + rng() * 10);
              const signY = Math.max(6.5, h * (0.45 + rng() * 0.25));
              neonBucket.push({
                x: px + sideX * (w / 2 + 0.65),
                y: signY,
                z: pz + (rng() - 0.5) * (d * 0.5),
                w: 0.9,
                h: signH,
                d: 0.35,
              });
            }
          }
        }
      }

      // ブロック角に街路樹を添える
      if (rng() < 0.38) {
        const tx = bx + 22;
        const tz = bz + 22;
        if (!overlapsExisting(tx, tz, 4, 4)) {
          buckets.trunks.push({ x: tx, y: 1.7, z: tz, w: 0.45, h: 3.4, d: 0.45 });
          buckets.crowns.push({ x: tx, y: 4.3, z: tz, w: 3.4, h: 3.2, d: 3.4 });
        }
      }
    }
  }

  // ==========================================
  // InstancedMesh として一括登録（わずか ~13 ドローコールで2,000棟超を描画）
  // ==========================================
  function buildFacadeInst(list, style, cols, rows, matOpts = {}) {
    if (!list.length) return;
    const tex = TextureLab.buildingFacade(style, cols, rows);
    const mat = new THREE.MeshStandardMaterial({
      map: tex.map,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: tex.emissiveMap,
      roughnessMap: tex.roughnessMap,
      emissiveIntensity: 0,
      roughness: matOpts.roughness ?? 0.65,
      metalness: matOpts.metalness ?? 0.2,
    });
    gfx.nightEmissives.push({ mat, maxIntensity: matOpts.nightIntensity ?? 1.55, alwaysOn: false });
    city.addInstancedBoxes(list, mat, {
      castShadow: Boolean(matOpts.castShadow),
      receiveShadow: true,
      collide: false, // 当たり判定は下の空間グリッドで超高速処理
    });
  }

  buildFacadeInst(buckets.cyber, "cyber", 6, 14, { roughness: 0.16, metalness: 0.68, nightIntensity: 1.85, castShadow: true });
  buildFacadeInst(buckets.glass, "glass", 6, 12, { roughness: 0.18, metalness: 0.62, nightIntensity: 1.65, castShadow: true });
  buildFacadeInst(buckets.office, "office", 5, 7, { roughness: 0.55, metalness: 0.22, nightIntensity: 1.45, castShadow: true });
  buildFacadeInst(buckets.modern, "modern", 5, 6, { roughness: 0.72, metalness: 0.1, nightIntensity: 1.35, castShadow: false });
  buildFacadeInst(buckets.danchi, "danchi", 7, 5, { roughness: 0.8, metalness: 0.05, nightIntensity: 1.25, castShadow: false });
  buildFacadeInst(buckets.house, "house", 3, 2, { roughness: 0.85, metalness: 0.04, nightIntensity: 1.15, castShadow: false });

  city.addInstancedBoxes(buckets.roof, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.78 }), { castShadow: false, receiveShadow: true });
  city.addInstancedBoxes(buckets.penthouse, new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.75, metalness: 0.2 }), { castShadow: false, receiveShadow: true });

  function buildNeonInst(list, hex) {
    if (!list.length) return;
    const mat = new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 2.0, roughness: 0.2 });
    gfx.nightEmissives.push({ mat, maxIntensity: 2.7, alwaysOn: true });
    city.addInstancedBoxes(list, mat, { castShadow: false, receiveShadow: false });
  }
  buildNeonInst(buckets.neonCyan, "#38bdf8");
  buildNeonInst(buckets.neonPink, "#f472b6");
  buildNeonInst(buckets.neonAmber, "#fbbf24");

  city.addInstancedBoxes(buckets.trunks, new THREE.MeshStandardMaterial({ color: "#5c4028", roughness: 0.9 }), { castShadow: false });
  city.addInstancedBoxes(buckets.crowns, new THREE.MeshStandardMaterial({ color: "#2d6a4f", roughness: 0.85 }), { castShadow: false });

  console.log(
    `🏙️ 超密集都市生成完了: 建物合計 ${allBoxes.length}棟 / 屋上設備 ${buckets.penthouse.length} / ネオン ${buckets.neonCyan.length + buckets.neonPink.length + buckets.neonAmber.length}`
  );

  // ==========================================
  // 高速 O(1) 空間グリッド当たり判定 ＆ 壁回避カメラ用高速レイキャスト
  // ==========================================
  function collidesAt(x, z, r = 0.36, y = 0) {
    const x0 = Math.floor((x - r) / CELL);
    const x1 = Math.floor((x + r) / CELL);
    const z0 = Math.floor((z - r) / CELL);
    const z1 = Math.floor((z + r) / CELL);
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
    const x0 = Math.floor(Math.min(origin.x, endX) / CELL);
    const x1 = Math.floor(Math.max(origin.x, endX) / CELL);
    const z0 = Math.floor(Math.min(origin.z, endZ) / CELL);
    const z1 = Math.floor(Math.max(origin.z, endZ) / CELL);

    let bestSafe = maxDist;
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const arr = grid.get(`${cx},${cz}`);
        if (!arr) continue;
        for (const b of arr) {
          let tmin = 0;
          let tmax = maxDist;

          if (Math.abs(dir.x) < 1e-6) {
            if (origin.x < b.minX || origin.x > b.maxX) continue;
          } else {
            let t1 = (b.minX - origin.x) / dir.x;
            let t2 = (b.maxX - origin.x) / dir.x;
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
            if (t1 > tmin) tmin = t1;
            if (t2 < tmax) tmax = t2;
            if (tmin > tmax) continue;
          }

          if (Math.abs(dir.y) < 1e-6) {
            if (origin.y < b.minY || origin.y > b.maxY) continue;
          } else {
            let t1 = (b.minY - origin.y) / dir.y;
            let t2 = (b.maxY - origin.y) / dir.y;
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
            if (t1 > tmin) tmin = t1;
            if (t2 < tmax) tmax = t2;
            if (tmin > tmax) continue;
          }

          if (Math.abs(dir.z) < 1e-6) {
            if (origin.z < b.minZ || origin.z > b.maxZ) continue;
          } else {
            let t1 = (b.minZ - origin.z) / dir.z;
            let t2 = (b.maxZ - origin.z) / dir.z;
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
            if (t1 > tmin) tmin = t1;
            if (t2 < tmax) tmax = t2;
            if (tmin > tmax) continue;
          }

          if (tmin > 0.01) {
            const cand = Math.max(0.42, tmin - 0.35);
            if (cand < bestSafe) bestSafe = cand;
          }
        }
      }
    }
    return bestSafe;
  }

  // 三人称カメラの壁回避フックへ自動接続
  gfx.extraCameraRaycast = raycastCamera;

  return { collidesAt, raycastCamera, buildingCount: allBoxes.length };
}
