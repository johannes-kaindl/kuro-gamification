// vendored from obsidian-kit@0.174.0, src/apps/kuro-gamification/obsidian/persistence/DataStore.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   DataStore — load/save with deep-merge against defaults.
   Forward-compatible: missing keys get default values.
   ========================================================== */
import type { Plugin } from 'obsidian';
import {
  DEFAULT_PLUGIN_DATA, DEFAULT_SETTINGS,
  type KuroPluginData, type KuroSettings,
} from '../../core/types';
import { migrateToLibrary } from '../../core/utils/packLibrary';
import { setLang } from '../../core/i18n';
import { detectLang } from '../language';
import { adoptRenamedKey } from '../../../../kit/settings';
import { GOTHIC_LORE, COZY_LORE } from '../../core/data/default-lore';
import { migrateChatEndpoints } from '../../core/llm/migrateChatEndpoints';
import { check, oneOf, validateSettings, type FieldCheck, type SettingsSchema } from '../../../../kit/settings_schema';
import { parseNumeric } from '../../../../kit/num';
import { isString } from '../../../../kit/read-value';
import { SETTINGS_LAYOUTS } from '../../../../kit/shared-settings';
import { fillMissingRowModels } from '../../../../kit/endpoint_config';
import { REQUEST_MIGRATIONS } from '../../core/llm/requestSettings';
import { loadRequestSettings } from '../../../../kit/sampling-profiles';

const storedNumber: FieldCheck<number> = (raw, fallback) => parseNumeric(raw) ?? fallback;

const SETTINGS_CHECKS: SettingsSchema<KuroSettings> = {
  ...Object.fromEntries(Object.entries(DEFAULT_SETTINGS).filter(([, v]) => typeof v === 'number').map(([k]) => [k, storedNumber])),
  // Ohne Eintrag steht hier schon die Vorgabe (50); ein kaputter Wert schaltet den Verlauf nie ein.
  chatKeep: (raw) => {
    const n = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw;
    return typeof n === 'number' && Number.isFinite(n) ? n : 0;
  },
  settingsLayout: check<string>((v) => isString(v) && (SETTINGS_LAYOUTS as readonly string[]).includes(v)),
  chatInputPosition: oneOf(['bottom', 'top']),
  chatDailyContext: oneOf(['none', 'tasks', 'full']),
};

export class DataStore {
  /** Pfade des gespeicherten `request`-Blocks, die das letzte `merge` verworfen hat — der
   *  Aufrufer (main.onload) meldet sie (Notice + Log), statt sie still zu schlucken. */
  lastRequestDropped: string[] = [];
  /** Das letzte `merge` hat ein altes globales `chatModel` auf die Zeilen verteilt — der Aufrufer speichert einmal. */
  lastLegacyModelMigrated = false;
  /** Das letzte `merge` hat gespeicherte Altlasten der Einstellungs-Angleichung (Runde 2) umgeschrieben (`chatEnterSends` → `enterSends`,
   *  `chatAllowObsidianLinks` → `allowObsidianLinks`, die gespeicherte Sprache verworfen) — der Aufrufer speichert einmal. */
  lastKeysAdopted = false;

  constructor(private readonly plugin: Plugin) {}

  async load(): Promise<KuroPluginData> {
    const raw = (await this.plugin.loadData()) as Partial<KuroPluginData> | null;
    return this.merge(raw ?? {});
  }

  async save(data: KuroPluginData): Promise<void> {
    // `settings.language` gehört der Laufzeit (folgt Obsidian, D1): nie in die data.json schreiben.
    const { language: _language, ...settings } = data.settings;
    await this.plugin.saveData({ ...data, settings });
  }

  /** Deep-merge user-stored data against defaults so new fields always exist. */
  merge(raw: Partial<KuroPluginData>): KuroPluginData {
    const merged: KuroPluginData = {
      ...DEFAULT_PLUGIN_DATA,
      ...raw,
      settings: this.mergeSettings(raw.settings ?? {}),
      redeemedDrops: Array.isArray(raw.redeemedDrops) ? raw.redeemedDrops : [],
      manualXpAdjustments: Array.isArray(raw.manualXpAdjustments) ? raw.manualXpAdjustments : [],
      unlockedLore: Array.isArray(raw.unlockedLore) ? raw.unlockedLore : [],
      kuroNotes: Array.isArray(raw.kuroNotes) ? raw.kuroNotes : [],
      lastSnapshot: raw.lastSnapshot ?? null,
    };
    return this.migrate(merged);
  }

