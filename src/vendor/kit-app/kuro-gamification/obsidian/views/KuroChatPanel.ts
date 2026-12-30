// vendored from obsidian-kit@0.172.0, src/apps/kuro-gamification/obsidian/views/KuroChatPanel.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   Der Wirt des Chat-Fensters (obsidian-kit `buildChatWindow`,
   UI-STANDARD §8 Baustein 12) und der Modellzeile (`buildModelBar`,
   Baustein 15) im Chat-Tab der Sidebar.

   Hier steht nur, was Kuro selbst sagt: die Kontextzeile, der
   Einrichtungs-Hinweis und das Anbinden von Senden, Verlauf und
   „merk dir“. Verlauf, Eingabe, Abbruch, Fehlerzeile, Kopieren,
   der Verlauf vergangener Chats, der Gedankenblock (reiner Text)
   und Markdown (Neutralisierung, Stream-Schreiber) trägt das Kit.

   Aufbau seit Kit 0.74.0: die Kontextzeile steht im Einschub `header`
   über dem Gespräch, die Modellzeile im Einschub `composer` als
   DIREKTES Kind (das Fenster hebt sie von dort in den Composer; in
   einem Wrapper bliebe sie liegen, und der kompakte Composer griffe
   nicht).

   Die Kontext-Zeile ruft dieselbe Funktion wie der Prompt-Bau
   (renderDailyExtract) — eine nachgebaute Vorschau würde driften
   und beruhigend etwas anderes zeigen, als gesendet wird.
   ========================================================== */
import type { App } from 'obsidian';
import type { Lang } from '../../core/types';
import { t } from '../../core/i18n';
import { renderDailyExtract, type DailyExtract } from '../../core/llm/kuroContext';
import { EMPTY_CHAT, type ChatHistory, type ChatModelMessage } from '../../../../kit/chat-history';
import type { ChatArchive } from '../../../../kit/chat-archive-store';
import {
  buildChatWindow,
  type ChatSendHandlers,
  type ChatSendResult,
  type ChatWindow,
} from '../../../../kit-obsidian/chat-window';
import { buildModelBar, type ModelBar, type ModelBarConnection } from '../../../../kit-obsidian/model-bar';
import { buildKodaHandoffButton, type KodaHandoffButton } from '../../../../kit-obsidian/koda-handoff';
import { formatHandoffTranscript, type HandoffMessage } from '../../../../kit/koda-handoff-source';
import type { ThinkingControlOptions } from '../../../../kit-obsidian/thinking-control';

export interface ChatPanelDeps {
  app: App;
  /** Teilmenge der Verbindung, die die Modellzeile braucht (Modelle, Wechsel, laufendes Modell). */
  llm: ModelBarConnection;
  /** Der Verlauf vergangener Chats (Kit-Speicher): eine `.json` je Gespräch im Ordner der Einstellung, Aufbewahrung 0 = aus. */
  archive: ChatArchive;
  /** Der Verlauf lebt im Plugin (Speicher, nie auf Platte); das Fenster bekommt ihn beim Bau zurück. */
  initial: ChatHistory;
  onChange(history: ChatHistory): void;
  send(messages: readonly ChatModelMessage[], h: ChatSendHandlers): Promise<ChatSendResult>;
  /** „merk dir: …“ ist ein Merkzettel-Eintrag, keine Frage ans Modell: `true`, wenn die Nachricht damit erledigt ist. */
  handleCommand(text: string): boolean;
  contextInfo(): DailyExtract;
  /** Gibt es eine Quelle für Chat-Endpunkte (Manager oder lokale Zeile)? Ohne zeigt das Fenster den Einrichtungs-Hinweis. */
  hasEndpoint(): boolean;
  /** Linkschutz der Antworten (Einstellung „obsidian://-Links erlauben“); das Fenster liest ihn je Antwort, ein Umschalten wirkt ohne Neuaufbau. */
  linkOptions(): { allowObsidianLinks: boolean };
  openSettings(): void;
  /** Denkstufe in der Modellzeile (dieselben Optionen wie in den übrigen Chat-Apps); der Befehl „Denken umschalten“ wirkt auf diese Zeile. */
  thinking: Omit<ThinkingControlOptions, 'containerEl'>;
  /** Die zwei Eingabe-Einstellungen. „Enter sendet“ liest das Fenster je Taste, die Position beim Bau und bei `win.refresh()`. */
  inputPosition(): 'bottom' | 'top';
  enterSends(): boolean;
  /** Rendert Markdown in ein Element (Obsidians `MarkdownRenderer` — braucht `App` und eine Component, beides gehört der View). */
  renderMarkdown(el: HTMLElement, markdown: string): Promise<void>;
}

