import { APP_VERSION, DEFAULT_WORLD_CONFIG, isFirebaseConfigured } from "./config.js";
import {
  subscribeAuth,
  loginWithGoogle,
  loginWithEmail,
  signupWithEmail,
  getLinkedProviders,
  linkGoogleAccount,
  linkEmailPassword,
  unlinkGoogleAccount,
  loadOrCreateUserDoc,
  saveUserDoc,
  resetUserLivingData,
  subscribeWorldConfig,
  updatePresence,
  clearPresence,
  subscribePresence,
  sendAreaChat,
  subscribeAreaChat,
  sendMoneyTransfer,
  subscribeIncomingTransfers,
  logoutAccount,
} from "./auth_db.js";
import {
  SoundEngine,
  GraphicsEngine,
  TextureLab,
  createHighQualityAvatar,
  applyAvatarStyle,
  animateAvatar,
} from "./graphics.js";
import { CityWorld, CITY_SPOTS } from "./city.js";
import { VEHICLE_CATALOG, getVehicleSpec, createVehicleMesh, VehicleManager } from "./vehicles.js";
import {
  SHOP_ITEMS,
  FURNITURE_CATALOG,
  APPAREL_CATALOG,
  PROPERTY_CATALOG,
  STOCK_LIST,
  findMasterItem,
  StockMarket,
  FieldJobManager,
  calcPendingPropertyIncome,
} from "./systems.js";

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

const $ = (id) => document.getElementById(id);

// コアエンジン初期化
const sound = new SoundEngine();
const gfx = new GraphicsEngine($("canvas-wrap"));
const city = new CityWorld(gfx, sound);
const vehicles = new VehicleManager(gfx, city, sound);
const stockMarket = new StockMarket();
const fieldJobs = new FieldJobManager(city, sound);

// プレイヤーアバター
const playerMesh = createHighQualityAvatar();
gfx.scene.add(playerMesh);
let playerChatSprite = null;
let playerChatTimer = null;

// マルチプレイ他プレイヤー描画管理
const remoteMap = new Map();
let remoteList = [];

// アプリ状態
let currentUser = null;
let userData = null;
let worldConfig = { ...DEFAULT_WORLD_CONFIG };
let unsubWorldCfg = null;
let unsubPresence = null;
let unsubChat = null;
let unsubTransfers = null;
let chatMessages = [];
let authMode = "login";
let decorateMode = false;
let decorateIdx = 0;
let activePhoneApp = null;
let sittingSpot = null;
let runToggle = false;
let nitroActive = false;
let waveUntil = 0;
let navSpot = null;

// 入力管理
const keys = {};
let joyVec = { x: 0, y: 0 };
let joyPointerId = null;
let lookPointerId = null;
let lookLast = { x: 0, y: 0 };
let mouseLooking = false;
let stepTimer = 0;
let lastPresenceSent = 0;
let lastPosSaved = 0;
let lastSavedPos = { x: 0, z: 0 };
let myLastChatBubble = null;
let toastTimer = null;
let fpsFrames = 0;
let fpsLastCheck = performance.now();

// 秘密の管理ページ 5連タップ検出（「さかなサン」方式）
let secretTapCount = 0;
let secretTapTimer = null;
function handleSecretAdminTap() {
  secretTapCount += 1;
  clearTimeout(secretTapTimer);
  secretTapTimer = setTimeout(() => { secretTapCount = 0; }, 1800);
  if (secretTapCount >= 5) {
    secretTapCount = 0;
    location.href = "./admin.html";
  }
}
$("secret-title-tap").addEventListener("click", handleSecretAdminTap);

function showToast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2900);
}

function setSyncState(syncing) {
  const el = $("sync-indicator");
  el.classList.toggle("syncing", syncing);
  $("sync-text").textContent = syncing ? "同期中..." : "同期済み";
}

function updateTopHudCounters() {
  if (!userData) return;
  $("hud-hunger").textContent = Math.round(userData.state.hunger ?? 85);
  $("hud-mood").textContent = Math.round(userData.state.mood ?? 90);
  const totalMoney = (userData.state.moneyCash || 0) + (userData.state.moneyBank || 0);
  $("hud-money").textContent = totalMoney.toLocaleString();
}

async function persistNow() {
  if (!currentUser || !userData) return;
  setSyncState(true);
  userData.state.position = {
    x: Number(playerMesh.position.x.toFixed(2)),
    y: Number(playerMesh.position.y.toFixed(2)),
    z: Number(playerMesh.position.z.toFixed(2)),
  };
  userData.state.rotationY = Number(playerMesh.rotation.y.toFixed(2));
  updateTopHudCounters();
  try {
    await saveUserDoc(currentUser.uid, userData);
    lastSavedPos = { x: userData.state.position.x, z: userData.state.position.z };
    lastPosSaved = performance.now();
  } catch (e) {
    console.error(e);
  } finally {
    setSyncState(false);
  }
}

function pushPresenceNow(mode = "idle") {
  if (!currentUser || !userData) return;
  lastPresenceSent = performance.now();
  const vId = vehicles.isDriving && vehicles.spawnedVehicle ? vehicles.spawnedVehicle.id : null;
  const vCol = vId ? (userData.state.vehicleColors?.[vId] || getVehicleSpec(vId).defaultColor) : null;
  updatePresence(currentUser.uid, {
    displayName: userData.profile.displayName,
    avatar: userData.profile.avatar,
    position: {
      x: Number(playerMesh.position.x.toFixed(2)),
      y: Number(playerMesh.position.y.toFixed(2)),
      z: Number(playerMesh.position.z.toFixed(2)),
    },
    rotationY: Number(playerMesh.rotation.y.toFixed(2)),
    animMode: mode,
    vehicleId: vId,
    vehicleColor: vCol,
    chatBubble: myLastChatBubble,
  }).catch(() => {});
}

function showPlayerBubble(text) {
  if (playerChatSprite) {
    playerMesh.remove(playerChatSprite);
    playerChatSprite.material.map.dispose();
    playerChatSprite.material.dispose();
  }
  playerChatSprite = TextureLab.textSprite(text, "rgba(255,255,255,0.94)", "#0f172a");
  playerChatSprite.position.set(0, 2.5, 0);
  playerMesh.add(playerChatSprite);
  clearTimeout(playerChatTimer);
  playerChatTimer = setTimeout(() => {
    if (playerChatSprite) {
      playerMesh.remove(playerChatSprite);
      playerChatSprite = null;
    }
  }, 6000);
}

function syncRemotePlayersScene(list) {
  remoteList = list;
  const activeIds = new Set();
  for (const p of list) {
    activeIds.add(p.uid);
    let entry = remoteMap.get(p.uid);
    if (!entry) {
      const avatarMesh = createHighQualityAvatar(p.avatar);
      const tag = TextureLab.textSprite(p.displayName || "住民", "rgba(15,23,42,0.78)", "#e2e8f0");
      tag.position.set(0, 2.15, 0);
      tag.scale.set(1.75, 0.44, 1);
      avatarMesh.add(tag);
      avatarMesh.position.set(p.position?.x || 0, p.position?.y || 0, p.position?.z || 0);
      gfx.scene.add(avatarMesh);
      entry = {
        avatarMesh,
        vehicleMesh: null,
        vehicleId: null,
        targetPos: avatarMesh.position.clone(),
        targetRotY: p.rotationY || 0,
        animMode: "idle",
        bubbleTs: 0,
        bubbleSprite: null,
      };
      remoteMap.set(p.uid, entry);
    }

    entry.targetPos.set(p.position?.x || 0, p.position?.y || 0, p.position?.z || 0);
    entry.targetRotY = p.rotationY || 0;
    entry.animMode = p.animMode || "idle";
    applyAvatarStyle(entry.avatarMesh, p.avatar);

    // 乗車中ビークル同期
    if (p.vehicleId !== entry.vehicleId) {
      if (entry.vehicleMesh) {
        gfx.scene.remove(entry.vehicleMesh);
        entry.vehicleMesh = null;
      }
      entry.vehicleId = p.vehicleId || null;
      if (entry.vehicleId) {
        entry.vehicleMesh = createVehicleMesh(entry.vehicleId, p.vehicleColor);
        entry.vehicleMesh.position.set(entry.targetPos.x, 0.04, entry.targetPos.z);
        gfx.scene.add(entry.vehicleMesh);
      }
    }

    // 吹き出し同期
    if (p.chatBubble?.text && p.chatBubble.timestamp !== entry.bubbleTs && Date.now() - p.chatBubble.timestamp < 6500) {
      entry.bubbleTs = p.chatBubble.timestamp;
      if (entry.bubbleSprite) entry.avatarMesh.remove(entry.bubbleSprite);
      entry.bubbleSprite = TextureLab.textSprite(p.chatBubble.text, "rgba(255,255,255,0.94)", "#0f172a");
      entry.bubbleSprite.position.set(0, 2.68, 0);
      entry.avatarMesh.add(entry.bubbleSprite);
    } else if (entry.bubbleSprite && Date.now() - entry.bubbleTs > 6500) {
      entry.avatarMesh.remove(entry.bubbleSprite);
      entry.bubbleSprite = null;
    }
  }

  for (const [uid, entry] of remoteMap.entries()) {
    if (!activeIds.has(uid)) {
      gfx.scene.remove(entry.avatarMesh);
      if (entry.vehicleMesh) gfx.scene.remove(entry.vehicleMesh);
      remoteMap.delete(uid);
    }
  }
}

