// vendored from obsidian-kit@0.168.0, src/apps/kuro-gamification/obsidian/settings/SettingsTab.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   KuroSettingsTab — Settings UI organized by section.
   Every escalating feature is individually toggleable.

   Declarative-only (minAppVersion 1.13.0): getSettingDefinitions() is the
   single source of truth — the Kit overview (`settingsOverviewDefinitions`)
   builds the whole page from the named areas of `areas()` and Obsidian renders it.
   Einstellungs-Übersicht Runde 3: 77 Zeilen, also ab 20 ein Menü mit Sprungmarken (wählbar: Unterseiten, eine Seite)
   (Fachbereiche XP-Quellen, Streaks, Lore & Loot, Kuro-Chat, dann fest Ablage,
   Darstellung, Verbindung, Erweitert). Die Sprachzeile ist weg (D1), die Zeile
   „Seitenleiste beim Start öffnen“ kommt aus dem Kit (D2).
   The imperative display() fallback was dropped with the floor bump; with it
   went the collapsible/collapsed-by-default sections, because the declarative
   group type has no equivalent (it knows heading, cls, search, visible — not
   collapse). That UX was already unreachable on every 1.13 host before the
   deletion: the framework never calls display() once getSettingDefinitions()
   returns a non-empty array. Overload-reduction on ≥ 1.13 therefore has to
   come from the API's own means (search, `type: 'page'`), not from us.
   ========================================================== */
import {
  type App, PluginSettingTab, Setting, Notice, setIcon,
  type SettingDefinitionItem, type SettingDefinitionGroup,
} from 'obsidian';
import {
  installSettingsOverviewRefresh, settingsOverviewDefinitions, type SettingsArea,
} from '../../../../kit-obsidian/settings-overview';
import { openSidebarOnStartupSettingDefinition } from '../../../../kit-obsidian/sidebar-view';
import type { KuroApp } from '../app';
import { DEFAULT_SETTINGS } from '../../core/types';
import { clampInt, parseNumberControl } from '../../../../kit/num';
import { copyToClipboard } from '../../../../kit-obsidian/clipboard';
import { githubHelpUrls } from '../../../../kit-obsidian/help-setting';
import { linkSettingDefinitions } from '../../../../kit-obsidian/link-settings';
import { settingBodyHost } from '../../../../kit-obsidian/setting-body-host';
import { chatInputSettingDefinitions } from '../../../../kit-obsidian/chat-input-settings';
import { chatArchiveSettingDefinitions } from '../../../../kit-obsidian/chat-archive-settings';
import { resolveChatArchiveStrings } from '../../../../kit/chat-archive-strings';
import type { KuroSettings, Lang, LogLevel } from '../../core/types';
import { t } from '../../core/i18n';
import { exportData, importData } from '../modals/DataIoModal';
import { ImportPackModal } from '../modals/PackIoModal';
import { resetData } from '../modals/ResetDataModal';
import { WelcomeModal } from '../modals/WelcomeModal';
import { HelpModal } from '../modals/HelpModal';
import { applyDestructive, confirmAction } from '../../../../kit-obsidian/confirm';
import { buildUnitPack, resetUnit, type PackUnit } from '../../core/utils/packSections';
import { activeNames, activatePack, canActivatePack, deletePack, resetSection } from '../../core/utils/packLibrary';
import { buildDailyExtract, renderDailyExtract } from '../../core/llm/kuroContext';
import { canAddNote, normalizeNote, MAX_NOTES } from '../../core/llm/kuroNotes';
import { downloadJson } from '../utils/fileIo';
import { readTaskNotesPomodoroInfo, pomodoroFieldMismatch } from '../utils/taskNotesPomodoro';
import { taskRuleFromSettings, readTaskNotesConfig } from '../utils/taskNotesBridge';
import {
  diagnoseSources, sourceStateClass, sourceStateIcon, taskRuleSuggestion,
} from '../../core/engine/TaskNotesXp';

/** Local alias for the one group shape this tab builds — every `_*Group()`
 *  returns it, and `_groups()` hands the array straight to Obsidian. */
type KuroGroup = SettingDefinitionGroup;

type NumberKey = { [K in keyof KuroSettings]: KuroSettings[K] extends number ? K : never }[keyof KuroSettings];

/** Ganzzahlfeld. `defaultValue`: ohne ihn speichert Obsidian bei leerem Feld eine 0 (bei `min: 1` still verworfen).
 *  `validate`: ausserhalb von `min`/`max` meldet Obsidian selbst (gemessen 1.15.1), eine Kommazahl nicht. */
const intControl = (key: NumberKey, min: number, max: number) => ({
  type: 'number' as const, key, min, max, defaultValue: DEFAULT_SETTINGS[key],
  validate: (value: number): string | undefined => (Number.isInteger(value) ? undefined : t('set.integerOnly')),
});

export class KuroSettingsTab extends PluginSettingTab {
  constructor(app: App, private readonly kuro: KuroApp) {
    super(app, kuro.host);
    // Kurzwert und Warnzeichen der Unterseiten ziehen nach, wenn ein gespeicherter Wert sie ändert (Verbindung: nach dem Verbindungstest ruft der Aufrufer selbst).
    installSettingsOverviewRefresh(this, () => this.areas(), kuro.host);
  }

  /* ── Declarative settings API (Obsidian ≥ 1.13) ────────── */

