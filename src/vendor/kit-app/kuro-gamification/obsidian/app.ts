// vendored from obsidian-kit@0.168.0, src/apps/kuro-gamification/obsidian/app.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   Kuro Gamification — der Ablauf des Plugins (früher `main.ts`).
   `KuroApp` trägt Zustand und Verdrahtung; die Hülle im Plugin
   ruft nur `mountKuroGamification` (`../index`). Was Obsidian am
   Plugin-Objekt verlangt (Befehle, Ereignisse, Speicher), läuft
   über `host`.
   ========================================================== */
import { settingsUnread } from '../../../kit-obsidian/external-settings';
import {
  type App, type Command, type Debouncer, type Plugin, type PluginManifest, type TAbstractFile, TFile, debounce, Notice, normalizePath, Platform,
} from 'obsidian';

import {
  type KuroPluginData, type KuroSnapshot, DEFAULT_PLUGIN_DATA,
} from '../core/types';
import { DataStore } from './persistence/DataStore';
import { VaultReader, type VaultReadOptions } from './persistence/VaultReader';
import { Logger } from '../core/utils/logger';
import { XpEngine } from '../core/engine/XpEngine';
import { StreakEngine } from '../core/engine/StreakEngine';
import { LootEngine } from '../core/engine/LootEngine';
import { LoreEngine } from '../core/engine/LoreEngine';
import { KuroSidebarView, VIEW_TYPE_KURO } from './views/KuroSidebarView';
import { makeKuroCodeBlockProcessor } from './views/KuroStatusCodeBlockProcessor';
import { LootRedeemModal } from './modals/LootRedeemModal';
import { WelcomeModal } from './modals/WelcomeModal';
import { KuroSettingsTab } from './settings/SettingsTab';
import { registerCommands } from './commands/registerCommands';
import { cliState, kuroCliActions } from './commands/cli';
import { registerCliActions } from '../../../kit-obsidian/cli-actions';
import { isInFolder } from '../../../kit/folder-scope';
import { dailyNoteDate, readDailyNotesConfig } from '../../../kit-obsidian/daily-notes';
import {
  readTaskNotesConfig, readPomodoroSessions, readCompletedTasks, taskRuleFromSettings,
  subscribeTaskNotes, markedDates,
} from './utils/taskNotesBridge';
import {
  pomodoroBonusSuppressed, shouldNotifyGain, type TaskNotesInput,
} from '../core/engine/TaskNotesXp';
import { todayIso } from '../core/utils/dateUtils';
import { fmtNum } from '../core/utils/fmtNum';
import { t, setLang } from '../core/i18n';
import { defaultHabits } from '../core/data/default-habits';
import { splitChatMessages } from '../core/llm/chatRequest';
import { EMPTY_CHAT, type ChatHistory, type ChatModelMessage } from '../../../kit/chat-history';
import type { ChatSendHandlers, ChatSendResult } from '../../../kit-obsidian/chat-window';
import { kuroConnectionOptions } from './llm/kuroConnection';
import { createChatArchive, type ChatArchive } from '../../../kit/chat-archive-store';
import { chatArchiveAdapter } from '../../../kit-obsidian/chat-archive-adapter';
import { clampChatKeep } from '../../../kit-obsidian/chat-archive-settings';
import { openChatLeaf } from '../../../kit-obsidian/chat-leaf';
import { thinkingLevelTexts, thinkingOffTexts, type ThinkingControlOptions } from '../../../kit-obsidian/thinking-control';
import { onLevelFor, thinkingFor, withThinkingLevel } from '../../../kit/sampling-profiles';
import { MODE } from '../core/llm/requestSettings';
import { openPluginSettings } from '../../../kit-obsidian/plugin-settings';
import { createLlmConnection, type LlmConnection } from '../../../kit-obsidian/llm-connection';
import { buildContext } from '../core/llm/kuroContext';
import { createKuroTools } from '../core/llm/kodaTools';
import type { ToolProviderApi } from '../../../kit/tool-provider';
import { buildMessages, resolvePersona } from '../core/llm/kuroPrompt';
import { addNote, extractNoteFromMessage, MAX_NOTES } from '../core/llm/kuroNotes';
import { findEndpointManager, onEndpointManagerChanged } from '../../../kit-obsidian/endpoint-source';
import { refreshSettingsTab } from '../../../kit-obsidian/settings_walker';
import { createStatusBarItem, statusBarEnabled, type StatusBarItemHandle } from '../../../kit-obsidian/status-bar-item';
import { activePersona } from '../core/utils/packLibrary';
import { errorMessage } from '../../../kit/error-message';

