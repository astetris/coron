import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  GoogleAuthProvider,
  EmailAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  linkWithPopup,
  linkWithCredential,
  unlink,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import {
  FIREBASE_CONFIG,
  AREA_ID,
  DEFAULT_WORLD_CONFIG,
  isFirebaseConfigured,
  createInitialUserData,
} from "./config.js";

let app = null;
let auth = null;
let db = null;
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

if (isFirebaseConfigured()) {
  app = initializeApp(FIREBASE_CONFIG);
  auth = getAuth(app);
  db = getFirestore(app);
}

export function getFirebaseHandles() {
  return { app, auth, db, ready: Boolean(auth && db) };
}

export function subscribeAuth(callback) {
  if (!auth) return () => {};
  return onAuthStateChanged(auth, callback);
}

export async function loginWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function loginWithEmail(email, password) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signupWithEmail(email, password) {
  return createUserWithEmailAndPassword(auth, email, password);
}

export function getLinkedProviders() {
  const user = auth?.currentUser;
  if (!user) return [];
  return user.providerData.map((p) => p.providerId);
}

export async function linkGoogleAccount() {
  if (!auth?.currentUser) throw new Error("未ログインです");
  return linkWithPopup(auth.currentUser, googleProvider);
}

export async function linkEmailPassword(email, password) {
  if (!auth?.currentUser) throw new Error("未ログインです");
  const cred = EmailAuthProvider.credential(email, password);
  return linkWithCredential(auth.currentUser, cred);
}

export async function unlinkGoogleAccount() {
  if (!auth?.currentUser) throw new Error("未ログインです");
  const providers = getLinkedProviders();
  if (!providers.includes("google.com")) {
    throw new Error("Googleアカウントは連携されていません。");
  }
  if (providers.length <= 1) {
    throw new Error("ログイン手段がGoogleのみのため解除できません。先にメール＆パスワードを追加するか、ログアウトしてください。");
  }
  return unlink(auth.currentUser, "google.com");
}

function mergeDeepUserData(raw) {
  const base = createInitialUserData();
  return {
    ...base,
    ...raw,
    profile: {
      ...base.profile,
      ...(raw.profile || {}),
      avatar: { ...base.profile.avatar, ...(raw.profile?.avatar || {}) },
    },
    state: {
      ...base.state,
      ...(raw.state || {}),
      position: { ...base.state.position, ...(raw.state?.position || {}) },
      jobRanks: { ...base.state.jobRanks, ...(raw.state?.jobRanks || {}) },
      jobExp: { ...base.state.jobExp, ...(raw.state?.jobExp || {}) },
      vehicleColors: { ...base.state.vehicleColors, ...(raw.state?.vehicleColors || {}) },
      ownedVehicles: Array.isArray(raw.state?.ownedVehicles) ? raw.state.ownedVehicles : base.state.ownedVehicles,
      properties: Array.isArray(raw.state?.properties) ? raw.state.properties : base.state.properties,
    },
    wardrobe: {
      tops: Array.isArray(raw.wardrobe?.tops) ? raw.wardrobe.tops : base.wardrobe.tops,
      hairs: Array.isArray(raw.wardrobe?.hairs) ? raw.wardrobe.hairs : base.wardrobe.hairs,
    },
    stocks: {
      holdings: { ...(raw.stocks?.holdings || {}) },
      avgCost: { ...(raw.stocks?.avgCost || {}) },
    },
    settings: { ...base.settings, ...(raw.settings || {}) },
    inventory: Array.isArray(raw.inventory) ? raw.inventory : base.inventory,
    transactions: Array.isArray(raw.transactions) ? raw.transactions : base.transactions,
    roomFurniture: Array.isArray(raw.roomFurniture) ? raw.roomFurniture : base.roomFurniture,
  };
}

export async function loadOrCreateUserDoc(uid, fallbackName = "住民") {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return mergeDeepUserData(snap.data());
  }
  const initial = createInitialUserData({ displayName: fallbackName, initialized: false });
  await setDoc(ref, { ...initial, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return initial;
}

export async function saveUserDoc(uid, data) {
  if (!db || !uid) return;
  const ref = doc(db, "users", uid);
  const payload = {
    initialized: data.initialized,
    profile: data.profile,
    state: data.state,
    wardrobe: data.wardrobe,
    inventory: data.inventory,
    stocks: data.stocks,
    transactions: (data.transactions || []).slice(0, 40),
    roomFurniture: data.roomFurniture,
    settings: data.settings,
    updatedAt: serverTimestamp(),
  };
  await setDoc(ref, payload, { merge: true });
}

export async function resetUserLivingData(uid, currentProfile) {
  const fresh = createInitialUserData({
    initialized: true,
    displayName: currentProfile?.displayName || "住民",
    avatar: currentProfile?.avatar,
  });
  await saveUserDoc(uid, fresh);
  return fresh;
}

// ==========================================
// ワールド全体設定同期（管理ページ → 全プレイヤー即時反映）
// ==========================================
export function subscribeWorldConfig(callback) {
  if (!db) return () => {};
  const ref = doc(db, "world", "config");
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) callback({ ...DEFAULT_WORLD_CONFIG, ...snap.data() });
      else callback({ ...DEFAULT_WORLD_CONFIG });
    },
    () => callback({ ...DEFAULT_WORLD_CONFIG })
  );
}

