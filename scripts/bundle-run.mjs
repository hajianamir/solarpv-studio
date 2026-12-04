// Bundle a focused test with esbuild API and run it (bypasses the tsx service worker).
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const entry = process.argv[2];
if (!entry) { console.error('usage: node bundle-run.mjs <test-entry.ts>'); process.exit(2); }
// Bundle into the workspace (not the OS temp dir, which the sandbox denies).
const outDir = join(process.cwd(), '.pvtest-out');
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
const outfile = join(outDir, 'bundle.cjs');
await build({
  entryPoints: [resolve(entry)],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  outfile,
  logLevel: 'warning',
  external: ['esbuild'],
});
const res = spawnSync(process.execPath, [outfile], { encoding: 'utf8' });
process.stdout.write(res.stdout || '');
process.stderr.write(res.stderr || '');
process.exit(res.status ?? 1);