/** Ergebnis einer Neuberechnung, bevor etwas davon angewendet ist. */
export interface ComputedStatus {
  snap: KuroSnapshot;
  fragment: ReturnType<typeof LoreEngine.fragmentForLevel>;
  dailyText: string | null;
  /** Stand, auf dem gerechnet wurde, und laufende Nummer: `applyStatus` verwirft Überholtes. */
  data: KuroPluginData;
  seq: number;
}

export class KuroApp {
  // public so views/modals/settings can read/mutate
  public data: KuroPluginData = structuredClone(DEFAULT_PLUGIN_DATA);
  public dataStore!: DataStore;
  public vaultReader!: VaultReader;
  public logger!: Logger;

  /** Companion-Chat: Verlauf einer Obsidian-Sitzung, bewusst nicht persistiert (ein wachsender Verlauf in data.json gefährdet die Datei mit
   *  den Schema-Migrationen und wäre trotz Token-Kosten kein verlässliches Gedächtnis; dafür gibt es den Merkzettel). Das Chat-Fenster
   *  der Sidebar hält ihn und meldet jede Änderung hierher, damit er ein Neuaufbauen der Ansicht überlebt. */
  public chatHistory: ChatHistory = EMPTY_CHAT;
  /** Rohtext der heutigen Daily — nur gefüllt, wenn der Chat aktiv ist. */
  public lastDailyText: string | null = null;
  /** Die ganze LLM-Anbindung: Endpunkt-Quelle (Manager oder lokale Liste mit Schlüsselbund), Modellliste,
   *  Anfrage-Parameter, Client, Prüfung der Antwort und die Settings-Abschnitte (obsidian-kit 0.51.2). */
  public llm!: LlmConnection;
  /** Der Verlauf vergangener Chats: eine `.json` je Gespräch im Vault-Ordner der Einstellung `chatFolder` (Getter, damit eine Änderung ohne
   *  Neuaufbau wirkt). Alle Blätter schreiben in denselben Ordner, jedes Gespräch in seine eigene Datei. Aufbewahrung 0 (Vorgabe) = aus. */
  public archive!: ChatArchive;

  /** Kuros Lese-Werkzeuge nach dem Kit-Vertrag `tool-provider`: Koda liest sie als `plugin.api` und montiert sie von selbst. */
  public api: ToolProviderApi = createKuroTools({
    settings: () => this.data.settings,
    snapshot: () => this.data.lastSnapshot,
    today: () => this.vaultReader.readDailyNote(this.dailyOptions(), todayIso(new Date())),
  });

  /** Der Statusleisten-Eintrag „Lvl X · N XP“ (Kit `status-bar-item`); entsteht in `onload`, sobald die Einstellungen geladen sind. */
  private statusBar: StatusBarItemHandle | null = null;
  private debouncedRefresh!: () => void;
  private taskNotesUnsubscribe: (() => void) | null = null;
  private managerUnsubscribe: (() => void) | null = null;
  private settingTab: KuroSettingsTab | null = null;
  /** Ein TaskNotes-Ereignis lag an — von refreshStatus konsumiert und zurueckgesetzt. */
  private xpEventPending = false;
  private debouncedSave?: Debouncer<[], void>;
  private midnightTimeout: number | null = null;

  constructor(public readonly host: Plugin) {}

  /* ── Durchreichen an das Plugin-Objekt ────────────────── */
  get app(): App { return this.host.app; }
  get manifest(): PluginManifest { return this.host.manifest; }
  addCommand(command: Command): Command { return this.host.addCommand(command); }
  loadData(): Promise<unknown> { return this.host.loadData() as Promise<unknown>; }
  saveData(data: unknown): Promise<void> { return this.host.saveData(data); }

  /** `clampChatKeep` liegt im Kit-Modul mit `obsidian`-Import und kann deshalb nicht in den DataStore. Ein Wert, der keine Zahl ist, wird die
   *  Vorgabe dieses Plugins (0, Verlauf aus), nicht die des Kits (50): ein kaputter Eintrag schaltet den Verlauf nie ein. */
  private normalizeChatSettings(): void {
    const st = this.data.settings;
    st.chatKeep = typeof st.chatKeep === 'number' && Number.isFinite(st.chatKeep) ? clampChatKeep(st.chatKeep) : 0;
    if (typeof st.chatFolder !== 'string') st.chatFolder = '';
  }

