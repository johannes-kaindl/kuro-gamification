// vendored from obsidian-kit@0.127.0, src/apps/kuro-gamification/obsidian/modals/LoreRevealModal.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   LoreRevealModal — shows a single lore fragment.
   Opened by the "show lore" command only; nothing opens it on level-up.
   ========================================================== */
import { Modal, type App } from 'obsidian';
import type { KuroLoreFragment } from '../../core/types';
import { t } from '../../core/i18n';

export class LoreRevealModal extends Modal {
  constructor(
    app: App,
    private readonly fragment: KuroLoreFragment,
  ) {
    super(app);
  }

  onOpen(): void {
    this.titleEl.setText(t('modal.lore.title'));
    this.contentEl.empty();
    this.contentEl.addClass('kuro-lore-modal');

    const header = this.contentEl.createDiv({ cls: 'kuro-lore-header' });
    header.createEl('h2', {
      text: t('sidebar.lore.heading', {
        n: String(this.fragment.level).padStart(2, '0'),
        title: this.fragment.title,
      }),
    });

    const body = this.contentEl.createDiv({ cls: 'kuro-lore-body' });
    for (const line of this.fragment.text.split('\n')) {
      body.createEl('p', { text: line });
    }

    const footer = this.contentEl.createDiv({ cls: 'kuro-modal-footer' });
    const closeBtn = footer.createEl('button', { cls: 'kuro-btn', text: t('modal.lore.close') });
    closeBtn.addEventListener('click', () => this.close());
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
