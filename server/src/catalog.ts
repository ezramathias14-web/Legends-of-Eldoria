// Katalog dunia Legends of Eldoria — konten orisinal, murni data.
// Diimpor server (validasi & mesin aturan) dan client (tampilan).
// Tidak ada impor khusus server di berkas ini.

export type AttrKey = "str" | "dex" | "con" | "int" | "wis" | "cha";
export const ATTR_KEYS: AttrKey[] = ["str", "dex", "con", "int", "wis", "cha"];
export const ATTR_LABEL: Record<AttrKey, string> = {
  str: "Kekuatan (STR)",
  dex: "Ketangkasan (DEX)",
  con: "Daya Tahan (CON)",
  int: "Kecerdasan (INT)",
  wis: "Kebijaksanaan (WIS)",
  cha: "Karisma (CHA)",
};
export type Attrs = Record<AttrKey, number>;
export const attrMod = (v: number) => Math.floor((v - 10) / 2);
export const profBonus = (level: number) => 2 + Math.floor((Math.min(20, Math.max(1, level)) - 1) / 4);
export const XP_THRESHOLDS = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000,
  120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000,
];
export function levelForXp(xp: number): number {
  let lvl = 1;
  for (let i = 0; i < XP_THRESHOLDS.length; i++) {
    if (xp >= (XP_THRESHOLDS[i] ?? 0)) lvl = i + 1;
  }
  return Math.min(20, lvl);
}
export const DC_LABEL: Record<number, string> = {
  5: "Sangat mudah",
  10: "Mudah",
  15: "Sedang",
  20: "Sulit",
  25: "Sangat sulit",
  30: "Legendaris",
};
// Point-buy: nilai dasar 8–15, total 27 poin.
export const POINT_COST: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const POINT_BUDGET = 27;

export interface Race {
  id: string; name: string; symbol: string; desc: string; trait: string;
  bonus: Partial<Attrs>;
}
export const RACES: Race[] = [
  { id: "human", name: "Manusia", symbol: "♟", desc: "Serbabisa dan ambisius. Kerajaan Valoria dibangun oleh tangan manusia yang tidak pernah puas.", trait: "Semangat Valoria: +1 pada semua lemparan penyelamatan.", bonus: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 } },
  { id: "elf", name: "Elf", symbol: "♜", desc: "Bangsa hutan Sylvandor yang berumur panjang, anggun, dan waspada terhadap dunia luar.", trait: "Penglihatan Gelap & Indra Tajam: keunggulan pada pemeriksaan Persepsi (WIS).", bonus: { dex: 2, wis: 1 } },
  { id: "darkelf", name: "Dark Elf", symbol: "♞", desc: "Keturunan elf yang diasingkan ke bawah tanah. Mereka bertahan hidup dengan kecerdikan dan sihir bayangan.", trait: "Sihir Bayangan: keunggulan saat bersembunyi di kegelapan.", bonus: { dex: 2, cha: 1 } },
  { id: "dwarf", name: "Dwarf", symbol: "♝", desc: "Penempa dan penambang Pegunungan Drakmor. Keras kepala, setia, dan tidak pernah melupakan utang.", trait: "Darah Batu: ketahanan terhadap racun, +1 HP tiap level.", bonus: { con: 2, str: 1 } },
  { id: "orc", name: "Orc", symbol: "♟", desc: "Pejuang tangguh dari dataran Ashkar. Kehormatan klan di atas segalanya.", trait: "Daya Tahan Brutal: sekali per istirahat panjang, HP tidak turun di bawah 1.", bonus: { str: 2, con: 1 } },
  { id: "halfling", name: "Halfling", symbol: "♜", desc: "Kecil, lincah, dan beruntung. Banyak halfling menjadi pengembara dan pencuri ulung di Noctis.", trait: "Keberuntungan: lempar ulang hasil 1 alami pada d20 (sekali per tindakan).", bonus: { dex: 2, cha: 1 } },
  { id: "dragonborn", name: "Dragonborn", symbol: "♞", desc: "Keturunan naga kuno Drakmor. Napas elemental mengalir dalam darah mereka.", trait: "Napas Naga: serangan napas elemental dalam pertarungan (skill ras).", bonus: { str: 2, cha: 1 } },
];

export interface Skill {
  id: string; name: string; level: number; desc: string;
  kind: "damage" | "heal" | "buff" | "control";
  dice?: number; diceCount?: number; attr?: AttrKey;
  resource: "slot" | "cooldown" | "none"; cooldown?: number; target: string;
}
export interface CharClass {
  id: string; name: string; symbol: string; desc: string; hitDie: number;
  primary: AttrKey; saves: AttrKey[]; caster: boolean;
  startingItems: string[]; skills: Skill[];
}
const sk = (id: string, name: string, level: number, desc: string, kind: Skill["kind"], dice: number, diceCount: number, attr: AttrKey, resource: Skill["resource"], target: string): Skill =>
  ({ id, name, level, desc, kind, dice, diceCount, attr, resource, target, cooldown: resource === "cooldown" ? 3 : undefined });