  getSettingDefinitions(): SettingDefinitionItem[] {
    return settingsOverviewDefinitions({
      // UI-STANDARD §8 „Hilfe-Zeile“: erstes Element, vor jedem Bereich (die Übersicht setzt sie vor die Unterseiten).
      help: {
        ...githubHelpUrls('kuro-gamification'),
        texts: {
          name: t('help.name'),
          desc: t('help.desc'),
          openDocs: t('help.openDocs'),
          reportIssue: t('help.reportIssue'),
        },
      },
      areas: this.areas(),
      lang: this.kuro.data.settings.language,
      // Zeile „Aufbau der Einstellungen“ in der Darstellung (Runde 3); ein Wert des Settings Assistant geht vor.
      layout: {
        tab: this,
        value: () => this.kuro.data.settings.settingsLayout,
        onChange: async (value) => {
          const before = this.kuro.data.settings.settingsLayout;
          this.kuro.data.settings.settingsLayout = value;
          // Scheitert das Speichern, gilt weiter der gespeicherte Stand (der Baustein meldet den Fehler und zeichnet neu).
          try { await this._persistOnly(); } catch (e) { this.kuro.data.settings.settingsLayout = before; throw e; }
        },
      },
    });
  }

  getControlValue(key: string): unknown {
    const s = this.kuro.data.settings;
    return (s as unknown as Record<string, unknown>)[key];
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    const s = this.kuro.data.settings;
    switch (key) {
      case 'reduceAnimations': s.reduceAnimations = Boolean(value); break;
      case 'enableStatusBar':
        s.enableStatusBar = Boolean(value);
        await this._save();
        this.kuro.refreshStatusBar();
        return;
      case 'enableNotices': s.enableNotices = Boolean(value); break;
      case 'statusVerbose': s.statusVerbose = Boolean(value); break;
      case 'enableSidebar':
        s.enableSidebar = Boolean(value);
        await this._save();
        this.kuro.syncSidebar();
        return;
      case 'openSidebarOnStartup': s.openSidebarOnStartup = Boolean(value); break;
      case 'chatInputPosition': s.chatInputPosition = value === 'top' ? 'top' : 'bottom'; break;
      case 'enterSends': s.enterSends = Boolean(value); break;
      case 'enableChat':
        s.enableChat = Boolean(value);
        await this._save();
        // onOpen() liest enableChat nur EINMAL beim Bau der Tab-Leiste — ohne diesen
        // Aufruf bleibt eine schon offene Seitenleiste stumm, bis sie geschlossen und
        // neu geöffnet (oder Obsidian neu gestartet) wird.
        this.kuro.syncChatUI();
        this._refreshUi();
        return;

      case 'dailyFolder': s.dailyFolder = String(value).trim(); break;
      case 'weeklyFolder': s.weeklyFolder = String(value).trim(); break;
      case 'dailyDateFormat': s.dailyDateFormat = String(value).trim(); break;
      case 'weeklyDateFormat': s.weeklyDateFormat = String(value).trim(); break;

      case 'enableXpFromCheckboxes': s.enableXpFromCheckboxes = Boolean(value); break;
      case 'xpPerCheckbox': { const n = parseNumberControl(String(value), { min: 0, max: 100, integer: true }); if (n !== null) s.xpPerCheckbox = n; break; }
      case 'bonusFor50pct': { const n = parseNumberControl(String(value), { min: 0, max: 999, integer: true }); if (n !== null) s.bonusFor50pct = n; break; }
      case 'bonusFor75pct': { const n = parseNumberControl(String(value), { min: 0, max: 999, integer: true }); if (n !== null) s.bonusFor75pct = n; break; }
      case 'bonusFor90pct': { const n = parseNumberControl(String(value), { min: 0, max: 999, integer: true }); if (n !== null) s.bonusFor90pct = n; break; }
      case 'pomodoroFrontmatterKey': s.pomodoroFrontmatterKey = String(value).trim() || DEFAULT_SETTINGS.pomodoroFrontmatterKey; break;
      case 'taskMatchField': s.taskMatchField = String(value).trim(); break;
      case 'taskMatchValue': s.taskMatchValue = String(value).trim(); break;
      case 'taskStatusField': s.taskStatusField = String(value).trim() || DEFAULT_SETTINGS.taskStatusField; break;
      case 'taskDoneValues': s.taskDoneValues = String(value).trim(); break;
      case 'xpPerCompletedTask': { const n = parseNumberControl(String(value), { min: 0, max: 999, integer: true }); if (n !== null) s.xpPerCompletedTask = n; break; }
      case 'xpPerWorkSession': { const n = parseNumberControl(String(value), { min: 0, max: 999, integer: true }); if (n !== null) s.xpPerWorkSession = n; break; }
      case 'xpPerBreakSession': { const n = parseNumberControl(String(value), { min: 0, max: 999, integer: true }); if (n !== null) s.xpPerBreakSession = n; break; }
      case 'notifyXpGain': s.notifyXpGain = Boolean(value); break;
      case 'pomodoroThreshold': { const n = parseNumberControl(String(value), { min: 1, max: 99, integer: true }); if (n !== null) s.pomodoroThreshold = n; break; }
      case 'pomodoroBonus': { const n = parseNumberControl(String(value), { min: 0, max: 999, integer: true }); if (n !== null) s.pomodoroBonus = n; break; }

      case 'enableXpFromWeekly': s.enableXpFromWeekly = Boolean(value); break;
      case 'weeklyReviewKey': s.weeklyReviewKey = String(value).trim() || DEFAULT_SETTINGS.weeklyReviewKey; break;
      case 'weeklyReviewXp': { const n = parseNumberControl(String(value), { min: 0, max: 999, integer: true }); if (n !== null) s.weeklyReviewXp = n; break; }
      case 'weeklyPlanningKey': s.weeklyPlanningKey = String(value).trim() || DEFAULT_SETTINGS.weeklyPlanningKey; break;
      case 'weeklyPlanningXp': { const n = parseNumberControl(String(value), { min: 0, max: 999, integer: true }); if (n !== null) s.weeklyPlanningXp = n; break; }

      case 'enableStreaks': s.enableStreaks = Boolean(value); break;
      case 'streakQualifyThreshold': {
        const n = parseNumberControl(String(value), { min: 0, max: 1 });
        if (n !== null) s.streakQualifyThreshold = n;
        break;
      }
      case 'streakFreezeTokensPerMonth': { const n = parseNumberControl(String(value), { min: 0, max: 31, integer: true }); if (n !== null) s.streakFreezeTokensPerMonth = n; break; }
      case 'streakDayMon': s.streakDayMon = Boolean(value); break;
      case 'streakDayTue': s.streakDayTue = Boolean(value); break;
      case 'streakDayWed': s.streakDayWed = Boolean(value); break;
      case 'streakDayThu': s.streakDayThu = Boolean(value); break;
      case 'streakDayFri': s.streakDayFri = Boolean(value); break;
      case 'streakDaySat': s.streakDaySat = Boolean(value); break;
      case 'streakDaySun': s.streakDaySun = Boolean(value); break;
      case 'streakSkipKey': s.streakSkipKey = String(value).trim(); break;
      case 'streakSkipValues': s.streakSkipValues = String(value).trim(); break;

      case 'enableLore': s.enableLore = Boolean(value); break;

      case 'enableLoot': s.enableLoot = Boolean(value); break;
      case 'lootOptionsCount': { const n = parseNumberControl(String(value), { min: 1, max: 9, integer: true }); if (n !== null) s.lootOptionsCount = n; break; }

      case 'enableXpFromHabits': s.enableXpFromHabits = Boolean(value); break;

      case 'logLevel': s.logLevel = value as LogLevel; break;

      default: return;
    }
    await this._save();
  }