  /** data.json kam von außen (Sync): derselbe Prüfweg wie beim Start; abhängige Zustände und der Einstellungs-Tab ziehen nach. */
  reloadSettings(raw: Record<string, unknown>): void {
    this.data = this.dataStore.merge(raw);
    this.normalizeChatSettings();
    this.llm.invalidate();
    this.syncChat({ models: true });
    this.refreshSettingsOverview();
    this.refreshStatusBar();
    // Nur anzeigen: ein Speichern nach fremdem Stand ginge als Änderung an das andere Gerät zurück (Sync-Schleife).
    void this.refreshStatus(false, false);
    this.settingTab?.update();
  }

  /** Aufrufort: `onload` des Plugins. */
  async load(): Promise<void> {
    this.dataStore = new DataStore(this.host);
    this.logger = new Logger(() => this.data.settings.logLevel);
    this.vaultReader = new VaultReader(this.app, this.logger);

    this.data = await this.dataStore.load();
    if (this.dataStore.lastRequestDropped.length > 0) {
      new Notice(t('request.dropped', { n: this.dataStore.lastRequestDropped.length }));
      console.warn('[kuro-gamification] ungültige request-Einstellungen verworfen:', this.dataStore.lastRequestDropped);
    }

    if (this.dataStore.lastLegacyModelMigrated || this.dataStore.lastKeysAdopted) await this.dataStore.save(this.data);

    this.normalizeChatSettings();
    this.archive = createChatArchive({
      adapter: chatArchiveAdapter(this.app),
      folder: () => this.data.settings.chatFolder,
      defaultFolder: `${this.manifest.name}/Chats`,
      keep: () => this.data.settings.chatKeep,
      plugin: this.manifest.id,
      configDir: this.app.vault.configDir,
      normalizePath,
      onError: (message) => { new Notice(message); },
    });

    this.llm = createLlmConnection(kuroConnectionOptions({
      app: this.app,
      pluginId: this.manifest.id,
      settings: () => this.data.settings,
      // Jede Änderung an Endpunkten, Wahl, Modell oder Anfrage kommt hier vorbei: die Modellzeile des Chat-Fensters zieht nach.
      persist: async () => { await this.persist(); this.syncChat({ models: true }); this.refreshSettingsOverview(); },
    }));

    // Vor allem, was speichern oder neu rechnen kann, anlegen.
    // Obsidians `debounce` statt code-kit `debounced`: öffentliche Host-API mit derselben Wirkung; das Speichern leert `unload` mit `run()`.
    this.debouncedRefresh = debounce(() => this.refreshStatus(false), 800, true);
    this.debouncedSave = debounce(() => { void this.autoPersist(); }, 500, true);

    // Nach den debounced Fns: der Handler ruft debouncedRefresh (onload-Reihenfolge
    // ist load-bearing, s. AGENTS.md § Gotchas).
    this.taskNotesUnsubscribe = subscribeTaskNotes(this.app, () => {
      this.xpEventPending = true;
      this.debouncedRefresh();
    });

    await this.seedFreshInstallDefaults();

    this.host.registerView(VIEW_TYPE_KURO, (leaf) => new KuroSidebarView(leaf, this));
    this.host.registerMarkdownCodeBlockProcessor('kuro-status', makeKuroCodeBlockProcessor(this));
    this.host.registerEvent(this.app.vault.on('modify', (f) => this.onVaultChange(f)));
    this.host.registerEvent(this.app.vault.on('create', (f) => this.onVaultChange(f)));
    this.host.registerEvent(this.app.vault.on('delete', (f) => this.onVaultChange(f)));
    this.host.registerEvent(this.app.vault.on('rename', (f, oldPath) => this.onVaultChange(f, oldPath)));

    this.host.addRibbonIcon('terminal', t('plugin.name'), () => {
      void this.activateSidebar();
    });

    registerCommands(this);
    // Die Befehle am Obsidian-CLI (`kuro-gamification:status` und die Aktionen aus `commands/cli.ts`); auf einer App ohne die API passiert nichts.
    registerCliActions(this.host, kuroCliActions(this), { state: () => cliState(this.data, this.hasChatEndpointSource()) });
    this.settingTab = new KuroSettingsTab(this.app, this);
    this.host.addSettingTab(this.settingTab);

    this.app.workspace.onLayoutReady(() => {
      // Auf dem Handy öffnet der Start keinen Tab im Hauptbereich (aufdringlich, Entscheidung Master Welle 30); Ribbon, Befehl und Statusleiste öffnen ihn ausdrücklich.
      if (this.data.settings.openSidebarOnStartup && !Platform.isMobile) void this.activateSidebar();
      void this.refreshStatus(true);
      this.scheduleMidnightTick();
      // Das Kit hängt das Abo nach, wenn der Manager erst später erscheint (seit 0.61.0); der Rückruf kommt dann einmal.
      this.managerUnsubscribe = onEndpointManagerChanged(this.app, () => {
        this.llm.invalidate();
        this.syncChat({ models: true });
        this.refreshSettingsOverview();
      });
      // Das Fenster speichert beim Schließen. War data.json nicht lesbar, ist das keine Neuinstallation, und es ersetzte den Spielstand.
      if (!this.data.onboardingShown && !settingsUnread(this.host)) new WelcomeModal(this.app, this).open();
    });

    this.refreshStatusBar();
    this.logger.info('plugin loaded');
  }

