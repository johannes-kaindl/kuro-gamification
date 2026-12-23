/**
 * Aufnahmen für die Store-Bilder und den README-Clip: dunkel, am Desktop mit schmalen Blättern bzw. Notiz samt rechter Seitenleiste, am Telefon
 * in der Mobil-Emulation. Die README-Bilder bleiben bei `shots.ts`. Vertrag: `docs/images/README.md` § Store listing. Gemeinsame Schritte
 * (dunkel, Fenstermaß, Herkunft, Bild samt JSON): `tools/obsidian-cdp/listing.ts` im Dach. Die Beispieldaten: `listing-daten.ts`.
 *
 * Die Status-Box ist vorformatierter Text von 53 Zeichen; ihr Verhältnis von Breite zu Schriftgröße ändert weder Zoom noch Fenster.
 * Deshalb Zoom 1 und vier Bildpunkte je CSS-Pixel, und das Clip-Fenster rechnet sich aus der gemessenen Schriftgröße der Box.
 *
 * ```bash
 * npm run build && npm run shots -- --setup
 * # Zweitinstanz mit eigenem Profil und Port, Lock, Arbeitsbaum committet (Dach: tools/obsidian-cdp/messlauf.sh, RUNNER=listing)
 * npm run listing -- --port <port> [--only ergebnis,haken]
 * ```
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { argv, cwd, env, exit } from "node:process";

import { type Cdp, attachTo, bereiteInstanzVor, closeExtraLeaves, pollUntil, requireVisible, schliesseDialog } from "../../../tools/obsidian-cdp/cdp.js";
import { mobilAus, mobilEin } from "../../../tools/obsidian-cdp/chat-layout.js";
import { bereichSetzen, dunkelBereit, herkunftAus, nimmMotiv, schriftAn, sequenzSchrift, type Herkunft, type Motiv } from "../../../tools/obsidian-cdp/listing.js";
import type { Schritt } from "../../../tools/obsidian-cdp/sequenz.js";
import { aufnehmen, ergebnisSchreiben } from "../../../tools/obsidian-cdp/sequenz-aufnahme.js";
import type { Rect } from "../../../tools/obsidian-cdp/shot.js";
import { buildHerkunft, stagingVaultDir } from "../../../tools/obsidian-cdp/vault.js";
import { DEFAULT_HABITS_EN } from "../src/vendor/kit-app/kuro-gamification/core/data/default-habits";
import { datumVor, notizen, tokensUebrig, type Stand, type Tage } from "./listing-daten";

const REPO_NAME = "kuro-gamification";
const PLUGIN_ID = "kuro-gamification";
const VIEW_TYPE = "kuro-status-view";
const OUT_DIR = "out/listing";
const TAGE = "docs/images/fixture/listing/tage.json";
/** Vier Bildpunkte je CSS-Pixel bei Zoom 1. */
const DICHTE = 4;
/** Breite der rechten Seitenleiste: darunter läuft die Status-Box seitlich über. */
const LEISTE = 430;
/** iPhone Pro Max, wie bei den anderen Plugins. */
const TELEFON: Rect = { x: 0, y: 0, width: 440, height: 956 };
const SEQUENZ = "haken";
const KONFIG = ["theme", "cssTheme", "showRibbon", "readableLineLength", "showInlineTitle", "propertiesInDocument", "livePreview"];

const P = `app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}]`;
const BLATT = "app.workspace.activeLeaf.view.contentEl";
const BOX = ".kuro-view-body pre.kuro-status";
const LOOT = ".kuro-view-body pre.kuro-loot";
const LORE = '.kuro-view-body .callout[data-callout="spoiler"]';
const HAKEN = ".workspace-leaf.mod-active .markdown-preview-view input.task-list-item-checkbox";
const KNOPF = ".kuro-toolbar .kuro-btn-primary";
const DIALOG = ".modal-container .modal";

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const flag = (name: string): string | undefined => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const tage = (): Tage => JSON.parse(readFileSync(join(cwd(), TAGE), "utf-8")) as Tage;

// --- Prüfungen: jede wirft, dann entsteht kein Bild --------------------------

function erwarte(ok: unknown, was: string): asserts ok {
  if (!ok) throw new Error(was);
}

interface Lage { x: number; y: number; width: number; height: number; ueberlauf: number }

/** Alle sichtbaren Treffer mit ihrem seitlichen Überlauf. */
const lagen = (cdp: Cdp, selektor: string): Promise<Lage[]> => cdp.evaluate<Lage[]>(`
  return [...document.querySelectorAll(${JSON.stringify(selektor)})].map((e) => { const r = e.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height, ueberlauf: e.scrollWidth - e.clientWidth }; }).filter((r) => r.width > 1 && r.height > 1);
`);

