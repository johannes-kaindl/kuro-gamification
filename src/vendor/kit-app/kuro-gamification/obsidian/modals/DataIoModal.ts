// vendored from obsidian-kit@0.160.0, src/apps/kuro-gamification/obsidian/modals/DataIoModal.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   Export/import of the plugin data as clipboard JSON, on the kit's
   `showText` (export) and `promptText` (import, with `validate`).
   No filesystem access required.
   ========================================================== */
import { Notice, type App } from 'obsidian';
import type { KuroApp } from '../app';
import type { KuroPluginData } from '../../core/types';
import { t } from '../../core/i18n';
import { confirmAction } from '../../../../kit-obsidian/confirm';
import { showText } from '../../../../kit-obsidian/show-text';
import { promptText } from '../../../../kit-obsidian/prompt-text';
import { errorMessage } from '../../../../kit/error-message';

/** Shows the whole data as JSON; a failed copy selects the text (the kit's silent fallback). */
export function exportData(app: App, plugin: KuroApp): Promise<void> {
  return showText(app, {
    title: t('modal.export.title'),
    text: JSON.stringify(plugin.data, null, 2),
    copyLabel: t('modal.export.copy'),
    copiedMessage: t('modal.export.copied'),
    closeLabel: t('modal.lore.close'),
  });
}

/** Parses the pasted JSON, asks before replacing everything, then persists. */
export async function importData(app: App, plugin: KuroApp): Promise<void> {
  const json = await promptText(app, {
    title: t('modal.import.title'),
    message: t('modal.import.paste'),
    multiline: true,
    rows: 14,
    okLabel: t('modal.import.apply'),
    cancelLabel: t('modal.redeem.cancel'),
    validate: (v) => {
      try { JSON.parse(v); return null; } catch (err) { return t('modal.import.error', { err: errorMessage(err) }); }
    },
  });
  if (json === null) return;
  try {
    const next = plugin.dataStore.merge(JSON.parse(json) as Partial<KuroPluginData>);
    // Der Import ersetzt den ganzen Bestand, also fragt er wie das Zurücksetzen nach. Ungültiges JSON scheitert schon davor.
    const ok = await confirmAction(app, {
      title: t('modal.import.title'),
      message: t('modal.import.confirm', {
        drops: plugin.data.redeemedDrops.length,
        adj: plugin.data.manualXpAdjustments.length,
        lore: plugin.data.unlockedLore.length,
      }),
      confirmLabel: t('modal.import.confirmApply'),
      cancelLabel: t('modal.redeem.cancel'),
    });
    if (!ok) return;
    plugin.data = next;
    await plugin.persist();
    plugin.refreshSettingsOverview();
    await plugin.refreshStatus(true);
    if (plugin.data.settings.enableNotices) {
      new Notice(t('modal.import.success'));
    }
  } catch (err) {
    new Notice(t('modal.import.error', { err: errorMessage(err) }));
  }
}
