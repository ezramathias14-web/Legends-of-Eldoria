// Mesin permainan Legends of Eldoria.
// Dungeon Master = mesin aturan di server: menginterpretasikan tindakan bebas
// berbahasa Indonesia, game engine memvalidasi aturan, dadu dilempar server,
// narasi dihasilkan dari template cerita kontekstual, memori campaign tersimpan.
// Kepemilikan karakter/campaign/inventory ditegakkan di kode server pada setiap
// action (pelajaran RLS: tidak ada yang otomatis). Dadu & HP dari frontend
// tidak pernah dipercaya.
import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";
import {
ALL_LOCATIONS, ATTR_KEYS, BACKGROUNDS, CLASSES, ENDINGS, INTRO_NARRATION, MAIN_QUESTS,
POINT_BUDGET, POINT_COST, RACES, RECIPES, REGIONS, attrMod, itemById,
levelForXp, locById, monsterById, npcById, profBonus, questById, spellSlotsMax,
type AttrKey, type Attrs, type Quest,
} from "./catalog";

type Db = ReturnType<Ctx["db"]>;
type CharRow = typeof schema.characters.$inferSelect;
type CampaignRow = typeof schema.campaigns.$inferSelect;

interface WorldState {
  npcRep: Record<string, number>;
  regionRep: Record<string, number>;
  flags: Record<string, boolean>;
  discovered: string[];
  secrets: string[];
  choices: string[];
  exploreCounts: Record<string, number>;
  ending?: string;
}
interface DiceDetail {
  label: string; formula: string; rolls: number[]; modifier: number;
  total: number; dc?: number; success?: boolean; crit?: boolean; fumble?: boolean;
}
interface EnemyState {
  uid: string; monsterId: string; name: string; hp: number; maxHp: number;
  ac: number; atk: number; dmgDice: number; dmgCount: number; dmgBonus: number;
  xp: number; gold: number; boss: boolean; conditions: string[]; phase: number; loot?: string;
}
interface OrderEntry { kind: "player" | "enemy" | "companion"; id: string; name: string; init: number }
interface CombatFlags {
  dodge?: boolean; hidden?: boolean; advantage?: boolean;
  deathSuccess?: number; deathFail?: number; cooldowns?: Record<string, number>;
}
interface CombatState {
  enemies: EnemyState[]; order: OrderEntry[]; turnIndex: number; round: number;
  flags: Record<string, CombatFlags>; questId?: string;
  companion?: { name: string; hp: number; maxHp: number; ac: number; atk: number; dmgDice: number };
}
interface PendingEvent { characterId: number | null; kind: string; title: string; body: string; dice?: DiceDetail }
interface Game {
  db: Db; campaign: CampaignRow; world: WorldState;
  chars: Map<number, CharRow>; dirtyChars: Set<number>;
  events: PendingEvent[]; memory: { kind: string; text: string }[];
  diceLog: { characterId: number | null; label: string; formula: string; rolls: number[]; total: number }[];
  transactions: { characterId: number; kind: string; amount: number; note: string }[];
  combat: { id: number; state: CombatState } | null;
  combatDirty: boolean; combatEnded: boolean;
  lastDice: DiceDetail | null;
}

const rnd = (sides: number) => 1 + Math.floor(Math.random() * sides);
const rollDice = (count: number, sides: number) => {
  const rolls = Array.from({ length: Math.max(1, count) }, () => rnd(sides));
  return { rolls, total: rolls.reduce((a, b) => a + b, 0) };
};
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)] as T;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const signed = (v: number) => (v >= 0 ? `+${v}` : `${v}`);

function playerKey(ctx: Ctx): string {
  const v = ctx.viewer;
  if (!v) return "local:anon";
  if (v.source === "local") return `local:${v.userId}`;
  if (v.source === "peer") return `peer:${v.museId}`;
  return `share:${v.shareId}`;
}
async function ensurePlayer(ctx: Ctx): Promise<string> {
  const db = ctx.db<typeof schema>();
  const id = playerKey(ctx);
  const name = ctx.viewer?.source === "peer" && ctx.viewer.name ? ctx.viewer.name : "Petualang";
  const existing = await db.select().from(schema.players).where(eq(schema.players.id, id));
  if (existing.length === 0) {
    await db.insert(schema.players).values({ id, displayName: name });
  }
  return id;
}
const parseAttrs = (c: CharRow): Attrs => {
  const raw = JSON.parse(c.attrs || "{}") as Partial<Attrs>;
  return { str: raw.str ?? 10, dex: raw.dex ?? 10, con: raw.con ?? 10, int: raw.int ?? 10, wis: raw.wis ?? 10, cha: raw.cha ?? 10 };
};
const classOf = (c: CharRow) => CLASSES.find((x) => x.id === c.classId) ?? CLASSES[0]!;
const raceOf = (c: CharRow) => RACES.find((x) => x.id === c.raceId) ?? RACES[0]!;
function maxHpFor(c: { classId: string; raceId: string }, attrs: Attrs, level: number): number {
  const cls = CLASSES.find((x) => x.id === c.classId) ?? CLASSES[0]!;
  const con = attrMod(attrs.con);
  const per = Math.floor(cls.hitDie / 2) + 1 + con + (c.raceId === "dwarf" ? 1 : 0);
  return Math.max(1, cls.hitDie + con + (c.raceId === "dwarf" ? 1 : 0) + (level - 1) * Math.max(1, per));
}
async function inventoryOf(db: Db, characterId: number) {
  return db.select().from(schema.inventory).where(eq(schema.inventory.characterId, characterId));
}
function computeAc(c: CharRow, inv: { itemId: string; equipped: number }[]): number {
  let ac = 10 + attrMod(parseAttrs(c).dex);
  for (const row of inv) {
    if (!row.equipped) continue;
    const item = itemById(row.itemId);
    if (item?.acBonus) ac += item.acBonus;
  }
  return ac;
}
function charView(c: CharRow, inv: { id: number; itemId: string; qty: number; equipped: number }[]) {
  const cls = classOf(c);
  return {
    id: c.id, playerId: c.playerId, name: c.name, gender: c.gender,
    appearance: c.appearance, personality: c.personality,
    raceId: c.raceId, classId: c.classId, backgroundId: c.backgroundId,
    level: c.level, xp: c.xp, hp: c.hp, maxHp: c.maxHp, gold: c.gold,
    attrs: parseAttrs(c), ac: computeAc(c, inv),
    spellSlotsMax: spellSlotsMax(cls, c.level), spellSlotsUsed: c.spellSlotsUsed,
    conditions: JSON.parse(c.conditions || "[]") as string[],
    locationId: c.locationId,
    inventory: inv.map((i) => ({ id: i.id, itemId: i.itemId, qty: i.qty, equipped: i.equipped === 1 })),
  };
}

function ev(g: Game, kind: string, title: string, body: string, characterId: number | null = null, dice?: DiceDetail) {
  g.events.push({ kind, title, body, characterId, dice });
  if (dice && !g.lastDice) g.lastDice = dice;
}
function remember(g: Game, kind: string, text: string) { g.memory.push({ kind, text }); }
function markDirty(g: Game, c: CharRow) { g.dirtyChars.add(c.id); c.updatedAt = new Date(); }

function d20Check(g: Game, c: CharRow, attr: AttrKey, dc: number, label: string, opts: { advantage?: boolean; disadvantage?: boolean; proficient?: boolean } = {}): DiceDetail {
  const attrs = parseAttrs(c);
  let rolls = [rnd(20)];
  if (opts.advantage && !opts.disadvantage) rolls = [rnd(20), rnd(20)];
  if (opts.disadvantage && !opts.advantage) rolls = [rnd(20), rnd(20)];
  let base = opts.advantage && !opts.disadvantage ? Math.max(...rolls)
    : opts.disadvantage && !opts.advantage ? Math.min(...rolls) : (rolls[0] ?? 10);
  // Keberuntungan Halfling: lempar ulang 1 alami.
  if (base === 1 && c.raceId === "halfling") { base = rnd(20); rolls = [...rolls, base]; }
  const mod = attrMod(attrs[attr]) + (opts.proficient ? profBonus(c.level) : 0)
    + (c.raceId === "human" && label.includes("Penyelamatan") ? 1 : 0);
  const total = base + mod;
  const crit = base === 20;
  const fumble = base === 1;
  const success = crit || (!fumble && total >= dc);
  const dice: DiceDetail = {
    label, formula: `d20 ${signed(mod)} vs DC ${dc}`, rolls, modifier: mod,
    total, dc, success, crit, fumble,
  };
  g.diceLog.push({ characterId: c.id, label, formula: dice.formula, rolls, total });
  return dice;
}
function damageRoll(g: Game, c: CharRow | null, count: number, sides: number, bonus: number, label: string, crit = false): DiceDetail {
  const n = crit ? count * 2 : count;
  const { rolls, total } = rollDice(n, sides);
  const dice: DiceDetail = {
    label, formula: `${n}d${sides} ${signed(bonus)}`, rolls, modifier: bonus,
    total: Math.max(1, total + bonus), crit,
  };
  g.diceLog.push({ characterId: c?.id ?? null, label, formula: dice.formula, rolls, total: dice.total });
  return dice;
}

function awardXp(g: Game, c: CharRow, amount: number, reason: string) {
  if (amount <= 0) return;
  const before = c.level;
  c.xp += amount;
  const lvl = levelForXp(c.xp);
  if (lvl > before) {
    c.level = lvl;
    const newMax = maxHpFor(c, parseAttrs(c), lvl);
    c.hp = Math.min(newMax, c.hp + (newMax - c.maxHp));
    c.maxHp = newMax;
    ev(g, "level", "Naik Level!", `${c.name} mencapai level ${lvl}! HP maksimum menjadi ${newMax}. Skill baru mungkin terbuka di lembar karakter.`, c.id);
    remember(g, "karakter", `${c.name} mencapai level ${lvl} (${reason}).`);
  }
  markDirty(g, c);
}
function changeGold(g: Game, c: CharRow, amount: number, kind: string, note: string) {
  c.gold = Math.max(0, c.gold + amount);
  g.transactions.push({ characterId: c.id, kind, amount, note });
  markDirty(g, c);
}
async function addItem(db: Db, characterId: number, itemId: string, qty = 1) {
  const rows = await db.select().from(schema.inventory)
    .where(and(eq(schema.inventory.characterId, characterId), eq(schema.inventory.itemId, itemId)));
  const row = rows[0];
  if (row) {
    await db.update(schema.inventory).set({ qty: row.qty + qty }).where(eq(schema.inventory.id, row.id));
  } else {
    const item = itemById(itemId);
    await db.insert(schema.inventory).values({ characterId, itemId, qty, equipped: item?.slot ? 0 : 0 });
  }
}
async function removeItem(db: Db, characterId: number, itemId: string, qty = 1): Promise<boolean> {
  const rows = await db.select().from(schema.inventory)
    .where(and(eq(schema.inventory.characterId, characterId), eq(schema.inventory.itemId, itemId)));
  const row = rows[0];
  if (!row || row.qty < qty) return false;
  if (row.qty === qty) await db.delete(schema.inventory).where(eq(schema.inventory.id, row.id));
  else await db.update(schema.inventory).set({ qty: row.qty - qty }).where(eq(schema.inventory.id, row.id));
  return true;
}
async function hasItem(db: Db, characterId: number, itemId: string, qty = 1): Promise<boolean> {
  const rows = await db.select().from(schema.inventory)
    .where(and(eq(schema.inventory.characterId, characterId), eq(schema.inventory.itemId, itemId)));
  return (rows[0]?.qty ?? 0) >= qty;
}

async function loadGame(ctx: Ctx, campaignId: number, playerId: string): Promise<{ g: Game; member: typeof schema.campaignMembers.$inferSelect }> {
  const db = ctx.db<typeof schema>();
  const camps = await db.select().from(schema.campaigns).where(eq(schema.campaigns.id, campaignId));
  const campaign = camps[0];
  if (!campaign) throw new Error("Campaign tidak ditemukan.");
  const members = await db.select().from(schema.campaignMembers)
    .where(eq(schema.campaignMembers.campaignId, campaignId));
  const member = members.find((m) => m.playerId === playerId);
  if (!member) throw new Error("Kamu bukan anggota campaign ini.");
  const chars = new Map<number, CharRow>();
  for (const m of members) {
    const rows = await db.select().from(schema.characters).where(eq(schema.characters.id, m.characterId));
    if (rows[0]) chars.set(m.characterId, rows[0]);
  }
  const combatRows = await db.select().from(schema.combatSessions)
    .where(and(eq(schema.combatSessions.campaignId, campaignId), eq(schema.combatSessions.status, "aktif")))
    .orderBy(desc(schema.combatSessions.id));
  const world = JSON.parse(campaign.worldState || "{}") as Partial<WorldState>;
  const g: Game = {
    db, campaign,
    world: {
      npcRep: world.npcRep ?? {}, regionRep: world.regionRep ?? {},
      flags: world.flags ?? {}, discovered: world.discovered ?? ["ashenfall"],
      secrets: world.secrets ?? [], choices: world.choices ?? [],
      exploreCounts: world.exploreCounts ?? {}, ending: world.ending,
    },
    chars, dirtyChars: new Set(), events: [], memory: [], diceLog: [],
    transactions: [],
    combat: combatRows[0] ? { id: combatRows[0].id, state: JSON.parse(combatRows[0].state) as CombatState } : null,
    combatDirty: false, combatEnded: false, lastDice: null,
  };
  return { g, member };
}

