import { CITY_SPOTS } from "./city.js";

export const SHOP_ITEMS = {
  vending: [
    { id: "tea", name: "玉露入り緑茶", price: 140, category: "drink", hunger: 5, mood: 8, msg: "すっきりした緑茶で喉を潤した。" },
    { id: "coffee", name: "ブラック缶コーヒー", price: 150, category: "drink", hunger: 4, mood: 12, msg: "香ばしいコーヒーでシャキッとした。" },
    { id: "energy", name: "ネオンエナジー", price: 220, category: "drink", hunger: 8, mood: 20, msg: "爽快な炭酸で気分が上がった！" },
    { id: "soda", name: "クラフトレモネード", price: 160, category: "drink", hunger: 6, mood: 14, msg: "さっぱりした酸味が心地よい。" },
  ],
  conbini: [
    { id: "onigiri", name: "炙り鮭おにぎり", price: 185, category: "food", hunger: 26, mood: 8, msg: "香ばしい鮭おにぎりを味わった。" },
    { id: "bento", name: "炭火焼肉弁当", price: 620, category: "food", hunger: 62, mood: 18, msg: "しっかり食べてお腹いっぱい！" },
    { id: "sandwich", name: "厚焼き玉子サンド", price: 320, category: "food", hunger: 36, mood: 12, msg: "ふわふわの玉子サンドを食べた。" },
    { id: "parfait", name: "夜更かしパフェ", price: 380, category: "food", hunger: 20, mood: 28, msg: "甘いご褒美で気分が回復した。" },
    { id: "latte", name: "淹れたてカフェラテ", price: 220, category: "drink", hunger: 8, mood: 16, msg: "ミルクの甘みが落ち着く。" },
  ],
  cafe: [
    { id: "espresso", name: "ダブルエスプレッソ", price: 420, category: "drink", hunger: 6, mood: 24, msg: "深いコクと香りが広がる。" },
    { id: "caramel", name: "キャラメルマキアート", price: 540, category: "drink", hunger: 14, mood: 30, msg: "カフェのテラスで贅沢なひととき。" },
    { id: "croissant", name: "焼きたてクロワッサン", price: 390, category: "food", hunger: 32, mood: 22, msg: "サクサクのバターの香り。" },
    { id: "cheesecake", name: "バスクチーズケーキ", price: 580, category: "food", hunger: 28, mood: 36, msg: "とろける甘さに癒された。" },
  ],
  ramen: [
    { id: "tonkotsu", name: "濃厚豚骨ラーメン", price: 920, category: "food", hunger: 85, mood: 32, msg: "スープまで飲み干したくなる一杯！" },
    { id: "shoyu", name: "特製中華そば", price: 860, category: "food", hunger: 78, mood: 28, msg: "昔ながらの醤油ダレが沁みる。" },
    { id: "gyoza", name: "羽根つき焼き餃子", price: 450, category: "food", hunger: 42, mood: 20, msg: "パリパリの皮から肉汁があふれる。" },
  ],
  sushi: [
    { id: "otoro", name: "特上本マグロ大トロ貫", price: 680, category: "food", hunger: 32, mood: 38, msg: "口の中でとろける極上の脂！" },
    { id: "sushi_set", name: "駅前特選にぎり10貫", price: 1680, category: "food", hunger: 88, mood: 45, msg: "職人握りの寿司で贅沢ディナー！" },
    { id: "miso_crab", name: "カニ汁", price: 380, category: "drink", hunger: 18, mood: 22, msg: "出汁が効いてホッとする。" },
  ],
  harbor: [
    { id: "kaisendon", name: "港直送・特盛海鮮丼", price: 1480, category: "food", hunger: 92, mood: 48, msg: "海を眺めながら食べる新鮮な海鮮丼！" },
    { id: "hotate", name: "炭火焼きホタテバター", price: 520, category: "food", hunger: 30, mood: 28, msg: "醤油バターの香ばしさがたまらない。" },
    { id: "squid", name: "屋台のイカ焼き", price: 480, category: "food", hunger: 35, mood: 24, msg: "港町ならではの味！" },
  ],
  beach: [
    { id: "kakigori", name: "ブルーハワイかき氷", price: 450, category: "drink", hunger: 12, mood: 35, msg: "波の音を聞きながらひんやり最高！" },
    { id: "yakisoba", name: "海の家の鉄板焼きそば", price: 620, category: "food", hunger: 58, mood: 26, msg: "浜辺で食べる焼きそばは格別！" },
    { id: "mango", name: "トロピカルマンゴージュース", price: 480, category: "drink", hunger: 10, mood: 32, msg: "リゾート気分満点！" },
  ],
  countryside: [
    { id: "softcream", name: "搾りたて牧場ソフトクリーム", price: 420, category: "food", hunger: 18, mood: 40, msg: "濃厚なミルクが田園の風にぴったり！" },
    { id: "kama_bento", name: "地元新米のわっぱ弁当", price: 780, category: "food", hunger: 82, mood: 34, msg: "ふっくら炊き立ての田舎米が絶品。" },
    { id: "tomato", name: "朝採れ完熟トマト袋", price: 360, category: "food", hunger: 25, mood: 22, msg: "みずみずしくて甘い！" },
  ],
  electronics: [
    { id: "headphone", name: "ハイレゾ・ワイヤレスヘッドホン", price: 24800, category: "drink", hunger: 0, mood: 65, msg: "お気に入りの音楽を最高音質で楽しんだ！" },
    { id: "camera_pro", name: "フルサイズミラーレス一眼", price: 128000, category: "drink", hunger: 0, mood: 80, msg: "街や夜景の撮影がさらに楽しくなった！" },
    { id: "energy_box", name: "ゲーミングエナジー6本セット", price: 1180, category: "drink", hunger: 15, mood: 45, msg: "集中力MAX！" },
  ],
};

