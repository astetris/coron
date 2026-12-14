import { isFirebaseConfigured } from "./config.js";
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
  updatePresence,
  clearPresence,
  subscribePresence,
  sendAreaChat,
  subscribeAreaChat,
  logoutAccount,
} from "./auth_db.js";
import { CoronWorld, SoundEngine } from "./world.js";

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

const $ = (id) => document.getElementById(id);

const VENDING_ITEMS = [
  { id: "tea", name: "緑茶 (500ml)", price: 130, category: "drink", msg: "すっきりした緑茶を飲んだ。" },
  { id: "coffee", name: "缶コーヒー", price: 140, category: "drink", msg: "少し苦い缶コーヒーで一息ついた。" },
  { id: "soda", name: "炭酸水レモン", price: 130, category: "drink", msg: "炭酸が喉に心地よい。" },
];

const CONBINI_ITEMS = [
  { id: "onigiri", name: "ツナマヨおにぎり", price: 165, category: "food", msg: "定番の味で少しお腹が落ち着いた。" },
  { id: "bento", name: "幕の内弁当", price: 580, category: "food", msg: "ゆっくりお弁当を食べた。" },
  { id: "bread", name: "メロンパン", price: 170, category: "food", msg: "外がサクッとしたメロンパンを食べた。" },
  { id: "latte", name: "アイスカフェラテ", price: 210, category: "drink", msg: "冷たいカフェラテを飲んだ。" },
];

const sound = new SoundEngine();
const world = new CoronWorld($("canvas-wrap"), sound);

let currentUser = null;
let userData = null;
let unsubPresence = null;
let unsubChat = null;
let chatMessages = [];
let remotePlayersList = [];
let authMode = "login";
let decorateMode = false;
let decorateIdx = 0;
let activePhoneApp = null;

const keys = {};
let joyVec = { x: 0, y: 0 };
let joyPointerId = null;
let lookPointerId = null;
let lookLast = { x: 0, y: 0 };
let mouseLooking = false;
let lastPresenceSent = 0;
let lastPosSaved = 0;
let lastSavedPos = { x: 0, z: 0 };
let myLastChatBubble = null;
let toastTimer = null;

function showToast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2800);
}

function setSyncState(syncing) {
  const el = $("sync-indicator");
  el.classList.toggle("syncing", syncing);
  $("sync-text").textContent = syncing ? "同期中..." : "同期済み";
}

async function persistNow() {
  if (!currentUser || !userData) return;
  setSyncState(true);
  userData.state.position = {
    x: Number(world.playerMesh.position.x.toFixed(2)),
    y: Number(world.playerMesh.position.y.toFixed(2)),
    z: Number(world.playerMesh.position.z.toFixed(2)),
  };
  userData.state.rotationY = Number(world.playerMesh.rotation.y.toFixed(2));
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

function pushPresenceNow(isMoving = false) {
  if (!currentUser || !userData) return;
  lastPresenceSent = performance.now();
  updatePresence(currentUser.uid, {
    displayName: userData.profile.displayName,
    avatar: userData.profile.avatar,
    position: {
      x: Number(world.playerMesh.position.x.toFixed(2)),
      y: Number(world.playerMesh.position.y.toFixed(2)),
      z: Number(world.playerMesh.position.z.toFixed(2)),
    },
    rotationY: Number(world.playerMesh.rotation.y.toFixed(2)),
    isMoving,
    isSitting: Boolean(world.sittingSpot),
    chatBubble: myLastChatBubble,
  }).catch(() => {});
}

// ==========================================
// 認証 UI
// ==========================================
if (!isFirebaseConfigured()) {
  $("config-warning").classList.remove("hidden");
}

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
  const email = $("auth-email").value.trim();
  const pw = $("auth-password").value;
  try {
    if (authMode === "login") await loginWithEmail(email, pw);
    else await signupWithEmail(email, pw);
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
    hairColor: $("init-hair").value,
    topColor: $("init-top").value,
    bottomColor: $("init-bottom").value,
  };
  applyUserDataToWorld();
  $("onboarding-modal").classList.add("hidden");
  $("hud").classList.remove("hidden");
  await persistNow();
  pushPresenceNow(false);
  showToast(`${name}さん、コロンへようこそ。`);
});

