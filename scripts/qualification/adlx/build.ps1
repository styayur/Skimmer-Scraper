# Build in an x64 Visual Studio C++ development environment. The only executable test is synthetic.
param([Parameter(Mandatory)][string]$OutputDirectory)
$ErrorActionPreference = 'Stop'
$out = (New-Item -ItemType Directory -Path $OutputDirectory -ErrorAction Stop).FullName
$spec = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'sdk.lock.json') | ConvertFrom-Json
$upstream = 'https://raw.githubusercontent.com/' + $spec.vendor + '/' + $spec.commit + '/'
$pins = @{}
foreach ($entry in $spec.headers.psobject.Properties) { $pins[$entry.Name] = $entry.Value }
$pins[$spec.license.path] = $spec.license.sha256
foreach ($entry in $pins.GetEnumerator()) {
    $path = Join-Path $out ('sdk/' + $entry.Key)
    [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($path))
    if (-not [IO.File]::Exists($path)) {
        $rel = ($entry.Key -split '/' | ForEach-Object { [Uri]::EscapeDataString($_) }) -join '/'
        Invoke-WebRequest -Uri ($upstream + $rel) -OutFile $path
    }
    if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant() -cne $entry.Value) {
        throw "Pinned SDK file differs: $($entry.Key)"
    }
}
$locator = Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Microsoft Visual Studio/Installer/vswhere.exe'
$install = & $locator -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (-not $install) { throw 'Visual Studio x64 C++ tools are required' }
Import-Module (Join-Path $install 'Common7/Tools/Microsoft.VisualStudio.DevShell.dll')
Enter-VsDevShell -VsInstallPath $install -SkipAutomaticLocation -DevCmdArguments '-arch=x64 -host_arch=x64' | Out-Null
$sourceFile = Join-Path $PSScriptRoot 'metrics.cpp'
$sourceSha = (Get-FileHash -LiteralPath $sourceFile).Hash.ToLowerInvariant()
$include = Join-Path $out 'sdk/SDK/Include'
Push-Location $out
try {
    $flags = @('/nologo','/std:c++17','/EHsc','/O2','/MT','/utf-8','/W3',"/I$include")
    & cl.exe @flags '/Foskimmer-adlx.obj' '/Feskimmer-adlx.exe' $sourceFile '/link' '/Brepro'
    if ($LASTEXITCODE -ne 0) { throw "Sampler build failed ($LASTEXITCODE)" }
    & cl.exe @flags '/DSKIMMER_ADLX_TEST' '/Fosynthetic.obj' '/Fesynthetic.exe' $sourceFile '/link' '/Brepro'
    if ($LASTEXITCODE -ne 0) { throw "Synthetic test build failed ($LASTEXITCODE)" }
    & (Join-Path $out 'synthetic.exe')
    if ($LASTEXITCODE -ne 0) { throw "Synthetic field-status test failed ($LASTEXITCODE)" }
    $exe = Join-Path $out 'skimmer-adlx.exe'
    $testPath = Join-Path $out 'reserved.jsonl'
    [IO.File]::WriteAllText($testPath, 'retain')
    & $exe $testPath 2 1000 '780M'
    if ($LASTEXITCODE -ne 2 -or [IO.File]::ReadAllText($testPath) -cne 'retain') { throw 'Existing file protection failed' }
    & $exe (Join-Path $out 'invalid.jsonl') 2 100 '780M'
    if ($LASTEXITCODE -ne 64 -or (Test-Path -LiteralPath (Join-Path $out 'invalid.jsonl'))) { throw 'Interval validation failed' }
    $record = [ordered]@{
        sourceCommit = (git -C $PSScriptRoot rev-parse HEAD).Trim()
        sourceSha256 = $sourceSha
        sdkRevision = $spec.commit
        sdkVersion = $spec.version
        sdkLicenseSha256 = $spec.license.sha256
        executableSha256 = (Get-FileHash -LiteralPath $exe).Hash.ToLowerInvariant()
        tests = @('synthetic field status and zero', 'create-new output', 'invalid cadence')
    }
    $record | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $out 'build.json') -Encoding utf8NoBOM
    $record | ConvertTo-Json
} finally { Pop-Location }