export async function updateWorldConfig(patch) {
  if (!db) throw new Error("Firebase未接続");
  const ref = doc(db, "world", "config");
  await setDoc(ref, { ...patch, updatedAt: Date.now() }, { merge: true });
}

// ==========================================
// マルチプレイ同期 & チャット & フレンド送金
// ==========================================
export async function updatePresence(uid, payload) {
  if (!db || !uid) return;
  const ref = doc(db, "areas", AREA_ID, "presence", uid);
  await setDoc(ref, { ...payload, uid, lastActiveAt: Date.now() }, { merge: true });
}

export async function clearPresence(uid) {
  if (!db || !uid) return;
  const ref = doc(db, "areas", AREA_ID, "presence", uid);
  await deleteDoc(ref).catch(() => {});
}

export function subscribePresence(myUid, onChange) {
  if (!db) return () => {};
  const col = collection(db, "areas", AREA_ID, "presence");
  return onSnapshot(col, (snap) => {
    const now = Date.now();
    const others = [];
    snap.forEach((d) => {
      const data = d.data();
      if (d.id === myUid) return;
      if (!data.lastActiveAt || now - data.lastActiveAt > 50000) return;
      others.push(data);
    });
    onChange(others);
  });
}

export async function sendAreaChat(uid, displayName, text) {
  if (!db || !uid) return;
  const clean = text.trim().slice(0, 140);
  if (!clean) return;
  await addDoc(collection(db, "areas", AREA_ID, "chat"), {
    uid,
    displayName,
    text: clean,
    createdAt: Date.now(),
  });
}

export function subscribeAreaChat(onMessages) {
  if (!db) return () => {};
  const q = query(collection(db, "areas", AREA_ID, "chat"), orderBy("createdAt", "desc"), limit(35));
  return onSnapshot(q, (snap) => {
    const list = [];
    snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
    onMessages(list.reverse());
  });
}

export async function deleteAreaChatMessage(msgId) {
  if (!db) return;
  await deleteDoc(doc(db, "areas", AREA_ID, "chat", msgId));
}

export async function sendMoneyTransfer(fromUid, fromName, toUid, amount) {
  if (!db || !fromUid || !toUid || amount <= 0) throw new Error("送金情報が不正です");
  await addDoc(collection(db, "transfers"), {
    fromUid,
    fromName,
    toUid,
    amount: Math.floor(amount),
    claimed: false,
    createdAt: Date.now(),
  });
}

export function subscribeIncomingTransfers(myUid, onIncoming) {
  if (!db || !myUid) return () => {};
  const q = query(
    collection(db, "transfers"),
    where("toUid", "==", myUid),
    where("claimed", "==", false)
  );
  return onSnapshot(q, async (snap) => {
    for (const d of snap.docs) {
      const tx = d.data();
      await updateDoc(doc(db, "transfers", d.id), { claimed: true, claimedAt: Date.now() }).catch(() => {});
      onIncoming({ id: d.id, ...tx });
    }
  });
}

// ==========================================
// 管理者専用 API（管理ページから利用）
// ==========================================
export async function adminFetchAllUsers() {
  if (!db) throw new Error("Firebase未接続");
  const snap = await getDocs(collection(db, "users"));
  const rows = [];
  snap.forEach((d) => rows.push({ uid: d.id, ...mergeDeepUserData(d.data()) }));
  return rows;
}

export async function adminAdjustUserMoney(targetUid, cashDelta = 0, bankDelta = 0, reason = "管理者調整") {
  const ref = doc(db, "users", targetUid);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("ユーザーが見つかりません");
  const data = mergeDeepUserData(snap.data());
  data.state.moneyCash = Math.max(0, (data.state.moneyCash || 0) + cashDelta);
  data.state.moneyBank = Math.max(0, (data.state.moneyBank || 0) + bankDelta);
  data.transactions.unshift({
    id: String(Date.now()),
    type: cashDelta + bankDelta >= 0 ? "in" : "out",
    label: reason,
    amount: cashDelta + bankDelta,
    timestamp: Date.now(),
  });
  await saveUserDoc(targetUid, data);
  return data;
}

export async function adminUnlockAllVehicles(targetUid) {
  const ref = doc(db, "users", targetUid);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("ユーザーが見つかりません");
  const data = mergeDeepUserData(snap.data());
  data.state.ownedVehicles = ["scooter_01", "kei_van", "city_coupe", "cyber_gt", "sport_bike"];
  await saveUserDoc(targetUid, data);
  return data;
}

export async function adminForceResetUser(targetUid) {
  const ref = doc(db, "users", targetUid);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("ユーザーが見つかりません");
  const data = mergeDeepUserData(snap.data());
  return resetUserLivingData(targetUid, data.profile);
}

export async function logoutAccount(uid) {
  if (uid) await clearPresence(uid);
  if (auth) await signOut(auth);
}