async function persistGame(g: Game) {
  const db = g.db;
  g.campaign.version += 1;
  g.campaign.worldState = JSON.stringify(g.world);
  g.campaign.updatedAt = new Date();
  await db.update(schema.campaigns).set({
    version: g.campaign.version, worldState: g.campaign.worldState,
    locationId: g.campaign.locationId, mainStage: g.campaign.mainStage,
    status: g.campaign.status, updatedAt: g.campaign.updatedAt,
  }).where(eq(schema.campaigns.id, g.campaign.id));
  for (const id of g.dirtyChars) {
    const c = g.chars.get(id);
    if (!c) continue;
    await db.update(schema.characters).set({
      level: c.level, xp: c.xp, hp: c.hp, maxHp: c.maxHp, gold: c.gold,
      spellSlotsUsed: c.spellSlotsUsed, conditions: c.conditions,
      locationId: c.locationId, updatedAt: new Date(),
    }).where(eq(schema.characters.id, id));
  }
  for (const e of g.events) {
    await db.insert(schema.campaignEvents).values({
      campaignId: g.campaign.id, characterId: e.characterId, kind: e.kind,
      title: e.title, body: e.body, dice: e.dice ? JSON.stringify(e.dice) : null,
    });
  }
  for (const m of g.memory) {
    await db.insert(schema.campaignMemory).values({ campaignId: g.campaign.id, kind: m.kind, text: m.text });
  }
  for (const d of g.diceLog) {
    await db.insert(schema.diceRolls).values({
      campaignId: g.campaign.id, characterId: d.characterId, label: d.label,
      formula: d.formula, rolls: JSON.stringify(d.rolls), total: d.total,
    });
  }
  for (const t of g.transactions) {
    await db.insert(schema.transactions).values(t);
  }
  if (g.combat && g.combatDirty) {
    await db.update(schema.combatSessions).set({
      state: JSON.stringify(g.combat.state),
      status: g.combatEnded ? "selesai" : "aktif",
      updatedAt: new Date(),
    }).where(eq(schema.combatSessions.id, g.combat.id));
  }
}

// ---------- Quest ----------
async function questStatus(g: Game, questId: string): Promise<string | null> {
  const rows = await g.db.select().from(schema.questProgress)
    .where(and(eq(schema.questProgress.campaignId, g.campaign.id), eq(schema.questProgress.questId, questId)));
  return rows[0]?.status ?? null;
}
async function completeQuest(g: Game, quest: Quest, actor: CharRow) {
  const status = await questStatus(g, quest.id);
  if (status === "selesai") return;
  const db = g.db;
  if (status) {
    await db.update(schema.questProgress).set({ status: "selesai", updatedAt: new Date() })
      .where(and(eq(schema.questProgress.campaignId, g.campaign.id), eq(schema.questProgress.questId, quest.id)));
  } else {
    await db.insert(schema.questProgress).values({ campaignId: g.campaign.id, questId: quest.id, status: "selesai" });
  }
  const members = [...g.chars.values()];
  const goldEach = Math.floor(quest.gold / Math.max(1, members.length));
  for (const c of members) {
    awardXp(g, c, quest.xp, `quest ${quest.title}`);
    if (goldEach > 0) changeGold(g, c, goldEach, "quest", `Hadiah quest: ${quest.title}`);
  }
  if (quest.rewardItem) {
    await addItem(db, actor.id, quest.rewardItem);
  }
  const loc = locById(quest.locationId);
  if (loc) g.world.regionRep[loc.regionId] = clamp((g.world.regionRep[loc.regionId] ?? 0) + 1, -10, 10);
  ev(g, "quest", `Quest Selesai: ${quest.title}`,
    `${quest.consequence}\n\nHadiah: ${quest.xp} XP untuk setiap anggota party${quest.gold ? ` dan ${quest.gold} emas dibagi rata` : ""}${quest.rewardItem ? `. ${actor.name} menerima ${itemById(quest.rewardItem)?.name ?? quest.rewardItem}.` : "."}`,
    actor.id);
  remember(g, "quest", `Quest "${quest.title}" selesai. ${quest.consequence}`);
  const mainIdx = MAIN_QUESTS.findIndex((x) => x.id === quest.id);
  if (mainIdx >= 0 && mainIdx === g.campaign.mainStage) {
    g.campaign.mainStage = mainIdx + 1;
    const next = MAIN_QUESTS[g.campaign.mainStage];
    if (next) {
      await db.insert(schema.questProgress).values({ campaignId: g.campaign.id, questId: next.id, status: "aktif" })
        .catch(() => undefined);
      ev(g, "quest", `Quest Utama Baru: ${next.title}`, `${next.desc}\n\nTujuan: ${next.objective} (di ${locById(next.locationId)?.name ?? next.locationId})`, actor.id);
    }
  }
}
const currentMainQuest = (g: Game): Quest | null => MAIN_QUESTS[g.campaign.mainStage] ?? null;

// ---------- Perjalanan & eksplorasi ----------
async function travelTo(g: Game, actor: CharRow, locationId: string) {
  const loc = locById(locationId);
  if (!loc) throw new Error("Lokasi tidak dikenal.");
  if (g.combat && !g.combatEnded) throw new Error("Tidak bisa bepergian saat pertarungan berlangsung!");
  const from = locById(g.campaign.locationId);
  g.campaign.locationId = locationId;
  for (const c of g.chars.values()) { c.locationId = locationId; markDirty(g, c); }
  const firstTime = !g.world.discovered.includes(locationId);
  if (firstTime) {
    g.world.discovered.push(locationId);
    for (const c of g.chars.values()) awardXp(g, c, 25, `menemukan ${loc.name}`);
  }
  ev(g, "perjalanan", `Tiba di ${loc.name}`,
    `${actor.name} memimpin party dari ${from?.name ?? "tempat sebelumnya"} menuju ${loc.name}, ${loc.regionName}.\n\n${loc.desc}${firstTime ? "\n\nTempat baru ditemukan! Setiap anggota party mendapat 25 XP eksplorasi." : ""}`,
    actor.id);
  remember(g, "perjalanan", `Party tiba di ${loc.name}, ${loc.regionName}.`);
  const mq = currentMainQuest(g);
  if (mq && mq.task === "travel" && mq.locationId === locationId) {
    await completeQuest(g, mq, actor);
    return;
  }
  // Pertemuan acak di alam/dungeon (bukan saat quest combat menunggu di sini).
  const questCombatHere = mq && mq.task === "combat" && mq.locationId === locationId;
  const chance = loc.type === "dungeon" ? 0.3 : loc.type === "alam" ? 0.25 : 0.05;
  if (!questCombatHere && loc.monsters.length > 0 && Math.random() < chance) {
    const monsterId = pick(loc.monsters);
    const count = g.chars.size >= 3 ? 2 : 1;
    ev(g, "bahaya", "Penyergapan!", `Sesuatu bergerak di ${loc.name}... ${monsterById(monsterId)?.name ?? "Makhluk"} menyerang party!`, actor.id);
    await startCombat(g, actor, [{ monsterId, count }]);
  }
}

async function explore(g: Game, actor: CharRow) {
  const loc = locById(g.campaign.locationId);
  if (!loc) throw new Error("Lokasi tidak dikenal.");
  const dc = loc.type === "dungeon" ? 14 : loc.type === "alam" ? 12 : 10;
  const elfAdv = actor.raceId === "elf";
  const dice = d20Check(g, actor, "wis", dc, `Pemeriksaan Persepsi di ${loc.name}`, { proficient: true, advantage: elfAdv });
  const count = g.world.exploreCounts[loc.id] ?? 0;
  g.world.exploreCounts[loc.id] = count + 1;
  if (dice.success) {
    const outcomes: string[] = [];
    if (count === 0 && !g.world.secrets.includes(loc.id)) {
      g.world.secrets.push(loc.id);
      outcomes.push(`Rahasia ditemukan: ${loc.secret}`);
      remember(g, "rahasia", `Rahasia ${loc.name}: ${loc.secret}`);
      awardXp(g, actor, 50, `rahasia ${loc.name}`);
    }
    const roll = Math.random();
    if (roll < 0.35) {
      const gold = 10 + rnd(40) + g.campaign.mainStage * 5;
      changeGold(g, actor, gold, "loot", `Penemuan di ${loc.name}`);
      outcomes.push(`${actor.name} menemukan ${gold} emas tersembunyi.`);
    } else if (roll < 0.6) {
      const itemId = pick(["ramuan-penyembuh", "herbal-elf", "gulungan-api", "bijih-mithril"]);
      await addItem(g.db, actor.id, itemId);
      outcomes.push(`${actor.name} menemukan ${itemById(itemId)?.name ?? itemId}.`);
    } else {
      outcomes.push(pick([
        "Jejak-jejak lama menceritakan siapa yang pernah lewat sini — dan ke mana mereka pergi.",
        "Ukiran kuno di dinding memperingatkan tentang segel yang melemah.",
        "Suara samar dari kejauhan... lalu sunyi. Sesuatu tahu kalian di sini.",
      ]));
    }
    if (count < 3) awardXp(g, actor, 30, `eksplorasi ${loc.name}`);
    ev(g, "eksplorasi", `Menjelajahi ${loc.name}`,
      `${actor.name} memeriksa ${loc.name} dengan saksama. ${dice.crit ? "Pengamatan luar biasa!" : "Berhasil."}\n\n${outcomes.join("\n")}`,
      actor.id, dice);
    const mq = currentMainQuest(g);
    if (mq && mq.locationId === loc.id && (mq.task === "explore" || mq.task === "check")) {
      await completeQuest(g, mq, actor);
    }
  } else {
    ev(g, "eksplorasi", `Menjelajahi ${loc.name}`,
      dice.fumble
        ? `${actor.name} tersandung dan menimbulkan keributan. ${loc.name} terasa lebih waspada sekarang.`
        : `${actor.name} memeriksa ${loc.name} tetapi tidak menemukan apa-apa yang berguna kali ini. Coba lagi, atau gunakan tindakan lain.`,
      actor.id, dice);
    if (dice.fumble && loc.monsters.length > 0 && Math.random() < 0.5) {
      await startCombat(g, actor, [{ monsterId: pick(loc.monsters), count: 1 }]);
    }
  }
}

// ---------- NPC & dialog ----------
type Approach = "bicara" | "tanya-rahasia" | "ancam" | "negosiasi" | "bohong" | "bujuk" | "bantu" | "serang";
async function talkTo(g: Game, actor: CharRow, npcId: string, approach: Approach) {
  const npc = npcById(npcId);
  if (!npc) throw new Error("NPC tidak dikenal.");
  const loc = locById(g.campaign.locationId);
  const present = loc?.npcs.includes(npcId) || (npcId === "lyra" && g.world.flags["lyraJoined"]);
  if (!present) throw new Error(`${npc.name} tidak berada di ${loc?.name ?? "sini"}. Ia berada di ${locById(npc.locationId)?.name ?? "tempat lain"}.`);
  const rep = g.world.npcRep[npcId] ?? 0;
  const setRep = (delta: number) => { g.world.npcRep[npcId] = clamp(rep + delta, -10, 10); };

  if (approach === "serang") {
    if (npcId === "dewa-akhir") throw new Error("Menyerang para dewa di sidang mereka adalah bunuh diri. Dungeon Master menolak.");
    setRep(-5);
    ev(g, "dialog", `Menyerang ${npc.name}`, `${actor.name} menyerang ${npc.name}! "${pick(["Kau akan menyesali ini!", "Jadi begitu pilihanmu!", "Baiklah. Dengan cara kasar."])}"`, actor.id);
    remember(g, "pilihan", `${actor.name} menyerang ${npc.name}.`);
    await startCombat(g, actor, [], undefined, { name: npc.name, hp: npc.hp, ac: npc.ac, atk: npc.atk, dmgDice: npc.dmgDice, xp: 150, gold: 60 });
    return;
  }
  if (approach === "bicara") {
    setRep(1);
    ev(g, "dialog", npc.name, `"${npc.greeting}"\n\n${npc.info}`, actor.id);
    const mq = currentMainQuest(g);
    if (mq && mq.task === "talk" && mq.npcId === npcId) await completeQuest(g, mq, actor);
    return;
  }
  if (approach === "bantu") {
    setRep(2);
    awardXp(g, actor, 40, `membantu ${npc.name}`);
    ev(g, "dialog", `Membantu ${npc.name}`,
      `${actor.name} menawarkan bantuan. ${npc.name} terkejut, lalu tersenyum tulus.\n\n"Terima kasih. Jarang ada yang menawarkan tanpa meminta imbalan. Ingat ini: ${npc.info}"\n\nHubungan dengan ${npc.name} membaik. ${actor.name} mendapat 40 XP interaksi sosial.`,
      actor.id);
    remember(g, "hubungan", `${actor.name} membantu ${npc.name}.`);
    const mq = currentMainQuest(g);
    if (mq && mq.task === "talk" && mq.npcId === npcId) await completeQuest(g, mq, actor);
    return;
  }
  const conf: Record<string, { attr: AttrKey; dc: number; label: string }> = {
    "tanya-rahasia": { attr: "cha", dc: 14 - Math.floor(rep / 2), label: `Meminta rahasia ${npc.name}` },
    ancam: { attr: "cha", dc: 14, label: `Mengancam ${npc.name} (Intimidasi)` },
    negosiasi: { attr: "cha", dc: 12, label: `Bernegosiasi dengan ${npc.name}` },
    bohong: { attr: "cha", dc: 13, label: `Berbohong kepada ${npc.name} (Tipu Daya)` },
    bujuk: { attr: "cha", dc: 12 - Math.floor(rep / 2), label: `Membujuk ${npc.name} (Persuasi)` },
  };
  const c = conf[approach]!;
  const dice = d20Check(g, actor, c.attr, c.dc, c.label, { proficient: true });
  if (dice.success) {
    if (approach === "tanya-rahasia" || approach === "ancam" || approach === "bohong") {
      if (approach === "ancam") setRep(-2); else setRep(1);
      ev(g, "dialog", npc.name,
        `${approach === "ancam" ? `${npc.name} mundur selangkah, wajahnya pucat.` : `${npc.name} mencondongkan badan dan berbisik.`}\n\n"Baiklah... dengarkan baik-baik. ${npc.secret}"\n\nRahasia ${npc.name} terungkap.`,
        actor.id, dice);
      remember(g, "rahasia", `Rahasia ${npc.name}: ${npc.secret}`);
      awardXp(g, actor, 60, `rahasia ${npc.name}`);
    } else if (approach === "negosiasi") {
      setRep(1);
      const gold = 20 + rnd(30);
      changeGold(g, actor, gold, "negosiasi", `Negosiasi dengan ${npc.name}`);
      ev(g, "dialog", `Negosiasi dengan ${npc.name}`,
        `Kata-kata ${actor.name} meyakinkan. ${npc.name} mengangguk puas.\n\n"Kesepakatan yang adil. Ambil ini sebagai tanda hormatku."\n\n${actor.name} menerima ${gold} emas. Hubungan membaik.`,
        actor.id, dice);
      awardXp(g, actor, 40, "negosiasi berhasil");
    } else {
      setRep(2);
      ev(g, "dialog", `Membujuk ${npc.name}`,
        `${npc.name} tersentuh oleh kata-kata ${actor.name}.\n\n"Kau benar. Aku akan membantumu sebisaku. ${npc.info}"\n\nHubungan dengan ${npc.name} membaik pesat.`,
        actor.id, dice);
      awardXp(g, actor, 40, "persuasi berhasil");
    }
    const mq = currentMainQuest(g);
    if (mq && mq.task === "talk" && mq.npcId === npcId) await completeQuest(g, mq, actor);
  } else {
    setRep(approach === "ancam" || approach === "bohong" ? -3 : -1);
    ev(g, "dialog", npc.name,
      dice.fumble
        ? `${actor.name} salah bicara dengan fatal. Wajah ${npc.name} mengeras.\n\n"Keluar dari hadapanku. Sekarang."\n\nHubungan dengan ${npc.name} memburuk tajam.`
        : `${npc.name} menggeleng. "Tidak. Aku tidak bisa membantumu soal itu."\n\nHubungan sedikit memburuk. Coba pendekatan lain, atau perbaiki hubungan dengan membantunya.`,
      actor.id, dice);
    remember(g, "hubungan", `${actor.name} gagal ${approach} kepada ${npc.name}.`);
  }
}