  /** Obsidian ruft dies beim Schließen des Tabs. Die Verbindung hält die Modell-Listen des Tabs
   *  und überlebt Neuaufbauten bewusst — ohne diesen Aufruf bliebe ein einmal als
   *  "nicht erreichbar" gemessener Endpunkt für die restliche Sitzung so stehen. */
  hide(): void {
    this.kuro.llm.hideSettings();
    super.hide();
  }

  /** Re-render the tab: `update()` re-reads getSettingDefinitions() and
   *  redraws the whole tab from the returned definitions. */
  private _refreshUi(): void {
    this.update();
  }

  /** Nur speichern, ohne Neuberechnung — für Änderungen, die den
   *  Snapshot nicht berühren (z. B. Merkzettel-Einträge). Ein voller
   *  Vault-Scan pro Tastendruck wäre hier reine Verschwendung. */
  private async _persistOnly(): Promise<void> {
    await this.kuro.persist();
  }

  private async _save(): Promise<void> {
    await this.kuro.persist();
    await this.kuro.refreshStatus(true);
  }

  /** Für Textfelder mit Wirkung auf den Snapshot: sofort speichern, erst nach der Tipp-Pause neu rechnen. */
  private async _saveTyped(): Promise<void> {
    await this.kuro.persist();
    this.kuro.refreshStatusSoon();
  }

  /* ── Bereiche — die Übersicht (Kit `settings-overview`) baut daraus die Seite: ab 20 Zeilen Menü, Unterseiten oder eine Seite. Fachbereiche zuerst
     (eigene Namen), dann fest Ablage · Darstellung · Verbindung · Erweitert (Namen aus dem Kit). */
  private areas(): SettingsArea[] {
    const lang = this.kuro.data.settings.language;
    return [
      {
        kind: 'fach', name: t('area.xp.name'),
        items: [this._xpGroup(), this._taskNotesGroup(), this._weeklyGroup(), this._habitsGroup()],
      },
      { kind: 'fach', name: t('area.streak.name'), items: [this._streakGroup()] },
      {
        kind: 'fach', name: t('area.rewards.name'),
        items: [this._loreGroup(), this._lootGroup(), this._packsGroup()],
      },
      {
        kind: 'fach', name: t('area.chat.name'),
        items: [this._chatGroup(lang), this._notesGroup()],
      },
      { kind: 'storage', items: [this._pathsGroup(), this._chatArchiveGroup(lang)] },
      { kind: 'appearance', items: [this._appearanceGroup()] },
      {
        kind: 'connection', items: [this._connectionGroup(lang)],
        // „Nicht eingerichtet“ nur, wenn der Chat an ist und es keine Quelle für Endpunkte gibt (Manager oder eine lokale Zeile).
        status: () => (this._connectionMissing() ? 'warning' : null),
        displayValue: () => (this._connectionMissing() ? t('set.connection.notSet') : ''),
      },
      { kind: 'advanced', items: [this._advancedGroup()] },
    ];
  }

  private _connectionMissing(): boolean {
    return this.kuro.data.settings.enableChat && !this.kuro.hasChatEndpointSource();
  }

  private _heading(key: string): string { return t(`settings.section.${key}`); }

