// vendored from obsidian-kit@0.129.0, src/apps/kuro-gamification/obsidian/utils/fileIo.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// src/utils/fileIo.ts
/* ==========================================================
   Browser file I/O for pack import/export. DOM-only glue.
   downloadJson triggers a .json download; readJsonFile opens
   the OS file picker and resolves the chosen file's text.
   ========================================================== */

/**
 * Triggers a `.json` download. Takes the owning Document (e.g.
 * `containerEl.ownerDocument`) rather than the global `document` so this
 * also works when the settings tab is opened in a pop-out window.
 */
export function downloadJson(doc: Document, filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = doc.body.createEl('a', { cls: 'kuro-hidden', attr: { href: url, download: filename } });
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Opens the native file dialog and resolves the chosen file's text
 * (null on cancel or read error).
 *
 * The input MUST be attached to the document before click() — a detached
 * <input type="file"> silently does nothing in Obsidian's Electron runtime.
 * Pass the owning Document (e.g. `contentEl.ownerDocument`) so this also
 * works in pop-out windows. Pattern mirrors apple-health's file-picker.
 */
export function readJsonFile(doc: Document): Promise<string | null> {
  return new Promise((resolve) => {
    const input = doc.body.createEl('input', {
      cls: 'kuro-hidden',
      attr: { type: 'file', accept: '.json,application/json' },
    });

    const cleanup = (): void => { input.remove(); };

    input.addEventListener('change', () => {
      const file = input.files?.[0] ?? null;
      cleanup();
      if (!file) { resolve(null); return; }
      file.text().then(resolve).catch(() => resolve(null));
    }, { once: true });

    // Fires when the dialog is dismissed without a choice. Without this the
    // promise would dangle forever on cancel.
    input.addEventListener('cancel', () => {
      cleanup();
      resolve(null);
    }, { once: true });

    input.click();
  });
}