// ---------- Combat ----------
async function startCombat(
  g: Game, actor: CharRow,
  groups: { monsterId: string; count: number }[],
  questId?: string,
  custom?: { name: string; hp: number; ac: number; atk: number; dmgDice: number; xp: number; gold: number },
) {
  if (g.combat && !g.combatEnded) throw new Error("Pertarungan sudah berlangsung!");
  const enemies: EnemyState[] = [];
  let n = 0;
  for (const grp of groups) {
    const m = monsterById(grp.monsterId);
    if (!m) continue;
    for (let i = 0; i < grp.count; i++) {
      n++;
      // Skala halus mengikuti tahap campaign agar tantangan tetap adil.
      const scale = 1 + Math.max(0, g.campaign.mainStage - 6) * 0.04;
      const hp = Math.round(m.hp * scale);
      enemies.push({
        uid: `e${n}-${m.id}`, monsterId: m.id,
        name: grp.count > 1 ? `${m.name} ${i + 1}` : m.name,
        hp, maxHp: hp, ac: m.ac, atk: m.atk, dmgDice: m.dmgDice,
        dmgCount: m.dmgCount, dmgBonus: m.dmgBonus, xp: m.xp, gold: m.gold,
        boss: m.boss ?? false, conditions: [], phase: 1, loot: m.loot,
      });
    }
  }
  if (custom) {
    enemies.push({
      uid: "e1-npc", monsterId: "npc", name: custom.name, hp: custom.hp, maxHp: custom.hp,
      ac: custom.ac, atk: custom.atk, dmgDice: custom.dmgDice, dmgCount: 1, dmgBonus: 2,
      xp: custom.xp, gold: custom.gold, boss: false, conditions: [], phase: 1,
    });
  }
  if (enemies.length === 0) throw new Error("Tidak ada musuh untuk dilawan di sini.");
  const order: OrderEntry[] = [];
  for (const c of g.chars.values()) {
    if (c.hp <= 0) c.hp = 1;
    order.push({ kind: "player", id: String(c.id), name: c.name, init: rnd(20) + attrMod(parseAttrs(c).dex) });
  }
  const companion = g.campaign.mode === "single" && g.world.flags["lyraJoined"]
    ? { name: "Lyra", hp: 26 + g.campaign.mainStage * 3, maxHp: 26 + g.campaign.mainStage * 3, ac: 13, atk: 5, dmgDice: 8 }
    : undefined;
  if (companion) order.push({ kind: "companion", id: "lyra", name: "Lyra", init: rnd(20) + 3 });
  for (const e of enemies) {
    const m = monsterById(e.monsterId);
    order.push({ kind: "enemy", id: e.uid, name: e.name, init: rnd(20) + attrMod(m?.dex ?? 12) });
  }
  order.sort((a, b) => b.init - a.init);
  const state: CombatState = { enemies, order, turnIndex: 0, round: 1, flags: {}, questId, companion };
  const [row] = await g.db.insert(schema.combatSessions)
    .values({ campaignId: g.campaign.id, state: JSON.stringify(state), status: "aktif" }).returning();
  g.combat = { id: row?.id ?? 0, state };
  g.combatDirty = true;
  g.combatEnded = false;
  ev(g, "combat", "Pertarungan Dimulai!",
    `${enemies.map((e) => `${e.name} (HP ${e.maxHp}, AC ${e.ac})`).join(", ")} menghadang party!\n\nUrutan inisiatif: ${order.map((o) => `${o.name} (${o.init})`).join(" → ")}`,
    actor.id);
  remember(g, "combat", `Pertarungan melawan ${enemies.map((e) => e.name).join(", ")} di ${locById(g.campaign.locationId)?.name ?? ""}.`);
  await advanceTurns(g);
}

function aliveEnemies(g: Game) { return g.combat?.state.enemies.filter((e) => e.hp > 0) ?? []; }
function alivePlayers(g: Game) { return [...g.chars.values()].filter((c) => c.hp > 0); }

async function endCombatVictory(g: Game, actor: CharRow) {
  const state = g.combat!.state;
  g.combatEnded = true;
  g.combatDirty = true;
  const totalXp = state.enemies.reduce((a, e) => a + e.xp, 0);
  const totalGold = state.enemies.reduce((a, e) => a + e.gold, 0);
  const members = [...g.chars.values()];
  const goldEach = Math.floor(totalGold / Math.max(1, members.length));
  for (const c of members) {
    awardXp(g, c, totalXp, "kemenangan pertarungan");
    if (goldEach > 0) changeGold(g, c, goldEach, "loot", "Jarahan pertarungan");
    const cond = (JSON.parse(c.conditions || "[]") as string[]).filter((x) => x !== "pingsan");
    c.conditions = JSON.stringify(cond);
    markDirty(g, c);
  }
  const lootNotes: string[] = [];
  for (const e of state.enemies) {
    if (e.loot && Math.random() < 0.7) {
      await addItem(g.db, actor.id, e.loot);
      lootNotes.push(`${actor.name} menemukan ${itemById(e.loot)?.name ?? e.loot} dari ${e.name}.`);
    } else if (Math.random() < 0.25) {
      const itemId = pick(["ramuan-penyembuh", "herbal-elf", "gulungan-api"]);
      await addItem(g.db, actor.id, itemId);
      lootNotes.push(`${actor.name} menemukan ${itemById(itemId)?.name ?? itemId}.`);
    }
  }
  ev(g, "combat", "Kemenangan!",
    `Party memenangkan pertarungan! Setiap anggota mendapat ${totalXp} XP${totalGold ? ` dan jarahan ${totalGold} emas dibagi rata` : ""}.${lootNotes.length ? `\n\n${lootNotes.join("\n")}` : ""}`,
    actor.id);
  remember(g, "combat", `Party menang melawan ${state.enemies.map((e) => e.name).join(", ")}.`);
  if (state.questId) {
    const quest = questById(state.questId);
    if (quest) await completeQuest(g, quest, actor);
  } else {
    const mq = currentMainQuest(g);
    if (mq && mq.task === "combat" && state.enemies.some((e) => e.monsterId === mq.monsterId)) {
      await completeQuest(g, mq, actor);
    }
  }
}

async function endCombatDefeat(g: Game, actor: CharRow) {
  g.combatEnded = true;
  g.combatDirty = true;
  for (const c of g.chars.values()) {
    const loss = Math.floor(c.gold * 0.1);
    if (loss > 0) changeGold(g, c, -loss, "kekalahan", "Kehilangan emas saat kalah");
    c.hp = Math.max(1, Math.floor(c.maxHp * 0.25));
    c.conditions = "[]";
    c.locationId = "ashenfall";
    markDirty(g, c);
  }
  g.campaign.locationId = "ashenfall";
  ev(g, "combat", "Party Tumbang...",
    `Kegelapan menelan pandangan kalian. Kalian terbangun di Desa Ashenfall — penduduk desa menemukan dan merawat kalian. Setiap anggota kehilangan 10% emas dan HP pulih sebagian.\n\nKael menatap kalian: "Segel tidak menunggu. Pulihkan diri, lalu kembali."`,
    actor.id);
  remember(g, "combat", "Party tumbang dan terbangun di Ashenfall.");
}

async function playerAc(g: Game, c: CharRow): Promise<number> {
  return computeAc(c, await inventoryOf(g.db, c.id));
}

async function enemyTurn(g: Game, enemy: EnemyState) {
  const state = g.combat!.state;
  if (enemy.conditions.includes("lumpuh")) {
    enemy.conditions = enemy.conditions.filter((x) => x !== "lumpuh");
    ev(g, "combat", enemy.name, `${enemy.name} lumpuh dan kehilangan gilirannya!`);
    return;
  }
  if (enemy.boss && enemy.phase === 1 && enemy.hp <= enemy.maxHp / 2) {
    enemy.phase = 2;
    enemy.atk += 2;
    enemy.dmgCount += 1;
    ev(g, "combat", `${enemy.name} — Fase Kedua!`,
      `${enemy.name} meraung! Kekuatannya meningkat: serangan lebih akurat dan kerusakan lebih besar. Hati-hati!`);
  }
  const players = alivePlayers(g);
  const targets: { kind: "player" | "companion"; char?: CharRow; name: string }[] =
    players.map((c) => ({ kind: "player" as const, char: c, name: c.name }));
  if (state.companion && state.companion.hp > 0 && Math.random() < 0.25) {
    targets.push({ kind: "companion", name: "Lyra" });
  }
  if (targets.length === 0) return;
  const m = monsterById(enemy.monsterId);
  const pattern = m?.pattern ?? "";
  let target = pick(targets);
  if (pattern.includes("paling rendah") || pattern.includes("terluka") || pattern.includes("lemah")) {
    const sorted = [...players].sort((a, b) => a.hp - b.hp);
    if (sorted[0]) target = { kind: "player", char: sorted[0], name: sorted[0].name };
  } else if (pattern.includes("penyihir")) {
    const caster = players.find((c) => ["mage", "warlock", "cleric", "bard"].includes(c.classId));
    if (caster) target = { kind: "player", char: caster, name: caster.name };
  } else if (pattern.includes("terkuat")) {
    const sorted = [...players].sort((a, b) => b.level - a.level);
    if (sorted[0]) target = { kind: "player", char: sorted[0], name: sorted[0].name };
  }
  const flags = target.char ? (state.flags[String(target.char.id)] ?? {}) : {};
  const disadvantage = Boolean(flags.dodge || flags.hidden || enemy.conditions.includes("terkutuk"));
  let rolls = [rnd(20)];
  if (disadvantage) rolls = [rnd(20), rnd(20)];
  const base = disadvantage ? Math.min(...rolls) : (rolls[0] ?? 10);
  const total = base + enemy.atk;
  const ac = target.char ? await playerAc(g, target.char) : (state.companion?.ac ?? 13);
  const crit = base === 20;
  const hit = crit || (base !== 1 && total >= ac);
  const dice: DiceDetail = {
    label: `Serangan ${enemy.name}`, formula: `d20 ${signed(enemy.atk)} vs AC ${ac}`,
    rolls, modifier: enemy.atk, total, dc: ac, success: hit, crit, fumble: base === 1,
  };
  g.diceLog.push({ characterId: null, label: dice.label, formula: dice.formula, rolls, total });
  if (!hit) {
    ev(g, "combat", enemy.name, `${enemy.name} menyerang ${target.name} tetapi meleset! (${total} vs AC ${ac})`, target.char?.id ?? null, dice);
    return;
  }
  const dmg = damageRoll(g, null, enemy.dmgCount, enemy.dmgDice, enemy.dmgBonus, `Kerusakan ${enemy.name}`, crit);
  if (target.char) {
    const c = target.char;
    c.hp -= dmg.total;
    let note = "";
    if (c.hp <= 0 && c.raceId === "orc" && !g.world.flags[`orcSave:${c.id}`]) {
      g.world.flags[`orcSave:${c.id}`] = true;
      c.hp = 1;
      note = `\n\nDaya Tahan Brutal! ${c.name} menolak tumbang dan bertahan dengan 1 HP!`;
    }
    if (c.hp <= 0) {
      c.hp = 0;
      const cond = JSON.parse(c.conditions || "[]") as string[];
      if (!cond.includes("pingsan")) cond.push("pingsan");
      c.conditions = JSON.stringify(cond);
      note += `\n\n${c.name} tumbang! Ia harus melakukan lemparan penyelamatan kematian pada gilirannya (3 berhasil = stabil, 3 gagal = gugur).`;
    }
    markDirty(g, c);
    ev(g, "combat", enemy.name,
      `${enemy.name} ${crit ? "menghantam dengan serangan kritis" : "menyerang"} ${target.name} sebesar ${dmg.total} kerusakan! HP ${target.name}: ${c.hp}/${c.maxHp}.${note}`,
      c.id, dice);
  } else if (state.companion) {
    state.companion.hp = Math.max(0, state.companion.hp - dmg.total);
    ev(g, "combat", enemy.name,
      `${enemy.name} menyerang Lyra sebesar ${dmg.total} kerusakan! HP Lyra: ${state.companion.hp}/${state.companion.maxHp}.${state.companion.hp <= 0 ? "\n\nLyra tumbang dan tidak bisa bertarung lagi di pertarungan ini!" : ""}`,
      null, dice);
  }
  g.combatDirty = true;
}

