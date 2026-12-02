/* Befehle, die die Oberfläche sonst nur über Knöpfe erreicht (UI-STANDARD §11): Einstellungen öffnen, Willkommen zeigen. */
import { registerCommands } from '../src/commands/registerCommands';
import { WelcomeModal } from '../src/modals/WelcomeModal';
import { setLang } from '../src/i18n';

function register() {
  setLang('en');
  const commands: Array<{ id: string; name: string; callback?: () => void }> = [];
  const openOwnSettings = jest.fn();
  const plugin = { app: {}, openOwnSettings, addCommand: (c: any) => { commands.push(c); } };
  registerCommands(plugin as never);
  return { openOwnSettings, byId: (id: string) => commands.find((c) => c.id === id) };
}

describe('registerCommands', () => {
  it('open-settings öffnet den eigenen Einstellungs-Tab', () => {
    const r = register();
    expect(r.byId('open-settings')?.name).toBe('Open settings');
    r.byId('open-settings')?.callback?.();
    expect(r.openOwnSettings).toHaveBeenCalledTimes(1);
  });

  it('show-welcome öffnet den Willkommens-Dialog', () => {
    const open = jest.spyOn(WelcomeModal.prototype, 'open').mockImplementation(() => {});
    const r = register();
    expect(r.byId('show-welcome')?.name).toBe('Show welcome');
    r.byId('show-welcome')?.callback?.();
    expect(open).toHaveBeenCalledTimes(1);
    open.mockRestore();
  });
});