async function eine(cdp: Cdp, selektor: string): Promise<Lage> {
  const da = await pollUntil<boolean>(cdp, `return [...document.querySelectorAll(${JSON.stringify(selektor)})].some((e) => e.getBoundingClientRect().width > 1);`, 10_000, 200);
  erwarte(da, `${selektor} fehlt`);
  return (await lagen(cdp, selektor))[0] as Lage;
}

const liegtIn = (i: Rect, a: Rect): boolean =>
  i.x >= a.x - 1 && i.y >= a.y - 1 && i.x + i.width <= a.x + a.width + 1 && i.y + i.height <= a.y + a.height + 1;

async function drin(cdp: Cdp, selektor: string, rahmen: Rect, mindestens = 1): Promise<void> {
  const alle = await lagen(cdp, selektor);
  const n = alle.filter((l) => liegtIn(l, rahmen)).length;
  erwarte(n >= mindestens, `${selektor}: ${n} von ${alle.length} im Ausschnitt ${Math.round(rahmen.width)} × ${Math.round(rahmen.height)}, mindestens ${mindestens} erwartet`);
}

async function keinUeberlauf(cdp: Cdp, selektor: string): Promise<void> {
  const l = await eine(cdp, selektor);
  erwarte(l.ueberlauf <= 1, `${selektor} läuft seitlich um ${l.ueberlauf} px über`);
}

/**
 * In einem niedrigen Blatt staucht die Spalte der Ansicht Status- und Loot-Block (beide `overflow: auto`), und Zeilen verschwinden
 * in einem eigenen Rollbereich: dann stimmen die Werte, das Bild aber nicht.
 */
async function nichtGestaucht(cdp: Cdp, selektor: string): Promise<void> {
  const px = await cdp.evaluate<number>(`const e = document.querySelector(${JSON.stringify(selektor)}); return e ? e.scrollHeight - e.clientHeight : -1;`);
  erwarte(px >= 0 && px <= 1, `${selektor} ist gestaucht: ${px} px liegen im eigenen Rollbereich`);
}

async function textDa(cdp: Cdp, selektor: string, teile: string[]): Promise<void> {
  const text = await cdp.evaluate<string>(`return [...document.querySelectorAll(${JSON.stringify(selektor)})].filter((e) => e.getBoundingClientRect().width > 1).map((e) => e.textContent).join(" | ");`);
  for (const t of teile) erwarte(text.includes(t), `${selektor}: „${t}“ fehlt (steht: ${text.slice(0, 300)})`);
}

/**
 * Nur zur Fehlersuche: bei rotem Motiv ein Bild des ganzen Fensters und die gemessenen Rechtecke in den Ordner `LISTING_DIAGNOSE`
 * (außerhalb des Repos). Kein Ergebnisbild, clipwerk holt aus `out/listing/`.
 */
async function diagnose(cdp: Cdp, name: string, fehler: string): Promise<void> {
  const ordner = env.LISTING_DIAGNOSE;
  if (!ordner) return;
  mkdirSync(ordner, { recursive: true });
  const lage = await cdp.evaluate<unknown>(`
    const masse = (e) => { const r = e.getBoundingClientRect(); return { rect: [r.x, r.y, r.width, r.height].map((n) => Math.round(n * 10) / 10), scroll: [e.scrollWidth, e.scrollHeight], client: [e.clientWidth, e.clientHeight] }; };
    const selektoren = ${JSON.stringify([".kuro-view-body", ".kuro-toolbar", BOX, LOOT, LORE, HAKEN, KNOPF, DIALOG, ".kuro-status-bar-item", ".workspace-leaf.mod-active .view-content"])};
    return { fenster: [window.innerWidth, window.innerHeight], elemente: Object.fromEntries(selektoren.map((s) => [s, [...document.querySelectorAll(s)].slice(0, 4).map(masse)])), box: document.querySelector(${JSON.stringify(BOX)})?.textContent ?? null };
  `);
  writeFileSync(join(ordner, `${name}.json`), `${JSON.stringify({ fehler, lage }, null, 2)}\n`);
  const bild = await cdp.send("Page.captureScreenshot", { format: "png" }) as { result?: { data?: string }; data?: string };
  const daten = bild.result?.data ?? bild.data;
  if (daten) writeFileSync(join(ordner, `${name}.png`), Buffer.from(daten, "base64"));
  console.log(`      · Diagnose: ${join(ordner, name)}.json und .png`);
}

// --- Zustände ----------------------------------------------------------------