async function companionTurn(g: Game) {
  const state = g.combat!.state;
  if (!state.companion || state.companion.hp <= 0) return;
  const enemies = aliveEnemies(g);
  if (enemies.length === 0) return;
  const target = [...enemies].sort((a, b) => a.hp - b.hp)[0]!;
  const base = rnd(20);
  const total = base + state.companion.atk;
  const crit = base === 20;
  const hit = crit || (base !== 1 && total >= target.ac);
  const dice: DiceDetail = {
    label: "Serangan Lyra", formula: `d20 ${signed(state.companion.atk)} vs AC ${target.ac}`,
    rolls: [base], modifier: state.companion.atk, total, dc: target.ac, success: hit, crit, fumble: base === 1,
  };
  g.diceLog.push({ characterId: null, label: dice.label, formula: dice.formula, rolls: [base], total });
  if (!hit) {
    ev(g, "combat", "Lyra", `Lyra melepaskan anak panah ke ${target.name} tetapi meleset. "Maaf! Anginnya kencang!"`, null, dice);
    return;
  }
  const dmg = damageRoll(g, null, 1, state.companion.dmgDice, 3, "Kerusakan Lyra", crit);
  target.hp -= dmg.total;
  ev(g, "combat", "Lyra",
    `Anak panah Lyra menembus ${target.name} sebesar ${dmg.total} kerusakan!${target.hp <= 0 ? `\n\n${target.name} tumbang!` : ` HP ${target.name}: ${target.hp}/${target.maxHp}.`}`,
    null, dice);
  g.combatDirty = true;
}

// Jalankan giliran musuh/pendamping sampai giliran pemain berikutnya.
async function advanceTurns(g: Game) {
  let guard = 0;
  while (g.combat && !g.combatEnded && guard++ < 60) {
    const state = g.combat.state;
    if (aliveEnemies(g).length === 0) {
      const actor = [...g.chars.values()][0]!;
      await endCombatVictory(g, actor);
      return;
    }
    if (alivePlayers(g).length === 0) {
      const actor = [...g.chars.values()][0]!;
      await endCombatDefeat(g, actor);
      return;
    }
    const entry = state.order[state.turnIndex % state.order.length];
    if (!entry) return;
    if (entry.kind === "player") {
      const c = g.chars.get(Number(entry.id));
      if (c) {
        // Giliran pemain (termasuk yang pingsan untuk death save): berhenti.
        const flags = state.flags[entry.id];
        if (flags?.cooldowns) {
          for (const k of Object.keys(flags.cooldowns)) {
            flags.cooldowns[k] = Math.max(0, (flags.cooldowns[k] ?? 0) - 1);
          }
        }
        g.combatDirty = true;
        return;
      }
    } else if (entry.kind === "companion") {
      await companionTurn(g);
    } else {
      const enemy = state.enemies.find((e) => e.uid === entry.id);
      if (enemy && enemy.hp > 0) await enemyTurn(g, enemy);
    }
    state.turnIndex++;
    if (state.turnIndex % state.order.length === 0) state.round++;
    g.combatDirty = true;
  }
}
function nextTurn(g: Game) {
  if (!g.combat) return;
  const state = g.combat.state;
  state.turnIndex++;
  if (state.turnIndex % state.order.length === 0) state.round++;
  g.combatDirty = true;
}

interface CombatActionArgs {
  type: string; targetUid?: string; skillId?: string; itemId?: string; allyId?: number;
}
async function playerCombatAction(g: Game, actor: CharRow, args: CombatActionArgs) {
  if (!g.combat || g.combatEnded) throw new Error("Tidak ada pertarungan yang berlangsung.");
  const state = g.combat.state;
  const entry = state.order[state.turnIndex % state.order.length];
  if (!entry || entry.kind !== "player" || Number(entry.id) !== actor.id) {
    throw new Error(`Belum giliranmu. Sekarang giliran ${entry?.name ?? "pemain lain"}.`);
  }
  const flags: CombatFlags = state.flags[String(actor.id)] ?? {};
  state.flags[String(actor.id)] = flags;
  const attrs = parseAttrs(actor);
  const cls = classOf(actor);
  const targetEnemy = () => {
    const e = state.enemies.find((x) => x.uid === args.targetUid && x.hp > 0) ?? aliveEnemies(g)[0];
    if (!e) throw new Error("Tidak ada musuh yang tersisa.");
    return e;
  };
  const attackRoll = (attr: AttrKey, targetAc: number, label: string, autoHit = false) => {
    const adv = Boolean(flags.advantage || flags.hidden);
    const dice = d20Check(g, actor, attr, targetAc, label, { proficient: true, advantage: adv });
    if (autoHit) { dice.success = true; }
    flags.advantage = false;
    flags.hidden = false;
    return dice;
  };

  if (actor.hp <= 0 && args.type !== "deathSave") {
    throw new Error("Kamu pingsan! Lakukan lemparan penyelamatan kematian.");
  }

  switch (args.type) {
    case "deathSave": {
      if (actor.hp > 0) throw new Error("Kamu tidak sedang sekarat.");
      const base = rnd(20);
      const dice: DiceDetail = {
        label: "Penyelamatan Kematian", formula: "d20 vs DC 10", rolls: [base],
        modifier: 0, total: base, dc: 10, success: base >= 10, crit: base === 20, fumble: base === 1,
      };
      g.diceLog.push({ characterId: actor.id, label: dice.label, formula: dice.formula, rolls: [base], total: base });
      if (base === 20) {
        actor.hp = 1;
        flags.deathSuccess = 0; flags.deathFail = 0;
        actor.conditions = JSON.stringify((JSON.parse(actor.conditions || "[]") as string[]).filter((x) => x !== "pingsan"));
        ev(g, "combat", actor.name, `${actor.name} bangkit dengan tekad luar biasa! HP kembali 1.`, actor.id, dice);
      } else if (base >= 10) {
        flags.deathSuccess = (flags.deathSuccess ?? 0) + 1;
        if (flags.deathSuccess >= 3) {
          actor.hp = 1; flags.deathSuccess = 0; flags.deathFail = 0;
          actor.conditions = JSON.stringify((JSON.parse(actor.conditions || "[]") as string[]).filter((x) => x !== "pingsan"));
          ev(g, "combat", actor.name, `${actor.name} stabil dan sadar kembali dengan 1 HP!`, actor.id, dice);
        } else {
          ev(g, "combat", actor.name, `${actor.name} bertahan di ambang kematian. Berhasil ${flags.deathSuccess}/3, gagal ${flags.deathFail ?? 0}/3.`, actor.id, dice);
        }
      } else {
        flags.deathFail = (flags.deathFail ?? 0) + (base === 1 ? 2 : 1);
        if (flags.deathFail >= 3) {
          ev(g, "combat", actor.name, `${actor.name} gugur... tetapi segel menolak membiarkannya pergi. Ia akan terbangun di Ashenfall setelah pertarungan.`, actor.id, dice);
          flags.deathSuccess = 0; flags.deathFail = 0;
          actor.hp = 0;
          // Tandai gugur: dikeluarkan dari urutan efektif lewat hp 0 + flag.
          g.world.flags[`gugur:${actor.id}`] = true;
        } else {
          ev(g, "combat", actor.name, `${actor.name} semakin lemah. Berhasil ${flags.deathSuccess ?? 0}/3, gagal ${flags.deathFail}/3.`, actor.id, dice);
        }
      }
      markDirty(g, actor);
      break;
    }
    case "attack": {
      const enemy = targetEnemy();
      const inv = await inventoryOf(g.db, actor.id);
      const weaponRow = inv.find((i) => i.equipped === 1 && itemById(i.itemId)?.slot === "weapon");
      const weapon = weaponRow ? itemById(weaponRow.itemId) : undefined;
      const attr = weapon?.dmgAttr ?? cls.primary;
      const dice = attackRoll(attr, enemy.ac, `Serangan ${actor.name} ke ${enemy.name}`);
      if (dice.success) {
        const dmg = damageRoll(g, actor, weapon?.dmgCount ?? 1, weapon?.dmgDice ?? 4,
          attrMod(attrs[attr]), `Kerusakan ${weapon?.name ?? "tangan kosong"}`, dice.crit);
        enemy.hp -= dmg.total;
        ev(g, "combat", actor.name,
          `${actor.name} ${dice.crit ? "menghantam dengan serangan KRITIS" : "menyerang"} ${enemy.name} dengan ${weapon?.name ?? "tangan kosong"} sebesar ${dmg.total} kerusakan!${enemy.hp <= 0 ? `\n\n${enemy.name} tumbang!` : ` HP ${enemy.name}: ${enemy.hp}/${enemy.maxHp}.`}`,
          actor.id, dice);
      } else {
        ev(g, "combat", actor.name,
          dice.fumble
            ? `${actor.name} terpeleset saat menyerang ${enemy.name}! Serangan gagal total.`
            : `Serangan ${actor.name} ke ${enemy.name} meleset (${dice.total} vs AC ${enemy.ac}).`,
          actor.id, dice);
      }
      break;
    }
    case "skill": {
      const skill = cls.skills.find((s) => s.id === args.skillId);
      if (!skill) throw new Error("Skill tidak dikenal untuk kelasmu.");
      if (actor.level < skill.level) throw new Error(`${skill.name} terbuka pada level ${skill.level}.`);
      if (skill.resource === "slot") {
        if (actor.spellSlotsUsed >= spellSlotsMax(cls, actor.level)) {
          throw new Error("Slot sihir habis! Istirahat panjang untuk memulihkannya.");
        }
        actor.spellSlotsUsed += 1;
        markDirty(g, actor);
      }
      if (skill.resource === "cooldown") {
        flags.cooldowns = flags.cooldowns ?? {};
        if ((flags.cooldowns[skill.id] ?? 0) > 0) throw new Error(`${skill.name} masih cooldown ${flags.cooldowns[skill.id]} giliran lagi.`);
        flags.cooldowns[skill.id] = skill.cooldown ?? 3;
      }
      const attr = skill.attr ?? cls.primary;
      if (skill.kind === "heal") {
        const ally = args.allyId ? g.chars.get(args.allyId) : actor;
        if (!ally) throw new Error("Target penyembuhan tidak ditemukan.");
        const heal = damageRoll(g, actor, skill.diceCount ?? 1, skill.dice ?? 8, attrMod(attrs[attr]), skill.name);
        ally.hp = Math.min(ally.maxHp, Math.max(0, ally.hp) + heal.total);
        if (ally.hp > 0) ally.conditions = JSON.stringify((JSON.parse(ally.conditions || "[]") as string[]).filter((x) => x !== "pingsan"));
        markDirty(g, ally);
        ev(g, "combat", actor.name, `${actor.name} menggunakan ${skill.name}! ${ally.name} memulihkan ${heal.total} HP (HP: ${ally.hp}/${ally.maxHp}).`, actor.id, heal);
      } else if (skill.kind === "buff") {
        flags.advantage = true;
        flags.hidden = true;
        ev(g, "combat", actor.name, `${actor.name} menggunakan ${skill.name} dan melebur ke bayangan. Serangan berikutnya berkeunggulan dan musuh sulit mengenainya.`, actor.id);
      } else {
        const enemy = targetEnemy();
        const autoHit = skill.id === "peluru-sihir";
        const dice = attackRoll(attr, enemy.ac, `${skill.name} ke ${enemy.name}`, autoHit);
        if (dice.success) {
          const dmg = damageRoll(g, actor, skill.diceCount ?? 1, skill.dice ?? 6, attrMod(attrs[attr]), skill.name, dice.crit);
          enemy.hp -= dmg.total;
          let extra = "";
          if (skill.kind === "control" && enemy.hp > 0) {
            const save = rnd(20) + 2;
            if (save < 10 + profBonus(actor.level) + attrMod(attrs[attr])) {
              enemy.conditions.push("lumpuh");
              extra = `\n\n${enemy.name} lumpuh dan akan kehilangan giliran berikutnya!`;
            }
          }
          ev(g, "combat", actor.name,
            `${actor.name} menggunakan ${skill.name}! ${enemy.name} menerima ${dmg.total} kerusakan.${enemy.hp <= 0 ? `\n\n${enemy.name} tumbang!` : ` HP ${enemy.name}: ${enemy.hp}/${enemy.maxHp}.`}${extra}`,
            actor.id, dice);
        } else {
          ev(g, "combat", actor.name, `${skill.name} ${actor.name} meleset dari ${enemy.name} (${dice.total} vs AC ${enemy.ac}).`, actor.id, dice);
        }
      }
      break;
    }
    case "item": {
      const item = itemById(args.itemId ?? "");
      if (!item) throw new Error("Item tidak dikenal.");
      if (!(await hasItem(g.db, actor.id, item.id))) throw new Error(`Kamu tidak memiliki ${item.name}.`);
      if (item.healDice) {
        const ally = args.allyId ? g.chars.get(args.allyId) : actor;
        if (!ally) throw new Error("Target tidak ditemukan.");
        await removeItem(g.db, actor.id, item.id);
        const heal = damageRoll(g, actor, item.healCount ?? 2, item.healDice, 2, item.name);
        ally.hp = Math.min(ally.maxHp, Math.max(0, ally.hp) + heal.total);
        if (ally.hp > 0) ally.conditions = JSON.stringify((JSON.parse(ally.conditions || "[]") as string[]).filter((x) => x !== "pingsan"));
        markDirty(g, ally);
        ev(g, "combat", actor.name, `${actor.name} menggunakan ${item.name} pada ${ally.name}. HP pulih ${heal.total} (HP: ${ally.hp}/${ally.maxHp}).`, actor.id, heal);
      } else if (item.dmgDice) {
        const enemy = targetEnemy();
        await removeItem(g.db, actor.id, item.id);
        const dice = attackRoll(item.dmgAttr ?? "int", enemy.ac, `${item.name} ke ${enemy.name}`);
        if (dice.success) {
          const dmg = damageRoll(g, actor, item.dmgCount ?? 1, item.dmgDice, 0, item.name, dice.crit);
          enemy.hp -= dmg.total;
          ev(g, "combat", actor.name, `${actor.name} membaca ${item.name}! ${enemy.name} menerima ${dmg.total} kerusakan.${enemy.hp <= 0 ? `\n\n${enemy.name} tumbang!` : ""}`, actor.id, dice);
        } else {
          ev(g, "combat", actor.name, `${item.name} ${actor.name} meleset dari ${enemy.name}. Gulungan terbakar sia-sia.`, actor.id, dice);
        }
      } else {
        throw new Error(`${item.name} tidak bisa digunakan dalam pertarungan.`);
      }
      break;
    }
    case "dodge":
      flags.dodge = true;
      ev(g, "combat", actor.name, `${actor.name} mengambil posisi menghindar. Serangan musuh terhadapnya berkerugian sampai giliran berikutnya.`, actor.id);
      break;
    case "dash":
      flags.advantage = true;
      ev(g, "combat", actor.name, `${actor.name} berlari mengambil posisi unggul. Serangan berikutnya berkeunggulan.`, actor.id);
      break;
    case "hide": {
      const dice = d20Check(g, actor, "dex", 13, `${actor.name} bersembunyi`, { proficient: true, advantage: actor.raceId === "darkelf" });
      if (dice.success) {
        flags.hidden = true;
        flags.advantage = true;
        ev(g, "combat", actor.name, `${actor.name} menghilang dari pandangan musuh. Serangan berikutnya berkeunggulan.`, actor.id, dice);
      } else {
        ev(g, "combat", actor.name, `${actor.name} mencoba bersembunyi tetapi tetap terlihat.`, actor.id, dice);
      }
      break;
    }
    case "help": {
      const ally = args.allyId && args.allyId !== actor.id ? g.chars.get(args.allyId) : actor;
      if (!ally) throw new Error("Sekutu tidak ditemukan.");
      const allyFlags: CombatFlags = state.flags[String(ally.id)] ?? {};
      allyFlags.advantage = true;
      state.flags[String(ally.id)] = allyFlags;
      ev(g, "combat", actor.name, `${actor.name} membantu ${ally.name === actor.name ? "dirinya mengambil posisi" : ally.name}. Serangan ${ally.name} berikutnya berkeunggulan.`, actor.id);
      break;
    }
    case "interact": {
      const dice = d20Check(g, actor, "int", 12, `${actor.name} memanfaatkan lingkungan`, { proficient: true });
      if (dice.success) {
        const enemy = targetEnemy();
        const dmg = damageRoll(g, actor, 1, 8, 0, "Lingkungan");
        enemy.hp -= dmg.total;
        ev(g, "combat", actor.name, `${actor.name} memanfaatkan lingkungan — reruntuhan jatuh menimpa ${enemy.name} sebesar ${dmg.total} kerusakan!${enemy.hp <= 0 ? `\n\n${enemy.name} tumbang!` : ""}`, actor.id, dice);
      } else {
        ev(g, "combat", actor.name, `${actor.name} mencoba memanfaatkan lingkungan tetapi tidak menemukan celah.`, actor.id, dice);
      }
      break;
    }
    case "disengage":
    case "flee": {
      const dc = 11 + aliveEnemies(g).length;
      const dice = d20Check(g, actor, "dex", dc, `${actor.name} melarikan diri`, { proficient: true });
      if (dice.success) {
        g.combatEnded = true;
        g.combatDirty = true;
        ev(g, "combat", actor.name, `${actor.name} memimpin party melarikan diri dari pertarungan! Kalian selamat, tetapi musuh masih berkeliaran di sini.`, actor.id, dice);
        remember(g, "combat", "Party melarikan diri dari pertarungan.");
              return;
      }
      ev(g, "combat", actor.name, `${actor.name} mencoba kabur tetapi jalan keluar terhalang!`, actor.id, dice);
      break;
    }
    default:
      throw new Error("Tindakan pertarungan tidak dikenal.");
  }
  g.combatDirty = true;
  if (aliveEnemies(g).length === 0) {
    await endCombatVictory(g, actor);
    return;
  }
  nextTurn(g);
  await advanceTurns(g);
}

