/**
 * README-Bebilderung — nimmt die Bilder aus `docs/images/README.md` (dem Aufnahme-Vertrag)
 * gegen ein **laufendes** Obsidian auf.
 *
 * Die Brücke, die Aufnahme-Primitive und der Vault-Bau kommen zentral aus
 * `../../tools/obsidian-cdp/`; im Repo liegt nur das Rezept — welches Bild was zeigt — und
 * das Fixture unter `docs/images/fixture/`.
 *
 * ## Ablauf (Zweitinstanz, eigenes Profil, eigener Port — die reguläre Instanz wird nie angefasst)
 *
 * Der Port ist PFLICHT (`--port <n>` oder `SHOTS_PORT`, Wert dieses Rezepts: 9401); es gibt keinen
 * Standardport, damit ein vergessener Port nicht die reguläre Instanz (9222) trifft.
 *
 * ```bash
 * echo "$STAGING_VAULTS_DIR"                          # muss gesetzt sein (~/.zshenv)
 * npm run build
 * npm run shots -- --setup                            # baut den Aufnahme-Vault aus dem Fixture
 * UD=/tmp/obs-test-kuro-gamification; mkdir -p "$UD"
 * lsof -nP -iTCP:9401 -sTCP:LISTEN && echo "Port belegt — anderen nehmen"
 * pgrep -f "user-data-dir=$UD" && echo "Profil belegt — $UD-w19 nehmen"
 * cp ~/Library/Application\ Support/obsidian/obsidian-<version>.asar "$UD"/
 * node -e 'const p=process.env.STAGING_VAULTS_DIR+"/kuro-gamification";require("fs").writeFileSync(process.argv[1]+"/obsidian.json",JSON.stringify({vaults:{kuro15abc:{path:p,ts:Date.now(),open:true}},language:"en"}))' "$UD"
 * /Applications/Obsidian.app/Contents/MacOS/Obsidian --user-data-dir="$UD" --remote-debugging-port=9401 &
 * #   … beim ersten Mal dem Vault-Autor vertrauen; PID merken (beendet wird nur sie), Lock je Port:
 * python3 ~/.claude/hooks/obsidian-cdp-lock.py acquire --label kuro-gamification --intent "Bilder" --exclusive focus --port 9401 --ttl 600
 * npm run shots -- --port 9401                        # alle Bilder
 * npm run shots -- --port 9401 --only chat.png        # eines
 * ```
 *
 * ## Zwei Festlegungen, die im Vertrag begründet stehen
 *
 * 1. **Der Spielstand wird nicht gesetzt.** Level, XP und Streak rechnet Kuro aus den
 *    Daily Notes des Fixtures — `make-dailies.mjs` erzeugt sie relativ zu HEUTE, damit
 *    das Bild nicht den Aufnahmetag dokumentiert. Was im Panel steht, hat das Plugin
 *    ausgerechnet.
 * 2. **Der Chat-Verlauf wird gesetzt, der Rest nicht.** Ein Modell liefert bei jedem Lauf
 *    anderen Text; zwei Aufnahmen sollen dasselbe Bild ergeben. Gesetzt sind nur die
 *    Nachrichten (`setChatHistory` des Plugins, danach `syncChatUI()`) — gerendert wird über das
 *    echte Chat-Fenster des Kits, und Modellzeile, Kontext-Ausklapper und Layout sind damit echt.
 *    Die Modellzeile fragt einen LLM-Stub mit zwei Namen, nie einen echten Server.
 *
 * Typen: `tsconfig.scripts.json` (im `gate` über `npm run typecheck:scripts`).
 */

import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { cwd, env, exit, argv as processArgv } from 'node:process';

import {
  type Cdp,
  attachTo,
  bereiteInstanzVor,
  closeExtraLeaves,
  openExisting,
  pollUntil,
  reopenNote,
  schliesseDialog,
  schliesseEinstellungen,
  setAppConfig,
} from '../../../tools/obsidian-cdp/cdp.js';
import { type Rect, boxOf, capture, setWindowSize, withMetrics, writeShot } from '../../../tools/obsidian-cdp/shot.js';
import { buildVault, requireEigenerBuild, stagingVaultDir } from '../../../tools/obsidian-cdp/vault.js';
import { startLlmStub } from '../../../tools/obsidian-cdp/llm-stub.js';
import { DEFAULT_HABITS_EN } from '../src/vendor/kit-app/kuro-gamification/core/data/default-habits';

