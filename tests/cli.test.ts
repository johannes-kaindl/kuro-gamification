/* Die Befehle am Obsidian-CLI (`src/commands/cli.ts`), gegen den Kit-Mock gefahren: echtes onload, echte Kit-Hilfe, jede Antwort als
   Umschlag. Alle Aktionen lesen nur. */
jest.mock('obsidian', () => require('./vendor/kit/obsidian-mock'));

import KuroPlugin from '../src/main';
import { cliState, kuroCliActions } from '../src/commands/cli';
import { registerCommands } from '../src/commands/registerCommands';
import { LoreRevealModal } from '../src/modals/LoreRevealModal';
import { setLang } from '../src/i18n';
import { DEFAULT_LEVELS } from '../src/data/default-levels';
import type { InstalledPack, KuroSnapshot } from '../src/types';
import { validateCliEnvelope, validateCliStatus } from '../src/vendor/kit/cli-contract';
import { registerCliActions } from '../src/vendor/kit-obsidian/cli-actions';
import { makeFakeApp, Notice, Plugin, runCli } from './vendor/kit/obsidian-mock';

const ID = 'kuro-gamification';
const manifest = { id: ID, name: 'Kuro Gamification', version: '1.22.0' };
const COMMANDS = [`${ID}:status`, `${ID}:sources`, `${ID}:packs`, `${ID}:lore`];

function snapshot(level: number): KuroSnapshot {
  return {
    computedAt: '2026-01-02T03:04:05.000Z', totalXp: 250, currentLevel: DEFAULT_LEVELS[level - 1], nextLevel: DEFAULT_LEVELS[level],
    xpToNext: 150, pctToNext: 0.5, streak: 3, streakBonus: 5, freezeTokens: 2, todayXp: 4, todayDone: 2, todayTotal: 5, todayPct: 0.4,
    availableDrops: 1, redeemedDrops: 0, lootOptions: null, lootTier: null, loreFragment: null,
    breakdown: [{ source: 'Daily invented — private line', amount: 4, reason: 'x' }],
  };
}

async function loaded(prepare?: (p: any) => void): Promise<any> {
  const app = makeFakeApp();
  app.workspace.onLayoutReady = () => {};
  const plugin = new (KuroPlugin as any)(app, manifest);
  prepare?.(plugin);
  await plugin.onload();
  return plugin;
}

async function call(plugin: any, action: string, params: Record<string, string> = {}): Promise<any> {
  const raw = await runCli(plugin, `${ID}:${action}`, { format: 'json', ...params });
  const envelope = JSON.parse(raw);
  expect(validateCliEnvelope(envelope)).toEqual([]);
  return envelope;
}

const PACKS: InstalledPack[] = [
  { id: 'pack-a', name: 'Invented Harbour', lore: [{ level: 2, title: 'PIER', text: 'A pier.' }], persona: 'calm' },
  { id: 'pack-b', name: 'Invented Meadow', loot: { common: [{ name: 'tea', cat: 'rest' }] } },
];

describe('CLI actions — registration', () => {
  it('has no defect against the contract', () => {
    const plugin = new (Plugin as any)(makeFakeApp(), manifest);
    const host = { data: {} as never, collectTaskNotesInput: async () => ({}) as never };
    const reg = registerCliActions(plugin, kuroCliActions(host), { state: () => ({}) });
    expect(reg.defects).toEqual([]);
    expect(reg.commands).toEqual(COMMANDS);
  });

  it('onload registers the status command and the three actions', async () => {
    const plugin = await loaded();
    expect(Object.keys(plugin.cliHandlers)).toEqual(COMMANDS);
  });

  it('loads on an app without registerCliHandler', async () => {
    const plugin = await loaded((p) => { p.registerCliHandler = undefined; });
    expect(Object.keys(plugin.cliHandlers)).toEqual([]);
  });
});