  private mergeSettings(raw: Partial<KuroSettings>): KuroSettings {
    // Sampling-Profile: `request` säubern und das alte `chatSuppressThinking` einmalig nach
    // `request.thinking.companion` migrieren — aus dem ROHEN Bestand; das Altfeld wird danach
    // nicht mehr durchgereicht (sonst schriebe saveData es als Leiche weiter).
    // Umbenennungen der Einstellungs-Angleichung (D4): `chatEnterSends` → `enterSends`, `chatAllowObsidianLinks` → `allowObsidianLinks`, jeweils am ROHEN
    // Bestand und vor dem Mischen; ein schon unter dem neuen Namen gespeicherter Wert gewinnt. Die gespeicherte Sprache (D1) wird verworfen, die
    // Sprache folgt Obsidian (unten, `language: detectLang()`).
    const hadLanguage = Object.prototype.hasOwnProperty.call(raw, 'language');
    const renamed = [
      adoptRenamedKey(raw, 'chatEnterSends', 'enterSends'),
      adoptRenamedKey(raw, 'chatAllowObsidianLinks', 'allowObsidianLinks'),
    ];
    this.lastKeysAdopted = hadLanguage || renamed.some(Boolean);
    const { request, dropped } = loadRequestSettings(raw, REQUEST_MIGRATIONS);
    this.lastRequestDropped = dropped;
    // `chatModel` (globales Modell, bis 1.9.0) wandert einmal auf jede Zeile ohne eigenes Modell und
    // wird hier aus `rest` herausgenommen: `...rest` hätte es sonst in jedes Speichern mitgetragen,
    // und die Migration füllte eine bewusst geleerte Zeile bei jedem Start wieder auf.
    // `chatAllowLocalImages` (Schalter „Lokale Bilder anzeigen“, bis 1.17.0) wirkte im Chat nie (Kit-Fenster zeigt Bilder als Text) und ist
    // gestrichen: der gespeicherte Wert wird still verworfen, damit saveData ihn nicht als Leiche weiterschreibt.
    const { chatSuppressThinking: _legacy, chatModel: legacyModel, chatAllowLocalImages: _images, language: _storedLanguage, ...rest } = raw as Partial<KuroSettings> & {
      chatSuppressThinking?: unknown; chatModel?: unknown; chatAllowLocalImages?: unknown;
    };
    this.lastLegacyModelMigrated = legacyModel !== undefined;
    const merged: KuroSettings = {
      ...DEFAULT_SETTINGS,
      ...rest,
      language: detectLang(),
      request,
      // chatEndpoint/chatApiKey sind Alt-Felder (vor dem Kit-endpoint_config-Umstieg) — im Typ
      // längst weg, aber in gespeicherten data.json-Dateien noch vorhanden. Ohne diese Migration
      // verschwindet ein bestehender API-Schlüssel beim ersten Laden stillschweigend
      // (migrateEndpointList allein trägt nur die URL weiter).
      chatEndpoints: fillMissingRowModels(migrateChatEndpoints(raw), legacyModel),
      habits: Array.isArray(raw.habits) ? raw.habits : DEFAULT_SETTINGS.habits,
      streakBonus: Array.isArray(raw.streakBonus) && raw.streakBonus.length > 0
        ? raw.streakBonus
        : DEFAULT_SETTINGS.streakBonus,
      levels: Array.isArray(raw.levels) && raw.levels.length > 0
        ? raw.levels
        : DEFAULT_SETTINGS.levels,
      tierByLevel: { ...DEFAULT_SETTINGS.tierByLevel, ...(raw.tierByLevel ?? {}) },
      packLibrary: Array.isArray(raw.packLibrary) ? raw.packLibrary : DEFAULT_SETTINGS.packLibrary,
    };
    // Jedes Feld prüft sich selbst (ein kaputter Wert in data.json setzt nur sich zurück); unbekannte Felder bleiben. Zahlen dürfen als Text gespeichert sein.
    return { ...merged, ...validateSettings(DEFAULT_SETTINGS, merged, SETTINGS_CHECKS) };
  }

  private migrate(d: KuroPluginData): KuroPluginData {
    // Pre-v2 installs predate onboarding — don't pop the welcome modal for existing users.
    if (d.schemaVersion < 2) {
      d.onboardingShown = true;
      d.schemaVersion = 2;
    }
    // Vor der Migration: sie benennt Packs, die Daten kommen hier herein (Laden und Import).
    setLang(d.settings.language);
    d.settings = migrateToLibrary(d.settings, { gothicLore: GOTHIC_LORE, cozyLore: COZY_LORE });
    return d;
  }
}
