DROP TABLE IF EXISTS entries;
--> statement-breakpoint
DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
CREATE TABLE players (id TEXT PRIMARY KEY, display_name TEXT NOT NULL DEFAULT 'Petualang', created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE characters (id INTEGER PRIMARY KEY AUTOINCREMENT, player_id TEXT NOT NULL, name TEXT NOT NULL, gender TEXT NOT NULL DEFAULT '', appearance TEXT NOT NULL DEFAULT '', personality TEXT NOT NULL DEFAULT '', race_id TEXT NOT NULL, class_id TEXT NOT NULL, background_id TEXT NOT NULL, level INTEGER NOT NULL DEFAULT 1, xp INTEGER NOT NULL DEFAULT 0, hp INTEGER NOT NULL DEFAULT 10, max_hp INTEGER NOT NULL DEFAULT 10, gold INTEGER NOT NULL DEFAULT 0, attrs TEXT NOT NULL DEFAULT '{}', spell_slots_used INTEGER NOT NULL DEFAULT 0, conditions TEXT NOT NULL DEFAULT '[]', location_id TEXT NOT NULL DEFAULT 'ashenfall', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE campaigns (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, mode TEXT NOT NULL DEFAULT 'single', host_player_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'berlangsung', location_id TEXT NOT NULL DEFAULT 'ashenfall', main_stage INTEGER NOT NULL DEFAULT 0, world_state TEXT NOT NULL DEFAULT '{}', version INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE campaign_members (campaign_id INTEGER NOT NULL, character_id INTEGER NOT NULL, player_id TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'member', joined_at INTEGER NOT NULL, last_seen_at INTEGER NOT NULL, PRIMARY KEY (campaign_id, character_id));
--> statement-breakpoint
CREATE TABLE campaign_events (id INTEGER PRIMARY KEY AUTOINCREMENT, campaign_id INTEGER NOT NULL, character_id INTEGER, kind TEXT NOT NULL DEFAULT 'narasi', title TEXT NOT NULL DEFAULT '', body TEXT NOT NULL, dice TEXT, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE quest_progress (campaign_id INTEGER NOT NULL, quest_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'aktif', updated_at INTEGER NOT NULL, PRIMARY KEY (campaign_id, quest_id));
--> statement-breakpoint
CREATE TABLE inventory (id INTEGER PRIMARY KEY AUTOINCREMENT, character_id INTEGER NOT NULL, item_id TEXT NOT NULL, qty INTEGER NOT NULL DEFAULT 1, equipped INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE party_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, campaign_id INTEGER NOT NULL, character_id INTEGER NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE combat_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, campaign_id INTEGER NOT NULL, state TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'aktif', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE dice_rolls (id INTEGER PRIMARY KEY AUTOINCREMENT, campaign_id INTEGER, character_id INTEGER, label TEXT NOT NULL, formula TEXT NOT NULL, rolls TEXT NOT NULL DEFAULT '[]', total INTEGER NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE campaign_memory (id INTEGER PRIMARY KEY AUTOINCREMENT, campaign_id INTEGER NOT NULL, kind TEXT NOT NULL DEFAULT 'peristiwa', text TEXT NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, character_id INTEGER NOT NULL, kind TEXT NOT NULL, amount INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX idx_characters_player ON characters(player_id);
--> statement-breakpoint
CREATE INDEX idx_members_campaign ON campaign_members(campaign_id);
--> statement-breakpoint
CREATE INDEX idx_events_campaign ON campaign_events(campaign_id, id);
--> statement-breakpoint
CREATE INDEX idx_inventory_character ON inventory(character_id);
--> statement-breakpoint
CREATE INDEX idx_messages_campaign ON party_messages(campaign_id, id);
--> statement-breakpoint
CREATE INDEX idx_combat_campaign ON combat_sessions(campaign_id, status);
