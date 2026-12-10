// vendored from obsidian-kit@0.145.0, src/apps/kuro-gamification/styles.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* Die eigenen Regeln der App. Das Kit injiziert kein CSS: die Hülle baut ihre „styles.css“ aus diesen vier Konstanten und denen der Kit-Bausteine, in dieser
 * Reihenfolge: KURO_GAMIFICATION_CSS, COLLAPSIBLE, HUB, KURO_GAMIFICATION_HUB_CSS, STREAM_AREA, COPY_BUTTON, KURO_GAMIFICATION_CONTEXT_CSS, ENDPOINT_LIST,
 * KURO_GAMIFICATION_SOURCES_CSS, dann die übrigen Bausteine. Die Plätze sind die der früheren „styles.css“ des Plugins: bei gleicher Spezifität entscheidet die
 * Reihenfolge („.kuro-hub“ überschreibt „.okit-hub-root“). Die Optik (CRT/Phosphor) liegt im optionalen Snippet; diese Regeln sind nur Aufbau. */

export const KURO_GAMIFICATION_CSS = `
/* ── Utility ──────────────────────────────────────────── */
.kuro-hidden { display: none; }

/* ── Sidebar root ─────────────────────────────────────── */
/* height:100% + overflow:hidden bounds the panel to the leaf instead of the
   content growing past it — without it, .kuro-view-body's flex:1+overflow-y
   below has no box to actually scroll WITHIN, so long content (a growing
   chat log) just pushes the input row off-screen instead of scrolling
   internally (reported 2026-08-12, GUI smoke Schritt 6). */
/* Die Ansicht baut seit Welle 30 in „contentEl“ (dem „.view-content“, Voraussetzung für den Kit-Host-Abstand am Handy). Obsidians eigener Innenabstand dort (12px, unten 32px am Desktop) war nie Teil
   des Kuro-Layouts, die Wurzel trägt ihren eigenen. Höhere Spezifität als „.workspace-leaf-content .view-content“; den unteren Abstand am Handy setzt die Kit-Regel „okit-chat-host“ weiter selbst (mehr Klassen). */
.workspace-leaf-content[data-type='kuro-status-view'] > .view-content { padding: 0; }
/* Am Desktop liegt Obsidians Statusleiste unten rechts über der Seitenleiste; ihr Platz ist der untere Innenabstand, den die Regel darüber sonst mitnimmt (er verdeckte die untere Hälfte des Senden-Knopfs). */
body:not(.is-mobile) .workspace-leaf-content[data-type='kuro-status-view'] > .view-content { padding-bottom: var(--size-4-8); }
.kuro-view-root { padding: 6px 4px; display: flex; flex-direction: column; gap: 8px; height: 100%; box-sizing: border-box; overflow: hidden; }
/* min-height:0 is the load-bearing part: a flex item's default min-height is
   „auto“ (= its content's natural height), which silently defeats flex:1 +
   overflow-y:auto — the item grows to fit its content instead of clipping
   and scrolling it. Shared by the status body (scrolls as a whole) and the
   chat body (delegates scrolling to .kuro-chat-log inside it, see below). */
.kuro-view-body { display: flex; flex-direction: column; gap: 10px; flex: 1 1 auto; min-height: 0; overflow-y: auto; }
.kuro-toolbar   { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; flex: 0 0 auto; }
.kuro-empty     { padding: 12px; opacity: 0.85; }
/* Auf dem Handy gehört die Werkzeugleiste (Neu berechnen, Loot einlösen) zum Status: im Chat-Tab blendet sie sich aus und gibt dem Chat die Höhe (Welle 30; „is-chat-tab“ setzt KuroSidebarView). Am Desktop bleibt sie. */
.is-mobile .kuro-view-root.is-chat-tab > .kuro-toolbar { display: none; }

/* ── Buttons ──────────────────────────────────────────── */
.kuro-btn {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 4px 10px; cursor: pointer;
  background: var(--background-secondary, #2a2a2a);
  border: 1px solid var(--background-modifier-border, #444);
  border-radius: 6px;
  color: var(--text-normal, #dcddde); font-size: 0.85em;
}
.kuro-btn:hover    { background: var(--background-modifier-hover, rgba(255,255,255,0.05)); }
.kuro-btn-primary  { background: var(--interactive-accent, #7f6df2); color: var(--text-on-accent, #ffffff); border-color: var(--interactive-accent, #7f6df2); }
.kuro-btn-warning  { background: var(--background-modifier-error, #5a2020); color: var(--text-on-accent, #ffffff); }
.kuro-btn-danger   { background: var(--text-error, #e06c75); color: var(--text-on-accent, #ffffff); border-color: var(--text-error, #e06c75); }

/* ── Status-bar item ──────────────────────────────────── */
.kuro-status-bar-item { cursor: pointer; opacity: 0.85; }
.kuro-status-bar-item:hover { opacity: 1; }

/* ── Fallback styles for kuro-status / kuro-loot ──────── */
/* (when CSS snippet kuro-gamification.css is NOT installed) */
.kuro-view-body pre.kuro-status,
.kuro-view-body pre.kuro-loot {
  font-family: var(--font-monospace, monospace);
  font-size: 0.78em; line-height: 1.55;
  background: var(--background-secondary, #2a2a2a);
  border: 1px solid var(--background-modifier-border, #444);
  border-left: 3px solid var(--interactive-accent, #7f6df2);
  border-radius: 6px;
  padding: 10px 12px;
  margin: 0;
  white-space: pre;
  overflow-x: auto;
}
.kuro-view-body pre.kuro-loot {
  border-left-color: var(--color-accent, var(--interactive-accent, #7f6df2));
  margin-top: 6px;
}

/* ── Reduced animations (a11y) ─────────────────────────── */
/* No !important: each selector here already carries one more class
   (.kuro-no-animation, added to an ancestor by KuroStatusRenderer) than the
   animated rule it overrides — in the bundled styles.css and in the
   optional aesthetic snippet (docs/aesthetic-css.*.md) alike — so it always
   wins on specificity alone. */
.kuro-no-animation pre.kuro-status,
.kuro-no-animation pre.kuro-loot,
.kuro-no-animation .callout[data-callout="kuro"],
.kuro-no-animation .callout[data-callout="levelup"] .callout-title-inner::after {
  animation: none;
}

/* ── XP breakdown table ───────────────────────────────── */
.kuro-xp-breakdown { font-size: 0.78em; opacity: 0.95; }
.kuro-xp-breakdown table { border-collapse: collapse; width: 100%; }
.kuro-xp-breakdown td   { padding: 2px 6px; vertical-align: top; }
.kuro-xp-breakdown .kuro-pos    { color: var(--text-success, #98c379); }
.kuro-xp-breakdown .kuro-neg    { color: var(--text-error, #e06c75); }
.kuro-xp-breakdown .kuro-reason { opacity: 0.7; font-style: italic; }

/* ── Loot Modal ───────────────────────────────────────── */
.kuro-loot-list { display: flex; flex-direction: column; gap: 6px; margin: 12px 0; }
.kuro-loot-option { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 6px; }
.kuro-loot-option:hover { background: var(--background-modifier-hover, rgba(255,255,255,0.05)); }
.kuro-loot-option-label { cursor: pointer; flex: 1; }
.kuro-loot-emoji  { font-size: 1.1em; }
.kuro-loot-name   { font-weight: 500; }
.kuro-loot-cat    { opacity: 0.65; font-size: 0.85em; }

/* ── Modal layout ─────────────────────────────────────── */
.kuro-modal-footer { display: flex; gap: 8px; justify-content: flex-end; margin-top: 12px; }
.kuro-form         { display: flex; flex-direction: column; gap: 10px; }
.kuro-form-row     { display: flex; flex-direction: column; gap: 4px; }
.kuro-form-row label { font-weight: 500; opacity: 0.9; }
.kuro-form-row input,
.kuro-form-row textarea { width: 100%; }

/* ── Lore modal ──────────────────────────────────────── */
.kuro-lore-modal .kuro-lore-body { font-style: italic; line-height: 1.6; max-width: 60ch; }

/* ── Habits row ──────────────────────────────────────── */
.kuro-habit-row    { display: flex; gap: 4px; flex-wrap: wrap; }
.kuro-habit-row input { min-width: 80px; }

/* ── Packs section ─────────────────────────────────────── */
.kuro-packs-desc   { color: var(--text-muted); font-size: var(--font-ui-smaller); margin: 0 0 var(--size-4-2); }
.kuro-packs-active { font-size: var(--font-ui-small); color: var(--text-muted); margin: 0 0 var(--size-4-2); }
.kuro-packs-empty  { color: var(--text-muted); font-style: italic; }

/* ── Data IO ─────────────────────────────────────────── */
.kuro-data-io {
  width: 100%; font-family: var(--font-monospace, monospace);
  font-size: 0.78em; min-height: 280px;
}

/* ── Codeblock error ─────────────────────────────────── */
.kuro-codeblock-error {
  padding: 6px 10px; border-radius: 4px;
  background: var(--background-modifier-error, #5a2020);
  color: var(--text-error, #e06c75);
  font-size: 0.85em;
}
`;