/** Alle Kuro- und Notizblätter schließen, Dialoge und Seitenleisten zu. */
async function leer(cdp: Cdp): Promise<void> {
  await schliesseDialog(cdp).catch(() => undefined);
  await cdp.evaluate(`
    app.workspace.detachLeavesOfType(${JSON.stringify(VIEW_TYPE)});
    app.workspace.detachLeavesOfType("markdown");
    app.workspace.rightSplit?.collapse?.();
    await new Promise((r) => setTimeout(r, 400));
    return true;
  `);
}

async function schreibe(cdp: Cdp, pfad: string, text: string): Promise<void> {
  await cdp.evaluate(`
    if (!app.vault.getAbstractFileByPath("Daily")) await app.vault.createFolder("Daily");
    const f = app.vault.getAbstractFileByPath(${JSON.stringify(pfad)});
    if (f) await app.vault.modify(f, ${JSON.stringify(text)}); else await app.vault.create(${JSON.stringify(pfad)}, ${JSON.stringify(text)});
    return true;
  `);
}

const heutePfad = (): string => `Daily/${datumVor(new Date(), 0)}.md`;

async function schnappschuss(cdp: Cdp, stand: Stand, drops: number): Promise<void> {
  const soll = tage().erwartet[stand];
  const ist = await cdp.evaluate<Record<string, number>>(`
    await ${P}.refreshStatus(true);
    const s = ${P}.data.lastSnapshot;
    return { level: s.currentLevel.level, xp: s.totalXp, serie: s.streak, erledigt: s.todayDone, tokens: s.freezeTokens, drops: s.availableDrops };
  `);
  const erwartet: Record<string, number> = { ...soll, tokens: tokensUebrig(tage(), new Date()), drops };
  for (const [k, v] of Object.entries(erwartet)) erwarte(ist[k] === v, `Stand ${stand}: ${k} ist ${ist[k]} statt ${v} (${JSON.stringify(ist)})`);
}

/**
 * Den Spielstand herstellen: Tagesnotizen schreiben, das Plugin rechnet. Die eine schon eingelöste Belohnung geht durch den echten Dialog.
 * `lore` steht nur für das Lore-Motiv an: der Standardtext nennt Tage und widerspräche einer sichtbaren Serienzahl daneben.
 */
async function stand(cdp: Cdp, art: Stand, lore = false): Promise<void> {
  await leer(cdp);
  const alle = notizen(tage(), DEFAULT_HABITS_EN.map((h) => h.key), new Date(), "vorher");
  await cdp.evaluate(`
    const ordner = app.vault.getAbstractFileByPath("Daily");
    for (const f of [...(ordner?.children ?? [])]) await app.vault.delete(f);
    return true;
  `);
  for (const n of alle) await schreibe(cdp, `Daily/${n.datum}.md`, n.text);
  await cdp.evaluate(`
    const p = ${P};
    Object.assign(p.data.settings, { language: "en", habits: ${JSON.stringify(DEFAULT_HABITS_EN)}, dailyFolder: "Daily", weeklyFolder: "", enableChat: false, enableLoot: true, enableLore: ${lore} });
    p.data.redeemedDrops = [];
    p.data.manualXpAdjustments = [];
    p.data.onboardingShown = true;
    await p.persist();
    p.syncChatUI();
    await new Promise((r) => setTimeout(r, 1200));
    return true;
  `);
  await schnappschuss(cdp, "vorher", 1);
  await cdp.evaluate(`${P}.openRedeemModal(); await new Promise((r) => setTimeout(r, 600)); return true;`);
  erwarte(await cdp.evaluate<boolean>(`
    const radio = document.querySelector("#kuro-loot-0");
    if (!radio) return false;
    radio.click();
    await new Promise((r) => setTimeout(r, 200));
    document.querySelector(".kuro-modal-footer .kuro-btn-primary").click();
    await new Promise((r) => setTimeout(r, 900));
    return ${P}.data.redeemedDrops.length === 1;
  `), "Belohnung ließ sich nicht über den Dialog einlösen");
  if (art === "nachher") {
    const text = notizen(tage(), DEFAULT_HABITS_EN.map((h) => h.key), new Date(), "nachher").at(-1) as { text: string };
    await schreibe(cdp, heutePfad(), text.text);
    await sleep(1500);
  }
  await schnappschuss(cdp, art, art === "nachher" ? 1 : 0);
}

/** Das Kuro-Panel als eigenes Blatt im Hauptbereich (wie in die Mitte gezogen), am Telefon der normale Tab. */
async function panel(cdp: Cdp): Promise<void> {
  await leer(cdp);
  await cdp.evaluate(`
    const blatt = app.workspace.getLeaf(false);
    await blatt.setViewState({ type: ${JSON.stringify(VIEW_TYPE)}, active: true });
    app.workspace.setActiveLeaf(blatt, { focus: true });
    await new Promise((r) => setTimeout(r, 900));
    return true;
  `);
}

