import { spawnSync } from 'node:child_process';

// Trusted workflow commands only. Keep full runner output and provide a short
// failure annotation for reviewers without access to the log download host.
const args = process.argv.slice(2);
if (!args.length) throw new Error('Command required');
const result = spawnSync(args.join(' '), { shell: true, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const { stdout = '', stderr = '' } = result;
process.stdout.write(stdout ?? '');
process.stderr.write(stderr ?? '');
if (result.status !== 0) {
  // Keep the error, not the beginning of a large log truncated by Checks.
  const tail = [stdout, stderr, result.error].join('\n').slice(-3800)
    .replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A').slice(-3800);
  console.log(`\n::error title=Bounded command failure::${tail}`);
}
process.exitCode = result.status ?? 1;
