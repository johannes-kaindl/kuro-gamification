// vendored from obsidian-kit@0.145.0, src/apps/kuro-gamification/obsidian/modals/AdjustXpModal.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   AdjustXpModal — manual XP override (positive or negative).
   Supports the autism-friendly "I see why this XP is here"
   transparency goal.
   ========================================================== */
import { Modal, type App, Notice } from 'obsidian';
import type { KuroApp } from '../app';
import { t } from '../../core/i18n';
import { todayIso } from '../../core/utils/dateUtils';

export class AdjustXpModal extends Modal {
  private amount = 0;
  private reason = '';

  constructor(app: App, private readonly plugin: KuroApp) {
    super(app);
  }

  onOpen(): void {
    this.titleEl.setText(t('modal.adjust.title'));
    this.contentEl.empty();

    const wrap = this.contentEl.createDiv({ cls: 'kuro-form' });

    const amtRow = wrap.createDiv({ cls: 'kuro-form-row' });
    amtRow.createEl('label', { text: t('modal.adjust.amount') });
    const amtInput = amtRow.createEl('input', {
      type: 'number',
      attr: { placeholder: '0', step: '1' },
    });
    amtInput.addEventListener('input', () => {
      const n = Number.parseInt(amtInput.value, 10);
      this.amount = Number.isFinite(n) ? n : 0;
    });

    const rsnRow = wrap.createDiv({ cls: 'kuro-form-row' });
    rsnRow.createEl('label', { text: t('modal.adjust.reason') });
    const rsnInput = rsnRow.createEl('textarea', {
      attr: { rows: '3' },
    });
    rsnInput.addEventListener('input', () => { this.reason = rsnInput.value; });

    const footer = this.contentEl.createDiv({ cls: 'kuro-modal-footer' });
    const cancelBtn = footer.createEl('button', { cls: 'kuro-btn', text: t('modal.redeem.cancel') });
    cancelBtn.addEventListener('click', () => this.close());
    const okBtn = footer.createEl('button', { cls: 'kuro-btn kuro-btn-primary', text: t('modal.adjust.apply') });
    okBtn.addEventListener('click', () => { void (async () => {
      if (this.amount === 0) return;
      this.plugin.data.manualXpAdjustments.push({
        date: todayIso(),
        amount: this.amount,
        reason: this.reason.trim() || t('modal.adjust.noReason'),
      });
      await this.plugin.persist();
      await this.plugin.refreshStatus(true);
      if (this.plugin.data.settings.enableNotices) {
        new Notice(t('modal.adjust.success', { amount: (this.amount > 0 ? '+' : '') + this.amount }));
      }
      this.close();
    })(); });
  }

  onClose(): void { this.contentEl.empty(); }
}
