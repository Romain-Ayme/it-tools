import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const scriptPath = join(repoRoot, 'scripts/route-inventory.mjs');

test('route inventory compare detects missing path', () => {
  const dir = mkdtempSync(join(tmpdir(), 'route-inv-'));
  const baselinePath = join(dir, 'baseline.json');
  writeFileSync(baselinePath, JSON.stringify({ routes: ['/', '/about'] }, null, 2));

  const result = spawnSync('node', [scriptPath, 'compare', baselinePath], {
    cwd: repoRoot,
    encoding: 'utf8',
  });

  assert.equal(result.status, 1);
  assert.match(`${result.stdout}${result.stderr}`, /\/zalgo/);
});