const REPO_NAME = 'kuro-gamification';
const PLUGIN_ID = 'kuro-gamification';
const VIEW_TYPE = 'kuro-status-view';
const OUT_DIR = 'docs/images';
const CAPTURE_WIDTH = 1200;
const THUMB_WIDTH = 380;
/** Feste Fenstergröße: zwei Läufe auf verschiedenen Displays sollen dieselben Bilder ergeben. */
const FENSTER = { breite: 1440, hoehe: 900 };
/** Breite der rechten Seitenleiste in CSS-Pixeln — fest, damit die ASCII-Box nicht umbricht. */
const SIDEBAR_BREITE = 420;

const argv = processArgv.slice(2);
const flag = (name: string): string | undefined => {
  const i = argv.indexOf(name);
  return i === -1 ? undefined : argv[i + 1];
};

const VIEW_EL = `document.querySelector(".workspace-leaf-content[data-type='${VIEW_TYPE}']")`;

interface Shot {
  name: string;
  /** Klasse nach dem Bild-Standard — steuert, ob ein Vorschaubild entsteht. */
  klasse: 'hero' | 'feature' | 'detail';
  /** Stellt den Zustand her und liefert den Ausschnitt (null = nicht aufnehmbar). */
  run(cdp: Cdp): Promise<Rect | null>;
}

/* ------------------------------------------------------------------ Helfer */



/** Die rechte Seitenleiste aufklappen, auf die Zielbreite bringen und die ERREICHTE
 *  Breite zurückgeben.
 *
 *  Nachprüfen statt nur warten: `setSize` wirkt asynchron und im ersten Aufruf direkt nach
 *  dem Aufklappen gar nicht. Beim ersten Lauf blieb die Leiste bei ~300 px, und die
 *  ASCII-Box war im Hero-Bild rechts abgeschnitten — ein Ruhe-Kriterium hätte das nicht
 *  gefangen, denn der falsche Wert war sofort stabil. */
async function breiteSicherstellen(cdp: Cdp, versuche = 6): Promise<number> {
  let breite = 0;
  for (let i = 0; i < versuche; i++) {
    breite = await cdp.evaluate<number>(`
      const rechts = app.workspace.rightSplit;
      if (rechts) { rechts.expand?.(); rechts.setSize?.(${SIDEBAR_BREITE}); }
      await new Promise((r) => setTimeout(r, 350));
      const el = document.querySelector(".workspace-leaf-content[data-type='${VIEW_TYPE}']");
      return el ? Math.round(el.getBoundingClientRect().width) : 0;
    `);
    if (Math.abs(breite - SIDEBAR_BREITE) <= 20) return breite;
  }
  return breite;
}

/** Kuros Oberfläche auf Englisch stellen.
 *
 *  Bewusst NICHT Obsidians App-Sprache (`localStorage["language"]`): die gilt app-weit
 *  für jeden Vault, verlangt einen Neustart und bliebe nach der Aufnahme im Arbeits-Vault
 *  des Maintainers stehen. Alle Ausschnitte hier zeigen Kuros eigenes DOM; Obsidians
 *  Rahmen ist in keinem davon lesbar. Der Settings-Ausschnitt endet deshalb am
 *  Tab-Inhalt, nicht am Fenster. */
async function spracheEnglisch(cdp: Cdp): Promise<void> {
  // Die Starter-Habits werden beim ersten Start aus OBSIDIANS UI-Sprache geseedet, nicht
  // aus Kuros `language`. Auf einer deutschen Obsidian-Installation standen deshalb im
  // ersten Aufnahme-Lauf deutsche Habit-Labels in einem sonst englischen Einstellungs-Bild
  // (gemessen 2026-08-17). Sie werden hier mitgezogen — aus der echten Tabelle importiert,
  // damit das Rezept nicht gegen kopierte Zeichenketten läuft.
  await cdp.evaluate(`
    const p = app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}];
    p.data.settings.language = "en";
    p.data.settings.habits = ${JSON.stringify(DEFAULT_HABITS_EN)};
    // Ein frischer Aufnahme-Vault (\`--setup\` ersetzt die Plugin-Daten) öffnet beim Start das
    // Willkommens-Fenster und verdeckt jedes Bild — als gesehen markieren und schließen.
    p.data.onboardingShown = true;
    await p.persist();
    return true;
  `);
  // Der Schließen-Knopf heißt je nach Obsidian-Version `.modal-close-button` (1.12) oder `.modal-header-button` (1.14):
  // `schliesseDialog` kennt beide und meldet, was es gefunden hat.
  await schliesseDialog(cdp);
}

