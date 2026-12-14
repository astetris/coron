export const FIREBASE_CONFIG = {
  "apiKey": "AIzaSyBKkZKolJ5b5CukDKxch3J4D_95mKVKuBs",
  "authDomain": "ferrous-kayak-432707-u7.firebaseapp.com",
  "projectId": "ferrous-kayak-432707-u7",
  "storageBucket": "ferrous-kayak-432707-u7.firebasestorage.app",
  "messagingSenderId": "156948069946",
  "appId": "1:156948069946:web:229b28f9a58fe470d77f03",
  "measurementId": "G-JPRWSHLZXY"
};

export const AREA_ID = "residential_01";

export function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
    !FIREBASE_CONFIG.apiKey.includes("YOUR_") &&
    FIREBASE_CONFIG.projectId &&
    !FIREBASE_CONFIG.projectId.includes("YOUR_")
  );
}

export function createInitialUserData(profileOverride = {}) {
  return {
    initialized: Boolean(profileOverride.initialized),
    profile: {
      displayName: profileOverride.displayName || "住民",
      avatar: {
        hairColor: profileOverride.avatar?.hairColor || "#242228",
        topColor: profileOverride.avatar?.topColor || "#4c6b8a",
        bottomColor: profileOverride.avatar?.bottomColor || "#2d3138",
      },
    },
    state: {
      areaId: AREA_ID,
      position: { x: -16, y: 0, z: -13.5 },
      rotationY: 0,
      moneyCash: 5000,
      moneyBank: 30000,
      lightOn: true,
      sittingSpotId: null,
    },
    inventory: [
      { itemId: "tea", name: "緑茶 (500ml)", category: "drink", count: 1 }
    ],
    transactions: [
      { id: "init", type: "in", label: "生活スタート資金", amount: 35000, timestamp: Date.now() }
    ],
    roomFurniture: [
      { id: "table", name: "ローテーブル", x: -16, z: -15.2, rotY: 0 },
      { id: "plant", name: "観葉植物", x: -12.6, z: -16.8, rotY: 0 },
      { id: "bed", name: "ベッド", x: -18.3, z: -15.6, rotY: 0 }
    ],
    settings: {
      timeMode: "accelerated",
      weatherMode: "auto",
      graphicsQuality: "standard",
      cameraMode: "third",
      soundEnabled: true,
    },
  };
}
