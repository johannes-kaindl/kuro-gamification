// vendored from obsidian-kit@0.174.0, src/apps/kuro-gamification/obsidian/views/KuroSidebarView.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   KuroSidebarView — ItemView mit Toolbar, Loot-Knopf und
   Status-Snapshot; optional mit Chat-Tab. Sitzt am Desktop in der
   rechten Seitenleiste, auf dem Handy als Tab im Hauptbereich
   (`KuroApp.activateSidebar`).

   Wo die Ansicht baut: in `contentEl` (dem `.view-content` des Blatts), nicht in
   `containerEl`. Nur dort findet `markChatHost` des Kit-Fensters seinen Host und
   setzt auf dem Handy im Hauptbereich den Abstand zur schwebenden Leiste (Welle 30).

   Werkzeugleiste und Chat-Tab: „Neu berechnen“ und „Loot einlösen“
   gehören zum Status. Die Leiste liegt ausserhalb des Hubs, deshalb
   trägt die Wurzel `is-chat-tab`, solange der Chat-Tab offen ist
   (`onShow`/`onHide` des Chat-Panels); die `.is-mobile`-Regel der
   styles.css blendet sie dann aus (Handy: rund 55 px mehr für den
   Chat). Am Desktop bleibt sie.

   Tab-Aufbau (load-bearing): Die Tab-Leiste ist der Kit-Hub
   (buildHubInto, „mount-once“): Status- und Chat-Body existieren
   DAUERHAFT im DOM, der Hub blendet den inaktiven nur aus.
   renderSnapshot() leert deshalb ausschliesslich den Status-Body.
   Läge der Chat im selben Container, risse ihn der 800-ms-Refresh
   (vault.modify → refreshStatus) bei jedem Tastendruck in einer
   beliebigen Notiz weg — samt Verlauf und Eingabe-Entwurf.
   ========================================================== */
import { ItemView, MarkdownRenderer, type WorkspaceLeaf, setIcon } from 'obsidian';
import { letModEnterThrough } from '../../../../kit-obsidian/mod-enter';
import type { KuroApp } from '../app';
import { KuroStatusRenderer } from './KuroStatusRenderer';
import { KuroChatPanel } from './KuroChatPanel';
import type { ModelBar } from '../../../../kit-obsidian/model-bar';
import { buildDailyExtract } from '../../core/llm/kuroContext';
import type { ChatHistory } from '../../../../kit/chat-history';
import { buildHubInto, type HubController, type HubPanel } from '../../../../kit-obsidian/hub';
import { t } from '../../core/i18n';
import type { Lang } from '../../core/types';

export const VIEW_TYPE_KURO = 'kuro-status-view';

export type KuroTab = 'status' | 'chat';

export class KuroSidebarView extends ItemView {
  statusBodyEl: HTMLElement | null = null;
  chatBodyEl: HTMLElement | null = null;
  /** Wurzel der Ansicht (Werkzeugleiste + Hub bzw. Status); trägt `is-chat-tab`, solange der Chat-Tab offen ist. */
  rootEl: HTMLElement | null = null;
  /** Wurzel des Hubs (Tab-Leiste + Panels); nur bei aktivem Chat vorhanden. */
  hubEl: HTMLElement | null = null;

  private hub: HubController<KuroTab> | null = null;
  private chatPanel: KuroChatPanel | null = null;
  /** Der Verlauf DIESES Blatts. `syncChatUI()` baut jede Ansicht neu (`onOpen()`), und jedes Blatt führt sein eigenes Gespräch
   *  (Entscheidung Johannes 2026-10-25): der Neubau nimmt diesen Stand, nicht `plugin.chatHistory`, das nur den Verlauf des zuletzt
   *  schreibenden Blatts hält. `null`, bis das Blatt zum ersten Mal baut: dann gilt der Startstand des Plugins. */
  private ownHistory: ChatHistory | null = null;

  constructor(leaf: WorkspaceLeaf, private readonly plugin: KuroApp) {
    super(leaf);
  }

  getViewType(): string { return VIEW_TYPE_KURO; }
  getDisplayText(): string { return t('sidebar.title'); }
  getIcon(): string { return 'terminal'; }