/** Die Kuro-Seitenleiste öffnen und auf einen frisch gerechneten Stand bringen. */
async function sidebarBereit(cdp: Cdp): Promise<boolean> {
  await cdp.evaluate(`
    const p = app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}];
    for (const leaf of app.workspace.getLeavesOfType(${JSON.stringify(VIEW_TYPE)})) leaf.detach();
    await new Promise((r) => setTimeout(r, 200));
    await p.activateSidebar();
    // Aufklappen und feste Breite: der Aufnahme-Vault startet ohne workspace.json, und
    // ohne Backlinks/Outline ist die rechte Seitenleiste dort EINGEKLAPPT. Der erste Lauf
    // lieferte ein Hero-Bild ganz ohne das Panel — der Lauf meldete Erfolg, das Motiv war
    // verfehlt. Die Breite ist gesetzt, damit die ASCII-Box nicht umbricht.
    const rechts = app.workspace.rightSplit;
    if (rechts) {
      rechts.expand?.();
      rechts.setSize?.(${SIDEBAR_BREITE});
    }
    await p.refreshStatus(true);
    await new Promise((r) => setTimeout(r, 800));
    return true;
  `);
  // Die erreichte Breite NACHPRÜFEN, nicht nur auf Ruhe warten: `setSize` wirkt
  // asynchron und im ersten Aufruf nach dem Aufklappen gar nicht — beim ersten Lauf blieb
  // die Leiste bei ~300 px, und die ASCII-Box war im Hero-Bild rechts abgeschnitten. Ein
  // Ruhe-Kriterium allein hätte das nicht gefangen: der falsche Wert war sofort stabil.
  const breite = await breiteSicherstellen(cdp);
  if (breite < SIDEBAR_BREITE - 20) {
    console.log(`      · Seitenleiste blieb bei ${breite}px statt ${SIDEBAR_BREITE}px — Box kann umbrechen`);
  }
  // Auf den INHALT warten, nicht auf die Ansicht: die Leaf steht sofort, die ASCII-Box
  // erst nach dem Vault-Durchlauf. Ein Bild dazwischen zeigt einen leeren Kasten.
  const da = await pollUntil<boolean>(
    cdp,
    `const pre = ${VIEW_EL}?.querySelector(".kuro-status");
     return Boolean(pre && pre.textContent.trim().length > 40);`,
    20_000,
    400,
  );
  if (!da) console.log('      · Statuspanel blieb leer — rechnet Kuro über die Daily Notes?');
  return Boolean(da);
}

/** Ausschnitt auf die Seitenleiste, an der Fensterkante gekappt.
 *
 *  Zwei Quellen, ein Ausschnitt: der Blatt-Container liefert die richtige Breite (seine
 *  Kante liegt außen), die Fensterhöhe die richtige Untergrenze. Und Obsidians
 *  Statusleiste schwebt über der rechten Sidebar — sie gehört dem Wirt, nicht dem
 *  Plugin, und wird für die Aufnahme ausgeblendet. */
async function sidebarBox(cdp: Cdp): Promise<Rect | null> {
  await cdp.evaluate(`
    if (!document.getElementById("kuro-shot-style")) {
      const s = document.createElement("style");
      s.id = "kuro-shot-style";
      s.textContent = ".status-bar { display: none !important; }";
      document.head.appendChild(s);
    }
    await new Promise((r) => setTimeout(r, 200));
    return true;
  `);
  return boxOf(cdp, `.workspace-leaf-content[data-type='${VIEW_TYPE}']`, 0);
}

/* ------------------------------------------------------------------- Shots */

