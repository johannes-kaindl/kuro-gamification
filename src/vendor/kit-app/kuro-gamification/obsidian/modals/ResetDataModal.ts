// vendored from obsidian-kit@0.149.0, src/apps/kuro-gamification/obsidian/modals/ResetDataModal.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   ResetDataModal — destructive operation, double-confirm.
   ========================================================== */
import { Modal, type App, Notice } from 'obsidian';
import type { KuroApp } from '../app';
import { DEFAULT_PLUGIN_DATA } from '../../core/types';
import { t } from '../../core/i18n';
import { detectLang } from '../language';

export class ResetDataModal extends Modal {
  private firstConfirmed = false;

  constructor(app: App, private readonly plugin: KuroApp) {
    super(app);
  }

  onOpen(): void {
    this.titleEl.setText(t('modal.reset.title'));
    this.render();
  }

  private render(): void {
    this.contentEl.empty();
    const body = this.contentEl.createEl('p');
    body.setText(t('modal.reset.body', {
      drops: this.plugin.data.redeemedDrops.length,
      adj: this.plugin.data.manualXpAdjustments.length,
      lore: this.plugin.data.unlockedLore.length,
    }));

    const footer = this.contentEl.createDiv({ cls: 'kuro-modal-footer' });
    const cancelBtn = footer.createEl('button', { cls: 'kuro-btn', text: t('modal.redeem.cancel') });
    cancelBtn.addEventListener('click', () => this.close());

    if (!this.firstConfirmed) {
      const okBtn = footer.createEl('button', { cls: 'kuro-btn kuro-btn-warning', text: t('modal.reset.confirm1') });
      okBtn.addEventListener('click', () => {
        this.firstConfirmed = true;
        this.render();
      });
    } else {
      const okBtn = footer.createEl('button', { cls: 'kuro-btn kuro-btn-danger', text: t('modal.reset.confirm2') });
      okBtn.addEventListener('click', () => { void (async () => {
        // eigene Kopie von DEFAULT_PLUGIN_DATA, damit keine geteilten Arrays mutiert werden
        const fresh = structuredClone(DEFAULT_PLUGIN_DATA);
        fresh.settings.language = detectLang(); // D1: die Sprache folgt Obsidian, auch nach dem Zurücksetzen
        this.plugin.data = fresh;
        await this.plugin.persist();
        this.plugin.refreshSettingsOverview();
        await this.plugin.refreshStatus(true);
        if (this.plugin.data.settings.enableNotices) {
          new Notice(t('modal.reset.success'));
        }
        this.close();
      })(); });
    }
  }

  onClose(): void { this.contentEl.empty(); }
}
