// vendored from obsidian-kit@0.160.0, src/apps/kuro-gamification/obsidian/modals/ResetDataModal.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   resetData — destructive operation, double-confirm, on the kit's
   `askChoice` (two dialogs in a row; the second button is destructive).
   ========================================================== */
import { Notice, type App } from 'obsidian';
import type { KuroApp } from '../app';
import { DEFAULT_PLUGIN_DATA } from '../../core/types';
import { t } from '../../core/i18n';
import { detectLang } from '../language';
import { askChoice } from '../../../../kit-obsidian/choice-modal';

/** Asks twice; resolves when the reset ran or the user backed out. */
export async function resetData(app: App, plugin: KuroApp): Promise<void> {
  const base = {
    title: t('modal.reset.title'),
    message: t('modal.reset.body', {
      drops: plugin.data.redeemedDrops.length,
      adj: plugin.data.manualXpAdjustments.length,
      lore: plugin.data.unlockedLore.length,
    }),
    cancelLabel: t('modal.redeem.cancel'),
  };
  if (await askChoice(app, { ...base, options: [{ value: 'first', label: t('modal.reset.confirm1') }] }) !== 'first') return;
  if (await askChoice(app, { ...base, options: [{ value: 'reset', label: t('modal.reset.confirm2'), destructive: true }] }) !== 'reset') return;
  // eigene Kopie von DEFAULT_PLUGIN_DATA, damit keine geteilten Arrays mutiert werden
  const fresh = structuredClone(DEFAULT_PLUGIN_DATA);
  fresh.settings.language = detectLang(); // D1: die Sprache folgt Obsidian, auch nach dem Zurücksetzen
  plugin.data = fresh;
  await plugin.persist();
  plugin.refreshSettingsOverview();
  await plugin.refreshStatus(true);
  if (plugin.data.settings.enableNotices) {
    new Notice(t('modal.reset.success'));
  }
}