// ==========================================
// 認証＆初期化フロー
// ==========================================
if (!isFirebaseConfigured()) $("config-warning").classList.remove("hidden");

$("tab-login").addEventListener("click", () => {
  authMode = "login";
  $("tab-login").classList.add("active");
  $("tab-signup").classList.remove("active");
  $("email-submit-btn").textContent = "メールでログイン";
  $("auth-error").textContent = "";
});
$("tab-signup").addEventListener("click", () => {
  authMode = "signup";
  $("tab-signup").classList.add("active");
  $("tab-login").classList.remove("active");
  $("email-submit-btn").textContent = "新しいアカウントを作成";
  $("auth-error").textContent = "";
});

$("email-auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  sound.unlock();
  $("auth-error").textContent = "";
  try {
    if (authMode === "login") await loginWithEmail($("auth-email").value.trim(), $("auth-password").value);
    else await signupWithEmail($("auth-email").value.trim(), $("auth-password").value);
  } catch (err) {
    $("auth-error").textContent = `認証エラー: ${err.message}`;
  }
});

$("google-login-btn").addEventListener("click", async () => {
  sound.unlock();
  $("auth-error").textContent = "";
  try {
    await loginWithGoogle();
  } catch (err) {
    $("auth-error").textContent = `Googleログインエラー: ${err.message}`;
  }
});

$("init-done-btn").addEventListener("click", async () => {
  sound.unlock();
  const name = $("init-name").value.trim() || "住民";
  userData.initialized = true;
  userData.profile.displayName = name;
  userData.profile.avatar = {
    ...userData.profile.avatar,
    hairStyle: $("init-hair-style").value,
    hairColor: $("init-hair").value,
    topColor: $("init-top").value,
    bottomColor: $("init-bottom").value,
    eyeColor: $("init-eye").value,
  };
  applyUserDataToWorld();
  $("onboarding-modal").classList.add("hidden");
  $("hud").classList.remove("hidden");
  await persistNow();
  pushPresenceNow("idle");
  showToast(`${name}さん、コロン・シティへようこそ！`);
});

function applyUserDataToWorld() {
  applyAvatarStyle(playerMesh, userData.profile.avatar);
  playerMesh.position.set(userData.state.position.x, userData.state.position.y || 0, userData.state.position.z);
  playerMesh.rotation.y = userData.state.rotationY || 0;
  city.setRoomLight(userData.state.lightOn);
  city.applyFurnitureLayout(userData.roomFurniture);
  gfx.cameraMode = userData.settings.cameraMode || "third";
  gfx.desiredDist = userData.settings.cameraDist || 4.6;
  gfx.wetRoad = userData.settings.wetRoad !== false;
  gfx.setQuality(userData.settings.graphicsQuality || "high");
  sound.setEnabled(userData.settings.soundEnabled !== false);
  $("hud-fps").classList.toggle("hidden", !userData.settings.showFps);
  $("btn-camera-toggle").textContent = gfx.cameraMode === "first" ? "👁️ 一人称" : "👁️ 三人称";
  updateTopHudCounters();
  lastSavedPos = { x: userData.state.position.x, z: userData.state.position.z };
}

subscribeAuth(async (user) => {
  if (unsubWorldCfg) { unsubWorldCfg(); unsubWorldCfg = null; }
  if (unsubPresence) { unsubPresence(); unsubPresence = null; }
  if (unsubChat) { unsubChat(); unsubChat = null; }
  if (unsubTransfers) { unsubTransfers(); unsubTransfers = null; }
  currentUser = user;

  if (!user) {
    userData = null;
    vehicles.despawn();
    fieldJobs.cancel();
    $("auth-screen").classList.remove("hidden");
    $("onboarding-modal").classList.add("hidden");
    $("hud").classList.add("hidden");
    $("phone-backdrop").classList.add("hidden");
    $("modal-backdrop").classList.add("hidden");
    return;
  }

  $("auth-screen").classList.add("hidden");
  userData = await loadOrCreateUserDoc(user.uid, user.displayName || "住民");
  applyUserDataToWorld();

  if (!userData.initialized) {
    $("init-name").value = userData.profile.displayName === "住民" ? "" : userData.profile.displayName;
    $("onboarding-modal").classList.remove("hidden");
  } else {
    $("hud").classList.remove("hidden");
    pushPresenceNow("idle");
  }

  unsubWorldCfg = subscribeWorldConfig((cfg) => {
    worldConfig = cfg;
    const banner = $("world-banner");
    if (cfg.announcement) {
      banner.textContent = `📢 ${cfg.announcement}`;
      banner.classList.remove("hidden");
    } else {
      banner.classList.add("hidden");
    }
    $("maint-screen").classList.toggle("hidden", !cfg.maintenanceMode);
  });

  unsubPresence = subscribePresence(user.uid, (others) => {
    syncRemotePlayersScene(others);
    $("phone-online-count").textContent = `オンライン ${others.length + 1}人`;
  });

  unsubChat = subscribeAreaChat((msgs) => {
    chatMessages = msgs;
    if (activePhoneApp === "chat") renderPhoneApp("chat");
  });

  unsubTransfers = subscribeIncomingTransfers(user.uid, async (tx) => {
    if (!userData) return;
    userData.state.moneyBank += tx.amount;
    userData.transactions.unshift({
      id: tx.id,
      type: "in",
      label: `${tx.fromName}さんから送金受取`,
      amount: tx.amount,
      timestamp: Date.now(),
    });
    sound.playCash();
    showToast(`💸 ${tx.fromName}さんから ¥${tx.amount.toLocaleString()} を受け取りました！`);
    await persistNow();
  });
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && currentUser && userData) persistNow();
});
window.addEventListener("beforeunload", () => {
  if (currentUser) clearPresence(currentUser.uid);
});

// ==========================================
// 汎用モーダル・店舗・ジョブミニゲーム
// ==========================================
function openModal(title, html) {
  $("modal-title").textContent = title;
  $("modal-body").innerHTML = html;
  $("modal-backdrop").classList.remove("hidden");
}
function closeModal() { $("modal-backdrop").classList.add("hidden"); }
$("modal-close").addEventListener("click", closeModal);
$("modal-backdrop").addEventListener("click", (e) => { if (e.target === $("modal-backdrop")) closeModal(); });

function discountedPrice(price) {
  return Math.max(10, Math.round(price * (worldConfig.shopDiscount || 1)));
}

async function buyConsumable(item, payWith = "cash") {
  const cost = discountedPrice(item.price);
  const key = payWith === "bank" ? "moneyBank" : "moneyCash";
  if (userData.state[key] < cost) {
    showToast(payWith === "bank" ? "口座残高が足りません。" : "現金が足りません。");
    return false;
  }
  userData.state[key] -= cost;
  const ex = userData.inventory.find((i) => i.itemId === item.id);
  if (ex) ex.count += 1;
  else userData.inventory.push({ itemId: item.id, name: item.name, category: item.category, count: 1 });
  userData.transactions.unshift({
    id: String(Date.now()),
    type: "out",
    label: `${item.name} 購入`,
    amount: -cost,
    timestamp: Date.now(),
  });
  sound.playCash();
  showToast(`${item.name}を買った（¥${cost.toLocaleString()}）`);
  await persistNow();
  return true;
}

function openShopModal(title, listKey, allowBank = true) {
  const list = SHOP_ITEMS[listKey] || [];
  const rows = list.map((it) => {
    const p = discountedPrice(it.price);
    return `
      <div class="list-item">
        <div>
          <strong>${it.name}</strong>
          <div class="hint-text">¥${p.toLocaleString()} / 満腹+${it.hunger} 気分+${it.mood}</div>
        </div>
        <div class="btn-row" style="flex:0 0 auto;">
          <button class="btn small" data-shop-buy="${it.id}" data-pay="cash">現金</button>
          ${allowBank ? `<button class="btn small primary" data-shop-buy="${it.id}" data-pay="bank">口座</button>` : ""}
        </div>
      </div>
    `;
  }).join("");
  openModal(title, `<div class="hint-text">現金 ¥${userData.state.moneyCash.toLocaleString()} / 口座 ¥${userData.state.moneyBank.toLocaleString()}</div>${rows}`);
  $("modal-body").querySelectorAll("[data-shop-buy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const it = list.find((x) => x.id === btn.dataset.shopBuy);
      await buyConsumable(it, btn.dataset.pay);
      openShopModal(title, listKey, allowBank);
    });
  });
}