  /**
   * First-run only: adapt defaults to the host vault so a new user
   * doesn't inherit the author's setup. Adopts the folder/format from
   * the core "Daily notes" plugin (only while no daily folder is configured yet). Never
   * touches settings an existing install already has.
   */
  private async seedFreshInstallDefaults(): Promise<void> {
    if (this.data.onboardingShown) return; // existing installs keep their settings
    const s = this.data.settings;
    if (s.habits.length === 0) s.habits = defaultHabits(s.language);
    if (s.dailyFolder === '') {
      const core = readDailyNotesConfig(this.app);
      if (core?.folder) s.dailyFolder = core.folder;
      if (core?.format) s.dailyDateFormat = core.format;
    }
    await this.persist();
  }

  /** Aufrufort: das Abmelden des Plugins (`plugin.register`). */
  unload(): void {
    // Ein noch wartendes Speichern (500 ms entprellt) jetzt ausführen, sonst gingen die letzten XP mit dem Entladen verloren.
    this.debouncedSave?.run();
    this.taskNotesUnsubscribe?.();
    this.taskNotesUnsubscribe = null;
    this.managerUnsubscribe?.();
    this.managerUnsubscribe = null;
    if (this.midnightTimeout !== null) window.clearTimeout(this.midnightTimeout);
    this.statusBar?.destroy();
    this.statusBar = null;
    this.logger.info('plugin unloaded');
  }

  /* ── Vault reactivity ─────────────────────────────────── */
  private onVaultChange(file: TAbstractFile, oldPath?: string): void {
    if (!(file instanceof TFile)) return;
    // Beim Umbenennen zaehlt auch der alte Pfad: eine aus dem Ordner geschobene Notiz aendert die XP.
    if (!this.isTrackedNote(file.path) && !(oldPath !== undefined && this.isTrackedNote(oldPath))) return;
    this.debouncedRefresh();
  }

  /** Tages- oder Wochennotiz nach Ordner **und** eingestelltem Namensformat, gelesen wie in `VaultReader` (Kit `dailyNoteDate`).
   *  Die Ordnerregel kommt aus `folder-scope`: ein leerer Ordner haelt nichts. Die Einstellung wird vor dem Aufruf getrimmt (das Kit trimmt nie). */
  private isTrackedNote(path: string): boolean {
    const s = this.data.settings;
    const matches = (folder: string, format: string): boolean =>
      isInFolder(path, folder) && dailyNoteDate({ folder, format }, path) !== null;
    return matches(s.dailyFolder.trim(), s.dailyDateFormat || 'YYYY-MM-DD')
      || matches(s.weeklyFolder.trim(), s.weeklyDateFormat || 'YYYY-[W]WW');
  }

  /* ── Status compute ───────────────────────────────────── */
  /** Die Einstellungsseite zieht nach, wenn Endpunkte hinzukommen oder wegfallen (Warnzeichen „Verbindung“): Änderungen aus der Endpunkt-Liste laufen über Render-Hatches, die der Kit-Wrapper nicht sieht; Zurücksetzen und Import ersetzen `data` als Ganzes, die Zeilen der Seite (Gewohnheiten, Pakete) halten sonst die alte Einstellungs-Referenz und schrieben ins Leere. */
  refreshSettingsOverview(): void {
    if (this.settingTab) refreshSettingsTab(this.settingTab);
  }

  /** Neuberechnung gebündelt (800 ms nach dem letzten Aufruf) — für Textfelder, sonst liefe je Tastendruck ein Vault-Scan. */
  refreshStatusSoon(): void {
    this.debouncedRefresh();
  }