async function notiz(cdp: Cdp, mode: "preview" | "source"): Promise<void> {
  await cdp.evaluate(`
    const f = app.vault.getAbstractFileByPath(${JSON.stringify(heutePfad())});
    const blatt = app.workspace.getLeaf(false);
    await blatt.openFile(f, { state: { mode: ${JSON.stringify(mode)}, source: ${mode === "source"} } });
    app.workspace.setActiveLeaf(blatt, { focus: true });
    await new Promise((r) => setTimeout(r, 900));
    document.activeElement?.blur?.();
    return true;
  `);
  await closeExtraLeaves(cdp);
}

/** Notiz links, Panel in der rechten Seitenleiste; die Notiz bleibt das aktive Blatt. */
async function mitLeiste(cdp: Cdp, mode: "preview" | "source"): Promise<void> {
  await leer(cdp);
  await notiz(cdp, mode);
  await cdp.evaluate(`
    const notizBlatt = app.workspace.activeLeaf;
    await ${P}.activateSidebar();
    app.workspace.rightSplit.expand();
    for (let i = 0; i < 4; i++) { app.workspace.rightSplit.setSize(${LEISTE}); await new Promise((r) => setTimeout(r, 350)); }
    app.workspace.setActiveLeaf(notizBlatt, { focus: true });
    document.activeElement?.blur?.();
    await new Promise((r) => setTimeout(r, 500));
    return true;
  `);
}

const bereichMitLeiste = (cdp: Cdp, breite: number, hoehe: number): Promise<Rect> => bereichSetzen(cdp, breite, hoehe, { umfang: "mit-leiste" });

async function dialog(cdp: Cdp, befehl: string): Promise<Lage> {
  await cdp.evaluate(`app.commands.executeCommandById(${JSON.stringify(`${PLUGIN_ID}:${befehl}`)}); await new Promise((r) => setTimeout(r, 900)); return true;`);
  return eine(cdp, DIALOG);
}

async function lootDialog(cdp: Cdp): Promise<Lage> {
  const d = await dialog(cdp, "redeem-loot");
  await drin(cdp, ".kuro-loot-option", d, 3);
  await drin(cdp, ".kuro-modal-footer .kuro-btn", d, 2);
  await textDa(cdp, ".kuro-loot-name", ["Two minutes away from screens", "Make your favourite tea", "Stretch your shoulders"]);
  await keinUeberlauf(cdp, DIALOG);
  return d;
}

async function adjustDialog(cdp: Cdp): Promise<Lage> {
  await dialog(cdp, "adjust-xp");
  // Wie von Hand ausgefüllt, nicht angewendet: der Spielstand bleibt.
  for (const [feld, wert] of [["input[type=number]", "15"], ["textarea", "Walked the dog"]] as const) {
    await cdp.evaluate(`document.querySelector(".kuro-form ${feld}").focus(); return true;`);
    await cdp.send("Input.insertText", { text: wert });
  }
  await cdp.evaluate(`document.activeElement?.blur?.(); return true;`);
  await sleep(400);
  const d = await eine(cdp, DIALOG);
  await drin(cdp, ".kuro-modal-footer .kuro-btn", d, 2);
  await keinUeberlauf(cdp, DIALOG);
  return d;
}

/**
 * Nur das Lore-Fragment: nach unten in den Leerraum verlängert, damit die Kachel gefüllt werden kann. Der Loot-Block ist dafür
 * ausgeschaltet (eine Einstellung des Plugins): mit ihm rückt das Fragment an die Unterkante des Fensters. Darüber steht die
 * Status-Box; der Ausschnitt beginnt in der Lücke darunter, denn im schmalen Blatt ist sie seitlich abgeschnitten.
 */
async function loreAusschnitt(cdp: Cdp): Promise<Rect> {
  await cdp.evaluate(`const p = ${P}; p.data.settings.enableLoot = false; await p.persist(); await p.refreshStatus(true); await new Promise((r) => setTimeout(r, 600)); return true;`);
  await cdp.evaluate(`document.querySelector(${JSON.stringify(LORE)})?.scrollIntoView({ block: "start" }); await new Promise((r) => setTimeout(r, 400)); return true;`);
  const l = await eine(cdp, LORE);
  await textDa(cdp, LORE, ["KURO FRAGMENT #03", "ROOTS"]);
  const rahmen = { x: l.x - 4, y: l.y - 4, width: l.width + 8, height: Math.max(l.height + 8, Math.ceil((l.width + 8) * 0.9)) };
  const hoehe = await cdp.evaluate<number>("return window.innerHeight;");
  erwarte(rahmen.y + rahmen.height <= hoehe + 1, `Lore-Ausschnitt reicht unter das Fenster (bis ${Math.round(rahmen.y + rahmen.height)} von ${hoehe})`);
  erwarte((await lagen(cdp, LOOT)).length === 0, "der Loot-Block steht noch im Blatt");
  for (const b of await lagen(cdp, BOX)) erwarte(b.y + b.height <= rahmen.y, "die Status-Box ragt in den Lore-Ausschnitt");
  erwarte(await cdp.evaluate<boolean>(`
    const c = document.querySelector(${JSON.stringify(LORE)});
    const r = c.getBoundingClientRect();
    return [r.top + 4, r.bottom - 4].every((y) => c.contains(document.elementFromPoint(r.left + r.width / 2, y)));
  `), "das Lore-Fragment ist teilweise verdeckt");
  return rahmen;
}