function openApparelModal() {
  const rows = APPAREL_CATALOG.map((it) => {
    const p = discountedPrice(it.price);
    return `
      <div class="list-item">
        <div><strong>${it.name}</strong><div class="hint-text">¥${p.toLocaleString()}</div></div>
        <button class="btn small primary" data-apparel="${it.id}" type="button">購入＆適用</button>
      </div>
    `;
  }).join("");
  openModal("STYLE LAB（ファッション＆ヘア）", `<div class="hint-text">口座残高：¥${userData.state.moneyBank.toLocaleString()}</div>${rows}`);
  $("modal-body").querySelectorAll("[data-apparel]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const it = APPAREL_CATALOG.find((x) => x.id === btn.dataset.apparel);
      const p = discountedPrice(it.price);
      if (userData.state.moneyBank < p) return showToast("口座残高が足りません。");
      userData.state.moneyBank -= p;
      userData.profile.avatar[it.kind] = it.value;
      userData.transactions.unshift({ id: String(Date.now()), type: "out", label: `STYLE LAB: ${it.name}`, amount: -p, timestamp: Date.now() });
      applyAvatarStyle(playerMesh, userData.profile.avatar);
      sound.playCash();
      await persistNow();
      pushPresenceNow("idle");
      showToast(`${it.name}に着替えました！`);
      openApparelModal();
    });
  });
}

function openFurnitureShopModal() {
  const rows = FURNITURE_CATALOG.map((f) => {
    const p = discountedPrice(f.price);
    return `
      <div class="list-item">
        <div><strong>${f.name}</strong><div class="hint-text">¥${p.toLocaleString()}・${f.desc}</div></div>
        <button class="btn small primary" data-furn="${f.type}" type="button">購入</button>
      </div>
    `;
  }).join("");
  openModal("MODERN HOME（インテリア家具）", `<div class="hint-text">購入した家具は自宅マンション101号室へ即配達され、模様替えできます。</div>${rows}`);
  $("modal-body").querySelectorAll("[data-furn]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const f = FURNITURE_CATALOG.find((x) => x.type === btn.dataset.furn);
      const p = discountedPrice(f.price);
      if (userData.state.moneyBank < p) return showToast("口座残高が足りません。");
      userData.state.moneyBank -= p;
      userData.roomFurniture.push({
        id: `${f.type}_${Date.now()}`,
        type: f.type,
        name: f.name,
        x: -34 + (Math.random() - 0.5) * 3,
        z: -26 + (Math.random() - 0.5) * 3,
        rotY: 0,
      });
      userData.transactions.unshift({ id: String(Date.now()), type: "out", label: `家具購入: ${f.name}`, amount: -p, timestamp: Date.now() });
      city.applyFurnitureLayout(userData.roomFurniture);
      sound.playCash();
      await persistNow();
      showToast(`${f.name}を自宅へ配達しました！`);
      openFurnitureShopModal();
    });
  });
}

function openDealerModal() {
  const owned = userData.state.ownedVehicles || [];
  const rows = VEHICLE_CATALOG.map((v) => {
    const isOwned = owned.includes(v.id);
    const p = discountedPrice(v.price);
    return `
      <div class="list-item">
        <div>
          <strong>${v.name}</strong>
          <div class="hint-text">最高速 ${Math.round(v.maxSpeed * 3.6)}km/h ・ ${isOwned ? "所有済み" : `¥${p.toLocaleString()}`}</div>
          <div class="hint-text">${v.desc}</div>
        </div>
        ${isOwned
          ? `<button class="btn small ok" data-v-summon="${v.id}" type="button">呼び出す</button>`
          : `<button class="btn small primary" data-v-buy="${v.id}" type="button">購入</button>`
        }
      </div>
    `;
  }).join("");
  openModal("NEO MOTORS（カー＆バイクディーラー）", `<div class="hint-text">口座残高：¥${userData.state.moneyBank.toLocaleString()}</div>${rows}`);
  $("modal-body").querySelectorAll("[data-v-buy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const v = getVehicleSpec(btn.dataset.vBuy);
      const p = discountedPrice(v.price);
      if (userData.state.moneyBank < p) return showToast("口座残高が足りません。");
      userData.state.moneyBank -= p;
      userData.state.ownedVehicles.push(v.id);
      userData.state.vehicleColors[v.id] = v.defaultColor;
      userData.transactions.unshift({ id: String(Date.now()), type: "out", label: `車両購入: ${v.name}`, amount: -p, timestamp: Date.now() });
      sound.playCash();
      await persistNow();
      showToast(`${v.name}を購入しました！ガレージからいつでも呼び出せます。`);
      openDealerModal();
    });
  });
  $("modal-body").querySelectorAll("[data-v-summon]").forEach((btn) => {
    btn.addEventListener("click", () => {
      summonVehicleNearPlayer(btn.dataset.vSummon);
      closeModal();
    });
  });
}

function openRealtyModal() {
  const owned = userData.state.properties || [];
  const inc = calcPendingPropertyIncome(userData);
  const rows = PROPERTY_CATALOG.map((pr) => {
    const has = owned.includes(pr.id);
    const p = discountedPrice(pr.price);
    return `
      <div class="list-item">
        <div>
          <strong>${pr.name}</strong>
          <div class="hint-text">収益 ¥${pr.incomePerMin.toLocaleString()}/分 ・ ${has ? "所有済み" : `¥${p.toLocaleString()}`}</div>
          <div class="hint-text">${pr.desc}</div>
        </div>
        ${has ? `<span class="hint-text" style="color:#4ade80;">稼働中</span>` : `<button class="btn small primary" data-prop-buy="${pr.id}" type="button">購入</button>`}
      </div>
    `;
  }).join("");
  openModal("CORON REALTY（不動産＆店舗オーナー）", `
    <div class="section-card">
      <div class="phone-money-row"><span>現在の不労所得ペース</span><strong>¥${inc.perMin.toLocaleString()}/分</strong></div>
      <div class="phone-money-row"><span>未回収の収益（${inc.minutes}分分）</span><strong style="color:#4ade80;">¥${inc.total.toLocaleString()}</strong></div>
      <button id="realty-claim-btn" class="btn small ok" type="button" ${inc.total <= 0 ? "disabled" : ""}>収益を口座へ回収する</button>
    </div>
    ${rows}
  `);
  $("realty-claim-btn")?.addEventListener("click", async () => {
    await claimPropertyIncome();
    openRealtyModal();
  });
  $("modal-body").querySelectorAll("[data-prop-buy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const pr = PROPERTY_CATALOG.find((x) => x.id === btn.dataset.propBuy);
      const p = discountedPrice(pr.price);
      if (userData.state.moneyBank < p) return showToast("口座残高が足りません。");
      userData.state.moneyBank -= p;
      userData.state.properties.push(pr.id);
      if (userData.state.properties.length === 1) userData.state.lastIncomeAt = Date.now();
      userData.profile.title = "街のオーナー";
      userData.transactions.unshift({ id: String(Date.now()), type: "out", label: `物件購入: ${pr.name}`, amount: -p, timestamp: Date.now() });
      sound.playCash();
      await persistNow();
      showToast(`${pr.name}のオーナーになりました！`);
      openRealtyModal();
    });
  });
}

async function claimPropertyIncome() {
  const inc = calcPendingPropertyIncome(userData);
  if (inc.total <= 0) return showToast("まだ回収できる収益がありません。");
  userData.state.moneyBank += inc.total;
  userData.state.lastIncomeAt = Date.now();
  userData.transactions.unshift({ id: String(Date.now()), type: "in", label: "物件・店舗オーナー収益", amount: inc.total, timestamp: Date.now() });
  sound.playCash();
  await persistNow();
  showToast(`オーナー収益 ¥${inc.total.toLocaleString()} を受け取りました！`);
}

function addJobExp(jobKey, amount = 1) {
  userData.state.jobExp[jobKey] = (userData.state.jobExp[jobKey] || 0) + amount;
  const newRank = 1 + Math.floor(userData.state.jobExp[jobKey] / 3);
  if (newRank > (userData.state.jobRanks[jobKey] || 1)) {
    userData.state.jobRanks[jobKey] = newRank;
    showToast(`🎉 職ランクが Lv.${newRank} にアップ！給料が増えました！`);
  }
}

function openConbiniWorkModal() {
  const tasks = ["おにぎり棚の補充", "ホットスナック確認", "冷蔵ドリンク前出し", "新刊雑誌の陳列", "レジ袋・お箸補充"];
  let step = 0;
  const rank = userData.state.jobRanks.conbini || 1;
  const pay = Math.round((850 + rank * 180) * (worldConfig.payMultiplier || 1));
  function render() {
    openModal(`CORON MART バイト（Lv.${rank}）`, `
      <div class="work-card">
        <p class="hint-text">報酬予定：¥${pay.toLocaleString()}（${step + 1} / ${tasks.length}）</p>
        <h3 style="margin:12px 0;">「${tasks[step]}」</h3>
        <button id="work-next-btn" class="btn primary" type="button">作業をこなす</button>
      </div>
    `);
    $("work-next-btn").addEventListener("click", async () => {
      sound.playClick();
      step += 1;
      if (step >= tasks.length) {
        userData.state.moneyBank += pay;
        userData.state.hunger = Math.max(10, userData.state.hunger - 6);
        addJobExp("conbini", 1);
        userData.transactions.unshift({ id: String(Date.now()), type: "in", label: `コンビニバイト給料(Lv.${rank})`, amount: pay, timestamp: Date.now() });
        closeModal();
        sound.playCash();
        showToast(`お疲れさまでした！口座に ¥${pay.toLocaleString()} が入りました。`);
        await persistNow();
      } else render();
    });
  }
  render();
}

