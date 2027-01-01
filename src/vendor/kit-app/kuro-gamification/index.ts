// vendored from obsidian-kit@0.178.0, src/apps/kuro-gamification/index.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/** Kuro Gamification als App im Kit (Welle 42): XP, Level, Streaks mit Freeze-Tokens, deterministischer Loot, Lore und ein optionaler Companion-Chat.
 *  Das Plugin im Repo trägt nur Manifest, `main.ts` (Klasse `extends Plugin`, ruft `mountKuroGamification`), `styles.css` (aus `./styles` und den Kit-Bausteinen), die Pack-Dateien und Doku.
 *  Kein Export über das Haupt-Barrel; vendort wird `src/apps/kuro-gamification/` nach `src/vendor/kit-app/kuro-gamification/`.
 *
 *  `core/` ist rein (Engines, Companion-Chat-Logik, Daten, Texte), `obsidian/` bindet die API. Die Engines rechnen deterministisch; ein LLM-Client gehört nicht in `core/engine/`.
 *  Die Naht für Treiber bleibt, wie sie am Plugin war: `plugin.data`, `plugin.llm`, `plugin.chatHistory`, `plugin.persist()`, `plugin.refreshStatus()` und die übrigen in `SEAM_METHODS`. */
import type { Plugin } from 'obsidian';
import { KuroApp } from './obsidian/app';
import { watchExternalSettings } from "../../kit-obsidian/external-settings";
import { START_OVER } from './strings';

export { KuroApp } from './obsidian/app';
export { VIEW_TYPE_KURO } from './obsidian/views/KuroSidebarView';
export { KURO_GAMIFICATION_STRINGS, KURO_GAMIFICATION_STRINGS_EN, KURO_GAMIFICATION_STRINGS_DE } from './strings';

/** Zustand, den Treiber lesen und setzen. */
export const SEAM_FIELDS = ['api', 'data', 'llm', 'chatHistory', 'lastDailyText', 'archive', 'logger', 'dataStore', 'vaultReader'] as const;
/** Handgriffe, die Treiber (GUI-Smoke, Aufnahmen) am Plugin rufen. */
export const SEAM_METHODS = [
  'persist', 'refreshStatus', 'refreshStatusBar', 'collectTaskNotesInput',
  'activateSidebar', 'syncSidebar', 'syncChatUI', 'syncChat', 'syncChatContext', 'syncChatArchive', 'setChatHistory', 'activeChatView',
  'sendChat', 'handleChatCommand', 'hasChatEndpointSource', 'rememberNote', 'openRedeemModal', 'openOwnSettings',
] as const;

export type KuroGamificationSeam = Pick<KuroApp, (typeof SEAM_FIELDS)[number] | (typeof SEAM_METHODS)[number]>;

/** Registriert Ansicht, Codeblock, Befehle, CLI-Aktionen, Ribbon, Statusleiste und Einstellungs-Tab. Aufrufort: `onload`; die Abmeldung hängt an `plugin.register`. */
export async function mountKuroGamification(plugin: Plugin): Promise<KuroApp> {
  const app = new KuroApp(plugin);
  const seam = app as unknown as Record<string, unknown>;
  const descriptors: PropertyDescriptorMap = {};
  for (const key of SEAM_FIELDS) descriptors[key] = { get: () => seam[key], set: (v: unknown) => { seam[key] = v; }, configurable: true };
  for (const key of SEAM_METHODS) {
    descriptors[key] = { value: (...args: unknown[]) => (seam[key] as (...a: unknown[]) => unknown).apply(app, args), configurable: true, writable: true };
  }
  Object.defineProperties(plugin, descriptors);
  // Vor dem ersten loadData: Sync vom anderen Gerät neu einlesen (Kit `external-settings`).
  const external = watchExternalSettings(plugin, () => ({ ...app.data, lastSnapshot: null }), (data) => app.reloadSettings(data), { startOver: START_OVER });
  external.onUnload(() => { app.unload(); });
  await external.start(() => app.load());
  return app;
}
