import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const players = sqliteTable("players", {
  id: text("id").primaryKey(),
  displayName: text("display_name").notNull().default("Petualang"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const characters = sqliteTable("characters", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  playerId: text("player_id").notNull(),
  name: text("name").notNull(),
  gender: text("gender").notNull().default(""),
  appearance: text("appearance").notNull().default(""),
  personality: text("personality").notNull().default(""),
  raceId: text("race_id").notNull(),
  classId: text("class_id").notNull(),
  backgroundId: text("background_id").notNull(),
  level: integer("level").notNull().default(1),
  xp: integer("xp").notNull().default(0),
  hp: integer("hp").notNull().default(10),
  maxHp: integer("max_hp").notNull().default(10),
  gold: integer("gold").notNull().default(0),
  attrs: text("attrs").notNull().default("{}"),
  spellSlotsUsed: integer("spell_slots_used").notNull().default(0),
  conditions: text("conditions").notNull().default("[]"),
  locationId: text("location_id").notNull().default("ashenfall"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const campaigns = sqliteTable("campaigns", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  mode: text("mode", { enum: ["single", "multi"] }).notNull().default("single"),
  hostPlayerId: text("host_player_id").notNull(),
  status: text("status", { enum: ["berlangsung", "selesai"] }).notNull().default("berlangsung"),
  locationId: text("location_id").notNull().default("ashenfall"),
  mainStage: integer("main_stage").notNull().default(0),
  worldState: text("world_state").notNull().default("{}"),
  version: integer("version").notNull().default(1),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const campaignMembers = sqliteTable("campaign_members", {
  campaignId: integer("campaign_id").notNull(),
  characterId: integer("character_id").notNull(),
  playerId: text("player_id").notNull(),
  role: text("role", { enum: ["host", "member"] }).notNull().default("member"),
  joinedAt: integer("joined_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
}, (t) => [primaryKey({ columns: [t.campaignId, t.characterId] })]);

export const campaignEvents = sqliteTable("campaign_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  campaignId: integer("campaign_id").notNull(),
  characterId: integer("character_id"),
  kind: text("kind").notNull().default("narasi"),
  title: text("title").notNull().default(""),
  body: text("body").notNull(),
  dice: text("dice"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const questProgress = sqliteTable("quest_progress", {
  campaignId: integer("campaign_id").notNull(),
  questId: text("quest_id").notNull(),
  status: text("status", { enum: ["aktif", "selesai", "gagal"] }).notNull().default("aktif"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
}, (t) => [primaryKey({ columns: [t.campaignId, t.questId] })]);

export const inventory = sqliteTable("inventory", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  characterId: integer("character_id").notNull(),
  itemId: text("item_id").notNull(),
  qty: integer("qty").notNull().default(1),
  equipped: integer("equipped").notNull().default(0),
});

export const partyMessages = sqliteTable("party_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  campaignId: integer("campaign_id").notNull(),
  characterId: integer("character_id").notNull(),
  body: text("body").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const combatSessions = sqliteTable("combat_sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  campaignId: integer("campaign_id").notNull(),
  state: text("state").notNull().default("{}"),
  status: text("status", { enum: ["aktif", "selesai"] }).notNull().default("aktif"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const diceRolls = sqliteTable("dice_rolls", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  campaignId: integer("campaign_id"),
  characterId: integer("character_id"),
  label: text("label").notNull(),
  formula: text("formula").notNull(),
  rolls: text("rolls").notNull().default("[]"),
  total: integer("total").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const campaignMemory = sqliteTable("campaign_memory", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  campaignId: integer("campaign_id").notNull(),
  kind: text("kind").notNull().default("peristiwa"),
  text: text("text").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const transactions = sqliteTable("transactions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  characterId: integer("character_id").notNull(),
  kind: text("kind").notNull(),
  amount: integer("amount").notNull(),
  note: text("note").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
