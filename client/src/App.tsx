import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, setFailureNoticeText } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import heroImg from "./assets/ashenfall.webp";
import {
  ATTR_KEYS, ATTR_LABEL, BACKGROUNDS, CLASSES, DC_LABEL, ENDINGS,
  ITEMS, MAIN_QUESTS, MONSTERS, NPCS, POINT_BUDGET, POINT_COST, RACES, RECIPES, REGIONS, SIDE_QUESTS,
  XP_THRESHOLDS, attrMod, itemById, locById, npcById, profBonus, regionById,
  type AttrKey, type Attrs,
} from "../../server/src/catalog";

const FIELDS = actionFields<typeof Actions>();

/* ============================================================
   Ikon: satu set SVG garis (stroke 1.6, currentColor) untuk
   seluruh permainan. Tidak ada emoji sebagai ikon.
   ============================================================ */
const ICON_PATHS = {
  play: "M7 4.5v15l13-7.5z",
  arrowLeft: "M20 12H5m6-7-7 7 7 7",
  arrowRight: "M4 12h15m-6-7 7 7-7 7",
  check: "m4.5 12.5 5 5 10-11",
  x: "M6 6l12 12M18 6L6 18",
  sword: "M5 19l9.5-9.5M14.5 4.5 19.5 9.5l-2.8.7-3.9-3.9zM4 16l4 4M13 13l-2.5 2.5",
  dagger: "M6 18l8-8M14.5 4.5 19.5 9.5l-2.5.5-3-3zM5 15l4 4",
  shield: "M12 3l7 2.5V11c0 5-3 8.2-7 10-4-1.8-7-5-7-10V5.5z",
  heart: "M12 20.5S4 15.5 4 9.8C4 6.9 6.2 5 8.6 5c1.5 0 2.7.8 3.4 1.9C12.7 5.8 13.9 5 15.4 5 17.8 5 20 6.9 20 9.8c0 5.7-8 10.7-8 10.7z",
  coin: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z",
  scroll: "M7 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7M7 4a2 2 0 0 0-2 2v1h13M7 20a2 2 0 0 1-2-2v-1h13M10 9h6M10 13h6",
  book: "M5 4a2 2 0 0 1 2-2h13v18H7a2 2 0 0 0-2 2zM5 18a2 2 0 0 1 2-2h13",
  map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14",
  backpack: "M6 20v-9a6 6 0 0 1 12 0v9M6 20h12M9.5 20v-4h5v4M10 7.5V5a2 2 0 0 1 4 0v2.5",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5M16 4.6a3.5 3.5 0 0 1 0 6.3M17.8 15.4c2 .7 3.3 2.2 3.8 4.6",
  user: "M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20c.9-3.4 3.7-5.2 7-5.2s6.1 1.8 7 5.2",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 12h.01",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",
  moon: "M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z",
  compass: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5 13 13l-4.5 2.5L11 11z",
  feather: "M20 4c-6 0-12 5-13.5 12.5L4 20l3.5-2.5C15 16 20 10 20 4zM4 20C7 14 11 10 16 7",
  chat: "M21 12a8 8 0 0 1-8 8H4l-1 1V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8zM8.5 11h.01M12 11h.01M15.5 11h.01",
  eye: "M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  scale: "M12 3v18M6 21h12M12 6H5m7 0h7M5 6l-2.5 6a3.5 3.5 0 0 0 5 0zM19 6l-2.5 6a3.5 3.5 0 0 0 5 0z",
  mask: "M4 5c2.7 1.2 5.3 1.8 8 1.8S17.3 6.2 20 5c.3 5.5-1.2 11-8 14C5.2 16 3.7 10.5 4 5zM8 10.5h.01M16 10.5h.01",
  lock: "M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5zM12 15.5v2",
  crown: "M4 18h16M4 18l-1-9 5.5 4L12 5l3.5 8L21 9l-1 9",
  skull: "M12 21v-3M8.5 21v-3M15.5 21v-3M12 3a8 8 0 0 1 8 8c0 3-1.6 5-4 6v1H8v-1c-2.4-1-4-3-4-6a8 8 0 0 1 8-8zM9 12.5h.01M15 12.5h.01",
  flask: "M10 3h4M10 3v6L4.5 19a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L14 9V3M7.5 15h9",
  hammer: "M14 4l6 6M11.5 6.5l6 6M13 5l6 6-2.5 2.5-6-6zM10.5 10.5 4 17l3 3 6.5-6.5",
  shop: "M4 10v10h16V10M3 6l1.5-3h15L21 6c0 2-1.8 3.5-4 3.5S13 8 12 8s-3 1.5-5 1.5S3 8 3 6zM9.5 20v-5h5v5",
  key: "M14 10a4.5 4.5 0 1 0-4.4 5.2L3 21.8V17h4.8l1.7-1.7A4.5 4.5 0 0 0 14 10zM15.5 8.5h.01",
  door: "M5 21V4a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v17M3 21h18M13 12.5h.01",
  star: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z",
  spark: "M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8",
  wand: "M5 19L15.5 8.5M17 3l.8 2.2L20 6l-2.2.8L17 9l-.8-2.2L14 6l2.2-.8zM20.5 12l.5 1.5L22.5 14l-1.5.5L20.5 16l-.5-1.5L18.5 14l1.5-.5z",
  bow: "M6 3c6 3 6 15 0 18M6 3l12 9-12 9M6.8 12H18M15 9.5 18 12l-3 2.5",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5 5l1.8 1.8M17.2 17.2 19 19M19 5l-1.8 1.8M6.8 17.2 5 19",
  note: "M9 18V5l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19 15a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  leaf: "M5 19C5 10 12 4 20 4c0 8-6 15-15 15zM5 19c3-6 7-10 11-12",
  flame: "M12 21c-3.9 0-7-2.9-7-6.8 0-3 2-5.2 3.5-7C10 5.4 11 3.6 11 2c2.8 1.8 4.2 4.3 4.4 7 .9-.6 1.6-1.5 2-2.6 1.6 1.9 2.6 4.5 2.6 7.8C20 18.1 16.9 21 12 21z",
  axe: "M13 4c3.5.5 6 3 6.5 6.5L14 16l-3.5-3.5zM11 12 4 19l1.5 1.5L12.5 13.5",
  pin: "M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21zM12 13a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  wind: "M3 8h10a3 3 0 1 0-3-3M2 12h14a3 3 0 1 1-3 3M3 16h7",
  wall: "M4 5h16v14H4zM4 10h16M4 15h16M9 5v5M15 10v5M9 15v4",
  trophy: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4",
  bed: "M3 18v-8M3 14h18v4M3 16h18M6 14v-1.5A1.5 1.5 0 0 1 7.5 11h4A1.5 1.5 0 0 1 13 12.5V14",
  plus: "M12 5v14M5 12h14",
  mountain: "M3 19 9.5 7l3.5 5L15.5 8 21 19zM9.5 7 8 10M15.5 8l-1.2 2.4",
} as const;
type IconName = keyof typeof ICON_PATHS;

function Icon({ name, size = 18, className = "" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"
      className={`inline-block flex-none ${className}`} aria-hidden="true">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

/* Dadu d20: segi enam dengan segitiga dalam */
function D20Icon({ size = 20, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.5} strokeLinejoin="round" className={`inline-block flex-none ${className}`} aria-hidden="true">
      <path d="M12 2.5 20.5 7.2v9.6L12 21.5 3.5 16.8V7.2z" />
      <path d="M12 7.5 16.8 15H7.2zM12 2.5v5M3.5 7.2l3.7 7.8M20.5 7.2l-3.7 7.8M7.2 15l4.8 6.5L16.8 15" />
    </svg>
  );
}

const RACE_ICON: Record<string, IconName> = {
  human: "user", elf: "leaf", darkelf: "moon", dwarf: "hammer",
  orc: "axe", halfling: "feather", dragonborn: "flame",
};
const CLASS_ICON: Record<string, IconName> = {
  warrior: "sword", mage: "wand", rogue: "dagger", paladin: "shield",
  ranger: "bow", cleric: "sun", bard: "note", warlock: "moon",
};
const REGION_ICON: Record<string, IconName> = {
  valoria: "crown", sylvandor: "leaf", drakmor: "mountain", ashkar: "sun",
  noctis: "moon", abyss: "skull", celestia: "star",
};
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

interface InvRow { id: number; itemId: string; qty: number; equipped: boolean }
interface CharacterView {
  id: number; playerId: string; name: string; gender: string; appearance: string;
  personality: string; raceId: string; classId: string; backgroundId: string;
  level: number; xp: number; hp: number; maxHp: number; gold: number;
  attrs: Attrs; ac: number; spellSlotsMax: number; spellSlotsUsed: number;
  conditions: string[]; locationId: string; inventory: InvRow[];
}
interface DiceDetail {
  label: string; formula: string; rolls: number[]; modifier: number; total: number;
  dc?: number; success?: boolean; crit?: boolean; fumble?: boolean;
}
interface GameEvent {
  id: number; characterId: number | null; kind: string; title: string; body: string;
  dice: DiceDetail | null; createdAt: string;
}
interface Settings { typewriter: boolean; sound: boolean; music: boolean; reduceMotion: boolean }
const loadSettings = (): Settings => {
  try {
    return { typewriter: true, sound: true, music: false, reduceMotion: false, ...JSON.parse(localStorage.getItem("eldoria-settings") ?? "{}") };
  } catch { return { typewriter: true, sound: true, music: false, reduceMotion: false }; }
};

// --- Suara sintetis (WebAudio): dadu, notifikasi, ambient ---
let audioCtx: AudioContext | null = null;
let ambientNodes: { osc: OscillatorNode[]; gain: GainNode } | null = null;
function ensureAudio() {
  if (!audioCtx) audioCtx = new AudioContext();
  if (audioCtx.state === "suspended") void audioCtx.resume();
  return audioCtx;
}
function playDiceSound() {
  try {
    const ctx = ensureAudio();
    for (let i = 0; i < 4; i++) {
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = "square"; osc.frequency.value = 900 + Math.random() * 700;
      gain.gain.setValueAtTime(0.05, ctx.currentTime + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.09 + 0.07);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.09); osc.stop(ctx.currentTime + i * 0.09 + 0.08);
    }
  } catch { /* audio tidak tersedia */ }
}
function playChime() {
  try {
    const ctx = ensureAudio();
    [523, 659, 784].forEach((freq, i) => {
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = "sine"; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.06, ctx.currentTime + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.12); osc.stop(ctx.currentTime + i * 0.12 + 0.55);
    });
  } catch { /* abaikan */ }
}
function setAmbient(on: boolean) {
  try {
    if (!on) {
      ambientNodes?.osc.forEach((o) => o.stop());
      ambientNodes = null;
      return;
    }
    if (ambientNodes) return;
    const ctx = ensureAudio();
    const gain = ctx.createGain(); gain.gain.value = 0.035; gain.connect(ctx.destination);
    const osc = [110, 164.8, 220].map((freq) => {
      const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = freq;
      o.connect(gain); o.start(); return o;
    });
    ambientNodes = { osc, gain };
  } catch { /* abaikan */ }
}

const raceName = (id: string) => RACES.find((r) => r.id === id)?.name ?? id;
const className = (id: string) => CLASSES.find((c) => c.id === id)?.name ?? id;
const bgName = (id: string) => BACKGROUNDS.find((b) => b.id === id)?.name ?? id;
const RARITY_COLOR: Record<string, string> = {
  Common: "#cbb98a", Uncommon: "#8fbf6a", Rare: "#6f9fd8",
  Epic: "#c07ad8", Legendary: "#e3bc45", Mythic: "#e06a5a",
};

