// vendored from obsidian-kit@0.168.0, src/apps/kuro-gamification/obsidian/commands/cli.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// The plugin's actions at the Obsidian CLI (`kuro-gamification:<name>`), under the contract of the kit (`cli-actions`).
// Each action calls what the surface calls (`diagnoseSources` of the source panel, `LoreEngine.lookup` of the lore command, the pack
// library of the settings) and turns the result into an answer. The writing actions (`recompute`, `activate-pack`) change only the plugin state.
// Deliberately not bound: everything that asks or chooses in a dialog (delete-pack, reset-unit, adjust-xp, redeem-loot, import-pack, export-pack), everything that
// overwrites or empties data (import-data, reset-data, export-data while a plain-text key of an old data.json is unmeasured), remember and the two TaskNotes
// adoptions (they belong to the source panel), and ask (it sends the day context to an endpoint). The answers are English and do not go through
// the plugin's i18n.
import type { CliAction, CliCall } from '../../../../kit-obsidian/cli-actions';
import { CliActionError, cliNumberParam, cliStateText, type CliOutcome } from '../../../../kit/cli-contract';
import { LoreEngine } from '../../core/engine/LoreEngine';
import { diagnoseSources, type SourceDiagnosis, type TaskNotesInput } from '../../core/engine/TaskNotesXp';
import type { InstalledPack, KuroPluginData, KuroSettings, KuroSnapshot } from '../../core/types';
import { activePacks, activatePack, canActivatePack } from '../../core/utils/packLibrary';
import type { ComputedStatus } from '../app';

/** What the actions need from the plugin. `data` is read on every call: an import or a reset replaces the object. */
export interface KuroCliHost {
  data: KuroPluginData;
  collectTaskNotesInput(): Promise<TaskNotesInput>;
  computeStatus(): Promise<ComputedStatus>;
  applyStatus(computed: ComputedStatus): Promise<void>;
  persist(): Promise<boolean>;
  refreshStatus(force: boolean): Promise<void>;
  refreshSettingsOverview(): void;
}

const FACTORY = 'factory';
const PACK_LIMIT = 50;
const PACK_LIMIT_MAX = 500;

/** What `kuro-gamification:status` shows: the last computed status, the switches and the active packs. No note text, no endpoint
 *  address, no key. Before the first computation the figures of the snapshot are absent. */
export function cliState(data: KuroPluginData, chatEndpointConfigured: boolean): Record<string, unknown> {
  const s = data.settings;
  const snap = data.lastSnapshot;
  const active = activePacks(s);
  return {
    snapshot_computed: snap !== null,
    ...(snap === null ? {} : {
      computed_at: cliStateText(snap.computedAt),
      level: snap.currentLevel.level,
      level_title: cliStateText(snap.currentLevel.title),
      total_xp: snap.totalXp,
      xp_to_next_level: snap.xpToNext,
      streak_days: snap.streak,
      freeze_tokens: snap.freezeTokens,
      today_done: snap.todayDone,
      today_total: snap.todayTotal,
      available_drops: snap.availableDrops,
    }),
    redeemed_drops: data.redeemedDrops.length,
    unlocked_lore: data.unlockedLore.length,
    installed_packs: s.packLibrary.length,
    active_lore_pack: cliStateText(active.lore?.name ?? FACTORY),
    active_loot_pack: cliStateText(active.loot?.name ?? FACTORY),
    streaks_enabled: s.enableStreaks,
    loot_enabled: s.enableLoot,
    lore_enabled: s.enableLore,
    chat_enabled: s.enableChat,
    chat_endpoint_configured: chatEndpointConfigured,
  };
}

function sourceLine(d: SourceDiagnosis): string {
  const facts = Object.entries(d.facts).map(([k, v]) => `${k} ${v}`).join(', ');
  return `${d.id}: ${d.state} (${d.reason})${facts === '' ? '' : `, ${facts}`}`;
}

