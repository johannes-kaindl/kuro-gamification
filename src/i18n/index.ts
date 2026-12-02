/* ==========================================================
   i18n — Kuros Texte im code-kit-i18n (benannte {var}-Platzhalter,
   Fallback currentLang → en → key). Die Sprache folgt der Einstellung
   `settings.language`; `setLang` rufen DataStore.merge (Daten kommen
   herein) und Plugin.persist (Einstellung geändert).
   ========================================================== */
import type { Lang } from '../types';
import { defineStrings, pickLang, setLang, t } from '../vendor/kit/i18n';
import { readObsidianLanguage } from '../vendor/kit-obsidian/plugin-language';
import { de } from './de';
import { en } from './en';

defineStrings({ en, de });

export { setLang, t };

/** Die Kuro-Sprache aus Obsidians Oberfläche: Regionalvarianten per Präfix, alles andere Englisch. */
export function detectLang(): Lang {
  return pickLang(readObsidianLanguage());
}

export type { Lang };
