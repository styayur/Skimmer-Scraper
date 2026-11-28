import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

test('clip only observed complete reads, preserve unavailable fields, reject a different schedule', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'synthetic-adlx-report-'));
  const save = (file, value) => writeFile(path.join(dir, file), JSON.stringify(value));
  const report = () => JSON.parse(execFileSync(process.execPath,
    [fileURLToPath(new URL('pair.mjs', import.meta.url)), 'report', dir], { encoding: 'utf8', windowsHide: true }));
  const policy = { frozen: true, frozenUtc: '2000-01-01T00:00:00Z', sha256: 'a'.repeat(64),
    slots: 4, intervalMs: 1000, adapter: 'synthetic', pciVendorDevice: 'test:test' };
  const status = { state: 'sampler exited', sha256: policy.sha256, slots: 4, intervalMs: 1000, adapter: policy.adapter, code: 0 };
  const legs = [];
  try {
    await save('protocol.json', { comparisonStock: 'original', productSource: 'changed' });
    await save('sensor-policy.json', policy);
    for (const [i, side] of ['stock', 'candidate'].entries()) {
      const t = Date.UTC(2000, 0, 2, i), supported = { supported: true, code: 0 };
      const rows = [
        { record: 'session', requestedSlots: 4, intervalMs: 1000, adapterMatch: policy.adapter,
          sdkCommit: 'd9f04a9bba022d6cf6333f005dd540b4ad19fb63' },
        { record: 'runtime', versionCode: 0, version: 'synthetic' },
        { record: 'adapter', index: 0, name: 'synthetic', vendorId: 'test', deviceId: 'test' },
        { record: 'capabilities', index: 0, name: 'synthetic', fields: {
          clockMHz: supported, temperatureC: supported, activityPct: supported, powerW: { supported: false, code: 0 } } },
      ];
      for (const [slot, offset] of [-1000, 0, 999, 2000].entries()) {
        const zero = { state: 'ok', code: 0, value: 0 };
        rows.push({ record: 'sample', slot, elapsedMs: offset + 1000, unixMs: t + offset, readUs: 2000,
          fields: { clockMHz: zero, temperatureC: { state: 'read-error', code: 3, value: null },
            powerW: { state: 'unsupported', code: null, value: null }, activityPct: zero } });
      }
      rows.push({ record: 'summary', emitted: 4, skippedSlots: 0 }, { record: 'end', terminateCode: 0 });
      await writeFile(path.join(dir, side + '.adlx.jsonl'), rows.map(r => JSON.stringify(r)).join('\n') + '\n');
      await save(side + '.adlx-status.json', status);
      legs.push({ label: side, block: 1, pass: 1, position: i + 1, side, source: i ? 'changed' : 'original',
        code: 0, blockComplete: !!i, measuredStart: new Date(t).toISOString(), measuredEnd: new Date(t + 1000).toISOString() });
    }
    legs.push({ label: 'unadmitted', block: 2, pass: 1, position: 1, side: 'candidate', source: 'changed', code: 1 });
    await save('ledger.json', legs);
    const first = report(), stock = first.legs[0];
    assert.equal(first.pairs[0].configurationMatched, true);
    assert.equal(stock.coverage, 'observed');
    assert.deepEqual([stock.window.included, stock.window.before, stock.window.after, stock.window.boundaryStraddles], [1, 1, 1, 1]);
    assert.equal(stock.fields.clockMHz.median, 0);
    assert.equal(stock.fields.powerW.median, null);
    assert.deepEqual(stock.fields.temperatureC.states, { 'read-error': 1 });
    assert.equal(first.legs[2].coverage, 'unavailable-or-pending');
    await save('candidate.adlx-status.json', { ...status, intervalMs: 2000 });
    const mismatched = report();
    assert.equal(mismatched.legs[1].coverage, 'unverified');
    assert.equal(mismatched.pairs[0].medians, null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
