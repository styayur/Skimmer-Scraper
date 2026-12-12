param([string]$ProcessIds, [int]$GpuProcessId)
$ErrorActionPreference = 'Stop'
$ids = $ProcessIds.Split(',') | ForEach-Object { [int]$_ }
$procs = @(Get-Process -Id $ids -ErrorAction SilentlyContinue)
$counters = @(Get-CimInstance -ClassName Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory |
    Where-Object { $_.Name -like "pid_${GpuProcessId}_*" })
[pscustomobject]@{
    capturedUtc = [DateTime]::UtcNow.ToString('o')
    browserProcessCount = $procs.Count
    summedWorkingSetBytes = ($procs | Measure-Object WorkingSet64 -Sum).Sum
    gpuCounterInstances = $counters.Count
    gpuProcessDedicatedBytes = if ($counters) { ($counters | Measure-Object DedicatedUsage -Sum).Sum }
    gpuProcessSharedBytes = if ($counters) { ($counters | Measure-Object SharedUsage -Sum).Sum }
} | ConvertTo-Json -Compress
