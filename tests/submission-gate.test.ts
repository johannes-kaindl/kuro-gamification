/* ==========================================================
   Die ausgelieferten Dateien dieses Repos gegen das SubmissionGate der App (manifest.json,
   LICENSE). Die Fälle des Gates selbst laufen in obsidian-kit
   (`tests/apps/kuro-gamification/submission-gate.test.ts`).
   ========================================================== */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { validateLicense, validateManifest } from '../src/vendor/kit-app/kuro-gamification/core/engine/SubmissionGate';

describe('the real shipped files pass the gate (the actual guard)', () => {
  const read = (name: string): string => readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), 'utf8');

  test('manifest.json passes validateManifest', () => {
    const manifest = JSON.parse(read('manifest.json'));
    expect(validateManifest(manifest)).toEqual([]);
  });

  test('LICENSE passes validateLicense', () => {
    const license = read('LICENSE');
    expect(validateLicense(license, { currentYear: 2026 })).toEqual([]);
  });
});