export const CLASSES: CharClass[] = [
  { id: "warrior", name: "Warrior", symbol: "⚔", desc: "Ahli senjata dan perisai. Berdiri di garis depan agar yang lain tetap hidup.", hitDie: 10, primary: "str", saves: ["str", "con"], caster: false,
    startingItems: ["pedang-panjang", "perisai-kayu", "zirah-kulit", "ramuan-penyembuh"],
    skills: [
      sk("tebasan-kuat", "Tebasan Kuat", 1, "Tebasan penuh tenaga yang mengorbankan ketepatan demi kerusakan besar.", "damage", 10, 1, "str", "cooldown", "Satu musuh"),
      sk("napas-kedua", "Napas Kedua", 3, "Memulihkan HP dengan tekad baja di tengah pertarungan.", "heal", 10, 1, "con", "cooldown", "Diri sendiri"),
      sk("serangan-beruntun", "Serangan Beruntun", 6, "Dua tebasan cepat berturut-turut pada satu musuh.", "damage", 8, 2, "str", "cooldown", "Satu musuh"),
      sk("amukan-perang", "Amukan Perang", 10, "Amukan yang mengguncang medan: kerusakan besar dan musuh gentar.", "damage", 12, 2, "str", "cooldown", "Satu musuh"),
    ] },
  { id: "mage", name: "Mage", symbol: "✦", desc: "Pengkaji sihir arkana. Rapuh di dekat, mematikan dari jauh.", hitDie: 6, primary: "int", saves: ["int", "wis"], caster: true,
    startingItems: ["tongkat-arkana", "jubah-penyihir", "gulungan-api", "ramuan-penyembuh"],
    skills: [
      sk("peluru-sihir", "Peluru Sihir", 1, "Tiga peluru cahaya yang selalu mengenai sasaran.", "damage", 4, 3, "int", "slot", "Satu musuh"),
      sk("bola-api", "Bola Api", 3, "Ledakan api yang membakar satu musuh dan sekitarnya.", "damage", 6, 3, "int", "slot", "Satu musuh"),
      sk("perisai-arkana", "Perisai Arkana", 6, "Selubung sihir yang memulihkan dan melindungi diri.", "heal", 8, 2, "int", "slot", "Diri sendiri"),
      sk("badai-meteor", "Badai Meteor", 10, "Hujan meteor dari langit Celestia.", "damage", 6, 6, "int", "slot", "Satu musuh"),
    ] },
  { id: "rogue", name: "Rogue", symbol: "🗡", desc: "Bayangan yang bergerak tanpa suara. Satu tusukan tepat lebih berharga dari seribu ayunan.", hitDie: 8, primary: "dex", saves: ["dex", "int"], caster: false,
    startingItems: ["belati-ganda", "zirah-kulit", "peralatan-maling", "ramuan-penyembuh"],
    skills: [
      sk("serangan-menyelinap", "Serangan Menyelinap", 1, "Tusukan ke titik lemah saat musuh lengah.", "damage", 6, 2, "dex", "cooldown", "Satu musuh"),
      sk("menghilang", "Menghilang", 3, "Melebur ke bayangan; serangan berikutnya berkeunggulan.", "buff", 0, 0, "dex", "cooldown", "Diri sendiri"),
      sk("racun-bayangan", "Racun Bayangan", 6, "Belati berlapis racun Noctis yang melumpuhkan.", "control", 6, 2, "dex", "cooldown", "Satu musuh"),
      sk("tarian-seribu-belati", "Tarian Seribu Belati", 10, "Badai belati yang tak terhindarkan.", "damage", 6, 5, "dex", "cooldown", "Satu musuh"),
    ] },
  { id: "paladin", name: "Paladin", symbol: "✚", desc: "Ksatria suci yang terikat sumpah. Cahaya dan baja dalam satu tangan.", hitDie: 10, primary: "str", saves: ["wis", "cha"], caster: true,
    startingItems: ["pedang-panjang", "perisai-baja", "zirah-rantai", "simbol-suci"],
    skills: [
      sk("pukulan-suci", "Pukulan Suci", 1, "Senjata diselimuti cahaya ilahi.", "damage", 8, 2, "cha", "slot", "Satu musuh"),
      sk("tangan-penyembuh", "Tangan Penyembuh", 3, "Sentuhan suci yang menutup luka.", "heal", 8, 2, "cha", "slot", "Diri sendiri"),
      sk("aura-keberanian", "Aura Keberanian", 6, "Cahaya yang memulihkan dan mengusir ketakutan.", "heal", 8, 3, "cha", "slot", "Diri sendiri"),
      sk("penghakiman-celestia", "Penghakiman Celestia", 10, "Pilar cahaya menghakimi satu musuh.", "damage", 10, 4, "cha", "slot", "Satu musuh"),
    ] },
  { id: "ranger", name: "Ranger", symbol: "🏹", desc: "Pemburu dan penjelajah rimba. Tidak ada jejak yang luput dari matanya.", hitDie: 10, primary: "dex", saves: ["str", "dex"], caster: false,
    startingItems: ["busur-panjang", "zirah-kulit", "perangkap-besi", "ramuan-penyembuh"],
    skills: [
      sk("tembakan-tepat", "Tembakan Tepat", 1, "Anak panah ke celah zirah musuh.", "damage", 8, 2, "dex", "cooldown", "Satu musuh"),
      sk("jebakan-rimba", "Jebakan Rimba", 3, "Jebakan tersembunyi yang melumpuhkan musuh.", "control", 6, 2, "dex", "cooldown", "Satu musuh"),
      sk("hujan-panah", "Hujan Panah", 6, "Rentetan panah menutupi langit.", "damage", 8, 3, "dex", "cooldown", "Satu musuh"),
      sk("mata-elang", "Mata Elang", 10, "Tembakan mustahil yang selalu menemukan jantung.", "damage", 10, 4, "dex", "cooldown", "Satu musuh"),
    ] },
  { id: "cleric", name: "Cleric", symbol: "☀", desc: "Pelayan dewa-dewa Celestia. Penyembuh, pelindung, dan pengusir kegelapan.", hitDie: 8, primary: "wis", saves: ["wis", "cha"], caster: true,
    startingItems: ["gada-perang", "perisai-kayu", "zirah-rantai", "simbol-suci"],
    skills: [
      sk("api-suci", "Api Suci", 1, "Api suci membakar musuh dari dalam.", "damage", 8, 1, "wis", "slot", "Satu musuh"),
      sk("sembuh-luka", "Sembuh Luka", 3, "Doa penyembuhan yang kuat.", "heal", 8, 2, "wis", "slot", "Diri sendiri"),
      sk("penjaga-roh", "Penjaga Roh", 6, "Roh penjaga mengelilingi dan memulihkanmu.", "heal", 8, 3, "wis", "slot", "Diri sendiri"),
      sk("murka-dewa", "Murka Dewa", 10, "Petir Celestia menyambar musuh.", "damage", 10, 4, "wis", "slot", "Satu musuh"),
    ] },
  { id: "bard", name: "Bard", symbol: "♪", desc: "Pencerita dan pemusik keliling. Kata-katanya bisa membuka pintu yang terkunci rapat.", hitDie: 8, primary: "cha", saves: ["dex", "cha"], caster: true,
    startingItems: ["rapier", "zirah-kulit", "kecapi-kayu", "ramuan-penyembuh"],
    skills: [
      sk("ejekan-mematikan", "Ejekan Mematikan", 1, "Kata-kata yang melukai lebih dalam dari pedang.", "damage", 6, 2, "cha", "slot", "Satu musuh"),
      sk("lagu-penyembuh", "Lagu Penyembuh", 3, "Melodi kuno yang menutup luka.", "heal", 8, 2, "cha", "slot", "Diri sendiri"),
      sk("pesona-panggung", "Pesona Panggung", 6, "Pesona yang membuat musuh terpaku.", "control", 6, 2, "cha", "slot", "Satu musuh"),
      sk("simfoni-legenda", "Simfoni Legenda", 10, "Simfoni yang mengguncang jiwa musuh.", "damage", 8, 5, "cha", "slot", "Satu musuh"),
    ] },
  { id: "warlock", name: "Warlock", symbol: "☾", desc: "Terikat perjanjian dengan entitas Abyss. Kekuatan besar, harga yang belum tentu sanggup dibayar.", hitDie: 8, primary: "cha", saves: ["wis", "cha"], caster: true,
    startingItems: ["tongkat-arkana", "jubah-penyihir", "belati-ritual", "ramuan-penyembuh"],
    skills: [
      sk("ledakan-eldritch", "Ledakan Eldritch", 1, "Sinar energi Abyss yang menghantam musuh.", "damage", 10, 1, "cha", "slot", "Satu musuh"),
      sk("kutukan-abyss", "Kutukan Abyss", 3, "Kutukan yang menggerogoti musuh.", "control", 8, 2, "cha", "slot", "Satu musuh"),
      sk("drain-jiwa", "Serap Jiwa", 6, "Menyerap kehidupan musuh untuk menyembuhkan diri.", "heal", 8, 3, "cha", "slot", "Diri sendiri"),
      sk("panggilan-kegelapan", "Panggilan Kegelapan", 10, "Membuka celah Abyss sesaat.", "damage", 10, 4, "cha", "slot", "Satu musuh"),
    ] },
];

export interface Background { id: string; name: string; desc: string; gold: number; item: string; prof: string }
export const BACKGROUNDS: Background[] = [
  { id: "bangsawan", name: "Bangsawan", desc: "Lahir di keluarga berpengaruh. Pintu istana terbuka, tetapi musuh politik mengintai.", gold: 120, item: "cincin-bangsawan", prof: "Persuasi & Sejarah" },
  { id: "prajurit", name: "Prajurit", desc: "Pernah mengabdi di pasukan kerajaan. Disiplin dan bekas luka adalah bahasamu.", gold: 60, item: "lencana-prajurit", prof: "Atletik & Intimidasi" },
  { id: "penjahat", name: "Penjahat", desc: "Masa lalu kelam di lorong Noctis. Kau tahu cara bertahan hidup dengan cara apa pun.", gold: 50, item: "peralatan-maling", prof: "Tipu Daya & Sembunyi" },
  { id: "pengembara", name: "Pengembara", desc: "Tidak punya rumah selain jalanan. Eldoria adalah halaman belakangmu.", gold: 40, item: "peta-kuno", prof: "Bertahan Hidup & Persepsi" },
  { id: "petualang", name: "Petualang", desc: "Pemburu harta dan cerita. Dungeon adalah rumah keduamu.", gold: 70, item: "tali-petualang", prof: "Akrobatik & Investigasi" },
  { id: "cendekiawan", name: "Cendekiawan", desc: "Bertahun-tahun di perpustakaan. Ramalan yang terlupakan bukan sekadar dongeng bagimu.", gold: 55, item: "kitab-ramalan", prof: "Arkana & Sejarah" },
];

// ---------- Item & ekonomi ----------
export type Rarity = "Common" | "Uncommon" | "Rare" | "Epic" | "Legendary" | "Mythic";
export interface Item {
  id: string; name: string; cat: string; rarity: Rarity; price: number; desc: string;
  slot?: "weapon" | "armor" | "shield" | "accessory";
  dmgDice?: number; dmgCount?: number; dmgAttr?: AttrKey; acBonus?: number; healDice?: number; healCount?: number;
}
const it = (id: string, name: string, cat: string, rarity: Rarity, price: number, desc: string, extra: Partial<Item> = {}): Item =>
  ({ id, name, cat, rarity, price, desc, ...extra });
