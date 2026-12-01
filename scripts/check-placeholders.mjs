// Runs before every build and warns if the legal pages still have placeholders.
import { readFileSync } from 'node:fs';
const bad = [];
for (const f of ['public/about.html', 'public/privacy.html']) {
  const t = readFileSync(f, 'utf8');
  for (const m of t.matchAll(/REPLACE_WITH_[A-Z_]+/g)) bad.push(`${f}: ${m[0]}`);
}
if (bad.length) console.warn('\n!! Fill these in before sharing the site (ad networks check them):\n   ' + bad.join('\n   ') + '\n');
