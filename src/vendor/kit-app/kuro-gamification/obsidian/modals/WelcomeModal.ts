// vendored from obsidian-kit@0.145.0, src/apps/kuro-gamification/obsidian/modals/WelcomeModal.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   WelcomeModal — one-time first-run onboarding. Informational
   only; never enables any escalating feature (off-by-default).
   ========================================================== */
import { Modal, type App } from 'obsidian';
import type { KuroApp } from '../app';
import { t } from '../../core/i18n';

export class WelcomeModal extends Modal {
  constructor(app: App, private readonly plugin: KuroApp) { super(app); }

  onOpen(): void {
    this.titleEl.setText(t('modal.welcome.title'));
    const c = this.contentEl;
    c.empty();
    c.createEl('p', { text: t('modal.welcome.intro') });
    const ul = c.createEl('ul');
    ul.createEl('li', { text: t('modal.welcome.step1') });
    ul.createEl('li', { text: t('modal.welcome.step2') });
    ul.createEl('li', { text: t('modal.welcome.step3') });

    const footer = c.createDiv({ cls: 'kuro-modal-footer' });
    const settingsBtn = footer.createEl('button', { cls: 'kuro-btn', text: t('modal.welcome.openSettings') });
    settingsBtn.addEventListener('click', () => {
      this.plugin.openOwnSettings();
      this.close();
    });
    footer.createEl('button', { cls: 'kuro-btn kuro-btn-primary', text: t('modal.welcome.close') })
      .addEventListener('click', () => this.close());
  }

  onClose(): void {
    this.contentEl.empty();
    if (!this.plugin.data.onboardingShown) {
      this.plugin.data.onboardingShown = true;
      void this.plugin.persist();
    }
  }
}