// --- Motive ------------------------------------------------------------------

const zeigerWeg = (cdp: Cdp): Promise<unknown> => cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1, buttons: 0 });

const motiv = (name: string, hauptstelle: string, run: (cdp: Cdp) => Promise<Rect>, mobil = false): Motiv<Cdp> => ({
  name, mobil, hauptstelle,
  async run(cdp) {
    await zeigerWeg(cdp);
    const box = await run(cdp);
    await zeigerWeg(cdp);
    await sleep(300);
    return box;
  },
});

const DESKTOP: Motiv<Cdp>[] = [
  motiv("ergebnis", BOX, async (cdp) => {
    await stand(cdp, "nachher");
    await panel(cdp);
    const rahmen = await bereichSetzen(cdp, 440, 760);
    await keinUeberlauf(cdp, BOX);
    await nichtGestaucht(cdp, BOX);
    await nichtGestaucht(cdp, LOOT);
    await drin(cdp, BOX, rahmen);
    await drin(cdp, LOOT, rahmen);
    await textDa(cdp, BOX, ["SHADOW LINK", "TOTAL-XP: 506", "10 DAYS", "1 SIGNAL(S)"]);
    return rahmen;
  }),
  motiv("notiz", ".workspace-leaf.mod-active .markdown-preview-view li.task-list-item", async (cdp) => {
    await stand(cdp, "vorher");
    await notiz(cdp, "preview");
    const rahmen = await bereichSetzen(cdp, 320, 300);
    await drin(cdp, ".workspace-leaf.mod-active .markdown-preview-view li.task-list-item", rahmen, 4);
    return rahmen;
  }),
  motiv("loot", ".kuro-loot-option-label", async (cdp) => {
    await stand(cdp, "nachher");
    await notiz(cdp, "preview");
    await bereichSetzen(cdp, 390, 520);
    return lootDialog(cdp);
  }),
  motiv("bedienung", ".workspace-leaf.mod-active .cm-line", async (cdp) => {
    await stand(cdp, "nachher");
    await mitLeiste(cdp, "source");
    // Hochkant, weil die Umgebung hinter der Vergrößerung hochformatig ist; 850 begrenzt je nach Bildschirm.
    const rahmen = await bereichMitLeiste(cdp, 700, 850).catch(() => bereichMitLeiste(cdp, 700, 800));
    await textDa(cdp, ".workspace-leaf.mod-active .cm-line", ["water: true", "move: true", "- [x] Water the plants"]);
    await drin(cdp, ".workspace-leaf.mod-active .cm-line", rahmen, 8);
    await keinUeberlauf(cdp, BOX);
    await nichtGestaucht(cdp, BOX);
    await drin(cdp, BOX, rahmen);
    return rahmen;
  }),
  motiv("lore", `${LORE} .callout-content p`, async (cdp) => {
    await stand(cdp, "nachher", true);
    await panel(cdp);
    // 200 statt 220: der Fließtext bricht früher um, damit er ganz in eine Store-Kachel passt.
    await bereichSetzen(cdp, 200, 760);
    return loreAusschnitt(cdp);
  }),
  motiv("adjust", ".kuro-form-row label", async (cdp) => {
    await stand(cdp, "nachher");
    await notiz(cdp, "preview");
    await bereichSetzen(cdp, 240, 520);
    return adjustDialog(cdp);
  }),
  motiv("statusleiste", ".kuro-status-bar-item", async (cdp) => {
    await stand(cdp, "nachher");
    await leer(cdp);
    await cdp.evaluate(`document.getElementById("listing-ohne-rand")?.remove(); await new Promise((r) => setTimeout(r, 500)); return true;`);
    const e = await eine(cdp, ".kuro-status-bar-item");
    await textDa(cdp, ".kuro-status-bar-item", ["Lvl 3 · 506 XP"]);
    const fenster = await cdp.evaluate<{ w: number; h: number }>("return { w: window.innerWidth, h: window.innerHeight };");
    const breite = Math.ceil(e.width) + 16;
    const hoehe = Math.ceil(breite * 0.9);
    const unten = Math.min(fenster.h, e.y + e.height + 8);
    return { x: Math.min(fenster.w - breite, e.x - 8), y: unten - hoehe, width: breite, height: hoehe };
  }),
];

