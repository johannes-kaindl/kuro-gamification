/* Die Sprache folgt der Einstellung an den zwei Stellen, an denen Daten oder Einstellungen wechseln (DataStore.merge, Plugin.persist).
   Ohne diese zwei Aufrufe sprächen Notices nach Import, Laden oder Umschalten in der alten Sprache. */
import { DataStore } from '../src/persistence/DataStore';
import KuroPlugin from '../src/main';
import { setLang, t } from '../src/i18n';
import { DEFAULT_PLUGIN_DATA } from '../src/types';
import { de } from '../src/i18n/de';
import { en } from '../src/i18n/en';

const KEY = 'chat.you';

describe('Sprache folgt der Einstellung', () => {
  it('DataStore.merge setzt die Sprache der Daten, die hereinkommen', () => {
    setLang('en');
    new DataStore({} as never).merge({ settings: { language: 'de' } as never });
    expect(t(KEY)).toBe(de[KEY]);
    expect(de[KEY]).not.toBe(en[KEY]);
  });

  it('Plugin.persist setzt die Sprache der Einstellung vor dem Speichern', async () => {
    setLang('en');
    const data = structuredClone(DEFAULT_PLUGIN_DATA);
    data.settings.language = 'de';
    const plugin = Object.assign(Object.create(KuroPlugin.prototype), { data, dataStore: { save: async () => {} } }) as KuroPlugin;
    await plugin.persist();
    expect(t(KEY)).toBe(de[KEY]);
  });
});