export const ITEMS: Item[] = [
  it("pedang-panjang", "Pedang Panjang", "Weapons", "Common", 60, "Pedang baja seimbang, senjata andalan prajurit Valoria.", { slot: "weapon", dmgDice: 8, dmgCount: 1, dmgAttr: "str" }),
  it("pedang-besar", "Pedang Besar Drakmor", "Weapons", "Uncommon", 220, "Bilah lebar tempaan dwarf, berat tetapi menghancurkan.", { slot: "weapon", dmgDice: 12, dmgCount: 1, dmgAttr: "str" }),
  it("kapak-perang", "Kapak Perang", "Weapons", "Common", 55, "Kapak orc dengan mata lebar.", { slot: "weapon", dmgDice: 8, dmgCount: 1, dmgAttr: "str" }),
  it("busur-panjang", "Busur Panjang", "Weapons", "Common", 70, "Busur kayu Sylvandor, jangkauan jauh dan akurat.", { slot: "weapon", dmgDice: 8, dmgCount: 1, dmgAttr: "dex" }),
  it("busur-elf", "Busur Bulan Sylvandor", "Weapons", "Rare", 650, "Busur elf yang bernyanyi saat anak panah dilepas.", { slot: "weapon", dmgDice: 8, dmgCount: 2, dmgAttr: "dex" }),
  it("belati-ganda", "Belati Ganda", "Weapons", "Common", 45, "Sepasang belati ringan untuk serangan cepat.", { slot: "weapon", dmgDice: 6, dmgCount: 1, dmgAttr: "dex" }),
  it("belati-ritual", "Belati Ritual", "Weapons", "Uncommon", 180, "Belati obsidian Abyss yang haus darah.", { slot: "weapon", dmgDice: 6, dmgCount: 2, dmgAttr: "dex" }),
  it("rapier", "Rapier Duelis", "Weapons", "Common", 65, "Pedang ramping untuk duel elegan.", { slot: "weapon", dmgDice: 8, dmgCount: 1, dmgAttr: "dex" }),
  it("tongkat-arkana", "Tongkat Arkana", "Weapons", "Common", 50, "Tongkat kayu dengan kristal fokus sihir.", { slot: "weapon", dmgDice: 6, dmgCount: 1, dmgAttr: "int" }),
  it("tongkat-bintang", "Tongkat Bintang Celestia", "Weapons", "Epic", 2400, "Tongkat yang menangkap cahaya bintang jatuh.", { slot: "weapon", dmgDice: 10, dmgCount: 2, dmgAttr: "int" }),
  it("gada-perang", "Gada Perang", "Weapons", "Common", 45, "Gada baja berflensa, favorit para cleric.", { slot: "weapon", dmgDice: 8, dmgCount: 1, dmgAttr: "str" }),
  it("pedang-segel", "Pedang Segel Ketujuh", "Weapons", "Legendary", 9000, "Bilah yang ditempa untuk menjaga segel terakhir Eldoria.", { slot: "weapon", dmgDice: 10, dmgCount: 2, dmgAttr: "str" }),
  it("zirah-kulit", "Zirah Kulit", "Armor", "Common", 45, "Zirah kulit lentur, tidak menghambat gerakan.", { slot: "armor", acBonus: 1 }),
  it("jubah-penyihir", "Jubah Penyihir", "Armor", "Common", 40, "Jubah berlapis rune perlindungan ringan.", { slot: "armor", acBonus: 1 }),
  it("zirah-rantai", "Zirah Rantai", "Armor", "Uncommon", 200, "Rantai baja rapat, perlindungan prajurit berpengalaman.", { slot: "armor", acBonus: 3 }),
  it("zirah-plat", "Zirah Plat Valoria", "Armor", "Rare", 900, "Plat baja penuh lambang kerajaan.", { slot: "armor", acBonus: 5 }),
  it("zirah-naga", "Zirah Sisik Naga", "Armor", "Epic", 3200, "Sisik naga Drakmor yang menolak api dan baja.", { slot: "armor", acBonus: 6 }),
  it("perisai-kayu", "Perisai Kayu", "Shields", "Common", 30, "Perisai kayu berlapis kulit.", { slot: "shield", acBonus: 2 }),
  it("perisai-baja", "Perisai Baja", "Shields", "Uncommon", 120, "Perisai baja dengan lambang matahari.", { slot: "shield", acBonus: 3 }),
  it("ramuan-penyembuh", "Ramuan Penyembuh", "Potions", "Common", 50, "Ramuan merah yang menutup luka. Memulihkan 2d4+2 HP.", { healDice: 4, healCount: 2 }),
  it("ramuan-penyembuh-besar", "Ramuan Penyembuh Besar", "Potions", "Uncommon", 150, "Versi pekat ramuan penyembuh. Memulihkan 4d4+4 HP.", { healDice: 4, healCount: 4 }),
  it("ramuan-kekuatan", "Ramuan Kekuatan Raksasa", "Potions", "Rare", 400, "Otot mengembang sesaat; serangan berikutnya menghancurkan.", { healDice: 4, healCount: 1 }),
  it("gulungan-api", "Gulungan Bola Api", "Scrolls", "Uncommon", 200, "Gulungan sihir sekali pakai: bola api 3d6.", { dmgDice: 6, dmgCount: 3, dmgAttr: "int" }),
  it("gulungan-petir", "Gulungan Petir", "Scrolls", "Rare", 500, "Gulungan sihir sekali pakai: petir 4d6.", { dmgDice: 6, dmgCount: 4, dmgAttr: "int" }),
  it("cincin-bangsawan", "Cincin Bangsawan", "Accessories", "Uncommon", 250, "Cincin meterai keluarga bangsawan Valoria.", { slot: "accessory", acBonus: 1 }),
  it("kalung-bulan", "Kalung Bulan Sylvandor", "Accessories", "Rare", 800, "Liontin bulan yang menenangkan pikiran.", { slot: "accessory", acBonus: 1 }),
  it("jimat-abyss", "Jimat Abyss", "Accessories", "Epic", 2600, "Jimat hitam yang berbisik di malam hari.", { slot: "accessory", acBonus: 2 }),
  it("mahkota-celestia", "Mahkota Celestia", "Artifacts", "Mythic", 20000, "Mahkota para dewa yang jatuh ke dunia fana.", { slot: "accessory", acBonus: 3 }),
  it("peralatan-maling", "Peralatan Maling", "Accessories", "Common", 35, "Set kunci palsu dan kawat pembuka gembok."),
  it("simbol-suci", "Simbol Suci", "Accessories", "Common", 25, "Simbol matahari Celestia untuk fokus doa."),
  it("kecapi-kayu", "Kecapi Kayu", "Accessories", "Common", 30, "Kecapi tua dengan suara yang jernih."),
  it("lencana-prajurit", "Lencana Prajurit", "Quest Items", "Common", 10, "Lencana dinas pasukan Valoria."),
  it("peta-kuno", "Peta Kuno Eldoria", "Quest Items", "Uncommon", 90, "Peta kulit yang menandai tujuh segel."),
  it("tali-petualang", "Tali Petualang", "Accessories", "Common", 15, "Tali rami 15 meter dan kait besi."),
  it("kitab-ramalan", "Kitab Ramalan Terlupakan", "Quest Items", "Rare", 600, "Kitab yang menuliskan ramalan tujuh segel."),
  it("perangkap-besi", "Perangkap Besi", "Accessories", "Common", 25, "Perangkap rahang besi untuk buruan."),
  it("herbal-elf", "Herbal Sylvandor", "Potions", "Common", 20, "Daun obat hutan elf, bahan alkimia."),
  it("bijih-mithril", "Bijih Mithril", "Artifacts", "Rare", 350, "Bijih langka Drakmor, bahan tempa legendaris."),
  it("kristal-abyss", "Kristal Abyss", "Artifacts", "Epic", 1200, "Kristal hitam yang menyerap cahaya."),
  it("fragmen-segel", "Fragmen Segel", "Quest Items", "Legendary", 5000, "Pecahan segel kuno yang berdenyut pelan."),
];
export const itemById = (id: string) => ITEMS.find((i) => i.id === id);

export interface Recipe { id: string; name: string; result: string; ingredients: { itemId: string; qty: number }[]; gold: number; station: "blacksmith" | "alchemy"; desc: string }
export const RECIPES: Recipe[] = [
  { id: "tempa-pedang-besar", name: "Tempa Pedang Besar Drakmor", result: "pedang-besar", ingredients: [{ itemId: "bijih-mithril", qty: 1 }], gold: 80, station: "blacksmith", desc: "Menempa bijih mithril menjadi bilah besar." },
  { id: "tempa-zirah-rantai", name: "Tempa Zirah Rantai", result: "zirah-rantai", ingredients: [{ itemId: "bijih-mithril", qty: 1 }], gold: 60, station: "blacksmith", desc: "Rantai baja rapat dari bijih pilihan." },
  { id: "racik-ramuan", name: "Racik Ramuan Penyembuh", result: "ramuan-penyembuh", ingredients: [{ itemId: "herbal-elf", qty: 2 }], gold: 10, station: "alchemy", desc: "Menyuling herbal Sylvandor menjadi ramuan." },
  { id: "racik-ramuan-besar", name: "Racik Ramuan Penyembuh Besar", result: "ramuan-penyembuh-besar", ingredients: [{ itemId: "herbal-elf", qty: 3 }, { itemId: "kristal-abyss", qty: 1 }], gold: 40, station: "alchemy", desc: "Ramuan pekat dengan serpihan kristal." },
  { id: "racik-gulungan", name: "Tulis Gulungan Bola Api", result: "gulungan-api", ingredients: [{ itemId: "herbal-elf", qty: 1 }], gold: 70, station: "alchemy", desc: "Menulis rune api di perkamen khusus." },
];