const MOBIL: Motiv<Cdp>[] = [
  motiv("ergebnis-mobil", BOX, async (cdp) => {
    await stand(cdp, "nachher");
    await panel(cdp);
    await keinUeberlauf(cdp, BOX);
    await nichtGestaucht(cdp, BOX);
    await drin(cdp, BOX, TELEFON);
    await textDa(cdp, BOX, ["SHADOW LINK", "TOTAL-XP: 506", "10 DAYS"]);
    return TELEFON;
  }, true),
  motiv("notiz-mobil", ".workspace-leaf.mod-active .markdown-preview-view li.task-list-item", async (cdp) => {
    await stand(cdp, "vorher");
    await notiz(cdp, "preview");
    await drin(cdp, ".workspace-leaf.mod-active .markdown-preview-view li.task-list-item", TELEFON, 4);
    return TELEFON;
  }, true),
  motiv("loot-mobil", ".kuro-loot-option-label", async (cdp) => {
    await stand(cdp, "nachher");
    await notiz(cdp, "preview");
    await lootDialog(cdp);
    return TELEFON;
  }, true),
  motiv("bedienung-mobil", ".workspace-leaf.mod-active .cm-line", async (cdp) => {
    await stand(cdp, "nachher");
    await notiz(cdp, "source");
    await textDa(cdp, ".workspace-leaf.mod-active .cm-line", ["water: true", "- [x] Water the plants"]);
    await drin(cdp, ".workspace-leaf.mod-active .cm-line", TELEFON, 8);
    return TELEFON;
  }, true),
  motiv("lore-mobil", `${LORE} .callout-content p`, async (cdp) => {
    await stand(cdp, "nachher", true);
    await panel(cdp);
    return loreAusschnitt(cdp);
  }, true),
  motiv("adjust-mobil", ".kuro-form-row label", async (cdp) => {
    await stand(cdp, "nachher");
    await notiz(cdp, "preview");
    await adjustDialog(cdp);
    return TELEFON;
  }, true),
];

// --- Sequenz -----------------------------------------------------------------

/**
 * Haken in der Notiz → Level-Aufstieg im Panel. Ohne Einlöse-Dialog: er steht in der Fenstermitte. In einem Fenster, das niedrig genug
 * ist, ihn in den Ausschnitt zu holen (höchstens rund 310 CSS-Pixel hoch), staucht die Ansicht die Status-Box. Deshalb ist das Fenster
 * hoch, und der Ausschnitt ist nur dessen oberer Teil. Den Dialog zeigt Bild 2.
 */
