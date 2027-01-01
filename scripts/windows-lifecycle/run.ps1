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
    if ($candidate.source -cne $CandidateSha -or $candidate.version -cne $target -or
        $target -cnotmatch '^\d+\.\d+\.\d+$') {
        throw 'Candidate build artifact identity mismatch'
    }
    $rollback = @($releases.Keys | Sort-Object { [version]$_ })[-1]
    # A library update may share the product version. Never use that string
    # alone to select a payload or overwrite a published installer receipt.
    if ($releases.ContainsKey($target)) {
        if ($target -cne $rollback -or $candidate.source -ceq $releases[$target].source) {
            throw 'Expected a distinct integration of the current stable release'
        }
        $target = "$target-integration"
    }
    $releases[$target] = $candidate
}
$receipt = [ordered]@{
    scope = $scope; from = $From; target = $target; rollback = $rollback
    harness = (git rev-parse HEAD); run = $env:GITHUB_RUN_ID; attempt = $env:GITHUB_RUN_ATTEMPT
    image = $env:ImageVersion; sid = $sid; profile = $profileRoot; localAppData = $localData
    registry = $registration; installDirectory = $install; initialRegistrationAbsent = $true
    initialDataAbsent = $true; stages = @(); passed = $false
}
function Save-Receipt {
    $receipt | ConvertTo-Json -Depth 12 | Set-Content -Encoding utf8 "$out/lifecycle.json"
}
function Get-Digest($file) { (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant() }
function Get-DisplayVersion($key) { return ($key -replace '-integration$', '') }
function Read-Installed($version) {
    $display = Get-DisplayVersion $version
    $reg = Get-ItemProperty $registration
    $hive = Get-ItemProperty $sidRegistration
    if ($reg.DisplayVersion -cne $display -or $hive.DisplayVersion -cne $display -or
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
        node "$PSScriptRoot/witness.mjs" $exe $out $stage (Get-DisplayVersion $version) $releases[$version].source $scope
    }
    # Reopen the re-upgraded binary once more without reinstalling or reseeding it.
    node "$PSScriptRoot/witness.mjs" $exe $out 'relaunch' (Get-DisplayVersion $target) $releases[$target].source $scope
    if ($CandidateSha -and $From -in @('0.17.0', '0.18.0', '0.21.0', '0.21.1')) {
        # Restore the pre-rollback snapshot on a clean profile and read it
        # through the installed public build. Keep the displaced test profile.
        $receipt.restoreInstall = Install-Version $From
        $saved = Join-Path $scratch 'backup-rollback'
        $displaced = Join-Path $scratch 'reupgraded-profile'
        if ((Resolve-Path -LiteralPath $appData).Path -ine (Join-Path $localData 'io.github.styayur.skimmer-scraper') -or
            (Test-Path $displaced) -or (Get-Item -LiteralPath $appData).LinkType) { throw 'Unsafe profile path' }
        Move-Item -LiteralPath $appData -Destination $displaced
        Copy-Item -LiteralPath $saved -Destination $appData -Recurse
        python "$PSScriptRoot/snapshot.py" verify $appData $saved "$out/restored-profile.json"
        node "$PSScriptRoot/witness.mjs" $exe $out restored $From $releases[$From].source $scope
        $receipt.restored = $true
    }
    $receipt.passed = $true
} catch {
    $receipt.error = $_.Exception.Message
    throw
} finally { Save-Receipt }