const SHOTS: Shot[] = [
  {
    // Das Motiv, das das Plugin erklärt: links eine gewöhnliche Notiz, rechts das Panel.
    // Ein Ausschnitt nur auf die Seitenleiste wäre hochformatig (die `feature`-Klasse
    // erlaubt H/B ≤ 1.6) und ließe offen, wo das Ding überhaupt sitzt.
    name: 'hero.png',
    klasse: 'feature',
    async run(cdp) {
      // Chat ist off-by-default: das Hero zeigt die Seitenleiste ohne Tab-Leiste, und das Rezept
      // setzt das ausdrücklich, statt am Zustand des Vorlaufs zu hängen.
      await cdp.evaluate(`
        const p = app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}];
        p.data.settings.enableChat = false;
        await p.persist();
        p.syncChatUI();
        await new Promise((r) => setTimeout(r, 500));
        return true;
      `);
      await setAppConfig(cdp, 'livePreview', true);
      if (!(await openExisting(cdp, 'Projects/Acme site relaunch.md', 'preview'))) return null;
      await closeExtraLeaves(cdp);
      if (!(await sidebarBereit(cdp))) return null;
      await sidebarBox(cdp);
      // Ganzes Fenster ohne Clip: `.app-container` schließt die Titelleiste aus und
      // liefert am Rand einen Streifen Wirt-Hintergrund.
      return null2rect(await boxOf(cdp, '.app-container'));
    },
  },
  {
    // Der Companion-Chat. Gesetzter Verlauf (s. Kopfkommentar), echtes Rendering.
    name: 'chat.png',
    klasse: 'feature',
    async run(cdp) {
      // Dieselbe Notiz wie im Hero links: ohne sie stünde ein leerer „New tab“ im Bild, und `--only` ergäbe ein anderes Bild als der Sammellauf.
      if (!(await openExisting(cdp, 'Projects/Acme site relaunch.md', 'preview'))) return null;
      await closeExtraLeaves(cdp);
      // Die Modellzeile fragt die Modelle des Endpunkts: ein Stub mit zwei Namen, damit das Bild nicht von einem lokalen Server abhängt.
      const stub = await startLlmStub({ models: ['kuro-demo', 'kuro-demo-small'] });
      try {
        await cdp.evaluate(`
          const p = app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}];
          p.data.settings.enableChat = true;
          p.data.settings.chatEndpoints = [{ url: ${JSON.stringify(stub.url)}, model: "kuro-demo" }];
          p.data.settings.chatChoice = {};
          p.data.settings.kuroNotes = ["No streak reminders, please.", "Mornings are for deep work."];
          p.llm.invalidate();
          await p.persist();
          return true;
        `);
        if (!(await sidebarBereit(cdp))) return null;
        const zeilen = [
          { kind: 'user', text: 'I have three things left today and no idea where to start.' },
          { kind: 'assistant', text: "Then don't pick the biggest one. Take the one you could finish in ten minutes. Which of the three is the smallest?" },
          { kind: 'user', text: 'Booking the venue, probably.' },
          { kind: 'assistant', text: 'Start there. The other two are still there afterwards, and you will have moved.' },
          { kind: 'user', text: 'Done. Booked it.' },
          { kind: 'assistant', text: 'Good. That is one of three, and it was the one you were avoiding. The landing page copy is next: write the first sentence.' },
          { kind: 'user', text: 'Okay, first sentence only.' },
          { kind: 'assistant', text: 'First sentence only. I will be here when you are back.' },
        ].map((z, i) => (z.kind === 'user' ? { ...z, id: i + 1 } : { ...z, id: i + 1, reasoning: '', state: 'done' }));
        await cdp.evaluate(`
          const p = app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}];
          p.setChatHistory({ entries: ${JSON.stringify(zeilen)}, nextId: ${zeilen.length + 1} });
          p.syncChatUI();
          await new Promise((r) => setTimeout(r, 900));
          const view = ${VIEW_EL};
          const tabs = view ? [...view.querySelectorAll(".okit-hub-tab")] : [];
          if (tabs[1]) tabs[1].click();
          await new Promise((r) => setTimeout(r, 500));
          return true;
        `);
        const da = await pollUntil<boolean>(
          cdp,
          `const v = ${VIEW_EL};
           const log = v?.querySelector(".okit-chat-log");
           const sel = v?.querySelector(".okit-model-bar-select");
           return Boolean(log && log.textContent.length > 80 && sel && sel.options.length >= 3);`,
          8000,
        );
        if (!da) return null;
        // Das Gespräch beginnt an einer Nachrichtengrenze: ein angeschnittener Name am oberen Rand sähe im Store-Bild wie ein Fehler aus (Master, Welle 27).
        // Die Texte oben sind so gekürzt, dass der Verlauf in den Ausschnitt passt; läuft er über (Schrift, Breite, ein Kit-Update), gibt es kein Bild statt eines
        // angeschnittenen.
        const passt = await cdp.evaluate<{ ueberlauf: number }>(`
          const log = ${VIEW_EL}?.querySelector(".okit-chat-log");
          return { ueberlauf: log ? log.scrollHeight - log.clientHeight : 9999 };
        `);
        if (passt.ueberlauf > 1) return null;
        // Das ganze Fenster, nicht nur die Leiste: der Ausschnitt allein kam auf H/B 2.7 und sprengte die `feature`-Grenze von 1.6 — und ein
        // hochkantiger Streifen lässt offen, wo der Chat im Fenster sitzt. Die Notiz daneben erklärt das Plugin besser.
        await sidebarBox(cdp);
        return await boxOf(cdp, '.app-container');
      } finally {
        await stub.stop().catch(() => undefined);
      }
    },
  },
  {
    // Der Loot-Dialog. Die Auswahl ist deterministisch (LootEngine seedet aus dem Tag),
    // zwei Läufe am selben Tag zeigen also dasselbe.
    name: 'loot-redeem.png',
    klasse: 'feature',
    async run(cdp) {
      if (!(await sidebarBereit(cdp))) return null;
      await cdp.evaluate(`
        for (const el of document.querySelectorAll(".modal-container")) el.remove();
        app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}].openRedeemModal();
        await new Promise((r) => setTimeout(r, 700));
        return true;
      `);
      const da = await pollUntil<boolean>(
        cdp,
        `const m = document.querySelector(".modal-container .modal");
         return Boolean(m && m.getBoundingClientRect().width > 100);`,
        8000,
      );
      if (!da) return null;
      return boxOf(cdp, '.modal-container .modal', 0);
    },
  },
  {
    // Der `kuro-status`-Codeblock, wie er in einer gewöhnlichen Notiz rendert — das
    // zweite Gesicht des Plugins neben der Seitenleiste.
    name: 'status-block.png',
    klasse: 'feature',
    async run(cdp) {
      await cdp.evaluate(`
        for (const el of document.querySelectorAll(".modal-container")) el.remove();
        return true;
      `);
      await setAppConfig(cdp, 'livePreview', true);
      // Zur Laufzeit, nicht per Fixture-Datei: ein laufendes Obsidian hält seine
      // Konfiguration im Speicher und schreibt sie zurück. Ohne das stand Obsidians
      // Properties-Zeile („Eigenschaft hinzufügen") deutsch im sonst englischen Bild.
      await setAppConfig(cdp, 'propertiesInDocument', 'hidden');
      // NEU öffnen, nicht nur öffnen: steht Welcome.md vom vorigen Lauf noch als aktive
      // Datei, tut `openExisting` nichts — der Block bleibt dann als 0×0-Element im DOM
      // stehen und der Lauf meldet „Zustand kam nicht zustande". Gemessen 2026-08-17:
      // mit `--only` ging der Shot durch, im Sammellauf reproduzierbar nicht.
      if (!(await openExisting(cdp, 'Welcome.md', 'preview'))) return null;
      await reopenNote(cdp, 'Welcome.md', 'preview');
      await closeExtraLeaves(cdp);
      // Die Lesemodus-Ansicht ERZWUNGEN neu rendern. Obsidian hält sie im Cache: im
      // Sammellauf lag der einzige gerenderte Kuro-Block danach in der unsichtbaren
      // CodeMirror-Quelltextansicht (0×0), die sichtbare Preview trug gar keinen — der
      // Lauf meldete "Zustand kam nicht zustande", während er mit --only durchlief.
      // Weder erneutes Öffnen noch reopenNote lösen das; previewMode.rerender(true) tut es.
      await cdp.evaluate(`
        await app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}].refreshStatus(true);
        const leaf = app.workspace.getMostRecentLeaf(app.workspace.rootSplit);
        leaf?.view?.previewMode?.rerender?.(true);
        await new Promise((r) => setTimeout(r, 900));
        return true;
      `);
      // Live Preview rendert einen Codeblock in `.cm-preview-code-block`, NICHT in
      // `.markdown-preview-view` — der erste Lauf wartete deshalb im leeren Container und
      // meldete „Zustand kam nicht zustande", während der Block daneben fertig stand.
      const da = await pollUntil<boolean>(
        cdp,
        `const treffer = [...document.querySelectorAll(".block-language-kuro-status pre.kuro-status")]
           .filter((e) => e.getBoundingClientRect().width > 1);
         return treffer.length > 0 && treffer[0].textContent.trim().length > 40;`,
        15_000,
        400,
      );
      if (!da) {
        // Bei Fehlschlag den Zustand nennen, nicht nur „kam nicht zustande": diese Zeile
        // ersetzt das Raten. Sie steht hier, weil genau dieser Shot im Sammellauf anders
        // ausgeht als mit `--only` — und die Ursache am Zustand hängt, den seine
        // Vorgänger hinterlassen.
        const zustand = await cdp.evaluate<string>(`
          const alle = document.querySelectorAll(".block-language-kuro-status pre.kuro-status");
          const sicht = [...alle].filter((e) => e.getBoundingClientRect().width > 1);
          return JSON.stringify({
            datei: app.workspace.getActiveFile()?.path ?? null,
            bloecke: alle.length,
            sichtbar: sicht.length,
            modale: document.querySelectorAll(".modal-container").length,
            blaetter: app.workspace.getLeavesOfType("markdown").length,
            preview: document.querySelectorAll(".markdown-preview-view").length,
          });
        `);
        console.log(`      · ${zustand}`);
        return null;
      }
      // Zwei Fallen in einem Ausschnitt:
      // (1) Der Rahmen gehört zum LESEmodus. `openExisting(…, "preview")` öffnet die Notiz
      //     dort; `.markdown-source-view .cm-content` ist dann zwar im DOM, aber unsichtbar
      //     — `boxOf` nimmt nur sichtbare Treffer und lieferte `null`. Der Lauf meldete
      //     „Zustand kam nicht zustande", obwohl der Block fertig dastand.
      // (2) Die HÖHE darf nicht vom Sizer kommen: der trägt die Scroll-Höhe der Notiz,
      //     nicht die ihres Inhalts. Das erste Bild war 2811 px hoch und darunter zu zwei
      //     Dritteln leer — und bestand mit H/B 2.34 keine Klassengrenze mehr. Das letzte
      //     sichtbare Kind entscheidet, nicht der Container.
      return cdp.evaluate<Rect | null>(`
        const sizer = [...document.querySelectorAll(".markdown-preview-view .markdown-preview-sizer")]
          .find((e) => e.getBoundingClientRect().width > 1);
        if (!sizer) return null;
        const r = sizer.getBoundingClientRect();
        const kinder = [...sizer.children].filter((e) => e.getBoundingClientRect().height > 0);
        const letztes = kinder[kinder.length - 1];
        if (!letztes) return null;
        const unten = letztes.getBoundingClientRect().bottom;
        return { x: r.x - 8, y: r.y - 8, width: r.width + 16, height: unten - r.y + 16 };
      `);
    },
  },
];

