// vendored from obsidian-kit@0.172.0, src/apps/kuro-gamification/obsidian/llm/kuroConnection.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   Kuros LLM-Anbindung als Optionen für `createLlmConnection` (obsidian-kit 0.51.2): was DIESES
   Plugin der Verbindung sagt — Modus companion, Budget, Settings-Namen, Fehlerart am Limit.
   Eigene Datei, damit die goldenen Requests und der Speicherpfad gegen die echten Optionen
   laufen (mit eingespritztem Transport) statt gegen eine Nachbildung.

   Die Gedanken reicht der Aufrufer (`sendChat`) ans Chat-Fenster durch.
   ========================================================== */
import type { App } from 'obsidian';
import type { KuroSettings } from '../../core/types';
import type { LlmConnectionOptions, LlmConnectionSettings } from '../../../../kit-obsidian/llm-connection';
import { COMPANION_MAX_TOKENS, MODE } from '../../core/llm/requestSettings';
import { WIDE_REDACT_RULES } from '../../../../kit/redact';

export interface KuroConnectionHost {
  app: App;
  pluginId: string;
  settings(): KuroSettings;
  persist(): Promise<void>;
}

export function kuroConnectionOptions(host: KuroConnectionHost): LlmConnectionOptions {
  return {
    app: host.app,
    pluginId: host.pluginId,
    caller: 'kuro-gamification',
    capability: 'chat',
    mode: MODE,
    maxTokens: COMPANION_MAX_TOKENS,
    // „Am Limit ohne Text“ bleibt eine eigene Fehlerart (das Fenster sagt es als `errTruncated`); mit Text ist es ein Ergebnis mit Hinweis.
    truncated: 'error',
    // Die Antwort wird nur angezeigt und nie über vorhandenen Text geschrieben, deshalb der weite Regelsatz.
    redact: { rules: WIDE_REDACT_RULES },
    // Claude (native Messages-API) als Endpunkt des Endpunkt-Managers: ohne dieses Opt-in fragt die Verbindung den Manager nicht danach.
    transports: { anthropic: true },
    // Zusage: Text geht nur an den gewählten Endpunkt. Fällt er aus (abgeschaltet, gelöscht, ohne Schlüssel), springt keiner ein (`strictChoice`).
    strictChoice: true,
    lang: () => host.settings().language,
    // Die Settings heißen hier `chat…`; die Verbindung kennt `endpoints`/`choice`/`model`/`request`.
    getSettings: () => {
      const s = host.settings();
      return { endpoints: s.chatEndpoints, choice: s.chatChoice, request: s.request };
    },
    // Erst in die Settings schreiben, dann speichern: die Endpunkt-Liste liest ihre Zeilen danach zurück.
    persist: (patch: Partial<LlmConnectionSettings>) => {
      const s = host.settings();
      if (patch.endpoints !== undefined) s.chatEndpoints = patch.endpoints;
      if (patch.choice !== undefined) s.chatChoice = patch.choice;
      if (patch.request !== undefined) s.request = patch.request;
      return host.persist();
    },
  };
}
