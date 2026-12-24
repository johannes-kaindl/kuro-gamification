// vendored from obsidian-kit@0.164.6, src/apps/kuro-gamification/obsidian/commands/registerCommands.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   registerCommands — wires up Plugin.addCommand for everything
   surfaced via the command palette.
   ========================================================== */
import { MarkdownView, Notice, type Editor } from 'obsidian';
import type { KuroApp } from '../app';
import { LoreRevealModal } from '../modals/LoreRevealModal';
import { AdjustXpModal } from '../modals/AdjustXpModal';
import { exportData, importData } from '../modals/DataIoModal';
import { ImportPackModal, exportPack } from '../modals/PackIoModal';
import { resetData } from '../modals/ResetDataModal';
import { WelcomeModal } from '../modals/WelcomeModal';
import { LoreEngine } from '../../core/engine/LoreEngine';
import { t } from '../../core/i18n';
import { registerThinkingCommand } from '../../../../kit-obsidian/model-bar';
import { mainMarkdownView } from '../../../../kit-obsidian/main-markdown-view';
import { fenceRefusal, insertAtCursor, INSERT_STRINGS_DE, INSERT_STRINGS_EN } from '../../../../kit-obsidian/insert-at-cursor';
import { KuroSidebarView } from '../views/KuroSidebarView';
import { addOpenSidebarCommand } from "../../../../kit-obsidian/sidebar-view";
import { getLang } from "../../../../kit/i18n";

const STATUS_BLOCK = '```kuro-status\nmode: full\nloot: show\nlore: show\n```';

/** Setzt den Statusblock an die Schreibmarke, ohne etwas zu ersetzen (Kit `insertAtCursor`, wie yijing-oracle „an der Schreibmarke“): eine Markierung bleibt stehen, auch eine, die bei fokussierter
 *  Seitenleiste niemand sieht. Landet der Block woanders als an der Schreibmarke oder gar nicht (Zaun), sagt es eine Meldung. */
function insertStatusBlock(plugin: KuroApp, editor: Editor): void {
  const strings = plugin.data.settings.language === 'de' ? INSERT_STRINGS_DE : INSERT_STRINGS_EN;
  try {
    const where = insertAtCursor({ editor }, `\n${STATUS_BLOCK}\n`);
    if (where !== 'at-cursor') new Notice(strings.appliedAsBlock(where));
  } catch (error) {
    const refusal = fenceRefusal(error, strings);
    if (refusal === null) throw error;
    new Notice(refusal);
  }
}

/** Der Editor für den Notiz-Befehl: der aktive (wie bei `editorCallback`, im Lesemodus keiner); hat die Kuro-Ansicht selbst den Fokus (Obsidians `activeEditor` ist dort `null`),
 *  der Editor der Notiz im Hauptbereich. Bei jeder anderen Ansicht ohne Editor bleibt der Befehl weg. */
function noteEditor(plugin: KuroApp): Editor | null {
  const { workspace } = plugin.app;
  const active = workspace.activeEditor;
  if (active?.editor) return active instanceof MarkdownView && active.getMode() !== 'source' ? null : active.editor;
  if (workspace.getActiveViewOfType(KuroSidebarView) === null) return null;
  return mainMarkdownView(plugin.app)?.editor ?? null;
}

export function registerCommands(plugin: KuroApp): void {
  addOpenSidebarCommand(plugin, { id: 'open-status', lang: getLang(), open: () => plugin.activateSidebar() });

  // UI-STANDARD § 11: Verb plus Gegenstand, Auslassungspunkte hinter dem Dialog; beide nur bei offenem Chat-Tab (`checkCallback`).
  plugin.addCommand({
    id: 'new-chat',
    name: t('cmd.newChat'),
    checkCallback: (checking) => {
      const view = plugin.activeChatView();
      if (view === null) return false;
      if (!checking) view.newChat();
      return true;
    },
  });

  plugin.addCommand({
    id: 'open-past-chats',
    name: t('cmd.pastChats'),
    checkCallback: (checking) => {
      const view = plugin.activeChatView();
      if (view === null) return false;
      if (!checking) view.openArchive();
      return true;
    },
  });

  // Kit-Befehl (E4): wirkt auf die Modellzeile des offenen Chat-Tabs; ohne ihn sagt eine Meldung, warum nichts geschieht.
  registerThinkingCommand(plugin, () => plugin.activeChatView()?.modelBar() ?? null, { strings: { lang: plugin.data.settings.language } });

  plugin.addCommand({
    id: 'open-settings',
    name: t('cmd.openSettings'),
    callback: () => plugin.openOwnSettings(),
  });

  plugin.addCommand({
    id: 'show-welcome',
    name: t('cmd.showWelcome'),
    callback: () => new WelcomeModal(plugin.app, plugin).open(),
  });

  plugin.addCommand({
    id: 'refresh',
    name: t('cmd.refresh'),
    callback: () => plugin.refreshStatus(true),
  });

  plugin.addCommand({
    id: 'redeem-loot',
    name: t('cmd.redeem'),
    callback: () => plugin.openRedeemModal(),
  });

  plugin.addCommand({
    id: 'show-lore',
    name: t('cmd.showLore'),
    callback: () => {
      const found = LoreEngine.lookup(plugin.data.lastSnapshot, plugin.data.settings);
      if (found.kind !== 'ok') {
        new Notice(t(found.kind === 'no-snapshot' ? 'notice.noData' : 'notice.noLore'));
        return;
      }
      new LoreRevealModal(plugin.app, found.fragment).open();
    },
  });

  plugin.addCommand({
    id: 'adjust-xp',
    name: t('cmd.adjustXp'),
    callback: () => new AdjustXpModal(plugin.app, plugin).open(),
  });

  plugin.addCommand({
    id: 'insert-status-codeblock',
    name: t('cmd.insertCodeblock'),
    checkCallback: (checking) => {
      const editor = noteEditor(plugin);
      if (editor === null) return false;
      if (!checking) insertStatusBlock(plugin, editor);
      return true;
    },
  });

  plugin.addCommand({
    id: 'export-data',
    name: t('cmd.exportData'),
    callback: () => void exportData(plugin.app, plugin),
  });

  plugin.addCommand({
    id: 'import-data',
    name: t('cmd.importData'),
    callback: () => void importData(plugin.app, plugin),
  });

  plugin.addCommand({
    id: 'import-pack',
    name: t('cmd.importPack'),
    callback: () => new ImportPackModal(plugin.app, plugin).open(),
  });

  plugin.addCommand({
    id: 'export-pack',
    name: t('cmd.exportPack'),
    callback: () => void exportPack(plugin.app, plugin),
  });

  plugin.addCommand({
    id: 'reset-data',
    name: t('cmd.resetData'),
    callback: () => void resetData(plugin.app, plugin),
  });
}