function sentWithoutNotes(meta: unknown): boolean {
  return typeof meta === 'object' && meta !== null && (meta as { notes?: unknown }).notes === false;
}

/** Naht für Tests: das Fake-DOM trägt keinen MutationObserver. Produktiv bleibt der dom-guard des Kit-Schreibers an. */
export interface ChatPanelOptions {
  domGuard?: boolean;
}

export class KuroChatPanel {
  private win: ChatWindow | null = null;
  private bar: ModelBar | null = null;
  private handoff: KodaHandoffButton | null = null;
  /** Der Verlauf, wie das Fenster ihn zuletzt gemeldet hat (Quelle für „In Koda weiterreden“). */
  private current: ChatHistory = EMPTY_CHAT;
  private ctxSummaryEl: HTMLElement | null = null;
  private ctxBodyEl: HTMLElement | null = null;
  /** Zustand von `hasEndpoint()` beim letzten Zeichnen: nur ein Wechsel zeichnet das Fenster neu (`refresh()` baut den Kopf neu). */
  private endpointOk = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly lang: Lang,
    private readonly deps: ChatPanelDeps,
    private readonly opts: ChatPanelOptions = {},
  ) {}

  /** Baut das Fenster in den Wirt; ein zweiter Aufruf baut neu (der Verlauf kommt aus `deps.initial`). */
  build(): void {
    this.win?.destroy();
    this.bar?.destroy();
    this.win = null;
    this.bar = null;
    this.host.empty();
    // Der Wirt braucht eine begrenzte Höhe, sonst rollt der Verlauf nicht (Kit-Falle); die Regel steht in der styles.css.
    this.host.addClass('kuro-chat-host');
    this.endpointOk = this.deps.hasEndpoint();
    const d = this.deps;
    this.current = d.initial;
    this.win = buildChatWindow(this.host, {
      cls: 'kuro-chat',
      strings: { lang: this.lang, placeholder: t('chat.placeholder') },
      // Der Name gehört zur Figur, also dem Wirt: das Kit bringt keine Texte dafür mit.
      labels: { user: t('chat.you'), assistant: t('chat.kuro') },
      send: (messages, h) => d.send(messages, h),
      render: (el, markdown) => d.renderMarkdown(el, markdown),
      enterSends: () => d.enterSends(),
      inputPosition: () => d.inputPosition(),
      header: (el) => this.drawHeader(el),
      composer: (el) => this.drawComposer(el),
      beforeSubmit: (text) => this.beforeSubmit(text),
      empty: {
        when: () => !this.endpointOk,
        title: t('chat.setup.title'),
        text: t('chat.setup.body'),
        cta: { label: t('chat.setup.openSettings'), onClick: () => { d.openSettings(); } },
      },
      initial: d.initial,
      onChange: (h) => { this.current = h; d.onChange(h); this.handoff?.update(); },
      // Die Zeile sperrt sich während eines Laufs und gibt sich danach frei.
      onRunChange: () => { this.bar?.update(); this.handoff?.update(); },
      // Lokale Bilder bleiben aus: im Chat-Fenster waren sie schon vorher Text (Kit-MIGRATION 0.70.0), der Schalter dafür ist gestrichen.
      domGuard: this.opts.domGuard ?? (() => ({ ...d.linkOptions(), allowLocalImages: false })),
      archive: { store: d.archive, app: d.app, model: () => d.llm.modelInUse(), thinking: () => d.thinking.current() },
    });
  }

  private beforeSubmit(text: string): boolean {
    if (!this.deps.handleCommand(text)) return true;
    // Der Entwurf bliebe sonst stehen („merk dir …“ im Feld); hier, vor dem `false`, ist das Fenster noch beteiligt.
    this.win?.setDraft('');
    return false;
  }

  /** Der Kopf trägt nur die Kontextzeile: sie hat keine Abmeldung und kein Netz, jede Zeichnung des Kopfs ist billig. */
  private drawHeader(el: HTMLElement): void {
    this.ctxSummaryEl = null;
    this.ctxBodyEl = null;
    // Ohne Endpunkt-Quelle geht keine Frage hinaus, also auch kein Kontext; das Kit blendet den Kopf dann nicht selbst aus.
    if (!this.endpointOk) return;
    this.drawContextLine(el);
  }

  /** Die Modellzeile, als direktes Kind des Einschubs (das Fenster hebt sie in den Composer). Das Kit ruft die Rückgabe vor der nächsten
   *  Zeichnung des Einschubs und bei `destroy()`: die Zeile gibt sich dort frei. Der Einschub zeichnet nur bei `win.refresh()` neu,
   *  also bei einem Wechsel des Endpunkt-Zustands; die Kontextzeile im Kopf lädt dabei keine Modell-Liste.
   *  Ohne Endpunkt-Quelle (weder Manager noch lokale Zeile) gibt es nichts zu wählen, also keine Modellzeile; „In Koda weiterreden“ bleibt, denn das Gespräch bleibt stehen. */
  private drawComposer(el: HTMLElement): () => void {
    const bar = !this.endpointOk ? null : buildModelBar({
      app: this.deps.app,
      containerEl: el,
      llm: this.deps.llm,
      label: t('chat.tab.chat'),
      strings: { lang: this.lang },
      thinking: this.deps.thinking,
      disabled: () => this.win?.running() ?? false,
    });
    this.bar = bar;
    this.handoff = buildKodaHandoffButton(el, { app: this.deps.app, lang: this.lang, from: 'Kuro', text: () => this.handoffText(), paths: () => this.handoffPaths() });
    return () => {
      this.handoff = null;
      bar?.destroy();
      if (this.bar === bar) this.bar = null;
    };
  }

  /** Fragen und fertige Antworten; weder Persona noch Kontext noch Merkzettel. */
  private handoffText(): string {
    const messages = this.current.entries.flatMap((e): HandoffMessage[] =>
      e.kind === 'user' ? [{ role: 'user' as const, content: e.text }]
        : e.kind === 'assistant' && e.state === 'done' ? [{ role: 'assistant' as const, content: e.text }] : []);
    return formatHandoffTranscript(messages, { user: t('chat.you'), assistant: t('chat.kuro') });
  }

  /** `[]` nur, wenn jede Antwort nachweislich ohne Kontext aus Notizen entstand (`KuroAnswerMeta`). Stand und Tagesauszug ziehen aus vielen Notizen
   *  (XP und Serie aus allen Tages- und Wochennotizen): deren Pfade kennt der Chat nicht, also unbekannt. */
  private handoffPaths(): string[] | undefined {
    const free = this.current.entries.every((e) => e.kind !== 'assistant' || e.state !== 'done' || sentWithoutNotes(e.meta));
    return free ? [] : undefined;
  }

  private contextLabel(info: DailyExtract): string {
    return info.mode === 'none'
      ? t('chat.contextNone')
      : info.mode === 'full'
        ? t('chat.contextFull')
        : info.numbers.length > 0
          ? t('chat.contextToggleNumbers', {
              tasks: info.tasks.length,
              habits: info.habits.length,
              numbers: info.numbers.length,
            })
          : t('chat.contextToggle', {
              tasks: info.tasks.length,
              habits: info.habits.length,
            });
  }

  private contextBody(info: DailyExtract): string {
    const body = renderDailyExtract(info);
    return body === '' ? t('set.chatDailyContext.previewEmpty') : body;
  }

  private drawContextLine(el: HTMLElement): void {
    const info = this.deps.contextInfo();
    const details = el.createEl('details', { cls: 'kuro-chat-context' });
    this.ctxSummaryEl = details.createEl('summary', {
      cls: 'kuro-chat-context-summary',
      text: this.contextLabel(info),
    });
    this.ctxBodyEl = details.createEl('pre', {
      cls: 'kuro-chat-context-body',
      text: this.contextBody(info),
    });
  }

  /** Kontextzeile und Vorschau aus dem aktuellen Stand neu schreiben — ohne das Fenster neu zu zeichnen (Verlauf, Scrollposition,
   *  ein laufender Stream und der Zustand des Ausklappers bleiben stehen; `win.refresh()` baut den Kopf neu). */
  refreshContext(): void {
    if (this.ctxSummaryEl === null || this.ctxBodyEl === null) return;
    const info = this.deps.contextInfo();
    this.ctxSummaryEl.setText(this.contextLabel(info));
    this.ctxBodyEl.setText(this.contextBody(info));
  }

  /** Nach Änderungen an Endpunkt, Modell oder Einstellungen. Wechselt der Endpunkt-Zustand (Einrichtung ↔ Chat), zeichnet das Fenster
   *  neu; sonst genügt die Modellzeile. `models`: auch die Modell-Liste neu laden (Endpunkt oder Liste der Endpunkte hat sich geändert). */
  refresh(opts: { models?: boolean } = {}): void {
    const now = this.deps.hasEndpoint();
    if (now !== this.endpointOk) {
      this.endpointOk = now;
      this.win?.refresh();
      return;
    }
    this.bar?.update();
    if (opts.models === true) void this.bar?.refresh();
    this.refreshContext();
  }

  /** Sendet eine Frage wie die Eingabe (Treiber und Test); ohne Text die Eingabe. */
  async submit(text?: string): Promise<void> {
    await this.win?.submit(text);
  }

  /** „Neu“ des Fensters: leert den Verlauf und bricht einen laufenden Lauf ab. */
  clear(): void {
    this.win?.clear();
  }

  abort(): void {
    this.win?.abort();
  }

  /** Befehl „Start new chat“: dasselbe wie der Neu-Knopf des Fensters (mit Verlauf legt es ab, ohne leert es). Gesperrt im Lauf. */
  newChat(): void {
    if (this.win === null || this.win.running()) return;
    this.win.clear();
  }

  /** Befehl „Open past chats…“. Ohne Verlauf, im Lauf und im Leerzustand tut das Fenster nichts. */
  openArchive(): void {
    this.win?.openArchive();
  }

  /** Nach einer geänderten Aufbewahrung folgt der Verlauf-Knopf des Fensters (`refresh()` zeichnet Kopf und Einschub, nie das Textfeld). */
  refreshArchive(): void {
    this.win?.refresh();
  }

  /** Die Modellzeile des Fensters, `null` im Leerzustand und nach dem Abbau (Ziel des Befehls „Denken umschalten“). */
  modelBar(): ModelBar | null {
    return this.bar;
  }

  history(): ChatHistory | null {
    return this.win?.history() ?? null;
  }

  /** Bricht einen laufenden Lauf ab und trennt Fenster und Modellzeile; die View ruft es beim Schließen. */
  destroy(): void {
    this.win?.destroy();
    this.bar?.destroy();
    this.win = null;
    this.bar = null;
    this.handoff = null;
    this.ctxSummaryEl = null;
    this.ctxBodyEl = null;
  }
}