  /** `save: false` rechnet nur für die Anzeige. Gespeichert wird sonst nur, wenn sich der Snapshot ohne `computedAt` geändert hat. */
  async refreshStatus(force: boolean, save = true): Promise<void> {
    try {
      const computed = await this.computeStatus();
      await this.applyStatus(computed, save);
      if (force) this.logger.info('status recomputed', {
        totalXp: computed.snap.totalXp, level: computed.snap.currentLevel.level, streak: computed.snap.streak,
      });
    } catch (err) {
      this.logger.error('refreshStatus failed', err);
    }
  }

  /** Wo Tages- und Wochennotizen liegen und wie sie heißen, für den `VaultReader`. */
  private dailyOptions(): VaultReadOptions {
    const s = this.data.settings;
    return { dailyFolder: s.dailyFolder, weeklyFolder: s.weeklyFolder, dailyFormat: s.dailyDateFormat, weeklyFormat: s.weeklyDateFormat };
  }

  /** Der rechnende Teil: liest Vault und TaskNotes und baut den Snapshot; schreibt nichts und ändert keinen Zustand. Wirft, wenn etwas nicht lesbar ist. */
  async computeStatus(): Promise<ComputedStatus> {
    const data = this.data;
    const seq = ++this.computeSeq;
    const today = new Date();
    const todayStr = todayIso(today);

    const opts = this.dailyOptions();
    const dailies = await this.vaultReader.readDailies(opts);
    const weeklies = await this.vaultReader.readWeeklies(opts);

    // qualifying-day set for streak
    const qualifying = new Set<string>();
    for (const d of dailies) {
      if (d.stats.total > 0 && d.stats.pct >= this.data.settings.streakQualifyThreshold) {
        qualifying.add(d.date);
      }
    }
    const streakRes = StreakEngine.compute({
      qualifyingDates: qualifying,
      neutralDates: markedDates(
        dailies, this.data.settings.streakSkipKey, this.data.settings.streakSkipValues,
      ),
      today,
      settings: this.data.settings,
    });

    const taskNotes = await this.collectTaskNotesInput();

    const agg = XpEngine.aggregate({
      dailies,
      weeklies,
      manualXp: this.data.manualXpAdjustments,
      streakBonus: streakRes.bonus,
      settings: this.data.settings,
      taskNotes,
    });

    const lvl = XpEngine.levelForXp(agg.totalXp, this.data.settings.levels);
    const todayDaily = dailies.find((d) => d.date === todayStr) ?? null;

    // Rohtext nur lesen, wenn der Chat ihn überhaupt brauchen kann —
    // ein ausgeschalteter Chat kostet keinen zusätzlichen Lesevorgang.
    const dailyText = this.data.settings.enableChat
      ? await this.vaultReader.readDailyRaw(opts, todayStr)
      : null;

    const todayCalc = todayDaily
      ? XpEngine.computeDaily(todayDaily, this.data.settings, {
        suppressPomodoroBonus: pomodoroBonusSuppressed(taskNotes),
      })
      : { date: todayStr, xp: 0, rows: [] };

    const lootPick = LootEngine.pickOptions(
      lvl.current.level,
      this.data.redeemedDrops.length,
      this.data.settings,
    );
    const fragment = LoreEngine.fragmentForLevel(lvl.current.level, this.data.settings);

    const snap: KuroSnapshot = {
      computedAt: new Date().toISOString(),
      totalXp: agg.totalXp,
      currentLevel: lvl.current,
      nextLevel: lvl.next,
      xpToNext: lvl.xpToNext,
      pctToNext: lvl.pctToNext,
      streak: streakRes.streak,
      streakBonus: streakRes.bonus,
      freezeTokens: streakRes.tokensLeft,
      todayXp: todayCalc.xp,
      todayDone: todayDaily?.stats.done ?? 0,
      todayTotal: todayDaily?.stats.total ?? 0,
      todayPct: todayDaily?.stats.pct ?? 0,
      availableDrops: LootEngine.availableDrops(lvl.current.level, this.data.redeemedDrops.length),
      redeemedDrops: this.data.redeemedDrops.length,
      lootOptions: lootPick?.options ?? null,
      lootTier: lootPick?.tier ?? null,
      loreFragment: fragment,
      breakdown: agg.rows,
    };

    return { snap, fragment, dailyText, data, seq };
  }