// ---------- Istirahat ----------
async function rest(g: Game, actor: CharRow, kind: "pendek" | "panjang") {
  if (g.combat && !g.combatEnded) throw new Error("Tidak bisa istirahat saat pertarungan!");
  const loc = locById(g.campaign.locationId);
  const safe = loc?.type === "desa" || loc?.type === "kota";
  const ambushChance = safe ? 0 : kind === "panjang" ? 0.4 : 0.25;
  if (kind === "panjang") {
    for (const c of g.chars.values()) {
      c.hp = c.maxHp;
      c.spellSlotsUsed = 0;
      c.conditions = "[]";
      markDirty(g, c);
    }
    delete g.world.flags[`orcSave:${actor.id}`];
    ev(g, "istirahat", "Istirahat Panjang",
      `Party beristirahat panjang di ${loc?.name ?? "sini"}. HP pulih penuh, slot sihir kembali, dan kondisi buruk hilang.${safe ? "" : " Tidur di tempat berbahaya selalu berisiko..."}`,
      actor.id);
  } else {
    const cls = classOf(actor);
    const heal = damageRoll(g, actor, 1, cls.hitDie, attrMod(parseAttrs(actor).con), "Istirahat Pendek");
    actor.hp = Math.min(actor.maxHp, actor.hp + heal.total);
    markDirty(g, actor);
    ev(g, "istirahat", "Istirahat Pendek",
      `${actor.name} beristirahat sejenak dan memulihkan ${heal.total} HP (HP: ${actor.hp}/${actor.maxHp}).`,
      actor.id, heal);
  }
  if (loc && loc.monsters.length > 0 && Math.random() < ambushChance) {
    ev(g, "bahaya", "Penyergapan Saat Istirahat!", `Sesuatu menyerang saat party lengah di ${loc.name}!`, actor.id);
    await startCombat(g, actor, [{ monsterId: pick(loc.monsters), count: 1 }]);
  }
}

// ---------- Tujuan quest ----------
async function runObjective(g: Game, actor: CharRow, quest: Quest, endingId?: string) {
  const loc = locById(quest.locationId);
  if (g.campaign.locationId !== quest.locationId) {
    throw new Error(`Tujuan quest berada di ${loc?.name ?? quest.locationId}. Pergi ke sana dulu lewat Peta Dunia.`);
  }
  switch (quest.task) {
    case "travel":
      await completeQuest(g, quest, actor);
      return;
    case "talk":
      if (!quest.npcId) throw new Error("Quest ini tidak memiliki NPC tujuan.");
      await talkTo(g, actor, quest.npcId, "bicara");
      if ((await questStatus(g, quest.id)) !== "selesai") await completeQuest(g, quest, actor);
      return;
    case "explore":
      await explore(g, actor);
      if ((await questStatus(g, quest.id)) !== "selesai") {
        // Eksplorasi tujuan quest selalu memberi kemajuan setelah usaha sungguhan.
        ev(g, "quest", quest.title, `Usaha ${actor.name} membuahkan hasil untuk tujuan: ${quest.objective}`, actor.id);
        await completeQuest(g, quest, actor);
      }
      return;
    case "check": {
      const dice = d20Check(g, actor, quest.attr ?? "wis", quest.dc ?? 12, quest.actionLabel, { proficient: true });
      if (dice.success) {
        ev(g, "quest", quest.title,
          `${actor.name} berhasil: ${quest.objective}${dice.crit ? "\n\nKeberhasilan luar biasa! Segel berdenyut menyambutmu." : ""}`,
          actor.id, dice);
        if (dice.crit) awardXp(g, actor, 50, "keberhasilan kritis quest");
        await completeQuest(g, quest, actor);
      } else {
        const dmg = dice.fumble ? rnd(6) : 0;
        if (dmg > 0) { actor.hp = Math.max(1, actor.hp - dmg); markDirty(g, actor); }
        ev(g, "quest", quest.title,
          dice.fumble
            ? `Energi segel menolak ${actor.name} dengan keras! Ia menerima ${dmg} kerusakan. Pulihkan diri dan coba lagi — atau minta anggota party lain mencoba dengan atribut berbeda.`
            : `${actor.name} belum berhasil: ${quest.objective} (hasil ${dice.total} vs DC ${quest.dc ?? 12}). Coba lagi, istirahat dulu, atau gunakan tindakan bebas untuk mencari cara lain.`,
          actor.id, dice);
      }
      return;
    }
    case "combat":
      if (!quest.monsterId) throw new Error("Quest ini tidak memiliki monster tujuan.");
      ev(g, "quest", quest.title, `${quest.desc}\n\n${actor.name} menghadapi tujuan quest!`, actor.id);
      await startCombat(g, actor, [{ monsterId: quest.monsterId, count: quest.monsterCount ?? 1 }], quest.id);
      return;
    case "ending": {
      const ending = ENDINGS.find((e) => e.id === endingId);
      if (!ending) throw new Error("Pilih akhir cerita: segel ulang, hancurkan segel, atau kuasai Abyss.");
      g.world.ending = ending.id;
      g.world.choices.push(ending.title);
      g.campaign.status = "selesai";
      ev(g, "akhir", `Akhir Cerita: ${ending.title}`, ending.text, actor.id);
      remember(g, "pilihan", `Pilihan terakhir: ${ending.title}.`);
      await completeQuest(g, quest, actor);
      ev(g, "akhir", "The Forgotten Prophecy — Selesai",
        "Campaign selesai. Terima kasih sudah memainkan Legends of Eldoria. Kamu masih bisa menjelajahi dunia, menyelesaikan quest sampingan, atau memulai campaign baru dengan karakter lain untuk akhir yang berbeda.",
        actor.id);
      return;
    }
  }
}

