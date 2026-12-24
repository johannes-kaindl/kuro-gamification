// vendored from obsidian-kit@0.164.6, src/apps/kuro-gamification/obsidian/modals/PackIoModal.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   PackIoModal — import/export a focused KuroPack (loot/lore).
   Separate from DataIoModal (full-state backup): this never
   touches XP/progress, only settings.customLootPool/customLore.
   ========================================================== */
import { Modal, type App, Notice } from 'obsidian';
import type { KuroApp } from '../app';
import { t } from '../../core/i18n';
import { showText } from '../../../../kit-obsidian/show-text';
import { validatePack, type PackIssue } from '../../core/engine/PackValidator';
import { importPack } from '../../core/utils/packLibrary';
import { readJsonFile } from '../utils/fileIo';
import { detectUnits } from '../../core/utils/packSections';
import { defaultLootPool } from '../../core/data/default-loot-pool';
import { defaultLore, GOTHIC_LORE, COZY_LORE } from '../../core/data/default-lore';
import type { KuroPack } from '../../core/types';

export class ImportPackModal extends Modal {
  /**
   * @param onApplied Called after a successful import so an already-open
   *   Settings tab can re-render — without it a freshly imported pack only
   *   shows after a plugin reload. Absent for the command-palette invocation.
   */
  constructor(app: App, private readonly plugin: KuroApp, private readonly onApplied?: () => void) { super(app); }

  onOpen(): void {
    this.titleEl.setText(t('modal.pack.import.title'));
    const c = this.contentEl;
    c.empty();
    c.createEl('p', { text: t('modal.pack.import.intro') });

    const bar = c.createDiv({ cls: 'kuro-pack-templates' });
    const ta = c.createEl('textarea', { cls: 'kuro-data-io', attr: { rows: '14', spellcheck: 'false' } });
    const fileBtn = bar.createEl('button', { cls: 'kuro-btn', text: t('modal.pack.import.fromFile') });
    fileBtn.addEventListener('click', () => { void (async () => {
      const text = await readJsonFile(this.contentEl.ownerDocument);
      if (text !== null) ta.value = text;
    })(); });

    const msg = c.createDiv({ cls: 'kuro-pack-msg' });

    const footer = c.createDiv({ cls: 'kuro-modal-footer' });
    footer.createEl('button', { cls: 'kuro-btn', text: t('modal.pack.cancel') })
      .addEventListener('click', () => this.close());
    const apply = footer.createEl('button', { cls: 'kuro-btn kuro-btn-primary', text: t('modal.pack.import.apply') });
    apply.addEventListener('click', () => this._tryApply(ta.value, msg, false));
  }

  private _tryApply(text: string, msg: HTMLElement, force: boolean): void {
    msg.empty();
    let parsed: unknown;
    try { parsed = JSON.parse(text); }
    catch (err) {
      msg.createEl('p', { cls: 'kuro-pack-error', text: t('modal.pack.import.parseError', { err: String(err) }) });
      return;
    }
    const levels = this.plugin.data.settings.levels.map((l) => l.level);
    const res = validatePack(parsed, { loreLevels: levels });
    if (!res.ok) {
      msg.createEl('p', { cls: 'kuro-pack-error', text: t('modal.pack.import.errorsHeading') });
      const ul = msg.createEl('ul');
      for (const e of res.errors) ul.createEl('li', { text: this._fmt(e) });
      return;
    }
    if (res.warnings.length > 0 && !force) {
      msg.createEl('p', { cls: 'kuro-pack-warn', text: t('modal.pack.import.warningsHeading') });
      const ul = msg.createEl('ul');
      for (const w of res.warnings) ul.createEl('li', { text: this._fmt(w) });
      const anyway = msg.createEl('button', { cls: 'kuro-btn kuro-btn-primary', text: t('modal.pack.import.applyAnyway') });
      anyway.addEventListener('click', () => this._tryApply(text, msg, true));
      return;
    }
    void this._commit(res.pack);
  }

  private async _commit(pack: KuroPack): Promise<void> {
    const lang = this.plugin.data.settings.language;
    const id = crypto.randomUUID();
    const deps = { gothicLore: GOTHIC_LORE, cozyLore: COZY_LORE, lang };
    this.plugin.data.settings = importPack(this.plugin.data.settings, pack, id, deps);
    await this.plugin.persist();
    await this.plugin.refreshStatus(true);
    if (this.plugin.data.settings.enableNotices) {
      const units = detectUnits(pack).join(', ');
      new Notice(t('modal.pack.import.successUnits', { units }));
    }
    this.onApplied?.();
    this.close();
  }

  private _fmt(issue: PackIssue): string {
    const body = t(`pack.issue.${issue.code}`, issue.vars ?? {});
    return issue.path ? `${issue.path}: ${body}` : body;
  }

  onClose(): void { this.contentEl.empty(); }
}

/** Shows the current loot, lore and habits as a pack; a failed copy selects the text (see `exportData`). */
export function exportPack(app: App, plugin: KuroApp): Promise<void> {
  const s = plugin.data.settings;
  const pack: KuroPack = {
    kuroPack: 1,
    name: 'My Kuro Pack',
    loot: s.customLootPool ?? defaultLootPool(s.language),
    lore: s.customLore ?? defaultLore(s.language),
    habits: s.habits,
  };
  return showText(app, {
    title: t('modal.pack.export.title'),
    message: t('modal.pack.export.intro'),
    text: JSON.stringify(pack, null, 2),
    copyLabel: t('modal.pack.export.copy'),
    copiedMessage: t('modal.pack.export.copied'),
    closeLabel: t('modal.pack.close'),
  });
}
