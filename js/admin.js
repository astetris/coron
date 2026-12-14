import { ADMIN_PASSCODE } from "./config.js";
import {
  subscribeAuth,
  loginWithGoogle,
  subscribeWorldConfig,
  updateWorldConfig,
  adminFetchAllUsers,
  adminAdjustUserMoney,
  adminUnlockAllVehicles,
  adminForceResetUser,
  subscribeAreaChat,
  deleteAreaChatMessage,
} from "./auth_db.js";

const $ = (id) => document.getElementById(id);
let unlocked = sessionStorage.getItem("coron_admin_unlocked") === "1";
let currentUser = null;

function toast(msg) {
  const el = $("admin-toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(window.__at);
  window.__at = setTimeout(() => el.classList.add("hidden"), 2800);
}

function showMain() {
  $("gate-card").classList.add("hidden");
  $("admin-main").classList.remove("hidden");
  loadUsers();
  subscribeWorldConfig((cfg) => {
    $("wc-time").value = cfg.timeOverrideHour === null || cfg.timeOverrideHour === undefined ? "realtime" : String(cfg.timeOverrideHour);
    $("wc-weather").value = cfg.weatherOverride || "auto";
    $("wc-pay").value = String(cfg.payMultiplier || 1);
    $("wc-discount").value = String(cfg.shopDiscount || 1);
    $("wc-announce").value = cfg.announcement || "";
    $("wc-maint").checked = Boolean(cfg.maintenanceMode);
  });
  subscribeAreaChat((msgs) => {
    const box = $("admin-chat-list");
    if (!msgs.length) {
      box.innerHTML = '<div class="muted">チャット履歴はありません。</div>';
      return;
    }
    box.innerHTML = msgs.slice().reverse().map((m) => `
      <div class="list-item" style="flex-direction:row;justify-content:space-between;align-items:center;">
        <div><strong>${m.displayName}</strong>: ${(m.text || "").replace(/</g, "&lt;")}</div>
        <button class="btn danger" data-del-chat="${m.id}" type="button">削除</button>
      </div>
    `).join("");
    box.querySelectorAll("[data-del-chat]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await deleteAreaChatMessage(btn.dataset.delChat);
          toast("メッセージを削除しました");
        } catch (e) {
          toast("削除権限エラー: " + e.message);
        }
      });
    });
  });
}

async function loadUsers() {
  const box = $("users-list");
  box.innerHTML = '<div class="muted">読み込み中...</div>';
  try {
    const users = await adminFetchAllUsers();
    if (!users.length) {
      box.innerHTML = '<div class="muted">登録ユーザーがいません。</div>';
      return;
    }
    box.innerHTML = users.map((u) => `
      <div class="list-item">
        <div class="row" style="justify-content:space-between;">
          <div>
            <strong>${u.profile.displayName}</strong>
            <span class="muted">（${u.profile.title || "住民"}）</span>
          </div>
          <span class="muted">UID: ${u.uid.slice(0, 10)}...</span>
        </div>
        <div class="muted">
          現金: ¥${(u.state.moneyCash || 0).toLocaleString()} /
          口座: ¥${(u.state.moneyBank || 0).toLocaleString()} /
          所有車: ${(u.state.ownedVehicles || []).length}台 /
          所有物件: ${(u.state.properties || []).length}件
        </div>
        <div class="row">
          <button class="btn ok" data-act="cash10k" data-uid="${u.uid}" type="button">現金 +¥10,000</button>
          <button class="btn primary" data-act="bank100k" data-uid="${u.uid}" type="button">口座 +¥100,000</button>
          <button class="btn" data-act="allcars" data-uid="${u.uid}" type="button">全車種解放</button>
          <button class="btn danger" data-act="reset" data-uid="${u.uid}" type="button">データ初期化</button>
        </div>
      </div>
    `).join("");

    box.querySelectorAll("[data-act]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const uid = btn.dataset.uid;
        const act = btn.dataset.act;
        try {
          if (act === "cash10k") await adminAdjustUserMoney(uid, 10000, 0, "管理人支給（現金）");
          else if (act === "bank100k") await adminAdjustUserMoney(uid, 0, 100000, "管理人支給（口座）");
          else if (act === "allcars") await adminUnlockAllVehicles(uid);
          else if (act === "reset") {
            if (!confirm("このユーザーの生活データを初期化しますか？")) return;
            await adminForceResetUser(uid);
          }
          toast("反映しました");
          loadUsers();
        } catch (e) {
          toast("操作失敗（Firestoreルール確認）: " + e.message);
        }
      });
    });
  } catch (e) {
    box.innerHTML = `<div class="muted" style="color:#fca5a5;">取得失敗：Firestoreルールの isAdmin() にあなたのメールアドレスが登録されているか確認してください。（${e.message}）</div>`;
  }
}

$("admin-google-btn").addEventListener("click", async () => {
  try {
    await loginWithGoogle();
  } catch (e) {
    toast("ログイン失敗: " + e.message);
  }
});

$("admin-unlock-btn").addEventListener("click", () => {
  if ($("admin-pass-input").value.trim() === ADMIN_PASSCODE) {
    unlocked = true;
    sessionStorage.setItem("coron_admin_unlocked", "1");
    showMain();
  } else {
    toast("パスコードが違います");
  }
});

$("wc-save-btn").addEventListener("click", async () => {
  const tVal = $("wc-time").value;
  try {
    await updateWorldConfig({
      timeOverrideHour: tVal === "realtime" ? null : Number(tVal),
      weatherOverride: $("wc-weather").value,
      payMultiplier: Number($("wc-pay").value),
      shopDiscount: Number($("wc-discount").value),
      announcement: $("wc-announce").value.trim(),
      maintenanceMode: $("wc-maint").checked,
    });
    toast("ワールド設定を全プレイヤーへ反映しました！");
  } catch (e) {
    toast("更新失敗: " + e.message);
  }
});

$("reload-users-btn").addEventListener("click", loadUsers);

subscribeAuth((user) => {
  currentUser = user;
  if (!user) {
    $("auth-status").textContent = "未ログインです。管理者アカウントでログインしてください。";
    $("admin-google-btn").classList.remove("hidden");
    $("pass-wrap").classList.add("hidden");
    return;
  }
  $("auth-status").textContent = `ログイン中: ${user.email || user.uid}`;
  $("admin-google-btn").classList.add("hidden");
  if (unlocked) showMain();
  else $("pass-wrap").classList.remove("hidden");
});