  /** Der anwendende Teil: data.json, Lore-Freischaltung, Hinweise und Anzeigen. */
  async applyStatus({ snap, fragment, dailyText, data, seq }: ComputedStatus, save = true): Promise<void> {
    // Überholt: inzwischen zurückgesetzt, importiert oder neu geladen, oder eine spätere Rechnung ist schon angewendet.
    if (data !== this.data || seq < this.appliedSeq) return;
    this.appliedSeq = seq;
    this.lastDailyText = dailyText;

    // unlock lore tracking — saved synchronously to avoid debounce coalescing loss
    if (save && fragment && !this.data.unlockedLore.includes(fragment.level)) {
      this.data.unlockedLore.push(fragment.level);
      await this.autoPersist();
    }

    const previousXp = this.data.lastSnapshot?.totalXp ?? snap.totalXp;
    const pending = this.xpEventPending;
    this.xpEventPending = false;
    const delta = snap.totalXp - previousXp;
    if (shouldNotifyGain({
      eventPending: pending, delta, enabled: this.data.settings.notifyXpGain,
    })) {
      new Notice(t('notice.xpGain', { amount: delta }));
    }

    const timeless = (s: KuroSnapshot | null): string => JSON.stringify(s && { ...s, computedAt: '' });
    const changed = timeless(snap) !== timeless(this.data.lastSnapshot);
    this.data.lastSnapshot = snap;
    if (save && changed) this.debouncedSave?.();
    this.syncSidebarSnapshot();
    for (const listener of this.snapshotListeners) {
      try { listener(); } catch (err) { this.logger.error('status listener failed', err); }
    }
    this.syncChatContext();
    this.refreshStatusBar();
  }

  /**
   * Liest die TaskNotes-Quellen frisch. Bewusst KEIN Cache: das Nachbarplugin kann
   * mitten in der Sitzung deaktiviert werden, und der Zugriff ist billig. Rechnung
   * (refreshStatus) und Anzeige (Herkunfts-Panel) rufen dieselbe Methode — zwei
   * Lesungen koennten auseinanderlaufen.
   */
  async collectTaskNotesInput(): Promise<TaskNotesInput> {
    const config = readTaskNotesConfig(this.app);
    const rule = taskRuleFromSettings(this.data.settings);
    const sessions = await readPomodoroSessions(this.app);
    const tasks = readCompletedTasks(this.app, rule);
    return { config, rule, sessions, tasks, settings: this.data.settings };
  }

  private readonly snapshotListeners = new Set<() => void>();
  private computeSeq = 0;
  private appliedSeq = 0;

  /** Wer eine Anzeige außerhalb der Seitenleiste hält (Statusblock in einer Notiz), meldet sich hier an; gibt die Abmeldung zurück. */
  onSnapshot(listener: () => void): () => void {
    this.snapshotListeners.add(listener);
    return () => { this.snapshotListeners.delete(listener); };
  }