function openCafeWorkModal() {
  const orders = [
    { ask: "アイス・カフェラテ", choices: ["アイス・カフェラテ", "ホット・エスプレッソ", "キャラメルフラッペ"] },
    { ask: "焼きたてクロワッサン", choices: ["チーズケーキ", "焼きたてクロワッサン", "抹茶マフィン"] },
    { ask: "キャラメルマキアート", choices: ["キャラメルマキアート", "玉露グリーンティー", "ホットミルク"] },
  ];
  let idx = 0;
  const rank = userData.state.jobRanks.cafe || 1;
  const pay = Math.round((1050 + rank * 220) * (worldConfig.payMultiplier || 1));
  function render() {
    const o = orders[idx];
    const btns = o.choices.map((c) => `<button class="btn small" data-barista="${c}" type="button">${c}</button>`).join("");
    openModal(`CAFÉ LUMINA バリスタ（Lv.${rank}）`, `
      <div class="work-card">
        <p class="hint-text">お客様の注文（${idx + 1} / ${orders.length}）</p>
        <h3 style="margin:10px 0;">「${o.ask} を1つお願いします」</h3>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">${btns}</div>
      </div>
    `);
    $("modal-body").querySelectorAll("[data-barista]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (btn.dataset.barista !== o.ask) return showToast("別の注文みたいです！もう一回確認しよう。");
        sound.playClick();
        idx += 1;
        if (idx >= orders.length) {
          userData.state.moneyBank += pay;
          userData.state.mood = Math.min(100, userData.state.mood + 6);
          addJobExp("cafe", 1);
          userData.transactions.unshift({ id: String(Date.now()), type: "in", label: `バリスタバイト給料(Lv.${rank})`, amount: pay, timestamp: Date.now() });
          closeModal();
          sound.playCash();
          showToast(`素敵な接客でした！¥${pay.toLocaleString()} 獲得！`);
          await persistNow();
        } else render();
      });
    });
  }
  render();
}

function summonVehicleNearPlayer(vehicleId) {
  if (!userData) return;
  const col = userData.state.vehicleColors?.[vehicleId] || getVehicleSpec(vehicleId).defaultColor;
  // 室内にいる場合はアパート前の通りへ召喚
  const p = playerMesh.position;
  let sx = p.x + Math.sin(playerMesh.rotation.y) * 3.0;
  let sz = p.z + Math.cos(playerMesh.rotation.y) * 3.0;
  if ((p.x >= -39 && p.x <= -29 && p.z >= -31 && p.z <= -21) || city.collidesAt(sx, sz, 1.3)) {
    sx = -34;
    sz = -13.5;
  }
  vehicles.spawnOrMove(vehicleId, col, sx, sz, Math.PI / 2, p.y);
  userData.state.activeVehicleId = vehicleId;
  sound.playClick();
  showToast(`🚗 ${getVehicleSpec(vehicleId).name} を近くに呼び出しました！`);
}

// ==========================================
// インタラクト＆乗り物乗降
// ==========================================
function handleInteract() {
  sound.unlock();
  if (vehicles.isDriving) return;
  const target = city.getNearestInteractable(playerMesh.position);
  if (!target) return;

  if (target.id === "apt_door") city.toggleApartmentDoor();
  else if (target.id === "room_light") {
    userData.state.lightOn = !userData.state.lightOn;
    city.setRoomLight(userData.state.lightOn);
    sound.playClick();
    persistNow();
  } else if (target.id === "room_closet") openApparelModal();
  else if (target.id === "room_pc") { openPhone(); openPhoneApp("stocks"); }
  else if (target.id === "room_bed") {
    sittingSpot = "bed";
    const bed = userData.roomFurniture.find((f) => f.type === "bed");
    playerMesh.position.set((bed?.x ?? -37.2) + 0.5, 0.2, bed?.z ?? -29.2);
    userData.state.mood = Math.min(100, (userData.state.mood || 80) + 15);
    showToast("ベッドでくつろいだ（移動すると立ち上がります）");
    persistNow();
  } else if (target.id === "room_decorate") enterDecorateMode();
  else if (target.type === "vending") openShopModal("自動販売機", "vending", false);
  else if (target.id === "conbini_shop") openShopModal("CORON MART 24h", "conbini", true);
  else if (target.id === "conbini_work") openConbiniWorkModal();
  else if (target.id === "atm_machine") { openPhone(); openPhoneApp("wallet"); }
  else if (target.id === "cafe_shop") openShopModal("CAFÉ LUMINA", "cafe", true);
  else if (target.id === "cafe_work") openCafeWorkModal();
  else if (target.id === "cafe_seat") {
    sittingSpot = "cafe";
    playerMesh.position.set(-18, 0.16, -18.3);
    showToast("カフェのテラス席に座った。");
  } else if (target.id === "ramen_shop") openShopModal("麺屋 暁", "ramen", true);
  else if (target.id === "apparel_shop") openApparelModal();
  else if (target.id === "furniture_shop") openFurnitureShopModal();
  else if (target.id === "vehicle_dealer") openDealerModal();
  else if (target.id === "realty_office") openRealtyModal();
  else if (target.id === "park_bench") {
    sittingSpot = "bench";
    playerMesh.position.set(-62, 0.2, 45.7);
    playerMesh.rotation.y = Math.PI;
    showToast("河川敷のベンチに腰掛けた。");
  } else if (target.id === "delivery_hub") {
    const job = fieldJobs.startDelivery(userData.state.jobRanks.delivery || 1, worldConfig.payMultiplier || 1);
    navSpot = null;
    showToast(`🛵 ${job.title} へ光の柱を目印に向かおう！（報酬 ¥${job.reward.toLocaleString()}）`);
  } else if (target.id === "taxi_stand") {
    const vBonus = vehicles.spawnedVehicle && ["city_coupe", "cyber_gt"].includes(vehicles.spawnedVehicle.id) ? 1.35 : 1.0;
    const job = fieldJobs.startTaxi(userData.state.jobRanks.taxi || 1, worldConfig.payMultiplier || 1, vBonus);
    navSpot = null;
    showToast(`🚕 ${job.title} へ送迎スタート！（報酬 ¥${job.reward.toLocaleString()}）`);
  } else if (target.npc) {
    openModal(target.npc.name, `<p style="margin:0;line-height:1.65;">「${target.npc.line}」</p>`);
  }
}

$("btn-interact").addEventListener("click", handleInteract);

$("btn-board-vehicle").addEventListener("click", () => {
  sound.unlock();
  if (vehicles.canBoard(playerMesh.position)) {
    sittingSpot = null;
    vehicles.enter(playerMesh);
    $("drive-hud").classList.remove("hidden");
    $("btn-board-vehicle").classList.add("hidden");
    showToast("乗車しました！ジョイスティック／WASDで運転できます。");
    pushPresenceNow("drive");
  }
});

$("btn-exit-vehicle").addEventListener("click", () => {
  if (!vehicles.isDriving) return;
  vehicles.exit(playerMesh);
  $("drive-hud").classList.add("hidden");
  pushPresenceNow("idle");
});

$("btn-horn").addEventListener("click", () => sound.playHorn());
const boostBtn = $("btn-boost");
if (boostBtn) {
  boostBtn.addEventListener("pointerdown", () => { nitroActive = true; });
  const offBoost = () => { nitroActive = false; };
  boostBtn.addEventListener("pointerup", offBoost);
  boostBtn.addEventListener("pointerleave", offBoost);
  boostBtn.addEventListener("pointercancel", offBoost);
}
$("btn-run-toggle").addEventListener("click", () => {
  runToggle = !runToggle;
  $("btn-run-toggle").classList.toggle("active", runToggle);
});
$("btn-emote-wave").addEventListener("click", () => {
  waveUntil = performance.now() + 2600;
  pushPresenceNow("wave");
  showToast("👋 まわりに手を振った");
});
$("btn-job-cancel").addEventListener("click", () => {
  fieldJobs.cancel();
  navSpot = null;
  city.setDestinationBeacon(null);
  $("job-banner").classList.add("hidden");
});

// 模様替え操作
function enterDecorateMode() {
  decorateMode = true;
  decorateIdx = 0;
  $("decorate-bar").classList.remove("hidden");
  $("decorate-target-name").textContent = userData.roomFurniture[0]?.name || "";
}
document.querySelectorAll("[data-dec]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const act = btn.dataset.dec;
    if (act === "done") {
      decorateMode = false;
      $("decorate-bar").classList.add("hidden");
      await persistNow();
      showToast("部屋のレイアウトを自動保存しました。");
      return;
    }
    const f = userData.roomFurniture[decorateIdx];
    if (!f) return;
    if (act === "prev") {
      decorateIdx = (decorateIdx + 1) % userData.roomFurniture.length;
      $("decorate-target-name").textContent = userData.roomFurniture[decorateIdx]?.name || "";
      return;
    }
    const step = 0.5;
    if (act === "up") f.z = Math.max(-30.0, f.z - step);
    if (act === "down") f.z = Math.min(-22.2, f.z + step);
    if (act === "left") f.x = Math.max(-38.0, f.x - step);
    if (act === "right") f.x = Math.min(-30.0, f.x + step);
    if (act === "rot") f.rotY = (f.rotY || 0) + Math.PI / 4;
    city.applyFurnitureLayout(userData.roomFurniture);
  });
});

