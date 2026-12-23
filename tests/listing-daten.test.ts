import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { notizen, tokensUebrig, type Stand, type Tage } from '../scripts/listing-daten';
import { DEFAULT_HABITS_EN } from '../src/vendor/kit-app/kuro-gamification/core/data/default-habits';
import { StreakEngine } from '../src/vendor/kit-app/kuro-gamification/core/engine/StreakEngine';
import { XpEngine } from '../src/vendor/kit-app/kuro-gamification/core/engine/XpEngine';
import { DEFAULT_SETTINGS } from '../src/vendor/kit-app/kuro-gamification/core/types';
import { countCheckboxes } from '../src/vendor/kit-app/kuro-gamification/core/utils/checkboxes';

const tage = JSON.parse(readFileSync('docs/images/fixture/listing/tage.json', 'utf-8')) as Tage;
const settings = { ...DEFAULT_SETTINGS, habits: DEFAULT_HABITS_EN };

function rechne(heute: Date, stand: Stand) {
  const dailies = notizen(tage, DEFAULT_HABITS_EN.map((h) => h.key), heute, stand).map((n) => ({
    date: n.datum,
    stats: countCheckboxes(n.text),
    frontmatter: Object.fromEntries([...n.text.matchAll(/^(\w+): true$/gm)].map((m) => [m[1] as string, true])),
  }));
  const qualifyingDates = new Set(dailies.filter((d) => d.stats.pct >= settings.streakQualifyThreshold).map((d) => d.date));
  const serie = StreakEngine.compute({ qualifyingDates, today: heute, settings });
  const xp = XpEngine.aggregate({ dailies, weeklies: [], manualXp: [], streakBonus: serie.bonus, settings }).totalXp;
  return { level: XpEngine.levelForXp(xp, settings.levels).current.level, xp, serie: serie.streak, tokens: serie.tokensLeft };
}

describe('Beispieldaten der Store-Aufnahmen', () => {
  // Zwei Stichtage: mitten im Monat und am Monatsanfang, wo die Lücke im Vormonat liegt.
  for (const heute of [new Date(2026, 11, 23, 12), new Date(2027, 0, 2, 12)]) {
    for (const stand of ['vorher', 'nachher'] as const) {
      it(`${stand} am ${heute.getDate()}.${heute.getMonth() + 1}.`, () => {
        const { level, xp, serie } = tage.erwartet[stand];
        expect(rechne(heute, stand)).toEqual({ level, xp, serie, tokens: tokensUebrig(tage, heute) });
      });
    }
  }

  it('keine Zeile der Notizen ist länger als 24 Zeichen', () => {
    const zeilen = notizen(tage, DEFAULT_HABITS_EN.map((h) => h.key), new Date(2026, 11, 23, 12), 'vorher').flatMap((n) => n.text.split('\n'));
    expect(Math.max(...zeilen.map((z) => z.length))).toBeLessThanOrEqual(24);
  });
});