export const FURNITURE_CATALOG = [
  { type: "sofa", name: "アーバン2人掛けソファ", price: 38000, desc: "部屋の雰囲気を一気に格上げするソファ。" },
  { type: "tv", name: "65インチ4KスマートTV", price: 65000, desc: "シアター気分を味わえる大型テレビ。" },
  { type: "neon_lamp", name: "ネオンリングスタンド", price: 22000, desc: "夜に部屋をクールに彩る間接照明。" },
  { type: "plant", name: "モンステラ観葉植物", price: 12000, desc: "部屋に自然な彩りを添えるグリーン。" },
  { type: "desk", name: "ゲーミング＆作業デスク", price: 48000, desc: "モニター付きのスタイリッシュなデスク。" },
  { type: "table", name: "ガラスローテーブル", price: 24000, desc: "透明感のあるモダンテーブル。" },
];

export const APPAREL_CATALOG = [
  { id: "style_street", kind: "topColor", value: "#ef4444", name: "クリムゾン・ストリートジャケット", price: 9800 },
  { id: "style_cyber", kind: "topColor", value: "#06b6d4", name: "ネオンシアン・テックパーカー", price: 12800 },
  { id: "style_noir", kind: "topColor", value: "#18181b", name: "ノワール・ロングコート風", price: 15800 },
  { id: "style_pastel", kind: "topColor", value: "#f472b6", name: "パステルピンク・カーディガン", price: 11200 },
  { id: "hair_short", kind: "hairStyle", value: "short", name: "カット：爽やかショート", price: 4500 },
  { id: "hair_medium", kind: "hairStyle", value: "medium", name: "カット：ナチュラルミディアム", price: 4500 },
  { id: "hair_long", kind: "hairStyle", value: "long", name: "カット：さらさらロング", price: 5500 },
  { id: "hair_silver", kind: "hairColor", value: "#cbd5e1", name: "ヘアカラー：アッシュシルバー", price: 6800 },
  { id: "hair_pink", kind: "hairColor", value: "#f9a8d4", name: "ヘアカラー：サクラピンク", price: 6800 },
  { id: "hair_blue", kind: "hairColor", value: "#38bdf8", name: "ヘアカラー：ナイトブルー", price: 6800 },
];

export const PROPERTY_CATALOG = [
  { id: "prop_vending_net", name: "駅前自販機オーナー権", price: 120000, incomePerMin: 280, desc: "駅前エリアの自販機売上から安定収益。" },
  { id: "prop_cafe_share", name: "CAFÉ LUMINA 共同オーナー", price: 380000, incomePerMin: 960, desc: "人気カフェの売上配当が毎分積み上がる。" },
  { id: "prop_parking", name: "大通りコインパーキング", price: 720000, incomePerMin: 1950, desc: "24時間稼働する都市型パーキング経営。" },
  { id: "prop_tower_floor", name: "駅前ネオンビル 1フロア所有", price: 1850000, incomePerMin: 5400, desc: "テナント家賃で不労所得ライフを実現。" },
];