// ==========================================
// ゲーム内スマートフォン（9アプリ）
// ==========================================
function openPhone() {
  sound.unlock();
  activePhoneApp = null;
  $("phone-home").classList.remove("hidden");
  $("phone-app-view").classList.add("hidden");
  refreshPhoneHome();
  $("phone-backdrop").classList.remove("hidden");
}
function closePhone() {
  activePhoneApp = null;
  $("phone-backdrop").classList.add("hidden");
}
function refreshPhoneHome() {
  if (!userData) return;
  $("phone-user-name").textContent = userData.profile.displayName;
  $("phone-user-title").textContent = userData.profile.title || "住民";
  $("phone-cash").textContent = `¥${userData.state.moneyCash.toLocaleString()}`;
  $("phone-bank").textContent = `¥${userData.state.moneyBank.toLocaleString()}`;
}
function openPhoneApp(appName) {
  if (appName === "camera") { closePhone(); enterPhotoMode(); return; }
  activePhoneApp = appName;
  $("phone-home").classList.add("hidden");
  $("phone-app-view").classList.remove("hidden");
  renderPhoneApp(appName);
}

$("btn-phone").addEventListener("click", openPhone);
$("phone-close").addEventListener("click", closePhone);
$("phone-backdrop").addEventListener("click", (e) => { if (e.target === $("phone-backdrop")) closePhone(); });
$("phone-back").addEventListener("click", () => {
  activePhoneApp = null;
  $("phone-app-view").classList.add("hidden");
  $("phone-home").classList.remove("hidden");
  refreshPhoneHome();
});
document.querySelectorAll(".app-tile").forEach((t) => t.addEventListener("click", () => openPhoneApp(t.dataset.app)));

function renderPhoneApp(appName) {
  const box = $("phone-app-content");
  if (appName === "wallet") {
    $("phone-app-title").textContent = "銀行・フレンド送金";
    const onlineOpts = remoteList.map((r) => `<option value="${r.uid}">${r.displayName}（オンライン）</option>`).join("");
    const txHtml = (userData.transactions || []).slice(0, 14).map((t) => `
      <div class="list-item">
        <span>${t.label}</span>
        <strong style="color:${t.amount >= 0 ? "#4ade80" : "#fca5a5"}">${t.amount >= 0 ? "+" : ""}¥${t.amount.toLocaleString()}</strong>
      </div>
    `).join("");
    box.innerHTML = `
      <div class="section-card">
        <div class="phone-money-row"><span>現金</span><strong>¥${userData.state.moneyCash.toLocaleString()}</strong></div>
        <div class="phone-money-row"><span>銀行口座</span><strong>¥${userData.state.moneyBank.toLocaleString()}</strong></div>
        <div class="btn-row">
          <button id="atm-w" class="btn small" type="button">出金 ¥5,000</button>
          <button id="atm-d" class="btn small" type="button">預入 ¥5,000</button>
        </div>
      </div>
      <div class="section-card">
        <div class="section-title">💸 他の住民へ送金</div>
        <select id="tx-target">
          <option value="">オンラインの住民を選択...</option>
          ${onlineOpts}
        </select>
        <input id="tx-amount" type="number" min="100" step="100" placeholder="送金額（円）" />
        <button id="tx-send-btn" class="btn small primary" type="button">口座から送金する</button>
      </div>
      <div class="section-title">最近の取引</div>
      ${txHtml || '<div class="hint-text">履歴はありません</div>'}
    `;
    $("atm-w").addEventListener("click", async () => {
      if (userData.state.moneyBank < 5000) return showToast("口座残高不足");
      userData.state.moneyBank -= 5000; userData.state.moneyCash += 5000;
      await persistNow(); renderPhoneApp("wallet");
    });
    $("atm-d").addEventListener("click", async () => {
      if (userData.state.moneyCash < 5000) return showToast("現金不足");
      userData.state.moneyCash -= 5000; userData.state.moneyBank += 5000;
      await persistNow(); renderPhoneApp("wallet");
    });
    $("tx-send-btn").addEventListener("click", async () => {
      const toUid = $("tx-target").value;
      const amt = Math.floor(Number($("tx-amount").value));
      if (!toUid || !amt || amt < 100) return showToast("送金先と100円以上の金額を指定してください。");
      if (userData.state.moneyBank < amt) return showToast("口座残高が足りません。");
      try {
        userData.state.moneyBank -= amt;
        userData.transactions.unshift({ id: String(Date.now()), type: "out", label: "フレンド送金", amount: -amt, timestamp: Date.now() });
        await sendMoneyTransfer(currentUser.uid, userData.profile.displayName, toUid, amt);
        await persistNow();
        sound.playCash();
        showToast(`¥${amt.toLocaleString()} を送金しました！`);
        renderPhoneApp("wallet");
      } catch (e) { showToast("送金失敗: " + e.message); }
    });
  } else if (appName === "stocks") {
    $("phone-app-title").textContent = "コロン証券（リアルタイム変動）";
    const rows = STOCK_LIST.map((s) => {
      const price = stockMarket.prices[s.code];
      const hist = stockMarket.history[s.code];
      const diff = price - hist[hist.length - 2];
      const hold = userData.stocks.holdings[s.code] || 0;
      return `
        <div class="section-card">
          <div class="phone-money-row">
            <strong>${s.name} (${s.code})</strong>
            <strong style="color:${diff >= 0 ? "#4ade80" : "#f87171"}">¥${price.toLocaleString()} (${diff >= 0 ? "+" : ""}${diff})</strong>
          </div>
          <div class="hint-text">保有数：${hold}株（評価額 ¥${(hold * price).toLocaleString()}）</div>
          <div class="btn-row">
            <button class="btn small primary" data-st-buy="${s.code}" data-qty="1">1株買う</button>
            <button class="btn small" data-st-buy="${s.code}" data-qty="10">10株</button>
            <button class="btn small danger" data-st-sell="${s.code}" ${hold <= 0 ? "disabled" : ""}>全売却</button>
          </div>
        </div>
      `;
    }).join("");
    box.innerHTML = `<div class="hint-text">口座残高：¥${userData.state.moneyBank.toLocaleString()}（株価は4秒ごとに自動更新）</div>${rows}`;
    box.querySelectorAll("[data-st-buy]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const code = btn.dataset.stBuy;
        const qty = Number(btn.dataset.qty);
        const cost = stockMarket.prices[code] * qty;
        if (userData.state.moneyBank < cost) return showToast("口座残高が足りません。");
        userData.state.moneyBank -= cost;
        userData.stocks.holdings[code] = (userData.stocks.holdings[code] || 0) + qty;
        userData.transactions.unshift({ id: String(Date.now()), type: "out", label: `株式購入 ${code}×${qty}`, amount: -cost, timestamp: Date.now() });
        sound.playCash();
        await persistNow();
        renderPhoneApp("stocks");
      });
    });
    box.querySelectorAll("[data-st-sell]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const code = btn.dataset.stSell;
        const qty = userData.stocks.holdings[code] || 0;
        if (qty <= 0) return;
        const gain = stockMarket.prices[code] * qty;
        userData.state.moneyBank += gain;
        userData.stocks.holdings[code] = 0;
        userData.transactions.unshift({ id: String(Date.now()), type: "in", label: `株式売却 ${code}×${qty}`, amount: gain, timestamp: Date.now() });
        sound.playCash();
        await persistNow();
        showToast(`${code} を ¥${gain.toLocaleString()} で売却！`);
        renderPhoneApp("stocks");
      });
    });
  } else if (appName === "garage") {
    $("phone-app-title").textContent = "マイガレージ＆カスタム";
    const owned = userData.state.ownedVehicles || ["scooter_01"];
    const rows = owned.map((vid) => {
      const sp = getVehicleSpec(vid);
      const col = userData.state.vehicleColors?.[vid] || sp.defaultColor;
      return `
        <div class="section-card">
          <div class="phone-money-row"><strong>${sp.name}</strong><span class="hint-text">最高 ${Math.round(sp.maxSpeed * 3.6)}km/h</span></div>
          <div class="btn-row" style="align-items:center;">
            <label class="hint-text" style="display:flex;align-items:center;gap:6px;">塗装色 <input type="color" data-vcol="${vid}" value="${col}" style="width:42px;height:30px;border:none;background:transparent;" /></label>
            <button class="btn small primary" data-gsummon="${vid}" type="button">ここに召喚</button>
          </div>
        </div>
      `;
    }).join("");
    box.innerHTML = `
      ${rows}
      <button id="garage-despawn" class="btn small" type="button">呼び出し中の車両をガレージへ戻す</button>
      <div class="hint-text">新しい車・バイクは「NEO MOTORS（ロードサイド）」で購入できます。</div>
    `;
    box.querySelectorAll("[data-vcol]").forEach((inp) => {
      inp.addEventListener("change", async () => {
        const vid = inp.dataset.vcol;
        userData.state.vehicleColors[vid] = inp.value;
        if (vehicles.spawnedVehicle?.id === vid) vehicles.setColor(inp.value);
        await persistNow();
      });
    });
    box.querySelectorAll("[data-gsummon]").forEach((btn) => {
      btn.addEventListener("click", () => {
        summonVehicleNearPlayer(btn.dataset.gsummon);
        closePhone();
      });
    });
    $("garage-despawn").addEventListener("click", () => {
      if (vehicles.isDriving) vehicles.exit(playerMesh);
      vehicles.despawn();
      $("drive-hud").classList.add("hidden");
      showToast("車両をガレージに格納しました。");
    });
  } else if (appName === "jobs") {
    $("phone-app-title").textContent = "職ランク・オーナー収益";
    const r = userData.state.jobRanks;
    const inc = calcPendingPropertyIncome(userData);
    box.innerHTML = `
      <div class="section-card">
        <div class="section-title">💼 現在のジョブランク</div>
        <div class="list-item"><span>🏪 コンビニ</span><strong>Lv.${r.conbini || 1}</strong></div>
        <div class="list-item"><span>☕ バリスタ</span><strong>Lv.${r.cafe || 1}</strong></div>
        <div class="list-item"><span>🛵 フード配達</span><strong>Lv.${r.delivery || 1}</strong></div>
        <div class="list-item"><span>🚕 タクシー送迎</span><strong>Lv.${r.taxi || 1}</strong></div>
      </div>
      <div class="section-card">
        <div class="section-title">🏢 所有物件・不労所得（${(userData.state.properties || []).length}件）</div>
        <div class="phone-money-row"><span>毎分収益</span><strong>¥${inc.perMin.toLocaleString()}/分</strong></div>
        <div class="phone-money-row"><span>未回収収益</span><strong style="color:#4ade80;">¥${inc.total.toLocaleString()}</strong></div>
        <button id="phone-claim-inc" class="btn small ok" type="button" ${inc.total <= 0 ? "disabled" : ""}>今すぐ回収</button>
      </div>
    `;
    $("phone-claim-inc").addEventListener("click", async () => {
      await claimPropertyIncome();
      renderPhoneApp("jobs");
    });
  } else if (appName === "bag") {
    $("phone-app-title").textContent = "もちもの";
    const items = (userData.inventory || []).filter((i) => i.count > 0);
    box.innerHTML = items.length ? items.map((i) => `
      <div class="list-item">
        <span>${i.name} × ${i.count}</span>
        <button class="btn small primary" data-use="${i.itemId}" type="button">${i.category === "drink" ? "飲む" : "食べる"}</button>
      </div>
    `).join("") : '<div class="hint-text">もちものは空です。コンビニ・カフェ・麺屋 暁で買えます。</div>';
    box.querySelectorAll("[data-use]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const it = userData.inventory.find((x) => x.itemId === btn.dataset.use);
        if (!it || it.count <= 0) return;
        it.count -= 1;
        userData.inventory = userData.inventory.filter((x) => x.count > 0);
        const m = findMasterItem(it.itemId);
        userData.state.hunger = Math.min(100, (userData.state.hunger || 50) + (m?.hunger || 15));
        userData.state.mood = Math.min(100, (userData.state.mood || 50) + (m?.mood || 12));
        showToast(m?.msg || `${it.name}を使った。`);
        await persistNow();
        renderPhoneApp("bag");
      });
    });
  } else if (appName === "map") {
    $("phone-app-title").textContent = "シティ・ナビマップ";
    const spotBtns = CITY_SPOTS.map((s) => `
      <div class="list-item">
        <span><strong style="color:${s.color}">●</strong> ${s.name}</span>
        <div class="btn-row" style="flex:0 0 auto;">
          <button class="btn small" data-nav="${s.id}" type="button">ナビ</button>
          <button class="btn small primary" data-tp="${s.id}" type="button">移動</button>
        </div>
      </div>
    `).join("");
    box.innerHTML = `<canvas id="mini-map-canvas" width="320" height="320"></canvas>${spotBtns}`;
    drawCityMiniMap();
    box.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sp = CITY_SPOTS.find((x) => x.id === btn.dataset.nav);
        navSpot = sp;
        city.setDestinationBeacon(sp, sp.color);
        closePhone();
        showToast(`📍 ${sp.name} へ光の柱ナビを設定しました`);
      });
    });
    box.querySelectorAll("[data-tp]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const sp = CITY_SPOTS.find((x) => x.id === btn.dataset.tp);
        if (vehicles.isDriving) { vehicles.exit(playerMesh); $("drive-hud").classList.add("hidden"); }
        sittingSpot = null;
        const tz = sp.z + (sp.id === "home" ? 0 : 4);
        const ty = city.getGroundHeight(sp.x, tz, 25) + 0.14;
        playerMesh.position.set(sp.x, ty, tz);
        closePhone();
        await persistNow();
        pushPresenceNow("idle");
        showToast(`${sp.name}へ移動しました`);
      });
    });
  } else if (appName === "chat") {
    $("phone-app-title").textContent = "エリアチャット";
    const logHtml = chatMessages.map((m) => `
      <div class="chat-msg"><span class="who">${m.displayName}:</span>${(m.text || "").replace(/</g, "&lt;")}</div>
    `).join("");
    box.innerHTML = `
      <div id="chat-log" class="chat-log">${logHtml || '<div class="hint-text">発言すると自分の頭上にも吹き出しが出ます。</div>'}</div>
      <form id="chat-send-form" class="chat-form">
        <input id="chat-input" type="text" maxlength="140" placeholder="ひとこと送る..." />
        <button class="btn small primary" type="submit">送信</button>
      </form>
    `;
    const logEl = $("chat-log");
    logEl.scrollTop = logEl.scrollHeight;
    $("chat-send-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = $("chat-input").value.trim();
      if (!text) return;
      $("chat-input").value = "";
      myLastChatBubble = { text, timestamp: Date.now() };
      showPlayerBubble(text);
      pushPresenceNow(vehicles.isDriving ? "drive" : "idle");
      await sendAreaChat(currentUser.uid, userData.profile.displayName, text);
    });
  } else if (appName === "settings") {
    renderSettingsApp(box);
  }
}

