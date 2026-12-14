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
  setDoc,
  deleteDoc,
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { FIREBASE_CONFIG, AREA_ID, isFirebaseConfigured, createInitialUserData } from "./config.js";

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
    throw new Error("ログイン手段がGoogleのみのため解除できません。先に下のフォームからメール＆パスワードを追加するか、端末からログアウトしてください。");
  }
  return unlink(auth.currentUser, "google.com");
}

export async function loadOrCreateUserDoc(uid, fallbackName = "住民") {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const raw = snap.data();
    const base = createInitialUserData();
    return {
      ...base,
      ...raw,
      profile: { ...base.profile, ...(raw.profile || {}), avatar: { ...base.profile.avatar, ...(raw.profile?.avatar || {}) } },
      state: { ...base.state, ...(raw.state || {}), position: { ...base.state.position, ...(raw.state?.position || {}) } },
      settings: { ...base.settings, ...(raw.settings || {}) },
      inventory: Array.isArray(raw.inventory) ? raw.inventory : base.inventory,
      transactions: Array.isArray(raw.transactions) ? raw.transactions : base.transactions,
      roomFurniture: Array.isArray(raw.roomFurniture) ? raw.roomFurniture : base.roomFurniture,
    };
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
    inventory: data.inventory,
    transactions: (data.transactions || []).slice(0, 30),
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
      if (!data.lastActiveAt || now - data.lastActiveAt > 45000) return;
      others.push(data);
    });
    onChange(others);
  });
}

export async function sendAreaChat(uid, displayName, text) {
  if (!db || !uid) return;
  const clean = text.trim().slice(0, 120);
  if (!clean) return;
  const col = collection(db, "areas", AREA_ID, "chat");
  await addDoc(col, { uid, displayName, text: clean, createdAt: Date.now() });
}

export function subscribeAreaChat(onMessages) {
  if (!db) return () => {};
  const q = query(
    collection(db, "areas", AREA_ID, "chat"),
    orderBy("createdAt", "desc"),
    limit(25)
  );
  return onSnapshot(q, (snap) => {
    const list = [];
    snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
    onMessages(list.reverse());
  });
}

export async function logoutAccount(uid) {
  if (uid) await clearPresence(uid);
  if (auth) await signOut(auth);
}