async function sequenz(cdp: Cdp, herkunft: Herkunft): Promise<string> {
  await stand(cdp, "vorher");
  await mitLeiste(cdp, "preview");
  const schriftPx = await schriftAn(cdp, BOX);
  // clipwerk: Fenster höchstens 1728 × 688, die Box braucht dort 26 px.
  const breite = Math.min(830, Math.floor((1728 * schriftPx) / 26));
  const maxHoehe = Math.floor((688 * schriftPx) / 26);
  const inhalt = await bereichMitLeiste(cdp, breite, 760).catch(() => bereichMitLeiste(cdp, breite, 700));
  const box = await eine(cdp, BOX);
  const zeile = await cdp.evaluate<number>(`return parseFloat(getComputedStyle(document.querySelector(${JSON.stringify(BOX)})).lineHeight);`);
  erwarte(zeile > 0, "Zeilenhöhe der Box nicht messbar");
  // Nachher steht eine Zeile mehr in der Box; 8 px darunter liegt die Mitte der Lücke (16 px) vor dem Loot-Block.
  const hoehe = Math.round(box.y + box.height + zeile - inhalt.y) + 8;
  erwarte(hoehe <= maxHoehe, `Sequenz: Box braucht ${hoehe} CSS-Pixel Höhe, höchstens ${maxHoehe} bei ${schriftPx} px Schrift`);
  const rahmen: Rect = { x: inhalt.x, y: inhalt.y, width: inhalt.width, height: hoehe };
  await keinUeberlauf(cdp, BOX);
  await nichtGestaucht(cdp, BOX);
  await drin(cdp, BOX, rahmen);
  await drin(cdp, HAKEN, rahmen, 4);
  await zeigerWeg(cdp);
  await sleep(500);

  const klicks: { key: string; x: number; y: number }[] = [];
  const stellen: { key: string; stelle: number[] }[] = [];
  const messung: { wartezeit_ms?: number } = {};
  const merke = (key: string, r: Rect): void => {
    stellen.push({ key, stelle: [r.x - rahmen.x, r.y - rahmen.y, r.width, r.height].map((n) => Math.round(n * DICHTE)) });
  };
  const offene = (await lagen(cdp, HAKEN))[1];
  erwarte(offene, "offene Checkbox fehlt");
  erwarte(liegtIn(offene, rahmen), "die offene Checkbox liegt außerhalb des Ausschnitts");
  merke("haken", offene);
  const schritte: Schritt[] = [{
    key: "Haken", kind: "key", target: "Checkbox", halt: 0.6,
    aktion: async () => {
      const start = Date.now();
      const p = { x: offene.x + offene.width / 2, y: offene.y + offene.height / 2 };
      klicks.push({ key: "haken", x: Number(((p.x - rahmen.x) / rahmen.width).toFixed(4)), y: Number(((p.y - rahmen.y) / rahmen.height).toFixed(4)) });
      const m = { x: p.x, y: p.y, button: "left", clickCount: 1 };
      await cdp.send("Input.dispatchMouseEvent", { ...m, type: "mouseMoved", button: "none" });
      await cdp.send("Input.dispatchMouseEvent", { ...m, type: "mousePressed" });
      await cdp.send("Input.dispatchMouseEvent", { ...m, type: "mouseReleased" });
      erwarte(await pollUntil<boolean>(cdp, `return Boolean(document.querySelector(${JSON.stringify(BOX)})?.textContent.includes("TOTAL-XP: 506"));`, 10_000, 100), "Haken ohne Wirkung im Panel");
      messung.wartezeit_ms = Date.now() - start;
      await zeigerWeg(cdp);
      await sleep(600);
      await schnappschuss(cdp, "nachher", 1);
      await drin(cdp, BOX, rahmen);
      await nichtGestaucht(cdp, BOX);
      await textDa(cdp, BOX, ["SHADOW LINK", "10 DAYS", "1 SIGNAL(S)"]);
      const loot = await eine(cdp, LOOT);
      erwarte(loot.y >= rahmen.y + rahmen.height, `der Loot-Block ragt in den Ausschnitt (beginnt bei ${Math.round(loot.y)}, Unterkante ${Math.round(rahmen.y + rahmen.height)})`);
      merke("box", await eine(cdp, BOX));
    },
  }];
  const dpr = await cdp.evaluate<number>("return window.devicePixelRatio;");
  const herk: Record<string, unknown> = { ...herkunft, license: "AGPL-3.0-or-later", theme: "Standard dunkel (Obsidian)", zoom: 1, inhalt: `erfundene Tagesnotizen (${TAGE})`, klicks, stellen };
  const ergebnis = await aufnehmen(cdp, SEQUENZ, schritte, { outDir: join(OUT_DIR, SEQUENZ), modus: "schritt", clip: rahmen, scale: DICHTE / dpr, anschlag: 0.1, vorhalt: 0.8, herkunft: herk });
  const schrift = await sequenzSchrift(cdp, BOX, ergebnis.pixel_je_css);
  erwarte(Math.abs(schrift.dichte - DICHTE) < 0.05, `Sequenz: Dichte ${schrift.dichte} statt ${DICHTE}`);
  herk.wartezeit_ms = messung.wartezeit_ms;
  return ergebnisSchreiben(join(OUT_DIR, SEQUENZ), { ...ergebnis, ...schrift });
}

// --- Lauf --------------------------------------------------------------------

