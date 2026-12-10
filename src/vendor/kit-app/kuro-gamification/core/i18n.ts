// vendored from obsidian-kit@0.145.0, src/apps/kuro-gamification/core/i18n.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   i18n — Kuros Texte im code-kit-i18n (benannte {var}-Platzhalter,
   Fallback currentLang → en → key). Die Sprache folgt der Einstellung
   `settings.language`; `setLang` rufen DataStore.merge (Daten kommen
   herein) und Plugin.persist (Einstellung geändert).
   ========================================================== */
import type { Lang } from './types';
import { defineStrings, setLang, t } from '../../../kit/i18n';
import { KURO_GAMIFICATION_STRINGS } from '../strings';

defineStrings(KURO_GAMIFICATION_STRINGS);

export { setLang, t };

export type { Lang };