describe('CLI status', () => {
  it('says that nothing is computed yet and stays within the contract', async () => {
    const plugin = await loaded();
    const env = await call(plugin, 'status');
    expect(validateCliStatus(env)).toEqual([]);
    expect(env.data.state).toMatchObject({ snapshot_computed: false, installed_packs: 0, active_lore_pack: 'factory', chat_endpoint_configured: false });
    expect(env.data.state.level).toBeUndefined();
  });

  it('shows the figures of the last computation, but no note text, address or memo line', async () => {
    const plugin = await loaded();
    plugin.data.lastSnapshot = snapshot(3);
    plugin.data.kuroNotes = ['invented memo line'];
    plugin.data.settings.chatEndpoints = [{ id: 'e1', label: 'x', url: 'http://invented.example:1234/v1' }];
    plugin.data.settings.packLibrary = PACKS;
    plugin.data.settings.activeLorePackId = 'pack-a';
    const env = await call(plugin, 'status');
    expect(validateCliStatus(env)).toEqual([]);
    expect(env.data.state).toMatchObject({
      snapshot_computed: true, level: 3, total_xp: 250, streak_days: 3, freeze_tokens: 2, today_done: 2, today_total: 5,
      active_lore_pack: 'Invented Harbour', active_loot_pack: 'factory', chat_endpoint_configured: true,
    });
    expect(JSON.stringify(env)).not.toMatch(/private line|invented memo|invented\.example/);
  });

  it('cliState cuts a long pack name to the length a status value may have', async () => {
    const plugin = await loaded();
    plugin.data.settings.packLibrary = [{ id: 'long', name: `${'n'.repeat(300)}\nsecond`, lore: [] }];
    plugin.data.settings.activeLorePackId = 'long';
    const state = cliState(plugin.data, false);
    expect(String(state.active_lore_pack)).toHaveLength(200);
  });
});

describe('CLI sources', () => {
  it('names the four sources with state and reason', async () => {
    const plugin = await loaded();
    const env = await call(plugin, 'sources');
    expect(env.ok).toBe(true);
    expect(env.effect).toBe('none');
    expect(env.data.sources.map((s: any) => s.id)).toEqual(['tasks', 'work', 'break', 'frontmatterPomodoro']);
    expect(env.data.tasknotes_detected).toBe(false);
    expect(env.data.session_history_readable).toBe(false);
    expect(env.data.sessions).toBeUndefined();
    expect(env.data.counting).toEqual(['frontmatterPomodoro']);
  });

  it('answers in text form with one line per source', async () => {
    const plugin = await loaded();
    const text = await runCli(plugin, `${ID}:sources`);
    expect(text).toContain('1 of 4 TaskNotes XP sources count: frontmatterPomodoro.');
    expect(text).toContain('tasks: off (rate-zero)');
  });

  it('refuses an unknown parameter', async () => {
    const plugin = await loaded();
    expect((await call(plugin, 'sources', { bogus: '1' })).error.code).toBe('usage');
  });

  it('answers failed when the sources cannot be read', async () => {
    const plugin = await loaded();
    plugin.collectTaskNotesInput = async () => { throw new Error('invented failure'); };
    expect((await call(plugin, 'sources')).error.code).toBe('failed');
  });
});

describe('CLI packs', () => {
  it('says that the library is empty', async () => {
    const plugin = await loaded();
    const env = await call(plugin, 'packs');
    expect(env.data).toMatchObject({ total: 0, listed: 0, active_lore: 'factory', active_loot: 'factory', packs: [] });
  });

  it('identifies packs by id; names only with the switch', async () => {
    const plugin = await loaded();
    plugin.data.settings.packLibrary = PACKS;
    plugin.data.settings.activeLorePackId = 'pack-a';
    const plain = await call(plugin, 'packs');
    expect(plain.data.packs).toEqual([
      { id: 'pack-a', sections: ['lore', 'persona'], active_for: ['lore'] },
      { id: 'pack-b', sections: ['loot'], active_for: [] },
    ]);
    expect(JSON.stringify(plain)).not.toContain('Invented');
    const named = await call(plugin, 'packs', { names: 'true' });
    expect(named.data.packs[0].name).toBe('Invented Harbour');
    expect(await runCli(plugin, `${ID}:packs`, { names: 'true' })).toContain('active lore: Invented Harbour, active loot: factory');
  });

  it('caps the list with limit= and says so', async () => {
    const plugin = await loaded();
    plugin.data.settings.packLibrary = PACKS;
    const env = await call(plugin, 'packs', { limit: '1' });
    expect(env.data).toMatchObject({ total: 2, listed: 1 });
    expect(await runCli(plugin, `${ID}:packs`, { limit: '1' })).toContain('2 packs are installed (1 listed)');
  });

  it('refuses a limit that is no whole number in range, and an unknown parameter', async () => {
    const plugin = await loaded();
    const bad: Array<Record<string, string>> = [{ limit: '0' }, { limit: 'many' }, { limit: '501' }, { id: 'pack-a' }];
    for (const params of bad) {
      expect((await call(plugin, 'packs', params)).error.code).toBe('usage');
    }
  });
});

