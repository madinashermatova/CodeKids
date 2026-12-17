// Verifies the production build against deploy/security-headers.conf (task 10.3):
//  1. index.html has no inline <script> and no inline event handlers,
//  2. every external URL in index.html is allowed by the policy,
//  3. the policy forbids objects and framing and does not allow 'unsafe-eval' or script 'unsafe-inline'.
// Usage: node scripts/check-csp.mjs   (after `ng build`)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, '..', 'dist', 'codekids-frontend', 'browser', 'index.html'), 'utf8');
const conf = readFileSync(join(here, '..', '..', 'deploy', 'security-headers.conf'), 'utf8');
const policy = /add_header Content-Security-Policy-Report-Only "([^"]+)"/.exec(conf)?.[1];
const problems = [];
if (!policy) problems.push('no Content-Security-Policy-Report-Only line in deploy/security-headers.conf');

const directives = new Map((policy ?? '').split(';').map((d) => d.trim().split(/\s+/)).filter((d) => d[0]).map(([n, ...v]) => [n, v]));
const get = (n) => directives.get(n) ?? directives.get('default-src') ?? [];

for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
  if (!/\bsrc=/.test(m[1]) || m[2].trim()) problems.push('inline <script> in index.html');
}
if (/\son[a-z]+\s*=/.test(html.replace(/<style[\s\S]*?<\/style>/g, ''))) problems.push('inline event handler attribute in index.html');
for (const m of html.matchAll(/(?:src|href)="(https?:\/\/[^"]+)"/g)) {
  const origin = new URL(m[1]).origin;
  if (!get('script-src').includes(origin) && !get('style-src').includes(origin)) problems.push(`external resource not allowed by the policy: ${origin}`);
}
if (!get('object-src').includes("'none'")) problems.push("object-src must be 'none'");
if (!get('frame-ancestors').includes("'none'")) problems.push("frame-ancestors must be 'none'");
if (get('script-src').some((v) => v === "'unsafe-inline'" || v === "'unsafe-eval'")) problems.push('script-src must not allow unsafe-inline/unsafe-eval');

if (problems.length) {
  console.error('CSP check failed:\n- ' + problems.join('\n- '));
  process.exit(1);
}
console.log(`CSP check passed (${directives.size} directives, index.html has no inline script).`);