  /* ── Darstellung: Animation, Statusleiste, Hinweise, Seitenleiste (ohne Überschrift, der Bereich heißt so) ── */
  private _appearanceGroup(): KuroGroup {
    return {
      type: 'group',
      items: [
        { name: t('set.reduceAnim.name'), desc: t('set.reduceAnim.desc'),
          control: { type: 'toggle', key: 'reduceAnimations' } },
        { name: t('set.statusBar.name'), desc: t('set.statusBar.desc'),
          control: { type: 'toggle', key: 'enableStatusBar' } },
        { name: t('set.notices.name'), desc: t('set.notices.desc'),
          control: { type: 'toggle', key: 'enableNotices' } },
        { name: t('set.statusVerbose.name'), desc: t('set.statusVerbose.desc'),
          control: { type: 'toggle', key: 'statusVerbose' } },
        { name: t('set.sidebarEnabled.name'), desc: t('set.sidebarEnabled.desc'),
          control: { type: 'toggle', key: 'enableSidebar' } },
        // D2: die eine Zeile aus dem Kit, Schlüssel `openSidebarOnStartup` wie bisher.
        openSidebarOnStartupSettingDefinition({ lang: this.kuro.data.settings.language }),
      ],
    };
  }

  /* ── §2 Paths ─────────────────────────────────────────── */
  private _pathsGroup(): KuroGroup {
    return {
      type: 'group',
      items: [
        { name: t('set.dailyFolder.name'), desc: t('set.dailyFolder.desc'),
          control: { type: 'folder', key: 'dailyFolder' } },
        { name: t('set.weeklyFolder.name'), desc: t('set.weeklyFolder.desc'),
          control: { type: 'folder', key: 'weeklyFolder' } },
        { name: t('set.dailyFormat.name'), desc: t('set.dailyFormat.desc'),
          control: { type: 'text', key: 'dailyDateFormat' } },
        { name: t('set.weeklyFormat.name'), desc: t('set.weeklyFormat.desc'),
          control: { type: 'text', key: 'weeklyDateFormat' } },
      ],
    };
  }

  /* ── §3 XP sources ────────────────────────────────────── */
  private _xpGroup(): KuroGroup {
    return {
      type: 'group',
      items: [
        { name: t('set.xpFromCheckboxes.name'), desc: t('set.xpFromCheckboxes.desc'),
          control: { type: 'toggle', key: 'enableXpFromCheckboxes' } },
        { name: t('set.xpPerCheckbox.name'), control: intControl('xpPerCheckbox', 0, 100) },
        { name: t('set.bonus50.name'), control: intControl('bonusFor50pct', 0, 999) },
        { name: t('set.bonus75.name'), control: intControl('bonusFor75pct', 0, 999) },
        { name: t('set.bonus90.name'), control: intControl('bonusFor90pct', 0, 999) },
        { name: t('set.pomoKey.name'), desc: t('set.pomoKey.desc'),
          control: { type: 'text', key: 'pomodoroFrontmatterKey' } },
        { name: '', render: (setting) => this._renderPomodoroFieldHint(settingBodyHost(setting)) },
        { name: t('set.pomoThreshold.name'), control: intControl('pomodoroThreshold', 1, 99) },
        { name: t('set.pomoBonus.name'), control: intControl('pomodoroBonus', 0, 999) },
      ],
    };
  }

  /**
   * Renders nothing when TaskNotes isn't installed or its field mapping
   * already matches — only draws a hint (+ one-click fix) when the
   * pomodoro bonus would otherwise silently never fire. Recomputed on
   * every settings-tab render, so it clears itself after "Übernehmen".
   */
  private _renderPomodoroFieldHint(el: HTMLElement): void {
    const s = this.kuro.data.settings;
    const info = readTaskNotesPomodoroInfo(this.app);
    const mismatch = pomodoroFieldMismatch(info, s.pomodoroFrontmatterKey);
    if (!mismatch) return;
    new Setting(el)
      .setDesc(t('set.pomoKey.mismatchHint', { key: mismatch.suggestedKey }))
      .addButton((b) => b.setButtonText(t('set.pomoKey.mismatchApply', { key: mismatch.suggestedKey }))
        .onClick(async () => {
          s.pomodoroFrontmatterKey = mismatch.suggestedKey;
          await this._save();
          this._refreshUi();
        }));
  }

  /* ── §3b Aufgaben & Pomodoro (TaskNotes-Quellen) ──────── */
  private _taskNotesGroup(): KuroGroup {
    return {
      type: 'group', heading: t('set.tn.heading'),
      items: [
        { name: t('set.tn.matchField.name'), desc: t('set.tn.matchField.desc'),
          control: { type: 'text', key: 'taskMatchField' } },
        { name: t('set.tn.matchValue.name'),
          control: { type: 'text', key: 'taskMatchValue' } },
        { name: t('set.tn.statusField.name'),
          control: { type: 'text', key: 'taskStatusField' } },
        { name: t('set.tn.doneValues.name'), desc: t('set.tn.doneValues.desc'),
          control: { type: 'text', key: 'taskDoneValues' } },
        { name: '', render: (setting) => this._renderTaskRuleSuggestion(settingBodyHost(setting)) },
        { name: t('set.tn.task.name'), desc: t('set.tn.task.desc'),
          control: intControl('xpPerCompletedTask', 0, 999) },
        { name: t('set.tn.work.name'), desc: t('set.tn.work.desc'),
          control: intControl('xpPerWorkSession', 0, 999) },
        { name: t('set.tn.break.name'), desc: t('set.tn.break.desc'),
          control: intControl('xpPerBreakSession', 0, 999) },
        { name: t('set.tn.notify.name'), desc: t('set.tn.notify.desc'),
          control: { type: 'toggle', key: 'notifyXpGain' } },
        { name: '', render: (setting) => this._renderSourcePanel(settingBodyHost(setting)) },
      ],
    };
  }

