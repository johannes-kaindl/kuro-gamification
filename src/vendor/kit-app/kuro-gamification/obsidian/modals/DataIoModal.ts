// vendored from obsidian-kit@0.136.0, src/apps/kuro-gamification/obsidian/modals/DataIoModal.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   DataIoModal — export/import plugin data via clipboard JSON.
   No filesystem access required.
   ========================================================== */
import { Modal, type App, Notice } from 'obsidian';
import type { KuroApp } from '../app';
import type { KuroPluginData } from '../../core/types';
import { t } from '../../core/i18n';
import { copyToClipboard } from '../../../../kit-obsidian/clipboard';
import { errorMessage } from '../../../../kit/error-message';

export class ExportDataModal extends Modal {
  constructor(app: App, private readonly plugin: KuroApp) {
    super(app);
  }

  onOpen(): void {
    this.titleEl.setText(t('modal.export.title'));
    this.contentEl.empty();
    const ta = this.contentEl.createEl('textarea', {
      cls: 'kuro-data-io',
      attr: { rows: '14', readonly: 'readonly', spellcheck: 'false' },
    });
    ta.value = JSON.stringify(this.plugin.data, null, 2);

    const footer = this.contentEl.createDiv({ cls: 'kuro-modal-footer' });
    const copyBtn = footer.createEl('button', { cls: 'kuro-btn kuro-btn-primary', text: t('modal.export.copy') });
    copyBtn.addEventListener('click', () => {
      void copyToClipboard(ta.value, {
        copiedMessage: t('modal.export.copied'),
        // Keine Fehler-Notice: `ta.select()` ist die ortsnahe, bessere Quittung —
        // der Text steht markiert da und kann von Hand kopiert werden.
        failedMessage: null,
        onFailed: () => ta.select(),
      });
    });
    const closeBtn = footer.createEl('button', { cls: 'kuro-btn', text: t('modal.lore.close') });
    closeBtn.addEventListener('click', () => this.close());
  }

  onClose(): void { this.contentEl.empty(); }
}

export class ImportDataModal extends Modal {
  constructor(app: App, private readonly plugin: KuroApp) {
    super(app);
  }

  onOpen(): void {
    this.titleEl.setText(t('modal.import.title'));
    this.contentEl.empty();
    this.contentEl.createEl('p', { text: t('modal.import.paste') });
    const ta = this.contentEl.createEl('textarea', {
      cls: 'kuro-data-io',
      attr: { rows: '14', spellcheck: 'false' },
    });

    const footer = this.contentEl.createDiv({ cls: 'kuro-modal-footer' });
    const cancelBtn = footer.createEl('button', { cls: 'kuro-btn', text: t('modal.redeem.cancel') });
    cancelBtn.addEventListener('click', () => this.close());
    const okBtn = footer.createEl('button', { cls: 'kuro-btn kuro-btn-primary', text: t('modal.import.apply') });
    okBtn.addEventListener('click', () => { void (async () => {
      try {
        const parsed = JSON.parse(ta.value) as Partial<KuroPluginData>;
        this.plugin.data = this.plugin.dataStore.merge(parsed);
        await this.plugin.persist();
        this.plugin.refreshSettingsOverview();
        await this.plugin.refreshStatus(true);
        if (this.plugin.data.settings.enableNotices) {
          new Notice(t('modal.import.success'));
        }
        this.close();
      } catch (err) {
        const msg = errorMessage(err);
        new Notice(t('modal.import.error', { err: msg }));
      }
    })(); });
  }

  onClose(): void { this.contentEl.empty(); }
}
