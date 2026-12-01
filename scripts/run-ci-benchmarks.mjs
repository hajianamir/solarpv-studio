import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

// Preserve the benchmark command/result; surface bounded diagnostics through
// Checks annotations when GitHub's separate signed-log host is inaccessible.
const require = createRequire(import.meta.url);
const child = spawn(process.execPath, [require.resolve('tsx/cli'), 'scripts/run-all-benchmarks.ts'], {
  stdio: ['ignore', 'pipe', 'pipe'], env: process.env,
});
let tail = '';
const retain = (chunk) => { tail = (tail + chunk.toString()).slice(-24000); };
child.stdout.on('data', (chunk) => { process.stdout.write(chunk); retain(chunk); });
child.stderr.on('data', (chunk) => { process.stderr.write(chunk); retain(chunk); });
child.on('error', (error) => { console.error(error); process.exitCode = 1; });
child.on('close', (code, signal) => {
  if (code !== 0) {
    const text = `Benchmark failed (exit=${code}, signal=${signal ?? 'none'}). Tail:\n${tail}`;
    const escaped = text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
    if (process.env.GITHUB_ACTIONS === 'true') console.error(`::error title=Benchmark failure diagnostics::${escaped}`);
    process.exitCode = code && code > 0 ? code : 1;
  }
});