  /**
   * Bietet TaskNotes' Konfiguration als Uebernahme an — aber nur als Vorschlag.
   * Die Wahrheit bleibt die eigene Regel: gemessen am 2026-09-01 fand TaskNotes'
   * Standard 4 erledigte Aufgaben im Vault, das tatsaechlich genutzte Schema 340.
   */
  private _renderTaskRuleSuggestion(el: HTMLElement): void {
    const s = this.kuro.data.settings;
    const suggestion = taskRuleSuggestion(
      readTaskNotesConfig(this.app), taskRuleFromSettings(s),
    );
    if (!suggestion) return;
    new Setting(el)
      .setDesc(t('set.tn.suggest', {
        field: suggestion.field, value: suggestion.value, done: suggestion.doneValues,
      }))
      .addButton((b) => b.setButtonText(t('set.tn.suggestApply'))
        .onClick(async () => {
          s.taskMatchField = suggestion.field;
          s.taskMatchValue = suggestion.value;
          s.taskStatusField = suggestion.statusField;
          s.taskDoneValues = suggestion.doneValues;
          await this._save();
          this._refreshUi();
        }));
  }

  /**
   * Zeigt fuer jede Quelle, ob sie zaehlt — und wenn nicht, warum. Bewusst OHNE
   * Schalter davor: genau die Zeile "kann nie feuern" ist der Grund, warum es
   * dieses Panel gibt. Die Zustaende kommen aus derselben diagnoseSources()-
   * Funktion, auf der auch die Rechnung beruht; eine zweite Beurteilung wuerde
   * driften und beruhigend etwas anderes zeigen als das, was passiert.
   */
  private _renderSourcePanel(el: HTMLElement): void {
    const wrap = el.createDiv({ cls: 'kuro-src-panel' });
    // setHeading() statt eines eigenen <h4>: der Store-Lint verbietet manuelle
    // Ueberschriften im Einstellungs-Tab (UI-STANDARD §8).
    new Setting(wrap).setName(t('src.heading')).setHeading();
    const list = wrap.createDiv({ cls: 'kuro-src-list' });

    void this.kuro.collectTaskNotesInput().then((input) => {
      list.empty();
      for (const d of diagnoseSources(input)) {
        const detail = t(`src.reason.${d.reason}`, d.facts);
        const row = list.createDiv({ cls: 'kuro-src-row' });
        const icon = row.createSpan({ cls: `kuro-src-status ${sourceStateClass(d.state)}` });
        setIcon(icon, sourceStateIcon(d.state));
        icon.setAttribute('aria-label', detail);
        row.createSpan({ cls: 'kuro-src-name', text: t(`src.${d.id}`) });
        row.createSpan({ cls: 'kuro-src-detail', text: detail });
      }
    });
  }

  /* ── §4 Weekly ────────────────────────────────────────── */
  private _weeklyGroup(): KuroGroup {
    return {
      type: 'group', heading: this._heading('weekly'),
      items: [
        { name: t('set.xpFromWeekly.name'), desc: t('set.xpFromWeekly.desc'),
          control: { type: 'toggle', key: 'enableXpFromWeekly' } },
        { name: t('set.weeklyReviewKey.name'), control: { type: 'text', key: 'weeklyReviewKey' } },
        { name: t('set.weeklyReviewXp.name'), control: intControl('weeklyReviewXp', 0, 999) },
        { name: t('set.weeklyPlanningKey.name'), control: { type: 'text', key: 'weeklyPlanningKey' } },
        { name: t('set.weeklyPlanningXp.name'), control: intControl('weeklyPlanningXp', 0, 999) },
      ],
    };
  }

  /* ── §5 Streak ────────────────────────────────────────── */
  private _streakGroup(): KuroGroup {
    return {
      type: 'group',
      items: [
        { name: t('set.streakEnabled.name'), control: { type: 'toggle', key: 'enableStreaks' } },
        { name: t('set.streakThreshold.name'), desc: t('set.streakThreshold.desc'),
          control: { type: 'number', key: 'streakQualifyThreshold', min: 0, max: 1, step: 'any', defaultValue: DEFAULT_SETTINGS.streakQualifyThreshold } },
        { name: t('set.freezeTokens.name'), desc: t('set.freezeTokens.desc'),
          control: intControl('streakFreezeTokensPerMonth', 0, 31) },
        ...(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const).map((d) => ({
          name: t(`set.streakDay.${d}.name`),
          desc: d === 'Mon' ? t('set.streakDay.desc') : undefined,
          control: { type: 'toggle' as const, key: `streakDay${d}` },
        })),
        { name: t('set.streakSkipKey.name'), desc: t('set.streakSkipKey.desc'),
          control: { type: 'text', key: 'streakSkipKey' } },
        { name: t('set.streakSkipValues.name'), desc: t('set.streakSkipValues.desc'),
          control: { type: 'text', key: 'streakSkipValues' } },
      ],
    };
  }

  /* ── §6 Lore ──────────────────────────────────────────── */
  private _loreGroup(): KuroGroup {
    return {
      type: 'group', heading: this._heading('lore'),
      items: [
        { name: t('set.loreEnabled.name'), control: { type: 'toggle', key: 'enableLore' } },
      ],
    };
  }

  /* ── §6b Loot ─────────────────────────────────────────── */
  private _lootGroup(): KuroGroup {
    return {
      type: 'group', heading: this._heading('loot'),
      items: [
        { name: t('set.lootEnabled.name'), control: { type: 'toggle', key: 'enableLoot' } },
        { name: t('set.lootCount.name'), control: intControl('lootOptionsCount', 1, 9) },
      ],
    };
  }

