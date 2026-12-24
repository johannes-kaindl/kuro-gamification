#!/usr/bin/env node
// Erzeugt styles.css aus den vendorten CSS-Konstanten: die Regeln der App (KURO_GAMIFICATION_*_CSS) an ihren Plätzen zwischen den Kit-Bausteinen, die sie zeichnet.
// Die Reihenfolge ist Teil der Darstellung („.kuro-hub“ überschreibt bei gleicher Spezifität „.okit-hub-root“). Das Kit injiziert kein CSS.
// Aufruf: `npm run styles` (nach jedem Neu-Vendoring); `tests/wiring.test.ts` vergleicht styles.css damit. Die Konstanten sind reine Literale (Kit-Wächter), deshalb genügt der Text zwischen den Backticks.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const KIT = "src/vendor/kit-obsidian";
const APP = "src/vendor/kit-app/kuro-gamification/styles.ts";
// Ab Kit 0.164.0 hängt die App-Konstante per Verkettung an `DROPDOWN_MEASURE_CSS`; die Quelle kommt davor, sobald der vendorte Stand sie nennt.
const DROPDOWN = readFileSync(join(ROOT, APP), "utf8").includes("DROPDOWN_MEASURE_CSS") ? [[`${KIT}/dropdown-measure.ts`, "DROPDOWN_MEASURE_CSS"]] : [];
// Der Knopf „In Koda weiterreden“ (ab Kit 0.164.3) hängt ebenso per Verkettung davor; ohne seine Regel bleibt er ohne Koda sichtbar.
const KODA = readFileSync(join(ROOT, APP), "utf8").includes("KODA_HANDOFF_CSS") ? [[`${KIT}/koda-handoff.ts`, "KODA_HANDOFF_CSS"]] : [];
// Ebenso der Titelplatz der Kit-Dialoge (`confirm.ts`), sobald der vendorte Stand ihn mitbringt.
const TITLE = existsSync(join(ROOT, KIT, "confirm.ts")) && readFileSync(join(ROOT, KIT, "confirm.ts"), "utf8").includes("MODAL_TITLE_CSS") ? [[`${KIT}/confirm.ts`, "MODAL_TITLE_CSS"]] : [];
const SOURCES = [
  ...DROPDOWN,
  ...KODA,
  [APP, "KURO_GAMIFICATION_CSS"],
  [`${KIT}/collapsible.ts`, "COLLAPSIBLE_CSS"],
  [`${KIT}/hub.ts`, "HUB_CSS"],
  [APP, "KURO_GAMIFICATION_HUB_CSS"],
  [`${KIT}/stream-area.ts`, "STREAM_AREA_CSS"],
  [`${KIT}/copy-button.ts`, "COPY_BUTTON_CSS"],
  [APP, "KURO_GAMIFICATION_CONTEXT_CSS"],
  [`${KIT}/endpoint-list.ts`, "ENDPOINT_LIST_CSS"],
  [APP, "KURO_GAMIFICATION_SOURCES_CSS"],
  [`${KIT}/request-section.ts`, "REQUEST_SECTION_CSS"],
  [`${KIT}/status-indicator.ts`, "STATUS_INDICATOR_CSS"],
  [`${KIT}/setting-status.ts`, "SETTING_STATUS_CSS"],
  [`${KIT}/settings-overview.ts`, "SETTINGS_OVERVIEW_CSS"],
  [`${KIT}/model-bar.ts`, "MODEL_BAR_CSS"],
  [`${KIT}/thinking-control.ts`, "THINKING_CONTROL_CSS"],
  [`${KIT}/chat-window.ts`, "CHAT_WINDOW_CSS"],
  [`${KIT}/chat-archive-css.ts`, "CHAT_ARCHIVE_CSS"],
  [`${KIT}/setting-body-host.ts`, "SETTING_BODY_HOST_CSS"],
  [`${KIT}/show-text.ts`, "SHOW_TEXT_CSS"],
  [`${KIT}/prompt-text.ts`, "PROMPT_TEXT_CSS"],
  ...TITLE,
];

export function buildStyles() {
  const blocks = SOURCES.map(([file, name]) => {
    const m = new RegExp(`export const ${name}(?::\\s*string)?\\s*=\\s*(?:[A-Z_]+ \\+ )*\`([^\`]*)\``).exec(readFileSync(join(ROOT, file), "utf8"));
    if (!m) throw new Error(`${name} fehlt in ${file}`);
    return `/* ── ${name} (${file}) ── */\n${m[1].trim()}`;
  });
  return `/* Erzeugt von scripts/build-styles.mjs aus den vendorten CSS-Konstanten — nicht hier ändern, die Quelle liegt in obsidian-kit. Nur Theme-Variablen (UI-STANDARD §3). */\n\n${blocks.join("\n\n")}\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) writeFileSync(join(ROOT, "styles.css"), buildStyles());