async function readSources(host: KuroCliHost): Promise<CliOutcome> {
  const input = await host.collectTaskNotesInput();
  const sources = diagnoseSources(input);
  const counting = sources.filter((d) => d.state === 'ok').map((d) => d.id);
  return {
    summary: counting.length === 0
      ? `None of the ${sources.length} TaskNotes XP sources counts.`
      : `${counting.length} of ${sources.length} TaskNotes XP sources count: ${counting.join(', ')}.`,
    details: sources.map(sourceLine),
    effect: 'none',
    data: {
      sources,
      counting,
      tasknotes_detected: input.config !== null,
      session_history_readable: input.sessions !== null,
      completed_tasks: input.tasks.length,
      ...(input.sessions === null ? {} : { sessions: input.sessions.length }),
    },
  };
}

const PACK_SECTIONS = ['lore', 'loot', 'persona'] as const;

function listPacks(settings: KuroSettings, call: CliCall): CliOutcome {
  const limit = cliNumberParam(call.values, 'limit', { fallback: PACK_LIMIT, min: 1, max: PACK_LIMIT_MAX, whole: true });
  const withNames = call.flags.names === true;
  const active = activePacks(settings);
  const entry = (p: InstalledPack): Record<string, unknown> => ({
    id: p.id,
    ...(withNames ? { name: p.name } : {}),
    sections: PACK_SECTIONS.filter((k) => p[k] !== undefined),
    active_for: (['lore', 'loot'] as const).filter((k) => active[k]?.id === p.id),
  });
  const total = settings.packLibrary.length;
  const shown = settings.packLibrary.slice(0, limit);
  const named = (p: InstalledPack | null): string => (p === null ? FACTORY : withNames ? p.name : p.id);
  return {
    summary: `${total === 1 ? '1 pack is' : `${total} packs are`} installed${shown.length < total ? ` (${shown.length} listed)` : ''}; `
      + `active lore: ${named(active.lore)}, active loot: ${named(active.loot)}.`,
    details: shown.map((p) => {
      const e = entry(p);
      const activeFor = e.active_for as string[];
      return `${p.id}${withNames ? ` ${p.name}` : ''}: ${(e.sections as string[]).join(', ') || 'empty'}`
        + `${activeFor.length === 0 ? '' : ` (active for ${activeFor.join(', ')})`}`;
    }),
    effect: 'none',
    data: {
      total,
      listed: shown.length,
      active_lore: active.lore?.id ?? FACTORY,
      active_loot: active.loot?.id ?? FACTORY,
      packs: shown.map(entry),
    },
  };
}

function readLore(data: KuroPluginData, call: CliCall): CliOutcome {
  const level = call.values.level === undefined ? undefined : cliNumberParam(call.values, 'level', { fallback: 1, min: 1, whole: true });
  const found = LoreEngine.lookup(data.lastSnapshot, data.settings, level);
  switch (found.kind) {
    case 'no-snapshot':
      throw new CliActionError('refused', 'the status has not been computed yet', 'Run "Recompute status" in the app, then ask again.');
    case 'off':
      throw new CliActionError('refused', 'lore is switched off', 'Turn on "Lore reveal enabled" in the settings of the plugin.');
    case 'locked':
      throw new CliActionError('refused', `level ${found.level} is not reached yet (current level ${found.current})`, 'A fragment is shown from the level that unlocks it.');
    case 'no-fragment':
      throw new CliActionError('not-found', `there is no lore fragment for level ${found.level}`);
    case 'ok':
      return {
        summary: `Lore fragment of level ${found.level}: ${found.fragment.title}`,
        details: found.fragment.text.split('\n'),
        effect: 'none',
        data: { level: found.level, current_level: found.current, title: found.fragment.title, text: found.fragment.text },
      };
  }
}

const figures = (s: KuroSnapshot | null): Record<string, unknown> | null =>
  s === null ? null : { total_xp: s.totalXp, level: s.currentLevel.level, streak_days: s.streak, freeze_tokens: s.freezeTokens, available_drops: s.availableDrops };

