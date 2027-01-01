// vendored from obsidian-kit@0.178.0, src/apps/kuro-gamification/core/types.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   Kuro Gamification — Type Definitions + Defaults
   ========================================================== */
import type { EndpointConfig } from '../../../kit/endpoint_config';
import type { EndpointChoice } from '../../../kit/endpoint-source';
import type { RequestSettings } from '../../../kit/sampling-profiles';

export type KuroLootTier = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type Lang = 'de' | 'en';
export type LogLevel = 'off' | 'error' | 'info' | 'debug';
export type StatusBlockMode = 'full' | 'compact' | 'minimal';
/** Wieviel der heutigen Daily-Note in den Chat-Kontext geht. */
export type ChatDailyContext = 'none' | 'tasks' | 'full';

export interface KuroHabit {
  /** Frontmatter field name (e.g. "qigong"). */
  key: string;
  /** Display label (e.g. "🧘 Qi Gong"). */
  label: string;
  /** XP awarded when frontmatter[key] === true. */
  xp: number;
}

export interface KuroLevel {
  level: number;
  title: string;
  xp: number;
}

export interface KuroLootDrop {
  name: string;
  cat: string;
}

export interface KuroLoreFragment {
  level: number;
  title: string;
  text: string;
}

/** A shareable, LLM-friendly customization pack. Both content fields optional. */
export interface KuroPack {
  /** Pack format version. */
  kuroPack: number;
  /** Optional human label. */
  name?: string;
  /** Maps onto KuroSettings.customLootPool (per-tier merge with defaults). */
  loot?: Partial<Record<KuroLootTier, KuroLootDrop[]>>;
  /** Maps onto KuroSettings.customLore (replaces default lore wholesale). */
  lore?: KuroLoreFragment[];
  /** Maps onto KuroSettings.habits (replaces the habit list wholesale). */
  habits?: KuroHabit[];
  /** Optionale Stimme für den Companion-Chat. Max. 2000 Zeichen. */
  persona?: string;
}

/** One installed pack in the library. Carries the sections it was imported with. */
export interface InstalledPack {
  id: string;
  name: string;
  lore?: KuroLoreFragment[];
  loot?: Partial<Record<KuroLootTier, KuroLootDrop[]>>;
  /** Optionale Stimme für den Companion-Chat, aus dem importierten Pack. */
  persona?: string;
}

export interface KuroDropEntry {
  /** ISO date when redeemed. */
  date: string;
  level: number;
  tier: KuroLootTier;
  name: string;
  cat: string;
}

export interface KuroXpAdjustment {
  /** ISO date applied. */
  date: string;
  /** Positive or negative XP delta. */
  amount: number;
  /** Free-text reason. */
  reason: string;
}

export interface KuroStreakBonusTier {
  /** Streak length (inclusive) at which this tier kicks in. */
  from: number;
  /** XP per day in streak. */
  xpPerDay: number;
}

export interface KuroSettings {
  /* Paths */
  dailyFolder: string;
  weeklyFolder: string;
  /** moment-style date format used for daily filenames (e.g. "YYYY-MM-DD"). */
  dailyDateFormat: string;
  /** moment-style date format used for weekly filenames (e.g. "YYYY-[W]WW"). */
  weeklyDateFormat: string;

  /* Feature toggles — every escalating feature off-by-default unless safe */
  enableXpFromCheckboxes: boolean;
  enableXpFromHabits: boolean;
  enableXpFromWeekly: boolean;
  enableStreaks: boolean;
  enableLoot: boolean;
  enableLore: boolean;
  enableSidebar: boolean;
  /** Auto-open the sidebar when Obsidian starts. Off by default — availability (enableSidebar) is separate from auto-open. */
  openSidebarOnStartup: boolean;
  enableStatusBar: boolean;
  /** Aufbau der Einstellungsseite (Kit `settings-overview`): `jump`, `pages` oder `single`; ein Wert des Settings Assistant geht vor. */
  settingsLayout: string;
  enableNotices: boolean;

