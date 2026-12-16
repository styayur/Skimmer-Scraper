param(
    [Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$From,
    [AllowEmptyString()][string]$CandidateSha = ''
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$releases = Get-Content "$PSScriptRoot/releases.json" -Raw | ConvertFrom-Json -AsHashtable
if (!$releases.ContainsKey($From)) { throw "No verified release identity for $From" }
if (!$IsWindows -or $env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted') {
    throw 'This installer test requires a fresh GitHub-hosted Windows job.'
}
$profileRoot = [Environment]::GetFolderPath('UserProfile')
$localData = [Environment]::GetFolderPath('LocalApplicationData')
$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$osProfile = Get-ItemProperty "HKLM:/Software/Microsoft/Windows NT/CurrentVersion/ProfileList/$sid"
if ([Environment]::ExpandEnvironmentVariables($osProfile.ProfileImagePath) -ine $profileRoot -or
    $env:USERPROFILE -ine $profileRoot -or $localData -ine $env:LOCALAPPDATA -or
    $env:WEBVIEW2_USER_DATA_FOLDER) { throw 'Windows profile identity mismatch' }
$appData = Join-Path $localData 'io.github.styayur.skimmer-scraper'
$uninstallKey = 'Software\Microsoft\Windows\CurrentVersion\Uninstall\Skimmer-Scraper'
$registration = "HKCU:\$uninstallKey"
$sidRegistration = "Registry::HKEY_USERS\$sid\$uninstallKey"
$scratch = Join-Path $env:RUNNER_TEMP "skimmer-lifecycle"
$install = Join-Path $scratch 'installed'
$exe = Join-Path $install 'skimmer-scraper.exe'
$out = Join-Path $env:GITHUB_WORKSPACE 'acceptance/windows-lifecycle'
if ((Test-Path $appData) -or (Test-Path $registration) -or (Test-Path $scratch) -or (Test-Path $out)) {
    throw 'The runner already has a Skimmer installation, data or receipt.'
}
if ($CandidateSha -and $CandidateSha -cnotmatch '^[0-9a-f]{40}$') { throw 'Expected a full candidate commit' }
New-Item -ItemType Directory $scratch,$out | Out-Null
$target = '0.10.0'
$rollback = '0.9.2'
$scope = 'historical rehearsal'
if ($CandidateSha) {
    $scope = 'candidate'
    $candidate = Get-Content candidate-package/identity.json -Raw | ConvertFrom-Json -AsHashtable
    $target = (Get-Content package.json -Raw | ConvertFrom-Json).version
    # Independent preview rehearsal only. Never issue a stable lifecycle receipt.
    $preview = $target -ceq '0.14.0-rc.1' -and
        $CandidateSha -ceq '288af9e231c0ee920affed94e190a123352479df' -and
        $candidate.buildRun -eq '49567890247' -and
        $candidate.installerSha256 -ceq '2f20e54f17990b68e57e3e01bce74e2ed6a8a0287cac656cddce414488a3de20' -and
        $candidate.exeSha256 -ceq '1782aeee67e19ffaa74763809081b19f26e51ccf7dcca83935a5591a6d74d71f'
    # This evidence checkout still carries RC.1. Pin the independent RC.2 dispatch
    # including its archive and both binaries. Keep all migration witnesses intact.
    if ($CandidateSha -ceq '307aaefcffe50ea9dafee32401c8d3b1e7ae0456') {
        $target = '0.14.0-rc.2'
        $preview = $candidate.buildRun -ceq '49719019258' -and
            $candidate.buildArtifactId -eq 16963497613 -and
            $candidate.buildArtifactSha256 -ceq 'd2e3d5a7b2df5c4617a82d2ac19cf4661058cfcfdcc4b7a2b1fe892721c037c5' -and
            $candidate.installerSha256 -ceq '252e585fb3164ff279a951a5b52afcccc04190ffe42f50d26754d8b41d1b3e62' -and
            $candidate.exeSha256 -ceq 'a70b0bf97b7a04bc232cee7b54d756070ec35bfff8af91f3ac361f30a9b58bb1'
    }
    if ($CandidateSha -ceq '28ef4091073081258763e65193896cc946cf7efd') {
        $target = '0.14.0-rc.2'
        $preview = $candidate.buildRun -ceq '49725056002' -and
            $candidate.buildArtifactId -eq 16966189262 -and
            $candidate.buildArtifactSha256 -ceq '5abdb2f8c8d573f42958d7d86c9e5ba838049b0185a25296ef76c83df1656984' -and
            $candidate.installerSha256 -ceq '4e5eadc04f0995d364e4ed86d36c05945a7ccf739a74d8c7f1bf40f783123c43' -and
            $candidate.exeSha256 -ceq '3a36f96e08d7a0a08c1ba5b568064f2af06085be772a3e08c01b04e2e76493b0'
    }
    if ($CandidateSha -ceq '8c6444b1e469ec296dc82334b327d63e2b32a764') {
        $target = '0.14.0-rc.2'
        $preview = $candidate.buildRun -ceq '49732281924' -and
            $candidate.buildArtifactId -eq 16968923267 -and
            $candidate.buildArtifactSha256 -ceq '248efd50d93cd1f79808255104ebb21e408214f5ad2c6f6e817f5777fa30a81d' -and
            $candidate.installerSha256 -ceq 'b18126dde2de6711eab9c9068d396381869bdbff45e097f729284d110328648a' -and
            $candidate.exeSha256 -ceq '18c0ac0461c35b75f6aa360e1511734682ed30476ea1a307e6804f56f93a7a1d'
    }
    if ($CandidateSha -ceq '60bb8a0366fa4685911db4e665a35b777b5b5797') {
        $target = '0.14.0-rc.3'
        $preview = $candidate.buildRun -ceq '49755193257' -and
            $candidate.buildArtifactId -eq 16978253707 -and
            $candidate.buildArtifactSha256 -ceq 'f01b8671635125acc440568842bea8850fb5519fcbba59d386a1219a4b7a5e7b' -and
            $candidate.installerSha256 -ceq '5ed4f2f70f2246e147ae45914a752c9c71d3a939c27cdbce6646c2eda6e71bcf' -and
            $candidate.exeSha256 -ceq '60ccb6a7c087e862d612d869518237b0470bdb1e748d73851d77642ee925a560'
    }
    if ($candidate.source -cne $CandidateSha -or $candidate.version -cne $target -or
        (!$preview -and $target -cnotmatch '^\d+\.\d+\.\d+$') -or $releases.ContainsKey($target)) {
        throw 'Candidate build artifact identity mismatch'
    }
    $rollback = @($releases.Keys | Sort-Object { [version]$_ })[-1]
    $releases[$target] = $candidate
}
$receipt = [ordered]@{
    scope = $(if ($preview) { 'preview-rehearsal-only' } else { $scope }); from = $From; target = $target; rollback = $rollback
    harness = (git rev-parse HEAD); run = $env:GITHUB_RUN_ID; attempt = $env:GITHUB_RUN_ATTEMPT
    image = $env:ImageVersion; sid = $sid; profile = $profileRoot; localAppData = $localData
    registry = $registration; installDirectory = $install; initialRegistrationAbsent = $true
    initialDataAbsent = $true; stages = @(); passed = $false
}
function Save-Receipt {
    $receipt | ConvertTo-Json -Depth 12 | Set-Content -Encoding utf8 "$out/lifecycle.json"
}
function Get-Digest($file) { (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant() }
function Read-Installed($version) {
    $reg = Get-ItemProperty $registration
    $hive = Get-ItemProperty $sidRegistration
    if ($reg.DisplayVersion -cne $version -or $hive.DisplayVersion -cne $version -or
        $reg.InstallLocation.Trim('"') -ine $install -or $hive.InstallLocation -ine $reg.InstallLocation) {
        throw "Expected the current-user registration at $install for $version"
    }
    $hash = Get-Digest $exe
    if ($hash -cne $releases[$version].exeSha256) { throw "Installed executable hash mismatch for $version" }
    return [ordered]@{ displayVersion = $reg.DisplayVersion; installLocation = $reg.InstallLocation; exeSha256 = $hash }
}
function Install-Version($version) {
    $identity = $releases[$version]
    if ($CandidateSha -and $version -ceq $target) {
        $installer = Join-Path 'candidate-package' $identity.installer
    } else {
        $installer = Join-Path $scratch $identity.installer
        if (!(Test-Path -LiteralPath $installer)) {
            $url = "https://github.com/styayur/Skimmer-Scraper/releases/download/v$version/" + $identity.installer
            Invoke-WebRequest -Uri $url -OutFile $installer -MaximumRetryCount 3
        }
    }
    if ((Get-Digest $installer) -cne $identity.installerSha256) { throw "Installer hash mismatch for $version" }
    $process = Start-Process -FilePath (Resolve-Path -LiteralPath $installer).Path -ArgumentList '/S',"/D=$install" -Wait -PassThru -WindowStyle Hidden
    if ($process.ExitCode -ne 0) { throw "NSIS $version exited with $($process.ExitCode)" }
    $registered = Read-Installed $version
    return [ordered]@{ version = $version; source = $identity.source; installer = $identity.installer
        installerSha256 = $identity.installerSha256; exeSha256 = $registered.exeSha256; exitCode = $process.ExitCode
        displayVersion = $registered.displayVersion; installLocation = $registered.installLocation }
}
try {
    foreach ($stage in @('original','upgrade','rollback','reupgrade')) {
        $version = switch ($stage) { original { $From } upgrade { $target } rollback { $rollback } reupgrade { $target } }
        $entry = [ordered]@{ step = $stage; version = $version }
        $receipt.stages += $entry
        Save-Receipt
        Write-Host "Running $stage with registered version $version"
        if ($stage -ne 'original') {
            $entry.beforeInstall = Read-Installed $receipt.stages[-2].version
            python "$PSScriptRoot/snapshot.py" capture $appData "$scratch/backup-$stage" "$out/$stage-before.json"
        }
        $entry.install = Install-Version $version
        Save-Receipt
        if ($stage -ne 'original') {
            python "$PSScriptRoot/snapshot.py" verify $appData "$scratch/backup-$stage" "$out/$stage-after-nsis.json"
        }
        node "$PSScriptRoot/witness.mjs" $exe $out $stage $version $releases[$version].source $scope
    }
    # Reopen the re-upgraded binary once more without reinstalling or reseeding it.
    node "$PSScriptRoot/witness.mjs" $exe $out 'relaunch' $target $releases[$target].source $scope
    $receipt.passed = $true
} catch {
    $receipt.error = $_.Exception.Message
    throw
} finally { Save-Receipt }