// ---------- Dunia: 7 wilayah ----------
export interface Loc {
  id: string; name: string; type: "desa" | "kota" | "alam" | "dungeon";
  desc: string; symbol: string; shop?: boolean; blacksmith?: boolean; alchemy?: boolean;
  npcs: string[]; monsters: string[]; secret: string;
}
export interface Region { id: string; name: string; symbol: string; desc: string; color: string; locations: Loc[] }
export const REGIONS: Region[] = [
  { id: "valoria", name: "Valoria", symbol: "♜", color: "#c9a227", desc: "Kerajaan manusia yang megah, kini goyah oleh serangan misterius dan segel yang melemah.", locations: [
    { id: "ashenfall", name: "Desa Ashenfall", type: "desa", symbol: "⌂", shop: true, alchemy: true, npcs: ["kael", "mira", "lyra"], monsters: ["serigala-bayangan"], desc: "Desa kecil yang baru diserang makhluk misterius. Asap masih mengepul dari rumah-rumah, penduduk hilang, dan simbol kuno terukir di gerbang desa.", secret: "Di bawah sumur desa ada ruang tua berisi fragmen segel kecil." },
    { id: "hutan-valoria", name: "Hutan Valoria", type: "alam", symbol: "♣", npcs: [], monsters: ["serigala-bayangan", "bandit"], desc: "Hutan pinus lebat tempat jejak makhluk penyerang Ashenfall menghilang.", secret: "Pohon tertua menyimpan ukiran nama para penjaga segel pertama." },
    { id: "kota-valoria", name: "Kota Valoria", type: "kota", symbol: "♜", shop: true, blacksmith: true, npcs: ["kapten-sera", "pedagang-rudi"], monsters: ["bandit"], desc: "Ibu kota kerajaan dengan menara putih dan pasar yang ramai, tetapi ketakutan menyebar di jalanannya.", secret: "Di arsip istana tersimpan peta segel yang tidak pernah dibuka sejak 300 tahun." },
    { id: "menara-segel-valoria", name: "Menara Segel Valoria", type: "dungeon", symbol: "♞", npcs: [], monsters: ["penjaga-segel", "kerangka"], desc: "Menara batu tempat segel pertama dijaga. Pintunya terbuka sendiri malam serangan Ashenfall.", secret: "Di puncak menara, cermin kuno memperlihatkan wajah pengkhianat." },
  ] },
  { id: "sylvandor", name: "Sylvandor", symbol: "♣", color: "#7fae5a", desc: "Hutan abadi para elf. Pohon-pohonnya berbisik dengan suara leluhur.", locations: [
    { id: "kota-sylvandor", name: "Kota Sylvandor", type: "kota", symbol: "♜", shop: true, alchemy: true, npcs: ["elder-thalor", "penjaga-nyra"], monsters: [], desc: "Kota elf yang dibangun di antara dahan pohon raksasa, diterangi kunang-kunang sihir.", secret: "Dewan Elf menyembunyikan bahwa segel kedua sudah retak sejak lama." },
    { id: "hutan-bisik", name: "Hutan Berbisik", type: "alam", symbol: "♣", npcs: [], monsters: ["treant-rusak", "serigala-bayangan"], desc: "Bagian hutan tempat suara-suara tanpa wujud memanggil nama pengembara.", secret: "Sebuah mata air memperlihatkan ingatan yang bukan milikmu." },
    { id: "akar-dunia", name: "Akar Dunia", type: "dungeon", symbol: "♞", npcs: [], monsters: ["treant-rusak", "penjaga-segel"], desc: "Gua akar raksasa tempat segel kedua berdenyut seperti jantung.", secret: "Akar Dunia terhubung ke semua segel; menyakitinya menyakiti Eldoria." },
  ] },
  { id: "drakmor", name: "Drakmor", symbol: "▲", color: "#b06a3b", desc: "Pegunungan naga dan bangsa dwarf. Api tempa tidak pernah padam di sini.", locations: [
    { id: "kota-drakmor", name: "Kota Drakmor", type: "kota", symbol: "♜", shop: true, blacksmith: true, npcs: ["borin", "sigrun"], monsters: [], desc: "Kota dwarf yang diukir di dalam gunung, penuh bengkel tempa dan aula bir.", secret: "Borin tahu cara menempa ulang fragmen segel, tetapi menuntut harga yang aneh." },
    { id: "tambang-terbakar", name: "Tambang Terbakar", type: "dungeon", symbol: "♞", npcs: [], monsters: ["goblin", "elemental-api"], desc: "Tambang mithril yang terbakar dari dalam oleh sesuatu yang bukan api biasa.", secret: "Di kedalaman tambang ada telur naga yang belum menetas." },
    { id: "sarang-vexhara", name: "Sarang Vexhara", type: "dungeon", symbol: "♞", npcs: [], monsters: ["vexhara"], desc: "Puncak tertinggi Drakmor, sarang naga muda Vexhara penjaga segel ketiga.", secret: "Vexhara tidak menjaga segel dari pencuri — ia menjaga segel dari tuannya sendiri." },
  ] },
  { id: "ashkar", name: "Ashkar", symbol: "☀", color: "#d9a441", desc: "Gurun reruntuhan kuno dan klan orc. Matahari di sini menghakimi yang lemah.", locations: [
    { id: "oasis-ashkar", name: "Oasis Ashkar", type: "desa", symbol: "⌂", shop: true, alchemy: true, npcs: ["zahra", "ghor"], monsters: ["kalajengking-raksasa"], desc: "Desa oasis tempat karavan beristirahat dan klan orc berdagang.", secret: "Sumur oasis terhubung ke sungai bawah tanah menuju reruntuhan." },
    { id: "gurun-ashkar", name: "Gurun Ashkar", type: "alam", symbol: "☀", npcs: [], monsters: ["kalajengking-raksasa", "bandit"], desc: "Hamparan pasir tanpa akhir dengan badai yang datang tanpa peringatan.", secret: "Di bawah pasir terkubur kota yang namanya dihapus dari sejarah." },
    { id: "reruntuhan-matahari", name: "Reruntuhan Matahari", type: "dungeon", symbol: "♞", npcs: [], monsters: ["mumi", "firaun-tanpa-nama"], desc: "Kuil matahari kuno tempat segel keempat terkubur bersama firaun tanpa nama.", secret: "Firaun tanpa nama adalah penjaga segel pertama yang mengkhianati sumpahnya." },
  ] },
  { id: "noctis", name: "Noctis", symbol: "☾", color: "#8a7fd6", desc: "Kota bayangan: pembunuh, guild rahasia, dan informasi yang lebih berharga dari emas.", locations: [
    { id: "kota-noctis", name: "Kota Noctis", type: "kota", symbol: "♜", shop: true, alchemy: true, npcs: ["madame-vex", "informan-pip"], monsters: ["pembunuh-bayangan"], desc: "Kota yang tidak pernah benar-benar tidur. Setiap lorong punya harga dan setiap harga punya jebakan.", secret: "Madame Vex tahu siapa yang membayar serangan ke Ashenfall." },
    { id: "guild-bayangan", name: "Guild Bayangan", type: "dungeon", symbol: "♞", npcs: ["madame-vex"], monsters: ["pembunuh-bayangan"], desc: "Markas guild pembunuh dan pencuri, tersembunyi di bawah kota.", secret: "Guild menyimpan daftar nama semua penjaga segel yang masih hidup." },
    { id: "lorong-noctis", name: "Lorong Bawah Noctis", type: "dungeon", symbol: "♞", npcs: [], monsters: ["kerangka", "pembunuh-bayangan"], desc: "Terowongan tua tempat segel kelima disembunyikan dari mata dewa sekalipun.", secret: "Di lorong terdalam, bayanganmu bergerak sendiri." },
  ] },
  { id: "abyss", name: "Abyss", symbol: "✦", color: "#8a2323", desc: "Dunia bawah tanah kegelapan abadi. Sesuatu yang kuno terbangun di kedalamannya.", locations: [
    { id: "gerbang-abyss", name: "Gerbang Abyss", type: "alam", symbol: "✦", npcs: ["kael"], monsters: ["iblis-kecil"], desc: "Celah raksasa di bumi tempat cahaya enggan turun. Tujuh segel dulu menutupnya.", secret: "Kael pernah turun ke Abyss dan kembali dengan sesuatu yang bukan dirinya." },
    { id: "kedalaman-abyss", name: "Kedalaman Abyss", type: "dungeon", symbol: "♞", npcs: [], monsters: ["iblis-kecil", "pengintai-abyss"], desc: "Labirin kegelapan tempat suara-suara menawarkan perjanjian.", secret: "Setiap perjanjian yang ditolak membuatmu lebih kuat; yang diterima membuatmu lebih cepat." },
    { id: "jantung-abyss", name: "Jantung Abyss", type: "dungeon", symbol: "♞", npcs: [], monsters: ["jantung-abyss-boss"], desc: "Ruang terdalam tempat segel keenam berdenyut melawan kegelapan.", secret: "Jantung Abyss bukan monster — ia adalah segel itu sendiri yang telah rusak." },
  ] },
  { id: "celestia", name: "Celestia", symbol: "☀", color: "#e6d3a8", desc: "Dimensi para dewa di atas awan. Manusia tidak diundang ke sini.", locations: [
    { id: "gerbang-celestia", name: "Gerbang Celestia", type: "alam", symbol: "☀", npcs: ["malaikat-sariel"], monsters: [], desc: "Tangga cahaya menuju dimensi para dewa, dijaga malaikat bersayap enam.", secret: "Para dewa takut pada ramalan itu — bukan pada Abyss." },
    { id: "taman-bintang", name: "Taman Bintang", type: "alam", symbol: "✦", npcs: [], monsters: ["penjaga-segel"], desc: "Taman tempat bintang-bintang jatuh beristirahat sebelum padam.", secret: "Satu bintang di sini adalah jiwa penjaga segel pertama." },
    { id: "sidang-dewa", name: "Sidang Para Dewa", type: "kota", symbol: "♜", npcs: ["malaikat-sariel", "dewa-akhir"], monsters: [], desc: "Aula tanpa dinding tempat nasib Eldoria diputuskan. Segel ketujuh berada di sini.", secret: "Segel ketujuh bukan benda — ia adalah pilihan yang harus dibuat seseorang." },
  ] },
];
export const ALL_LOCATIONS: (Loc & { regionId: string; regionName: string })[] =
  REGIONS.flatMap((r) => r.locations.map((l) => ({ ...l, regionId: r.id, regionName: r.name })));
export const locById = (id: string) => ALL_LOCATIONS.find((l) => l.id === id);
export const regionById = (id: string) => REGIONS.find((r) => r.id === id);