  /* XP economy */
  xpPerCheckbox: number;
  bonusFor50pct: number;
  bonusFor75pct: number;
  bonusFor90pct: number;

  pomodoroFrontmatterKey: string;
  pomodoroThreshold: number;
  pomodoroBonus: number;

  /* Aufgaben-Erkennung: Kuros EIGENE Regel. TaskNotes' Konfiguration ist dazu
     hoechstens ein Vorschlag — gemessen am 2026-09-01 passte sie auf 17 Notizen,
     waehrend 1194 Aufgaben nach einem anderen Schema danebenlagen. Wer hier dem
     Fremdplugin folgt, baut eine Quelle, die korrekt rechnet und nichts findet. */
  /** Frontmatter-Feld, an dem eine Aufgabe erkannt wird. Leer = Quelle aus. */
  taskMatchField: string;
  /** Wert darin. Bei einem Listenfeld (z. B. `tags`) genuegt ein Treffer. */
  taskMatchValue: string;
  /** Feld, das den Status traegt. */
  taskStatusField: string;
  /** Kommagetrennte Statuswerte, die "erledigt" bedeuten. */
  taskDoneValues: string;

  /** XP je abgeschlossener Aufgabe. 0 = Quelle aus. */
  xpPerCompletedTask: number;
  /** XP je abgeschlossener Arbeitssession (Pomodoro, type 'work'). 0 = aus. */
  xpPerWorkSession: number;
  /** XP je abgeschlossener Pause (short-break/long-break). 0 = aus. */
  xpPerBreakSession: number;
  /** Gedrosselte Rueckmeldung beim Zuwachs. Zeigt nur, veraendert nichts — deshalb an. */
  notifyXpGain: boolean;

  habits: KuroHabit[];

  weeklyReviewKey: string;
  weeklyReviewXp: number;
  weeklyPlanningKey: string;
  weeklyPlanningXp: number;

  /* Streak */
  streakQualifyThreshold: number;
  streakFreezeTokensPerMonth: number;
  streakBonus: KuroStreakBonusTier[];
  /** Working days: an inactive weekday without a qualifying note is neutral (no gap). Seven booleans — a shared array would be one reference across merges. */
  streakDayMon: boolean;
  streakDayTue: boolean;
  streakDayWed: boolean;
  streakDayThu: boolean;
  streakDayFri: boolean;
  streakDaySat: boolean;
  streakDaySun: boolean;
  /** Daily-note frontmatter key that marks a day as neutral ('' = off). */
  streakSkipKey: string;
  /** Comma-separated values of that key which make the day neutral. */
  streakSkipValues: string;

  /* Levels & loot */
  levels: KuroLevel[];
  tierByLevel: Record<number, KuroLootTier>;
  customLootPool: Partial<Record<KuroLootTier, KuroLootDrop[]>> | null;
  customLore: KuroLoreFragment[] | null;
  /** Installed packs (library). Content lives here; customLore/customLootPool are the applied cache. */
  packLibrary: InstalledPack[];
  /** Id of the pack whose lore is active, or null = factory default. */
  activeLorePackId: string | null;
  /** Id of the pack whose loot is active, or null = factory default. */
  activeLootPackId: string | null;
  lootOptionsCount: number;

  /* UI */
  /** Sprache der Plugin-Texte und der Vorgaben (Lore, Loot, Habits): folgt Obsidian, wird beim Laden aus der Oberfläche gelesen und nie gespeichert (D1, Einstellungs-Angleichung Runde 2). */
  language: Lang;
  statusVerbose: boolean;
  reduceAnimations: boolean;
  logLevel: LogLevel;

