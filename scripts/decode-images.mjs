// Restore exercise photos from base64 text files (pushed via text-only connector).
// Runs as part of `npm run build` so CI and local builds both get the JPGs.
// No-op when the real JPGs already exist or no .b64 files are present.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'assets', 'images');
let restored = 0;
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.jpg.b64')) continue;
  const out = join(dir, f.slice(0, -4));
  if (existsSync(out)) continue;
  writeFileSync(out, Buffer.from(readFileSync(join(dir, f), 'utf8'), 'base64'));
  restored++;
}
if (restored) console.log(`Restored ${restored} exercise images from base64`);

// CI: images restored before vite build.
