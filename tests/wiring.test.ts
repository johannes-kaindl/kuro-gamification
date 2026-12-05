// Verdrahtung der Plugin-Hülle: die Klasse ruft die App, und die styles.css ist die erzeugte Fassung der vendorten CSS-Konstanten. Die Fachtests laufen in obsidian-kit (`tests/apps/kuro-gamification/`).
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { findVendoredCss, missingKitCss } from './vendor/kit/kit-css';
import KuroPlugin from '../src/main';
import * as app from '../src/vendor/kit-app/kuro-gamification';
import { buildStyles } from '../scripts/build-styles.mjs';

vi.mock('../src/vendor/kit-app/kuro-gamification', async (original) => ({ ...(await original<typeof app>()), mountKuroGamification: vi.fn() }));

describe('Plugin-Hülle', () => {
  it('onload ruft mountKuroGamification mit dem Plugin', async () => {
    const plugin = Object.create(KuroPlugin.prototype) as KuroPlugin;
    await plugin.onload();
    expect(app.mountKuroGamification).toHaveBeenCalledWith(plugin);
  });
});

describe('styles.css', () => {
  const css = readFileSync('styles.css', 'utf8');
  const marker = (name: string): number => css.indexOf(`── ${name} (`);

  it('ist die erzeugte Fassung (nach jedem Neu-Vendoring: npm run styles)', () => {
    expect(css).toBe(buildStyles());
  });

  it('trägt jede *_CSS-Konstante der vendorten Bausteine wortgleich, ohne Einsetzungs-Rest', () => {
    const dir = 'src/vendor/kit-obsidian';
    expect(findVendoredCss(dir).length).toBeGreaterThan(0);
    expect(missingKitCss(dir, css)).toEqual([]);
    expect(css).not.toContain('${');
  });

  it('die Regeln der App stehen an ihren Plätzen zwischen den Bausteinen (.kuro-hub überschreibt .okit-hub-root bei gleicher Spezifität)', () => {
    const order = ['KURO_GAMIFICATION_CSS', 'HUB_CSS', 'KURO_GAMIFICATION_HUB_CSS', 'STREAM_AREA_CSS', 'COPY_BUTTON_CSS', 'KURO_GAMIFICATION_CONTEXT_CSS', 'ENDPOINT_LIST_CSS', 'KURO_GAMIFICATION_SOURCES_CSS', 'MODEL_BAR_CSS', 'CHAT_WINDOW_CSS'];
    const at = order.map(marker);
    expect(Math.min(...at)).toBeGreaterThan(-1);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });
});