  /* Companion-Chat — off-by-default, gedacht für lokale Endpunkte */
  enableChat: boolean;
  /** Geordnete Fallback-Liste; der erste erreichbare Eintrag gewinnt (resolveActiveEndpointConfig).
   *  Jede Zeile trägt ihren eigenen API-Schlüssel und optional ein Modell-Override. */
  chatEndpoints: EndpointConfig[];
  /** Gemerkte Wahl gegenüber dem LLM Endpoint Manager (Endpunkt-ID + Modell). Leer = automatisch.
   *  Gilt nur, solange der Manager installiert ist; die lokale Liste kennt keine Wahl. */
  chatChoice: EndpointChoice;
  /** Sampling-Profile (Modus companion): Überschreibungen, Denkstufe. Die Werte selbst löst
   *  `resolveRequestParams` aus der Kit-Tabelle auf — sie stehen nie im Plugin. */
  request: RequestSettings;
  chatDailyContext: ChatDailyContext;
  /** Zahlenfelder im Kopf der Tagesnotiz ("aufgaben, offen=Offene Aufgaben"): der Chat-Kontext zeigt sie, die XP zählen sie wie erledigte Aufgaben. Leer = aus. */
  dailyNumberFields: string;
  chatPersonaOverride: string;
  /** Antworten dürfen `obsidian://`-Links tragen (Kit-Wächter kappt sie sonst). Off-by-default: ein Link kann Obsidian-Aktionen auslösen. */
  allowObsidianLinks: boolean;
  /** Ordner des Verlaufs vergangener Chats (Vault-relativ). Leer = Vorgabe `<Plugin-Name>/Chats`. */
  chatFolder: string;
  /** Wie viele vergangene Chats der Verlauf behält. 0 = aus (Vorgabe dieses Plugins; die 50 des Kits gelten hier nicht). */
  chatKeep: number;
  /** Eingabe des Chat-Fensters (Kit-Zeilen `chat-input-settings`): Position und „Enter sendet“. */
  chatInputPosition: 'bottom' | 'top';
  enterSends: boolean;
}

export interface KuroPluginData {
  schemaVersion: number;
  /** True once the first-run welcome modal has been shown (or for pre-v2 upgraders). */
  onboardingShown: boolean;
  redeemedDrops: KuroDropEntry[];
  /** Altbestand: wird nicht mehr fortgeschrieben (die Anzeige rechnet `tokensLeft`), bleibt für vorhandene `data.json`. */
  freezeTokens: number;
  /** YYYY-MM the freeze tokens were last regenerated. */
  freezeTokensLastRegen: string;
  manualXpAdjustments: KuroXpAdjustment[];
  unlockedLore: number[];
  /** Last-rendered status snapshot — used to render before vault scan completes. */
  lastSnapshot: KuroSnapshot | null;
  /** Merkzettel: kurze Sätze, die Kuro dauerhaft im Chat-Kontext hat. */
  kuroNotes: string[];
  settings: KuroSettings;
}

export interface KuroSnapshot {
  computedAt: string;          // ISO
  totalXp: number;
  currentLevel: KuroLevel;
  nextLevel: KuroLevel | null;
  xpToNext: number;
  pctToNext: number;
  streak: number;
  streakBonus: number;
  freezeTokens: number;
  todayXp: number;
  todayDone: number;
  todayTotal: number;
  todayPct: number;
  availableDrops: number;
  redeemedDrops: number;
  lootOptions: KuroLootDrop[] | null;
  lootTier: KuroLootTier | null;
  loreFragment: KuroLoreFragment | null;
  /** Verbose breakdown for transparency (optional). */
  breakdown: KuroXpBreakdownRow[];
}

export interface KuroXpBreakdownRow {
  source: string;     // e.g. "Daily 2026-04-23 — Checkboxen"
  amount: number;
  reason: string;     // human-readable e.g. "5 ✓ × 2 XP"
}

/* ──────────────────────────────────────────────────────────
   DEFAULTS
   ────────────────────────────────────────────────────────── */

