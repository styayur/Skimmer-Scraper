# Windows ADLX GPU telemetry

This standalone diagnostic reads one AMD adapter through the Windows driver's current-metrics API. It records GPU clock speed in MHz, GPU temperature in °C, GPU power in W and GPU activity in %. The power value comes from `GPUPower`. It describes the driver’s GPU power metric. [Current metrics](https://gpuopen.com/manuals/adlx/adlx-sdk-references/adlx-interfaces/performance-monitoring/iadlxperformancemonitoringservices/getcurrentgpumetrics/) · [Metric getters](https://gpuopen.com/manuals/adlx/adlx-sdk-references/adlx-interfaces/performance-monitoring/iadlxgpumetrics/) · [Per-adapter support flags](https://gpuopen.com/manuals/adlx/adlx-sdk-references/adlx-interfaces/performance-monitoring/iadlxgpumetricssupport/)

## Build and provenance

Run `build.ps1 -OutputDirectory <new-build-directory>` in PowerShell 7 on an x64 Windows build machine with Visual Studio C++ tools. It downloads seven official AMD headers and the SDK agreement at AMD's v1.5 commit, checks every SHA-256, compiles the helper and exercises synthetic field readings, invalid cadence and existing-file protection. The build emits `skimmer-adlx.exe` and `build.json`. The hosted QA handoff contains the build record and a copy of the executable encrypted for the requesting workspace. The host's AMD display driver supplies the runtime DLL. [Pinned inputs](sdk.lock.json) · [AMD v1.5 source](https://github.com/GPUOpen-LibrariesAndSDKs/ADLX/tree/d9f04a9bba022d6cf6333f005dd540b4ad19fb63) · [AMD SDK license](https://github.com/GPUOpen-LibrariesAndSDKs/ADLX/blob/d9f04a9bba022d6cf6333f005dd540b4ad19fb63/ADLX%20SDK%20License%20Agreement.pdf)

## Capture

The four positional arguments are a new JSONL path, the number of scheduled slots, the period in milliseconds and an ASCII adapter-name fragment. Cadence may be 1000 or 2000 ms. A name must match one adapter. The helper enumerates the driver's names and PCI IDs, requests one current sample per slot, releases its interfaces and terminates its own ADLX context. It loads `amdadlx64.dll` through `LOAD_LIBRARY_SEARCH_SYSTEM32`. GPU settings and metrics-history tracking are outside its interface calls.

For paired work, freeze the helper SHA-256, adapter, slot count, interval and start event before the first measured frame. Use the same plan for each member in both orders. A hidden child can be started independently after the runner records its successful CPU admission. Keep telemetry errors and trailing samples in the evidence. Flight execution and acceptance use the runner's existing rules.

```js
const meter = spawn(policy.exe, [newJsonl, String(policy.slots), String(policy.intervalMs), policy.adapter],
  { windowsHide: true, stdio: 'ignore' });
meter.once('error', logSensorError);
meter.once('exit', logSensorExit);
```

The optional standalone launcher consumes the existing `sensor-policy.json` fields `frozen`, `frozenUtc`, `exe`, `sha256`, `adapter`, `slots` and `intervalMs`. It verifies the binary before starting. Use a fresh path for each arm.

```powershell
node scripts/qualification/adlx/pair.mjs capture sensor-policy.json new-stock.adlx.jsonl
```

## Read the data

- `session`, `runtime`, `adapter` and `capabilities` identify the exact SDK, runtime, adapter, schedule and four support-query results. An indeterminate support query has `supported: null` and the original API code where available.
- Each `sample` includes the scheduled slot, host Unix milliseconds at the start of the read, elapsed monotonic milliseconds, call time in microseconds, the unconverted driver timestamp, and the ADLX return codes. Every metric has `value`, `state` and `code`. A supported, successful zero is numeric zero. Unsupported, unknown, failed or nonfinite readings have a null value. Missed schedule slots are skipped.
- `summary` and `end` give the observed sample count, skipped slots, number of samples with at least one value and the ADLX termination result. A failed initialization or ambiguous adapter produces an `error` record. The output file is created exclusively.

The offline report reads a screen-probe directory containing its original protocol, ledger, sampler status files and raw JSONL. It clips complete reads to each flight's measured UTC interval. It reports coverage, out-of-window samples, status counts and observed extrema and medians. A missing or rejected flight retains its recorded status. Use `unixMs` for UTC alignment and preserve `adlxTimestampMs` on its native time base. Keep order, touches, frame timings and draw-count matches in the flight analysis. Two-second telemetry describes operating conditions over the new interval. It cannot supply per-frame clocks or reconstruct conditions in earlier flights.

```powershell
node scripts/qualification/adlx/pair.mjs report MEASUREMENT_ROOT NEW-report.json
```
