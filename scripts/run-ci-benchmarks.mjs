import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

// Core regressions must not depend on live climate, soil or geocoding responses.
// The separate gateway suite exercises provider data and unassessed textures.
const require = createRequire(import.meta.url);
const child = spawn(process.execPath, [require.resolve('tsx/cli'), 'scripts/run-all-benchmarks.ts'], {
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, REAL_INTERNET: 'false', VITE_REAL_INTERNET: 'false' },
});
// Checks truncates annotations at 4096 characters. Keep the error end of the
// output, prioritizing stderr even if stdout is still draining when Node exits.
const tailLimit = 3800;
let stdout = '';
let stderr = '';
child.stdout.setEncoding('utf8').on('data', chunk => { process.stdout.write(chunk); stdout = (stdout + chunk).slice(-tailLimit); });
child.stderr.setEncoding('utf8').on('data', chunk => { process.stderr.write(chunk); stderr = (stderr + chunk).slice(-tailLimit); });
child.on('error', (error) => { console.error(error); process.exitCode = 1; });
child.on('close', (code, signal) => {
  if (code !== 0) {
    const tail = `${stdout}\n${stderr}`.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A').slice(-tailLimit);
    if (process.env.GITHUB_ACTIONS === 'true') {
      console.error(`\n::error title=Benchmark failure diagnostics::Benchmark failed (exit=${code}, signal=${signal ?? 'none'}). Tail:%0A${tail}`);
    }
    process.exitCode = code && code > 0 ? code : 1;
  }
});