  /* ── §7 Habits — the list itself is dynamic (add/remove rows), so it
     stays a single opaque render block rather than declarative controls;
     only the on/off toggle is a plain control. ─────────────────────── */
  private _habitsGroup(): KuroGroup {
    return {
      type: 'group', heading: this._heading('habits'),
      items: [
        { name: t('set.xpFromHabits.name'), desc: t('set.xpFromHabits.desc'),
          control: { type: 'toggle', key: 'enableXpFromHabits' } },
        { name: t('settings.section.habits'),
          render: (setting) => this._renderHabitList(settingBodyHost(setting)) },
      ],
    };
  }

  private _renderHabitList(containerEl: HTMLElement): void {
    const s = this.kuro.data.settings;
    s.habits.forEach((habit, idx) => {
      const setting = new Setting(containerEl);
      setting.controlEl.addClass('kuro-habit-row');
      setting
        .addText((tx) => tx.setPlaceholder(t('habit.key')).setValue(habit.key).onChange(async (v) => { habit.key = v.trim(); await this._saveTyped(); }))
        .addText((tx) => tx.setPlaceholder(t('habit.label')).setValue(habit.label).onChange(async (v) => { habit.label = v; await this._saveTyped(); }))
        .addText((tx) => tx.setPlaceholder(t('habit.xp')).setValue(String(habit.xp)).onChange(async (v) => { habit.xp = clampInt(v, 0, 999, 0); await this._saveTyped(); }))
        .addExtraButton((b) => b.setIcon('trash').setTooltip(t('habit.delete')).onClick(async () => { s.habits.splice(idx, 1); await this._save(); this._refreshUi(); }));
    });
    new Setting(containerEl)
      .addButton((b) => b.setButtonText(t('habit.add')).onClick(async () => {
        s.habits.push({ key: 'newhabit', label: t('habit.defaultLabel'), xp: 10 });
        await this._save();
        this._refreshUi();
      }));
  }

  /**
   * One row per unit inside the Packs hub: export / copy / reset for that
   * unit. Import is NOT here — it is generic (auto-detects which sections a
   * pack carries) and exists exactly once, above the library.
   */
  private _unitActions(containerEl: HTMLElement, unit: PackUnit): void {
    new Setting(containerEl)
      .setName(t(`settings.section.${unit}`))
      .addButton((b) => b.setButtonText(t('pack.action.export'))
        .onClick(() => {
          const pack = buildUnitPack(unit, this.kuro.data.settings);
          downloadJson(containerEl.ownerDocument, `kuro-${unit}.kuro.json`, pack);
        }))
      .addButton((b) => b.setButtonText(t('pack.action.copy'))
        .onClick(() => {
          const pack = buildUnitPack(unit, this.kuro.data.settings);
          // `failedMessage: null` = weiterhin still im Fehlerfall. Das ist KEINE
          // Verbesserung, sondern der unveraenderte Ist-Zustand: hier gibt es weder
          // ein Textfeld zum Markieren noch einen i18n-Key fuer einen Kopier-
          // Fehlschlag, und der englische Kit-Default ("Copy failed") waere in einer
          // sonst durchgaengig uebersetzten Oberflaeche ein sichtbarer Rueckschritt.
          // Ablose braucht zwei neue i18n-Keys (en + de) — eigene UI-Aufgabe.
          void copyToClipboard(JSON.stringify(pack, null, 2), {
            copiedMessage: t('modal.pack.export.copied'),
            failedMessage: null,
          });
        }))
      .addButton((b) => applyDestructive(b.setButtonText(t('pack.action.reset')))
        .onClick(() => { void this._resetUnitConfirmed(unit); }));
  }

  /**
   * Reset one unit to factory. Confirms first (destructive, no undo — a
   * habits reset replaces the user's own list) and reports the outcome,
   * so the click is never a silent no-op.
   */
  private async _resetUnitConfirmed(unit: PackUnit): Promise<void> {
    const label = t(`settings.section.${unit}`);
    const ok = await confirmAction(this.app, {
      title: t('pack.reset.confirmTitle', { unit: label }),
      message: t(`pack.reset.confirmBody.${unit}`),
      confirmLabel: t('pack.action.reset'),
      cancelLabel: t('modal.pack.cancel'),
    });
    if (!ok) return;
    // Lore/Loot are pack-library backed: cache AND pointer must be cleared
    // together, or the Packs section keeps showing a stale "active" badge.
    // Habits has no pointer, so it stays on the plain cache reset.
    this.kuro.data.settings = unit === 'habits'
      ? resetUnit(this.kuro.data.settings, unit)
      : resetSection(this.kuro.data.settings, unit);
    await this._save();
    new Notice(t('pack.reset.done', { unit: label }));
    this._refreshUi();
  }

  /* ── §8 Packs library: installed lore/loot packs — fully dynamic
     (variable-length library list + per-unit action rows), so it stays a
     single opaque render block. ────────────────────────────────────── */
  private _packsGroup(): KuroGroup {
    return {
      type: 'group', heading: this._heading('packs'),
      items: [
        { name: this._heading('packs'),
          render: (setting) => this._renderPacksBody(settingBodyHost(setting)) },
      ],
    };
  }