function applyUserDataToWorld() {
  world.updatePlayerAppearance(userData.profile.avatar);
  world.playerMesh.position.set(
    userData.state.position.x,
    userData.state.position.y || 0,
    userData.state.position.z
  );
  world.playerMesh.rotation.y = userData.state.rotationY || 0;
  world.setRoomLight(userData.state.lightOn);
  world.applyFurnitureLayout(userData.roomFurniture);
  world.timeMode = userData.settings.timeMode;
  world.weatherMode = userData.settings.weatherMode;
  world.cameraMode = userData.settings.cameraMode;
  world.setGraphicsQuality(userData.settings.graphicsQuality);
  sound.setEnabled(userData.settings.soundEnabled);
  lastSavedPos = { x: userData.state.position.x, z: userData.state.position.z };
}

subscribeAuth(async (user) => {
  if (unsubPresence) { unsubPresence(); unsubPresence = null; }
  if (unsubChat) { unsubChat(); unsubChat = null; }
  currentUser = user;

  if (!user) {
    userData = null;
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
    pushPresenceNow(false);
  }

  unsubPresence = subscribePresence(user.uid, (others) => {
    remotePlayersList = others;
    world.syncRemotePlayers(others);
    $("phone-online-count").textContent = `周辺 ${others.length + 1}人`;
  });

  unsubChat = subscribeAreaChat((msgs) => {
    chatMessages = msgs;
    if (activePhoneApp === "chat") renderPhoneApp("chat");
  });
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && currentUser && userData) {
    persistNow();
  }
});
window.addEventListener("beforeunload", () => {
  if (currentUser) clearPresence(currentUser.uid);
});

// ==========================================
// 施設インタラクト・買い物・任意バイト
// ==========================================
function openModal(title, html) {
  $("modal-title").textContent = title;
  $("modal-body").innerHTML = html;
  $("modal-backdrop").classList.remove("hidden");
}
function closeModal() {
  $("modal-backdrop").classList.add("hidden");
}
$("modal-close").addEventListener("click", closeModal);
$("modal-backdrop").addEventListener("click", (e) => {
  if (e.target === $("modal-backdrop")) closeModal();
});

async function buyItem(item, payWith = "cash") {
  const key = payWith === "bank" ? "moneyBank" : "moneyCash";
  if (userData.state[key] < item.price) {
    showToast(payWith === "bank" ? "口座残高が足りません。" : "手持ちの現金が足りません。");
    return;
  }
  userData.state[key] -= item.price;
  const ex = userData.inventory.find((i) => i.itemId === item.id);
  if (ex) ex.count += 1;
  else userData.inventory.push({ itemId: item.id, name: item.name, category: item.category, count: 1 });
  userData.transactions.unshift({
    id: String(Date.now()),
    type: "out",
    label: `${item.name} 購入（${payWith === "bank" ? "電子マネー" : "現金"}）`,
    amount: -item.price,
    timestamp: Date.now(),
  });
  sound.playVending();
  showToast(`${item.name}を買った（¥${item.price}）`);
  await persistNow();
}

function openVendingModal() {
  const rows = VENDING_ITEMS.map((it) => `
    <div class="list-item">
      <div><strong>${it.name}</strong><div class="hint-text">¥${it.price}</div></div>
      <button class="btn small primary" data-buy-v="${it.id}">買う</button>
    </div>
  `).join("");
  openModal("自動販売機", `<div class="hint-text">手持ちの現金：¥${userData.state.moneyCash.toLocaleString()}</div>${rows}`);
  $("modal-body").querySelectorAll("[data-buy-v]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const it = VENDING_ITEMS.find((x) => x.id === btn.dataset.buyV);
      await buyItem(it, "cash");
      openVendingModal();
    });
  });
}

function openConbiniModal() {
  const rows = CONBINI_ITEMS.map((it) => `
    <div class="list-item">
      <div><strong>${it.name}</strong><div class="hint-text">¥${it.price}</div></div>
      <div class="btn-row" style="flex:0 0 auto;">
        <button class="btn small" data-buy-c="${it.id}" data-pay="cash">現金</button>
        <button class="btn small primary" data-buy-c="${it.id}" data-pay="bank">口座</button>
      </div>
    </div>
  `).join("");
  openModal(
    "24時間コンビニ",
    `<div class="hint-text">現金 ¥${userData.state.moneyCash.toLocaleString()} / 口座 ¥${userData.state.moneyBank.toLocaleString()}</div>${rows}`
  );
  $("modal-body").querySelectorAll("[data-buy-c]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const it = CONBINI_ITEMS.find((x) => x.id === btn.dataset.buyC);
      await buyItem(it, btn.dataset.pay);
      openConbiniModal();
    });
  });
}

