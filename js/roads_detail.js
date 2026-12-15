import * as THREE from "three";

// 高精細な日本式4車線道路テクスチャ（オレンジ中央線・白破線・タイヤ痕・排水溝・縁石）
function makeJapanRoadTex(repeatLen = 60, isVertical = false) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  // 濃いめのアスファルト下地＋細かい骨材粒感
  ctx.fillStyle = "#22262e";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) {
    const v = 24 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  // 4車線それぞれのタイヤ走行痕
  ctx.fillStyle = "rgba(8,10,14,0.25)";
  for (const cx of [78, 192, 320, 434]) {
    ctx.fillRect(cx - 26, 0, 14, 512);
    ctx.fillRect(cx + 12, 0, 14, 512);
  }

  // 両端のコンクリート路肩＆側溝・グレーチング排水口
  ctx.fillStyle = "#6b7280";
  ctx.fillRect(0, 0, 18, 512);
  ctx.fillRect(494, 0, 18, 512);
  ctx.fillStyle = "#374151";
  for (let y = 24; y < 512; y += 128) {
    ctx.fillRect(4, y, 11, 26);
    ctx.fillRect(497, y, 11, 26);
  }

  // 両端の白実線（外側線）
  ctx.fillStyle = "#e5e7eb";
  ctx.fillRect(22, 0, 8, 512);
  ctx.fillRect(482, 0, 8, 512);

  // 日本特有のオレンジ中央2本線（はみ出し禁止）
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(247, 0, 6, 512);
  ctx.fillRect(259, 0, 6, 512);

  // 2車線間の白破線（車線境界線）
  ctx.fillStyle = "#f1f5f9";
  for (let y = 20; y < 512; y += 128) {
    ctx.fillRect(134, y, 7, 68);
    ctx.fillRect(371, y, 7, 68);
  }

  // 路面の進行方向矢印（控えめな摩耗感）
  ctx.fillStyle = "rgba(241,245,249,0.78)";
  // 左側通行（日本式）：左側2車線が下向き、右側2車線が上向き
  function drawArrow(x, y, dir) {
    ctx.save();
    ctx.translate(x, y);
    if (dir < 0) ctx.rotate(Math.PI);
    ctx.fillRect(-5, -10, 10, 44);
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(-18, -6);
    ctx.lineTo(18, -6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  drawArrow(192, 260, -1);
  drawArrow(320, 260, 1);

  // マンホール蓋（1タイルおきにリアル配置）
  ctx.fillStyle = "#333a45";
  ctx.beginPath();
  ctx.arc(96, 410, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#525b68";
  ctx.lineWidth = 2;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (isVertical) {
    tex.repeat.set(1, repeatLen);
  } else {
    tex.center.set(0.5, 0.5);
    tex.rotation = Math.PI / 2;
    tex.repeat.set(1, repeatLen);
  }
  tex.anisotropy = 8;
  return tex;
}

// 交差点用の横断歩道＆停止線＆マンホールオーバーレイ
function makeIntersectionTex() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#242830";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const v = 26 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  // 4方向の横断歩道ゼブラ
  ctx.fillStyle = "#f1f5f9";
  for (let i = 92; i <= 400; i += 34) {
    ctx.fillRect(i, 36, 18, 62);
    ctx.fillRect(i, 414, 18, 62);
    ctx.fillRect(36, i, 62, 18);
    ctx.fillRect(414, i, 62, 18);
  }

  // 4方向の白い停止線（左側通行に合わせて半分側へ）
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(88, 12, 160, 12);    // 北側流入
  ctx.fillRect(264, 488, 160, 12);  // 南側流入
  ctx.fillRect(12, 264, 12, 160);   // 西側流入
  ctx.fillRect(488, 88, 12, 160);   // 東側流入

  // 中央のひし形誘導マーク
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 256, 26, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// 日本式「青看」（道路案内標識）テクスチャ
function makeAokanTex(lines) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#0b5394";
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 36px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line, idx) => {
    const y = 62 + idx * 66;
    ctx.fillText(line, 256, y, 456);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildDetailedRoadsAndOverpasses(city, gfx) {
  const scene = gfx.scene;
  const colliders = [];

  // 1. メイン十字大通りに高精細4車線路面オーバーレイを敷設
  const texEW = makeJapanRoadTex(110, false);
  const texNS = makeJapanRoadTex(86, true);
  const roadMatEW = new THREE.MeshStandardMaterial({ map: texEW, roughness: 0.78, metalness: 0.08 });
  const roadMatNS = new THREE.MeshStandardMaterial({ map: texNS, roughness: 0.78, metalness: 0.08 });
  gfx.roadMaterials.push(roadMatEW, roadMatNS);

  const ewMesh = new THREE.Mesh(new THREE.BoxGeometry(2320, 0.04, 15.8), roadMatEW);
  ewMesh.position.set(0, 0.068, 0);
  ewMesh.receiveShadow = true;
  scene.add(ewMesh);

  const nsMeshN = new THREE.Mesh(new THREE.BoxGeometry(15.8, 0.04, 1180), roadMatNS);
  nsMeshN.position.set(0, 0.072, -145);
  nsMeshN.receiveShadow = true;
  scene.add(nsMeshN);

  // 2. 主要交差点にリアルな横断歩道＆停止線プレートを配置
  const intTex = makeIntersectionTex();
  const intMat = new THREE.MeshStandardMaterial({ map: intTex, roughness: 0.76, metalness: 0.08 });
  gfx.roadMaterials.push(intMat);
  const intersections = [
    [0, 0], [0, -82], [0, 82], [0, -240], [0, 240],
    [-82, 0], [82, 0], [-240, 0], [240, 0],
    [-560, 0], [560, 0],
  ];
  for (const [ix, iz] of intersections) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(21.5, 0.03, 21.5), intMat);
    plate.position.set(ix, 0.088, iz);
    plate.receiveShadow = true;
    scene.add(plate);
  }

  // 3. 日本の青い道路案内標識「青看」アーチガントリ（主要ポイント6箇所）
  function addAokanGantry(x, z, rotY, lines) {
    const g = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: "#94a3b8", metalness: 0.55, roughness: 0.35 });
    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 8.0, 10), poleMat);
    pL.position.set(-9.4, 4.0, 0);
    const pR = pL.clone();
    pR.position.x = 9.4;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.36, 0.36), poleMat);
    beam.position.set(0, 7.6, 0);

    const signTex = makeAokanTex(lines);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: signTex,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });
    gfx.nightEmissives.push({ mat: signMat, maxIntensity: 1.05, alwaysOn: true });
    const board = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.4, 0.22), signMat);
    board.position.set(0, 7.6, 0);

    g.add(pL, pR, beam, board);
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
  }

  addAokanGantry(0, -48, 0, ["↑ コロン中央駅・北夜景PA", "← 西住宅街・田んぼ・浜辺", "→ 港・メガモール・首都高"]);
  addAokanGantry(0, 52, Math.PI, ["↑ 都心・コロン中央駅", "← 浜辺・サンセットビーチ", "→ 港・コンテナ埠頭"]);
  addAokanGantry(145, 0, -Math.PI / 2, ["↑ MEGAモール・東国道", "↗ 首都高 東IC入口", "→ 港・海鮮市場"]);
  addAokanGantry(-145, 0, Math.PI / 2, ["↑ 西住宅街・田んぼ・稲穂駅", "← 浜辺・サンセットビーチ", "→ 道の駅みのり・神社"]);
  addAokanGantry(0, 425, Math.PI, ["↑ レインボー大橋・大観覧車", "← 浜辺・ビーチリゾート", "→ 港・コンテナ埠頭・灯台"]);
  addAokanGantry(-560, -140, 0, ["↑ 道の駅みのり・田んぼ・神社", "⚠ この先 踏切あり（一時停止）", "← 稲穂駅・田舎道"]);

  // 4. 歩道沿いガードレール（白パイプ＋支柱、InstancedMesh）
  const grRails = [];
  const grPosts = [];
  for (let v = -220; v <= 220; v += 20) {
    if (Math.abs(v) < 24 || Math.abs(Math.abs(v) - 82) < 18 || (v > 24 && v < 60)) continue;
    for (const side of [-8.3, 8.3]) {
      grRails.push({ x: v, y: 0.68, z: side, w: 12, h: 0.22, d: 0.12 });
      grPosts.push({ x: v - 5, y: 0.42, z: side, w: 0.1, h: 0.84, d: 0.1 });
      grPosts.push({ x: v + 5, y: 0.42, z: side, w: 0.1, h: 0.84, d: 0.1 });
    }
  }
  city.addInstancedBoxes(grRails, new THREE.MeshStandardMaterial({ color: "#e5e7eb", roughness: 0.35, metalness: 0.35 }), { castShadow: false });
  city.addInstancedBoxes(grPosts, new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.4, metalness: 0.4 }), { castShadow: false });

  // ==========================================
  // 5. 実際に登って歩いて渡れる「日本式歩道橋」2基
  // ==========================================
  const overpasses = [];

  function buildOverpass(cfg) {
    const steelMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.42, metalness: 0.48 });
    const deckMat = new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.85 });
    const railMat = new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#38bdf8", emissiveIntensity: 0.8, roughness: 0.3 });
    gfx.nightEmissives.push({ mat: railMat, maxIntensity: 1.5, alwaysOn: true });

    const H = cfg.height; // 5.4m
    const W = cfg.width;  // 3.4m

    if (cfg.spanAxis === "z") {
      // E-W道路（z=-11.5..+11.5）をまたぐ歩道橋（中央大通り x=38）
      const len = cfg.spanMax - cfg.spanMin;
      const midZ = (cfg.spanMax + cfg.spanMin) / 2;

      // 橋桁＆歩行床
      const deck = new THREE.Mesh(new THREE.BoxGeometry(W, 0.38, len), deckMat);
      deck.position.set(cfg.x, H - 0.19, midZ);
      deck.castShadow = true;
      deck.receiveShadow = true;
      scene.add(deck);
      gfx.registerObstacle(deck);

      // 左右の手すり＆手すり上LED
      for (const sx of [-W / 2 + 0.1, W / 2 - 0.1]) {
        const fence = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, len), steelMat);
        fence.position.set(cfg.x + sx, H + 0.58, midZ);
        scene.add(fence);
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), railMat);
        led.position.set(cfg.x + sx, H + 1.18, midZ);
        scene.add(led);
      }
      // 橋脚（歩道上）
      for (const pz of [cfg.spanMin + 0.6, cfg.spanMax - 0.6]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, H, 10), steelMat);
        p.position.set(cfg.x, H / 2, pz);
        scene.add(p);
      }

      // 北・南それぞれの階段（x = cfg.x + W/2 から +stairLen 方向へ緩やかに降りる）
      const stairLen = cfg.stairLen;
      const stairHyp = Math.hypot(stairLen, H);
      const stairAng = Math.atan2(H, stairLen);
      for (const sz of [cfg.spanMin, cfg.spanMax]) {
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(stairHyp, 0.32, 2.5), deckMat);
        ramp.position.set(cfg.x + W / 2 + stairLen / 2, H / 2 - 0.15, sz);
        ramp.rotation.z = -stairAng;
        ramp.receiveShadow = true;
        scene.add(ramp);
        // 段差ステップ装飾
        for (let s = 1; s < 16; s++) {
          const frac = s / 16;
          const step = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 2.45), steelMat);
          step.position.set(cfg.x + W / 2 + frac * stairLen, (1 - frac) * H, sz);
          scene.add(step);
        }
        // 踊り場
        const land = new THREE.Mesh(new THREE.BoxGeometry(W, 0.36, 2.7), deckMat);
        land.position.set(cfg.x, H - 0.18, sz);
        scene.add(land);
      }
    } else {
      // N-S道路（x=-11.5..+11.5）をまたぐ歩道橋（中央駅前 z=-152）
      const len = cfg.spanMax - cfg.spanMin;
      const midX = (cfg.spanMax + cfg.spanMin) / 2;

      const deck = new THREE.Mesh(new THREE.BoxGeometry(len, 0.38, W), deckMat);
      deck.position.set(midX, H - 0.19, cfg.z);
      deck.castShadow = true;
      deck.receiveShadow = true;
      scene.add(deck);
      gfx.registerObstacle(deck);

      for (const sz of [-W / 2 + 0.1, W / 2 - 0.1]) {
        const fence = new THREE.Mesh(new THREE.BoxGeometry(len, 1.15, 0.14), steelMat);
        fence.position.set(midX, H + 0.58, cfg.z + sz);
        scene.add(fence);
        const led = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), railMat);
        led.position.set(midX, H + 1.18, cfg.z + sz);
        scene.add(led);
      }
      for (const px of [cfg.spanMin + 0.6, cfg.spanMax - 0.6]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, H, 10), steelMat);
        p.position.set(px, H / 2, cfg.z);
        scene.add(p);
      }

      const stairLen = cfg.stairLen;
      const stairHyp = Math.hypot(stairLen, H);
      const stairAng = Math.atan2(H, stairLen);
      for (const sx of [cfg.spanMin, cfg.spanMax]) {
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.32, stairHyp), deckMat);
        ramp.position.set(sx, H / 2 - 0.15, cfg.z - W / 2 - stairLen / 2);
        ramp.rotation.x = -stairAng;
        ramp.receiveShadow = true;
        scene.add(ramp);
        for (let s = 1; s < 16; s++) {
          const frac = s / 16;
          const step = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.14, 0.55), steelMat);
          step.position.set(sx, (1 - frac) * H, cfg.z - W / 2 - frac * stairLen);
          scene.add(step);
        }
        const land = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.36, W), deckMat);
        land.position.set(sx, H - 0.18, cfg.z);
        scene.add(land);
      }
    }

    overpasses.push(cfg);
  }

  // 歩道橋1：都心大通り歩道橋（x=38、南北を横断）
  buildOverpass({ name: "都心大通り歩道橋", spanAxis: "z", x: 38, spanMin: -11.5, spanMax: 11.5, width: 3.4, height: 5.4, stairLen: 12 });
  // 歩道橋2：中央駅前歩道橋（z=-152、東西を横断して駅広場へ直結）
  buildOverpass({ name: "中央駅前歩道橋", spanAxis: "x", z: -152, spanMin: -11.5, spanMax: 11.5, width: 3.6, height: 5.4, stairLen: 12 });

  // 歩道橋の高さ判定（階段を歩けば0→5.4mへ自然に登れ、下を走る車には干渉しない）
  function getGroundHeight(x, z, curY = 0) {
    let h = 0;
    for (const ov of overpasses) {
      const H = ov.height;
      const hw = ov.width / 2 + 0.35;
      if (ov.spanAxis === "z") {
        // 階段スロープ（北＆南）
        const sx0 = ov.x + ov.width / 2;
        const sx1 = sx0 + ov.stairLen;
        if (x >= sx0 - 0.5 && x <= sx1 + 0.5) {
          if (Math.abs(z - ov.spanMin) <= 1.55 || Math.abs(z - ov.spanMax) <= 1.55) {
            const frac = Math.max(0, Math.min(1, (sx1 - x) / ov.stairLen));
            h = Math.max(h, frac * H);
          }
        }
        // 橋の上（すでに登っている場合のみ乗る）
        if (curY >= 2.2 && Math.abs(x - ov.x) <= hw && z >= ov.spanMin - 1.5 && z <= ov.spanMax + 1.5) {
          h = Math.max(h, H);
        }
      } else {
        const sz0 = ov.z - ov.width / 2;
        const sz1 = sz0 - ov.stairLen;
        if (z <= sz0 + 0.5 && z >= sz1 - 0.5) {
          if (Math.abs(x - ov.spanMin) <= 1.55 || Math.abs(x - ov.spanMax) <= 1.55) {
            const frac = Math.max(0, Math.min(1, (z - sz1) / ov.stairLen));
            h = Math.max(h, frac * H);
          }
        }
        if (curY >= 2.2 && Math.abs(z - ov.z) <= hw && x >= ov.spanMin - 1.5 && x <= ov.spanMax + 1.5) {
          h = Math.max(h, H);
        }
      }
    }
    return h;
  }

  return { getGroundHeight, colliders };
}
