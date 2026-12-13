import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
const dir = mkdtempSync(join(tmpdir(), 'ci-diagnostics-'));
try {
  copyFileSync(resolve('scripts/run-ci-benchmarks.mjs'), join(dir, 'runner.mjs'));
  const module = join(dir, 'node_modules/tsx');
  mkdirSync(module, { recursive: true });
  writeFileSync(join(module, 'package.json'), JSON.stringify({ exports: { './cli': './cli.cjs' } }));
  for (const status of [0, 7]) {
    writeFileSync(join(module, 'cli.cjs'), `
      console.log('prelude'.repeat(4000));
      console.log('fixture%line');
      process.stderr.write('first\\r\\nlast diagnostic');
      if (process.env.REAL_INTERNET !== 'false' || process.env.VITE_REAL_INTERNET !== 'false') process.exit(42);
      process.exitCode = ${status};
    `);
    const result = spawnSync(process.execPath, [join(dir, 'runner.mjs')], {
      cwd: dir, encoding: 'utf8',
      env: { ...process.env, GITHUB_ACTIONS: 'true', REAL_INTERNET: 'true', VITE_REAL_INTERNET: 'true' },
    });
    assert.equal(result.status, status);
    assert.match(result.stdout, /fixture%line/);
    assert.match(result.stderr, /diagnostic/);
    if (status === 0) assert.doesNotMatch(result.stderr, /::error/);
    else {
      const annotation = result.stderr.split('\n::error title=Benchmark failure diagnostics::')[1];
      assert.ok(annotation && annotation.length <= 4096, 'Checks must not truncate the failure');
      assert.match(annotation, /fixture%25line%0A/);
      assert.match(annotation, /first%0D%0Alast diagnostic/);
    }
  }
  writeFileSync(join(dir, 'fail.cjs'), `
    console.log('long % message\\n'.repeat(2000));
    console.error('final%diagnostic');
    process.exitCode = 9;
  `);
  const command = spawnSync(process.execPath, [resolve('scripts/ci-command.mjs'), 'node', 'fail.cjs'], {
    cwd: dir, encoding: 'utf8',
  });
  assert.equal(command.status, 9);
  assert.match(command.stdout, /long % message/);
  assert.match(command.stderr, /final%diagnostic/);
  const tail = command.stdout.split('::error title=Bounded command failure::')[1];
  assert.ok(tail && tail.length <= 4096);
  assert.match(tail, /final%25diagnostic/);
  console.log('PASS: offline CI benchmarks and bounded diagnostics preserve full output and exit codes.');
} finally { rmSync(dir, { recursive: true, force: true }); }