// ---------- NPC ----------
export interface Npc {
  id: string; name: string; race: string; role: string; personality: string;
  background: string; motivation: string; locationId: string;
  greeting: string; info: string; secret: string; hp: number; ac: number; atk: number; dmgDice: number;
}
export const NPCS: Npc[] = [
  { id: "kael", name: "Kael, Pria Berjubah", race: "Manusia (?)", role: "Penjaga segel terakhir", personality: "Tenang, misterius, bicara seperlunya", background: "Tidak ada yang tahu asal-usulnya. Ia muncul di Ashenfall tepat sebelum serangan.", motivation: "Menemukan orang yang diramalkan sebelum tujuh segel runtuh.", locationId: "ashenfall", greeting: "Kau kembali. Bagus. Waktu kita tidak banyak.", info: "Tujuh segel menahan Abyss. Serangan ke Ashenfall adalah tanda segel pertama telah retak. Pergilah ke Menara Segel Valoria, lalu ikuti urutan segel: Sylvandor, Drakmor, Ashkar, Noctis, Abyss, dan terakhir Celestia.", secret: "Kael adalah penjaga segel yang gagal 300 tahun lalu dan dikutuk hidup sampai segel dipulihkan.", hp: 45, ac: 14, atk: 6, dmgDice: 8 },
  { id: "mira", name: "Mira, Kepala Desa", race: "Manusia", role: "Kepala Desa Ashenfall", personality: "Tegas tetapi keibuan, tidak mudah panik", background: "Memimpin Ashenfall selama 20 tahun. Suaminya termasuk yang hilang malam serangan.", motivation: "Menemukan penduduk yang hilang dan melindungi yang tersisa.", locationId: "ashenfall", greeting: "Terima kasih sudah tinggal. Desa ini berhutang padamu.", info: "Makhluk penyerang tidak membunuh — mereka membawa pergi penduduk ke arah Hutan Valoria. Jejaknya masih segar.", secret: "Mira menyembunyikan surat lama dari istana yang memperingatkan serangan ini.", hp: 18, ac: 11, atk: 3, dmgDice: 6 },
  { id: "lyra", name: "Lyra", race: "Elf", role: "Pendamping petualangan", personality: "Ceria, setia, sedikit ceroboh", background: "Pemanah muda Sylvandor yang diasingkan karena mempertanyakan dewan elf.", motivation: "Membuktikan dirinya dan melindungi Eldoria.", locationId: "ashenfall", greeting: "Hei! Aku Lyra. Kau tidak akan pergi sendirian menghadapi akhir dunia, kan?", info: "Aku akan menemanimu dalam pertarungan. Dewan Elf menyembunyikan sesuatu tentang segel kedua.", secret: "Lyra adalah keturunan penjaga segel kedua.", hp: 26, ac: 13, atk: 5, dmgDice: 8 },
  { id: "kapten-sera", name: "Kapten Sera", race: "Manusia", role: "Kapten pengawal Valoria", personality: "Disiplin, jujur, lelah oleh politik istana", background: "Naik pangkat dari prajurit biasa. Ia yang menemukan simbol di gerbang Ashenfall pertama kali.", motivation: "Melindungi kerajaan, bahkan dari rajanya sendiri bila perlu.", locationId: "kota-valoria", greeting: "Laporkan. Apa yang kau temukan di Ashenfall?", info: "Istana menyangkal serangan itu terjadi. Seseorang di dalam istana membungkam laporan kami. Menara Segel adalah kunci pertamamu.", secret: "Sera menyimpan bukti pengkhianatan penasihat raja.", hp: 38, ac: 16, atk: 7, dmgDice: 8 },
  { id: "pedagang-rudi", name: "Rudi, Pedagang Keliling", race: "Halfling", role: "Pedagang", personality: "Ramah, licik, selalu tahu harga pasar", background: "Berkeliling tujuh wilayah menjual apa pun yang bisa dijual.", motivation: "Untung besar sebelum dunia berakhir — atau sesudahnya.", locationId: "kota-valoria", greeting: "Ah, pelanggan! Dunia mau berakhir, jadi semua diskon... kecuali untukmu, harga spesial!", info: "Harga ramuan naik di mana-mana. Orang-orang bersiap perang. Kalau mau murah, racik sendiri di tempat alkimia.", secret: "Rudi pernah menjual fragmen segel tanpa tahu apa itu.", hp: 14, ac: 12, atk: 3, dmgDice: 4 },
  { id: "elder-thalor", name: "Elder Thalor", race: "Elf", role: "Ketua Dewan Elf", personality: "Bijaksana, lambat, menyembunyikan ketakutan", background: "Berusia 800 tahun. Ia menyaksikan segel dibuat.", motivation: "Menjaga Sylvandor tetap aman, apa pun harganya.", locationId: "kota-sylvandor", greeting: "Manusia... dan yang lainnya. Hutan sudah membisikkan kedatanganmu.", info: "Akar Dunia sakit. Segel kedua berdenyut tidak teratur. Hanya keturunan penjaga yang bisa menyentuhnya tanpa terbakar.", secret: "Thalor sendiri yang meretakkan segel kedua demi memperpanjang umur hutannya.", hp: 30, ac: 13, atk: 5, dmgDice: 8 },
  { id: "penjaga-nyra", name: "Nyra", race: "Elf", role: "Penjaga hutan", personality: "Pendiam, tajam, tidak percaya orang luar", background: "Menghabiskan 100 tahun menjaga perbatasan Sylvandor.", motivation: "Mengusir korupsi dari hutan.", locationId: "kota-sylvandor", greeting: "Langkahmu berisik. Hutan mendengarmu dari jauh.", info: "Treant yang rusak berkumpul di Hutan Berbisik. Bunuh pemimpinnya dan hutan akan bernapas lagi.", secret: "Nyra mendengar suara ibunya yang sudah mati dari Hutan Berbisik.", hp: 28, ac: 14, atk: 6, dmgDice: 8 },
  { id: "borin", name: "Borin, Pandai Besi", race: "Dwarf", role: "Pandai besi legendaris", personality: "Kasar di luar, hangat di dalam, bangga pada karyanya", background: "Keturunan penempa Pedang Segel Ketujuh.", motivation: "Menempa karya terakhir yang layak dikenang.", locationId: "kota-drakmor", greeting: "Hmph. Tanganmu tidak terlihat seperti tangan penempa. Mau apa?", info: "Tambang terbakar dari dalam. Dan Vexhara, naga muda itu, gelisah sejak segel melemah. Bawa bijih mithril kalau mau senjata sungguhan.", secret: "Borin bisa menempa ulang fragmen segel — dengan harga ingatan terindahmu.", hp: 34, ac: 14, atk: 6, dmgDice: 10 },
  { id: "sigrun", name: "Sigrun", race: "Dwarf", role: "Penjaga tambang", personality: "Berani, blak-blakan, humor gelap", background: "Satu-satunya yang selamat dari kebakaran tambang.", motivation: "Membalas dendam untuk rekan-rekannya.", locationId: "kota-drakmor", greeting: "Kau mau turun ke tambang? Bawa air. Dan keberanian.", info: "Elemental api di tambang bukan alami. Seseorang memanggilnya. Ada bau belerang Abyss di sana.", secret: "Sigrun melihat sosok berjubah di tambang malam kebakaran.", hp: 30, ac: 15, atk: 6, dmgDice: 8 },
  { id: "zahra", name: "Zahra, Peramal Oasis", race: "Manusia", role: "Peramal dan ahli alkimia", personality: "Misterius, hangat, bicara dengan perumpamaan", background: "Membaca pasir seperti orang membaca kitab.", motivation: "Menuntun yang terpilih melewati gurun.", locationId: "oasis-ashkar", greeting: "Pasir sudah menceritakan namamu sebelum kau tiba.", info: "Reruntuhan Matahari hanya terbuka saat matahari tepat di atas kepala. Firaun tanpa nama menunggu di dalamnya.", secret: "Zahra adalah keturunan firaun tanpa nama.", hp: 20, ac: 12, atk: 4, dmgDice: 6 },
  { id: "ghor", name: "Ghor, Kepala Klan", race: "Orc", role: "Kepala klan orc Ashkar", personality: "Keras, adil, menghormati kekuatan", background: "Menyatukan tiga klan orc dengan duel dan diplomasi.", motivation: "Melindungi klannya dari badai yang akan datang.", locationId: "oasis-ashkar", greeting: "Kau berani datang ke tendaku. Buktikan kau bukan musuh.", info: "Kalajengking raksasa makin berani mendekati oasis. Bunuh beberapa dan klan kami akan menghormatimu.", secret: "Ghor bermimpi tentang segel setiap malam sejak kecil.", hp: 42, ac: 15, atk: 7, dmgDice: 10 },
  { id: "madame-vex", name: "Madame Vex", race: "Dark Elf", role: "Pemimpin Guild Bayangan", personality: "Elegan, berbahaya, selalu selangkah di depan", background: "Membangun guild dari lorong-lorong Noctis selama 200 tahun.", motivation: "Bertahan hidup dan berkuasa, siapa pun yang menang.", locationId: "kota-noctis", greeting: "Sayangku. Semua orang di Noctis membicarakanmu. Itu berbahaya... dan menguntungkan.", info: "Serangan Ashenfall dibayar oleh seseorang di istana Valoria. Nama lengkapnya? Itu informasi mahal, sayang.", secret: "Vex menyimpan daftar penjaga segel dan menjualnya ke dua pihak.", hp: 36, ac: 15, atk: 7, dmgDice: 8 },
  { id: "informan-pip", name: "Pip, Informan Kecil", race: "Halfling", role: "Informan jalanan", personality: "Cerewet, penakut, tahu semua gosip", background: "Anak jalanan Noctis yang bertahan hidup dengan menjual informasi.", motivation: "Cukup emas untuk keluar dari Noctis.", locationId: "kota-noctis", greeting: "Psst! Kau yang dari Ashenfall itu, kan? Aku tahu sesuatu!", info: "Ada pengkhianat di antara para penjaga segel. Guild punya daftarnya. Lorong bawah kota adalah jalan masuknya.", secret: "Pip adalah mata-mata Madame Vex tanpa ia sadari.", hp: 10, ac: 13, atk: 2, dmgDice: 4 },
  { id: "malaikat-sariel", name: "Sariel", race: "Malaikat", role: "Penjaga Gerbang Celestia", personality: "Agung, dingin, mulai meragukan para dewa", background: "Menjaga gerbang Celestia sejak segel pertama dibuat.", motivation: "Memahami mengapa para dewa membiarkan segel melemah.", locationId: "gerbang-celestia", greeting: "Fana. Kau tidak seharusnya berada di sini. Namun... ramalan itu menyebutmu.", info: "Para dewa bersidang. Segel ketujuh adalah pilihan, bukan benda. Sidang Para Dewa menunggumu.", secret: "Sariel diam-diam berharap kau memilih melawan para dewa.", hp: 60, ac: 17, atk: 9, dmgDice: 10 },
  { id: "dewa-akhir", name: "Suara Para Dewa", race: "Dewa", role: "Sidang Para Dewa", personality: "Banyak suara dalam satu, tak terbaca", background: "Para dewa yang membuat tujuh segel dan ramalan yang terlupakan.", motivation: "Tidak diketahui — itulah masalahnya.", locationId: "sidang-dewa", greeting: "YANG TERPILIH. KAU DATANG MEMBAWA PILIHAN.", info: "Segel ulang dunia dan siklus berlanjut. Hancurkan segel dan dunia bebas tetapi berbahaya. Atau ambil kuasa Abyss untuk dirimu.", secret: "Para dewa menciptakan Abyss untuk menakuti dunia agar tetap menyembah mereka.", hp: 999, ac: 25, atk: 15, dmgDice: 12 },
];
export const npcById = (id: string) => NPCS.find((n) => n.id === id);

