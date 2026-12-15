param([Parameter(Mandatory)][string]$OutputFile, [int]$Seconds = 480, [string]$Item)
# Record only whether the foreground window belongs to the isolated Chrome QA profile.
$ErrorActionPreference = 'Stop'
if (Test-Path -LiteralPath $OutputFile) { throw 'Use a new observation path' }
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class FlightWindow {
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
}
'@
$timer = [Diagnostics.Stopwatch]::StartNew()
$found = $false
$qa = $null
$activation = $null
$data = [Collections.Generic.List[object]]::new()
while ($timer.Elapsed.TotalSeconds -lt $Seconds) {
    if (!$qa) {
        $match = if ($Item.StartsWith("wv2-")) { @(Get-CimInstance -ClassName Win32_Process -Filter "Name='skimmer-scraper.exe'" | Where-Object { $_.ExecutablePath -match "isolated-pr" }) } else { @(Get-CimInstance -ClassName Win32_Process -Filter "Name='chrome.exe'" |
            Where-Object { $_.CommandLine -match '--user-data-dir=.*playwright_chromiumdev_profile' -and
                $_.CommandLine -notmatch '--type=' -and $_.CommandLine -match '--disable-software-rasterizer' }) }
        if ($match.Count -gt 1) { throw 'Multiple test profiles are open' }
        if ($match.Count -eq 1) { $qa = Get-Process -Id $match[0].ProcessId -ErrorAction SilentlyContinue }
    }
    if ($qa) {
        if ($qa.HasExited) { break }
        $qa.Refresh()
        $window = $qa.MainWindowHandle
        if ($window -ne [IntPtr]::Zero) {
            $found = $true
            if ($null -eq $activation) {
                # One normal request at launch for this QA window only. Never force ownership or retry during a flight.
                $activation = ([FlightWindow]::GetForegroundWindow() -eq $window) -or [FlightWindow]::SetForegroundWindow($window)
            }
            $active = [FlightWindow]::GetForegroundWindow()
            [uint32]$owner = 0
            $null = [FlightWindow]::GetWindowThreadProcessId($active, [ref]$owner)
            $data.Add([ordered]@{
                utc = [DateTimeOffset]::UtcNow.ToString('o')
                activationResult = $activation
                foregroundKnown = ($owner -ne 0)
                foregroundProcess = ($owner -eq $qa.Id)
                foregroundWindow = ($active -eq $window)
                visible = [FlightWindow]::IsWindowVisible($window)
                minimized = [FlightWindow]::IsIconic($window)
            })
        }
    }
    Start-Sleep -Milliseconds 1000
}
if (!$found) { throw 'No directly launched QA Chrome window found' }
ConvertTo-Json -InputObject $data -Depth 3 | Set-Content -LiteralPath $OutputFile -Encoding utf8
$data | ForEach-Object { [pscustomobject]$_ } |
    Group-Object activationResult, foregroundProcess, foregroundWindow, visible, minimized | Select-Object Count, Name


