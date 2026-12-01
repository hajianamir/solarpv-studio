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
    writeFileSync(join(module, 'cli.cjs'), `console.log('fixture%line');console.error('diagnostic');process.exit(${status});`);
    const result = spawnSync(process.execPath, [join(dir, 'runner.mjs')], { cwd: dir, encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: 'true' } });
    assert.equal(result.status, status);
    assert.match(result.stdout, /fixture%line/);
    assert.match(result.stderr, /diagnostic/);
    if (status === 0) assert.doesNotMatch(result.stderr, /::error/);
    else {
      assert.match(result.stderr, /::error title=Benchmark failure diagnostics::/);
      assert.match(result.stderr, /fixture%25line%0A/);
    }
  }
  console.log('PASS: CI diagnostics preserve success/nonzero exit, output and escaped failure annotation.');
} finally { rmSync(dir, { recursive: true, force: true }); }
