// vendored from obsidian-kit@0.129.0, src/apps/kuro-gamification/obsidian/modals/HelpModal.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   HelpModal — bundled in-plugin getting-started. Self-contained
   (no vault files, no network) so it works in any vault. Opened
   from Settings → About.
   ========================================================== */
import { Modal, type App } from 'obsidian';
import type { KuroApp } from '../app';
import { t } from '../../core/i18n';

export class HelpModal extends Modal {
  constructor(app: App, private readonly plugin: KuroApp) { super(app); }

  onOpen(): void {
    this.titleEl.setText(t('modal.help.title'));
    const c = this.contentEl;
    c.empty();
    c.createEl('p', { text: t('modal.help.intro') });

    const ul = c.createEl('ul');
    for (const key of [
      'modal.help.step.folder',
      'modal.help.step.xp',
      'modal.help.step.loot',
      'modal.help.step.pack',
      'modal.help.step.sidebar',
    ]) {
      ul.createEl('li', { text: t(key) });
    }

    const footer = c.createDiv({ cls: 'kuro-modal-footer' });
    const settingsBtn = footer.createEl('button', { cls: 'kuro-btn', text: t('modal.welcome.openSettings') });
    settingsBtn.addEventListener('click', () => {
      this.plugin.openOwnSettings();
      this.close();
    });
    footer.createEl('button', { cls: 'kuro-btn kuro-btn-primary', text: t('modal.help.close') })
      .addEventListener('click', () => this.close());
  }

  onClose(): void { this.contentEl.empty(); }
}