function openConbiniWorkModal() {
  const shelfItems = ["おにぎり棚", "飲料ケース", "パンコーナー", "日用品棚", "レジ袋補充"];
  let step = 0;
  const total = 5;
  function renderStep() {
    const target = shelfItems[step];
    openModal("コンビニ短時間バイト（任意）", `
      <div class="work-card">
        <p class="hint-text">落ち着いたペースで品出し・整理を手伝います（${step + 1} / ${total}）</p>
        <h3 style="margin:10px 0;">「${target}」を整える</h3>
        <button id="work-act-btn" class="btn primary" type="button">棚を整える</button>
      </div>
    `);
    $("work-act-btn").addEventListener("click", async () => {
      sound.playSwitch();
      step += 1;
      if (step >= total) {
        const pay = 650;
        userData.state.moneyBank += pay;
        userData.transactions.unshift({
          id: String(Date.now()),
          type: "in",
          label: "コンビニ短時間バイト給料",
          amount: pay,
          timestamp: Date.now(),
        });
        closeModal();
        showToast(`お疲れさまでした。口座に ¥${pay} が振り込まれました。`);
        await persistNow();
      } else {
        renderStep();
      }
    });
  }
  renderStep();
}

function handleInteract() {
  sound.unlock();
  const target = world.getNearestInteractable();
  if (!target) return;
  if (target.id === "apt_door") {
    world.toggleApartmentDoor();
  } else if (target.id === "room_light") {
    userData.state.lightOn = !userData.state.lightOn;
    world.setRoomLight(userData.state.lightOn);
    sound.playSwitch();
    persistNow();
  } else if (target.id === "room_bed") {
    const bed = userData.roomFurniture.find((f) => f.id === "bed");
    world.sitAt("bed", (bed?.x ?? -18.3) + 0.5, bed?.z ?? -15.6, Math.PI / 2);
    showToast("ベッドに腰掛けた（移動すると立ち上がります）");
  } else if (target.id === "room_decorate") {
    enterDecorateMode();
  } else if (target.id === "vending") {
    openVendingModal();
  } else if (target.id === "conbini_shop") {
    openConbiniModal();
  } else if (target.id === "conbini_work") {
    openConbiniWorkModal();
  } else if (target.id === "park_bench") {
    world.sitAt("bench", -14, 14.3, Math.PI);
    showToast("公園のベンチに座った（移動すると立ち上がります）");
  } else if (target.id === "busstop") {
    openModal("バス停：住宅街1区画", `
      <p style="margin:0;line-height:1.6;font-size:0.9rem;">
        <strong>駅前ロータリー・河川敷 方面</strong><br/>
        現在この路線は今後のアップデートで運行開始予定です。<br/>
        今は徒歩で住宅街・コンビニ・公園を散策できます。
      </p>
    `);
  } else if (target.npc) {
    openModal(target.npc.name, `<p style="margin:0;line-height:1.6;">「${target.npc.line}」</p>`);
  }
}

$("btn-interact").addEventListener("click", handleInteract);

function enterDecorateMode() {
  decorateMode = true;
  decorateIdx = 0;
  $("decorate-bar").classList.remove("hidden");
  updateDecorateLabel();
}
function updateDecorateLabel() {
  const f = userData.roomFurniture[decorateIdx];
  $("decorate-target-name").textContent = f ? f.name : "";
}
document.querySelectorAll("[data-dec]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const act = btn.dataset.dec;
    if (act === "done") {
      decorateMode = false;
      $("decorate-bar").classList.add("hidden");
      await persistNow();
      showToast("部屋の配置を自動保存しました。");
      return;
    }
    const f = userData.roomFurniture[decorateIdx];
    if (!f) return;
    if (act === "prev") {
      decorateIdx = (decorateIdx + 1) % userData.roomFurniture.length;
      updateDecorateLabel();
      return;
    }
    const step = 0.45;
    if (act === "up") f.z = Math.max(-17.2, f.z - step);
    if (act === "down") f.z = Math.min(-11.2, f.z + step);
    if (act === "left") f.x = Math.max(-19.1, f.x - step);
    if (act === "right") f.x = Math.min(-12.9, f.x + step);
    if (act === "rot") f.rotY = (f.rotY || 0) + Math.PI / 4;
    world.applyFurnitureLayout(userData.roomFurniture);
  });
});

