// vendored from obsidian-kit@0.168.0, src/apps/kuro-gamification/core/llm/kodaTools.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   Kuros zwei Lese-Werkzeuge für Koda (Welle 50, Entwurf 9) — pure, kein Obsidian-Import.

   Vertrag `tool-provider`: Koda montiert sie von selbst, wenn beide Plugins geladen sind; ohne Koda ruft sie niemand.
   Angeboten werden sie nur bei eingeschaltetem Chat, denn bis dahin verspricht die README, dass nichts an ein Modell geht.
   Der heutige Auszug folgt der Einstellung „Aus der heutigen Notiz“ und kommt aus derselben Funktion wie Prompt und Vorschau.
   Der Pfad der Tagesnotiz steht im Text: Koda sucht Vault-Pfade in der Antwort, um ausgeschlossene Ordner aus LLM Lab zu halten.
   ========================================================== */
import { createToolRunner } from '../../../../kit/tool-runner';
import type { ToolLang, ToolProviderApi } from '../../../../kit/tool-provider';
import type { KuroSettings, KuroSnapshot } from '../types';
import { buildDailyExtract, renderDailyExtract } from './kuroContext';

export interface KuroToolHost {
  settings(): KuroSettings;
  /** Der zuletzt berechnete Stand; `null` vor der ersten Berechnung. */
  snapshot(): KuroSnapshot | null;
  /** Die heutige Tagesnotiz, frisch gelesen; `null`, wenn es sie nicht gibt. */
  today(): Promise<{ path: string; text: string } | null>;
}

const T = {
  statusTool: {
    en: 'Read the progress Kuro Gamification has computed: level, XP, streak and what is done today. Use it only when the person asks about their progress; do not hold open tasks against them.',
    de: 'Liest den Stand, den Kuro Gamification berechnet hat: Level, XP, Serie und was heute erledigt ist. Nur verwenden, wenn die Person nach ihrem Fortschritt fragt; Offenes nicht vorhalten.',
  },
  todayTool: {
    en: 'Read the part of today\'s daily note that the person shares with Kuro: usually tasks and habits. Use it when they ask what to start with or what is on today.',
    de: 'Liest den Teil der heutigen Tagesnotiz, den die Person mit Kuro teilt: meist Aufgaben und Habits. Verwenden, wenn sie fragt, womit sie anfangen soll oder was heute ansteht.',
  },
  noStatus: { en: 'No status yet: Kuro has not computed one in this session.', de: 'Noch kein Stand: Kuro hat in dieser Sitzung noch keinen berechnet.' },
  asOf: { en: 'As of: {0}', de: 'Stand: {0}' },
  level: { en: 'Level {0} — {1}', de: 'Level {0} — {1}' },
  xp: { en: 'Total XP: {0}', de: 'XP gesamt: {0}' },
  next: { en: 'To level {0}: {1} XP', de: 'Bis Level {0}: {1} XP' },
  top: { en: 'Highest level reached', de: 'Höchstes Level erreicht' },
  streak: { en: 'Streak: {0} days, freeze tokens: {1}', de: 'Serie: {0} Tage, Freeze-Tokens: {1}' },
  done: { en: 'Today: {0} of {1} done ({2} XP)', de: 'Heute: {0} von {1} erledigt ({2} XP)' },
  drops: { en: 'Rewards to redeem: {0}', de: 'Einlösbare Belohnungen: {0}' },
  noNote: { en: 'There is no daily note for today.', de: 'Für heute gibt es keine Tagesnotiz.' },
  note: { en: 'Today\'s note: {0}', de: 'Heutige Notiz: {0}' },
  nothing: { en: 'It has no tasks, habits or number fields that are shared with Kuro.', de: 'Sie enthält keine Aufgaben, Habits oder Zahlenfelder, die mit Kuro geteilt werden.' },
  chatOff: { en: 'The chat of Kuro Gamification is switched off, so it shares nothing.', de: 'Der Chat von Kuro Gamification ist ausgeschaltet, deshalb teilt es nichts.' },
  notShared: { en: 'The person does not share their daily note with Kuro.', de: 'Die Person teilt ihre Tagesnotiz nicht mit Kuro.' },
} satisfies Record<string, Record<ToolLang, string>>;

function say(key: keyof typeof T, lang: ToolLang, ...args: (string | number)[]): string {
  return T[key][lang === 'de' ? 'de' : 'en'].replace(/\{(\d)\}/g, (_m, i: string) => String(args[Number(i)] ?? ''));
}

const NO_ARGS = { type: 'object' as const, properties: {} };

function statusText(s: KuroSnapshot, settings: KuroSettings, lang: ToolLang): string {
  return [
    say('asOf', lang, s.computedAt),
    say('level', lang, s.currentLevel.level, s.currentLevel.title),
    say('xp', lang, s.totalXp),
    s.nextLevel ? say('next', lang, s.nextLevel.level, s.xpToNext) : say('top', lang),
    ...(settings.enableStreaks ? [say('streak', lang, s.streak, s.freezeTokens)] : []),
    say('done', lang, s.todayDone, s.todayTotal, s.todayXp),
    ...(settings.enableLoot ? [say('drops', lang, s.availableDrops)] : []),
  ].join('\n');
}

/** Bei der Einstellung „Nichts“ fehlt `kuro_today` in der Liste und lehnt auch einen direkten Aufruf ab; `kuro_status` bleibt. */
export function createKuroTools(host: KuroToolHost): ToolProviderApi {
  const runner = createToolRunner({
    defaultLang: () => host.settings().language,
    offered: () => host.settings().enableChat,
    unavailable: (lang) => (host.settings().enableChat ? null : { ok: false, reason: 'unavailable', detail: 'chat-off', message: say('chatOff', lang) }),
    tools: [
      {
        name: 'kuro_status', writes: false,
        define: (lang) => ({ description: say('statusTool', lang), parameters: NO_ARGS }),
        run: (_args, lang) => {
          const snap = host.snapshot();
          return Promise.resolve({ ok: true, content: snap === null ? say('noStatus', lang) : statusText(snap, host.settings(), lang) });
        },
      },
      {
        name: 'kuro_today', writes: false,
        define: (lang) => ({ description: say('todayTool', lang), parameters: NO_ARGS }),
        run: async (_args, lang) => {
          if (host.settings().chatDailyContext === 'none') return { ok: false, reason: 'unavailable', detail: 'not-shared', message: say('notShared', lang) };
          const note = await host.today();
          if (note === null) return { ok: true, content: say('noNote', lang) };
          const extract = renderDailyExtract(buildDailyExtract(note.text, host.settings()));
          return { ok: true, content: `${say('note', lang, note.path)}\n${extract.trim() === '' ? say('nothing', lang) : extract}`, data: { note: note.path } };
        },
      },
    ],
  });
  return {
    ...runner,
    tools: (opts) => runner.tools(opts).filter((d) => d.name !== 'kuro_today' || host.settings().chatDailyContext !== 'none'),
  };
}