export const STOCK_LIST = [
  { code: "CRN", name: "コロン都市開発", base: 1450, vol: 0.045 },
  { code: "NEO", name: "ネオモーターズ", base: 3200, vol: 0.075 },
  { code: "LMN", name: "ルミナ・フーズ", base: 920, vol: 0.035 },
  { code: "CYB", name: "サイバーAI技研", base: 5400, vol: 0.11 },
];

export function findMasterItem(itemId) {
  for (const list of Object.values(SHOP_ITEMS)) {
    const found = list.find((i) => i.id === itemId);
    if (found) return found;
  }
  return null;
}

// ==========================================
// リアルタイム風 株価マーケットエンジン
// ==========================================
export class StockMarket {
  constructor() {
    this.prices = {};
    this.history = {};
    for (const s of STOCK_LIST) {
      this.prices[s.code] = s.base;
      this.history[s.code] = Array.from({ length: 18 }, () => s.base);
    }
    this.tickTimer = 0;
  }

  update(dt) {
    this.tickTimer += dt;
    if (this.tickTimer < 4.0) return false;
    this.tickTimer = 0;
    for (const s of STOCK_LIST) {
      const cur = this.prices[s.code];
      const drift = (s.base - cur) * 0.03;
      const shock = (Math.random() - 0.495) * s.base * s.vol;
      const next = Math.max(Math.round(s.base * 0.4), Math.round(cur + drift + shock));
      this.prices[s.code] = next;
      const hist = this.history[s.code];
      hist.push(next);
      if (hist.length > 22) hist.shift();
    }
    return true;
  }
}

// ==========================================
// フィールドミッション型ジョブ（フード配達・タクシー送迎）
// ==========================================
export class FieldJobManager {
  constructor(city, sound) {
    this.city = city;
    this.sound = sound;
    this.activeJob = null; // { type: 'delivery'|'taxi', targetSpot, reward, title }
  }

  startDelivery(rank = 1, payMultiplier = 1) {
    const candidates = CITY_SPOTS.filter((s) => s.id !== "delivery");
    const target = candidates[Math.floor(Math.random() * candidates.length)];
    const reward = Math.round((1100 + rank * 240) * payMultiplier);
    this.activeJob = {
      type: "delivery",
      targetSpot: target,
      reward,
      title: `配達先：${target.name}`,
    };
    this.city.setDestinationBeacon(target, "#fb923c");
    this.sound.playClick();
    return this.activeJob;
  }

  startTaxi(rank = 1, payMultiplier = 1, vehicleBonus = 1) {
    const candidates = CITY_SPOTS.filter((s) => s.id !== "taxi");
    const target = candidates[Math.floor(Math.random() * candidates.length)];
    const reward = Math.round((1650 + rank * 320) * vehicleBonus * payMultiplier);
    this.activeJob = {
      type: "taxi",
      targetSpot: target,
      reward,
      title: `送迎先：${target.name}`,
    };
    this.city.setDestinationBeacon(target, "#facc15");
    this.sound.playClick();
    return this.activeJob;
  }

  cancel() {
    this.activeJob = null;
    this.city.setDestinationBeacon(null);
  }

  checkArrival(pos) {
    if (!this.activeJob) return null;
    const t = this.activeJob.targetSpot;
    const dist = Math.hypot(pos.x - t.x, pos.z - t.z);
    if (dist < 6.2) {
      const finished = this.activeJob;
      this.activeJob = null;
      this.city.setDestinationBeacon(null);
      this.sound.playCash();
      return finished;
    }
    return null;
  }

  getDistance(pos) {
    if (!this.activeJob) return 0;
    const t = this.activeJob.targetSpot;
    return Math.round(Math.hypot(pos.x - t.x, pos.z - t.z));
  }
}

export function calcPendingPropertyIncome(userData) {
  const props = userData?.state?.properties || [];
  if (!props.length) return { total: 0, perMin: 0, minutes: 0 };
  const perMin = props.reduce((sum, id) => {
    const p = PROPERTY_CATALOG.find((x) => x.id === id);
    return sum + (p ? p.incomePerMin : 0);
  }, 0);
  const last = userData.state.lastIncomeAt || Date.now();
  const minutes = Math.min(240, Math.floor((Date.now() - last) / 60000));
  return { total: minutes * perMin, perMin, minutes };
}