// ---------- Monster ----------
export interface Monster {
  id: string; name: string; hp: number; ac: number; atk: number;
  dmgDice: number; dmgCount: number; dmgBonus: number; dex: number;
  xp: number; gold: number; desc: string; pattern: string; boss?: boolean; loot?: string;
}
const mo = (id: string, name: string, hp: number, ac: number, atk: number, dmgDice: number, dmgCount: number, dmgBonus: number, dex: number, xp: number, gold: number, desc: string, pattern: string, extra: Partial<Monster> = {}): Monster =>
  ({ id, name, hp, ac, atk, dmgDice, dmgCount, dmgBonus, dex, xp, gold, desc, pattern, ...extra });
export const MONSTERS: Monster[] = [
  mo("serigala-bayangan", "Serigala Bayangan", 14, 13, 4, 6, 1, 2, 14, 60, 8, "Serigala bermata ungu yang lahir dari retakan segel.", "Menyerang yang HP-nya paling rendah."),
  mo("bandit", "Bandit Jalanan", 16, 12, 4, 6, 1, 2, 12, 70, 25, "Perampok yang memanfaatkan kekacauan kerajaan.", "Menyerang yang terlihat paling kaya."),
  mo("kerangka", "Kerangka Penjaga", 18, 13, 4, 6, 1, 2, 10, 80, 15, "Tulang belulang prajurit kuno yang bangkit menjaga segel.", "Menyerang yang paling dekat, tanpa takut."),
  mo("penjaga-segel", "Penjaga Segel", 34, 15, 6, 8, 1, 3, 12, 250, 80, "Konstruk batu berukir rune yang menguji siapa pun yang mendekati segel.", "Fokus pada penyerang terkuat.", { loot: "fragmen-segel" }),
  mo("treant-rusak", "Treant Rusak", 38, 14, 6, 10, 1, 3, 8, 220, 40, "Pohon hidup yang dirusak bisikan Abyss.", "Menghantam yang paling dekat dengan akar raksasa.", { loot: "herbal-elf" }),
  mo("goblin", "Goblin Tambang", 12, 13, 4, 6, 1, 2, 14, 55, 18, "Goblin licik yang bersarang di tambang Drakmor.", "Menyerang lalu bersembunyi; mengincar yang lemah."),
  mo("elemental-api", "Elemental Api", 40, 14, 7, 8, 2, 2, 14, 300, 60, "Makhluk api panggilan dari kedalaman Abyss.", "Membakar yang paling dekat; makin marah saat terluka.", { loot: "kristal-abyss" }),
  mo("vexhara", "Vexhara, Naga Muda", 95, 17, 8, 10, 2, 4, 14, 1200, 600, "Naga muda penjaga segel ketiga. Matanya menyimpan keraguan.", "Fase 1: cakar dan gigitan. Fase 2 (HP < 50%): napas api membara.", { boss: true, loot: "zirah-naga" }),
  mo("kalajengking-raksasa", "Kalajengking Raksasa", 30, 14, 6, 8, 1, 3, 12, 180, 35, "Kalajengking sebesar kuda dengan sengat beracun.", "Menyengat yang paling dekat; racun melumpuhkan."),
  mo("mumi", "Mumi Penjaga Makam", 36, 13, 6, 8, 1, 3, 8, 260, 90, "Penjaga makam firaun yang tidak pernah beristirahat.", "Mengutuk penyerangnya dan menghantam tanpa lelah."),
  mo("firaun-tanpa-nama", "Firaun Tanpa Nama", 110, 16, 8, 10, 2, 4, 12, 1500, 800, "Penjaga segel pertama yang mengkhianati sumpahnya dan dikutuk abadi.", "Fase 1: kutukan dan tongkat matahari. Fase 2: memanggil badai pasir.", { boss: true, loot: "kalung-bulan" }),
  mo("pembunuh-bayangan", "Pembunuh Bayangan", 32, 15, 7, 6, 2, 3, 16, 320, 120, "Pembunuh guild Noctis yang bergerak seperti asap.", "Mengincar yang HP-nya rendah; serangan menyelinap."),
  mo("iblis-kecil", "Iblis Kecil Abyss", 24, 13, 5, 6, 2, 2, 14, 200, 50, "Iblis kecil yang lolos dari retakan segel.", "Menyerang acak sambil tertawa."),
  mo("pengintai-abyss", "Pengintai Abyss", 55, 15, 8, 8, 2, 3, 16, 600, 200, "Makhluk mata dan cakar yang mengintai dari kegelapan.", "Fokus pada penyihir dan yang terluka.", { loot: "kristal-abyss" }),
  mo("jantung-abyss-boss", "Jantung Abyss", 160, 17, 9, 12, 2, 5, 10, 3000, 1500, "Segel keenam yang rusak dan hidup, berdenyut melawan dunia.", "Fase 1: denyut kegelapan. Fase 2 (HP < 50%): gelombang kehancuran.", { boss: true, loot: "jimat-abyss" }),
];
export const monsterById = (id: string) => MONSTERS.find((m) => m.id === id);

// ---------- Quest ----------
export type QuestKind = "utama" | "sampingan" | "tersembunyi" | "bounty" | "guild" | "pendamping" | "legendaris";
export interface Quest {
  id: string; kind: QuestKind; title: string; desc: string; objective: string;
  locationId: string; npcId?: string; xp: number; gold: number; consequence: string;
  task: "talk" | "explore" | "combat" | "travel" | "check" | "ending";
  attr?: AttrKey; dc?: number; monsterId?: string; monsterCount?: number;
  actionLabel: string; unlockStage?: number; rewardItem?: string;
}
const q = (id: string, kind: QuestKind, title: string, desc: string, objective: string, locationId: string, xp: number, gold: number, consequence: string, task: Quest["task"], actionLabel: string, extra: Partial<Quest> = {}): Quest =>
  ({ id, kind, title, desc, objective, locationId, xp, gold, consequence, task, actionLabel, ...extra });