/** The dry run and the real run share this: compute, then say what differs from the stored snapshot (without `computedAt`). */
async function recompute(host: KuroCliHost, apply: boolean): Promise<CliOutcome> {
  const computed = await host.computeStatus();
  const before = host.data.lastSnapshot;
  const timeless = (s: KuroSnapshot | null): string => JSON.stringify(s && { ...s, computedAt: '' });
  const locked = computed.fragment !== null && !host.data.unlockedLore.includes(computed.fragment.level);
  const change = timeless(before) !== timeless(computed.snap) || locked;
  // Read before applying: applyStatus replaces `lastSnapshot`.
  const data = { before: figures(before), after: figures(computed.snap) };
  if (apply && change) {
    await host.applyStatus(computed);
    if (!await host.persist()) throw new CliActionError('failed', 'The status was recomputed but could not be saved.');
  }
  const verb = apply ? 'Recomputed' : 'Would recompute';
  return {
    summary: change ? `${verb} the status: level ${computed.snap.currentLevel.level}, ${computed.snap.totalXp} XP.` : 'The status is already current.',
    effect: change ? 'changed' : 'unchanged',
    data,
  };
}

function packToActivate(host: KuroCliHost, call: CliCall): InstalledPack {
  const id = call.values.id ?? '';
  if (id === '') throw new CliActionError('usage', 'id=<pack id> is required (see the packs action).');
  const pack = host.data.settings.packLibrary.find((p) => p.id === id);
  if (!pack) throw new CliActionError('not-found', `No installed pack has the id ${cliStateText(id)}.`);
  return pack;
}

async function activate(host: KuroCliHost, call: CliCall, apply: boolean): Promise<CliOutcome> {
  const pack = packToActivate(host, call);
  const settings = host.data.settings;
  const change = canActivatePack(settings, pack);
  if (apply && change) {
    host.data.settings = activatePack(settings, pack.id);
    if (!await host.persist()) {
      host.data.settings = settings;
      throw new CliActionError('failed', 'The pack could not be saved; nothing changed.');
    }
    // As in the settings: loot and lore of the new pack show up in the status right away (a failed computation is only logged).
    await host.refreshStatus(true);
    host.refreshSettingsOverview();
  }
  return {
    summary: change ? `${apply ? 'Activated' : 'Would activate'} the pack ${cliStateText(pack.id)}.` : `The pack ${cliStateText(pack.id)} is already active.`,
    effect: change ? 'changed' : 'unchanged',
    data: { id: pack.id },
  };
}

/** The actions of this plugin. */
export function kuroCliActions(host: KuroCliHost): CliAction[] {
  return [
    {
      name: 'sources',
      description: 'Say which TaskNotes XP sources count (completed tasks, work sessions, breaks, pomodoro field) and why the others do not.',
      writes: false,
      run: () => readSources(host),
    },
    {
      name: 'packs',
      description: 'List the installed lore and loot packs and which of them are active.',
      writes: false,
      params: [
        { name: 'limit', value: '<n>', description: `How many packs to list, 1 to ${PACK_LIMIT_MAX} (default ${PACK_LIMIT}).` },
        { name: 'names', description: 'Also give the names of the packs; without it they are identified by id.' },
      ],
      run: (call) => listPacks(host.data.settings, call),
    },
    {
      name: 'lore',
      description: 'Show the lore fragment of the current level, or of an earlier one with level=.',
      writes: false,
      params: [{ name: 'level', value: '<n>', description: 'A level up to the current one (default: the current level).' }],
      run: (call) => readLore(host.data, call),
    },
    {
      name: 'recompute',
      description: 'Recompute XP, level and streak from the daily and weekly notes and TaskNotes, as the refresh button does. Writes only the plugin state (data.json), no note.',
      writes: true,
      stateOnly: true,
      dryRun: true,
      preview: () => recompute(host, false),
      run: () => recompute(host, true),
    },
    {
      name: 'activate-pack',
      description: 'Activate an installed lore or loot pack (id=, see packs). Writes only the plugin settings; no note is touched.',
      writes: true,
      stateOnly: true,
      dryRun: true,
      params: [{ name: 'id', value: '<pack-id>', description: 'The id of an installed pack.' }],
      preview: (call) => activate(host, call, false),
      run: (call) => activate(host, call, true),
    },
  ];
}
