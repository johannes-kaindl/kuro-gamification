// vendored from obsidian-kit@0.168.0, src/apps/kuro-gamification/obsidian/utils/fileIo.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// src/utils/fileIo.ts
/* ==========================================================
   JSON import/export for packs, on the kit's `file-dialog`.
   ========================================================== */
import { downloadFile, pickFile } from '../../../../kit-obsidian/file-dialog';

/** Offers `data` as a `.json` download; pass the owning Document so it works in a pop-out window. */
export function downloadJson(doc: Document, filename: string, data: unknown): void {
  downloadFile(doc, filename, new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
}

/** Opens the file dialog and resolves the chosen file's text (null on cancel or read error). */
export async function readJsonFile(doc: Document): Promise<string | null> {
  const file = await pickFile(doc, '.json,application/json');
  if (!file) return null;
  return file.text().catch(() => null);
}
