// vendored from obsidian-kit@0.168.0, src/apps/kuro-gamification/obsidian/views/KuroStatusCodeBlockProcessor.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   ```kuro-status``` MarkdownCodeBlockProcessor — embeds the
   status snapshot into any note. Optional YAML config inside
   the block tweaks visibility per embed.
   ========================================================== */
import { MarkdownRenderChild } from 'obsidian';
import type { MarkdownPostProcessorContext } from 'obsidian';
import type { KuroApp } from '../app';
import { KuroStatusRenderer } from './KuroStatusRenderer';
import type { StatusBlockMode } from '../../core/types';
import { t } from '../../core/i18n';
import { errorMessage } from '../../../../kit/error-message';

interface BlockConfig {
  mode: StatusBlockMode;
  loot: boolean;
  lore: boolean;
  breakdown: boolean;
}

const DEFAULT_BLOCK_CONFIG: BlockConfig = {
  mode: 'full',
  loot: true,
  lore: true,
  breakdown: false,
};

export function makeKuroCodeBlockProcessor(plugin: KuroApp) {
  return (source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) => {
    let cfg: BlockConfig = { ...DEFAULT_BLOCK_CONFIG };
    try {
      cfg = parseBlockConfig(source);
    } catch (err) {
      el.createDiv({
        cls: 'kuro-codeblock-error',
        text: t('codeblock.error.invalidConfig', {
          err: errorMessage(err),
        }),
      });
      return;
    }

    const draw = (): void => {
      el.empty();
      const snap = plugin.data.lastSnapshot;
      if (!snap) {
        el.createEl('pre', {
          cls: 'kuro-status',
          text: t('codeblock.noData'),
        });
        return;
      }

      KuroStatusRenderer.render(el, snap, plugin.data.settings, {
        mode: cfg.mode,
        showLoot: cfg.loot,
        showLore: cfg.lore,
        showBreakdown: cfg.breakdown,
      });
    };
    draw();
    // Der Block lebt so lange wie sein Abschnitt in der Notiz; die Abmeldung hängt an diesem Kind.
    const child = new MarkdownRenderChild(el);
    // Erst beim Laden anmelden: eine nie geladene Komponente räumt beim Entladen nichts ab.
    child.onload = () => { child.register(plugin.onSnapshot(draw)); };
    ctx.addChild(child);
  };
}

function parseBlockConfig(source: string): BlockConfig {
  const cfg: BlockConfig = { ...DEFAULT_BLOCK_CONFIG };
  for (const raw of source.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^([a-zA-Z_]+)\s*:\s*(.+)$/);
    if (!m) continue;
    const [, rawKey = '', rawVal = ''] = m;
    const key = rawKey.toLowerCase();
    const val = rawVal.trim().toLowerCase();
    switch (key) {
      case 'mode':
        if (val === 'full' || val === 'compact' || val === 'minimal') cfg.mode = val;
        break;
      case 'loot':
        cfg.loot = parseBool(val);
        break;
      case 'lore':
        cfg.lore = parseBool(val);
        break;
      case 'breakdown':
        cfg.breakdown = parseBool(val);
        break;
      default:
        // ignore unknown keys silently
        break;
    }
  }
  return cfg;
}

function parseBool(s: string): boolean {
  if (s === 'show' || s === 'true' || s === 'yes' || s === 'on' || s === '1') return true;
  if (s === 'hide' || s === 'false' || s === 'no' || s === 'off' || s === '0') return false;
  throw new Error(`expected boolean, got "${s}"`);
}