  private _renderPacksBody(el: HTMLElement): void {
    const s = this.kuro.data.settings;
    const names = activeNames(s);

    el.createEl('p', { cls: 'kuro-packs-desc', text: t('set.packs.desc') });
    el.createEl('p', { cls: 'kuro-packs-active', text: t('set.packs.activeHeading', names) });

    new Setting(el)
      .setName(t('set.packs.import.name'))
      .setDesc(t('set.packs.import.desc'))
      .addButton((b) => b.setButtonText(t('pack.action.import'))
        .onClick(() => new ImportPackModal(this.app, this.kuro, () => this._refreshUi()).open()));

    if (s.packLibrary.length === 0) {
      el.createEl('p', { cls: 'kuro-packs-empty', text: t('set.packs.empty') });
    }

    for (const pack of s.packLibrary) {
      const isLoreActive = s.activeLorePackId === pack.id;
      const isLootActive = s.activeLootPackId === pack.id;
      const badge = [isLoreActive ? 'lore' : null, isLootActive ? 'loot' : null].filter(Boolean).join(' + ');
      const label = badge ? `${pack.name} — ${t('set.packs.badge.active')}: ${badge}` : pack.name;
      new Setting(el)
        .setName(label)
        .addButton((b) => b.setButtonText(t('set.packs.activate'))
          // Nothing left to activate → greyed out. The handler re-checks the
          // same predicate, so a stale DOM click can never apply a no-op.
          .setDisabled(!canActivatePack(s, pack))
          .onClick(async () => {
            if (!canActivatePack(this.kuro.data.settings, pack)) return;
            this.kuro.data.settings = activatePack(this.kuro.data.settings, pack.id);
            await this._save();
            if (this.kuro.data.settings.enableNotices) new Notice(t('notice.pack.activated', { name: pack.name }));
            this._refreshUi();
          }))
        .addButton((b) => applyDestructive(b.setButtonText(t('set.packs.delete'))).onClick(async () => {
          const ok = await confirmAction(this.app, {
            title: t('modal.pack.delete.title'),
            message: t('modal.pack.delete.body', { name: pack.name }),
            confirmLabel: t('modal.pack.delete.confirm'),
            cancelLabel: t('modal.pack.delete.cancel'),
          });
          if (!ok) return;
          this.kuro.data.settings = deletePack(this.kuro.data.settings, pack.id);
          await this._save();
          if (this.kuro.data.settings.enableNotices) new Notice(t('notice.pack.deleted', { name: pack.name }));
          this._refreshUi();
        }));
    }

    // Per-unit row: export / copy / reset for each unit, in one regular grid.
    // Reset goes through the confirmed path (never a silent destructive click).
    el.createEl('p', { cls: 'kuro-packs-desc', text: t('set.packs.units.desc') });
    for (const unit of ['lore', 'loot', 'habits'] as const) {
      this._unitActions(el, unit);
    }
  }

  /* ── §9 Advanced ──────────────────────────────────────── */
  private _advancedGroup(): KuroGroup {
    return {
      type: 'group',
      items: [
        { name: t('set.about.version', { v: this.kuro.manifest.version }),
          render: (setting) => { setting.addButton((b) => b.setButtonText(t('set.about.docs'))
            .onClick(() => new HelpModal(this.app, this.kuro).open())); } },
        { name: t('set.advanced.showWelcome'),
          render: (setting) => { setting.addButton((b) => b.setButtonText(t('set.advanced.showWelcomeBtn'))
            .onClick(() => new WelcomeModal(this.app, this.kuro).open())); } },
        { name: t('set.advanced.logLevel.name'),
          control: { type: 'dropdown', key: 'logLevel', options: { off: 'off', error: 'error', info: 'info', debug: 'debug' } } },
        // Spells out that export/import/reset below are the whole-state backup, so they
        // don't read as yet another pack import/export (the confusion the Packs hub resolves).
        { name: '', render: (setting) => { settingBodyHost(setting).createEl('p', { cls: 'kuro-packs-desc', text: t('set.advanced.dataScope') }); } },
        { name: t('set.advanced.export'),
          render: (setting) => { setting.addButton((b) => b.setButtonText(t('btn.export'))
            .onClick(() => void exportData(this.app, this.kuro))); } },
        { name: t('set.advanced.import'),
          render: (setting) => { setting.addButton((b) => b.setButtonText(t('btn.import'))
            .onClick(() => void importData(this.app, this.kuro))); } },
        { name: t('set.advanced.reset'),
          render: (setting) => { setting.addButton((b) => applyDestructive(b.setButtonText(t('btn.reset')))
            .onClick(() => void resetData(this.app, this.kuro))); } },
      ],
    };
  }

  /* ── §12 Companion-Chat ───────────────────────────────── */
  private _chatGroup(lang: Lang): KuroGroup {
    return {
      type: 'group',
      items: [
        { name: t('set.enableChat.name'), desc: t('set.enableChat.desc'),
          control: { type: 'toggle', key: 'enableChat' } },
        { name: t('set.chatDailyContext.name'), desc: t('set.chatDailyContext.desc'),
          control: { type: 'dropdown', key: 'chatDailyContext', options: {
            none: t('set.chatDailyContext.none'),
            tasks: t('set.chatDailyContext.tasks'),
            full: t('set.chatDailyContext.full'),
          } } },
        { name: t('set.dailyNumberFields.name'), desc: t('set.dailyNumberFields.desc'),
          control: { type: 'text', key: 'dailyNumberFields' } },
        { name: t('set.chatDailyContext.preview'),
          render: (setting) => this._renderContextPreview(settingBodyHost(setting)) },
        { name: t('set.chatPersona.name'), desc: t('set.chatPersona.desc'),
          control: { type: 'text', key: 'chatPersonaOverride' } },
        // Die zwei Eingabe-Zeilen aus dem Kit (E2). „Enter sendet“ wirkt sofort, die Position beim nächsten Öffnen (so sagt es die Zeile).
        ...chatInputSettingDefinitions({ keys: { inputPosition: 'chatInputPosition', enterSends: 'enterSends' }, strings: { lang } }),
        // UI-STANDARD §8 „Links und Bilder in Antworten“: der Schalter für `obsidian://`-Links aus dem Kit, aus; das Chat-Fenster liest ihn je Antwort
        // (Getter). Der zweite Kit-Schalter („Lokale Bilder anzeigen“) fehlt mit Absicht: im Kit-Chat-Fenster waren Bilder aus dem Vault schon vorher
        // Text (Kit-MIGRATION 0.70.0), er wirkte nie (gemessen Welle 28) und ist gestrichen.
        ...linkSettingDefinitions({
          allowObsidianLinks: this.kuro.data.settings.allowObsidianLinks,
          allowLocalImages: false,
          strings: { lang },
          onChange: async (key, value) => {
            if (key !== 'allowObsidianLinks') return;
            this.kuro.data.settings.allowObsidianLinks = value;
            await this._save();
          },
        }).slice(0, 1),
      ],
    };
  }

