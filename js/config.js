export const APP_VERSION = "2.0.0";
export const BUILD_TAG = "20261214151220";
export const ADMIN_PASSCODE = "coron2026";
export const AREA_ID = "city_main_01";

export const FIREBASE_CONFIG = {
  "apiKey": "AIzaSyBKkZKolJ5b5CukDKxch3J4D_95mKVKuBs",
  "authDomain": "ferrous-kayak-432707-u7.firebaseapp.com",
  "projectId": "ferrous-kayak-432707-u7",
  "storageBucket": "ferrous-kayak-432707-u7.firebasestorage.app",
  "messagingSenderId": "156948069946",
  "appId": "1:156948069946:web:229b28f9a58fe470d77f03",
  "measurementId": "G-JPRWSHLZXY"
};

export function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
    !FIREBASE_CONFIG.apiKey.includes("YOUR_") &&
    FIREBASE_CONFIG.projectId &&
    !FIREBASE_CONFIG.projectId.includes("YOUR_")
  );
}

export const DEFAULT_WORLD_CONFIG = {
  weatherOverride: "auto",
  timeOverrideHour: null, // null = 完全リアルタイム（現在時刻）
  payMultiplier: 1.0,
  shopDiscount: 1.0,
  announcement: "",
  maintenanceMode: false,
};

export function createInitialUserData(override = {}) {
  return {
    initialized: Boolean(override.initialized),
    profile: {
      displayName: override.displayName || "住民",
      bio: override.bio || "のんびり暮らしています。",
      title: override.title || "新米住民",
      avatar: {
        hairColor: override.avatar?.hairColor || "#1f1d28",
        hairStyle: override.avatar?.hairStyle || "medium",
        topColor: override.avatar?.topColor || "#3b5998",
        topStyle: override.avatar?.topStyle || "jacket",
        bottomColor: override.avatar?.bottomColor || "#232833",
        shoeColor: override.avatar?.shoeColor || "#e5e7eb",
        eyeColor: override.avatar?.eyeColor || "#38bdf8",
        skinTone: override.avatar?.skinTone || "#f5cfb3",
      },
    },
    state: {
      areaId: AREA_ID,
      position: { x: -34, y: 0, z: -26 },
      rotationY: 0,
      moneyCash: 8000,
      moneyBank: 50000,
      savings: 0,
      hunger: 85,
      mood: 90,
      lightOn: true,
      ownedVehicles: ["scooter_01"],
      vehicleColors: { scooter_01: "#38bdf8" },
      activeVehicleId: null,
      jobRanks: { conbini: 1, delivery: 1, cafe: 1, taxi: 1 },
      jobExp: { conbini: 0, delivery: 0, cafe: 0, taxi: 0 },
      properties: [],
      lastIncomeAt: Date.now(),
    },
    wardrobe: {
      tops: ["jacket", "hoodie"],
      hairs: ["short", "medium", "long"],
    },
    inventory: [
      { itemId: "tea", name: "玉露入り緑茶", category: "drink", count: 2 },
      { itemId: "onigiri", name: "炙り鮭おにぎり", category: "food", count: 1 },
    ],
    stocks: {
      holdings: {},
      avgCost: {},
    },
    transactions: [
      { id: "init", type: "in", label: "新生活スタート資金", amount: 58000, timestamp: Date.now() },
    ],
    roomFurniture: [
      { id: "bed_1", type: "bed", name: "モダンベッド", x: -37.2, z: -29.2, rotY: 0 },
      { id: "table_1", type: "table", name: "ガラスローテーブル", x: -33.8, z: -27.5, rotY: 0 },
      { id: "pc_1", type: "desk", name: "ゲーミング＆作業デスク", x: -30.8, z: -29.6, rotY: 0 },
      { id: "plant_1", type: "plant", name: "モンステラ観葉植物", x: -30.6, z: -24.8, rotY: 0 },
    ],
    settings: {
      graphicsQuality: "high",
      cameraMode: "third",
      cameraDist: 4.6,
      soundEnabled: true,
      wetRoad: true,
      showFps: false,
    },
  };
}
