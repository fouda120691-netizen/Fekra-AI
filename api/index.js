// Placeholder entry for the Vercel serverless function.
//
// This committed file exists so Vercel's pre-build validation finds a
// function matching the "api/index.js" pattern in vercel.json. During
// the Vercel build, scripts/build-vercel-api.mjs overwrites this file
// with the esbuild bundle of ../server.ts (the real Express app), and
// that bundle is what actually gets deployed.
//
// If this placeholder is ever served as-is (build step skipped), it
// fails safe with a 503 JSON instead of crashing.
export default function handler(req, res) {
  res.statusCode = 503;
  res.setHeader('Content-Type', 'application/json');
  res.end(
    JSON.stringify({
      success: false,
      error: 'API bundle not built. Run: node scripts/build-vercel-api.mjs',
    }),
  );
}