// ---------- Tindakan bebas (penafsir DM) ----------
async function freeText(g: Game, actor: CharRow, raw: string) {
  const text = raw.trim();
  const lower = text.toLowerCase();
  const loc = locById(g.campaign.locationId);
  ev(g, "pemain", actor.name, `"${text}"`, actor.id);

  // Pergi ke lokasi yang disebut namanya.
  if (/(pergi|berjalan|menuju|berangkat|jalan ke|pindah)/.test(lower)) {
    const dest = ALL_LOCATIONS.find((l) => lower.includes(l.name.toLowerCase()))
      ?? (() => {
        const region = REGIONS.find((r) => lower.includes(r.name.toLowerCase()));
        return region?.locations[0] ? ALL_LOCATIONS.find((l) => l.id === region.locations[0]!.id) : undefined;
      })();
    if (dest && dest.id !== g.campaign.locationId) {
      await travelTo(g, actor, dest.id);
      return;
    }
    if (dest) {
      ev(g, "narasi", "Dungeon Master", `Kalian sudah berada di ${dest.name}. ${dest.desc}`, actor.id);
      return;
    }
  }
  // NPC yang disebut.
  const npc = (loc?.npcs ?? []).map((id) => npcById(id)).find((n) => n && lower.includes(n.name.split(",")[0]!.toLowerCase()));
  if (npc) {
    if (/(serang|bunuh|hajar|pukul)/.test(lower)) return talkTo(g, actor, npc.id, "serang");
    if (/(ancam)/.test(lower)) return talkTo(g, actor, npc.id, "ancam");
    if (/(negosiasi|tawar)/.test(lower)) return talkTo(g, actor, npc.id, "negosiasi");
    if (/(bohong|tipu|dusta)/.test(lower)) return talkTo(g, actor, npc.id, "bohong");
    if (/(bujuk|rayu|yakinkan)/.test(lower)) return talkTo(g, actor, npc.id, "bujuk");
    if (/(bantu|tolong)/.test(lower)) return talkTo(g, actor, npc.id, "bantu");
    if (/(rahasia|sembunyi.*tahu|sebenarnya)/.test(lower)) return talkTo(g, actor, npc.id, "tanya-rahasia");
    if (/(bicara|tanya|ngobrol|halo|hai)/.test(lower)) return talkTo(g, actor, npc.id, "bicara");
  }
  if (/(serang|bunuh|hajar|lawan)/.test(lower)) {
    if (g.combat && !g.combatEnded) throw new Error("Pertarungan berlangsung — gunakan tombol tindakan pertarungan pada giliranmu.");
    const monsterId = loc?.monsters[0];
    if (monsterId) {
      ev(g, "narasi", "Dungeon Master", `${actor.name} mencari musuh di ${loc?.name}... dan menemukannya!`, actor.id);
      await startCombat(g, actor, [{ monsterId, count: 1 }]);
      return;
    }
    ev(g, "narasi", "Dungeon Master", `Tidak ada musuh di ${loc?.name ?? "sini"} untuk diserang. Tempat ini aman untuk saat ini.`, actor.id);
    return;
  }
  if (/(istirahat|tidur|berkemah)/.test(lower)) {
    await rest(g, actor, /(panjang|tidur|berkemah|semalam)/.test(lower) ? "panjang" : "pendek");
    return;
  }
  if (/(selidiki|periksa|cari|lihat|amati|jelajah|eksplor)/.test(lower)) {
    await explore(g, actor);
    return;
  }
  if (/(minum|makan).*(ramuan|obat)/.test(lower) || lower.includes("ramuan penyembuh")) {
    if (await hasItem(g.db, actor.id, "ramuan-penyembuh")) {
      await removeItem(g.db, actor.id, "ramuan-penyembuh");
      const heal = damageRoll(g, actor, 2, 4, 2, "Ramuan Penyembuh");
      actor.hp = Math.min(actor.maxHp, actor.hp + heal.total);
      markDirty(g, actor);
      ev(g, "item", actor.name, `${actor.name} meminum Ramuan Penyembuh dan memulihkan ${heal.total} HP (HP: ${actor.hp}/${actor.maxHp}).`, actor.id, heal);
    } else {
      ev(g, "narasi", "Dungeon Master", `${actor.name} merogoh tasnya... tidak ada ramuan penyembuh. Beli di toko atau racik di tempat alkimia.`, actor.id);
    }
    return;
  }
  if (/(lari|kabur|melarikan)/.test(lower)) {
    if (g.combat && !g.combatEnded) return playerCombatAction(g, actor, { type: "flee" });
    const dice = d20Check(g, actor, "dex", 10, `${actor.name} berlari`, { proficient: true });
    ev(g, "narasi", "Dungeon Master",
      dice.success ? `${actor.name} berlari cepat mengelilingi ${loc?.name} dan tiba dengan napas terengah tetapi aman.` : `${actor.name} tersandung saat berlari. Untung tidak ada yang melihat... kecuali party.`,
      actor.id, dice);
    return;
  }
  // Pemeriksaan kemampuan berdasarkan kata kunci tindakan.
  const intents: { re: RegExp; attr: AttrKey; dc: number; label: string; ok: string; fail: string }[] = [
    { re: /(curi|copet|mencuri|ambil diam)/, attr: "dex", dc: 14, label: "Mencuri", ok: "Tanganmu bergerak lebih cepat dari mata yang mengawasi. Kantongmu bertambah berat.", fail: "Sebuah tangan menangkap pergelanganmu. \"Hei!\" Reputasimu di wilayah ini memburuk." },
    { re: /(sembunyi|mengendap|diam-diam)/, attr: "dex", dc: 12, label: "Bersembunyi", ok: "Kau melebur ke bayangan. Tidak ada yang menyadari keberadaanmu.", fail: "Ranting patah di bawah kakimu. Semua mata menoleh." },
    { re: /(jebakan|perangkap)/, attr: "int", dc: 12, label: "Membuat jebakan", ok: "Jebakanmu terpasang rapi dan mematikan. Musuh berikutnya akan menyesal.", fail: "Jebakanmu berderit dan runtuh sebelum selesai." },
    { re: /(sihir|mantra|cast|rapal)/, attr: classOf(actor).caster ? classOf(actor).primary : "int", dc: 13, label: "Menggunakan sihir", ok: "Energi arkana berdenyut dan menuruti kehendakmu. Udara bergetar dengan kemungkinan.", fail: "Sihirnya buyar menjadi percikan tak berguna. Segel yang melemah mengacaukan aliran sihir." },
    { re: /(buka kunci|gembok|kunci)/, attr: "dex", dc: 14, label: "Membuka kunci", ok: "Klik. Kunci terbuka. Di baliknya ada sesuatu yang berharga.", fail: "Kuncinya menolak. Mekanismenya lebih rumit dari dugaan." },
    { re: /(panjat|lompat|berenang|angkat|dorong|dobrak)/, attr: "str", dc: 12, label: "Usaha fisik", ok: "Ototmu bekerja dan rintangan itu terlewati.", fail: "Rintangan itu lebih kuat darimu kali ini." },
    { re: /(berdoa|meditasi|semedi)/, attr: "wis", dc: 10, label: "Berdoa", ok: "Ketenangan menyelimutimu. Luka dan lelah terasa lebih ringan.", fail: "Pikiranmu terlalu gaduh untuk mendengar apa pun." },
    { re: /(beli|jual|dagang|tawar)/, attr: "cha", dc: 11, label: "Berdagang", ok: "Pedagang setempat terkesan. Gunakan panel Toko untuk bertransaksi dengan harga terbaik.", fail: "Pedagang menggeleng. Harga tetap harga." },
  ];
  for (const intent of intents) {
    if (intent.re.test(lower)) {
      const adv = intent.label === "Membuka kunci" && (await hasItem(g.db, actor.id, "peralatan-maling"));
      const dice = d20Check(g, actor, intent.attr, intent.dc, `${intent.label}: "${text.slice(0, 60)}"`, { proficient: true, advantage: adv });
      if (dice.success) {
        let extra = "";
        if (intent.label === "Mencuri" || intent.label === "Membuka kunci") {
          const gold = 15 + rnd(45);
          changeGold(g, actor, gold, "loot", intent.label);
          extra = `\n\n${actor.name} mendapatkan ${gold} emas.`;
        }
        if (intent.label === "Berdoa") {
          const heal = rnd(6);
          actor.hp = Math.min(actor.maxHp, actor.hp + heal);
          markDirty(g, actor);
          extra = `\n\n${actor.name} memulihkan ${heal} HP.`;
        }
        if (intent.label === "Membuat jebakan") g.world.flags[`jebakan:${g.campaign.locationId}`] = true;
        awardXp(g, actor, dice.crit ? 60 : 30, intent.label.toLowerCase());
        ev(g, "narasi", "Dungeon Master", `${actor.name} ${text.charAt(0).toLowerCase()}${text.slice(1)}\n\n${intent.ok}${extra}`, actor.id, dice);
      } else {
        if (intent.label === "Mencuri" && loc) {
          g.world.regionRep[loc.regionId] = clamp((g.world.regionRep[loc.regionId] ?? 0) - 2, -10, 10);
        }
        ev(g, "narasi", "Dungeon Master", `${actor.name} mencoba: ${text}\n\n${intent.fail}`, actor.id, dice);
      }
      return;
    }
  }
  // Tindakan bebas lain: pemeriksaan umum, dunia tetap merespons.
  const attr: AttrKey = /(kuat|paksa)/.test(lower) ? "str"
    : /(cepat|lincah)/.test(lower) ? "dex"
    : /(pikir|ingat|tahu)/.test(lower) ? "int"
    : /(rasa|dengar|cium)/.test(lower) ? "wis" : "cha";
  const dice = d20Check(g, actor, attr, 12, `Tindakan bebas: "${text.slice(0, 60)}"`, { proficient: true });
  const mq = currentMainQuest(g);
  if (dice.success) {
    awardXp(g, actor, 25, "tindakan bebas berhasil");
    ev(g, "narasi", "Dungeon Master",
      `${actor.name} ${text.charAt(0).toLowerCase()}${text.slice(1)}\n\n${pick([
        "Dunia merespons. Sesuatu berubah — kecil, tetapi nyata — karena tindakanmu.",
        "Berhasil. Orang-orang di sekitarmu memperhatikan dengan campuran kagum dan waspada.",
        "Tindakanmu membuahkan hasil. Eldoria mengingat siapa yang berani bertindak.",
      ])}${mq ? `\n\nQuest utama saat ini: ${mq.title} — ${mq.objective} (di ${locById(mq.locationId)?.name}).` : ""}`,
      actor.id, dice);
  } else {
    ev(g, "narasi", "Dungeon Master",
      `${actor.name} mencoba: ${text}\n\n${pick([
        "Tidak berhasil kali ini. Dunia Eldoria tidak selalu menuruti keinginan petualang.",
        "Usahamu gagal, tetapi kegagalan pun mengajarkan sesuatu. Coba pendekatan lain.",
        "Hasilnya tidak seperti yang diharapkan. Segel yang melemah membuat segalanya tak menentu.",
      ])}${mq ? `\n\nQuest utama saat ini: ${mq.title} — ${mq.objective} (di ${locById(mq.locationId)?.name}).` : ""}`,
      actor.id, dice);
  }
}

// ---------- Actions ----------
const attrsSchema = z.object({
  str: z.number().int().min(8).max(15), dex: z.number().int().min(8).max(15),
  con: z.number().int().min(8).max(15), int: z.number().int().min(8).max(15),
  wis: z.number().int().min(8).max(15), cha: z.number().int().min(8).max(15),
});