// ==========================================
// ゲーム内スマートフォン UI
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
  $("phone-cash").textContent = `¥${userData.state.moneyCash.toLocaleString()}`;
  $("phone-bank").textContent = `¥${userData.state.moneyBank.toLocaleString()}`;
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

document.querySelectorAll(".app-tile").forEach((tile) => {
  tile.addEventListener("click", () => {
    const appName = tile.dataset.app;
    if (appName === "camera") {
      closePhone();
      enterPhotoMode();
      return;
    }
    activePhoneApp = appName;
    $("phone-home").classList.add("hidden");
    $("phone-app-view").classList.remove("hidden");
    renderPhoneApp(appName);
  });
});

function renderPhoneApp(appName) {
  const box = $("phone-app-content");
  if (appName === "wallet") {
    $("phone-app-title").textContent = "財布・口座";
    const txHtml = (userData.transactions || []).slice(0, 15).map((t) => `
      <div class="list-item">
        <span>${t.label}</span>
        <strong style="color:${t.amount >= 0 ? "#6ee7b7" : "#fca5a5"}">${t.amount >= 0 ? "+" : ""}¥${t.amount.toLocaleString()}</strong>
      </div>
    `).join("");
    box.innerHTML = `
      <div class="section-card">
        <div class="phone-money-row"><span>手持ち現金</span><strong>¥${userData.state.moneyCash.toLocaleString()}</strong></div>
        <div class="phone-money-row"><span>銀行口座</span><strong>¥${userData.state.moneyBank.toLocaleString()}</strong></div>
        <div class="btn-row">
          <button id="atm-withdraw" class="btn small" type="button">口座→現金 ¥1,000</button>
          <button id="atm-deposit" class="btn small" type="button">現金→口座 ¥1,000</button>
        </div>
      </div>
      <div class="section-title">最近の履歴</div>
      ${txHtml || '<div class="hint-text">履歴はありません</div>'}
    `;
    $("atm-withdraw").addEventListener("click", async () => {
      if (userData.state.moneyBank < 1000) return showToast("口座残高が足りません。");
      userData.state.moneyBank -= 1000;
      userData.state.moneyCash += 1000;
      await persistNow();
      renderPhoneApp("wallet");
    });
    $("atm-deposit").addEventListener("click", async () => {
      if (userData.state.moneyCash < 1000) return showToast("現金が足りません。");
      userData.state.moneyCash -= 1000;
      userData.state.moneyBank += 1000;
      await persistNow();
      renderPhoneApp("wallet");
    });
  } else if (appName === "bag") {
    $("phone-app-title").textContent = "もちもの";
    const items = (userData.inventory || []).filter((i) => i.count > 0);
    box.innerHTML = items.length ? items.map((i) => `
      <div class="list-item">
        <span>${i.name} × ${i.count}</span>
        <button class="btn small primary" data-use="${i.itemId}" type="button">${i.category === "drink" ? "飲む" : "食べる"}</button>
      </div>
    `).join("") : '<div class="hint-text">もちものは空です。自販機やコンビニで買えます。</div>';
    box.querySelectorAll("[data-use]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const it = userData.inventory.find((x) => x.itemId === btn.dataset.use);
        if (!it || it.count <= 0) return;
        it.count -= 1;
        userData.inventory = userData.inventory.filter((x) => x.count > 0);
        const master = [...VENDING_ITEMS, ...CONBINI_ITEMS].find((m) => m.id === it.itemId);
        showToast(master?.msg || `${it.name}を使った。`);
        await persistNow();
        renderPhoneApp("bag");
      });
    });
  } else if (appName === "chat") {
    $("phone-app-title").textContent = "エリアチャット";
    const logHtml = chatMessages.map((m) => `
      <div class="chat-msg"><span class="who">${m.displayName}:</span>${m.text.replace(/</g, "&lt;")}</div>
    `).join("");
    box.innerHTML = `
      <div id="chat-log" class="chat-log">${logHtml || '<div class="hint-text">まだ会話はありません。発言すると頭上にも吹き出しが出ます。</div>'}</div>
      <form id="chat-send-form" class="chat-form">
        <input id="chat-input" type="text" maxlength="120" placeholder="ひとこと送る..." />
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
      world.showPlayerChatBubble(text);
      pushPresenceNow(false);
      await sendAreaChat(currentUser.uid, userData.profile.displayName, text);
    });
  } else if (appName === "map") {
    $("phone-app-title").textContent = "住宅街マップ";
    box.innerHTML = `
      <canvas id="mini-map-canvas" width="320" height="320"></canvas>
      <div class="hint-text">青：あなた / 緑：他の住民 / 建物：自宅(左上)・コンビニ(右上)・公園(左下)・自販機(中央左)</div>
    `;
    drawMiniMap();
  } else if (appName === "settings") {
    renderSettingsApp(box);
  }
}

function drawMiniMap() {
  const canvas = $("mini-map-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const toMap = (v) => ((v + 48) / 96) * W;

  ctx.fillStyle = "#1c2430";
  ctx.fillRect(0, 0, W, W);
  ctx.fillStyle = "#3a4352";
  ctx.fillRect(0, toMap(-4.5), W, (9 / 96) * W);
  ctx.fillRect(toMap(-4.5), 0, (9 / 96) * W, W);
  ctx.fillStyle = "#c09b70";
  ctx.fillRect(toMap(-20), toMap(-18), (8 / 96) * W, (8 / 96) * W);
  ctx.fillStyle = "#22c55e";
  ctx.fillRect(toMap(11), toMap(-25), (14 / 96) * W, (10 / 96) * W);
  ctx.fillStyle = "#4d7c47";
  ctx.fillRect(toMap(-28), toMap(10), (20 / 96) * W, (18 / 96) * W);
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(toMap(-9), toMap(-7.5), 6, 6);

  ctx.fillStyle = "#4ade80";
  for (const p of remotePlayersList) {
    ctx.beginPath();
    ctx.arc(toMap(p.position?.x || 0), toMap(p.position?.z || 0), 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#60a5fa";
  ctx.beginPath();
  ctx.arc(toMap(world.playerMesh.position.x), toMap(world.playerMesh.position.z), 5.5, 0, Math.PI * 2);
  ctx.fill();
}

function renderSettingsApp(box) {
  $("phone-app-title").textContent = "設定・アカウント";
  const providers = getLinkedProviders();
  const hasGoogle = providers.includes("google.com");
  const hasEmail = providers.includes("password");

  box.innerHTML = `
    <div class="section-card">
      <div class="section-title">プロフィール・見た目</div>
      <input id="set-name" type="text" maxlength="16" value="${userData.profile.displayName}" />
      <div class="color-row" style="margin:4px 0;">
        <label>髪 <input id="set-hair" type="color" value="${userData.profile.avatar.hairColor}" /></label>
        <label>上 <input id="set-top" type="color" value="${userData.profile.avatar.topColor}" /></label>
        <label>下 <input id="set-bot" type="color" value="${userData.profile.avatar.bottomColor}" /></label>
      </div>
      <button id="set-save-profile" class="btn small primary" type="button">見た目を反映</button>
    </div>

    <div class="section-card">
      <div class="section-title">環境・グラフィック</div>
      <label class="hint-text">時間の進み方
        <select id="set-time">
          <option value="accelerated" ${userData.settings.timeMode === "accelerated" ? "selected" : ""}>ゲーム内時間（約12分で1日）</option>
          <option value="realtime" ${userData.settings.timeMode === "realtime" ? "selected" : ""}>現実の日本時間と連動</option>
        </select>
      </label>
      <label class="hint-text">天気
        <select id="set-weather">
          <option value="auto" ${userData.settings.weatherMode === "auto" ? "selected" : ""}>自動変化</option>
          <option value="晴れ" ${userData.settings.weatherMode === "晴れ" ? "selected" : ""}>晴れ</option>
          <option value="曇り" ${userData.settings.weatherMode === "曇り" ? "selected" : ""}>曇り</option>
          <option value="小雨" ${userData.settings.weatherMode === "小雨" ? "selected" : ""}>小雨</option>
        </select>
      </label>
      <label class="hint-text">画質（スマホ発熱対策）
        <select id="set-quality">
          <option value="standard" ${userData.settings.graphicsQuality === "standard" ? "selected" : ""}>標準</option>
          <option value="low" ${userData.settings.graphicsQuality === "low" ? "selected" : ""}>軽量モード（影オフ）</option>
        </select>
      </label>
      <div class="btn-row">
        <button id="set-sound-btn" class="btn small" type="button">環境音：${userData.settings.soundEnabled ? "ON" : "OFF"}</button>
        <button id="set-decor-btn" class="btn small" type="button">部屋を模様替え</button>
      </div>
    </div>

    <div class="section-card">
      <div class="section-title">アカウント連携・管理</div>
      <div class="hint-text">ログイン中: ${currentUser?.email || "アカウント"}</div>
      <div class="hint-text">連携済み: ${[hasGoogle ? "Google" : "", hasEmail ? "メール" : ""].filter(Boolean).join(" / ")}</div>

      ${hasGoogle
        ? `<button id="btn-unlink-google" class="btn small" type="button">Googleアカウント連携を解除</button>`
        : `<button id="btn-link-google" class="btn small" type="button">Googleアカウントを連携する</button>`
      }

      ${!hasEmail ? `
        <div class="hint-text" style="margin-top:4px;">Google連携を外したい場合は先にメール＆パスワードを追加できます：</div>
        <input id="link-email" type="email" placeholder="追加するメールアドレス" />
        <input id="link-pass" type="password" placeholder="パスワード（6文字以上）" />
        <button id="btn-link-email" class="btn small" type="button">メール＆パスワードを追加連携</button>
      ` : ""}

      <button id="btn-logout" class="btn small" type="button">端末との連携解除（ログアウト / アカウント切替）</button>
      <button id="btn-open-reset" class="btn small danger" type="button">データリセット（生活の初期化）</button>
    </div>
  `;

  $("set-save-profile").addEventListener("click", async () => {
    userData.profile.displayName = $("set-name").value.trim() || "住民";
    userData.profile.avatar = {
      hairColor: $("set-hair").value,
      topColor: $("set-top").value,
      bottomColor: $("set-bot").value,
    };
    world.updatePlayerAppearance(userData.profile.avatar);
    await persistNow();
    pushPresenceNow(false);
    showToast("プロフィールを更新しました。");
  });

  $("set-time").addEventListener("change", async (e) => {
    userData.settings.timeMode = e.target.value;
    world.timeMode = e.target.value;
    await persistNow();
  });

  $("set-weather").addEventListener("change", async (e) => {
    userData.settings.weatherMode = e.target.value;
    world.weatherMode = e.target.value;
    await persistNow();
  });

  $("set-quality").addEventListener("change", async (e) => {
    userData.settings.graphicsQuality = e.target.value;
    world.setGraphicsQuality(e.target.value);
    await persistNow();
  });

  $("set-sound-btn").addEventListener("click", async () => {
    userData.settings.soundEnabled = !userData.settings.soundEnabled;
    sound.setEnabled(userData.settings.soundEnabled);
    await persistNow();
    renderSettingsApp(box);
  });

  $("set-decor-btn").addEventListener("click", () => {
    closePhone();
    enterDecorateMode();
  });

  if ($("btn-link-google")) {
    $("btn-link-google").addEventListener("click", async () => {
      try {
        await linkGoogleAccount();
        showToast("Googleアカウントを連携しました。");
        renderSettingsApp(box);
      } catch (err) {
        showToast(`連携エラー: ${err.message}`);
      }
    });
  }

  if ($("btn-unlink-google")) {
    $("btn-unlink-google").addEventListener("click", async () => {
      try {
        await unlinkGoogleAccount();
        showToast("Google連携を解除しました。");
        renderSettingsApp(box);
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  if ($("btn-link-email")) {
    $("btn-link-email").addEventListener("click", async () => {
      const em = $("link-email").value.trim();
      const pw = $("link-pass").value;
      if (!em || pw.length < 6) return showToast("メールアドレスと6文字以上のパスワードを入力してください。");
      try {
        await linkEmailPassword(em, pw);
        showToast("メール＆パスワードを連携しました。");
        renderSettingsApp(box);
      } catch (err) {
        showToast(`追加連携エラー: ${err.message}`);
      }
    });
  }

  $("btn-logout").addEventListener("click", async () => {
    await persistNow();
    await logoutAccount(currentUser?.uid);
    showToast("ログアウトしました。別のアカウントでログインできます。");
  });

  $("btn-open-reset").addEventListener("click", () => {
    $("reset-confirm-input").value = "";
    $("reset-execute-btn").disabled = true;
    $("reset-modal").classList.remove("hidden");
  });
}

function closeResetModal() { $("reset-modal").classList.add("hidden"); }
$("reset-cancel").addEventListener("click", closeResetModal);
$("reset-cancel-2").addEventListener("click", closeResetModal);
$("reset-confirm-input").addEventListener("input", (e) => {
  const v = e.target.value.trim();
  $("reset-execute-btn").disabled = !(v === "リセット" || v === "コロン");
});
$("reset-execute-btn").addEventListener("click", async () => {
  if (!currentUser || !userData) return;
  userData = await resetUserLivingData(currentUser.uid, userData.profile);
  applyUserDataToWorld();
  pushPresenceNow(false);
  closeResetModal();
  closePhone();
  showToast("生活データを初期状態へリセットしました。");
});

function enterPhotoMode() {
  $("hud").classList.add("hidden");
  $("photo-overlay").classList.remove("hidden");
}
$("btn-photo-close").addEventListener("click", () => {
  $("photo-overlay").classList.add("hidden");
  $("hud").classList.remove("hidden");
});
$("btn-photo-shutter").addEventListener("click", () => {
  sound.playSwitch();
  const dataUrl = world.capturePng();
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = `coron_${Date.now()}.png`;
  a.click();
  showToast("写真を保存しました。");
});

$("btn-camera-toggle").addEventListener("click", async () => {
  if (!userData) return;
  userData.settings.cameraMode = world.cameraMode === "third" ? "first" : "third";
  world.cameraMode = userData.settings.cameraMode;
  await persistNow();
});

// ==========================================
// タッチ＆キーボード操作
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
joyZone.addEventListener("pointermove", (e) => {
  if (e.pointerId === joyPointerId) updateJoy(e);
});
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
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxJoy) { dx = (dx / dist) * maxJoy; dy = (dy / dist) * maxJoy; }
  joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joyVec = { x: dx / maxJoy, y: dy / maxJoy };
}

const canvasEl = world.renderer.domElement;
canvasEl.addEventListener("pointerdown", (e) => {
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
  world.yaw -= dx * 0.0055;
  world.pitch = Math.max(-0.45, Math.min(0.85, world.pitch + dy * 0.0045));
});
window.addEventListener("pointerup", (e) => {
  if (e.pointerId === lookPointerId) { mouseLooking = false; lookPointerId = null; }
});

window.addEventListener("keydown", (e) => {
  if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
  keys[e.code] = true;
  if (e.code === "KeyE") handleInteract();
  if (e.code === "KeyV") $("btn-camera-toggle").click();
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

  let isMoving = false;
  const modalOpen = !$("phone-backdrop").classList.contains("hidden") || !$("modal-backdrop").classList.contains("hidden");

  if (currentUser && userData?.initialized && !modalOpen) {
    let mx = joyVec.x;
    let mz = joyVec.y;
    if (keys["KeyW"] || keys["ArrowUp"]) mz -= 1;
    if (keys["KeyS"] || keys["ArrowDown"]) mz += 1;
    if (keys["KeyA"] || keys["ArrowLeft"]) mx -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) mx += 1;
    isMoving = world.movePlayer(mx, mz, dt, Boolean(keys["ShiftLeft"] || keys["ShiftRight"]));

    const near = world.getNearestInteractable();
    if (near && !decorateMode) {
      $("btn-interact").textContent = near.label;
      $("interact-wrap").classList.remove("hidden");
    } else {
      $("interact-wrap").classList.add("hidden");
    }

    const pInterval = isMoving ? 320 : 20000;
    if (now - lastPresenceSent > pInterval) {
      pushPresenceNow(isMoving);
    }

    if (now - lastPosSaved > 15000) {
      const moved = Math.hypot(
        world.playerMesh.position.x - lastSavedPos.x,
        world.playerMesh.position.z - lastSavedPos.z
      );
      if (moved > 0.35) persistNow();
      else lastPosSaved = now;
    }
  }

  world.updateEnvironment(dt);
  world.render();

  const tStr = world.getFormattedTime();
  $("hud-time").textContent = tStr;
  $("phone-clock").textContent = tStr;
  $("hud-weather").textContent = world.currentWeather;
  $("hud-area").textContent = world.getAreaLabel();
}
requestAnimationFrame(loop);