async function main(): Promise<void> {
  const namen = [...DESKTOP.map((m) => m.name), SEQUENZ, ...MOBIL.map((m) => m.name)];
  if (argv.includes("--list")) { console.log(namen.join("\n")); return; }
  const port = Number(flag("--port"));
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("--port <1024-65535> ist Pflicht (Port der eigenen Zweitinstanz), es gibt keinen Standardport.");
  const nur = flag("--only")?.split(",");
  const unbekannt = (nur ?? []).filter((n) => !namen.includes(n));
  if (unbekannt.length > 0) throw new Error(`Unbekanntes Motiv ${unbekannt.join(", ")}; bekannt: ${namen.join(", ")}`);
  const dran = namen.filter((n) => !nur || nur.includes(n));
  // Ein liegengebliebenes Bild eines früheren Laufs sähe nach Erfolg aus.
  for (const n of dran) for (const f of [`${n}.png`, `${n}.json`, ...(n === SEQUENZ ? [n] : [])]) rmSync(join(cwd(), OUT_DIR, f), { recursive: true, force: true });

  const vault = stagingVaultDir(REPO_NAME);
  const pluginDatei = (name: string): string => join(vault, ".obsidian", "plugins", PLUGIN_ID, name);
  const build = buildHerkunft(pluginDatei("main.js"), join(cwd(), "main.js"));
  erwarte(build.art === "deployt", `Der Vault trägt nicht den gebauten Stand (${build.art}): npm run build && npm run shots -- --setup`);

  const haenge = async (): Promise<Cdp> => {
    const c = await attachTo("workspace", port, REPO_NAME);
    if (!c) throw new Error(`Kein Obsidian-Fenster mit dem Vault "${REPO_NAME}" auf Port ${port}.`);
    await requireVisible(c);
    console.log(`Instanz: ${(await bereiteInstanzVor(c, { pluginIds: [PLUGIN_ID], nurVault: REPO_NAME, sprache: "en" })).hinweis}`);
    return c;
  };
  let cdp = await haenge();
  let fehler = 0;
  let mobil = false;
  try {
    erwarte(await cdp.evaluate<string>("return app.vault.adapter.basePath;") === vault, `Die Instanz auf Port ${port} hat nicht den Staging-Vault geöffnet`);
    const herkunft = await herkunftAus(cdp, cwd(), PLUGIN_ID);

    // Stand des Vaults merken: am Ende steht er wieder so da.
    const daten = existsSync(pluginDatei("data.json")) ? readFileSync(pluginDatei("data.json")) : null;
    const dailyDir = join(vault, "Daily");
    const dailies = existsSync(dailyDir) ? readdirSync(dailyDir).map((n) => [n, readFileSync(join(dailyDir, n), "utf-8")] as const) : [];
    const konfig = await cdp.evaluate<unknown[]>(`return ${JSON.stringify(KONFIG)}.map((k) => app.vault.getConfig(k) ?? null);`);
    const bereit = async (): Promise<void> => {
      await closeExtraLeaves(cdp).catch(() => undefined);
      await cdp.evaluate(`
        for (const [k, v] of [["showRibbon", false], ["readableLineLength", false], ["showInlineTitle", false], ["propertiesInDocument", "hidden"], ["livePreview", true]]) app.vault.setConfig(k, v);
        return true;
      `);
      await dunkelBereit(cdp, { zoom: 1 });
    };
    try {
      await bereit();
      for (const name of dran) {
        try {
          if (name === SEQUENZ) {
            console.log(`  ✓ ${await sequenz(cdp, herkunft)}`);
            continue;
          }
          const m = [...DESKTOP, ...MOBIL].find((x) => x.name === name) as Motiv<Cdp>;
          if (m.mobil && !mobil) {
            await leer(cdp);
            mobil = true;
            cdp = await mobilEin(cdp, haenge, { dichte: DICHTE, breite: TELEFON.width, hoehe: TELEFON.height });
            await bereit();
          }
          try {
            console.log(`  ✓ ${await nimmMotiv(cdp, m, { outDir: OUT_DIR, dichte: DICHTE, herkunft })}`);
          } finally {
            // Das Motiv der Statusleiste hat die Ausblendung entfernt; ohne sie schwebt die Leiste über der Seitenleiste.
            if (name === "statusleiste") await dunkelBereit(cdp, { zoom: 1 });
          }
        } catch (e) {
          fehler++;
          console.log(`  ✗ ${name}: ${(e as Error).message}`);
          await diagnose(cdp, name, (e as Error).message).catch((d: Error) => console.log(`      · Diagnose scheitert: ${d.message}`));
        }
      }
    } finally {
      if (mobil) { await mobilAus(cdp); mobil = false; cdp = await haenge(); }
      await leer(cdp);
      await cdp.evaluate(`
        const ordner = app.vault.getAbstractFileByPath("Daily");
        for (const f of [...(ordner?.children ?? [])]) await app.vault.delete(f);
        return true;
      `);
      for (const [n, text] of dailies) await schreibe(cdp, `Daily/${n}`, text);
      // Erst nach dem letzten Speichern des Plugins zurücklegen, sonst überschreibt es die Datei.
      await sleep(1500);
      await cdp.evaluate(`await app.plugins.disablePlugin(${JSON.stringify(PLUGIN_ID)}); return true;`);
      if (daten) writeFileSync(pluginDatei("data.json"), daten);
      else rmSync(pluginDatei("data.json"), { force: true });
      await cdp.evaluate(`
        const werte = ${JSON.stringify(konfig)};
        ${JSON.stringify(KONFIG)}.forEach((k, i) => app.vault.setConfig(k, werte[i] ?? undefined));
        app.updateTheme();
        await app.plugins.enablePlugin(${JSON.stringify(PLUGIN_ID)});
        return true;
      `);
    }
  } finally {
    cdp.close();
  }
  if (fehler > 0) throw new Error(`${fehler} Motiv(e) offen`);
  console.log("\nJetzt die Bilder ANSEHEN.");
}

main().then(() => exit(0), (e: Error) => { console.error(e.message); exit(1); });