  /* ── Verbindung: Quelle, Liste und Abschnitt „Anfrage“ (Denkstufe, Temperatur & Co.) zeichnet die Verbindung in
     einem Zug — der Tab ist rein deklarativ, deshalb hängt das Ganze als `render`-Zeile in der Gruppe.
     `aliases`: ohne lesbaren Wert wäre der Abschnitt in der Suche unauffindbar. ─────────────────── */
  private _connectionGroup(lang: Lang): KuroGroup {
    return {
      type: 'group',
      items: [
        { name: t('set.chatEndpoints.name'),
          aliases: ['endpoint', 'request', 'temperature', 'thinking', 'sampling'],
          // Chat aus sagt „keine Netzverbindung“: die Verbindung löst beim Zeichnen auf und prüft die Endpunkte, also dann gar nicht zeichnen.
          render: (setting) => {
            if (!this.kuro.data.settings.enableChat) { setting.setDesc(t('set.connection.chatOff')); return; }
            this.kuro.llm.renderSettings(settingBodyHost(setting).createDiv(), { lang });
          } },
      ],
    };
  }

  /* ── §12b Vergangene Chats ────────────────────────────── */
  /** Ordner und Aufbewahrung des Verlaufs (Texte und Prüfung des Ordners kommen aus dem Kit, `chat-archive-settings`). Vorgabe 0: aus. */
  private _chatArchiveGroup(lang: Lang): KuroGroup {
    return {
      type: 'group', heading: resolveChatArchiveStrings({ lang }).settingsHeading,
      items: chatArchiveSettingDefinitions({
        app: this.app,
        folder: this.kuro.data.settings.chatFolder,
        keep: this.kuro.data.settings.chatKeep,
        defaultFolder: `${this.kuro.manifest.name}/Chats`,
        configDir: this.app.vault.configDir,
        strings: { lang },
        onChange: async (key, value) => {
          const s = this.kuro.data.settings;
          if (key === 'folder') s.chatFolder = String(value);
          else s.chatKeep = Number(value);
          await this._save();
          // Die Aufbewahrung entscheidet, ob der Verlauf-Knopf des Chat-Fensters da ist: die offenen Fenster zeichnen nach.
          if (key === 'keep') this.kuro.syncChatArchive();
        },
      }),
    };
  }

  /**
   * Transparenz-Vorschau: ruft DIESELBE Funktion wie der Prompt-Bau
   * (buildDailyExtract → renderDailyExtract). Eine nachgebaute Vorschau
   * würde driften und beruhigend etwas anderes zeigen, als gesendet wird.
   */
  private _renderContextPreview(containerEl: HTMLElement): void {
    const text = renderDailyExtract(
      buildDailyExtract(this.kuro.lastDailyText, this.kuro.data.settings),
    );
    containerEl.createDiv({
      cls: 'kuro-settings-label',
      text: t('set.chatDailyContext.preview'),
    });
    containerEl.createEl('pre', {
      cls: 'kuro-context-preview',
      text: text === '' ? t('set.chatDailyContext.previewEmpty') : text,
    });
  }

  /* ── §13 Merkzettel ───────────────────────────────────── */
  private _notesGroup(): KuroGroup {
    return {
      type: 'group', heading: this._heading('notes'),
      items: [
        { name: t('settings.section.notes'), desc: t('notes.desc', { max: MAX_NOTES }),
          render: (setting) => this._renderNotesList(settingBodyHost(setting)) },
      ],
    };
  }

  private _renderNotesList(containerEl: HTMLElement): void {
    const notes = this.kuro.data.kuroNotes;

    notes.forEach((note, idx) => {
      new Setting(containerEl)
        .addText((tx) => tx.setPlaceholder(t('notes.placeholder')).setValue(note)
          .onChange(async (v) => { notes[idx] = normalizeNote(v); await this._persistOnly(); }))
        .addExtraButton((b) => b.setIcon('trash').setTooltip(t('notes.delete'))
          .onClick(async () => {
            notes.splice(idx, 1);
            await this._persistOnly();
            this._refreshUi();
          }));
    });

    // Voll heisst voll: der Knopf wird deaktiviert, statt still den ältesten
    // Eintrag zu verwerfen. Ein Merkzettel, der heimlich vergisst, ist
    // schlimmer als einer, der voll ist.
    const addable = canAddNote(notes);
    const row = new Setting(containerEl);
    if (!addable) row.setDesc(t('notes.full'));
    row.addButton((b) => {
      b.setButtonText(t('notes.add')).setDisabled(!addable).onClick(async () => {
        // Prädikat erneut prüfen: ein veralteter DOM-Klick darf nie durchschlagen.
        if (!canAddNote(this.kuro.data.kuroNotes)) return;
        this.kuro.data.kuroNotes.push('');
        await this._persistOnly();
        this._refreshUi();
      });
    });
  }
}