import { DEFAULT_LEVELS, DEFAULT_TIER_BY_LEVEL } from './data/default-levels';

export const DEFAULT_STREAK_BONUS: KuroStreakBonusTier[] = [
  { from: 3, xpPerDay: 5 },
  { from: 7, xpPerDay: 10 },
  { from: 14, xpPerDay: 15 },
  { from: 30, xpPerDay: 20 },
];

export const DEFAULT_SETTINGS: KuroSettings = {
  dailyFolder: '',   // seeded from the core "Daily notes" plugin on first load; else user sets it
  weeklyFolder: '',
  dailyDateFormat: 'YYYY-MM-DD',
  weeklyDateFormat: 'YYYY-[W]WW',

  enableXpFromCheckboxes: true,
  enableXpFromHabits: true,
  enableXpFromWeekly: true,
  enableStreaks: true,
  enableLoot: true,
  enableLore: true,
  enableSidebar: true,
  openSidebarOnStartup: false,   // off-by-default: don't impose auto-open
  enableStatusBar: true,   // an (Welle 34, Entscheidung Johannes 2026-11-12): ein Update schaltet keine genutzte Anzeige ab, der Eintrag ist passiv
  settingsLayout: 'jump',
  enableNotices: true,

  xpPerCheckbox: 2,
  bonusFor50pct: 10,
  bonusFor75pct: 20,
  bonusFor90pct: 30,

  pomodoroFrontmatterKey: 'pomodoros',
  pomodoroThreshold: 4,
  pomodoroBonus: 10,

  taskMatchField: 'tags',
  taskMatchValue: 'task',
  taskStatusField: 'status',
  taskDoneValues: 'done',
  xpPerCompletedTask: 0,
  xpPerWorkSession: 0,
  xpPerBreakSession: 0,
  notifyXpGain: true,

  habits: [],   // user-defined; see README for examples

  weeklyReviewKey: 'review_done',
  weeklyReviewXp: 50,
  weeklyPlanningKey: 'planning_done',
  weeklyPlanningXp: 30,

  streakQualifyThreshold: 0.5,
  streakFreezeTokensPerMonth: 2,
  streakBonus: DEFAULT_STREAK_BONUS,
  streakDayMon: true,
  streakDayTue: true,
  streakDayWed: true,
  streakDayThu: true,
  streakDayFri: true,
  streakDaySat: true,
  streakDaySun: true,
  streakSkipKey: '',
  streakSkipValues: 'Wochenende, Feiertag, Frei',

  levels: DEFAULT_LEVELS,
  tierByLevel: DEFAULT_TIER_BY_LEVEL,
  customLootPool: null,
  customLore: null,
  packLibrary: [],
  activeLorePackId: null,
  activeLootPackId: null,
  lootOptionsCount: 3,

  language: 'en',   // neutral default; beim Laden aus Obsidians Oberflächensprache gesetzt (DataStore.mergeSettings), nie gespeichert
  statusVerbose: false,
  reduceAnimations: false,
  logLevel: 'error',

  enableChat: false,
  chatEndpoints: [],
  chatChoice: {},
  request: { overrides: {}, thinking: {}, lastOnLevel: {}, levelPickerInChat: false },
  chatDailyContext: 'tasks',
  dailyNumberFields: '',
  chatPersonaOverride: '',
  allowObsidianLinks: false,
  chatFolder: '',
  chatKeep: 50,
  chatInputPosition: 'bottom',
  enterSends: true,
};

export const DEFAULT_PLUGIN_DATA: KuroPluginData = {
  schemaVersion: 2,
  onboardingShown: false,
  redeemedDrops: [],
  freezeTokens: 2,
  freezeTokensLastRegen: '',
  manualXpAdjustments: [],
  unlockedLore: [],
  lastSnapshot: null,
  kuroNotes: [],
  settings: DEFAULT_SETTINGS,
};
