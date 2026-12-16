$P=$PSScriptRoot
$ErrorActionPreference='Stop'
$archive=(Get-FileHash "$P/windows-artifact.zip").Hash.ToLower()
if($archive -cne 'f01b8671635125acc440568842bea8850fb5519fcbba59d386a1219a4b7a5e7b'){throw 'Artifact mismatch'}
$installer=@(Get-ChildItem "$P/win-build/src-tauri/target/release/bundle/nsis/*-setup.exe")
if ($installer.Count -ne 1){throw 'Installer count'}
$installer=$installer[0]
$expected=Get-Content "$P/win-build/acceptance/installed-smoke/hashes.json" -Raw|ConvertFrom-Json
$receipt=Get-Content "$P/win-build/acceptance/installed-smoke/desktop-smoke.json" -Raw |ConvertFrom-Json
$build=Get-Content "$P/win-build/dist/build-info.json" -Raw|ConvertFrom-Json
if ($build.sourceCommit -cne '60bb8a0366fa4685911db4e665a35b777b5b5797' -or $build.dirty -or $build.version -cne '0.14.0-rc.3' -or
    ($receipt.runtime.app|ConvertTo-Json -Compress -Depth 8) -cne ($build|ConvertTo-Json -Compress -Depth 8)){throw 'Build identity'}
$sha=(Get-FileHash $installer.FullName).Hash.ToLower()
if ($sha -ne ($expected|Where-Object File -ceq $installer.Name).Hash){throw 'Installer hash'}
& 7z.exe e -y "-o$P/isolated-rc3" $installer.FullName 'skimmer-scraper.exe' | Select-Object -Last 4
if ($LASTEXITCODE -ne 0) {throw 'Payload extraction failed'}
$exe=(Get-FileHash "$P/isolated-rc3/skimmer-scraper.exe").Hash.ToLower()
if ($exe -ne ($expected|Where-Object File -ceq 'skimmer-scraper.exe').Hash -or $exe -ne $receipt.executableSha256){throw 'Program hash'}
$signature=(Get-AuthenticodeSignature $installer.FullName).Status.ToString()
[ordered]@{run=49755193257;artifact=16978253707;archive=$archive;file=$installer.Name;installer=$sha;exe=$exe;signature=$signature;build=$build} |ConvertTo-Json -Depth 8 | Tee-Object -FilePath "$P/windows-source.json"
Copy-Item -LiteralPath $installer.FullName -Destination "$P/RC3/"