/** `boxOf` liefert `Rect | null`; ein Shot, dessen Ausschnitt fehlt, ist nicht aufnehmbar. */
function null2rect(box: Rect | null): Rect | null {
  return box;
}

/* ------------------------------------------------- Einstellungen (eigenes Fenster) */

/**
 * Der Einstellungs-Tab. Ab Obsidian 1.13 ist das ein **eigenes Fenster** ohne Workspace —
 * die ART wählt `attachTo("settings", …)` über die Sache, nie über das erste Wort des
 * Titels ("Settings"/"Einstellungen" ist lokalisiert und wechselt mit der UI-Sprache).
 * Den VAULT wählt es seit 2026-08-30 dagegen über den Titel (" - <vault> - Obsidian",
 * nicht lokalisiert) — dafür ist der dritte Parameter da.
 *
 * Der Ausschnitt endet am Tab-INHALT, nicht am Fenster: die Kategorien-Spalte links
 * gehört Obsidian und trägt dessen Sprache. Und die Höhe kommt vom letzten Kind, nicht
 * vom Container — im simulierten hohen Fenster ist der Container so hoch wie die
 * Simulation, und der Rest wäre ein Streifen Leere.
 */
async function settingsBild(cdp: Cdp, port: number, outDir: string): Promise<string> {
  await cdp.evaluate(`
    await app.setting.open();
    await app.setting.openTabById(${JSON.stringify(PLUGIN_ID)});
    await new Promise((r) => setTimeout(r, 900));
    return true;
  `);

  const fenster = (await attachTo('settings', port)) ?? cdp;
  try {
    const hoehe = await pollUntil<number>(
      fenster,
      `const c = document.querySelector(".vertical-tab-content");
       return c && c.scrollHeight > 200 ? c.scrollHeight : null;`,
      8000,
    );
    if (!hoehe) return 'settings.png — Einstellungs-Inhalt nicht gefunden';

    // Großzügig hoch simulieren; der Ausschnitt endet am letzten Kind. Die Höhe aus `scrollHeight` VOR der Simulation war zu klein (der Tab
    // wächst beim Simulieren), das Bild endete mitten in „Connection“ in Schwarz.
    const png = await withMetrics(fenster, 1200, 9000, async () => {
      await new Promise((r) => setTimeout(r, 600));
      const box = await fenster.evaluate<Rect | null>(`
        const c = document.querySelector(".vertical-tab-content");
        if (!c) return null;
        const r = c.getBoundingClientRect();
        const kinder = [...c.children].filter((e) => e.getBoundingClientRect().height > 0);
        const letztes = kinder[kinder.length - 1];
        const unten = letztes ? letztes.getBoundingClientRect().bottom : r.bottom;
        return { x: r.x, y: r.y, width: r.width, height: Math.max(200, unten - r.y + 16) };
      `);
      if (!box) return null;
      return capture(fenster, box);
    });
    if (!png) return 'settings.png — Ausschnitt kam nicht zustande';

    return await writeShot(fenster, 'settings.png', png, {
      outDir,
      captureWidth: CAPTURE_WIDTH,
      thumbWidth: THUMB_WIDTH,
      thumb: true,
    });
  } finally {
    if (fenster !== cdp) fenster.close();
    await schliesseEinstellungen(cdp).catch(() => undefined);
  }
}