  get activeTab(): KuroTab { return this.hub?.currentTab() ?? 'status'; }

  /** Baut sofort; die Zusage ist die Signatur von Obsidian, ein Wurf wird zur Ablehnung. */
  onOpen(): Promise<void> {
    letModEnterThrough(this);
    return new Promise((resolve) => { this.buildView(); resolve(); });
  }

  private buildView(): void {
    // syncChatUI ruft onOpen() auf einer schon offenen View erneut: das alte Chat-Panel
    // (Timer, Stream) muss vorher weg, sonst bleibt es verwaist.
    this.teardown();
    this.contentEl.empty();
    const lang = this.plugin.data.settings.language;
    const chatOn = this.plugin.data.settings.enableChat;
    const root = this.contentEl.createDiv({ cls: 'kuro-view-root' });
    this.rootEl = root;

    /* toolbar */
    const toolbar = root.createDiv({ cls: 'kuro-toolbar' });
    const refreshBtn = toolbar.createEl('button', { cls: 'kuro-btn', attr: { 'aria-label': t('sidebar.refresh') } });
    setIcon(refreshBtn, 'refresh-cw');
    refreshBtn.appendText(` ${t('sidebar.refresh')}`);
    refreshBtn.addEventListener('click', () => { void this.plugin.refreshStatus(true); });

    const redeemBtn = toolbar.createEl('button', { cls: 'kuro-btn kuro-btn-primary' });
    setIcon(redeemBtn, 'gift');
    redeemBtn.appendText(` ${t('sidebar.redeem')}`);
    redeemBtn.addEventListener('click', () => this.plugin.openRedeemModal());

    if (chatOn) {
      /* Tab-Leiste = Kit-Hub, nur bei aktivem Chat; sonst sieht die View aus wie bisher.
         Der Hub bekommt ein eigenes Div, damit die Werkzeugleiste darüber stehen bleibt. */
      this.hubEl = root.createDiv({ cls: 'kuro-hub' });
      this.hub = buildHubInto<KuroTab>(this.hubEl, this.makePanels(lang), 'status');
    } else {
      this.statusBodyEl = root.createDiv({ cls: 'kuro-view-body' });
    }

    this.renderSnapshot();
  }

  onClose(): Promise<void> {
    return new Promise((resolve) => {
      this.teardown();
      this.contentEl.empty();
      resolve();
    });
  }

  /** Beide Panels bleiben für die Lebensdauer der View gemountet (Kit-Vertrag „mount-once“). */
  private makePanels(lang: Lang): HubPanel<KuroTab>[] {
    const status: HubPanel<KuroTab> = {
      id: 'status',
      get label() { return t('chat.tab.status'); },
      icon: 'activity',
      mount: (el) => { this.statusBodyEl = el.createDiv({ cls: 'kuro-view-body' }); },
      destroy: () => {},
    };
    const chat: HubPanel<KuroTab> = {
      id: 'chat',
      get label() { return t('chat.tab.chat'); },
      icon: 'message-square',
      mount: (el) => {
        this.chatBodyEl = el.createDiv({ cls: 'kuro-view-body kuro-chat-body' });
        const plugin = this.plugin;
        // Das erste Mal baut das Blatt aus dem Startstand des Plugins und merkt ihn sich als seinen eigenen.
        this.ownHistory ??= plugin.chatHistory;
        this.chatPanel = new KuroChatPanel(this.chatBodyEl, lang, {
          app: this.app,
          llm: plugin.llm,
          archive: plugin.archive,
          initial: this.ownHistory,
          onChange: (h) => { this.ownHistory = h; plugin.chatHistory = h; },
          send: (messages, h) => plugin.sendChat(messages, h),
          handleCommand: (text) => plugin.handleChatCommand(text),
          contextInfo: () => buildDailyExtract(plugin.lastDailyText, plugin.data.settings),
          hasEndpoint: () => plugin.hasChatEndpointSource(),
          linkOptions: () => ({ allowObsidianLinks: plugin.data.settings.allowObsidianLinks }),
          openSettings: () => plugin.openOwnSettings(),
          thinking: plugin.chatThinking(),
          inputPosition: () => plugin.data.settings.chatInputPosition,
          enterSends: () => plugin.data.settings.enterSends,
          // Die View ist die Component, an der die gerenderten Blöcke hängen: schließt sie, räumt
          // Obsidian deren Listener und eingebettete Kinder mit ab. Neutralisiert wird im Kit-Fenster.
          renderMarkdown: (el2, md) => MarkdownRenderer.render(this.app, md, el2, '', this),
        });
        this.chatPanel.build();
      },
      onShow: () => { this.rootEl?.addClass('is-chat-tab'); },
      onHide: () => { this.rootEl?.removeClass('is-chat-tab'); },
      destroy: () => { this.chatPanel?.destroy(); },
    };
    return [status, chat];
  }