export const KURO_GAMIFICATION_HUB_CSS = `
/* Plugin-eigene Anbindung: der Hub füllt den Rest der Seitenleiste unter der Werkzeugleiste.
   flex:1 1 auto + min-height:0 gehört zur Flex-Kette des Chat-Layouts (Regression 2026-08-12,
   Smoke layout/eingabezeile-sichtbar) — ohne sie rollt die Eingabezeile aus dem Bild.
   Die Panels des Hubs sind overflow:auto; der Body darin scrollt selbst, also bounded Höhe. */
.kuro-hub { flex: 1 1 auto; min-height: 0; height: auto; display: flex; flex-direction: column; }
.kuro-hub .okit-hub-panel { overflow: hidden; }
.kuro-hub .okit-hub-panel > .kuro-view-body { height: 100%; box-sizing: border-box; }

/* ── Companion-Chat: Panel ────────────────────────────── */
/* Inherits flex:1+min-height:0 from .kuro-view-body (shared with the status
   body) — overflow-y goes back to hidden here because THIS body has its own
   nested scroll region (.okit-chat-log below), not the whole body at once. */
.kuro-chat-body { overflow-y: hidden; }
.kuro-chat-context {
  flex: 0 0 auto;
  margin-bottom: var(--size-4-2);
  font-size: var(--font-ui-smaller);
  color: var(--text-muted);
}
.kuro-chat-context summary { cursor: pointer; }
.kuro-chat-context-body {
  white-space: pre-wrap;
  max-height: 12em;
  overflow-y: auto;
  background: var(--background-secondary);
  border: 1px solid var(--background-modifier-border);
  border-radius: var(--radius-s);
  padding: var(--size-2-2);
}
/* Wirt des Kit-Chat-Fensters (buildChatWindow): ohne begrenzte Höhe rollt der Verlauf nicht, die Eingabezeile mit ihm aus dem Bild
   (Regression 2026-08-12, Smoke layout/eingabezeile-sichtbar). Das Fenster füllt den Wirt, den Rest erledigt CHAT_WINDOW_CSS unten. */
.kuro-chat-host { height: 100%; }
/* Die Absätze einer Antwort sind im Kit-Fenster je ein eigener Block („.okit-stream-block“), und das Kit nimmt dem ersten und letzten Kind den Rand: ohne
   diese Regel klebten sie ohne Abstand aneinander (Befund an den Master, Welle 26). Entfällt, sobald das Kit den Abstand zwischen Blöcken selbst setzt. */
.kuro-chat .okit-stream-block + .okit-stream-block { margin-top: var(--size-4-3); }
`;

