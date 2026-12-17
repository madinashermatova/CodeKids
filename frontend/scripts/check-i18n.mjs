// Fails when code uses a translation key that the English dictionary does not define (task 11.1).
// Looks for string literals passed to the transloco pipe / translate() / t(): 'a.b' | transloco, translate('a.b'), t('a.b').
// Dictionary parity (en = uz = ru) is enforced by src/app/core/i18n/i18n.spec.ts.
// Usage: node scripts/check-i18n.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'app');
const en = JSON.parse(readFileSync(join(root, 'i18n', 'en.json'), 'utf8'));
const defined = new Set();
(function walk(tree, prefix) {
  for (const [k, v] of Object.entries(tree)) typeof v === 'object' && v !== null ? walk(v, `${prefix}${k}.`) : defined.add(`${prefix}${k}`);
})(en, '');

const files = [];
(function scan(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) scan(path);
    else if (/\.(ts|html)$/.test(name) && !/\.spec\.ts$/.test(name)) files.push(path);
  }
})(root);

const patterns = [
  /['"]([A-Za-z0-9_.-]+\.[A-Za-z0-9_.-]+)['"]\s*\|\s*transloco/g, // 'a.b' | transloco
  /\b(?:translate|selectTranslate|t)\(\s*['"`]([A-Za-z0-9_.-]+\.[A-Za-z0-9_.-]+)['"`]/g, // translate('a.b')
];
const missing = [];
const used = new Set();
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const re of patterns) for (const m of text.matchAll(re)) {
    used.add(m[1]);
    if (!defined.has(m[1])) missing.push(`${file.slice(root.length + 1)}: ${m[1]}`);
  }
}
if (missing.length) {
  console.error('i18n check failed, keys used but not defined in en.json:\n- ' + missing.join('\n- '));
  process.exit(1);
}
console.log(`i18n check passed (${defined.size} keys defined, ${used.size} used in code or templates).`);