describe('CLI lore', () => {
  async function atLevel(level: number): Promise<any> {
    const plugin = await loaded();
    plugin.data.settings.language = 'en';
    plugin.data.lastSnapshot = snapshot(level);
    return plugin;
  }

  it('gives the fragment of the current level, and an earlier one with level=', async () => {
    const plugin = await atLevel(3);
    const now = await call(plugin, 'lore');
    expect(now.data).toMatchObject({ level: 3, current_level: 3 });
    expect(now.data.text.length).toBeGreaterThan(0);
    expect((await call(plugin, 'lore', { level: '1' })).data).toMatchObject({ level: 1, current_level: 3 });
  });

  it('refuses a level that is not reached yet and gives nothing of it', async () => {
    const plugin = await atLevel(3);
    const env = await call(plugin, 'lore', { level: '4' });
    expect(env.error.code).toBe('refused');
    expect(env.data).toBeUndefined();
  });

  it('refuses without a computed status and when lore is off', async () => {
    const plugin = await loaded();
    expect((await call(plugin, 'lore')).error.code).toBe('refused');
    plugin.data.lastSnapshot = snapshot(3);
    plugin.data.settings.enableLore = false;
    expect((await call(plugin, 'lore')).error.message).toContain('switched off');
  });

  it('answers not-found for a level without a fragment', async () => {
    const plugin = await atLevel(3);
    plugin.data.settings.customLore = [{ level: 2, title: 'PIER', text: 'A pier.\nSecond line.' }];
    expect((await call(plugin, 'lore')).error.code).toBe('not-found');
    expect((await call(plugin, 'lore', { level: '2' })).data.text).toBe('A pier.\nSecond line.');
  });

  it('refuses bad parameters as usage', async () => {
    const plugin = await atLevel(3);
    const bad: Array<Record<string, string>> = [{ level: '0' }, { level: '1.5' }, { level: 'true' }, { bogus: '1' }, { vault: 'elsewhere' }];
    for (const params of bad) {
      expect((await call(plugin, 'lore', params)).error.code).toBe('usage');
    }
  });
});

describe('CLI actions only read', () => {
  it('no call saves plugin data or changes it', async () => {
    const plugin = await loaded();
    plugin.data.lastSnapshot = snapshot(3);
    plugin.data.settings.packLibrary = PACKS;
    const save = jest.spyOn(plugin, 'saveData');
    const before = JSON.stringify(plugin.data);
    for (const action of ['status', 'sources', 'packs', 'lore']) expect((await call(plugin, action)).effect).toBe('none');
    expect(save).not.toHaveBeenCalled();
    expect(JSON.stringify(plugin.data)).toBe(before);
  });
});

describe('command „Show current lore fragment“ reads the same lookup', () => {
  function showLore(data: any): () => void {
    const commands: any[] = [];
    registerCommands({ app: makeFakeApp(), data, addCommand: (c: any) => { commands.push(c); } } as never);
    return commands.find((c) => c.id === 'show-lore').callback;
  }

  it('notice without data, notice without lore, dialog with a fragment', async () => {
    const plugin = await loaded();
    setLang('en');
    const data = plugin.data;
    data.settings.language = 'en';
    const open = jest.spyOn(LoreRevealModal.prototype, 'open').mockImplementation(() => {});
    Notice.instances.length = 0;
    showLore(data)();
    data.lastSnapshot = snapshot(3);
    data.settings.enableLore = false;
    showLore(data)();
    expect(Notice.instances).toHaveLength(2);
    expect(Notice.instances[0].message).not.toEqual(Notice.instances[1].message);
    expect(open).not.toHaveBeenCalled();
    data.settings.enableLore = true;
    showLore(data)();
    expect(open).toHaveBeenCalledTimes(1);
    open.mockRestore();
  });
});