export const MAIN_QUESTS: Quest[] = [
  q("mq01", "utama", "Simbol di Gerbang", "Simbol kuno terukir di gerbang Ashenfall setelah serangan. Kael memintamu memeriksanya sendiri.", "Selidiki simbol kuno di gerbang Ashenfall.", "ashenfall", 100, 20, "Kau merasakan segel pertama berdenyut — dan sesuatu merasakanmu kembali.", "check", "Selidiki simbol kuno", { attr: "int", dc: 10, npcId: "kael" }),
  q("mq02", "utama", "Pria Berjubah", "Kael menunggu jawabanmu. Tujuh segel melemah dan dunia tidak akan bertahan lama.", "Bicara dengan Kael tentang ramalan tujuh segel.", "ashenfall", 100, 0, "Kael membuka peta segel dan Lyra menawarkan diri menemanimu.", "talk", "Bicara dengan Kael", { npcId: "kael" }),
  q("mq03", "utama", "Penduduk yang Hilang", "Mira kehilangan suaminya malam serangan. Makhluk itu membawa penduduk, bukan membunuh mereka.", "Tanya Mira tentang penduduk yang hilang.", "ashenfall", 120, 30, "Reputasimu di Ashenfall naik; penduduk mulai percaya padamu.", "talk", "Tanya Mira", { npcId: "mira" }),
  q("mq04", "utama", "Jejak di Hutan Valoria", "Jejak makhluk penyerang menuju Hutan Valoria. Serigala bayangan berkeliaran di sana.", "Hadapi serigala bayangan di Hutan Valoria.", "hutan-valoria", 200, 40, "Jejak mengarah ke ibu kota — serangan ini direncanakan dari dalam kerajaan.", "combat", "Ikuti jejak dan hadapi serigala", { monsterId: "serigala-bayangan", monsterCount: 2 }),
  q("mq05", "utama", "Utusan untuk Ibu Kota", "Kapten Sera di Kota Valoria menyimpan laporan serangan yang dibungkam istana.", "Temui Kapten Sera di Kota Valoria.", "kota-valoria", 150, 50, "Sera memberimu akses ke Menara Segel dan memperingatkan soal pengkhianat istana.", "talk", "Temui Kapten Sera", { npcId: "kapten-sera" }),
  q("mq06", "utama", "Segel Pertama: Menara Valoria", "Penjaga Segel menguji siapa pun yang mendekat. Buktikan kau layak.", "Kalahkan Penjaga Segel di Menara Segel Valoria.", "menara-segel-valoria", 400, 150, "Segel pertama stabil untuk sementara. Cermin menara memperlihatkan wajah pengkhianat — tetapi buram.", "combat", "Hadapi Penjaga Segel", { monsterId: "penjaga-segel", monsterCount: 1 }),
  q("mq07", "utama", "Surat untuk Sylvandor", "Segel kedua berada di Sylvandor. Dewan Elf tidak menyambut orang luar.", "Pergi ke Kota Sylvandor.", "kota-sylvandor", 150, 0, "Hutan berbisik menyambutmu dengan namamu sendiri.", "travel", "Pergi ke Sylvandor"),
  q("mq08", "utama", "Hutan yang Berbisik", "Suara-suara tanpa wujud memanggil dari Hutan Berbisik. Nyra meminta bantuanmu.", "Selidiki Hutan Berbisik dan tahan bisikannya.", "hutan-bisik", 250, 60, "Kau mendengar suara penjaga segel kedua yang telah lama mati.", "check", "Tahan bisikan hutan", { attr: "wis", dc: 13, npcId: "penjaga-nyra" }),
  q("mq09", "utama", "Dewan Elf", "Elder Thalor menyembunyikan sesuatu tentang segel kedua. Hadapi dewan.", "Bicara dengan Elder Thalor.", "kota-sylvandor", 200, 80, "Thalor mengaku Akar Dunia sakit dan membuka jalanmu.", "talk", "Hadapi Dewan Elf", { npcId: "elder-thalor" }),
  q("mq10", "utama", "Akar Dunia yang Sakit", "Treant rusak menjaga jalan ke Akar Dunia, dirasuki bisikan Abyss.", "Kalahkan treant rusak di Akar Dunia.", "akar-dunia", 450, 120, "Akar Dunia bernapas lagi. Lyra menyentuh segel dan tidak terbakar.", "combat", "Hadapi treant rusak", { monsterId: "treant-rusak", monsterCount: 2 }),
  q("mq11", "utama", "Segel Kedua: Akar Dunia", "Segel kedua berdenyut tidak teratur di jantung Akar Dunia.", "Stabilkan segel kedua di Akar Dunia.", "akar-dunia", 500, 150, "Segel kedua stabil. Thalor menanggung malu di depan dewannya.", "check", "Stabilkan segel kedua", { attr: "wis", dc: 14 }),
  q("mq12", "utama", "Jalan ke Drakmor", "Segel ketiga dijaga naga muda Vexhara di Pegunungan Drakmor.", "Pergi ke Kota Drakmor.", "kota-drakmor", 200, 0, "Api tempa dwarf menyambutmu; Borin menatap senjatamu dengan jijik.", "travel", "Pergi ke Drakmor"),
  q("mq13", "utama", "Pandai Besi Terakhir", "Borin keturunan penempa Pedang Segel. Ia tahu cara menghadapi Vexhara.", "Bicara dengan Borin.", "kota-drakmor", 200, 60, "Borin memberitahu: Vexhara takut pada tuannya sendiri, bukan padamu.", "talk", "Bicara dengan Borin", { npcId: "borin" }),
  q("mq14", "utama", "Tambang yang Terbakar", "Tambang mithril terbakar oleh elemental api panggilan Abyss.", "Padamkan ancaman di Tambang Terbakar.", "tambang-terbakar", 550, 200, "Sigrun berhutang nyawa padamu; bijih mithril bisa ditambang lagi.", "combat", "Hadapi elemental api", { monsterId: "elemental-api", monsterCount: 1 }),
  q("mq15", "utama", "Naga Muda Vexhara", "Vexhara menjaga segel ketiga dan gelisah sejak segel melemah.", "Hadapi Vexhara di sarangnya.", "sarang-vexhara", 900, 400, "Vexhara mengakui ketakutannya dan membiarkan segel ketiga disentuh.", "combat", "Hadapi Vexhara", { monsterId: "vexhara", monsterCount: 1 }),
  q("mq16", "utama", "Segel Ketiga: Puncak Drakmor", "Segel ketiga berdenyut di puncak tertinggi Drakmor.", "Stabilkan segel ketiga.", "sarang-vexhara", 600, 200, "Tiga segel stabil. Dunia bernapas sedikit lebih lega.", "check", "Stabilkan segel ketiga", { attr: "con", dc: 14 }),
  q("mq17", "utama", "Pasir Ashkar", "Segel keempat terkubur di gurun Ashkar bersama firaun tanpa nama.", "Pergi ke Oasis Ashkar.", "oasis-ashkar", 250, 0, "Zahra sudah menunggumu; pasir menceritakan namamu.", "travel", "Pergi ke Ashkar"),
  q("mq18", "utama", "Peramal Oasis", "Zahra tahu kapan Reruntuhan Matahari terbuka dan apa yang menunggu di dalam.", "Bicara dengan Zahra.", "oasis-ashkar", 250, 80, "Zahra membuka rahasia keturunannya dan jalan masuk reruntuhan.", "talk", "Bicara dengan Zahra", { npcId: "zahra" }),
  q("mq19", "utama", "Reruntuhan Matahari", "Mumi penjaga makam bangkit saat kau memasuki kuil matahari kuno.", "Tembus Reruntuhan Matahari.", "reruntuhan-matahari", 700, 250, "Dinding kuil menceritakan pengkhianatan penjaga segel pertama.", "combat", "Hadapi mumi penjaga", { monsterId: "mumi", monsterCount: 2 }),
  q("mq20", "utama", "Segel Keempat: Firaun Tanpa Nama", "Firaun tanpa nama menunggu di ruang terdalam, dikutuk abadi.", "Hadapi Firaun Tanpa Nama.", "reruntuhan-matahari", 1200, 500, "Firaun akhirnya beristirahat. Segel keempat stabil.", "combat", "Hadapi Firaun Tanpa Nama", { monsterId: "firaun-tanpa-nama", monsterCount: 1 }),
  q("mq21", "utama", "Kota Bayangan", "Segel kelima disembunyikan di Noctis, kota pembunuh dan guild rahasia.", "Pergi ke Kota Noctis tanpa menarik perhatian.", "kota-noctis", 350, 0, "Madame Vex sudah tahu kau datang. Semua orang di Noctis tahu.", "check", "Masuk Noctis diam-diam", { attr: "dex", dc: 13 }),
  q("mq22", "utama", "Guild Bayangan", "Madame Vex tahu siapa yang membayar serangan Ashenfall. Informasi mahal.", "Bernegosiasi dengan Madame Vex.", "kota-noctis", 400, 100, "Nama pengkhianat istana akhirnya terungkap.", "talk", "Bernegosiasi dengan Madame Vex", { npcId: "madame-vex" }),
  q("mq23", "utama", "Pengkhianat di Antara Kita", "Daftar penjaga segel ada di Guild Bayangan. Pembunuh menjaganya.", "Rebut daftar penjaga segel dari guild.", "guild-bayangan", 800, 300, "Satu nama di daftar itu membuat darahmu membeku.", "combat", "Hadapi pembunuh guild", { monsterId: "pembunuh-bayangan", monsterCount: 2 }),
  q("mq24", "utama", "Segel Kelima: Lorong Bawah", "Segel kelima tersembunyi di lorong bawah Noctis, jauh dari mata dewa.", "Stabilkan segel kelima.", "lorong-noctis", 700, 250, "Lima segel stabil. Bayanganmu kembali bergerak bersamamu.", "check", "Stabilkan segel kelima", { attr: "dex", dc: 15 }),
  q("mq25", "utama", "Gerbang Abyss", "Segel keenam berada di Abyss sendiri. Kael menunggumu di gerbangnya.", "Temui Kael di Gerbang Abyss.", "gerbang-abyss", 400, 0, "Kael mengaku kutukannya. Ia tidak bisa turun bersamamu.", "talk", "Temui Kael di gerbang", { npcId: "kael" }),
  q("mq26", "utama", "Turun ke Kegelapan", "Kedalaman Abyss dipenuhi iblis dan perjanjian yang berbisik.", "Turun ke Kedalaman Abyss dan bertahan.", "kedalaman-abyss", 1000, 350, "Kau menolak perjanjian Abyss — dan menjadi lebih kuat karenanya.", "combat", "Hadapi pengintai Abyss", { monsterId: "pengintai-abyss", monsterCount: 1 }),
  q("mq27", "utama", "Jantung Abyss", "Segel keenam telah rusak dan hidup sebagai Jantung Abyss.", "Hadapi Jantung Abyss.", "jantung-abyss", 1800, 800, "Jantung Abyss berhenti berdenyut. Enam segel stabil.", "combat", "Hadapi Jantung Abyss", { monsterId: "jantung-abyss-boss", monsterCount: 1 }),
  q("mq28", "utama", "Tangga Cahaya", "Segel ketujuh berada di Celestia, dimensi para dewa. Sariel menjaga gerbangnya.", "Naik ke Gerbang Celestia dan hadapi Sariel.", "gerbang-celestia", 600, 0, "Sariel membiarkanmu lewat — ia pun meragukan para dewa.", "talk", "Hadapi Sariel", { npcId: "malaikat-sariel" }),
  q("mq29", "utama", "Sidang Para Dewa", "Para dewa bersidang menentukan nasib Eldoria. Segel ketujuh adalah pilihan.", "Hadapi Sidang Para Dewa.", "sidang-dewa", 800, 0, "Kebenaran terungkap: para dewa menciptakan Abyss untuk ditakuti dunia.", "talk", "Hadapi para dewa", { npcId: "dewa-akhir" }),
  q("mq30", "utama", "Pilihan Terakhir", "Segel ketujuh adalah pilihanmu: segel ulang dunia, hancurkan segel, atau ambil kuasa Abyss.", "Buat pilihan terakhir di Sidang Para Dewa.", "sidang-dewa", 2000, 1000, "Nasib Eldoria berubah selamanya oleh pilihanmu.", "ending", "Buat pilihan terakhir"),
];

