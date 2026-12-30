// vendored from obsidian-kit@0.172.0, src/apps/kuro-gamification/strings.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* Kuros Texte (EN kanonisch, DE). Die Tabellen liegen unter `core/`; hier steht die Kit-Form `…_STRINGS_EN/DE`. */
import { de } from './core/strings-de';
import { en } from './core/strings-en';

export const KURO_GAMIFICATION_STRINGS_EN = en;
export const KURO_GAMIFICATION_STRINGS_DE = de;
export const KURO_GAMIFICATION_STRINGS = { en, de };

/** Was ein Neubeginn mit Standardwerten kostet (Kit `external-settings`, `startOver`). */
export const START_OVER = {
  en: "Manual XP adjustments, redeemed loot, unlocked lore, Kuro's notes and your habits are stored in the same file and are gone after that. What Kuro counts from your notes stays.",
  de: "XP-Anpassungen von Hand, eingelöste Drops, freigeschaltete Lore, Kuros Notizen und deine Habits stehen in derselben Datei und sind danach weg. Was Kuro aus deinen Notizen zählt, bleibt.",
};