export const Actions = {
  getHome: defineAction({
    description: "Mengambil karakter dan campaign milik pemain yang sedang masuk.",
    request: z.object({}),
    response: z.any(),
    async handler(ctx) {
      const playerId = await ensurePlayer(ctx);
      const db = ctx.db<typeof schema>();
      const chars = await db.select().from(schema.characters)
        .where(eq(schema.characters.playerId, playerId)).orderBy(asc(schema.characters.id));
      const characters = [];
      for (const c of chars) characters.push(charView(c, await inventoryOf(db, c.id)));
      const memberships = await db.select().from(schema.campaignMembers)
        .where(eq(schema.campaignMembers.playerId, playerId));
      const campaigns = [];
      for (const m of memberships) {
        const rows = await db.select().from(schema.campaigns).where(eq(schema.campaigns.id, m.campaignId));
        const camp = rows[0];
        if (!camp) continue;
        const memberRows = await db.select().from(schema.campaignMembers)
          .where(eq(schema.campaignMembers.campaignId, camp.id));
        campaigns.push({
          id: camp.id, code: camp.code, name: camp.name, mode: camp.mode,
          status: camp.status, locationId: camp.locationId, mainStage: camp.mainStage,
          memberCount: memberRows.length, myCharacterId: m.characterId,
          isHost: camp.hostPlayerId === playerId,
          updatedAt: camp.updatedAt.toISOString(),
        });
      }
      campaigns.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return { playerId, characters, campaigns };
    },
  }),

  createCharacter: defineAction({
    description: "Membuat karakter baru dengan validasi point-buy atribut di server.",
    request: z.object({
      name: z.string().trim().min(1, "Nama karakter wajib diisi.").max(40),
      gender: z.string().trim().max(30).default(""),
      appearance: z.string().trim().max(300).default(""),
      personality: z.string().trim().max(300).default(""),
      raceId: z.string(), classId: z.string(), backgroundId: z.string(),
      attrs: attrsSchema,
    }),
    response: z.any(),
    async handler(ctx, args) {
      const playerId = await ensurePlayer(ctx);
      const db = ctx.db<typeof schema>();
      const race = RACES.find((r) => r.id === args.raceId);
      const cls = CLASSES.find((c) => c.id === args.classId);
      const bg = BACKGROUNDS.find((b) => b.id === args.backgroundId);
      if (!race || !cls || !bg) throw new Error("Ras, kelas, atau latar belakang tidak dikenal.");
      let cost = 0;
      const finalAttrs = {} as Attrs;
      for (const k of ATTR_KEYS) {
        cost += POINT_COST[args.attrs[k]] ?? 99;
        finalAttrs[k] = args.attrs[k] + (race.bonus[k] ?? 0);
      }
      if (cost > POINT_BUDGET) throw new Error(`Distribusi atribut melebihi ${POINT_BUDGET} poin (terpakai ${cost}).`);
      const maxHp = maxHpFor({ classId: cls.id, raceId: race.id }, finalAttrs, 1);
      const [row] = await db.insert(schema.characters).values({
        playerId, name: args.name, gender: args.gender, appearance: args.appearance,
        personality: args.personality, raceId: race.id, classId: cls.id, backgroundId: bg.id,
        level: 1, xp: 0, hp: maxHp, maxHp, gold: bg.gold,
        attrs: JSON.stringify(finalAttrs), locationId: "ashenfall",
      }).returning();
      if (!row) throw new Error("Gagal membuat karakter.");
      const starting = [...cls.startingItems, bg.item];
      const equippedSlots = new Set<string>();
      for (const itemId of starting) {
        const item = itemById(itemId);
        const equip = item?.slot && !equippedSlots.has(item.slot) ? 1 : 0;
        if (item?.slot && equip) equippedSlots.add(item.slot);
        const existing = await db.select().from(schema.inventory)
          .where(and(eq(schema.inventory.characterId, row.id), eq(schema.inventory.itemId, itemId)));
        if (existing[0]) {
          await db.update(schema.inventory).set({ qty: existing[0].qty + 1 }).where(eq(schema.inventory.id, existing[0].id));
        } else {
          await db.insert(schema.inventory).values({ characterId: row.id, itemId, qty: 1, equipped: equip });
        }
      }
      ctx.invalidateQueries();
      return { character: charView(row, await inventoryOf(db, row.id)) };
    },
  }),

  updateCharacter: defineAction({
    description: "Mengubah nama, penampilan, dan kepribadian karakter milik pemain.",
    request: z.object({
      characterId: z.number().int(),
      name: z.string().trim().min(1).max(40),
      appearance: z.string().trim().max(300).default(""),
      personality: z.string().trim().max(300).default(""),
    }),
    response: z.any(),
    async handler(ctx, args) {
      const playerId = await ensurePlayer(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.characters).where(eq(schema.characters.id, args.characterId));
      const c = rows[0];
      if (!c || c.playerId !== playerId) throw new Error("Karakter tidak ditemukan atau bukan milikmu.");
      await db.update(schema.characters).set({
        name: args.name, appearance: args.appearance, personality: args.personality, updatedAt: new Date(),
      }).where(eq(schema.characters.id, c.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteCharacter: defineAction({
    description: "Menghapus karakter milik pemain yang tidak sedang dalam campaign.",
    request: z.object({ characterId: z.number().int() }),
    response: z.any(),
    async handler(ctx, args) {
      const playerId = await ensurePlayer(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.characters).where(eq(schema.characters.id, args.characterId));
      const c = rows[0];
      if (!c || c.playerId !== playerId) throw new Error("Karakter tidak ditemukan atau bukan milikmu.");
      const memberships = await db.select().from(schema.campaignMembers)
        .where(eq(schema.campaignMembers.characterId, c.id));
      if (memberships.length > 0) throw new Error("Karakter masih tergabung dalam campaign. Keluar dari campaign dulu.");
      await db.delete(schema.inventory).where(eq(schema.inventory.characterId, c.id));
      await db.delete(schema.characters).where(eq(schema.characters.id, c.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  createCampaign: defineAction({
    description: "Membuat campaign baru (single player atau room multiplayer) dan memulai narasi pembuka Ashenfall.",
    request: z.object({
      characterId: z.number().int(),
      mode: z.enum(["single", "multi"]),
      name: z.string().trim().min(1).max(60).default("The Forgotten Prophecy"),
    }),
    response: z.any(),
    async handler(ctx, args) {
      const playerId = await ensurePlayer(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.characters).where(eq(schema.characters.id, args.characterId));
      const c = rows[0];
      if (!c || c.playerId !== playerId) throw new Error("Karakter tidak ditemukan atau bukan milikmu.");
      const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
      let code = "";
      for (let attempt = 0; attempt < 20 && !code; attempt++) {
        const candidate = Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
        const clash = await db.select().from(schema.campaigns).where(eq(schema.campaigns.code, candidate));
        if (clash.length === 0) code = candidate;
      }
      if (!code) throw new Error("Gagal membuat kode room. Coba lagi.");
      const world: WorldState = {
        npcRep: {}, regionRep: {}, flags: { lyraJoined: args.mode === "single" },
        discovered: ["ashenfall"], secrets: [], choices: [], exploreCounts: {},
      };
      const [camp] = await db.insert(schema.campaigns).values({
        code, name: args.name, mode: args.mode, hostPlayerId: playerId,
        locationId: "ashenfall", mainStage: 0, worldState: JSON.stringify(world),
      }).returning();
      if (!camp) throw new Error("Gagal membuat campaign.");
      await db.insert(schema.campaignMembers).values({
        campaignId: camp.id, characterId: c.id, playerId, role: "host",
      });
      await db.update(schema.characters).set({ locationId: "ashenfall", updatedAt: new Date() })
        .where(eq(schema.characters.id, c.id));
      await db.insert(schema.questProgress).values({ campaignId: camp.id, questId: "mq01", status: "aktif" });
      const race = raceOf(c); const cls = classOf(c);
      await db.insert(schema.campaignEvents).values([
        { campaignId: camp.id, characterId: null, kind: "narasi", title: "The Forgotten Prophecy", body: INTRO_NARRATION },
        { campaignId: camp.id, characterId: c.id, kind: "narasi", title: `${c.name} Terbangun`,
          body: `${c.name}, ${race.name} ${cls.name}, berdiri di gerbang Ashenfall dengan perlengkapan awalnya.${args.mode === "single" ? " Seorang pemanah elf muda bernama Lyra menawarkan diri menemanimu dalam pertarungan." : ` Room multiplayer dibuat. Bagikan kode ${code} kepada temanmu (maksimal 6 pemain).`}\n\nQuest utama pertama: Simbol di Gerbang — selidiki simbol kuno di gerbang Ashenfall. Gunakan tombol tindakan cepat, atau ketik tindakan bebasmu sendiri.` },
      ]);
      await db.insert(schema.campaignMemory).values([
        { campaignId: camp.id, kind: "identitas", text: `${c.name} adalah ${race.name} ${cls.name} berlatar ${BACKGROUNDS.find((b) => b.id === c.backgroundId)?.name ?? ""}. ${c.personality}` },
        { campaignId: camp.id, kind: "peristiwa", text: "Ashenfall diserang makhluk misterius; penduduk hilang; simbol kuno muncul di gerbang; Kael memperingatkan tujuh segel melemah." },
      ]);
      ctx.invalidateQueries();
      return { campaignId: camp.id, code };
    },
  }),

  joinCampaign: defineAction({
    description: "Bergabung ke room multiplayer dengan kode undangan (maksimal 6 pemain).",
    request: z.object({
      code: z.string().trim().min(4).max(10),
      characterId: z.number().int(),
    }),
    response: z.any(),
    async handler(ctx, args) {
      const playerId = await ensurePlayer(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.characters).where(eq(schema.characters.id, args.characterId));
      const c = rows[0];
      if (!c || c.playerId !== playerId) throw new Error("Karakter tidak ditemukan atau bukan milikmu.");
      const camps = await db.select().from(schema.campaigns)
        .where(eq(schema.campaigns.code, args.code.trim().toUpperCase()));
      const camp = camps[0];
      if (!camp) throw new Error("Kode room tidak ditemukan. Periksa kembali kodenya.");
      if (camp.mode !== "multi") throw new Error("Campaign ini mode single player dan tidak bisa dimasuki pemain lain.");
      const members = await db.select().from(schema.campaignMembers)
        .where(eq(schema.campaignMembers.campaignId, camp.id));
      if (members.some((m) => m.characterId === c.id)) {
        return { campaignId: camp.id, code: camp.code, alreadyJoined: true };
      }
      if (members.length >= 6) throw new Error("Room sudah penuh (maksimal 6 pemain).");
      await db.insert(schema.campaignMembers).values({
        campaignId: camp.id, characterId: c.id, playerId, role: "member",
      });
      await db.update(schema.characters).set({ locationId: camp.locationId, updatedAt: new Date() })
        .where(eq(schema.characters.id, c.id));
      await db.insert(schema.campaignEvents).values({
        campaignId: camp.id, characterId: c.id, kind: "party", title: "Anggota Baru",
        body: `${c.name} (${raceOf(c).name} ${classOf(c).name}) bergabung dengan party di ${locById(camp.locationId)?.name ?? camp.locationId}.`,
      });
      await db.update(schema.campaigns).set({ version: camp.version + 1, updatedAt: new Date() })
        .where(eq(schema.campaigns.id, camp.id));
      ctx.invalidateQueries();
      return { campaignId: camp.id, code: camp.code, alreadyJoined: false };
    },
  }),

  getCampaign: defineAction({
    description: "Mengambil keadaan lengkap campaign: party, narasi, quest, combat, chat, dan memori.",
    request: z.object({ campaignId: z.number().int() }),
    response: z.any(),
    async handler(ctx, args) {
      const playerId = await ensurePlayer(ctx);
      const { g, member } = await loadGame(ctx, args.campaignId, playerId);
      const db = g.db;
      await db.update(schema.campaignMembers).set({ lastSeenAt: new Date() })
        .where(and(eq(schema.campaignMembers.campaignId, args.campaignId), eq(schema.campaignMembers.characterId, member.characterId)));
      const memberRows = await db.select().from(schema.campaignMembers)
        .where(eq(schema.campaignMembers.campaignId, args.campaignId));
      const members = [];
      for (const m of memberRows) {
        const c = g.chars.get(m.characterId);
        if (!c) continue;
        members.push({
          character: charView(c, await inventoryOf(db, c.id)),
          role: m.role, isMe: m.playerId === playerId,
          online: Date.now() - m.lastSeenAt.getTime() < 20000,
        });
      }
      const eventRows = await db.select().from(schema.campaignEvents)
        .where(eq(schema.campaignEvents.campaignId, args.campaignId))
        .orderBy(desc(schema.campaignEvents.id)).limit(100);
      const events = eventRows.reverse().map((e) => ({
        id: e.id, characterId: e.characterId, kind: e.kind, title: e.title, body: e.body,
        dice: e.dice ? JSON.parse(e.dice) : null, createdAt: e.createdAt.toISOString(),
      }));
      const msgRows = await db.select().from(schema.partyMessages)
        .where(eq(schema.partyMessages.campaignId, args.campaignId))
        .orderBy(desc(schema.partyMessages.id)).limit(50);
      const messages = msgRows.reverse().map((m) => ({
        id: m.id, characterId: m.characterId,
        characterName: g.chars.get(m.characterId)?.name ?? "Petualang",
        body: m.body, createdAt: m.createdAt.toISOString(),
      }));
      const questRows = await db.select().from(schema.questProgress)
        .where(eq(schema.questProgress.campaignId, args.campaignId));
      const quests: Record<string, string> = {};
      for (const qr of questRows) quests[qr.questId] = qr.status;
      const memoryRows = await db.select().from(schema.campaignMemory)
        .where(eq(schema.campaignMemory.campaignId, args.campaignId))
        .orderBy(desc(schema.campaignMemory.id)).limit(30);
      return {
        campaign: {
          id: g.campaign.id, code: g.campaign.code, name: g.campaign.name,
          mode: g.campaign.mode, status: g.campaign.status,
          locationId: g.campaign.locationId, mainStage: g.campaign.mainStage,
          version: g.campaign.version,
        },
        members, events, messages, quests,
        combat: g.combat && !g.combatEnded ? g.combat.state : null,
        memory: memoryRows.reverse().map((m) => ({ id: m.id, kind: m.kind, text: m.text })),
        world: {
          npcRep: g.world.npcRep, regionRep: g.world.regionRep,
          discovered: g.world.discovered, secrets: g.world.secrets,
          choices: g.world.choices, ending: g.world.ending ?? null,
          lyraJoined: Boolean(g.world.flags["lyraJoined"]),
        },
        myCharacterId: member.characterId,
        isHost: g.campaign.hostPlayerId === playerId,
      };
    },
  }),

  performAction: defineAction({
    description: "Menjalankan satu tindakan permainan yang divalidasi server (perjalanan, dialog, quest, combat, ekonomi, dadu, tindakan bebas).",
    request: z.object({
      campaignId: z.number().int(),
      characterId: z.number().int(),
      expectedVersion: z.number().int(),
      type: z.string().max(40),
      locationId: z.string().max(60).optional(),
      npcId: z.string().max(60).optional(),
      approach: z.string().max(30).optional(),
      questId: z.string().max(60).optional(),
      endingId: z.string().max(40).optional(),
      text: z.string().trim().max(500).optional(),
      itemId: z.string().max(60).optional(),
      recipeId: z.string().max(60).optional(),
      allyId: z.number().int().optional(),
      amount: z.number().int().min(1).max(100000).optional(),
      sides: z.number().int().optional(),
      count: z.number().int().min(1).max(10).optional(),
      label: z.string().trim().max(80).optional(),
      combatType: z.string().max(30).optional(),
      targetUid: z.string().max(60).optional(),
      skillId: z.string().max(60).optional(),
      restKind: z.enum(["pendek", "panjang"]).optional(),
    }),
    response: z.any(),
    async handler(ctx, args) {
      const playerId = await ensurePlayer(ctx);
      const { g } = await loadGame(ctx, args.campaignId, playerId);
      if (args.expectedVersion !== g.campaign.version) {
        throw new Error("Keadaan dunia baru saja berubah oleh pemain lain. Tampilan dimuat ulang — coba lagi.");
      }
      const actor = g.chars.get(args.characterId);
      if (!actor || actor.playerId !== playerId) {
        throw new Error("Karakter bukan milikmu atau bukan anggota party.");
      }
      const loc = locById(g.campaign.locationId);

      switch (args.type) {
        case "travel":
          if (!args.locationId) throw new Error("Tujuan perjalanan tidak dipilih.");
          await travelTo(g, actor, args.locationId);
          break;
        case "talk":
          if (!args.npcId) throw new Error("NPC tidak dipilih.");
          await talkTo(g, actor, args.npcId, (args.approach as Approach) ?? "bicara");
          break;
        case "explore":
          if (g.combat && !g.combatEnded) throw new Error("Selesaikan pertarungan dulu!");
          await explore(g, actor);
          break;
        case "objective": {
          const quest = args.questId ? questById(args.questId) : currentMainQuest(g);
          if (!quest) throw new Error("Tidak ada quest utama aktif. Dunia bebas kau jelajahi.");
          if (quest.kind !== "utama" && (await questStatus(g, quest.id)) !== "aktif") {
            throw new Error("Ambil quest itu dulu dari Jurnal Quest.");
          }
          await runObjective(g, actor, quest, args.endingId);
          break;
        }
        case "acceptQuest": {
          const quest = args.questId ? questById(args.questId) : undefined;
          if (!quest || quest.kind === "utama") throw new Error("Quest tidak bisa diambil dengan cara ini.");
          if ((quest.unlockStage ?? 0) > g.campaign.mainStage) throw new Error("Quest ini belum terbuka. Lanjutkan quest utama dulu.");
          const status = await questStatus(g, quest.id);
          if (status === "selesai") throw new Error("Quest ini sudah selesai.");
          if (status === "aktif") throw new Error("Quest ini sudah aktif di jurnalmu.");
          await g.db.insert(schema.questProgress).values({ campaignId: g.campaign.id, questId: quest.id, status: "aktif" });
          ev(g, "quest", `Quest Diambil: ${quest.title}`, `${quest.desc}\n\nTujuan: ${quest.objective} (di ${locById(quest.locationId)?.name}). Hadiah: ${quest.xp} XP dan ${quest.gold} emas.`, actor.id);
          break;
        }
        case "freeText":
          if (!args.text) throw new Error("Tulis tindakanmu dulu.");
          await freeText(g, actor, args.text);
          break;
        case "rest":
          await rest(g, actor, args.restKind ?? "pendek");
          break;
        case "combat":
          await playerCombatAction(g, actor, {
            type: args.combatType ?? "attack", targetUid: args.targetUid,
            skillId: args.skillId, itemId: args.itemId, allyId: args.allyId,
          });
          break;
        case "encounter": {
          if (g.combat && !g.combatEnded) throw new Error("Pertarungan sudah berlangsung!");
          const monsterId = loc?.monsters[0];
          if (!monsterId) throw new Error(`Tidak ada monster yang berkeliaran di ${loc?.name ?? "sini"}.`);
          ev(g, "bahaya", "Mencari Musuh", `${actor.name} sengaja mencari pertarungan di ${loc?.name}...`, actor.id);
          await startCombat(g, actor, [{ monsterId, count: g.chars.size >= 3 ? 2 : 1 }]);
          break;
        }
        case "rollDice": {
          const sides = [4, 6, 8, 10, 12, 20, 100].includes(args.sides ?? 20) ? (args.sides ?? 20) : 20;
          const count = clamp(args.count ?? 1, 1, 10);
          const { rolls, total } = rollDice(count, sides);
          const label = args.label || `Lemparan ${count}d${sides}`;
          const dice: DiceDetail = { label, formula: `${count}d${sides}`, rolls, modifier: 0, total, crit: sides === 20 && rolls.includes(20), fumble: sides === 20 && rolls.includes(1) };
          g.diceLog.push({ characterId: actor.id, label, formula: dice.formula, rolls, total });
          ev(g, "dadu", label, `${actor.name} melempar ${count}d${sides}: [${rolls.join(", ")}] = ${total}.`, actor.id, dice);
          break;
        }
        case "buy": {
          if (!loc?.shop) throw new Error(`Tidak ada toko di ${loc?.name ?? "sini"}. Pergi ke kota atau desa.`);
          const item = itemById(args.itemId ?? "");
          if (!item) throw new Error("Item tidak dikenal.");
          const stage = g.campaign.mainStage;
          const available = item.rarity === "Common" || item.rarity === "Uncommon"
            || (item.rarity === "Rare" && stage >= 8) || (item.rarity === "Epic" && stage >= 18);
          if (!available) throw new Error(`${item.name} (${item.rarity}) belum dijual di toko mana pun saat ini.`);
          if (actor.gold < item.price) throw new Error(`Emas tidak cukup. ${item.name} seharga ${item.price} emas, emasmu ${actor.gold}.`);
          changeGold(g, actor, -item.price, "beli", `Membeli ${item.name}`);
          await addItem(g.db, actor.id, item.id);
          ev(g, "ekonomi", "Toko", `${actor.name} membeli ${item.name} seharga ${item.price} emas.`, actor.id);
          break;
        }
        case "sell": {
          if (!loc?.shop) throw new Error(`Tidak ada toko di ${loc?.name ?? "sini"} untuk menjual barang.`);
          const item = itemById(args.itemId ?? "");
          if (!item) throw new Error("Item tidak dikenal.");
          if (!(await removeItem(g.db, actor.id, item.id))) throw new Error(`Kamu tidak memiliki ${item.name}.`);
          const price = Math.max(1, Math.floor(item.price / 2));
          changeGold(g, actor, price, "jual", `Menjual ${item.name}`);
          ev(g, "ekonomi", "Toko", `${actor.name} menjual ${item.name} seharga ${price} emas.`, actor.id);
          break;
        }
        case "craft": {
          const recipe = RECIPES.find((r) => r.id === args.recipeId);
          if (!recipe) throw new Error("Resep tidak dikenal.");
          if (recipe.station === "blacksmith" && !loc?.blacksmith) throw new Error("Butuh pandai besi (blacksmith) di kota seperti Valoria atau Drakmor.");
          if (recipe.station === "alchemy" && !loc?.alchemy) throw new Error("Butuh tempat alkimia di desa/kota seperti Ashenfall, Sylvandor, Ashkar, atau Noctis.");
          for (const ing of recipe.ingredients) {
            if (!(await hasItem(g.db, actor.id, ing.itemId, ing.qty))) {
              throw new Error(`Bahan kurang: butuh ${ing.qty}× ${itemById(ing.itemId)?.name ?? ing.itemId}.`);
            }
          }
          if (actor.gold < recipe.gold) throw new Error(`Butuh ${recipe.gold} emas untuk ${recipe.name}.`);
          for (const ing of recipe.ingredients) await removeItem(g.db, actor.id, ing.itemId, ing.qty);
          changeGold(g, actor, -recipe.gold, "crafting", recipe.name);
          await addItem(g.db, actor.id, recipe.result);
          const dice = d20Check(g, actor, recipe.station === "blacksmith" ? "str" : "int", 10, recipe.name, { proficient: true });
          if (dice.crit) {
            await addItem(g.db, actor.id, recipe.result);
            ev(g, "ekonomi", recipe.name, `Hasil luar biasa! ${actor.name} membuat 2× ${itemById(recipe.result)?.name}.`, actor.id, dice);
          } else {
            ev(g, "ekonomi", recipe.name, `${actor.name} berhasil: ${recipe.desc} Mendapatkan ${itemById(recipe.result)?.name}.`, actor.id, dice);
          }
          awardXp(g, actor, 30, "crafting");
          break;
        }
        case "equip": {
          const item = itemById(args.itemId ?? "");
          if (!item?.slot) throw new Error("Item ini tidak bisa dipakai (equip).");
          const inv = await inventoryOf(g.db, actor.id);
          const row = inv.find((i) => i.itemId === item.id);
          if (!row) throw new Error(`Kamu tidak memiliki ${item.name}.`);
          if (row.equipped === 1) {
            await g.db.update(schema.inventory).set({ equipped: 0 }).where(eq(schema.inventory.id, row.id));
            ev(g, "item", actor.name, `${actor.name} melepas ${item.name}.`, actor.id);
          } else {
            for (const other of inv) {
              if (other.equipped === 1 && itemById(other.itemId)?.slot === item.slot) {
                await g.db.update(schema.inventory).set({ equipped: 0 }).where(eq(schema.inventory.id, other.id));
              }
            }
            await g.db.update(schema.inventory).set({ equipped: 1 }).where(eq(schema.inventory.id, row.id));
            ev(g, "item", actor.name, `${actor.name} memakai ${item.name}.`, actor.id);
          }
          break;
        }
        case "useItem": {
          const item = itemById(args.itemId ?? "");
          if (!item) throw new Error("Item tidak dikenal.");
          if (g.combat && !g.combatEnded) throw new Error("Dalam pertarungan, gunakan item lewat tombol pertarungan pada giliranmu.");
          if (!item.healDice) throw new Error(`${item.name} tidak bisa digunakan begitu saja.`);
          if (!(await removeItem(g.db, actor.id, item.id))) throw new Error(`Kamu tidak memiliki ${item.name}.`);
          const ally = args.allyId ? g.chars.get(args.allyId) : actor;
          if (!ally) throw new Error("Target tidak ditemukan.");
          const heal = damageRoll(g, actor, item.healCount ?? 2, item.healDice, 2, item.name);
          ally.hp = Math.min(ally.maxHp, Math.max(0, ally.hp) + heal.total);
          markDirty(g, ally);
          ev(g, "item", actor.name, `${actor.name} menggunakan ${item.name} pada ${ally.name}. HP pulih ${heal.total} (HP: ${ally.hp}/${ally.maxHp}).`, actor.id, heal);
          break;
        }
        case "transferGold": {
          const ally = args.allyId ? g.chars.get(args.allyId) : undefined;
          if (!ally || ally.id === actor.id) throw new Error("Pilih anggota party lain.");
          const amount = args.amount ?? 0;
          if (amount <= 0 || actor.gold < amount) throw new Error("Jumlah emas tidak valid atau tidak cukup.");
          changeGold(g, actor, -amount, "transfer", `Memberi emas ke ${ally.name}`);
          changeGold(g, ally, amount, "transfer", `Menerima emas dari ${actor.name}`);
          ev(g, "party", "Transfer Emas", `${actor.name} memberi ${amount} emas kepada ${ally.name}.`, actor.id);
          break;
        }
        case "transferItem": {
          const ally = args.allyId ? g.chars.get(args.allyId) : undefined;
          const item = itemById(args.itemId ?? "");
          if (!ally || ally.id === actor.id) throw new Error("Pilih anggota party lain.");
          if (!item) throw new Error("Item tidak dikenal.");
          if (!(await removeItem(g.db, actor.id, item.id))) throw new Error(`Kamu tidak memiliki ${item.name}.`);
          await addItem(g.db, ally.id, item.id);
          ev(g, "party", "Transfer Item", `${actor.name} memberi ${item.name} kepada ${ally.name}.`, actor.id);
          break;
        }
        default:
          throw new Error("Tindakan tidak dikenal.");
      }
      await persistGame(g);
      ctx.invalidateQueries();
      return { ok: true, version: g.campaign.version, dice: g.lastDice };
    },
  }),

  sendMessage: defineAction({
    description: "Mengirim pesan chat ke party dalam campaign.",
    request: z.object({
      campaignId: z.number().int(),
      characterId: z.number().int(),
      body: z.string().trim().min(1, "Pesan tidak boleh kosong.").max(500),
    }),
    response: z.any(),
    async handler(ctx, args) {
      const playerId = await ensurePlayer(ctx);
      const { g } = await loadGame(ctx, args.campaignId, playerId);
      const actor = g.chars.get(args.characterId);
      if (!actor || actor.playerId !== playerId) throw new Error("Karakter bukan milikmu.");
      await g.db.insert(schema.partyMessages).values({
        campaignId: args.campaignId, characterId: actor.id, body: args.body,
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  leaveCampaign: defineAction({
    description: "Keluar dari campaign; host yang keluar menyerahkan kepemimpinan ke anggota berikutnya.",
    request: z.object({ campaignId: z.number().int(), characterId: z.number().int() }),
    response: z.any(),
    async handler(ctx, args) {
      const playerId = await ensurePlayer(ctx);
      const { g } = await loadGame(ctx, args.campaignId, playerId);
      const actor = g.chars.get(args.characterId);
      if (!actor || actor.playerId !== playerId) throw new Error("Karakter bukan milikmu.");
      const db = g.db;
      await db.delete(schema.campaignMembers).where(and(
        eq(schema.campaignMembers.campaignId, args.campaignId),
        eq(schema.campaignMembers.characterId, actor.id),
      ));
      const remaining = await db.select().from(schema.campaignMembers)
        .where(eq(schema.campaignMembers.campaignId, args.campaignId));
      if (remaining.length === 0) {
        await db.delete(schema.campaignEvents).where(eq(schema.campaignEvents.campaignId, args.campaignId));
        await db.delete(schema.questProgress).where(eq(schema.questProgress.campaignId, args.campaignId));
        await db.delete(schema.partyMessages).where(eq(schema.partyMessages.campaignId, args.campaignId));
        await db.delete(schema.combatSessions).where(eq(schema.combatSessions.campaignId, args.campaignId));
        await db.delete(schema.campaignMemory).where(eq(schema.campaignMemory.campaignId, args.campaignId));
        await db.delete(schema.campaigns).where(eq(schema.campaigns.id, args.campaignId));
      } else {
        const updates: Partial<CampaignRow> = { version: g.campaign.version + 1, updatedAt: new Date() };
        if (g.campaign.hostPlayerId === playerId && remaining[0]) {
          updates.hostPlayerId = remaining[0].playerId;
          await db.update(schema.campaignMembers).set({ role: "host" }).where(and(
            eq(schema.campaignMembers.campaignId, args.campaignId),
            eq(schema.campaignMembers.characterId, remaining[0].characterId),
          ));
        }
        await db.update(schema.campaigns).set(updates).where(eq(schema.campaigns.id, args.campaignId));
        await db.insert(schema.campaignEvents).values({
          campaignId: args.campaignId, characterId: actor.id, kind: "party",
          title: "Anggota Keluar", body: `${actor.name} meninggalkan party.`,
        });
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  kickMember: defineAction({
    description: "Host mengeluarkan anggota dari room multiplayer.",
    request: z.object({ campaignId: z.number().int(), characterId: z.number().int() }),
    response: z.any(),
    async handler(ctx, args) {
      const playerId = await ensurePlayer(ctx);
      const { g } = await loadGame(ctx, args.campaignId, playerId);
      if (g.campaign.hostPlayerId !== playerId) throw new Error("Hanya host yang bisa mengeluarkan anggota.");
      const target = g.chars.get(args.characterId);
      if (!target) throw new Error("Anggota tidak ditemukan.");
      if (target.playerId === playerId) throw new Error("Host tidak bisa mengeluarkan dirinya sendiri. Gunakan Keluar Campaign.");
      await g.db.delete(schema.campaignMembers).where(and(
        eq(schema.campaignMembers.campaignId, args.campaignId),
        eq(schema.campaignMembers.characterId, target.id),
      ));
      await g.db.update(schema.campaigns)
        .set({ version: g.campaign.version + 1, updatedAt: new Date() })
        .where(eq(schema.campaigns.id, args.campaignId));
      await g.db.insert(schema.campaignEvents).values({
        campaignId: args.campaignId, characterId: target.id, kind: "party",
        title: "Anggota Dikeluarkan", body: `${target.name} dikeluarkan dari party oleh host.`,
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteCampaign: defineAction({
    description: "Host menghapus campaign beserta riwayatnya secara permanen.",
    request: z.object({ campaignId: z.number().int() }),
    response: z.any(),
    async handler(ctx, args) {
      const playerId = await ensurePlayer(ctx);
      const { g } = await loadGame(ctx, args.campaignId, playerId);
      if (g.campaign.hostPlayerId !== playerId) throw new Error("Hanya host yang bisa menghapus campaign.");
      const db = g.db;
      await db.delete(schema.campaignMembers).where(eq(schema.campaignMembers.campaignId, args.campaignId));
      await db.delete(schema.campaignEvents).where(eq(schema.campaignEvents.campaignId, args.campaignId));
      await db.delete(schema.questProgress).where(eq(schema.questProgress.campaignId, args.campaignId));
      await db.delete(schema.partyMessages).where(eq(schema.partyMessages.campaignId, args.campaignId));
      await db.delete(schema.combatSessions).where(eq(schema.combatSessions.campaignId, args.campaignId));
      await db.delete(schema.campaignMemory).where(eq(schema.campaignMemory.campaignId, args.campaignId));
      await db.delete(schema.campaigns).where(eq(schema.campaigns.id, args.campaignId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;

