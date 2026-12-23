/**
 * Die Tagesnotizen der Store-Aufnahmen: reine Funktionen über `docs/images/fixture/listing/tage.json`, ohne Obsidian und ohne Dateizugriff.
 * `listing.ts` schreibt sie in den Aufnahme-Vault, `tests/listing-daten.test.ts` rechnet mit den Engines des Plugins nach, dass sie die
 * erwarteten Stände ergeben. Es wird kein Spielstand gesetzt: Level, XP und Serie rechnet das Plugin aus diesen Notizen.
 */
export interface Tage {
  aufgaben: string[];
  vergangen: { zurueck: number; erledigt: number; habits: number }[];
  heute: { vorher: number; nachher: number; habits: number };
  erwartet: Record<Stand, { level: number; xp: number; serie: number; erledigt: number }>;
}

export type Stand = "vorher" | "nachher";

export interface Notiz { zurueck: number; datum: string; text: string }

const zwei = (n: number): string => String(n).padStart(2, "0");

/** Lokales Datum `zurueck` Tage vor `heute` als YYYY-MM-DD. */
export function datumVor(heute: Date, zurueck: number): string {
  const d = new Date(heute.getFullYear(), heute.getMonth(), heute.getDate() - zurueck, 12);
  return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
}

/** Eine Tagesnotiz: die ersten `habits` Gewohnheiten erfüllt, die ersten `erledigt` Aufgaben abgehakt. */
export function notizText(habitKeys: string[], aufgaben: string[], erledigt: number, habits: number): string {
  return [
    "---",
    ...habitKeys.map((k, i) => `${k}: ${i < habits}`),
    "---",
    "",
    "## Tasks",
    "",
    ...aufgaben.map((a, i) => `- [${i < erledigt ? "x" : " "}] ${a}`),
    "",
  ].join("\n");
}

export function notizen(tage: Tage, habitKeys: string[], heute: Date, stand: Stand): Notiz[] {
  return [
    ...tage.vergangen.map((t) => ({ zurueck: t.zurueck, datum: datumVor(heute, t.zurueck), text: notizText(habitKeys, tage.aufgaben, t.erledigt, t.habits) })),
    { zurueck: 0, datum: datumVor(heute, 0), text: notizText(habitKeys, tage.aufgaben, tage.heute[stand], tage.heute.habits) },
  ];
}

/** Übrige Freeze-Tokens: liegt der Lückentag (vor 4 Tagen) im Vormonat, ist das Kontingent schon erneuert. */
export function tokensUebrig(tage: Tage, heute: Date): number {
  const luecke = tage.vergangen.find((t) => t.erledigt === 0);
  if (!luecke) return 2;
  return datumVor(heute, luecke.zurueck).slice(0, 7) === datumVor(heute, 0).slice(0, 7) ? 1 : 2;
}
