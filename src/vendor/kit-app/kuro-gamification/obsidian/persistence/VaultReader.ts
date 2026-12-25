// vendored from obsidian-kit@0.168.0, src/apps/kuro-gamification/obsidian/persistence/VaultReader.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   VaultReader — reads daily/weekly notes from the vault and
   produces engine-ready DailyInput[] / WeeklyInput[].
   Wraps Obsidian Vault + MetadataCache APIs.
   ========================================================== */
import { type App, TFile, TFolder, normalizePath } from 'obsidian';
import { callableMoment } from '../../../../kit-obsidian/moment';
import { dailyNoteDate } from '../../../../kit-obsidian/daily-notes';
import { countCheckboxes, type CheckboxStats } from '../../core/utils/checkboxes';
import type { DailyInput, WeeklyInput } from '../../core/engine/XpEngine';
import type { Logger } from '../../core/utils/logger';

/** Intern bleiben Tage `YYYY-MM-DD` und Wochen `YYYY-Www` (ISO-Woche); die Formate der Einstellungen
 *  bestimmen nur, wie die Dateinamen im Vault heissen. */
const ISO_DAY = 'YYYY-MM-DD';
const ISO_WEEK = 'GGGG-[W]WW';

export interface VaultReadOptions {
  dailyFolder: string;
  weeklyFolder: string;
  /** moment-Format der Tagesnotizen (Default `YYYY-MM-DD`). */
  dailyFormat?: string;
  /** moment-Format der Wochennotizen (Default `YYYY-[W]WW`). */
  weeklyFormat?: string;
}

/** Strenges Parsen nach Format: Obsidians `moment`, aufrufbar getypt aus dem Kit (ein direkter Aufruf des Namespaces ist im Store-Review ein
 *  `error`-Typ: 1.13.0 bekam dafuer vier `no-unsafe-*`-Befunde und „Satisfactory“). */
const parseStrict = (input: string, format: string, strict: boolean): { isValid(): boolean; format(f: string): string } =>
  callableMoment(input, format, strict);

/** Interner Schluessel → Dateiname (ohne `.md`) im Format des Vaults. */
function nameFromKey(key: string, format: string, internal: string): string {
  return parseStrict(key, internal, true).format(format);
}

export class VaultReader {
  constructor(private readonly app: App, private readonly logger: Logger) {}

  async readDailies(opts: VaultReadOptions): Promise<DailyInput[]> {
    const folder = this.findFolder(opts.dailyFolder);
    if (!folder) {
      this.logger.debug('Daily folder not found:', opts.dailyFolder);
      return [];
    }
    const files = this.markdownFilesIn(folder);
    const out: DailyInput[] = [];
    const format = opts.dailyFormat || ISO_DAY;
    const seen = new Set<string>();
    for (const f of files) {
      const date = this.keyFor(f, folder, format, ISO_DAY);
      if (date === null || seen.has(date)) continue;
      seen.add(date);
      const stats = await this.statsFor(f);
      const fm = this.frontmatterFor(f);
      out.push({ date, stats, frontmatter: fm });
    }
    out.sort((a, b) => a.date.localeCompare(b.date));
    return out;
  }

  /** Liest nur den Index und den Metadaten-Cache, wartet also auf nichts; die Zusage bleibt die Schnittstelle, ein Wurf wird zur Ablehnung. */
  readWeeklies(opts: VaultReadOptions): Promise<WeeklyInput[]> {
    return new Promise((resolve) => { resolve(this.collectWeeklies(opts)); });
  }

  private collectWeeklies(opts: VaultReadOptions): WeeklyInput[] {
    const folder = this.findFolder(opts.weeklyFolder);
    if (!folder) {
      this.logger.debug('Weekly folder not found:', opts.weeklyFolder);
      return [];
    }
    const files = this.markdownFilesIn(folder);
    const out: WeeklyInput[] = [];
    const format = opts.weeklyFormat || 'YYYY-[W]WW';
    const seen = new Set<string>();
    for (const f of files) {
      const weekId = this.keyFor(f, folder, format, ISO_WEEK);
      if (weekId === null || seen.has(weekId)) continue;
      seen.add(weekId);
      const fm = this.frontmatterFor(f);
      out.push({ weekId, frontmatter: fm });
    }
    out.sort((a, b) => a.weekId.localeCompare(b.weekId));
    return out;
  }

  /** Read a single daily note by ISO date. */
  async readDaily(opts: VaultReadOptions, isoDate: string): Promise<DailyInput | null> {
    const folder = this.findFolder(opts.dailyFolder);
    if (!folder) return null;
    const file = this.dailyFile(opts, isoDate);
    if (!(file instanceof TFile)) return null;
    const stats = await this.statsFor(file);
    const fm = this.frontmatterFor(file);
    return { date: isoDate, stats, frontmatter: fm };
  }

  /**
   * Rohtext einer Tagesnotiz — der einzige zusätzliche Vault-Zugriff, den der
   * Companion-Chat braucht. Die Chat-Module selbst lesen nie aus dem Vault;
   * sie bekommen diesen Text als Argument (Schichtengrenze).
   */
  async readDailyRaw(opts: VaultReadOptions, isoDate: string): Promise<string | null> {
    return (await this.readDailyNote(opts, isoDate))?.text ?? null;
  }

  /** Wie `readDailyRaw`, dazu der Pfad: Kuros Werkzeug für Koda nennt ihn in der Antwort. */
  async readDailyNote(opts: VaultReadOptions, isoDate: string): Promise<{ path: string; text: string } | null> {
    const file = this.dailyFile(opts, isoDate);
    return file ? { path: file.path, text: await this.app.vault.cachedRead(file) } : null;
  }

  private dailyFile(opts: VaultReadOptions, isoDate: string) {
    const name = nameFromKey(isoDate, opts.dailyFormat || ISO_DAY, ISO_DAY);
    return this.app.vault.getFileByPath(normalizePath(`${opts.dailyFolder}/${name}.md`));
  }

  /** Schluessel einer Notiz (`YYYY-MM-DD` oder ISO-Woche), oder `null`, wenn der Pfad nicht zum Format passt. Gelesen wird streng, zuerst der Pfad unter dem Ordner
   *  (Formate mit Unterordnern wie `YYYY/MM/DD`), dann der Dateiname (Kit `dailyNoteDate`). */
  private keyFor(f: TFile, folder: TFolder, format: string, internal: string): string | null {
    const date = dailyNoteDate({ folder: folder.path, format }, f.path);
    return date === null ? null : callableMoment(date).format(internal);
  }

  private findFolder(path: string): TFolder | null {
    return this.app.vault.getFolderByPath(normalizePath(path));
  }

  private markdownFilesIn(folder: TFolder): TFile[] {
    const out: TFile[] = [];
    const walk = (f: TFolder) => {
      for (const child of f.children) {
        if (child instanceof TFile && child.extension === 'md') out.push(child);
        else if (child instanceof TFolder) walk(child);
      }
    };
    walk(folder);
    return out;
  }

  private async statsFor(f: TFile): Promise<CheckboxStats> {
    try {
      const content = await this.app.vault.cachedRead(f);
      return countCheckboxes(content);
    } catch (err) {
      this.logger.error('cachedRead failed for', f.path, err);
      return { total: 0, done: 0, pct: 0 };
    }
  }

  private frontmatterFor(f: TFile): Record<string, unknown> {
    const cache = this.app.metadataCache.getFileCache(f);
    return cache?.frontmatter ?? {};
  }
}