function drawCityMiniMap() {
  const c = $("mini-map-canvas");
  if (!c) return;
  const ctx = c.getContext("2d");
  const W = c.width;
  const toM = (v) => ((v + 1200) / 2400) * W;

  ctx.fillStyle = "#0d1422";
  ctx.fillRect(0, 0, W, W);

  // 北西・田んぼ＆田舎エリア（緑）
  ctx.fillStyle = "#1f4d35";
  ctx.fillRect(toM(-1120), toM(-1060), (720 / 2400) * W, (800 / 2400) * W);

  // 南・東京湾（海）
  ctx.fillStyle = "#0c4a6e";
  ctx.fillRect(0, toM(518), W, (185 / 2400) * W);

  // 南西・浜辺（砂色） & 南東・港埠頭（グレー）
  ctx.fillStyle = "#b5955a";
  ctx.fillRect(toM(-960), toM(445), (880 / 2400) * W, (75 / 2400) * W);
  ctx.fillStyle = "#475569";
  ctx.fillRect(toM(130), toM(415), (820 / 2400) * W, (105 / 2400) * W);

  // 北の高台PA
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(toM(-95), toM(-1140), (190 / 2400) * W, (220 / 2400) * W);

  // 幹線道路
  ctx.fillStyle = "#334155";
  ctx.fillRect(0, toM(-8), W, Math.max(3, (16 / 2400) * W));
  ctx.fillRect(toM(-8), 0, Math.max(3, (16 / 2400) * W), W);
  ctx.fillRect(toM(-844), toM(-1010), 2, (1460 / 2400) * W);

  // 首都高スカイウェイ（シアン）
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2.2;
  ctx.strokeRect(toM(-360), toM(-360), (720 / 2400) * W, (720 / 2400) * W);

  // 東西鉄道ライン（白黒破線）
  ctx.save();
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 2.2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(toM(-1140), toM(-202));
  ctx.lineTo(toM(1140), toM(-202));
  ctx.stroke();
  ctx.restore();

  for (const s of CITY_SPOTS) {
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(toM(s.x), toM(s.z), 3.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#4ade80";
  for (const r of remoteList) {
    ctx.beginPath();
    ctx.arc(toM(r.position?.x || 0), toM(r.position?.z || 0), 4.0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(toM(playerMesh.position.x), toM(playerMesh.position.z), 5.0, 0, Math.PI * 2);
  ctx.fill();
}

function renderSettingsApp(box) {
  $("phone-app-title").textContent = "設定・アカウント";
  const providers = getLinkedProviders();
  const hasGoogle = providers.includes("google.com");
  const hasEmail = providers.includes("password");

  box.innerHTML = `
    <div class="section-card">
      <div class="section-title">プロフィール＆アバター</div>
      <input id="set-name" type="text" maxlength="16" value="${userData.profile.displayName}" />
      <select id="set-hair-style">
        <option value="short" ${userData.profile.avatar.hairStyle === "short" ? "selected" : ""}>髪型：ショート</option>
        <option value="medium" ${userData.profile.avatar.hairStyle === "medium" ? "selected" : ""}>髪型：ミディアム</option>
        <option value="long" ${userData.profile.avatar.hairStyle === "long" ? "selected" : ""}>髪型：ロング</option>
      </select>
      <div class="color-row" style="margin:4px 0;">
        <label>髪 <input id="set-hair" type="color" value="${userData.profile.avatar.hairColor}" /></label>
        <label>服 <input id="set-top" type="color" value="${userData.profile.avatar.topColor}" /></label>
        <label>下 <input id="set-bot" type="color" value="${userData.profile.avatar.bottomColor}" /></label>
        <label>瞳 <input id="set-eye" type="color" value="${userData.profile.avatar.eyeColor}" /></label>
      </div>
      <button id="set-save-prof" class="btn small primary" type="button">見た目を反映</button>
    </div>

    <div class="section-card">
      <div class="section-title">グラフィック＆カメラ</div>
      <label class="hint-text">画質プリセット
        <select id="set-quality">
          <option value="ultra" ${userData.settings.graphicsQuality === "ultra" ? "selected" : ""}>最高画質（Ultra・高解像度影）</option>
          <option value="high" ${userData.settings.graphicsQuality === "high" ? "selected" : ""}>高画質（バランス）</option>
          <option value="low" ${userData.settings.graphicsQuality === "low" ? "selected" : ""}>軽量モード（省電力・影OFF）</option>
        </select>
      </label>
      <label class="hint-text">三人称カメラ距離（壁回避は常時自動）
        <input id="set-camdist" type="range" min="2.8" max="7.0" step="0.2" value="${userData.settings.cameraDist || 4.6}" />
      </label>
      <div class="btn-row">
        <button id="set-sound" class="btn small" type="button">環境音：${userData.settings.soundEnabled ? "ON" : "OFF"}</button>
        <button id="set-wet" class="btn small" type="button">雨の路面反射：${userData.settings.wetRoad !== false ? "ON" : "OFF"}</button>
      </div>
      <div class="btn-row">
        <button id="set-fps" class="btn small" type="button">FPS表示：${userData.settings.showFps ? "ON" : "OFF"}</button>
        <button id="set-decor" class="btn small" type="button">自室を模様替え</button>
      </div>
    </div>

    <div class="section-card">
      <div class="section-title">アカウント連携・データ管理</div>
      <div class="hint-text">ログイン中: ${currentUser?.email || "アカウント"}</div>
      <div class="hint-text">連携済み: ${[hasGoogle ? "Google" : "", hasEmail ? "メール" : ""].filter(Boolean).join(" / ")}</div>
      ${hasGoogle
        ? `<button id="btn-unlink-google" class="btn small" type="button">Googleアカウント連携を解除</button>`
        : `<button id="btn-link-google" class="btn small" type="button">Googleアカウントを連携する</button>`
      }
      ${!hasEmail ? `
        <input id="link-email" type="email" placeholder="追加するメールアドレス" />
        <input id="link-pass" type="password" placeholder="パスワード（6文字以上）" />
        <button id="btn-link-email" class="btn small" type="button">メール＆パスワードを追加連携</button>
      ` : ""}
      <button id="btn-logout" class="btn small" type="button">端末連携解除（ログアウト / アカウント切替）</button>
      <button id="btn-open-reset" class="btn small danger" type="button">生活データを完全リセット</button>
    </div>

    <div id="secret-ver-tap" class="secret-ver">コロン v${APP_VERSION} ・ Realtime City Engine</div>
  `;

  $("secret-ver-tap").addEventListener("click", handleSecretAdminTap);

  $("set-save-prof").addEventListener("click", async () => {
    userData.profile.displayName = $("set-name").value.trim() || "住民";
    userData.profile.avatar = {
      ...userData.profile.avatar,
      hairStyle: $("set-hair-style").value,
      hairColor: $("set-hair").value,
      topColor: $("set-top").value,
      bottomColor: $("set-bot").value,
      eyeColor: $("set-eye").value,
    };
    applyAvatarStyle(playerMesh, userData.profile.avatar);
    await persistNow();
    pushPresenceNow("idle");
    showToast("プロフィールを更新しました");
  });

  $("set-quality").addEventListener("change", async (e) => {
    userData.settings.graphicsQuality = e.target.value;
    gfx.setQuality(e.target.value);
    await persistNow();
  });
  $("set-camdist").addEventListener("input", (e) => {
    const v = Number(e.target.value);
    userData.settings.cameraDist = v;
    gfx.desiredDist = v;
  });
  $("set-camdist").addEventListener("change", persistNow);
  $("set-sound").addEventListener("click", async () => {
    userData.settings.soundEnabled = !userData.settings.soundEnabled;
    sound.setEnabled(userData.settings.soundEnabled);
    await persistNow(); renderSettingsApp(box);
  });
  $("set-wet").addEventListener("click", async () => {
    userData.settings.wetRoad = !(userData.settings.wetRoad !== false);
    gfx.wetRoad = userData.settings.wetRoad;
    await persistNow(); renderSettingsApp(box);
  });
  $("set-fps").addEventListener("click", async () => {
    userData.settings.showFps = !userData.settings.showFps;
    $("hud-fps").classList.toggle("hidden", !userData.settings.showFps);
    await persistNow(); renderSettingsApp(box);
  });
  $("set-decor").addEventListener("click", () => { closePhone(); enterDecorateMode(); });

  $("btn-link-google")?.addEventListener("click", async () => {
    try { await linkGoogleAccount(); showToast("Googleを連携しました"); renderSettingsApp(box); }
    catch (e) { showToast("連携エラー: " + e.message); }
  });
  $("btn-unlink-google")?.addEventListener("click", async () => {
    try { await unlinkGoogleAccount(); showToast("Google連携を解除しました"); renderSettingsApp(box); }
    catch (e) { showToast(e.message); }
  });
  $("btn-link-email")?.addEventListener("click", async () => {
    const em = $("link-email").value.trim();
    const pw = $("link-pass").value;
    if (!em || pw.length < 6) return showToast("メールアドレスと6文字以上のパスワードを入力してください");
    try { await linkEmailPassword(em, pw); showToast("メール＆パスワードを追加連携しました"); renderSettingsApp(box); }
    catch (e) { showToast("エラー: " + e.message); }
  });
  $("btn-logout").addEventListener("click", async () => {
    await persistNow();
    await logoutAccount(currentUser?.uid);
    showToast("ログアウトしました");
  });
  $("btn-open-reset").addEventListener("click", () => {
    $("reset-confirm-input").value = "";
    $("reset-execute-btn").disabled = true;
    $("reset-modal").classList.remove("hidden");
  });
}

// 2段階リセット
function closeResetModal() { $("reset-modal").classList.add("hidden"); }
$("reset-cancel").addEventListener("click", closeResetModal);
$("reset-cancel-2").addEventListener("click", closeResetModal);
$("reset-confirm-input").addEventListener("input", (e) => {
  const v = e.target.value.trim();
  $("reset-execute-btn").disabled = !(v === "リセット" || v === "コロン");
});
$("reset-execute-btn").addEventListener("click", async () => {
  if (!currentUser || !userData) return;
  if (vehicles.isDriving) { vehicles.exit(playerMesh); $("drive-hud").classList.add("hidden"); }
  vehicles.despawn();
  fieldJobs.cancel();
  userData = await resetUserLivingData(currentUser.uid, userData.profile);
  applyUserDataToWorld();
  pushPresenceNow("idle");
  closeResetModal();
  closePhone();
  showToast("生活データを初期状態へリセットしました");
});

// カメラ撮影＆視点切替
function enterPhotoMode() {
  $("hud").classList.add("hidden");
  $("photo-overlay").classList.remove("hidden");
}
$("btn-photo-close").addEventListener("click", () => {
  $("photo-overlay").classList.add("hidden");
  $("hud").classList.remove("hidden");
});
$("btn-photo-shutter").addEventListener("click", () => {
  sound.playClick();
  const a = document.createElement("a");
  a.href = gfx.capturePng();
  a.download = `coron_${Date.now()}.png`;
  a.click();
  showToast("写真を保存しました");
});
$("btn-camera-toggle").addEventListener("click", async () => {
  if (!userData) return;
  gfx.cameraMode = gfx.cameraMode === "third" ? "first" : "third";
  userData.settings.cameraMode = gfx.cameraMode;
  $("btn-camera-toggle").textContent = gfx.cameraMode === "first" ? "👁️ 一人称" : "👁️ 三人称";
  await persistNow();
});

// ==========================================
// タッチ＆キーボード入力
// ==========================================
const joyZone = $("joy-zone");
const joyKnob = $("joy-knob");
const maxJoy = 36;
joyZone.addEventListener("pointerdown", (e) => {
  sound.unlock();
  joyPointerId = e.pointerId;
  joyZone.setPointerCapture(e.pointerId);
  updateJoy(e);
});
joyZone.addEventListener("pointermove", (e) => { if (e.pointerId === joyPointerId) updateJoy(e); });
function endJoy(e) {
  if (e.pointerId !== joyPointerId) return;
  joyPointerId = null;
  joyVec = { x: 0, y: 0 };
  joyKnob.style.transform = "translate(-50%, -50%)";
}
joyZone.addEventListener("pointerup", endJoy);
joyZone.addEventListener("pointercancel", endJoy);
function updateJoy(e) {
  const rect = joyZone.getBoundingClientRect();
  let dx = e.clientX - (rect.left + rect.width / 2);
  let dy = e.clientY - (rect.top + rect.height / 2);
  const d = Math.hypot(dx, dy);
  if (d > maxJoy) { dx = (dx / d) * maxJoy; dy = (dy / d) * maxJoy; }
  joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joyVec = { x: dx / maxJoy, y: dy / maxJoy };
}

gfx.renderer.domElement.addEventListener("pointerdown", (e) => {
  sound.unlock();
  if (e.pointerId === joyPointerId) return;
  lookPointerId = e.pointerId;
  mouseLooking = true;
  lookLast = { x: e.clientX, y: e.clientY };
});
window.addEventListener("pointermove", (e) => {
  if (!mouseLooking || e.pointerId !== lookPointerId) return;
  const dx = e.clientX - lookLast.x;
  const dy = e.clientY - lookLast.y;
  lookLast = { x: e.clientX, y: e.clientY };
  gfx.yaw -= dx * 0.0055;
  gfx.pitch = Math.max(-0.52, Math.min(0.95, gfx.pitch + dy * 0.0045));
});
window.addEventListener("pointerup", (e) => {
  if (e.pointerId === lookPointerId) { mouseLooking = false; lookPointerId = null; }
});

window.addEventListener("keydown", (e) => {
  if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
  keys[e.code] = true;
  if (e.code === "KeyE") handleInteract();
  if (e.code === "KeyF") {
    if (vehicles.isDriving) $("btn-exit-vehicle").click();
    else if (vehicles.canBoard(playerMesh.position)) $("btn-board-vehicle").click();
  }
  if (e.code === "KeyV") $("btn-camera-toggle").click();
  if (e.code === "KeyH" && vehicles.isDriving) sound.playHorn();
  if (e.code === "KeyM" || e.code === "Tab") {
    e.preventDefault();
    if ($("phone-backdrop").classList.contains("hidden")) openPhone();
    else closePhone();
  }
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

// ==========================================
// メインループ
// ==========================================
let prevTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;

  // FPS計測
  fpsFrames += 1;
  if (now - fpsLastCheck >= 1000) {
    $("hud-fps").textContent = `${fpsFrames}fps`;
    fpsFrames = 0;
    fpsLastCheck = now;
  }

  // 株価更新
  if (stockMarket.update(dt) && activePhoneApp === "stocks") {
    renderPhoneApp("stocks");
  }

  const modalOpen = !$("phone-backdrop").classList.contains("hidden") || !$("modal-backdrop").classList.contains("hidden");
  let animMode = "idle";
  let isMoving = false;

  if (currentUser && userData?.initialized && !modalOpen) {
    let mx = joyVec.x;
    let mz = joyVec.y;
    if (keys["KeyW"] || keys["ArrowUp"]) mz -= 1;
    if (keys["KeyS"] || keys["ArrowDown"]) mz += 1;
    if (keys["KeyA"] || keys["ArrowLeft"]) mx -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) mx += 1;

    if (vehicles.isDriving) {
      const boostNow = nitroActive || Boolean(keys["ShiftLeft"] || keys["ShiftRight"]);
      const { speedKmh } = vehicles.updateDriving(-mz, mx, dt, playerMesh, boostNow);
      $("speed-val").textContent = speedKmh;
      animMode = "drive";
      isMoving = speedKmh > 1;
      $("interact-wrap").classList.add("hidden");
      $("btn-board-vehicle").classList.add("hidden");
    } else {
      const len = Math.hypot(mx, mz);
      if (len > 0.05) {
        sittingSpot = null;
        const isRun = runToggle || Boolean(keys["ShiftLeft"] || keys["ShiftRight"]);
        const speed = isRun ? 7.2 : 4.1;
        const nx = mx / len;
        const nz = mz / len;
        const sinY = Math.sin(gfx.yaw);
        const cosY = Math.cos(gfx.yaw);
        const wx = (nx * cosY + nz * sinY) * speed * dt;
        const wz = (-nx * sinY + nz * cosY) * speed * dt;

        const curY = playerMesh.position.y;
        if (!city.collidesAt(playerMesh.position.x + wx, playerMesh.position.z, 0.36, curY)) playerMesh.position.x += wx;
        if (!city.collidesAt(playerMesh.position.x, playerMesh.position.z + wz, 0.36, curY)) playerMesh.position.z += wz;
        const targetGY = city.getGroundHeight(playerMesh.position.x, playerMesh.position.z, curY);
        playerMesh.position.y += (targetGY - playerMesh.position.y) * Math.min(1, dt * 16);
        playerMesh.rotation.y = Math.atan2(wx, wz);

        isMoving = true;
        animMode = isRun ? "run" : "walk";
        stepTimer += dt * (isRun ? 1.5 : 1.0);
        if (stepTimer > 0.4) { stepTimer = 0; sound.playStep(); }
      } else if (sittingSpot) {
        animMode = "sit";
      } else if (now < waveUntil) {
        animMode = "wave";
      }

      // インタラクト＆車両乗車ボタン表示
      if (Math.abs(gfx.camera.fov - 62) > 0.1) { gfx.camera.fov += (62 - gfx.camera.fov) * Math.min(1, dt * 6); gfx.camera.updateProjectionMatrix(); }
      const near = city.getNearestInteractable(playerMesh.position);
      if (near && !decorateMode) {
        $("btn-interact").textContent = near.label;
        $("interact-wrap").classList.remove("hidden");
      } else {
        $("interact-wrap").classList.add("hidden");
      }
      $("btn-board-vehicle").classList.toggle("hidden", !vehicles.canBoard(playerMesh.position));
    }

    animateAvatar(playerMesh, animMode, 1, now * 0.001);

    // 配達・タクシー到着判定 & ナビ距離表示
    const finished = fieldJobs.checkArrival(playerMesh.position);
    if (finished) {
      userData.state.moneyBank += finished.reward;
      addJobExp(finished.type, 1);
      userData.transactions.unshift({
        id: String(Date.now()),
        type: "in",
        label: `${finished.type === "delivery" ? "フード配達" : "タクシー送迎"} 完了`,
        amount: finished.reward,
        timestamp: Date.now(),
      });
      showToast(`🎉 到着完了！報酬 ¥${finished.reward.toLocaleString()} を獲得しました！`);
      persistNow();
    }

    if (fieldJobs.activeJob) {
      const dist = fieldJobs.getDistance(playerMesh.position);
      $("job-banner-text").textContent = `${fieldJobs.activeJob.title}（残り ${dist}m）`;
      $("job-banner").classList.remove("hidden");
    } else if (navSpot) {
      const dist = Math.round(Math.hypot(playerMesh.position.x - navSpot.x, playerMesh.position.z - navSpot.z));
      if (dist < 6) {
        navSpot = null;
        city.setDestinationBeacon(null);
        $("job-banner").classList.add("hidden");
        showToast("目的地に到着しました！");
      } else {
        $("job-banner-text").textContent = `📍 ナビ：${navSpot.name}（残り ${dist}m）`;
        $("job-banner").classList.remove("hidden");
      }
    } else {
      $("job-banner").classList.add("hidden");
    }

    // マルチプレイ同期（移動中は300ms間隔、静止時は18秒ハートビート）
    const pInt = isMoving ? 300 : 18000;
    if (now - lastPresenceSent > pInt) pushPresenceNow(animMode);

    // 座標自動保存（15秒ごとに変化があれば保存）
    if (now - lastPosSaved > 15000) {
      const moved = Math.hypot(playerMesh.position.x - lastSavedPos.x, playerMesh.position.z - lastSavedPos.z);
      if (moved > 0.4) persistNow();
      else lastPosSaved = now;
    }
  }

  // 他プレイヤー補間
  for (const entry of remoteMap.values()) {
    entry.avatarMesh.position.lerp(entry.targetPos, Math.min(1, dt * 8));
    entry.avatarMesh.rotation.y += (entry.targetRotY - entry.avatarMesh.rotation.y) * Math.min(1, dt * 8);
    animateAvatar(entry.avatarMesh, entry.animMode, 1, now * 0.001);
    if (entry.vehicleMesh) {
      entry.vehicleMesh.position.set(entry.avatarMesh.position.x, 0.04, entry.avatarMesh.position.z);
      entry.vehicleMesh.rotation.y = entry.avatarMesh.rotation.y;
      entry.avatarMesh.visible = entry.vehicleId === "scooter_01" || entry.vehicleId === "sport_bike";
    } else {
      entry.avatarMesh.visible = true;
    }
  }

  // 環境・街・カメラ・描画更新
  city.update(dt, playerMesh.position);
  gfx.updateAtmosphere(dt, playerMesh.position, worldConfig, sound);
  gfx.updateCamera(playerMesh, dt, { isDriving: vehicles.isDriving });
  gfx.render();

  const clk = gfx.getFormattedClock(worldConfig);
  $("hud-time").textContent = clk;
  $("phone-clock").textContent = clk;
  $("hud-weather").textContent = gfx.currentWeather;
  $("hud-area").textContent = city.getAreaLabel(playerMesh.position);
}
requestAnimationFrame(loop);
