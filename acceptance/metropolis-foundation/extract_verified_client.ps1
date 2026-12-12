param([Parameter(Mandatory)] [string]$EvidenceDirectory, [string]$SevenZipPath)
$ErrorActionPreference = 'Stop'
$origin = (Resolve-Path -LiteralPath $EvidenceDirectory).Path
$record = Get-Content -LiteralPath (Join-Path $origin 'verified-windows.json') -Raw | ConvertFrom-Json
$installer = Join-Path $origin ([IO.Path]::GetFileName($record.installer))
if ((Get-FileHash -LiteralPath $installer).Hash -ine $record.installerSha256) { throw 'NSIS hash mismatch' }
$portable = Join-Path $origin 'portable'
$null = New-Item -ItemType Directory -Force $portable
$archiveTool = $SevenZipPath
if (-not $archiveTool) {
    $seven = Get-Command '7z.exe' -ErrorAction SilentlyContinue
    $archiveTool = if ($seven) { $seven.Source } else { Join-Path $env:ProgramFiles '7-Zip\7z.exe' }
}
if (!(Test-Path -LiteralPath $archiveTool -PathType Leaf)) { throw 'Supply the full path to 7z.exe with -SevenZipPath' }
& $archiveTool e -y "-o$portable" $installer 'skimmer-scraper.exe' | Out-Null
if ($LASTEXITCODE) { throw 'Could not extract installed client bytes from NSIS' }
$client = Join-Path $portable 'skimmer-scraper.exe'
if ((Get-FileHash -LiteralPath $client).Hash -ine $record.installedClientSha256) { throw 'Extracted client differs from installed smoke executable' }
Copy-Item -LiteralPath (Join-Path $origin 'build-info.json') -Destination (Join-Path $portable 'build-info.json') -Force
$report = [ordered]@{
    source = $record.source
    installerSha256 = $record.installerSha256
    installerAuthenticodeStatus = [string](Get-AuthenticodeSignature -LiteralPath $installer).Status
    clientSha256 = $record.installedClientSha256
    clientAuthenticodeStatus = [string](Get-AuthenticodeSignature -LiteralPath $client).Status
    client = $client
    localRuntime = 'NOT_EXECUTED'
}
$report | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $origin 'portable-verified.json')
$report