  private teardown(): void {
    this.hub?.destroy();
    if (!this.hub) this.chatPanel?.destroy();
    this.hub = null;
    this.hubEl = null;
    this.rootEl = null;
    this.statusBodyEl = null;
    this.chatBodyEl = null;
    this.chatPanel = null;
  }

  /** Einen von außen gesetzten Verlauf übernehmen (Plugin: `setChatHistory`); der nächste Bau zeigt ihn. */
  adoptHistory(history: ChatHistory): void {
    this.ownHistory = history;
  }

  /** Chat-Fenster an den Stand von Endpunkt und Modell anpassen (Einrichtungs-Hinweis ↔ Chat, Modellzeile). */
  refreshChat(opts: { models?: boolean } = {}): void {
    this.chatPanel?.refresh(opts);
  }

  /** Offen und sichtbar: das Chat-Fenster steht da und der Chat-Tab ist der aktive (nur dann wirken die Befehle des Chats). */
  chatTabOpen(): boolean {
    return this.chatPanel !== null && this.activeTab === 'chat';
  }

  /** Die Modellzeile des Chat-Fensters (Befehl „Denken umschalten“). */
  modelBar(): ModelBar | null {
    return this.chatPanel?.modelBar() ?? null;
  }

  /** Befehl „Start new chat“. */
  newChat(): void {
    this.chatPanel?.newChat();
  }

  /** Befehl „Open past chats…“. */
  openArchive(): void {
    this.chatPanel?.openArchive();
  }

  /** Die Aufbewahrung des Verlaufs hat sich geändert: der Verlauf-Knopf folgt. */
  refreshChatArchive(): void {
    this.chatPanel?.refreshArchive();
  }

  /** Kontextzeile nachziehen, nachdem `plugin.lastDailyText` neu gelesen wurde. */
  refreshChatContext(): void {
    this.chatPanel?.refreshContext();
  }

  showTab(id: KuroTab): void {
    this.hub?.setTab(id);
  }

  /** Zeichnet den STATUS-Body neu. Fasst den Chat-Body nie an — s. Dateikopf. */
  renderSnapshot(): void {
    if (!this.statusBodyEl) return;
    const snap = this.plugin.data.lastSnapshot;
    if (!snap) {
      this.statusBodyEl.empty();
      const empty = this.statusBodyEl.createDiv({ cls: 'kuro-empty' });
      empty.createEl('h3', { text: t('sidebar.empty.setup.title') });
      const ul = empty.createEl('ul');
      ul.createEl('li', { text: t('sidebar.empty.setup.dailyFolder', { path: this.plugin.data.settings.dailyFolder }) });
      ul.createEl('li', { text: t('sidebar.empty.setup.xp') });
      ul.createEl('li', { text: t('sidebar.empty.setup.checkbox') });
      const btn = empty.createEl('button', { cls: 'kuro-btn kuro-btn-primary', text: t('sidebar.empty.setup.openSettings') });
      btn.addEventListener('click', () => this.plugin.openOwnSettings());
      return;
    }
    KuroStatusRenderer.render(this.statusBodyEl, snap, this.plugin.data.settings, {
      mode: 'full',
      showLoot: true,
      showLore: true,
      showBreakdown: this.plugin.data.settings.statusVerbose,
    });
  }
}