  private syncSidebarSnapshot(): void {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_KURO)) {
      if (leaf.view instanceof KuroSidebarView) leaf.view.renderSnapshot();
    }
  }

  /* ── Companion-Chat ───────────────────────────────────── */

  /** Baut die Tab-Leiste jeder offenen Sidebar-View neu auf — onOpen() liest
   *  enableChat nur EINMAL beim ersten Aufbau; ohne diesen Aufruf bliebe eine
   *  schon offene Seitenleiste stumm, bis sie geschlossen und neu geöffnet wird. */
  syncChatUI(): void {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_KURO)) {
      if (leaf.view instanceof KuroSidebarView) void leaf.view.onOpen();
    }
  }

  /** Einen Verlauf von außen setzen (Treiber, Aufnahmen): jedes offene Blatt übernimmt ihn beim nächsten Bau (`syncChatUI()`).
   *  Ein Blatt führt sonst seinen eigenen Verlauf; `chatHistory` allein setzt nur den Startstand neuer Blätter. */
  setChatHistory(history: ChatHistory): void {
    this.chatHistory = history;
    for (const view of this.chatViews()) view.adoptHistory(history);
  }

  /** Offene Sidebar-Views, deren Chat-Tab neu gezeichnet werden soll. */
  private chatViews(): KuroSidebarView[] {
    const out: KuroSidebarView[] = [];
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_KURO)) {
      if (leaf.view instanceof KuroSidebarView) out.push(leaf.view);
    }
    return out;
  }

  /** Kontextzeile jedes offenen Chat-Tabs an den frisch gelesenen Tagesnotiz-Stand anpassen.
   *  Bewusst nicht `syncChat()`: `refreshStatus` läuft bei jeder Änderung in irgendeiner Notiz. */
  syncChatContext(): void {
    for (const view of this.chatViews()) view.refreshChatContext();
  }

  /** Chat-Fenster jeder offenen Ansicht an den Stand von Endpunkt und Modell anpassen: wechselt der Endpunkt-Zustand, zeichnet das
   *  Fenster neu (Einrichtungs-Hinweis ↔ Chat), sonst zieht die Modellzeile nach. `models`: auch die Modell-Liste neu laden. */
  syncChat(opts: { models?: boolean } = {}): void {
    for (const view of this.chatViews()) view.refreshChat(opts);
  }

  /** Die Aufbewahrung des Verlaufs hat sich geändert (Einstellung): der Verlauf-Knopf jedes offenen Chat-Fensters folgt. */
  syncChatArchive(): void {
    for (const view of this.chatViews()) view.refreshChatArchive();
  }

  /** Die Ansicht, auf die „Start new chat“ und „Open past chats…“ wirken: die erste mit offenem Chat-Tab, sonst `null` (dann gibt es die Befehle nicht). */
  activeChatView(): KuroSidebarView | null {
    return this.chatViews().find((v) => v.chatTabOpen()) ?? null;
  }

  /**
   * Die Anfrage des Chat-Fensters an Kuro. Baut den Kontext aus Snapshot + heutiger Notiz, löst die Stimme auf
   * (Settings → Pack → Default) und streamt die Antwort. Verlauf, Abbruch und Fehlerzeile trägt das Fenster.
   */
  async sendChat(messages: readonly ChatModelMessage[], h: ChatSendHandlers): Promise<ChatSendResult> {
    const s = this.data.settings;
    const lang = s.language;
    const { history, question } = splitChatMessages(messages);
    const context = buildContext(this.data.lastSnapshot, this.lastDailyText, s);
    // Für „In Koda weiterreden“: ging mit dieser Antwort etwas aus Notizen ans Modell?
    h.setMeta({ notes: context !== '' });
    const request = buildMessages({
      lang,
      persona: resolvePersona({
        override: s.chatPersonaOverride,
        packPersona: activePersona(s),
        lang,
      }),
      context,
      notes: this.data.kuroNotes,
      history,
      question,
    });
    try {
      const result = await this.llm.complete(
        { messages: request },
        {
          onToken: (token) => { h.onToken(token); },
          // Gedanken zeigt das Fenster im Gedankenblock (reiner Text); sie gehen nie in eine Folgeanfrage, ein eingeschalteter Verlauf speichert sie mit.
          onReasoning: (text) => { h.onReasoning(text); },
          // Gemma 4 schreibt sein Denken ohne Öffner in den Inhalt (Kit meldet es am Kanalende): den bisherigen Text verwerfen.
          onContentReset: () => { h.onContentReset(); },
          signal: h.signal,
        },
      );
      if (!result.ok) this.logger.error('chat failed', result.kind, result.detail);
      return result;
    } catch (err) {
      // Die Verbindung wirft nur bei einem Fehler VOR dem Senden (Auflösung, Manager-API); das Fenster zeigt die Fehlerzeile.
      this.logger.error('chat failed before sending', errorMessage(err));
      throw err;
    }
  }

  /** Die Denk-Steuerung der Modellzeile im Chat: Modus companion, Wahl in `request.thinking`. */
  chatThinking(): Omit<ThinkingControlOptions, 'containerEl'> {
    const lang = this.data.settings.language;
    const texts = thinkingLevelTexts(lang);
    return {
      family: () => this.llm.source().family,
      backend: () => this.llm.source().backend,
      current: () => thinkingFor(this.data.settings.request, MODE),
      onLevel: () => onLevelFor(this.data.settings.request, MODE),
      setLevel: async (level) => {
        this.data.settings.request = withThinkingLevel(this.data.settings.request, MODE, level);
        await this.persist();
        // Weitere offene Chat-Blätter zeigen die neue Stufe.
        this.syncChat();
      },
      // Pflichtfeld des Kit-Typs, ohne Wirkung: die Modellzeile zeigt die Stufen immer als Auswahl.
      levelPicker: () => false,
      strings: { button: (level) => texts.level(level), pickerLabel: t('chat.thinkingLevel'), offNotPossible: thinkingOffTexts(lang), ...texts },
    };
  }

  /** „merk dir: …“ ist ein Merkzettel-Eintrag, keine Frage ans Modell: `true`, wenn die Nachricht damit erledigt ist. */
  handleChatCommand(text: string): boolean {
    const note = extractNoteFromMessage(text.trim());
    if (note === null) return false;
    this.rememberNote(note);
    return true;
  }

  /** Gibt es überhaupt eine Quelle für Chat-Endpunkte — den Manager oder mindestens eine
   *  lokale Zeile? Ohne beides zeigt der Chat-Tab den Einrichtungs-Hinweis. */
  hasChatEndpointSource(): boolean {
    return findEndpointManager(this.app) !== null || this.data.settings.chatEndpoints.length > 0;
  }

  /** Merkzettel-Eintrag anlegen. Kappt hart, statt still zu vergessen. */
  rememberNote(text: string): void {
    const before = this.data.kuroNotes.length;
    this.data.kuroNotes = addNote(this.data.kuroNotes, text);

    if (this.data.kuroNotes.length === before) {
      new Notice(t('chat.notesFull', { max: MAX_NOTES }));
      return;
    }
    void this.persist();
    new Notice(t('chat.remembered', {
      note: this.data.kuroNotes[this.data.kuroNotes.length - 1] ?? '',
    }));
  }

  /* ── Sidebar lifecycle ────────────────────────────────── */
  async activateSidebar(): Promise<void> {
    if (!this.data.settings.enableSidebar) return;
    // Wo das Blatt öffnet, entscheidet das Kit (seit 0.77.0): Desktop rechte Seitenleiste, Handy und Tablet ein Tab im Hauptbereich; ein in der Schublade gespeichertes Blatt wandert dorthin.
    await openChatLeaf(this.app.workspace, VIEW_TYPE_KURO);
  }

  syncSidebar(): void {
    if (this.data.settings.enableSidebar) {
      void this.activateSidebar();
    } else {
      for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_KURO)) leaf.detach();
    }
  }

  /* ── Modals ───────────────────────────────────────────── */
  openRedeemModal(): void {
    new LootRedeemModal(this.app, this).open();
  }

  /** Open this plugin's own settings tab. */
  openOwnSettings(): void {
    // Kit `openPluginSettings`: `false`, wenn `app.setting` fehlt oder der Tab nicht aktiv wurde — dann den Weg nennen.
    if (!openPluginSettings(this.app, this.manifest.id)) {
      new Notice(t('notice.settingsUnavailable'));
    }
  }

  /* ── Persistence ──────────────────────────────────────── */
  /** Wie `persist()`, meldet aber `false`, wenn nichts gespeichert wurde (CLI: sonst hieße ein Fehlschlag Erfolg). */
  async persist(): Promise<boolean> {
    setLang(this.data.settings.language);
    try {
      await this.dataStore.save(this.data);
      return true;
    } catch (err) {
      this.logger.error('persist failed', err);
      if (this.data.settings.enableNotices) {
        new Notice(t('notice.saveFailed'));
      }
      return false;
    }
  }

  /** Speichern ohne Zutun der Person. War data.json beim Start nicht lesbar, stehen hier Vorgaben: sie ersetzen den Spielstand nicht. */
  private async autoPersist(): Promise<void> {
    if (!settingsUnread(this.host)) await this.persist();
  }

  /* ── Status-bar element ───────────────────────────────── */
  refreshStatusBar(): void {
    if (!this.statusBar) {
      // Ein gespeicherter Boolean gilt (auch `false`), alles andere fällt auf die Vorgabe „an“ (Kit `statusBarEnabled`).
      this.data.settings.enableStatusBar = statusBarEnabled(this.data.settings.enableStatusBar);
      this.statusBar = createStatusBarItem({
        plugin: this.host,
        visible: this.data.settings.enableStatusBar,
        text: null,
        cls: 'kuro-status-bar-item',
        // Der Zuhörer hängt am Element und geht mit ihm; ein neu angelegtes Element bekommt einen neuen.
        onCreate: (el) => {
          el.setAttribute('role', 'button');
          el.setAttribute('tabindex', '0');
          el.addEventListener('click', () => { void this.activateSidebar(); });
          el.addEventListener('keydown', (e: KeyboardEvent) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            void this.activateSidebar();
          });
        },
      });
    }
    this.statusBar.setVisible(this.data.settings.enableStatusBar);
    const snap = this.data.lastSnapshot;
    this.statusBar.set(snap ? `Lvl ${snap.currentLevel.level} · ${fmtNum(snap.totalXp)} XP` : 'Kuro: …');
  }

  /* ── Mid-night refresh ────────────────────────────────── */
  private scheduleMidnightTick(): void {
    if (this.midnightTimeout !== null) window.clearTimeout(this.midnightTimeout);
    const now = new Date();
    const next = new Date(now);
    next.setDate(next.getDate() + 1);
    next.setHours(0, 0, 5, 0); // 5 sec past midnight, next day
    const ms = next.getTime() - now.getTime();
    this.midnightTimeout = window.setTimeout(() => {
      void this.refreshStatus(true);
      this.scheduleMidnightTick();
    }, ms);
  }
}
