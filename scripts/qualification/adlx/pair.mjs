// Optional sidecar and offline readback. Neither command controls the flight.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const sha = raw => createHash('sha256').update(raw).digest('hex');
const json = raw => JSON.parse(raw.toString('utf8').replace(/^\uFEFF/, ''));
const read = async file => json(await readFile(file));
const optional = file => readFile(file).catch(e => { if (e.code !== 'ENOENT') throw e; return null; });
const save = (file, data) => writeFile(file, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
const keys = ['clockMHz', 'temperatureC', 'powerW', 'activityPct'];

async function policy(file) {
  const bytes = await readFile(file), p = json(bytes);
  assert(p.frozen === true && Number.isFinite(Date.parse(p.frozenUtc)));
  assert(/^[0-9a-f]{64}$/.test(p.sha256) && typeof p.adapter === 'string' && p.adapter.length);
  assert([1000, 2000].includes(p.intervalMs) && Number.isInteger(p.slots) && p.slots >= 1 && p.slots <= 86400);
  return { p, digest: sha(bytes) };
}

async function capture(policyFile, dest) {
  const { p, digest } = await policy(policyFile);
  assert.equal(process.platform, 'win32');
  assert.equal(sha(await readFile(p.exe)), p.sha256, 'Sampler differs from the frozen plan');
  assert(dest.endsWith('.adlx.jsonl'), 'Use a new NAME.adlx.jsonl');
  dest = path.resolve(dest);
  const statusFile = dest.replace(/\.adlx\.jsonl$/, '.adlx-status.json');
  assert(!(await optional(dest)) && !(await optional(statusFile)), 'Output exists');
  await save(dest + '.binding.json', { policySha256: digest, executableSha256: p.sha256, slots: p.slots,
    intervalMs: p.intervalMs, adapter: p.adapter });
  const started = new Date().toISOString();
  const child = spawn(path.resolve(p.exe), [dest, String(p.slots), String(p.intervalMs), p.adapter],
    { windowsHide: true, stdio: ['ignore', 'ignore', 'inherit'] });
  let rc = null, signal = null, error = null;
  try { [rc, signal] = await once(child, 'exit'); } catch (e) { error = e.message; }
  const status = { state: error ? 'sampler error' : 'sampler exited', started, ended: new Date().toISOString(),
    sha256: p.sha256, slots: p.slots, intervalMs: p.intervalMs, adapter: p.adapter, code: rc, signal, error };
  await save(statusFile, status);
  process.exitCode = rc ?? 2;
  return status;
}

function distribution(values) {
  if (!values.length) return { count: 0, min: null, median: null, max: null };
  const s = [...values].sort((a, b) => a - b), n = s.length;
  return { count: n, min: s[0], median: (s[(n - 1) >> 1] + s[n >> 1]) / 2, max: s[n - 1] };
}

async function leg(root, e, p, protocol) {
  assert(/^[a-zA-Z0-9_-]+$/.test(e.label));
  const name = e.label + '.adlx.jsonl', statusName = e.label + '.adlx-status.json';
  const [raw, statusRaw] = await Promise.all([optional(path.join(root, name)), optional(path.join(root, statusName))]);
  const status = statusRaw && json(statusRaw);
  const result = { label: e.label, block: e.block, pass: e.pass, position: e.position, side: e.side, source: e.source,
    flightExitCode: e.code, flightBlockComplete: e.blockComplete === true,
    measuredStart: e.measuredStart ?? null, measuredEnd: e.measuredEnd ?? null,
    raw: raw && { path: name, sha256: sha(raw) }, statusFile: statusRaw && { path: statusName, sha256: sha(statusRaw) },
    status, fields: null };
  if (!raw || status?.state !== 'sampler exited') return { ...result, coverage: 'unavailable-or-pending' };
  try {
    for (const k of ['sha256', 'slots', 'intervalMs', 'adapter']) assert.equal(status[k], p[k], k);
    const rows = raw.toString('utf8').trim().split(/\r?\n/).map(row => JSON.parse(row));
    const one = kind => { const r = rows.filter(v => v.record === kind); assert.equal(r.length, 1, kind); return r[0]; };
    const session = one('session');
    assert.equal(session.requestedSlots, p.slots);
    assert.equal(session.intervalMs, p.intervalMs);
    assert.equal(session.adapterMatch, p.adapter);
    assert.equal(session.sdkCommit, 'd9f04a9bba022d6cf6333f005dd540b4ad19fb63');
    result.runtime = rows.find(r => r.record === 'runtime') ?? null;
    result.driverError = rows.find(r => r.record === 'error') ?? null;
    if (result.driverError) return { ...result, coverage: 'driver-error' };
    const cap = one('capabilities'), adapter = rows.find(r => r.record === 'adapter' && r.index === cap.index);
    assert(adapter && adapter.name === cap.name);
    if (p.pciVendorDevice) assert.equal((adapter.vendorId + ':' + adapter.deviceId).toLowerCase(), p.pciVendorDevice.toLowerCase());
    result.adapter = adapter;
    result.support = cap.fields;
    result.summary = one('summary');
    result.terminateCode = one('end').terminateCode;
    const samples = rows.filter(r => r.record === 'sample');
    assert.equal(samples.length, result.summary.emitted);
    assert.equal(result.summary.skippedSlots, p.slots - samples.length);
    for (const [i, row] of samples.entries()) {
      assert(Number.isInteger(row.slot) && row.slot >= 0 && row.slot < p.slots && Number.isSafeInteger(row.unixMs));
      assert(!i || (samples[i - 1].slot < row.slot && samples[i - 1].elapsedMs < row.elapsedMs));
      for (const k of keys) {
        const f = row.fields[k];
        if (f.state === 'ok') assert(cap.fields[k].supported === true && f.code === 0 && Number.isFinite(f.value));
        else assert.equal(f.value, null);
      }
    }
    if (!e.measuredStart || !e.measuredEnd) return { ...result, coverage: 'no-measured-flight-window' };
    assert.equal(e.source, e.side === 'stock' ? protocol.comparisonStock : protocol.productSource);
    const start = Date.parse(e.measuredStart), end = Date.parse(e.measuredEnd);
    assert(Number.isFinite(start) && end > start && Date.parse(p.frozenUtc) < start);
    // Host UTC brackets an actual driver read. ADLX TimeStamp has its own clock origin.
    const inWindow = samples.filter(r => r.unixMs >= start && r.unixMs + r.readUs / 1000 <= end);
    const before = samples.filter(r => r.unixMs + r.readUs / 1000 < start).length;
    const after = samples.filter(r => r.unixMs > end).length;
    result.window = { included: inWindow.length, before, after, boundaryStraddles: samples.length - before - after - inWindow.length,
      firstUnixMs: inWindow[0]?.unixMs ?? null, lastUnixMs: inWindow.at(-1)?.unixMs ?? null,
      readUs: distribution(inWindow.map(r => r.readUs)) };
    result.fields = Object.fromEntries(keys.map(k => {
      const states = {};
      for (const row of inWindow) { const f = row.fields[k]; states[f.state] = (states[f.state] ?? 0) + 1; }
      return [k, { ...distribution(inWindow.filter(r => r.fields[k].state === 'ok').map(r => r.fields[k].value)), states }];
    }));
    return { ...result, coverage: inWindow.length ? 'observed' : 'no-in-window-samples' };
  } catch (error) {
    return { ...result, coverage: 'unverified', fields: null, reason: error.message };
  }
}

async function report(root) {
  const { p, digest } = await policy(path.join(root, 'sensor-policy.json'));
  const [protocol, ledger] = await Promise.all(['protocol.json', 'ledger.json'].map(f => read(path.join(root, f))));
  const legs = await Promise.all(ledger.map(e => leg(root, e, p, protocol)));
  const pairs = [];
  const groups = new Set(legs.map(r => r.block + '/' + r.pass));
  for (const group of groups) {
    const members = legs.filter(r => r.block + '/' + r.pass === group).sort((a, b) => a.position - b.position);
    const stock = members.find(r => r.side === 'stock'), candidate = members.find(r => r.side === 'candidate');
    const observed = stock?.coverage === 'observed' && candidate?.coverage === 'observed';
    const paired = { group, order: members.map(r => r.side), flightBlockComplete: members.some(r => r.flightBlockComplete),
      configurationMatched: null, medians: null };
    if (observed) {
      paired.configurationMatched = stock.runtime?.versionCode === 0 && candidate.runtime?.versionCode === 0
        && !!stock.runtime.version && stock.runtime.version === candidate.runtime.version
        && stock.adapter.name === candidate.adapter.name && stock.adapter.deviceId === candidate.adapter.deviceId
        && stock.adapter.vendorId === candidate.adapter.vendorId && stock.raw.sha256 !== candidate.raw.sha256
        && (stock.window.lastUnixMs < candidate.window.firstUnixMs || candidate.window.lastUnixMs < stock.window.firstUnixMs);
      if (paired.configurationMatched) {
        paired.medians = Object.fromEntries(keys.map(k => [k, {
          stock: stock.fields[k].median, candidate: candidate.fields[k].median,
          stockSamples: stock.fields[k].count, candidateSamples: candidate.fields[k].count,
        }]));
      }
    }
    pairs.push(paired);
  }
  return { policySha256: digest, policy: { frozenUtc: p.frozenUtc, executableSha256: p.sha256, slots: p.slots,
    intervalMs: p.intervalMs, adapter: p.adapter }, stockSource: protocol.comparisonStock,
    candidateSource: protocol.productSource, ledgerEntries: legs.length, legs, pairs };
}

const [mode, ...args] = process.argv.slice(2);
if (mode === 'capture' && args.length === 2) console.log(JSON.stringify(await capture(...args)));
else if (mode === 'report' && (args.length === 1 || args.length === 2)) {
  const result = await report(path.resolve(args[0]));
  if (args[1]) await save(args[1], result);
  else console.log(JSON.stringify(result, null, 2));
} else {
  console.error('capture SENSOR-POLICY.json NEW.adlx.jsonl\nreport MEASUREMENT-ROOT [NEW-report.json]');
  process.exitCode = 64;
}