/* -------------------------------------------------------------------- main */

async function main(): Promise<void> {
  const repoRoot = cwd();
  const outDir = join(repoRoot, OUT_DIR);

  if (argv.includes('--list')) {
    for (const s of SHOTS) console.log(`  ${s.klasse.padEnd(8)} ${s.name}`);
    console.log('  detail   settings.png');
    return;
  }

  if (argv.includes('--setup')) {
    const vaultDir = stagingVaultDir(REPO_NAME);
    console.log(`Aufnahme-Vault: ${vaultDir}`);
    for (const zeile of buildVault({
      repoRoot,
      vaultDir,
      fixtureDir: join(repoRoot, 'docs/images/fixture'),
      generator: 'make-dailies.mjs',
      pluginId: PLUGIN_ID,
    })) {
      console.log(`  ${zeile}`);
    }
    console.log(
      '\nJetzt die Zweitinstanz mit diesem Vault starten (Rezept im Dateikopf: eigenes Profil mit dem Vault in\n' +
      'obsidian.json, eigener Port, z. B. 9401; die reguläre Instanz wird nicht beendet). --setup hat Notizen,\n' +
      'Layout und Plugin-Einstellungen ersetzt; eine laufende Instanz auf diesem Vault hält den alten Stand im\n' +
      'Speicher und schreibt ihn zurück, sie startet deshalb neu.\n' +
      'Beim ersten Mal fragt Obsidian, ob es dem Vault-Autor vertraut — bestätigen, sonst\n' +
      'läuft das Plugin nicht und jedes Bild zeigt einen leeren Kasten.',
    );
    return;
  }

  const portRoh = flag('--port') ?? env.SHOTS_PORT;
  const port = Number(portRoh);
  if (portRoh === undefined || !Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error(`--port <Zahl> (oder SHOTS_PORT) fehlt oder ist ungültig (${JSON.stringify(portRoh)}). Den Port der eigenen Zweitinstanz angeben (Rezept im Dateikopf, z. B. 9401).`);
  }
  const nur = flag('--only');

  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

  const cdp = await attachTo('workspace', port, REPO_NAME);
  if (!cdp) {
    throw new Error(
      `Kein Obsidian-Fenster mit dem Vault "${REPO_NAME}" auf Port ${port}.\n` +
      'Erst `npm run shots -- --setup`, dann die Zweitinstanz mit dem Aufnahme-Vault starten (Rezept im Dateikopf).',
    );
  }
  console.log(`Verbunden auf Port ${port}.`);

  // Frisches Profil: Vertrauensdialog bestätigen, Restricted Mode aufheben, Plugin laden, Aufnahmesprache setzen. Ohne den Aufruf zeigt jedes Bild
  // den Vertrauensdialog, und das Plugin fehlt im Renderer (Brücke README § Frisches Profil vorbereiten).
  const vor = await bereiteInstanzVor(cdp, { pluginIds: [PLUGIN_ID], nurVault: REPO_NAME, sprache: 'en' });
  console.log(`Instanz: ${vor.hinweis}`);

  // Zeigen die Bilder den eigenen Stand? Dieselbe Frage wie im GUI-Smoke, hier mit
  // oeffentlicher Folge: eine README bebildert das Plugin fuer alle, die es nie
  // installiert haben. `--setup` stellt den Vault aus dem Fixture her und baut das
  // Plugin mit — ein Aufnahmelauf OHNE Setup laeuft dagegen gegen einen Vault, der
  // seit dem letzten Setup beliebig gealtert sein kann, und sieht dabei genauso aus.
  const vaultInfo = await cdp.evaluate<{ basePath: string; configDir: string }>(`
    return { basePath: app.vault.adapter.basePath, configDir: app.vault.configDir };
  `);
  requireEigenerBuild(
    join(vaultInfo.basePath, vaultInfo.configDir, 'plugins', PLUGIN_ID, 'main.js'),
    join(repoRoot, 'main.js'),
  );
  console.log('');
  await cdp.mitschnitt((zeile) => console.log(`      » ${zeile}`));

  await new Promise((r) => setTimeout(r, 2500));

  const groesse = await setWindowSize(cdp, FENSTER.breite, FENSTER.hoehe);
  if (!groesse) console.log('  · Fenstergröße ließ sich nicht setzen — Ausschnitte können abweichen');
  await spracheEnglisch(cdp);

  let ok = 0;
  let fehlend = 0;

  for (const shot of SHOTS) {
    if (nur && shot.name !== nur) continue;
    try {
      const box = await shot.run(cdp);
      const png = box ? await capture(cdp, box) : null;
      if (!png) {
        console.log(`  ✗ ${shot.name} — Zustand kam nicht zustande`);
        fehlend++;
        continue;
      }
      console.log(`  ✓ ${await writeShot(cdp, shot.name, png, {
        outDir,
        captureWidth: CAPTURE_WIDTH,
        thumbWidth: THUMB_WIDTH,
        thumb: shot.klasse === 'detail',
      })}`);
      ok++;
    } catch (err) {
      console.log(`  ✗ ${shot.name} — ${(err as Error).message}`);
      fehlend++;
    }
  }

  if (!nur || nur === 'settings.png') {
    const zeile = await settingsBild(cdp, port, outDir);
    console.log(zeile.includes('nicht') ? `  ✗ ${zeile}` : `  ✓ ${zeile}`);
    if (zeile.includes('nicht')) fehlend++;
    else ok++;
  }

  cdp.close();
  console.log(`\n${ok} Bild(er) geschrieben, ${fehlend} offen.`);
  if (fehlend) exit(1);
}

main().catch((err: Error) => {
  console.error(err.message);
  exit(1);
});