export const KURO_GAMIFICATION_CONTEXT_CSS = `
/* ── Companion-Chat: Kontext-Vorschau in den Einstellungen ── */
.kuro-settings-label {
  font-weight: var(--font-semibold);
  color: var(--text-normal);
  margin-bottom: var(--size-2-2);
}
.kuro-context-preview {
  white-space: pre-wrap;
  max-height: 12em;
  overflow-y: auto;
  font-size: var(--font-ui-smaller);
  background: var(--background-secondary);
  border: 1px solid var(--background-modifier-border);
  border-radius: var(--radius-s);
  padding: var(--size-2-2);
  margin: 0;
}
`;

export const KURO_GAMIFICATION_SOURCES_CSS = `
/* ── Herkunfts-Panel: welche XP-Quelle zaehlt, und wenn nicht, warum ── */
.kuro-src-panel { margin-top: var(--size-4-3); }
.kuro-src-list { display: flex; flex-direction: column; gap: var(--size-4-1); }
.kuro-src-row {
  display: flex;
  align-items: flex-start;
  gap: var(--size-4-2);
  font-size: var(--font-ui-small);
}
.kuro-src-name { min-width: 11em; color: var(--text-normal); }
.kuro-src-detail { color: var(--text-muted); }
.kuro-src-status.is-ok { color: var(--text-success); }
.kuro-src-status.is-warning { color: var(--text-warning); }
.kuro-src-status.is-error { color: var(--text-error); }
`;