function Bars({ c, compact = false }: { c: CharacterView; compact?: boolean }) {
  const nextXp = XP_THRESHOLDS[c.level] ?? null;
  const prevXp = XP_THRESHOLDS[c.level - 1] ?? 0;
  const xpPct = nextXp ? Math.min(100, ((c.xp - prevXp) / (nextXp - prevXp)) * 100) : 100;
  const hpPct = Math.max(0, Math.min(100, (c.hp / Math.max(1, c.maxHp)) * 100));
  return (
    <div className="space-y-2">
      <div>
        <div className="flex items-baseline justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 tracking-wider text-[var(--dim)]">
            <Icon name="heart" size={13} className="text-[#c0503f]" /> HP
          </span>
          <span className="tnum font-semibold">{c.hp}<span className="text-[var(--dim)]"> / {c.maxHp}</span></span>
        </div>
        <div className="bar bar-hp mt-1" role="progressbar" aria-label={`HP ${c.hp} dari ${c.maxHp}`} aria-valuenow={c.hp} aria-valuemin={0} aria-valuemax={c.maxHp}>
          <div style={{ width: `${hpPct}%` }} />
        </div>
      </div>
      {!compact && (
        <div>
          <div className="flex items-baseline justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 tracking-wider text-[var(--dim)]">
              <Icon name="star" size={13} className="text-[var(--accent)]" /> XP · Level {c.level}
            </span>
            <span className="tnum font-semibold">{c.xp}<span className="text-[var(--dim)]">{nextXp ? ` / ${nextXp}` : " (maks)"}</span></span>
          </div>
          <div className="bar bar-xp mt-1" role="progressbar" aria-label={`XP ${c.xp}`} aria-valuenow={c.xp} aria-valuemin={0} aria-valuemax={nextXp ?? c.xp}>
            <div style={{ width: `${xpPct}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}

function DiceBadge({ dice }: { dice: DiceDetail }) {
  const color = dice.crit ? "text-[#e3bc45]" : dice.fumble ? "text-[#e06a5a]" : dice.success === false ? "text-[#d88a7a]" : "text-[#9dc98a]";
  return (
    <div className="mt-3 inline-flex max-w-full flex-wrap items-center gap-x-2.5 gap-y-1 border border-[var(--border)] bg-black/55 px-3 py-1.5 text-sm">
      <D20Icon size={19} className="text-[var(--accent)]" />
      <span className="font-semibold">{dice.label}</span>
      <span className="text-[var(--dim)]">{dice.formula}</span>
      <span className="tnum text-[var(--dim)]">[{dice.rolls.join(", ")}]</span>
      <span className={`font-display tnum text-lg font-bold leading-none ${color}`}>{dice.total}</span>
      {dice.dc !== undefined && (
        <span className={`font-display text-xs font-bold tracking-widest ${color}`}>
          {dice.crit ? "KRITIS" : dice.fumble ? "GAGAL KRITIS" : dice.success ? "BERHASIL" : "GAGAL"}
          <span className="tnum ml-1 font-normal tracking-normal text-[var(--dim)]">DC {dice.dc}</span>
        </span>
      )}
    </div>
  );
}

function SealPips({ filled, label }: { filled: number; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5" role="img" aria-label={label ?? `Segel stabil ${filled} dari 7`}>
      {Array.from({ length: 7 }, (_, i) => (
        <span key={i} className={`pip ${i < filled ? "pip-on" : ""}`} aria-hidden />
      ))}
    </span>
  );
}

export function App() {
  const [screen, setScreen] = useState<"landing" | "creator" | "campaigns" | "game">("landing");
  const [campaignId, setCampaignId] = useState<number | null>(null);
  const [joinIntent, setJoinIntent] = useState(false);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    setFailureNoticeText((_error, message) => message);
  }, []);
  useEffect(() => {
    localStorage.setItem("eldoria-settings", JSON.stringify(settings));
    setAmbient(settings.music);
  }, [settings]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);

  const home = useQuery({ queryKey: ["home"], queryFn: () => api.getHome({}) });
  const characters = (home.data?.characters ?? []) as CharacterView[];
  const campaigns = (home.data?.campaigns ?? []) as {
    id: number; code: string; name: string; mode: string; status: string;
    locationId: string; mainStage: number; memberCount: number;
    myCharacterId: number; isHost: boolean; updatedAt: string;
  }[];

  return (
    <div className={`min-h-screen ${settings.reduceMotion ? "reduce-motion" : ""}`}>
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      {screen === "landing" && (
        <Landing
          hasCampaign={campaigns.length > 0}
          hasCharacter={characters.length > 0}
          onPlay={() => { setJoinIntent(false); setScreen("campaigns"); }}
          onJoin={() => { setJoinIntent(true); setScreen("campaigns"); }}
          onCreate={() => setScreen("creator")}
          onHelp={() => setShowHelp(true)}
          onSettings={() => setShowSettings(true)}
        />
      )}
      {screen === "creator" && (
        <Creator onBack={() => setScreen("landing")} onDone={() => setScreen("campaigns")} setToast={setToast} />
      )}
      {screen === "campaigns" && (
        <Campaigns
          characters={characters} campaigns={campaigns} loading={home.isPending} joinIntent={joinIntent}
          onBack={() => setScreen("landing")} onCreate={() => setScreen("creator")}
          onEnter={(id) => { setCampaignId(id); setScreen("game"); }}
          setToast={setToast}
        />
      )}
      {screen === "game" && campaignId !== null && (
        <GameRoom
          campaignId={campaignId} settings={settings}
          onExit={() => setScreen("campaigns")}
          onSettings={() => setShowSettings(true)} onHelp={() => setShowHelp(true)}
          setToast={setToast}
        />
      )}
      {showSettings && (
        <SettingsModal settings={settings} setSettings={setSettings} onClose={() => setShowSettings(false)} />
      )}
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
      {toast && (
        <div role="status" className="fade-up fixed inset-x-4 bottom-safe-offset-4 z-50 mx-auto max-w-md border border-[rgba(201,162,39,0.6)] bg-[#211a0e] px-4 py-3 text-center text-sm shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}

function Modal({ title, icon, onClose, children }: { title: string; icon: IconName; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="backdrop-in fixed inset-0 z-40 flex items-end justify-center bg-black/75 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div className="panel panel-gold modal-in max-h-[92svh] w-full max-w-2xl overflow-y-auto p-5 pb-safe sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--border-soft)] pb-3">
          <h2 className="font-display flex items-center gap-2.5 text-lg font-bold tracking-wide text-[var(--accent)]">
            <Icon name={icon} size={20} /> {title}
          </h2>
          <button type="button" className="btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-sm" onClick={onClose} aria-label="Tutup">
            <Icon name="x" size={15} /> Tutup
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function SettingsModal({ settings, setSettings, onClose }: {
  settings: Settings; setSettings: (s: Settings) => void; onClose: () => void;
}) {
  const toggle = (key: keyof Settings, label: string, desc: string) => (
    <label className="flex cursor-pointer items-start justify-between gap-4 border border-[var(--border)] bg-black/30 px-4 py-3 transition-colors hover:border-[rgba(201,162,39,0.5)]">
      <span><span className="font-semibold">{label}</span><br /><span className="text-sm text-[var(--dim)]">{desc}</span></span>
      <input type="checkbox" className="mt-1 h-5 w-5 flex-none accent-[#c9a227]" checked={settings[key]}
        onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })} aria-label={label} />
    </label>
  );
  return (
    <Modal title="Pengaturan" icon="gear" onClose={onClose}>
      <div className="space-y-2.5">
        {toggle("typewriter", "Efek Mesin Ketik", "Narasi Dungeon Master muncul huruf demi huruf. Ketuk narasi untuk melewati animasi.")}
        {toggle("sound", "Efek Suara", "Suara dadu dan notifikasi quest.")}
        {toggle("music", "Musik Ambient Fantasi", "Nada ambient pelan selama bermain (sintetis, bisa dimatikan kapan saja).")}
        {toggle("reduceMotion", "Kurangi Animasi", "Mematikan kabut, bara api, animasi dadu, dan transisi.")}
      </div>
      <div className="mt-5 border border-[var(--border)] bg-black/30 p-4 text-sm leading-relaxed">
        <p className="font-display font-bold text-[var(--accent)]">Tentang Permainan Ini</p>
        <p className="mt-2 text-[var(--text-soft)]">
          Legends of Eldoria berjalan di runtime web artifact (React + SQLite), dengan akun terikat
          identitas platform — tidak ada halaman login/register terpisah dan tidak ada API key yang
          perlu disiapkan. Dungeon Master adalah mesin aturan di server: ia menafsirkan tindakan
          bebas berbahasa Indonesia, game engine memvalidasi aturan, dadu dilempar server, dan
          narasi dihasilkan dari template cerita kontekstual dengan memori campaign tersimpan di
          database. Multiplayer memakai kode room dengan keadaan bersama di database dan pembaruan
          berkala; giliran divalidasi server agar dua tindakan tidak mengubah dunia bersamaan.
        </p>
      </div>
    </Modal>
  );
}

function HelpModal({ onClose }: { onClose: () => void }) {
  const section = (title: string, body: ReactNode) => (
    <section>
      <h3 className="font-display flex items-center gap-2 font-bold text-[var(--accent)]">
        <span className="diamond" aria-hidden /> {title}
      </h3>
      <div className="mt-1.5 text-[var(--text-soft)]">{body}</div>
    </section>
  );
  return (
    <Modal title="Panduan Bermain" icon="scroll" onClose={onClose}>
      <div className="space-y-5 text-[15px] leading-relaxed">
        {section("Cara Bermain", (
          <ol className="list-decimal space-y-1 pl-5">
            <li>Buat karakter: pilih ras, kelas, latar belakang, dan distribusikan 27 poin atribut.</li>
            <li>Mulai campaign single player, atau buat room multiplayer dan bagikan kodenya ke teman (maksimal 6 pemain).</li>
            <li>Baca narasi Dungeon Master, lalu pilih tindakan cepat — atau ketik tindakan bebasmu sendiri, misalnya <em>“aku menipu penjaga”</em>, <em>“pergi ke Kota Valoria”</em>, atau <em>“selidiki simbol kuno”</em>.</li>
            <li>Ikuti quest utama The Forgotten Prophecy melewati tujuh wilayah, atau jelajahi dunia dengan bebas.</li>
            <li>Progres tersimpan otomatis di server. Tutup dan buka lagi kapan saja.</li>
          </ol>
        ))}
        {section("Sistem Dadu", (
          <p>
            Pemeriksaan kemampuan memakai d20 + modifier atribut (+ bonus proficiency bila terlatih)
            melawan DC: {Object.entries(DC_LABEL).map(([dc, label]) => `${label} ${dc}`).join(" · ")}.
            Hasil 20 alami adalah keberhasilan kritis, 1 alami kegagalan kritis. Keunggulan berarti
            lempar dua d20 ambil tertinggi; kerugian ambil terendah. Semua dadu dilempar server —
            tidak ada yang dicurangi.
          </p>
        ))}
        {section("Pertarungan", (
          <p>
            Combat berbasis giliran mengikuti urutan inisiatif. Pada giliranmu pilih: Serang, Skill,
            Item, Menghindar (Dodge), Berlari (Dash), Kabur (Disengage), Membantu (Help),
            Bersembunyi (Hide), atau Interaksi lingkungan. Serangan melawan Armor Class (AC) musuh;
            serangan kritis menggandakan dadu kerusakan. Bila HP mencapai 0, lakukan lemparan
            penyelamatan kematian: 3 berhasil stabil, 3 gagal gugur.
          </p>
        ))}
        {section("Istirahat, Toko, dan Crafting", (
          <p>
            Istirahat pendek memulihkan HP sebesar dadu hit kelasmu; istirahat panjang memulihkan HP
            penuh dan slot sihir, tetapi berbahaya di alam/dungeon. Toko ada di kota dan desa.
            Pandai besi (blacksmith) menempa senjata/zirah dari bijih mithril; tempat alkimia
            meracik ramuan dan gulungan dari herbal.
          </p>
        ))}
        {section("Multiplayer", (
          <p>
            Host membuat room dan membagikan kode 6 karakter. Setiap pemain membawa karakternya
            sendiri, inventory individual, quest dan dunia bersama, chat party, dan combat bergiliran
            yang divalidasi server. Bila terputus, masuk lagi dengan kode yang sama — keadaanmu tersimpan.
          </p>
        ))}
      </div>
    </Modal>
  );
}

/* ============================================================
   Landing: hero sinematik layar penuh, menu editorial bernomor,
   tujuh wilayah sebagai daftar kronik — bukan grid kartu.
   ============================================================ */
const EMBERS: { left: string; size: number; duration: string; delay: string; drift: string }[] = [
  { left: "8%", size: 3, duration: "11s", delay: "0s", drift: "30px" },
  { left: "17%", size: 2, duration: "14s", delay: "3.2s", drift: "-18px" },
  { left: "26%", size: 3, duration: "10s", delay: "1.4s", drift: "42px" },
  { left: "38%", size: 2, duration: "15s", delay: "5s", drift: "16px" },
  { left: "47%", size: 3, duration: "12s", delay: "2.1s", drift: "-30px" },
  { left: "56%", size: 2, duration: "13s", delay: "6.4s", drift: "24px" },
  { left: "64%", size: 3, duration: "10.5s", delay: "0.8s", drift: "-14px" },
  { left: "73%", size: 2, duration: "14.5s", delay: "4.3s", drift: "36px" },
  { left: "82%", size: 3, duration: "11.5s", delay: "2.8s", drift: "-26px" },
  { left: "90%", size: 2, duration: "13.5s", delay: "5.6s", drift: "18px" },
];

function Landing({ hasCampaign, hasCharacter, onPlay, onJoin, onCreate, onHelp, onSettings }: {
  hasCampaign: boolean; hasCharacter: boolean;
  onPlay: () => void; onJoin: () => void; onCreate: () => void; onHelp: () => void; onSettings: () => void;
}) {
  const totalLocations = REGIONS.reduce((a, r) => a + r.locations.length, 0);
  const stats: [string, string][] = [
    [`${MAIN_QUESTS.length}`, "Quest utama bercabang"],
    [`${SIDE_QUESTS.length}`, "Quest sampingan, rahasia & bounty"],
    [`${REGIONS.length}`, "Wilayah dunia terbuka"],
    [`${totalLocations}`, "Lokasi yang bisa dijelajahi"],
    [`${NPCS.length}`, "NPC dengan reputasi & ingatan"],
    [`${MONSTERS.length}`, "Monster & bos berfase"],
    [`${ITEMS.length}`, "Item, Common sampai Mythic"],
    ["1–20", "Level karakter, skill per kelas"],
  ];
  return (
    <main>
      {/* ---------- Hero ---------- */}
      <section className="relative flex min-h-[88svh] flex-col justify-end overflow-hidden">
        <div className="absolute inset-0" aria-hidden>
          <img src={heroImg}
            alt=""
            className="hero-zoom h-full w-full object-cover object-[50%_38%]" />
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)] via-[rgba(10,8,6,0.28)] to-[rgba(10,8,6,0.42)]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[rgba(10,8,6,0.55)] via-transparent to-transparent" />
          <div className="fog fog-b" />
          <div className="fog fog-a" />
          {EMBERS.map((e, i) => (
            <span key={i} className="ember" style={{
              left: e.left, width: e.size, height: e.size,
              animationDuration: e.duration, animationDelay: e.delay,
              "--drift": e.drift,
            } as CSSProperties} />
          ))}
        </div>
        <span className="sr-only">Ilustrasi Desa Ashenfall yang terbakar di bawah bulan purnama, tujuh menara segel kuno di kejauhan, gerbang desa bersimbol kuno, dan siluet pria berjubah.</span>

        <div className="relative mx-auto w-full max-w-6xl px-5 pb-24 pt-28 sm:px-8">
          <p className="eyebrow flex items-center gap-3">
            <span className="inline-block h-px w-10 bg-[var(--accent)]" aria-hidden />
            The Forgotten Prophecy
          </p>
          <h1 className="font-display mt-4 text-[clamp(2.9rem,10.5vw,6.2rem)] font-bold leading-[0.98] tracking-[0.04em] text-[#f2e3ba] [text-shadow:0_3px_28px_rgba(0,0,0,0.85)]">
            LEGENDS<br />OF ELDORIA
          </h1>
          <figure className="mt-7 max-w-xl border-l-2 border-[var(--accent)] pl-4 sm:pl-5">
            <blockquote className="text-[17px] italic leading-relaxed text-[#e9d9ae] [text-shadow:0_1px_10px_rgba(0,0,0,0.9)]">
              “Jadi... kau akhirnya terbangun. Aku tidak tahu siapa dirimu sebenarnya. Namun, tujuh
              segel telah melemah. Dan dunia ini tidak akan bertahan lama jika tidak ada yang menghentikannya.”
            </blockquote>
            <figcaption className="eyebrow eyebrow-dim mt-3 !text-[10px]">Pria berjubah · Desa Ashenfall</figcaption>
          </figure>
          <div className="mt-8 flex items-center gap-3" aria-hidden>
            <SealPips filled={0} label="Tujuh segel Eldoria" />
            <span className="text-xs italic text-[var(--dim)]">tujuh segel, dan semuanya melemah</span>
          </div>
        </div>
      </section>

      {/* ---------- Menu utama ---------- */}
      <section className="relative z-10 mx-auto -mt-14 w-full max-w-6xl px-5 sm:px-8" aria-label="Menu utama">
        <div className="panel panel-gold">
          <button type="button" className="menu-row menu-row-primary" onClick={onPlay}>
            <span className="menu-numeral" aria-hidden>I</span>
            <span>
              <span className="font-display block text-xl font-bold tracking-wide text-[#f2e3ba] sm:text-2xl">
                {hasCampaign ? "LANJUTKAN CAMPAIGN" : "MAIN SEKARANG"}
              </span>
              <span className="mt-1 block text-[15px] leading-snug text-[var(--dim)]">
                {hasCampaign
                  ? "Kembali ke dunia Eldoria yang menunggumu — progres tersimpan otomatis."
                  : "Single player bersama Dungeon Master, atau mulai campaign multiplayer bersama teman."}
              </span>
            </span>
            <span className="flex items-center gap-3">
              <span className="hidden text-right text-xs leading-relaxed text-[var(--faint)] md:block">
                Single player<br />Multiplayer s.d. 6 pemain
              </span>
              <Icon name="arrowRight" size={22} className="menu-arrow" />
            </span>
          </button>
          <button type="button" className="menu-row" onClick={onCreate}>
            <span className="menu-numeral" aria-hidden>II</span>
            <span>
              <span className="font-display block text-xl font-bold tracking-wide text-[var(--text)] sm:text-2xl">BUAT KARAKTER</span>
              <span className="mt-1 block text-[15px] leading-snug text-[var(--dim)]">
                Tujuh ras, delapan kelas, enam latar belakang, dan distribusi atribut point-buy.
              </span>
            </span>
            <span className="flex items-center gap-3">
              <span className="hidden text-right text-xs leading-relaxed text-[var(--faint)] md:block">
                7 ras · 8 kelas<br />27 poin atribut
              </span>
              <Icon name="arrowRight" size={22} className="menu-arrow" />
            </span>
          </button>
          <button type="button" className="menu-row" onClick={onJoin}>
            <span className="menu-numeral" aria-hidden>III</span>
            <span>
              <span className="font-display block text-xl font-bold tracking-wide text-[var(--text)] sm:text-2xl">GABUNG ROOM MULTIPLAYER</span>
              <span className="mt-1 block text-[15px] leading-snug text-[var(--dim)]">
                Masukkan kode undangan dari temanmu dan masuk ke campaign yang sama.
              </span>
            </span>
            <span className="flex items-center gap-3">
              <span className="hidden text-right text-xs leading-relaxed text-[var(--faint)] md:block">
                Kode room<br />6 karakter
              </span>
              <Icon name="arrowRight" size={22} className="menu-arrow" />
            </span>
          </button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 px-1">
          <button type="button" className="inline-flex items-center gap-2 py-1 text-sm text-[var(--dim)] transition-colors hover:text-[var(--accent)]" onClick={onHelp}>
            <Icon name="scroll" size={16} /> Panduan Bermain
          </button>
          <button type="button" className="inline-flex items-center gap-2 py-1 text-sm text-[var(--dim)] transition-colors hover:text-[var(--accent)]" onClick={onSettings}>
            <Icon name="gear" size={16} /> Pengaturan
          </button>
          {!hasCharacter && (
            <span className="text-sm italic text-[var(--faint)]">
              Baru pertama kali? Buat karakter dulu, lalu mulai dari Desa Ashenfall.
            </span>
          )}
        </div>
      </section>

      {/* ---------- Tujuh wilayah ---------- */}
      <section className="mx-auto w-full max-w-6xl px-5 pb-4 pt-16 sm:px-8" aria-label="Tujuh wilayah Eldoria">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-bold tracking-wide text-[var(--text)] sm:text-3xl">Tujuh Wilayah Eldoria</h2>
          <span className="eyebrow eyebrow-dim hidden sm:block">Dunia terbuka</span>
        </div>
        <div className="mt-3 h-px bg-gradient-to-r from-[var(--accent)] via-[var(--border)] to-transparent" aria-hidden />
        <ol>
          {REGIONS.map((r, i) => (
            <li key={r.id} className="grid grid-cols-[2.6rem_minmax(0,1fr)] gap-x-3 border-b border-[var(--border-soft)] py-4 sm:grid-cols-[3.5rem_11rem_minmax(0,1fr)_auto] sm:items-baseline sm:gap-x-5">
              <span className="font-display text-lg font-bold" style={{ color: r.color }} aria-hidden>{ROMAN[i]}</span>
              <span className="font-display text-lg font-bold tracking-wide">
                <span style={{ color: r.color }}><Icon name={REGION_ICON[r.id] ?? "pin"} size={19} className="mr-2 -mt-1" /></span>{r.name}
              </span>
              <span className="col-start-2 mt-1 text-[15px] leading-relaxed text-[var(--dim)] sm:col-start-3 sm:mt-0">
                {r.desc}
                <span className="mt-0.5 block text-[13px] italic text-[var(--faint)]">
                  {r.locations.map((l) => l.name).join(" · ")}
                </span>
              </span>
              <span className="tnum col-start-2 mt-1 text-xs tracking-wider text-[var(--faint)] sm:col-start-4 sm:mt-0">
                {r.locations.length} LOKASI
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- Kronik permainan ---------- */}
      <section className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]" aria-label="Tentang permainan">
        <div>
          <p className="eyebrow">RPG teks D&amp;D · Bahasa Indonesia</p>
          <h2 className="font-display mt-3 text-3xl font-bold leading-tight tracking-wide">
            Takdirmu ditentukan<br />dadu — dan pilihanmu.
          </h2>
          <p className="mt-4 max-w-prose text-[16.5px] leading-[1.8] text-[var(--text-soft)]">
            Jelajahi dunia terbuka tujuh wilayah, ikuti {MAIN_QUESTS.length} quest utama bercabang dengan
            beberapa akhir cerita, dan berdialoglah dengan NPC yang mengingat perlakuanmu. Bertarunglah
            dengan sistem d20 lengkap — inisiatif, Armor Class, serangan kritis, slot sihir, kondisi,
            dan penyelamatan kematian. Kumpulkan item dari Common sampai Mythic, berdagang, menempa,
            dan meracik. Ketik tindakan bebasmu sendiri; Dungeon Master di server akan menafsirkannya
            dan melempar dadu dengan adil, tanpa kemenangan otomatis.
          </p>
          <p className="mt-4 max-w-prose text-[16.5px] leading-[1.8] text-[var(--text-soft)]">
            Bermain sendiri ditemani pendamping, atau buat room dan undang sampai lima teman —
            quest, dunia, dan pertarungan dibagi bersama, inventory tetap milik masing-masing.
          </p>
        </div>
        <div>
          <h3 className="eyebrow eyebrow-dim">Isi kronik ini</h3>
          <dl className="mt-3">
            {stats.map(([value, label]) => (
              <div key={label} className="flex items-baseline justify-between gap-4 border-b border-[var(--border-soft)] py-2.5">
                <dt className="text-[15px] text-[var(--dim)]">{label}</dt>
                <dd className="font-display tnum text-xl font-bold text-[var(--accent)]">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <footer className="mx-auto w-full max-w-6xl px-5 pb-12 sm:px-8">
        <div className="ornament text-[11px]">
          <span className="diamond" aria-hidden />
        </div>
        <p className="mt-4 text-center text-sm italic text-[var(--faint)]">
          Legends of Eldoria — The Forgotten Prophecy. Tujuh segel telah melemah; dunia menunggu jawabanmu.
        </p>
      </footer>
    </main>
  );
}

/* ============================================================
   Pembuat karakter: ritual memilih takdir, tujuh tahap.
   ============================================================ */
function Creator({ onBack, onDone, setToast }: {
  onBack: () => void; onDone: () => void; setToast: (s: string) => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [gender, setGender] = useState("");
  const [appearance, setAppearance] = useState("");
  const [personality, setPersonality] = useState("");
  const [raceId, setRaceId] = useState("human");
  const [classId, setClassId] = useState("warrior");
  const [backgroundId, setBackgroundId] = useState("petualang");
  const [base, setBase] = useState<Attrs>({ str: 13, dex: 12, con: 13, int: 10, wis: 11, cha: 10 });
  const [error, setError] = useState("");

  const race = RACES.find((r) => r.id === raceId) ?? RACES[0]!;
  const cls = CLASSES.find((c) => c.id === classId) ?? CLASSES[0]!;
  const bg = BACKGROUNDS.find((b) => b.id === backgroundId) ?? BACKGROUNDS[0]!;
  const spent = ATTR_KEYS.reduce((a, k) => a + (POINT_COST[base[k]] ?? 0), 0);
  const finalAttrs = useMemo(() => {
    const out = {} as Attrs;
    for (const k of ATTR_KEYS) out[k] = base[k] + (race.bonus[k] ?? 0);
    return out;
  }, [base, race]);
  const previewHp = cls.hitDie + attrMod(finalAttrs.con) + (raceId === "dwarf" ? 1 : 0);
  const previewAc = 10 + attrMod(finalAttrs.dex)
    + cls.startingItems.reduce((a, id) => a + (itemById(id)?.acBonus ?? 0), 0);

  const create = useMutation({
    mutationFn: () => api.createCharacter({
      name: name.trim(), gender, appearance, personality,
      raceId, classId, backgroundId, attrs: base,
    }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["home"] });
      setToast(`Karakter ${name.trim()} berhasil dibuat! Pilih mode permainan untuk memulai.`);
      onDone();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Gagal membuat karakter."),
  });

  const adjust = (k: AttrKey, delta: number) => {
    const next = base[k] + delta;
    if (next < 8 || next > 15) return;
    const nextSpent = spent - (POINT_COST[base[k]] ?? 0) + (POINT_COST[next] ?? 0);
    if (nextSpent > POINT_BUDGET) { setError(`Poin atribut habis (${POINT_BUDGET} poin). Turunkan atribut lain dulu.`); return; }
    setError("");
    setBase({ ...base, [k]: next });
  };
  const randomName = () => {
    const names = ["Arka", "Sena", "Laras", "Bima", "Nara", "Damar", "Intan", "Raka", "Sari", "Galih", "Wulan", "Tirta"];
    setName(names[Math.floor(Math.random() * names.length)] ?? "Arka");
  };

  const steps: { id: string; numeral: string; label: string; done: boolean }[] = [
    { id: "tahap-identitas", numeral: "I", label: "Identitas", done: name.trim().length > 0 },
    { id: "tahap-ras", numeral: "II", label: "Ras", done: true },
    { id: "tahap-kelas", numeral: "III", label: "Kelas", done: true },
    { id: "tahap-latar", numeral: "IV", label: "Latar Belakang", done: true },
    { id: "tahap-atribut", numeral: "V", label: "Atribut", done: spent === POINT_BUDGET },
    { id: "tahap-perlengkapan", numeral: "VI", label: "Perlengkapan", done: true },
    { id: "tahap-peneguhan", numeral: "VII", label: "Peneguhan", done: name.trim().length > 0 },
  ];

  const sectionHead = (numeral: string, title: string, intro: string) => (
    <div className="flex items-start gap-4">
      <span className="font-display text-2xl font-bold leading-none text-[var(--brass)]" aria-hidden>{numeral}</span>
      <div>
        <h2 className="font-display text-lg font-bold tracking-wide text-[var(--text)]">{title}</h2>
        <p className="mt-0.5 text-sm italic leading-relaxed text-[var(--dim)]">{intro}</p>
      </div>
    </div>
  );

  const picker = <T extends { id: string; name: string }>(
    items: T[], selected: string, onSelect: (id: string) => void,
    iconOf: (item: T) => IconName | null,
    render: (item: T) => ReactNode, label: string,
  ) => (
    <div className="mt-4 grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label={label}>
      {items.map((item) => {
        const on = selected === item.id;
        const icon = iconOf(item);
        return (
          <button key={item.id} type="button" role="radio" aria-checked={on}
            onClick={() => onSelect(item.id)}
            className={`choice-card p-4 ${on ? "choice-card-on" : ""}`}>
            <span className="flex items-center gap-2.5">
              {icon && <Icon name={icon} size={20} className={on ? "text-[var(--accent)]" : "text-[var(--dim)]"} />}
              <span className="font-display text-[17px] font-bold tracking-wide">{item.name}</span>
              {on && <Icon name="check" size={16} className="ml-auto text-[var(--accent)]" />}
            </span>
            {render(item)}
          </button>
        );
      })}
    </div>
  );

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-14 sm:px-6">
      <div className="flex items-center justify-between gap-3 py-5">
        <button type="button" className="btn-ghost inline-flex items-center gap-2 px-3.5 py-2 text-sm" onClick={onBack}>
          <Icon name="arrowLeft" size={16} /> Menu Utama
        </button>
        <span className="eyebrow eyebrow-dim hidden sm:block">Ritual memilih takdir</span>
        <span className="w-[118px]" aria-hidden />
      </div>
      <div className="text-center">
        <h1 className="font-display text-3xl font-bold tracking-[0.08em] text-[#f2e3ba] sm:text-4xl">PEMBUAT KARAKTER</h1>
        <p className="mx-auto mt-2 max-w-xl text-[15px] italic leading-relaxed text-[var(--dim)]">
          Kael menatapmu dari balik tudungnya: “Sebelum dunia memanggilmu, katakan siapa dirimu.”
        </p>
      </div>

      <nav className="step-rail sticky top-0 z-20 -mx-4 mt-6 overflow-x-auto border-y border-[var(--border-soft)] bg-[rgba(10,8,6,0.94)] px-4 backdrop-blur-sm sm:-mx-6 sm:px-6" aria-label="Tahap pembuatan karakter">
        <ol className="flex min-w-max items-stretch">
          {steps.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`}
                className="flex items-center gap-2 px-3.5 py-3 text-sm text-[var(--dim)] transition-colors hover:text-[var(--accent)]">
                <span className={`font-display font-bold ${s.done ? "text-[var(--accent)]" : "text-[var(--faint)]"}`}>{s.numeral}</span>
                {s.label}
                {s.done && <Icon name="check" size={13} className="text-[var(--accent)]" />}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <section id="tahap-identitas" className="panel mt-6 scroll-mt-20 p-5 sm:p-6">
        {sectionHead("I", "Identitas Karakter", "Nama yang akan diteriakkan party-mu di tengah pertarungan — dan diukir di akhir kronik.")}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="char-name" className="text-sm font-semibold">Nama Karakter <span className="text-[var(--accent)]">*</span></label>
            <div className="mt-1.5 flex gap-2">
              <input id="char-name" {...FIELDS.createCharacter.name} className="input-dark" value={name}
                onChange={(e) => setName(e.target.value)} placeholder="mis. Arka Penjaga Segel" />
              <button type="button" className="btn-ghost flex-none px-3" onClick={randomName} aria-label="Nama acak" title="Nama acak">
                <D20Icon size={20} />
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="char-gender" className="text-sm font-semibold">Jenis Kelamin</label>
            <input id="char-gender" {...FIELDS.createCharacter.gender} className="input-dark mt-1.5" value={gender}
              onChange={(e) => setGender(e.target.value)} placeholder="mis. Perempuan / Laki-laki" />
          </div>
          <div>
            <label htmlFor="char-appearance" className="text-sm font-semibold">Penampilan</label>
            <input id="char-appearance" {...FIELDS.createCharacter.appearance} className="input-dark mt-1.5" value={appearance}
              onChange={(e) => setAppearance(e.target.value)} placeholder="mis. Rambut hitam, bekas luka di pipi, jubah hijau" />
          </div>
          <div>
            <label htmlFor="char-personality" className="text-sm font-semibold">Kepribadian</label>
            <input id="char-personality" {...FIELDS.createCharacter.personality} className="input-dark mt-1.5" value={personality}
              onChange={(e) => setPersonality(e.target.value)} placeholder="mis. Berani, keras kepala, tidak bisa diam melihat ketidakadilan" />
          </div>
        </div>
      </section>

      <section id="tahap-ras" className="panel mt-4 scroll-mt-20 p-5 sm:p-6">
        {sectionHead("II", "Pemilihan Ras", "Darah menentukan bonus atribut dan sifat bawaan yang tidak bisa diubah lagi.")}
        {picker(RACES, raceId, setRaceId, (r) => RACE_ICON[r.id] ?? "user", (r) => (
          <>
            <span className="mt-1.5 block text-sm leading-relaxed text-[var(--dim)]">{r.desc}</span>
            <span className="mt-2 block border-t border-[var(--border-soft)] pt-2 text-[13px] leading-relaxed">
              <span className="font-semibold text-[var(--accent)]">
                {Object.entries(r.bonus).map(([k, v]) => `${k.toUpperCase()} +${v}`).join(" · ")}
              </span>
              <span className="block text-[var(--dim)]">{r.trait}</span>
            </span>
          </>
        ), "Pilih ras")}
      </section>

      <section id="tahap-kelas" className="panel mt-4 scroll-mt-20 p-5 sm:p-6">
        {sectionHead("III", "Pemilihan Kelas", "Jalan hidupmu dalam pertarungan: dadu hit, atribut utama, dan pohon skill sampai level 20.")}
        {picker(CLASSES, classId, setClassId, (c) => CLASS_ICON[c.id] ?? "sword", (c) => (
          <>
            <span className="mt-1.5 block text-sm leading-relaxed text-[var(--dim)]">{c.desc}</span>
            <span className="mt-2 block border-t border-[var(--border-soft)] pt-2 text-[13px] leading-relaxed">
              <span className="font-semibold text-[var(--accent)]">Dadu hit d{c.hitDie} · Atribut utama {c.primary.toUpperCase()}</span>
              <span className="block text-[var(--dim)]">
                {c.caster ? "Pengguna sihir — memiliki slot sihir." : "Bukan pengguna sihir — mengandalkan baja dan keberanian."}
                {" "}Penyelamatan: {c.saves.map((s) => s.toUpperCase()).join(", ")}.
              </span>
            </span>
          </>
        ), "Pilih kelas")}
      </section>

      <section id="tahap-latar" className="panel mt-4 scroll-mt-20 p-5 sm:p-6">
        {sectionHead("IV", "Latar Belakang", "Masa lalumu menentukan emas awal, satu benda pusaka, dan keahlian yang diakui dunia.")}
        {picker(BACKGROUNDS, backgroundId, setBackgroundId, () => null, (b) => (
          <>
            <span className="mt-1.5 block text-sm leading-relaxed text-[var(--dim)]">{b.desc}</span>
            <span className="mt-2 block border-t border-[var(--border-soft)] pt-2 text-[13px] leading-relaxed">
              <span className="font-semibold text-[var(--accent)]">{b.gold} emas awal · {itemById(b.item)?.name}</span>
              <span className="block text-[var(--dim)]">Keahlian: {b.prof}</span>
            </span>
          </>
        ), "Pilih latar belakang")}
      </section>

      <section id="tahap-atribut" className="panel mt-4 scroll-mt-20 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          {sectionHead("V", "Distribusi Atribut", `Point-buy ${POINT_BUDGET} poin, nilai dasar 8–15. Bonus ras ${race.name} ditambahkan otomatis. Atribut utama ${cls.name}: ${cls.primary.toUpperCase()}.`)}
          <div className="text-right">
            <p className="tnum font-display text-2xl font-bold leading-none">
              {spent}<span className="text-base text-[var(--dim)]">/{POINT_BUDGET}</span>
            </p>
            <p className="mt-1 text-xs tracking-wider text-[var(--dim)]">POIN TERPAKAI</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-[5px]" aria-hidden>
          {Array.from({ length: POINT_BUDGET }, (_, i) => (
            <span key={i} className={`pip ${i < spent ? "pip-spent" : ""}`} />
          ))}
        </div>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {ATTR_KEYS.map((k) => {
            const mod = attrMod(finalAttrs[k]);
            const primary = cls.primary === k;
            return (
              <div key={k} className={`border p-3.5 ${primary ? "border-[rgba(201,162,39,0.65)] bg-[rgba(201,162,39,0.06)]" : "border-[var(--border)] bg-black/30"}`}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold">{ATTR_LABEL[k]}</span>
                  {primary && <span className="eyebrow !text-[9px]">Utama</span>}
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <button type="button" className="btn-ghost flex h-10 w-10 items-center justify-center text-lg" onClick={() => adjust(k, -1)}
                    disabled={base[k] <= 8} aria-label={`Kurangi ${ATTR_LABEL[k]}`}>−</button>
                  <div className="text-center">
                    <span className="font-display tnum text-[28px] font-bold leading-none">{finalAttrs[k]}</span>
                    <span className="mt-1 block text-xs text-[var(--dim)]">
                      dasar {base[k]}{(race.bonus[k] ?? 0) > 0 ? ` +${race.bonus[k]} ras` : ""} · modifier{" "}
                      <span className={mod >= 0 ? "font-semibold text-[var(--accent)]" : "font-semibold text-[#d88a7a]"}>
                        {mod >= 0 ? "+" : ""}{mod}
                      </span>
                    </span>
                  </div>
                  <button type="button" className="btn-ghost flex h-10 w-10 items-center justify-center text-lg" onClick={() => adjust(k, 1)}
                    disabled={base[k] >= 15} aria-label={`Tambah ${ATTR_LABEL[k]}`}>+</button>
                </div>
              </div>
            );
          })}
        </div>
        {spent < POINT_BUDGET && (
          <p className="mt-3 text-sm italic text-[var(--dim)]">
            Masih ada {POINT_BUDGET - spent} poin yang belum dibagikan — takdir tidak menunggu yang ragu.
          </p>
        )}
      </section>

      <section id="tahap-perlengkapan" className="panel mt-4 scroll-mt-20 p-5 sm:p-6">
        {sectionHead("VI", "Equipment Awal", `Perlengkapan ${cls.name} dan benda dari masa lalumu sebagai ${bg.name}.`)}
        <ul className="mt-4 divide-y divide-[var(--border-soft)]">
          {[...cls.startingItems, bg.item].map((id, i) => {
            const item = itemById(id);
            return (
              <li key={`${id}-${i}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2.5">
                <span className="font-semibold" style={{ color: RARITY_COLOR[item?.rarity ?? "Common"] }}>
                  {item?.name ?? id}
                  {i === cls.startingItems.length && <span className="ml-2 text-xs font-normal italic text-[var(--faint)]">dari latar belakang</span>}
                </span>
                <span className="text-[13px] text-[var(--dim)]">
                  {item?.cat} · {item?.rarity}
                  {item?.dmgDice ? ` · kerusakan ${item.dmgCount}d${item.dmgDice}` : ""}
                  {item?.acBonus ? ` · AC +${item.acBonus}` : ""}
                </span>
              </li>
            );
          })}
        </ul>
        <h3 className="font-display mt-5 font-bold text-[var(--accent)]">Kemampuan Awal (Level 1)</h3>
        <ul className="mt-2 space-y-2">
          {cls.skills.filter((s) => s.level === 1).map((s) => (
            <li key={s.id} className="text-[15px] leading-relaxed">
              <strong>{s.name}</strong>
              <span className="text-[var(--dim)]"> — {s.desc} ({s.resource === "slot" ? "1 slot sihir" : s.resource === "cooldown" ? `cooldown ${s.cooldown} giliran` : "bebas"})</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="tahap-peneguhan" className="panel panel-gold mt-4 scroll-mt-20 p-5 sm:p-6">
        {sectionHead("VII", "Konfirmasi Karakter", "Periksa lembar takdirmu sekali lagi. Setelah ini, Ashenfall menunggumu.")}
        <div className="mt-5 grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <p className="font-display text-[26px] font-bold leading-tight text-[#f2e3ba]">{name.trim() || "Tanpa Nama"}</p>
            <p className="mt-1 flex items-center gap-2 text-[var(--dim)]">
              <Icon name={RACE_ICON[raceId] ?? "user"} size={16} className="text-[var(--accent)]" />
              {race.name}
              <Icon name={CLASS_ICON[classId] ?? "sword"} size={16} className="ml-1 text-[var(--accent)]" />
              {cls.name} · {bg.name}{gender ? ` · ${gender}` : ""}
            </p>
            {appearance && <p className="mt-2 text-sm italic leading-relaxed text-[var(--dim)]">Penampilan: {appearance}</p>}
            {personality && <p className="text-sm italic leading-relaxed text-[var(--dim)]">Kepribadian: {personality}</p>}
            <dl className="mt-4">
              {([
                ["HP Awal", `${previewHp}`],
                ["Armor Class", `${previewAc}`],
                ["Emas Awal", `${bg.gold}`],
                ["Bonus Proficiency", `+${profBonus(1)}`],
                ["Penyelamatan", cls.saves.map((s) => s.toUpperCase()).join(", ")],
              ] as [string, string][]).map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between border-b border-[var(--border-soft)] py-2">
                  <dt className="text-sm text-[var(--dim)]">{k}</dt>
                  <dd className="font-display tnum text-lg font-bold">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-sm italic leading-relaxed text-[var(--dim)]">Sifat ras — {race.trait}</p>
          </div>
          <div>
            <h3 className="eyebrow eyebrow-dim">Enam atribut</h3>
            <dl className="mt-2">
              {ATTR_KEYS.map((k) => {
                const mod = attrMod(finalAttrs[k]);
                return (
                  <div key={k} className="flex items-baseline justify-between border-b border-[var(--border-soft)] py-2">
                    <dt className="text-sm">
                      <span className="font-display mr-2 font-bold tracking-wider text-[var(--dim)]">{k.toUpperCase()}</span>
                      {ATTR_LABEL[k].split(" (")[0]}
                      {cls.primary === k && <span className="eyebrow ml-2 !text-[9px]">Utama</span>}
                    </dt>
                    <dd className="tnum">
                      <span className="font-display text-lg font-bold">{finalAttrs[k]}</span>
                      <span className={`ml-2 text-sm ${mod >= 0 ? "text-[var(--accent)]" : "text-[#d88a7a]"}`}>
                        ({mod >= 0 ? "+" : ""}{mod})
                      </span>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </div>
        {error && (
          <p role="alert" className="mt-4 border border-[rgba(138,35,35,0.7)] bg-[rgba(92,22,22,0.35)] px-3.5 py-2.5 text-sm text-[#f0c9bb]">{error}</p>
        )}
        <button type="button" className="btn-gold font-display mt-5 flex w-full items-center justify-center gap-2.5 px-5 py-4 text-lg font-bold tracking-wide"
          disabled={create.isPending}
          onClick={() => {
            if (!name.trim()) {
              setError("Nama karakter wajib diisi sebelum memulai petualangan.");
              document.getElementById("tahap-identitas")?.scrollIntoView({ behavior: "smooth" });
              return;
            }
            setError("");
            create.mutate();
          }}>
          <Icon name="sword" size={20} />
          {create.isPending ? "Menempa Takdir..." : "Ciptakan Karakter & Lanjut"}
        </button>
      </section>
    </main>
  );
}

/* ============================================================
   Pemilihan campaign
   ============================================================ */
function Campaigns({ characters, campaigns, loading, joinIntent, onBack, onCreate, onEnter, setToast }: {
  characters: CharacterView[];
  campaigns: { id: number; code: string; name: string; mode: string; status: string; locationId: string; mainStage: number; memberCount: number; myCharacterId: number; isHost: boolean; updatedAt: string }[];
  loading: boolean; joinIntent: boolean; onBack: () => void; onCreate: () => void;
  onEnter: (id: number) => void; setToast: (s: string) => void;
}) {
  const queryClient = useQueryClient();
  const [selectedChar, setSelectedChar] = useState<number | null>(null);
  const [campaignName, setCampaignName] = useState("The Forgotten Prophecy");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState("");
  const joinRef = useRef<HTMLInputElement>(null);
  const charId = selectedChar ?? characters[0]?.id ?? null;
  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ["home"] });
  const onErr = (e: unknown) => setError(e instanceof Error ? e.message : "Terjadi kesalahan.");

  useEffect(() => {
    if (joinIntent) {
      const t = setTimeout(() => {
        joinRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        joinRef.current?.focus({ preventScroll: true });
      }, 120);
      return () => clearTimeout(t);
    }
  }, [joinIntent]);

  const createCampaign = useMutation({
    mutationFn: (mode: "single" | "multi") => api.createCampaign({ characterId: charId!, mode, name: campaignName.trim() || "The Forgotten Prophecy" }),
    onSuccess: (data) => { invalidate(); onEnter(data.campaignId); },
    onError: onErr,
  });
  const join = useMutation({
    mutationFn: () => api.joinCampaign({ code: joinCode.trim(), characterId: charId! }),
    onSuccess: (data) => { invalidate(); setToast("Berhasil bergabung ke room!"); onEnter(data.campaignId); },
    onError: onErr,
  });
  const deleteChar = useMutation({
    mutationFn: (id: number) => api.deleteCharacter({ characterId: id }),
    onSuccess: () => { invalidate(); setToast("Karakter dihapus."); },
    onError: onErr,
  });
  const leave = useMutation({
    mutationFn: (c: { id: number; myCharacterId: number }) => api.leaveCampaign({ campaignId: c.id, characterId: c.myCharacterId }),
    onSuccess: () => { invalidate(); setToast("Kamu keluar dari campaign."); },
    onError: onErr,
  });
  const removeCampaign = useMutation({
    mutationFn: (id: number) => api.deleteCampaign({ campaignId: id }),
    onSuccess: () => { invalidate(); setToast("Campaign dihapus."); },
    onError: onErr,
  });
  const [confirmDelete, setConfirmDelete] = useState<string>("");

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-14 sm:px-6">
      <div className="flex items-center justify-between gap-3 py-5">
        <button type="button" className="btn-ghost inline-flex items-center gap-2 px-3.5 py-2 text-sm" onClick={onBack}>
          <Icon name="arrowLeft" size={16} /> Menu Utama
        </button>
        <span className="eyebrow eyebrow-dim hidden sm:block">Autosave di server</span>
        <span className="w-[118px]" aria-hidden />
      </div>
      <h1 className="font-display text-center text-3xl font-bold tracking-[0.08em] text-[#f2e3ba] sm:text-4xl">PILIH PETUALANGAN</h1>
      {error && (
        <p role="alert" className="mt-4 border border-[rgba(138,35,35,0.7)] bg-[rgba(92,22,22,0.35)] px-3.5 py-2.5 text-sm text-[#f0c9bb]">{error}</p>
      )}
      {loading && <p className="py-10 text-center italic text-[var(--dim)]">Memuat karakter dan campaign...</p>}

      <section className="panel mt-7 p-5 sm:p-6" aria-label="Karaktermu">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display flex items-center gap-2.5 text-lg font-bold tracking-wide">
            <Icon name="user" size={19} className="text-[var(--accent)]" /> Karaktermu
          </h2>
          <button type="button" className="btn-gold inline-flex items-center gap-2 px-3.5 py-2 text-sm" onClick={onCreate}>
            <Icon name="plus" size={15} /> Buat Karakter Baru
          </button>
        </div>
        {characters.length === 0 && !loading && (
          <p className="mt-3 leading-relaxed text-[var(--dim)]">
            Belum ada karakter. Buat karakter pertamamu untuk memulai The Forgotten Prophecy dari Desa Ashenfall.
          </p>
        )}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {characters.map((c) => {
            const on = charId === c.id;
            return (
              <div key={c.id} className={`choice-card p-4 ${on ? "choice-card-on" : ""}`}>
                <button type="button" className="w-full text-left" onClick={() => setSelectedChar(c.id)}
                  aria-label={`Pilih karakter ${c.name}`} aria-pressed={on}>
                  <span className="flex items-center gap-2.5">
                    <Icon name={CLASS_ICON[c.classId] ?? "sword"} size={20} className="text-[var(--accent)]" />
                    <span className="font-display text-lg font-bold tracking-wide">{c.name}</span>
                    {on && <span className="eyebrow ml-auto !text-[9px]">Terpilih</span>}
                  </span>
                  <span className="mt-1 block text-sm text-[var(--dim)]">
                    {raceName(c.raceId)} {className(c.classId)} · {bgName(c.backgroundId)} · Level {c.level}
                  </span>
                  <span className="mt-3 block"><Bars c={c} /></span>
                  <span className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--text-soft)]">
                    <span className="inline-flex items-center gap-1.5"><Icon name="shield" size={15} className="text-[var(--dim)]" /> AC {c.ac}</span>
                    <span className="inline-flex items-center gap-1.5"><Icon name="coin" size={15} className="text-[var(--accent)]" /> {c.gold} emas</span>
                    <span className="inline-flex items-center gap-1.5"><Icon name="pin" size={15} className="text-[var(--dim)]" /> {locById(c.locationId)?.name ?? c.locationId}</span>
                  </span>
                </button>
                {confirmDelete === `char-${c.id}` ? (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border-soft)] pt-3">
                    <button type="button" className="btn-blood px-3 py-1.5 text-sm" onClick={() => deleteChar.mutate(c.id)}>Ya, Hapus {c.name}</button>
                    <button type="button" className="btn-ghost px-3 py-1.5 text-sm" onClick={() => setConfirmDelete("")}>Batal</button>
                  </div>
                ) : (
                  <button type="button" className="mt-3 border-t border-[var(--border-soft)] pt-2.5 text-sm text-[var(--faint)] transition-colors hover:text-[#d88a7a]"
                    onClick={() => setConfirmDelete(`char-${c.id}`)}>
                    Hapus Karakter
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel mt-4 p-5 sm:p-6" aria-label="Campaign tersimpan">
        <h2 className="font-display flex items-center gap-2.5 text-lg font-bold tracking-wide">
          <Icon name="book" size={19} className="text-[var(--accent)]" /> Campaign Tersimpan
        </h2>
        {campaigns.length === 0 && <p className="mt-2 text-[var(--dim)]">Belum ada campaign. Mulai campaign baru di bawah ini.</p>}
        <div className="mt-2 divide-y divide-[var(--border-soft)]">
          {campaigns.map((camp) => (
            <article key={camp.id} className="py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-lg font-bold tracking-wide">{camp.name}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--dim)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Icon name={camp.mode === "multi" ? "users" : "user"} size={15} />
                      {camp.mode === "multi" ? `Multiplayer · ${camp.memberCount}/6 pemain` : "Single Player"}
                    </span>
                    <span>{camp.status === "selesai" ? "Selesai" : `Quest utama ${Math.min(camp.mainStage + 1, 30)}/30`}</span>
                    <span className="inline-flex items-center gap-1.5">
                      <Icon name="pin" size={15} /> {locById(camp.locationId)?.name ?? camp.locationId}
                    </span>
                    {camp.isHost && <span className="inline-flex items-center gap-1.5 text-[var(--accent)]"><Icon name="crown" size={15} /> Host</span>}
                  </p>
                  {camp.mode === "multi" && (
                    <p className="mt-1 text-sm text-[var(--dim)]">
                      Kode room: <strong className="font-display tracking-[0.25em] text-[var(--accent)]">{camp.code}</strong>
                    </p>
                  )}
                  <p className="mt-1 flex items-center gap-2.5 text-xs text-[var(--faint)]">
                    <SealPips filled={Math.min(7, Math.floor(camp.mainStage / 5))} />
                    Terakhir dimainkan {new Date(camp.updatedAt).toLocaleString("id-ID")}
                  </p>
                </div>
                <button type="button" className="btn-gold inline-flex items-center gap-2 px-4 py-2.5" onClick={() => onEnter(camp.id)}>
                  <Icon name="play" size={16} /> Masuk Campaign
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2">
                {confirmDelete === `leave-${camp.id}` ? (
                  <>
                    <button type="button" className="btn-blood px-3 py-1.5 text-sm" onClick={() => leave.mutate(camp)}>Ya, Keluar</button>
                    <button type="button" className="btn-ghost px-3 py-1.5 text-sm" onClick={() => setConfirmDelete("")}>Batal</button>
                  </>
                ) : (
                  <button type="button" className="py-1 text-sm text-[var(--faint)] transition-colors hover:text-[var(--text)]" onClick={() => setConfirmDelete(`leave-${camp.id}`)}>
                    Keluar Campaign
                  </button>
                )}
                {camp.isHost && (confirmDelete === `del-${camp.id}` ? (
                  <>
                    <button type="button" className="btn-blood px-3 py-1.5 text-sm" onClick={() => removeCampaign.mutate(camp.id)}>Ya, Hapus Permanen</button>
                    <button type="button" className="btn-ghost px-3 py-1.5 text-sm" onClick={() => setConfirmDelete("")}>Batal</button>
                  </>
                ) : (
                  <button type="button" className="py-1 text-sm text-[var(--faint)] transition-colors hover:text-[#d88a7a]" onClick={() => setConfirmDelete(`del-${camp.id}`)}>
                    Hapus Campaign (Host)
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="panel panel-gold p-5 sm:p-6" aria-label="Campaign baru">
          <h2 className="font-display flex items-center gap-2.5 text-lg font-bold tracking-wide">
            <Icon name="sword" size={19} className="text-[var(--accent)]" /> Campaign Baru
          </h2>
          <label htmlFor="campaign-name" className="mt-4 block text-sm font-semibold">Nama Campaign</label>
          <input id="campaign-name" {...FIELDS.createCampaign.name} className="input-dark mt-1.5" value={campaignName}
            onChange={(e) => setCampaignName(e.target.value)} />
          <p className="mt-2.5 text-sm text-[var(--dim)]">
            Karakter terpilih: <strong className="text-[var(--text)]">{characters.find((c) => c.id === charId)?.name ?? "— belum ada karakter —"}</strong>
          </p>
          <div className="mt-4 space-y-2.5">
            <button type="button" className="btn-gold flex w-full items-center gap-3 px-4 py-3.5 text-left" disabled={!charId || createCampaign.isPending}
              onClick={() => { setError(""); createCampaign.mutate("single"); }}>
              <Icon name="user" size={20} />
              <span>
                <span className="font-display block font-bold tracking-wide">Single Player</span>
                <span className="block text-[13px] font-normal opacity-80">Bersama Dungeon Master &amp; pendamping Lyra</span>
              </span>
            </button>
            <button type="button" className="btn-ghost flex w-full items-center gap-3 px-4 py-3.5 text-left" disabled={!charId || createCampaign.isPending}
              onClick={() => { setError(""); createCampaign.mutate("multi"); }}>
              <Icon name="users" size={20} className="text-[var(--accent)]" />
              <span>
                <span className="font-display block font-bold tracking-wide">Buat Room Multiplayer</span>
                <span className="block text-[13px] text-[var(--dim)]">Dapatkan kode undangan, maks. 6 pemain</span>
              </span>
            </button>
          </div>
        </section>
        <section className={`panel p-5 sm:p-6 ${joinIntent ? "panel-gold" : ""}`} aria-label="Gabung room teman">
          <h2 className="font-display flex items-center gap-2.5 text-lg font-bold tracking-wide">
            <Icon name="key" size={19} className="text-[var(--accent)]" /> Gabung Room Teman
          </h2>
          <label htmlFor="join-code" className="mt-4 block text-sm font-semibold">Kode Room</label>
          <input id="join-code" ref={joinRef} {...FIELDS.joinCampaign.code}
            className="input-dark font-display mt-1.5 text-center text-xl font-bold uppercase tracking-[0.4em]" value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="K7X2PA" autoComplete="off" />
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--dim)]">
            Kamu masuk dengan karakter terpilih di atas. Bila terputus, masuk lagi dengan kode yang sama —
            keadaanmu tersimpan di server.
          </p>
          <button type="button" className="btn-gold font-display mt-4 flex w-full items-center justify-center gap-2.5 px-4 py-3.5 font-bold tracking-wide"
            disabled={!charId || !joinCode.trim() || join.isPending}
            onClick={() => { setError(""); join.mutate(); }}>
            <Icon name="door" size={19} />
            {join.isPending ? "Menghubungkan..." : "Gabung Room"}
          </button>
          {!charId && (
            <p className="mt-2.5 text-sm italic text-[var(--dim)]">Buat karakter dulu sebelum bergabung ke room temanmu.</p>
          )}
        </section>
      </div>
    </main>
  );
}

/* ============================================================
   Ruang game: narasi di tengah sebagai pusat, lembar karakter
   ramping di kiri, jurnal & peta di kanan. Ponsel: tab bawah.
   ============================================================ */
interface MemberView { character: CharacterView; role: string; isMe: boolean; online: boolean }
interface CombatView {
  enemies: { uid: string; monsterId: string; name: string; hp: number; maxHp: number; ac: number; boss: boolean; conditions: string[]; phase: number }[];
  order: { kind: string; id: string; name: string; init: number }[];
  turnIndex: number; round: number;
  flags: Record<string, { dodge?: boolean; hidden?: boolean; advantage?: boolean; deathSuccess?: number; deathFail?: number; cooldowns?: Record<string, number> }>;
  companion?: { name: string; hp: number; maxHp: number; ac: number };
  questId?: string;
}

function GameRoom({ campaignId, settings, onExit, onSettings, onHelp, setToast }: {
  campaignId: number; settings: Settings;
  onExit: () => void; onSettings: () => void; onHelp: () => void; setToast: (s: string) => void;
}) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"cerita" | "karakter" | "quest" | "peta" | "tas" | "party">("cerita");
  const [freeText, setFreeText] = useState("");
  const [chatText, setChatText] = useState("");
  const [error, setError] = useState("");
  const [diceOverlay, setDiceOverlay] = useState<DiceDetail | null>(null);
  const [diceFace, setDiceFace] = useState(20);
  const [targetUid, setTargetUid] = useState<string>("");
  const [selectedNpc, setSelectedNpc] = useState<string>("");
  const feedRef = useRef<HTMLDivElement>(null);
  const lastEventId = useRef(0);

  const query = useQuery({
    queryKey: ["campaign", campaignId],
    queryFn: () => api.getCampaign({ campaignId }),
    refetchInterval: 4000,
  });
  const data = query.data as {
    campaign: { id: number; code: string; name: string; mode: string; status: string; locationId: string; mainStage: number; version: number };
    members: MemberView[]; events: GameEvent[];
    messages: { id: number; characterId: number; characterName: string; body: string }[];
    quests: Record<string, string>; combat: CombatView | null;
    memory: { id: number; kind: string; text: string }[];
    world: { npcRep: Record<string, number>; regionRep: Record<string, number>; discovered: string[]; secrets: string[]; choices: string[]; ending: string | null; lyraJoined: boolean };
    myCharacterId: number; isHost: boolean;
  } | undefined;

  const me = data?.members.find((m) => m.character.id === data.myCharacterId)?.character;
  const loc = data ? locById(data.campaign.locationId) : undefined;
  const mainQuest = data ? (MAIN_QUESTS[data.campaign.mainStage] ?? null) : null;
  const combat = data?.combat ?? null;
  const currentTurn = combat ? combat.order[combat.turnIndex % combat.order.length] : null;
  const myTurn = Boolean(combat && currentTurn?.kind === "player" && Number(currentTurn.id) === data?.myCharacterId);

  useEffect(() => {
    const events = data?.events ?? [];
    const last = events[events.length - 1];
    if (last && last.id !== lastEventId.current) {
      const first = lastEventId.current === 0;
      lastEventId.current = last.id;
      if (!first && settings.sound && (last.kind === "quest" || last.kind === "level" || last.kind === "akhir")) playChime();
      feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: settings.reduceMotion ? "auto" : "smooth" });
    }
  }, [data?.events, settings.sound, settings.reduceMotion]);

  useEffect(() => {
    if (!diceOverlay || settings.reduceMotion) return;
    const interval = setInterval(() => setDiceFace(1 + Math.floor(Math.random() * 20)), 70);
    const stop = setTimeout(() => clearInterval(interval), 620);
    const dismiss = setTimeout(() => setDiceOverlay(null), 2400);
    return () => { clearInterval(interval); clearTimeout(stop); clearTimeout(dismiss); };
  }, [diceOverlay, settings.reduceMotion]);

  const act = useMutation({
    mutationFn: (args: Record<string, unknown>) => api.performAction({
      campaignId, characterId: data!.myCharacterId,
      expectedVersion: data!.campaign.version, type: String(args.type),
      ...(args as object),
    } as Parameters<typeof api.performAction>[0]),
    onSuccess: (result) => {
      setError("");
      const dice = (result as { dice?: DiceDetail | null }).dice;
      if (dice) {
        if (settings.sound) playDiceSound();
        if (!settings.reduceMotion) setDiceOverlay(dice);
      }
      void queryClient.invalidateQueries({ queryKey: ["campaign", campaignId] });
      void queryClient.invalidateQueries({ queryKey: ["home"] });
    },
    onError: (e) => {
      setError(e instanceof Error ? e.message : "Tindakan gagal.");
      void queryClient.invalidateQueries({ queryKey: ["campaign", campaignId] });
    },
  });
  const doAct = (type: string, extra: Record<string, unknown> = {}) => {
    if (act.isPending) return;
    act.mutate({ type, ...extra });
  };
  const sendChat = useMutation({
    mutationFn: () => api.sendMessage({ campaignId, characterId: data!.myCharacterId, body: chatText.trim() }),
    onSuccess: () => {
      setChatText("");
      void queryClient.invalidateQueries({ queryKey: ["campaign", campaignId] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Pesan gagal terkirim."),
  });

  if (query.isPending || !data || !me || !loc) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-20 text-center">
        <D20Icon size={44} className="mx-auto text-[var(--accent)]" />
        <p className="font-display mt-4 text-xl font-bold tracking-wide">Membuka gerbang Eldoria...</p>
        <p className="mt-2 italic text-[var(--dim)]">Memuat campaign, party, dan riwayat perjalanan.</p>
        {query.error && <p role="alert" className="mt-4 text-[#d88a7a]">{query.error instanceof Error ? query.error.message : "Gagal memuat campaign."}</p>}
        <button type="button" className="btn-ghost mt-6 inline-flex items-center gap-2 px-4 py-2" onClick={onExit}>
          <Icon name="arrowLeft" size={16} /> Kembali
        </button>
      </main>
    );
  }

  const region = regionById(loc.regionId);
  const npcsHere = loc.npcs.map((id) => npcById(id)).filter(Boolean);
  const activeNpc = npcsHere.find((n) => n!.id === selectedNpc) ?? npcsHere[0];
  const approaches: { id: string; label: string; icon: IconName }[] = [
    { id: "bicara", label: "Berbicara", icon: "chat" }, { id: "tanya-rahasia", label: "Tanya Rahasia", icon: "eye" },
    { id: "bujuk", label: "Membujuk", icon: "feather" }, { id: "negosiasi", label: "Bernegosiasi", icon: "scale" },
    { id: "bohong", label: "Berbohong", icon: "mask" }, { id: "ancam", label: "Mengancam", icon: "flame" },
    { id: "bantu", label: "Menawarkan Bantuan", icon: "heart" }, { id: "serang", label: "Menyerang", icon: "sword" },
  ];
  const sealsStable = Math.min(7, Math.floor(data.campaign.mainStage / 5));

  const leftPanel = (
    <div className="space-y-4">
      <section className="panel panel-gold p-4" aria-label="Lembar karakter">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 flex-none items-center justify-center border border-[rgba(201,162,39,0.5)] bg-black/40">
            <Icon name={CLASS_ICON[me.classId] ?? "sword"} size={22} className="text-[var(--accent)]" />
          </span>
          <div className="min-w-0">
            <p className="font-display truncate text-lg font-bold leading-tight tracking-wide">{me.name}</p>
            <p className="text-[13px] leading-snug text-[var(--dim)]">
              {raceName(me.raceId)} {className(me.classId)} · {bgName(me.backgroundId)}
            </p>
          </div>
          <span className="ml-auto text-right">
            <span className="font-display tnum block text-xl font-bold leading-none text-[var(--accent)]">{me.level}</span>
            <span className="text-[10px] tracking-widest text-[var(--dim)]">LEVEL</span>
          </span>
        </div>
        <div className="mt-3.5"><Bars c={me} /></div>
        <dl className="mt-3.5 grid grid-cols-3 divide-x divide-[var(--border-soft)] border-y border-[var(--border-soft)] py-2.5 text-center">
          <div>
            <dd className="font-display tnum flex items-center justify-center gap-1.5 text-lg font-bold leading-none">
              <Icon name="shield" size={16} className="text-[var(--dim)]" />{me.ac}
            </dd>
            <dt className="mt-1 text-[10px] tracking-widest text-[var(--dim)]">ARMOR CLASS</dt>
          </div>
          <div>
            <dd className="font-display tnum flex items-center justify-center gap-1.5 text-lg font-bold leading-none text-[var(--accent)]">
              <Icon name="coin" size={16} />{me.gold}
            </dd>
            <dt className="mt-1 text-[10px] tracking-widest text-[var(--dim)]">EMAS</dt>
          </div>
          <div>
            <dd className="font-display tnum flex items-center justify-center gap-1.5 text-lg font-bold leading-none">
              <Icon name="wand" size={16} className="text-[var(--dim)]" />
              {me.spellSlotsMax > 0 ? `${me.spellSlotsMax - me.spellSlotsUsed}/${me.spellSlotsMax}` : "—"}
            </dd>
            <dt className="mt-1 text-[10px] tracking-widest text-[var(--dim)]">SLOT SIHIR</dt>
          </div>
        </dl>
        <dl className="mt-1">
          {ATTR_KEYS.map((k) => {
            const mod = attrMod(me.attrs[k]);
            return (
              <div key={k} className="flex items-baseline justify-between border-b border-[var(--border-soft)] py-[5px] last:border-b-0" title={ATTR_LABEL[k]}>
                <dt className="text-[13px] text-[var(--dim)]">
                  <span className="font-display mr-2 font-bold tracking-wider text-[var(--text-soft)]">{k.toUpperCase()}</span>
                  {ATTR_LABEL[k].split(" (")[0]}
                </dt>
                <dd className="tnum text-sm">
                  <span className="font-display text-base font-bold">{me.attrs[k]}</span>
                  <span className={`ml-1.5 ${mod >= 0 ? "text-[var(--accent)]" : "text-[#d88a7a]"}`}>({mod >= 0 ? "+" : ""}{mod})</span>
                </dd>
              </div>
            );
          })}
        </dl>
        <p className="mt-2.5 text-xs leading-relaxed text-[var(--dim)]">
          Bonus proficiency +{profBonus(me.level)} · Kondisi: {me.conditions.length ? me.conditions.join(", ") : "sehat"}
        </p>
        <SkillTree c={me} />
      </section>

      <section className="panel p-4" aria-label="Anggota party">
        <h3 className="font-display flex items-center gap-2 font-bold tracking-wide">
          <Icon name="users" size={18} className="text-[var(--accent)]" />
          Party{data.campaign.mode === "multi" ? ` (${data.members.length}/6)` : ""}
        </h3>
        <div className="mt-3 space-y-2.5">
          {data.members.map((m) => (
            <div key={m.character.id} className="border border-[var(--border)] bg-black/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 font-semibold">
                  <Icon name={CLASS_ICON[m.character.classId] ?? "sword"} size={16} className="text-[var(--dim)]" />
                  <span className="truncate">{m.character.name}{m.isMe ? " (kamu)" : ""}</span>
                </span>
                <span className="flex flex-none items-center gap-1.5 text-xs text-[var(--dim)]">
                  <span className={`h-2 w-2 rounded-full ${m.online ? "bg-[#8fbf6a]" : "bg-[#5a4d36]"}`} aria-hidden />
                  {m.online ? "daring" : "luring"}{m.role === "host" ? " · host" : ""}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[var(--dim)]">{raceName(m.character.raceId)} {className(m.character.classId)} · Level {m.character.level} · AC {m.character.ac}</p>
              <div className="mt-2"><Bars c={m.character} compact /></div>
            </div>
          ))}
          {data.campaign.mode === "single" && data.world.lyraJoined && (
            <div className="border border-[var(--border)] bg-black/30 p-3">
              <span className="flex items-center gap-2 font-semibold">
                <Icon name="bow" size={16} className="text-[var(--dim)]" /> Lyra
              </span>
              <p className="mt-0.5 text-xs text-[var(--dim)]">Elf Ranger · NPC pendamping — ikut bertarung bersamamu.</p>
              {combat?.companion && <p className="tnum mt-1 text-xs">HP {combat.companion.hp}/{combat.companion.maxHp}</p>}
            </div>
          )}
        </div>
        {data.campaign.mode === "multi" && (
          <p className="mt-3 text-sm text-[var(--dim)]">
            Kode room: <strong className="font-display tracking-[0.25em] text-[var(--accent)]">{data.campaign.code}</strong>
          </p>
        )}
      </section>
    </div>
  );

  const centerPanel = (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Spanduk lokasi */}
      <section className="panel panel-gold relative overflow-hidden" aria-label={`Lokasi saat ini: ${loc.name}`}>
        {loc.id === "ashenfall" ? (
          <div className="absolute inset-0" aria-hidden>
            <img src={heroImg} alt="" className="h-full w-full object-cover object-[50%_62%]" />
            <div className="absolute inset-0 bg-gradient-to-r from-[rgba(10,8,6,0.92)] via-[rgba(10,8,6,0.72)] to-[rgba(10,8,6,0.35)]" />
          </div>
        ) : (
          <div className="pattern-band absolute inset-0" aria-hidden style={{
            backgroundColor: "rgba(8,6,4,0.55)",
            boxShadow: `inset 0 0 90px ${region?.color ?? "#8a6d2f"}22`,
          }} />
        )}
        <div className="relative p-4 sm:p-5">
          <p className="eyebrow !text-[10px]" style={{ color: region?.color ?? undefined }}>
            {loc.regionName} · {loc.type === "desa" ? "Desa" : loc.type === "kota" ? "Kota" : loc.type === "dungeon" ? "Dungeon" : "Alam liar"}
          </p>
          <div className="mt-1 flex flex-wrap items-start justify-between gap-2">
            <h2 className="font-display text-[26px] font-bold leading-tight tracking-wide text-[#f2e3ba] [text-shadow:0_2px_14px_rgba(0,0,0,0.8)]">
              <span className="mr-2" style={{ color: region?.color }} aria-hidden>{loc.symbol}</span>{loc.name}
            </h2>
            <span className="inline-flex items-center gap-1.5 border border-[var(--border)] bg-black/55 px-2.5 py-1 text-xs text-[var(--dim)]">
              <Icon name={data.campaign.mode === "multi" ? "users" : "user"} size={13} />
              {data.campaign.mode === "multi" ? `Room ${data.campaign.code}` : "Single Player"}
              <span aria-hidden>·</span>
              <Icon name="check" size={13} className="text-[#8fbf6a]" /> Tersimpan
            </span>
          </div>
          <p className="mt-1.5 max-w-prose text-[15px] leading-relaxed text-[var(--text-soft)] [text-shadow:0_1px_8px_rgba(0,0,0,0.85)]">{loc.desc}</p>
          {(loc.shop || loc.blacksmith || loc.alchemy) && (
            <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[var(--dim)]">
              {loc.shop && <span className="inline-flex items-center gap-1.5"><Icon name="shop" size={14} className="text-[var(--accent)]" /> Toko</span>}
              {loc.blacksmith && <span className="inline-flex items-center gap-1.5"><Icon name="hammer" size={14} className="text-[var(--accent)]" /> Pandai Besi</span>}
              {loc.alchemy && <span className="inline-flex items-center gap-1.5"><Icon name="flask" size={14} className="text-[var(--accent)]" /> Alkimia</span>}
            </p>
          )}
        </div>
      </section>

      {combat && (
        <CombatPanel
          combat={combat} me={me} members={data.members} myTurn={myTurn}
          currentTurnName={currentTurn?.name ?? ""} targetUid={targetUid} setTargetUid={setTargetUid}
          doAct={doAct} pending={act.isPending}
        />
      )}

      {/* Narasi — pusat pengalaman */}
      <section className="panel mt-3 flex min-h-[320px] flex-1 flex-col p-4 sm:p-5" aria-label="Narasi Dungeon Master">
        <h3 className="flex items-center gap-3">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[rgba(201,162,39,0.5)]" aria-hidden />
          <span className="eyebrow flex items-center gap-2">
            <Icon name="book" size={15} /> Narasi Dungeon Master
          </span>
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[rgba(201,162,39,0.5)]" aria-hidden />
        </h3>
        <div ref={feedRef} className="feed-scroll mt-4 min-h-0 flex-1 space-y-5 overflow-y-auto pr-1.5" style={{ maxHeight: "54vh" }}>
          {data.events.map((e, idx) => {
            const isLast = idx === data.events.length - 1;
            const moment = e.kind === "quest" || e.kind === "level" || e.kind === "akhir";
            const danger = e.kind === "bahaya" || e.kind === "combat";
            return (
              <article key={e.id}
                className={`${isLast ? "fade-up" : ""} ${moment ? "event-moment" : e.kind === "pemain" ? "event-player" : danger ? "event-danger" : ""}`}>
                {e.title && (
                  <h4 className={`font-display flex items-center gap-2 text-[15px] font-bold tracking-wide ${
                    moment ? "text-[var(--accent)]" : e.kind === "pemain" ? "text-[#b9c9d8]" : danger ? "text-[#d88a7a]" : "text-[#d8c08a]"
                  }`}>
                    {moment && <Icon name={e.kind === "level" ? "star" : e.kind === "akhir" ? "trophy" : "scroll"} size={16} />}
                    {e.kind === "pemain" && <Icon name="chat" size={15} />}
                    {danger && <Icon name="sword" size={15} />}
                    {e.title}
                  </h4>
                )}
                {isLast && settings.typewriter && !settings.reduceMotion
                  ? <TypewriterText text={e.body} dropcap={idx === 0} />
                  : <p className={`narrative mt-1 whitespace-pre-wrap ${idx === 0 ? "dropcap" : ""}`}>{e.body}</p>}
                {e.dice && <DiceBadge dice={e.dice} />}
              </article>
            );
          })}
        </div>
      </section>

      {error && (
        <p role="alert" className="mt-3 border border-[rgba(138,35,35,0.7)] bg-[rgba(92,22,22,0.35)] px-3.5 py-2.5 text-sm text-[#f0c9bb]">{error}</p>
      )}

      {!combat && (
        <section className="panel mt-3 p-4 sm:p-5" aria-label="Tindakan cepat">
          <h3 className="eyebrow flex items-center gap-2"><Icon name="spark" size={15} /> Tindakan Cepat</h3>
          {mainQuest && (
            <button type="button" className="btn-gold mt-3 flex w-full items-center gap-3 px-4 py-3.5 text-left" disabled={act.isPending}
              onClick={() => {
                if (mainQuest.task === "ending") { setTab("quest"); setToast("Pilih akhir ceritamu di panel Quest."); return; }
                if (data.campaign.locationId !== mainQuest.locationId) {
                  doAct("travel", { locationId: mainQuest.locationId });
                } else {
                  doAct("objective", { questId: mainQuest.id });
                }
              }}>
              <Icon name="target" size={21} />
              <span>
                <span className="font-display block font-bold tracking-wide">
                  {data.campaign.locationId !== mainQuest.locationId
                    ? `Pergi ke ${locById(mainQuest.locationId)?.name}`
                    : mainQuest.actionLabel}
                </span>
                <span className="block text-[13px] font-normal opacity-80">
                  Quest utama {Math.min(data.campaign.mainStage + 1, 30)}/30 — {mainQuest.title}
                </span>
              </span>
              <Icon name="arrowRight" size={19} className="ml-auto" />
            </button>
          )}
          <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <button type="button" className="btn-ghost flex items-center gap-2 px-3 py-2.5 text-sm" disabled={act.isPending} onClick={() => doAct("explore")}>
              <Icon name="search" size={16} className="text-[var(--accent)]" /> Jelajahi {loc.name}
            </button>
            {loc.monsters.length > 0 && (
              <button type="button" className="btn-ghost flex items-center gap-2 px-3 py-2.5 text-sm" disabled={act.isPending} onClick={() => doAct("encounter")}>
                <Icon name="sword" size={16} className="text-[#c0503f]" /> Cari Musuh
              </button>
            )}
            <button type="button" className="btn-ghost flex items-center gap-2 px-3 py-2.5 text-sm" disabled={act.isPending} onClick={() => doAct("rest", { restKind: "pendek" })}>
              <Icon name="moon" size={16} className="text-[var(--accent)]" /> Istirahat Pendek
            </button>
            <button type="button" className="btn-ghost flex items-center gap-2 px-3 py-2.5 text-sm" disabled={act.isPending} onClick={() => doAct("rest", { restKind: "panjang" })}>
              <Icon name="bed" size={16} className="text-[var(--accent)]" /> Istirahat Panjang
            </button>
            <button type="button" className="btn-ghost flex items-center gap-2 px-3 py-2.5 text-sm" onClick={() => setTab("peta")}>
              <Icon name="map" size={16} className="text-[var(--accent)]" /> Peta Dunia
            </button>
            <button type="button" className="btn-ghost flex items-center gap-2 px-3 py-2.5 text-sm" onClick={() => setTab("tas")}>
              <Icon name="backpack" size={16} className="text-[var(--accent)]" /> Tas &amp; Toko
            </button>
          </div>

          {npcsHere.length > 0 && activeNpc && (
            <div className="mt-4 border border-[var(--border)] bg-black/30 p-3.5">
              <p className="eyebrow eyebrow-dim !text-[10px]">NPC di sini</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {npcsHere.map((n) => (
                  <button key={n!.id} type="button" onClick={() => setSelectedNpc(n!.id)}
                    className={`chip px-3 py-1.5 text-sm ${activeNpc.id === n!.id ? "chip-on" : ""}`}
                    aria-label={`Pilih NPC ${n!.name}`} aria-pressed={activeNpc.id === n!.id}>
                    {n!.name}
                    <span className="tnum ml-1.5 text-xs text-[var(--dim)]">hubungan {data.world.npcRep[n!.id] ?? 0}</span>
                  </button>
                ))}
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--dim)]">
                <span className="font-semibold text-[var(--text-soft)]">{activeNpc.name}</span> — {activeNpc.race} · {activeNpc.role} · {activeNpc.personality}. {activeNpc.background}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {approaches.map((a) => (
                  <button key={a.id} type="button"
                    className={`${a.id === "serang" ? "btn-blood" : "btn-ghost"} flex items-center justify-center gap-1.5 px-2 py-2 text-[13px]`}
                    disabled={act.isPending}
                    onClick={() => doAct("talk", { npcId: activeNpc.id, approach: a.id })}>
                    <Icon name={a.icon} size={15} className={a.id === "serang" ? "" : "text-[var(--accent)]"} />
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <form className="panel panel-gold mt-3 p-4 sm:p-5" onSubmit={(e) => {
        e.preventDefault();
        if (!freeText.trim()) { setError("Tulis tindakan bebasmu dulu, misalnya: selidiki simbol kuno."); return; }
        doAct("freeText", { text: freeText.trim() });
        setFreeText("");
      }}>
        <label htmlFor="free-action" className="eyebrow flex items-center gap-2">
          <Icon name="feather" size={15} /> Tindakan Bebas — Dungeon Master Mendengarkan
        </label>
        <div className="mt-3 flex gap-2">
          <input id="free-action" {...FIELDS.performAction.text} className="input-dark min-w-0 flex-1" value={freeText}
            onChange={(e) => setFreeText(e.target.value)}
            placeholder="mis. aku menipu penjaga / pergi ke Kota Valoria / pasang jebakan" />
          <button type="submit" className="btn-gold flex flex-none items-center gap-2 px-4 py-2" disabled={act.isPending}>
            {act.isPending ? "DM berpikir..." : <>Kirim <Icon name="arrowRight" size={16} /></>}
          </button>
        </div>
        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[var(--border-soft)] pt-3">
          <span className="flex items-center gap-1.5 text-sm font-semibold">
            <D20Icon size={18} className="text-[var(--accent)]" /> Lempar Dadu
          </span>
          {[4, 6, 8, 10, 12, 20, 100].map((sides) => (
            <button key={sides} type="button" className="chip tnum px-2.5 py-1 text-sm" disabled={act.isPending}
              aria-label={`Lempar dadu d${sides}`}
              onClick={() => doAct("rollDice", { sides, count: 1, label: `Lemparan d${sides} ${me.name}` })}>
              d{sides}
            </button>
          ))}
          <span className="text-xs italic text-[var(--faint)]">Semua dadu dilempar server.</span>
        </div>
      </form>
    </div>
  );

  const rightPanel = (
    <div className="space-y-4">
      <QuestPanel data={data} doAct={doAct} pending={act.isPending} />
      <MapPanel data={data} doAct={doAct} pending={act.isPending} inCombat={Boolean(combat)} />
    </div>
  );

  const partyPanel = (
    <PartyPanel data={data} me={me} doAct={doAct} pending={act.isPending} chatText={chatText} setChatText={setChatText}
      sendChat={() => sendChat.mutate()} chatPending={sendChat.isPending} campaignId={campaignId} onExit={onExit} setToast={setToast} />
  );

  return (
    <main className="mx-auto w-full max-w-[1500px] px-3 pb-24 sm:px-4 lg:pb-8">
      <header className="flex flex-wrap items-center justify-between gap-2 py-3">
        <button type="button" className="btn-ghost inline-flex items-center gap-2 px-3 py-1.5 text-sm" onClick={onExit}>
          <Icon name="arrowLeft" size={15} /> Menu Campaign
        </button>
        <div className="order-first w-full text-center sm:order-none sm:w-auto">
          <p className="font-display font-bold tracking-[0.14em] text-[#f2e3ba]">{data.campaign.name.toUpperCase()}</p>
          <p className="mt-0.5 flex items-center justify-center gap-2.5 text-xs text-[var(--dim)]">
            <span>{data.campaign.status === "selesai" ? "Campaign selesai — dunia bebas dijelajahi" : `Quest utama ${Math.min(data.campaign.mainStage + 1, 30)}/30`}</span>
            <SealPips filled={sealsStable} />
            <span>Segel stabil {sealsStable}/7</span>
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-ghost inline-flex items-center gap-2 px-3 py-1.5 text-sm" onClick={onHelp}>
            <Icon name="scroll" size={15} /> <span className="hidden sm:inline">Panduan</span>
          </button>
          <button type="button" className="btn-ghost inline-flex items-center gap-2 px-3 py-1.5 text-sm" onClick={onSettings}>
            <Icon name="gear" size={15} /> <span className="hidden sm:inline">Pengaturan</span>
          </button>
        </div>
      </header>

      {/* Desktop: tiga kolom, narasi terluas */}
      <div className="hidden gap-4 lg:grid lg:grid-cols-[295px_minmax(0,1fr)_335px]">
        <div className="thin-scroll max-h-[calc(100vh-118px)] overflow-y-auto pr-1">{leftPanel}</div>
        <div className="flex min-h-0 flex-col">{centerPanel}</div>
        <div className="thin-scroll max-h-[calc(100vh-118px)] overflow-y-auto pr-1">
          <div className="mb-3 grid grid-cols-3 gap-2" role="tablist" aria-label="Panel kanan">
            {([
              ["quest", "scroll", "Quest & Peta"], ["tas", "backpack", "Tas & Toko"], ["party", "users", "Party & Chat"],
            ] as const).map(([id, icon, label]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id || (id === "quest" && tab === "cerita")}
                className={`flex items-center justify-center gap-1.5 px-2 py-2 text-[13px] ${tab === id || (id === "quest" && tab === "cerita") ? "btn-gold" : "btn-ghost"}`}
                onClick={() => setTab(id)}>
                <Icon name={icon} size={15} /> {label}
              </button>
            ))}
          </div>
          {tab === "tas" ? <InventoryPanel data={data} me={me} doAct={doAct} pending={act.isPending} />
            : tab === "party" ? partyPanel
            : rightPanel}
        </div>
      </div>

      {/* Ponsel: satu panel per tab */}
      <div className="lg:hidden">
        {tab === "cerita" && centerPanel}
        {tab === "karakter" && leftPanel}
        {tab === "quest" && <QuestPanel data={data} doAct={doAct} pending={act.isPending} />}
        {tab === "peta" && <MapPanel data={data} doAct={doAct} pending={act.isPending} inCombat={Boolean(combat)} />}
        {tab === "tas" && <InventoryPanel data={data} me={me} doAct={doAct} pending={act.isPending} />}
        {tab === "party" && partyPanel}
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[rgba(14,11,8,0.97)] pb-safe lg:hidden" aria-label="Navigasi permainan">
        <div className="grid grid-cols-6">
          {([
            ["cerita", "book", "Cerita"], ["karakter", "user", "Karakter"], ["quest", "scroll", "Quest"],
            ["peta", "map", "Peta"], ["tas", "backpack", "Tas"], ["party", "users", "Party"],
          ] as const).map(([id, icon, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)}
              className="nav-tab flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px]"
              aria-label={`Buka panel ${label}`} aria-current={tab === id ? "page" : undefined}>
              <Icon name={icon} size={20} />{label}
            </button>
          ))}
        </div>
      </nav>

      {diceOverlay && (
        <button type="button" aria-label="Tutup hasil dadu"
          className="backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-5"
          onClick={() => setDiceOverlay(null)}>
          <span className="panel panel-gold modal-in block w-full max-w-xs p-6 text-center">
            <span className="dice-shake relative mx-auto block h-28 w-28 text-[var(--accent)]">
              <D20Icon size={112} className="absolute inset-0" />
              <span className="font-display tnum absolute inset-0 flex items-center justify-center pt-1 text-4xl font-bold text-[#f2e3ba]">
                {diceFace}
              </span>
            </span>
            <span className="mt-3 block font-semibold">{diceOverlay.label}</span>
            <span className="mt-1 block text-sm text-[var(--dim)]">
              {diceOverlay.formula} · hasil akhir{" "}
              <strong className="tnum text-[var(--text)]">{diceOverlay.total}</strong>
              {diceOverlay.dc !== undefined
                ? ` · ${diceOverlay.crit ? "KRITIS" : diceOverlay.fumble ? "GAGAL KRITIS" : diceOverlay.success ? "Berhasil" : "Gagal"} (DC ${diceOverlay.dc})`
                : ""}
            </span>
            <span className="mt-3 block text-xs italic text-[var(--faint)]">Ketuk untuk menutup</span>
          </span>
        </button>
      )}
    </main>
  );
}

function TypewriterText({ text, dropcap = false }: { text: string; dropcap?: boolean }) {
  const [len, setLen] = useState(0);
  const [skipped, setSkipped] = useState(false);
  useEffect(() => {
    setLen(0); setSkipped(false);
    const interval = setInterval(() => {
      setLen((v) => {
        if (v >= text.length) { clearInterval(interval); return v; }
        return Math.min(text.length, v + 3);
      });
    }, 14);
    return () => clearInterval(interval);
  }, [text]);
  const shown = skipped ? text : text.slice(0, len);
  const done = shown.length >= text.length;
  return (
    <p className={`narrative mt-1 whitespace-pre-wrap ${dropcap ? "dropcap" : ""} ${done ? "" : "typewriter-caret"}`}
      onClick={() => setSkipped(true)} title={done ? undefined : "Ketuk untuk melewati animasi"}>
      {shown}
      {!done && <span className="ml-2 text-xs italic text-[var(--faint)]">(ketuk untuk lewati)</span>}
    </p>
  );
}

function SkillTree({ c }: { c: CharacterView }) {
  const cls = CLASSES.find((x) => x.id === c.classId) ?? CLASSES[0]!;
  return (
    <div className="mt-4 border-t border-[var(--border-soft)] pt-3">
      <h4 className="font-display flex items-center gap-2 text-sm font-bold tracking-wide text-[var(--accent)]">
        <Icon name="leaf" size={15} /> Pohon Skill {cls.name}
      </h4>
      <ul className="mt-2 divide-y divide-[var(--border-soft)]">
        {cls.skills.map((s) => {
          const unlocked = c.level >= s.level;
          return (
            <li key={s.id} className={`py-2 text-sm ${unlocked ? "" : "opacity-50"}`}>
              <span className="flex items-center gap-2 font-semibold">
                <Icon name={unlocked ? "star" : "lock"} size={14} className={unlocked ? "text-[var(--accent)]" : "text-[var(--faint)]"} />
                {s.name}
                <span className="tnum ml-auto text-xs font-normal text-[var(--dim)]">Lv {s.level}</span>
              </span>
              <span className="mt-0.5 block pl-[22px] text-xs leading-relaxed text-[var(--dim)]">
                {s.resource === "slot" ? "1 slot sihir" : s.resource === "cooldown" ? `cooldown ${s.cooldown} giliran` : "bebas"} · {s.target}
                {s.dice ? ` · ${s.diceCount}d${s.dice} + ${s.attr?.toUpperCase()}` : ""}
              </span>
              <span className="block pl-[22px] text-xs leading-relaxed text-[var(--dim)]">{s.desc}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ============================================================
   Panel combat
   ============================================================ */
function CombatPanel({ combat, me, members, myTurn, currentTurnName, targetUid, setTargetUid, doAct, pending }: {
  combat: CombatView; me: CharacterView; members: MemberView[]; myTurn: boolean;
  currentTurnName: string; targetUid: string; setTargetUid: (s: string) => void;
  doAct: (type: string, extra?: Record<string, unknown>) => void; pending: boolean;
}) {
  const cls = CLASSES.find((c) => c.id === me.classId) ?? CLASSES[0]!;
  const alive = combat.enemies.filter((e) => e.hp > 0);
  const target = alive.find((e) => e.uid === targetUid) ?? alive[0];
  const myFlags = combat.flags[String(me.id)] ?? {};
  const potions = me.inventory.filter((i) => itemById(i.itemId)?.healDice || itemById(i.itemId)?.dmgDice);
  const downed = me.hp <= 0;

  const actionBtn = (label: string, icon: IconName, combatType: string, extra: Record<string, unknown> = {}, danger = false) => (
    <button type="button" className={`${danger ? "btn-blood" : "btn-ghost"} flex flex-col items-center justify-center gap-1 px-2 py-2.5 text-[13px]`}
      disabled={pending} onClick={() => doAct("combat", { combatType, ...extra })}>
      <Icon name={icon} size={18} className={danger ? "" : "text-[var(--accent)]"} />
      {label}
    </button>
  );

  return (
    <section className="panel panel-blood mt-3 p-4 sm:p-5" aria-label="Pertarungan">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display flex items-center gap-2.5 text-lg font-bold tracking-wide text-[#e0a294]">
          <Icon name="sword" size={20} /> PERTARUNGAN
          <span className="tnum text-sm font-semibold text-[var(--dim)]">Ronde {combat.round}</span>
        </h3>
        <span className={`px-3 py-1.5 text-sm font-bold ${myTurn ? "turn-pulse bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] bg-black/50 text-[var(--dim)]"}`}>
          {myTurn ? "Giliranmu" : `Giliran: ${currentTurnName}`}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Urutan inisiatif">
        {combat.order.map((o, i) => {
          const active = i === combat.turnIndex % combat.order.length;
          return (
            <span key={`${o.kind}-${o.id}-${i}`}
              className={`chip inline-flex items-center gap-1.5 px-2.5 py-1 text-xs ${active ? "chip-on font-bold" : "text-[var(--dim)]"}`}>
              <Icon name={o.kind === "enemy" ? "skull" : o.kind === "companion" ? "bow" : "user"} size={13}
                className={o.kind === "enemy" ? "text-[#c0503f]" : "text-[var(--accent)]"} />
              {o.name} <span className="tnum opacity-70">({o.init})</span>
            </span>
          );
        })}
      </div>

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        {combat.enemies.map((e) => {
          const isTarget = target?.uid === e.uid && e.hp > 0;
          return (
            <button key={e.uid} type="button" disabled={e.hp <= 0}
              onClick={() => setTargetUid(e.uid)}
              aria-label={`Target ${e.name}, HP ${Math.max(0, e.hp)} dari ${e.maxHp}, AC ${e.ac}`}
              aria-pressed={isTarget}
              className={`border p-3.5 text-left transition-colors ${e.hp <= 0
                ? "border-[var(--border-soft)] bg-black/40 opacity-45"
                : isTarget
                  ? "border-[#a83232] bg-[rgba(92,22,22,0.28)] shadow-[inset_3px_0_0_#a83232]"
                  : "border-[var(--border)] bg-black/30 hover:border-[rgba(168,50,50,0.6)]"}`}>
              <span className="flex items-center justify-between gap-2">
                <span className="font-display flex min-w-0 items-center gap-2 font-bold tracking-wide">
                  <Icon name={e.boss ? "crown" : "skull"} size={17} className={e.boss ? "text-[var(--accent)]" : "text-[#c0503f]"} />
                  <span className="truncate">{e.name}{e.phase > 1 ? " (Fase 2)" : ""}</span>
                </span>
                <span className="tnum flex flex-none items-center gap-1 text-xs text-[var(--dim)]">
                  <Icon name="shield" size={13} /> AC {e.ac}
                </span>
              </span>
              <span className="bar bar-enemy mt-2.5 block"><div style={{ width: `${Math.max(0, (e.hp / e.maxHp) * 100)}%` }} /></span>
              <span className="tnum mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-[var(--dim)]">
                <span>HP {Math.max(0, e.hp)}/{e.maxHp}</span>
                {e.hp <= 0 && <span className="italic">tumbang</span>}
                {e.conditions.length > 0 && <span>{e.conditions.join(", ")}</span>}
                {isTarget && (
                  <span className="ml-auto inline-flex items-center gap-1 font-semibold text-[#e0a294]">
                    <Icon name="target" size={13} /> target
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {downed && myTurn ? (
        <div className="mt-3 border border-[rgba(138,35,35,0.7)] bg-[rgba(92,22,22,0.3)] p-4 text-center">
          <p className="font-display font-bold tracking-wide text-[#f0c9bb]">Kamu pingsan di ambang kematian</p>
          <p className="tnum mt-1 text-sm text-[var(--dim)]">
            Penyelamatan berhasil {myFlags.deathSuccess ?? 0}/3 · gagal {myFlags.deathFail ?? 0}/3
          </p>
          <button type="button" className="btn-blood mt-3 inline-flex items-center gap-2 px-4 py-2.5" disabled={pending}
            onClick={() => doAct("combat", { combatType: "deathSave" })}>
            <D20Icon size={19} /> Lempar Penyelamatan Kematian (d20, DC 10)
          </button>
        </div>
      ) : myTurn ? (
        <div className="mt-3">
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            <button type="button" className="btn-blood col-span-2 flex flex-col items-center justify-center gap-1 px-2 py-2.5 text-sm font-bold sm:col-span-1"
              disabled={pending || !target}
              onClick={() => doAct("combat", { combatType: "attack", targetUid: target?.uid })}>
              <Icon name="sword" size={19} /> Serang
            </button>
            {actionBtn("Menghindar", "shield", "dodge")}
            {actionBtn("Berlari", "wind", "dash")}
            {actionBtn("Bersembunyi", "eye", "hide")}
            {actionBtn("Interaksi", "wall", "interact")}
            {actionBtn("Membantu", "heart", "help", { allyId: members.find((m) => !m.isMe && m.character.hp > 0)?.character.id ?? me.id })}
            {actionBtn("Kabur", "door", "flee")}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {cls.skills.filter((s) => me.level >= s.level).map((s) => {
              const cd = myFlags.cooldowns?.[s.id] ?? 0;
              const noSlot = s.resource === "slot" && me.spellSlotsUsed >= me.spellSlotsMax;
              return (
                <button key={s.id} type="button" className="btn-gold inline-flex items-center gap-1.5 px-3 py-2 text-sm"
                  disabled={pending || cd > 0 || noSlot}
                  title={`${s.desc} (${s.resource === "slot" ? "1 slot sihir" : `cooldown ${s.cooldown} giliran`})`}
                  onClick={() => doAct("combat", { combatType: "skill", skillId: s.id, targetUid: target?.uid })}>
                  <Icon name="spark" size={15} /> {s.name}
                  {cd > 0 && <span className="tnum">({cd})</span>}
                  {noSlot && <span className="text-xs">(slot habis)</span>}
                </button>
              );
            })}
            {potions.map((row) => {
              const item = itemById(row.itemId)!;
              return (
                <button key={row.id} type="button" className="btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-sm" disabled={pending}
                  onClick={() => doAct("combat", { combatType: "item", itemId: row.itemId, targetUid: target?.uid })}>
                  <Icon name="flask" size={15} className="text-[var(--accent)]" /> {item.name} <span className="tnum">×{row.qty}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-[var(--faint)]">
            Ketuk kartu musuh untuk memilih target. Skill penyembuh dan ramuan menargetkan dirimu;
            sekutu yang tumbang bisa dibantu dengan ramuan dari panel Tas setelah pertarungan, atau skill penyembuh pada giliranmu.
          </p>
        </div>
      ) : (
        <p className="mt-3 text-center text-sm italic text-[var(--dim)]">
          Menunggu giliran {currentTurnName}... Tampilan diperbarui otomatis.
        </p>
      )}
    </section>
  );
}

/* ============================================================
   Jurnal quest
   ============================================================ */
type CampaignData = {
  campaign: { locationId: string; mainStage: number; status: string };
  quests: Record<string, string>;
  world: { ending: string | null; choices: string[]; secrets: string[] };
  memory: { id: number; kind: string; text: string }[];
};
function QuestPanel({ data, doAct, pending }: {
  data: CampaignData;
  doAct: (type: string, extra?: Record<string, unknown>) => void; pending: boolean;
}) {
  const mainQuest = MAIN_QUESTS[data.campaign.mainStage] ?? null;
  const [showAllMain, setShowAllMain] = useState(false);
  return (
    <section className="panel p-4" aria-label="Jurnal quest">
      <h3 className="font-display flex items-center gap-2 font-bold tracking-wide">
        <Icon name="scroll" size={18} className="text-[var(--accent)]" /> Jurnal Quest
      </h3>
      {mainQuest ? (
        <div className="mt-3 border border-[rgba(201,162,39,0.5)] bg-[rgba(201,162,39,0.05)] p-3.5">
          <p className="eyebrow !text-[10px]">Quest Utama {data.campaign.mainStage + 1}/{MAIN_QUESTS.length}</p>
          <p className="font-display mt-1.5 text-lg font-bold leading-snug tracking-wide">{mainQuest.title}</p>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-soft)]">{mainQuest.desc}</p>
          <p className="mt-2 text-sm"><strong>Tujuan:</strong> {mainQuest.objective}</p>
          <p className="tnum mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--dim)]">
            <span className="inline-flex items-center gap-1.5"><Icon name="pin" size={14} /> {locById(mainQuest.locationId)?.name}</span>
            <span className="inline-flex items-center gap-1.5"><Icon name="star" size={14} className="text-[var(--accent)]" /> {mainQuest.xp} XP</span>
            <span className="inline-flex items-center gap-1.5"><Icon name="coin" size={14} className="text-[var(--accent)]" /> {mainQuest.gold} emas</span>
          </p>
          {mainQuest.task === "ending" ? (
            <div className="mt-3.5 space-y-2">
              <p className="font-display font-bold tracking-wide text-[var(--accent)]">Pilih akhir ceritamu</p>
              {ENDINGS.map((e) => (
                <button key={e.id} type="button" className="btn-gold flex w-full items-center gap-2.5 px-3.5 py-3 text-left text-sm" disabled={pending}
                  onClick={() => doAct("objective", { questId: mainQuest.id, endingId: e.id })}>
                  <Icon name="spark" size={16} /> {e.title}
                </button>
              ))}
            </div>
          ) : data.campaign.locationId !== mainQuest.locationId ? (
            <button type="button" className="btn-gold mt-3.5 flex w-full items-center justify-center gap-2 px-3 py-3" disabled={pending}
              onClick={() => doAct("travel", { locationId: mainQuest.locationId })}>
              <Icon name="compass" size={17} /> Pergi ke {locById(mainQuest.locationId)?.name}
            </button>
          ) : (
            <button type="button" className="btn-gold mt-3.5 flex w-full items-center justify-center gap-2 px-3 py-3" disabled={pending}
              onClick={() => doAct("objective", { questId: mainQuest.id })}>
              <Icon name="target" size={17} /> {mainQuest.actionLabel}
            </button>
          )}
        </div>
      ) : (
        <p className="mt-3 flex items-start gap-2.5 text-sm leading-relaxed">
          <Icon name="trophy" size={18} className="mt-0.5 text-[var(--accent)]" />
          <span>
            Campaign The Forgotten Prophecy selesai{data.world.ending ? ` — akhir: ${ENDINGS.find((e) => e.id === data.world.ending)?.title}` : ""}.
            Dunia tetap terbuka untuk dijelajahi dan quest sampingan diselesaikan.
          </span>
        </p>
      )}

      <button type="button" className="btn-ghost mt-3 w-full px-3 py-2 text-sm" onClick={() => setShowAllMain(!showAllMain)}
        aria-expanded={showAllMain}>
        {showAllMain ? "Sembunyikan" : "Lihat"} Semua Quest Utama ({MAIN_QUESTS.length})
      </button>
      {showAllMain && (
        <ol className="thin-scroll mt-2 max-h-64 space-y-0.5 overflow-y-auto pr-1 text-sm">
          {MAIN_QUESTS.map((q, i) => {
            const status = data.quests[q.id] ?? (i < data.campaign.mainStage ? "selesai" : i === data.campaign.mainStage ? "aktif" : "terkunci");
            return (
              <li key={q.id} className={`flex items-start gap-2.5 px-2 py-1.5 ${status === "aktif" ? "bg-[rgba(201,162,39,0.09)] font-semibold" : status === "terkunci" ? "text-[var(--faint)]" : ""}`}>
                <Icon name={status === "selesai" ? "check" : status === "aktif" ? "target" : "lock"} size={15}
                  className={`mt-0.5 ${status === "selesai" ? "text-[#8fbf6a]" : status === "aktif" ? "text-[var(--accent)]" : ""}`} />
                <span>
                  <span className="tnum">{i + 1}.</span> {q.title}
                  <span className="text-xs text-[var(--dim)]"> ({locById(q.locationId)?.regionName})</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <h4 className="font-display mt-5 border-t border-[var(--border-soft)] pt-4 font-bold tracking-wide text-[var(--accent)]">Quest Lainnya</h4>
      <div className="mt-2.5 space-y-2.5">
        {SIDE_QUESTS.map((q) => {
          const status = data.quests[q.id];
          const locked = (q.unlockStage ?? 0) > data.campaign.mainStage;
          return (
            <div key={q.id} className={`border border-[var(--border)] bg-black/30 p-3.5 text-sm ${locked ? "opacity-60" : ""}`}>
              <p className="flex items-start gap-2 font-semibold">
                <Icon name={status === "selesai" ? "check" : status === "aktif" ? "target" : locked ? "lock" : "scroll"} size={15}
                  className={`mt-0.5 ${status === "selesai" ? "text-[#8fbf6a]" : status === "aktif" ? "text-[var(--accent)]" : "text-[var(--dim)]"}`} />
                <span>
                  {q.title}
                  <span className="ml-1.5 text-xs font-normal italic text-[var(--dim)]">({q.kind})</span>
                </span>
              </p>
              <p className="mt-1 leading-relaxed text-[var(--dim)]">{q.desc}</p>
              <p className="tnum mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--dim)]">
                <span className="inline-flex items-center gap-1"><Icon name="pin" size={13} /> {locById(q.locationId)?.name}</span>
                <span>{q.xp} XP + {q.gold} emas{q.rewardItem ? ` + ${itemById(q.rewardItem)?.name}` : ""}</span>
              </p>
              {!status && !locked && (
                <button type="button" className="btn-ghost mt-2.5 px-3 py-1.5 text-sm" disabled={pending}
                  onClick={() => doAct("acceptQuest", { questId: q.id })}>Ambil Quest</button>
              )}
              {status === "aktif" && (
                data.campaign.locationId !== q.locationId ? (
                  <button type="button" className="btn-ghost mt-2.5 inline-flex items-center gap-2 px-3 py-1.5 text-sm" disabled={pending}
                    onClick={() => doAct("travel", { locationId: q.locationId })}>
                    <Icon name="compass" size={15} /> Pergi ke {locById(q.locationId)?.name}
                  </button>
                ) : (
                  <button type="button" className="btn-gold mt-2.5 inline-flex items-center gap-2 px-3 py-1.5 text-sm" disabled={pending}
                    onClick={() => doAct("objective", { questId: q.id })}>
                    <Icon name="target" size={15} /> {q.actionLabel}
                  </button>
                )
              )}
              {locked && <p className="mt-1.5 text-xs italic text-[var(--faint)]">Terbuka setelah quest utama ke-{(q.unlockStage ?? 0) + 1}.</p>}
            </div>
          );
        })}
      </div>

      {data.memory.length > 0 && (
        <>
          <h4 className="font-display mt-5 flex items-center gap-2 border-t border-[var(--border-soft)] pt-4 font-bold tracking-wide text-[var(--accent)]">
            <Icon name="book" size={16} /> Memori Campaign
          </h4>
          <ul className="thin-scroll mt-2 max-h-48 space-y-1.5 overflow-y-auto pr-1 text-sm leading-relaxed text-[var(--dim)]">
            {[...data.memory].reverse().map((m) => (
              <li key={m.id} className="flex gap-2.5">
                <span className="diamond diamond-hollow mt-[7px]" aria-hidden />
                <span>{m.text}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/* ============================================================
   Peta dunia
   ============================================================ */
function MapPanel({ data, doAct, pending, inCombat }: {
  data: { campaign: { locationId: string }; world: { discovered: string[]; regionRep: Record<string, number> } };
  doAct: (type: string, extra?: Record<string, unknown>) => void; pending: boolean; inCombat: boolean;
}) {
  return (
    <section className="panel p-4" aria-label="Peta dunia">
      <h3 className="font-display flex items-center gap-2 font-bold tracking-wide">
        <Icon name="map" size={18} className="text-[var(--accent)]" /> Peta Dunia Eldoria
      </h3>
      <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
        Ketuk lokasi untuk bepergian. Perjalanan ke alam liar dan dungeon berisiko penyergapan.
        {inCombat && " Kamu tidak bisa bepergian di tengah pertarungan."}
      </p>
      <div className="mt-3 divide-y divide-[var(--border-soft)]">
        {REGIONS.map((r, i) => (
          <div key={r.id} className="py-3.5 first:pt-1">
            <p className="flex flex-wrap items-baseline gap-x-2.5">
              <span className="font-display font-bold" style={{ color: r.color }} aria-hidden>{ROMAN[i]}</span>
              <span className="font-display font-bold tracking-wide" style={{ color: r.color }}>
                <Icon name={REGION_ICON[r.id] ?? "pin"} size={17} className="mr-1.5 -mt-0.5" />{r.name}
              </span>
              <span className="tnum ml-auto text-xs text-[var(--faint)]">reputasi {data.world.regionRep[r.id] ?? 0}</span>
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{r.desc}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {r.locations.map((l) => {
                const here = data.campaign.locationId === l.id;
                const discovered = data.world.discovered.includes(l.id);
                return (
                  <button key={l.id} type="button" disabled={here || pending || inCombat}
                    onClick={() => doAct("travel", { locationId: l.id })}
                    aria-label={here ? `Kamu berada di ${l.name}` : `Pergi ke ${l.name}`}
                    aria-current={here ? "location" : undefined}
                    className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs transition-colors ${here
                      ? "border-[var(--accent)] bg-[var(--accent)] font-bold text-[var(--on-accent)]"
                      : "border-[var(--border)] bg-black/40 text-[var(--text-soft)] hover:border-[rgba(201,162,39,0.7)] disabled:opacity-45"}`}>
                    <span aria-hidden>{l.symbol}</span> {l.name}
                    {here ? <Icon name="pin" size={12} /> : discovered ? <Icon name="check" size={12} className="text-[#8fbf6a]" /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="pattern-band mt-1 border border-[var(--border-soft)] bg-black/40 px-3 py-2.5" aria-hidden>
        <pre className="overflow-x-auto text-center font-mono text-[11px] leading-relaxed text-[var(--dim)]">{`        ☼ Celestia
   ♣ Sylvandor   ▲ Drakmor
♜ Valoria  ☀ Ashkar  ☾ Noctis
        ✦ Abyss`}</pre>
      </div>
    </section>
  );
}

/* ============================================================
   Tas, toko & crafting
   ============================================================ */
function InventoryPanel({ data, me, doAct, pending }: {
  data: { campaign: { locationId: string; mainStage: number }; members: MemberView[] };
  me: CharacterView;
  doAct: (type: string, extra?: Record<string, unknown>) => void; pending: boolean;
}) {
  const loc = locById(data.campaign.locationId);
  const [allyId, setAllyId] = useState<number>(0);
  const allies = data.members.filter((m) => !m.isMe);
  const shopItems = ITEMS.filter((item) => {
    const stage = data.campaign.mainStage;
    return item.rarity === "Common" || item.rarity === "Uncommon"
      || (item.rarity === "Rare" && stage >= 8) || (item.rarity === "Epic" && stage >= 18);
  });
  return (
    <section className="panel p-4" aria-label="Inventaris dan toko">
      <h3 className="font-display flex items-center gap-2 font-bold tracking-wide">
        <Icon name="backpack" size={18} className="text-[var(--accent)]" /> Tas {me.name}
      </h3>
      <p className="tnum mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-sm text-[var(--dim)]">
        <span className="inline-flex items-center gap-1.5"><Icon name="coin" size={15} className="text-[var(--accent)]" /> {me.gold} emas</span>
        <span className="inline-flex items-center gap-1.5"><Icon name="shield" size={15} /> AC {me.ac}</span>
        <span className="inline-flex items-center gap-1.5"><Icon name="pin" size={15} /> {loc?.name}</span>
      </p>
      {allies.length > 0 && (
        <div className="mt-3">
          <label htmlFor="transfer-ally" className="text-sm font-semibold">Transfer ke anggota party</label>
          <select id="transfer-ally" className="input-dark mt-1.5" value={allyId}
            onChange={(e) => setAllyId(Number(e.target.value))}>
            <option value={0}>— pilih anggota —</option>
            {allies.map((m) => <option key={m.character.id} value={m.character.id}>{m.character.name}</option>)}
          </select>
        </div>
      )}
      <div className="mt-3 divide-y divide-[var(--border-soft)]">
        {me.inventory.length === 0 && <p className="py-2 text-sm italic text-[var(--dim)]">Tas kosong.</p>}
        {me.inventory.map((row) => {
          const item = itemById(row.itemId);
          if (!item) return null;
          return (
            <div key={row.id} className="py-3 text-sm">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-semibold" style={{ color: RARITY_COLOR[item.rarity] }}>{item.name}</span>
                <span className="tnum text-[var(--dim)]">×{row.qty}</span>
                <span className="text-xs text-[var(--faint)]">
                  {item.cat} · {item.rarity}{row.equipped ? " · dipakai" : ""}
                </span>
              </p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--dim)]">
                {item.desc}
                {item.dmgDice ? ` Kerusakan ${item.dmgCount}d${item.dmgDice}.` : ""}
                {item.acBonus ? ` AC +${item.acBonus}.` : ""}
                {item.healDice ? ` Sembuh ${item.healCount}d${item.healDice}+2.` : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {item.slot && (
                  <button type="button" className="btn-ghost px-2.5 py-1 text-xs" disabled={pending}
                    onClick={() => doAct("equip", { itemId: item.id })}>{row.equipped ? "Lepas" : "Pakai (Equip)"}</button>
                )}
                {item.healDice && (
                  <button type="button" className="btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1 text-xs" disabled={pending}
                    onClick={() => doAct("useItem", { itemId: item.id })}>
                    <Icon name="flask" size={13} className="text-[var(--accent)]" /> Gunakan
                  </button>
                )}
                {loc?.shop && (
                  <button type="button" className="btn-ghost px-2.5 py-1 text-xs" disabled={pending}
                    onClick={() => doAct("sell", { itemId: item.id })}>
                    Jual <span className="tnum">{Math.max(1, Math.floor(item.price / 2))}</span> emas
                  </button>
                )}
                {allyId > 0 && (
                  <button type="button" className="btn-ghost px-2.5 py-1 text-xs" disabled={pending}
                    onClick={() => doAct("transferItem", { itemId: item.id, allyId })}>Berikan ke Party</button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {loc?.shop ? (
        <>
          <h4 className="font-display mt-4 flex items-center gap-2 border-t border-[var(--border-soft)] pt-4 font-bold tracking-wide text-[var(--accent)]">
            <Icon name="shop" size={17} /> Toko {loc.name}
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
            Barang Rare terbuka mulai quest utama ke-9, Epic mulai ke-19. Legendary dan Mythic hanya dari quest dan loot.
          </p>
          <div className="thin-scroll mt-2 max-h-80 divide-y divide-[var(--border-soft)] overflow-y-auto pr-1">
            {shopItems.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold" style={{ color: RARITY_COLOR[item.rarity] }}>{item.name}</p>
                  <p className="text-xs leading-relaxed text-[var(--dim)]">{item.cat} · {item.rarity} · {item.desc}</p>
                </div>
                <button type="button" className="btn-gold tnum flex flex-none items-center gap-1.5 px-2.5 py-1.5 text-xs" disabled={pending || me.gold < item.price}
                  aria-label={`Beli ${item.name} seharga ${item.price} emas`}
                  onClick={() => doAct("buy", { itemId: item.id })}>
                  Beli {item.price} <Icon name="coin" size={13} />
                </button>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="mt-4 border-t border-[var(--border-soft)] pt-4 text-sm italic text-[var(--dim)]">
          Tidak ada toko di {loc?.name}. Toko tersedia di desa dan kota.
        </p>
      )}

      <h4 className="font-display mt-5 flex items-center gap-2 border-t border-[var(--border-soft)] pt-4 font-bold tracking-wide text-[var(--accent)]">
        <Icon name="hammer" size={17} /> Crafting
      </h4>
      <div className="mt-2 divide-y divide-[var(--border-soft)]">
        {RECIPES.map((r) => {
          const stationOk = r.station === "blacksmith" ? loc?.blacksmith : loc?.alchemy;
          return (
            <div key={r.id} className="py-3 text-sm">
              <p className="flex items-center gap-2 font-semibold">
                <Icon name={r.station === "blacksmith" ? "hammer" : "flask"} size={15} className="text-[var(--dim)]" />
                {r.name}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">
                {r.desc} Bahan: {r.ingredients.map((i) => `${i.qty}× ${itemById(i.itemId)?.name}`).join(", ")} + {r.gold} emas.
                {stationOk ? "" : r.station === "blacksmith" ? " Butuh pandai besi." : " Butuh tempat alkimia."}
              </p>
              <button type="button" className="btn-ghost mt-2 px-3 py-1.5 text-xs" disabled={pending || !stationOk}
                onClick={() => doAct("craft", { recipeId: r.id })}>
                {r.station === "blacksmith" ? "Tempa" : "Racik"} {itemById(r.result)?.name}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ============================================================
   Party & chat
   ============================================================ */
function PartyPanel({ data, me, doAct, pending, chatText, setChatText, sendChat, chatPending, campaignId, onExit, setToast }: {
  data: {
    campaign: { code: string; mode: string };
    members: MemberView[];
    messages: { id: number; characterId: number; characterName: string; body: string }[];
    isHost: boolean; myCharacterId: number;
  };
  me: CharacterView;
  doAct: (type: string, extra?: Record<string, unknown>) => void; pending: boolean;
  chatText: string; setChatText: (s: string) => void;
  sendChat: () => void; chatPending: boolean;
  campaignId: number; onExit: () => void; setToast: (s: string) => void;
}) {
  const queryClient = useQueryClient();
  const [goldAmount, setGoldAmount] = useState("10");
  const [allyId, setAllyId] = useState<number>(0);
  const [confirm, setConfirm] = useState("");
  const allies = data.members.filter((m) => !m.isMe);
  const kick = useMutation({
    mutationFn: (characterId: number) => api.kickMember({ campaignId, characterId }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["campaign", campaignId] }); setToast("Anggota dikeluarkan."); },
    onError: (e) => setToast(e instanceof Error ? e.message : "Gagal mengeluarkan anggota."),
  });
  const leave = useMutation({
    mutationFn: () => api.leaveCampaign({ campaignId, characterId: me.id }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["home"] }); onExit(); },
    onError: (e) => setToast(e instanceof Error ? e.message : "Gagal keluar campaign."),
  });
  return (
    <section className="panel p-4" aria-label="Party dan chat">
      <h3 className="font-display flex items-center gap-2 font-bold tracking-wide">
        <Icon name="users" size={18} className="text-[var(--accent)]" />
        Party {data.campaign.mode === "multi" ? `· Room ${data.campaign.code}` : "· Single Player"}
      </h3>
      {data.campaign.mode === "multi" && (
        <div className="mt-3 flex flex-wrap items-center gap-2.5 border border-[var(--border)] bg-black/30 px-3.5 py-2.5">
          <p className="text-sm text-[var(--dim)]">
            Kode undangan: <strong className="font-display text-base tracking-[0.3em] text-[var(--accent)]">{data.campaign.code}</strong>
          </p>
          <button type="button" className="btn-ghost ml-auto px-2.5 py-1 text-xs"
            onClick={() => {
              void navigator.clipboard?.writeText(data.campaign.code).catch(() => undefined);
              setToast(`Kode room ${data.campaign.code} disalin. Bagikan ke temanmu!`);
            }}>Salin Kode</button>
        </div>
      )}
      <div className="mt-3 space-y-2.5">
        {data.members.map((m) => (
          <div key={m.character.id} className="border border-[var(--border)] bg-black/30 p-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2 font-semibold">
                <Icon name={CLASS_ICON[m.character.classId] ?? "sword"} size={16} className="text-[var(--dim)]" />
                <span className="truncate">{m.character.name}{m.isMe ? " (kamu)" : ""}</span>
              </span>
              <span className="flex flex-none items-center gap-1.5 text-xs text-[var(--dim)]">
                <span className={`h-2 w-2 rounded-full ${m.online ? "bg-[#8fbf6a]" : "bg-[#5a4d36]"}`} aria-hidden />
                {m.online ? "daring" : "luring"}
                {m.role === "host" && <span className="inline-flex items-center gap-1 text-[var(--accent)]"><Icon name="crown" size={13} /> host</span>}
              </span>
            </div>
            <p className="tnum mt-1 text-xs leading-relaxed text-[var(--dim)]">
              {raceName(m.character.raceId)} {className(m.character.classId)} · Level {m.character.level} ·
              HP {m.character.hp}/{m.character.maxHp} · AC {m.character.ac} · {m.character.gold} emas
            </p>
            {data.isHost && !m.isMe && (
              confirm === `kick-${m.character.id}` ? (
                <span className="mt-2.5 flex flex-wrap gap-2">
                  <button type="button" className="btn-blood px-2.5 py-1 text-xs" onClick={() => kick.mutate(m.character.id)}>Ya, Keluarkan {m.character.name}</button>
                  <button type="button" className="btn-ghost px-2.5 py-1 text-xs" onClick={() => setConfirm("")}>Batal</button>
                </span>
              ) : (
                <button type="button" className="mt-2 text-xs text-[var(--faint)] transition-colors hover:text-[#d88a7a]" onClick={() => setConfirm(`kick-${m.character.id}`)}>
                  Keluarkan dari Room (Host)
                </button>
              )
            )}
          </div>
        ))}
      </div>

      {allies.length > 0 && (
        <div className="mt-4 border border-[var(--border)] bg-black/30 p-3.5">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Icon name="coin" size={15} className="text-[var(--accent)]" /> Transfer Emas ke Party
          </p>
          <div className="mt-2.5 grid grid-cols-[minmax(0,1fr)_84px_auto] gap-2">
            <select className="input-dark" value={allyId} onChange={(e) => setAllyId(Number(e.target.value))} aria-label="Pilih penerima emas">
              <option value={0}>— anggota —</option>
              {allies.map((m) => <option key={m.character.id} value={m.character.id}>{m.character.name}</option>)}
            </select>
            <input className="input-dark tnum" type="number" min={1} value={goldAmount}
              onChange={(e) => setGoldAmount(e.target.value)} aria-label="Jumlah emas" />
            <button type="button" className="btn-gold px-3.5 py-2 text-sm" disabled={pending || allyId === 0}
              onClick={() => doAct("transferGold", { allyId, amount: Math.max(1, Number(goldAmount) || 0) })}>
              Kirim
            </button>
          </div>
        </div>
      )}

      <h4 className="font-display mt-5 flex items-center gap-2 border-t border-[var(--border-soft)] pt-4 font-bold tracking-wide text-[var(--accent)]">
        <Icon name="chat" size={16} /> Chat Party
      </h4>
      <div className="thin-scroll mt-2.5 max-h-56 space-y-2 overflow-y-auto pr-1" aria-label="Pesan party">
        {data.messages.length === 0 && <p className="text-sm italic text-[var(--dim)]">Belum ada pesan. Sapa party-mu!</p>}
        {data.messages.map((m) => (
          <div key={m.id} className={`border px-3 py-2 text-sm leading-relaxed ${m.characterId === me.id
            ? "ml-8 border-[rgba(201,162,39,0.4)] bg-[rgba(201,162,39,0.07)]"
            : "mr-8 border-[var(--border-soft)] bg-black/40"}`}>
            <span className="font-semibold text-[var(--accent)]">{m.characterName}: </span>{m.body}
          </div>
        ))}
      </div>
      <form className="mt-2.5 flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        if (chatText.trim()) sendChat();
      }}>
        <input {...FIELDS.sendMessage.body} className="input-dark min-w-0 flex-1" value={chatText}
          onChange={(e) => setChatText(e.target.value)} placeholder="Tulis pesan ke party..."
          aria-label="Pesan chat party" />
        <button type="submit" className="btn-gold flex flex-none items-center gap-2 px-4 py-2" disabled={chatPending || !chatText.trim()}>
          Kirim <Icon name="arrowRight" size={15} />
        </button>
      </form>

      <div className="mt-5 border-t border-[var(--border-soft)] pt-4">
        {confirm === "leave" ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-blood px-3 py-2 text-sm" onClick={() => leave.mutate()}>Ya, Keluar Campaign</button>
            <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={() => setConfirm("")}>Batal</button>
          </div>
        ) : (
          <button type="button" className="btn-ghost inline-flex items-center gap-2 px-3 py-2 text-sm" onClick={() => setConfirm("leave")}>
            <Icon name="door" size={15} /> Keluar Campaign
          </button>
        )}
        <p className="mt-2.5 text-xs leading-relaxed text-[var(--faint)]">
          Progres tersimpan otomatis di server setiap tindakan. Keluar tidak menghapus karaktermu.
        </p>
      </div>
    </section>
  );
}
