// Bundle the Express server into a single Vercel serverless function.
// Runs during Vercel's buildCommand (see vercel.json), overwriting the
// committed placeholder at api/index.js (the placeholder must stay
// committed: Vercel validates the vercel.json functions pattern
// against the repo before building, and an absent file fails the
// deploy with [unused_function]). Bundling (vs @vercel/node per-file
// TS compile) avoids ESM extensionless-import failures for
// './src/lib/coach-routing' etc. and keeps cold starts self-contained.
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';

mkdirSync('api', { recursive: true });

await build({
  entryPoints: ['server.ts'],
  outfile: 'api/index.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  // Vite is only dynamically imported for local dev middleware and is
  // never loaded on Vercel (startServer is skipped when VERCEL is set).
  external: ['vite'],
  banner: {
    js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
  },
  logLevel: 'info',
});