export const SIDE_QUESTS: Quest[] = [
  q("sq01", "sampingan", "Sumur Tua Ashenfall", "Ada ruang tua di bawah sumur desa Ashenfall.", "Selidiki sumur tua Ashenfall.", "ashenfall", 120, 40, "Penduduk desa berterima kasih.", "explore", "Selidiki sumur tua", { unlockStage: 0, rewardItem: "ramuan-penyembuh" }),
  q("sq02", "bounty", "Sayembara Serigala Bayangan", "Papan pengumuman Valoria menawarkan hadiah untuk serigala bayangan.", "Buru serigala bayangan di Hutan Valoria.", "hutan-valoria", 180, 90, "Jalan hutan lebih aman.", "combat", "Buru serigala bayangan", { monsterId: "serigala-bayangan", monsterCount: 3, unlockStage: 3 }),
  q("sq03", "sampingan", "Herbal untuk Penyembuh", "Penyembuh Sylvandor membutuhkan herbal dari Hutan Berbisik.", "Kumpulkan herbal di Hutan Berbisik.", "hutan-bisik", 200, 70, "Penyembuh elf berhutang budi padamu.", "explore", "Kumpulkan herbal", { unlockStage: 7, rewardItem: "herbal-elf" }),
  q("sq04", "guild", "Ujian Guild Bayangan", "Guild Bayangan menguji siapa pun yang ingin diakui di Noctis.", "Selesaikan ujian guild di lorong bawah.", "lorong-noctis", 500, 250, "Guild mengakui namamu.", "check", "Jalani ujian guild", { attr: "dex", dc: 15, unlockStage: 20 }),
  q("sq05", "bounty", "Kalajengking Oasis", "Ghor menawarkan kehormatan klan bagi pemburu kalajengking raksasa.", "Buru kalajengking raksasa di Gurun Ashkar.", "gurun-ashkar", 350, 180, "Klan orc menghormatimu.", "combat", "Buru kalajengking", { monsterId: "kalajengking-raksasa", monsterCount: 2, unlockStage: 16 }),
  q("sq06", "sampingan", "Bijih Mithril Hilang", "Kiriman bijih mithril hilang di Tambang Terbakar.", "Cari bijih mithril di tambang.", "tambang-terbakar", 400, 150, "Borin senang — dengan caranya sendiri.", "explore", "Cari bijih mithril", { unlockStage: 13, rewardItem: "bijih-mithril" }),
  q("sq07", "pendamping", "Masa Lalu Lyra", "Lyra ingin membuktikan dirinya kepada Dewan Elf.", "Bantu Lyra di Kota Sylvandor.", "kota-sylvandor", 300, 60, "Lyra semakin setia menemanimu.", "talk", "Bantu Lyra", { npcId: "elder-thalor", unlockStage: 8 }),
  q("sq08", "tersembunyi", "Bintang yang Jatuh", "Sebuah bintang jatuh beristirahat di Taman Bintang Celestia.", "Temukan bintang yang jatuh.", "taman-bintang", 700, 300, "Jiwa penjaga segel pertama berterima kasih.", "explore", "Cari bintang jatuh", { unlockStage: 27, rewardItem: "tongkat-bintang" }),
  q("sq09", "legendaris", "Pedang Segel Ketujuh", "Borin bisa menempa ulang Pedang Segel dari fragmen segel.", "Minta Borin menempa Pedang Segel Ketujuh.", "kota-drakmor", 800, 0, "Pedang legendaris kembali ke dunia.", "talk", "Minta Borin menempa pedang", { npcId: "borin", unlockStage: 14, rewardItem: "pedang-segel" }),
  q("sq10", "sampingan", "Karavan yang Hilang", "Karavan Rudi hilang di jalan menuju Noctis.", "Cari karavan di Kota Noctis.", "kota-noctis", 350, 200, "Rudi memberimu harga sahabat selamanya.", "explore", "Cari karavan hilang", { unlockStage: 20 }),
  q("sq11", "bounty", "Pembunuh Berbayaran", "Seseorang membayar pembunuh untuk kepalamu di Noctis.", "Hadapi pembunuh bayangan yang memburumu.", "kota-noctis", 600, 350, "Guild mencabut sayembara atas kepalamu.", "combat", "Hadapi pembunuh", { monsterId: "pembunuh-bayangan", monsterCount: 1, unlockStage: 21 }),
  q("sq12", "tersembunyi", "Perjanjian yang Ditolak", "Suara Abyss menawarkan perjanjian di Kedalaman Abyss.", "Tolak perjanjian Abyss dengan tekad baja.", "kedalaman-abyss", 900, 400, "Kau pulang dengan jiwa utuh.", "check", "Tolak perjanjian Abyss", { attr: "wis", dc: 16, unlockStage: 25, rewardItem: "jimat-abyss" }),
];
export const ALL_QUESTS = [...MAIN_QUESTS, ...SIDE_QUESTS];
export const questById = (id: string) => ALL_QUESTS.find((x) => x.id === id);

export const ENDINGS = [
  { id: "segel-ulang", title: "Penjaga Segel Baru", text: "Kau menyegel ulang Abyss dan menerima kutukan Kael: hidup menjaga segel sampai yang terpilih berikutnya datang. Eldoria aman — untuk beberapa ratus tahun lagi. Kael akhirnya bisa beristirahat, dan namamu menjadi ramalan yang terlupakan berikutnya." },
  { id: "hancurkan-segel", title: "Dunia Tanpa Dewa", text: "Kau menghancurkan segel ketujuh dan membebaskan Eldoria dari ketakutan yang diciptakan para dewa. Abyss terbuka, tetapi manusia, elf, dwarf, dan orc berdiri bersama menghadapinya — tanpa dewa, tanpa ramalan. Dunia menjadi berbahaya, dan benar-benar bebas." },
  { id: "kuasai-abyss", title: "Penguasa Abyss", text: "Kau mengambil kuasa Abyss untuk dirimu. Kegelapan berlutut. Para dewa gemetar di Celestia. Eldoria memiliki penguasa baru — dan ramalan baru mulai berbisik tentang seseorang yang akan datang untuk menghentikanmu." },
];

export const INTRO_NARRATION = `Kau terbangun di Desa Ashenfall dengan kepala berdenyut dan ingatan yang berlubang. Asap mengepul dari rumah-rumah yang terbakar. Penduduk berlari dengan wajah ketakutan — banyak yang hilang malam tadi, dibawa pergi makhluk misterius yang tidak membunuh, hanya mengambil.

Di gerbang desa, sebuah simbol kuno terukir dan berdenyut dengan cahaya emas redup. Simbol yang tidak ada kemarin.

Seorang pria berjubah lusuh mendekatimu. Matanya tua, jauh lebih tua dari wajahnya.

"Jadi... kau akhirnya terbangun. Aku tidak tahu siapa dirimu sebenarnya. Namun, tujuh segel telah melemah. Dan dunia ini tidak akan bertahan lama jika tidak ada yang menghentikannya."

Namanya Kael. Dan entah mengapa, kau percaya padanya.`;

export function spellSlotsMax(cls: CharClass, level: number): number {
  if (!cls.caster) return 0;
  if (level >= 17) return 8;
  if (level >= 11) return 7;
  if (level >= 7) return 6;
  if (level >= 5) return 5;
  if (level >= 3) return 4;
  return 3;
}
