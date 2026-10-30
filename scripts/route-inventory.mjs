import fg from 'fast-glob';
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const defaultToolsDir = join(repoRoot, 'src/tools');

/**
 * @param {string} [toolsDir]
 * @returns {string[]}
 */
export function collectRoutes(toolsDir = defaultToolsDir) {
  const routes = new Set(['/', '/about']);

  const files = fg.sync('*/index.ts', { cwd: toolsDir, absolute: true });
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8');

    const pathMatch = content.match(/path:\s*['"`]([^'"`]+)['"`]/);
    if (pathMatch) {
      routes.add(pathMatch[1]);
    }

    const redirectMatch = content.match(/redirectFrom:\s*\[([^\]]+)\]/);
    if (redirectMatch?.[1]) {
      const redirectPaths = redirectMatch[1].match(/['"`]([^'"`]+)['"`]/g);
      redirectPaths?.forEach((p) => routes.add(p.replace(/['"`]/g, '')));
    }
  }

  return [...routes].sort();
}

/**
 * @param {string[]} current
 * @param {string[]} baseline
 * @returns {{ missingFromBaseline: string[]; extraInBaseline: string[] }}
 */
export function diffRoutes(current, baseline) {
  const baselineSet = new Set(baseline);
  const currentSet = new Set(current);
  const missingFromBaseline = current.filter((route) => !baselineSet.has(route));
  const extraInBaseline = baseline.filter((route) => !currentSet.has(route));
  return { missingFromBaseline, extraInBaseline };
}

/**
 * @param {{ missingFromBaseline: string[]; extraInBaseline: string[] }} diff
 */
export function printRouteDiff(diff) {
  for (const route of diff.missingFromBaseline) {
    console.error(`missing from baseline: ${route}`);
  }
  for (const route of diff.extraInBaseline) {
    console.error(`extra in baseline (not in current tree): ${route}`);
  }
}

function usage() {
  console.error('Usage: node scripts/route-inventory.mjs write <out.json>');
  console.error('       node scripts/route-inventory.mjs compare <baseline.json>');
}

function main() {
  const [command, targetPath] = process.argv.slice(2);
  if (!command || !targetPath) {
    usage();
    process.exit(2);
  }

  if (command === 'write') {
    const routes = collectRoutes();
    fs.writeFileSync(targetPath, `${JSON.stringify({ routes }, null, 2)}\n`);
    process.exit(0);
  }

  if (command === 'compare') {
    const baselineFile = JSON.parse(fs.readFileSync(targetPath, 'utf-8'));
    if (!Array.isArray(baselineFile.routes)) {
      console.error('Invalid baseline: expected { routes: string[] }');
      process.exit(2);
    }

    const current = collectRoutes();
    const diff = diffRoutes(current, baselineFile.routes);
    if (diff.missingFromBaseline.length === 0 && diff.extraInBaseline.length === 0) {
      process.exit(0);
    }

    printRouteDiff(diff);
    process.exit(1);
  }

  usage();
  process.exit(2);
}

const isMain =
  process.argv[1] && fileURLToPath(import.meta.url) === join(process.argv[1].replace(/\\/g, '/'));
if (isMain || process.argv[1]?.endsWith('route-inventory.mjs')) {
  main();
}
