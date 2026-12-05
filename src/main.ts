// Plugin-Hülle: der ganze Code liegt in der App `kuro-gamification` von obsidian-kit (vendort nach `src/vendor/kit-app/kuro-gamification/`, `tools/kit-sync`).
import { Plugin } from 'obsidian';
import { mountKuroGamification } from './vendor/kit-app/kuro-gamification';

export default class KuroPlugin extends Plugin {
  async onload(): Promise<void> {
    await mountKuroGamification(this);
  }
}
