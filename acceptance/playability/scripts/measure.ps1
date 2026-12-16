param([string]$Series='run1',[string[]]$Items=@('celestial-archipelago','silk-expanse','luminous-subterra','core-mesh','core-hybrid','sakura','legacy'))
$ErrorActionPreference='Stop'
$repo=(Get-Location).Path
$P=$PSScriptRoot
$tools=(Resolve-Path '../../metropolis-report/Skimmer-Scraper/acceptance/metropolis-foundation').Path
$dist=(Resolve-Path dist).Path
$stable=(Resolve-Path ../baseline/site).Path
$sha=(Get-Content "$dist/build-info.json" -Raw|ConvertFrom-Json).sourceCommit
if ($sha -cne '8c6444b1e469ec296dc82334b327d63e2b32a764'){throw 'Expected exact clean RC2 build'}
$out="$P/hardware/$Series"
New-Item -ItemType Directory -Path $out|Out-Null
Get-CimInstance Win32_VideoController |Select-Object Name,DriverVersion,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate|ConvertTo-Json |Set-Content "$out/gpu.json"
foreach($item in $Items){
  $native=$item.StartsWith('wv2-')
  $name=$item.Replace('wv2-','')
  $pair=($name -in @('sakura','legacy','reverse'))
  $seconds=if($name -eq 'core-hybrid'){300}else{60}
  $monitor=if($pair){490}else{$seconds+150}
  $settings=@('--repo',$repo)
  if($pair){
    $file=if($name -eq 'sakura'){'../sakura-only.mjs'}elseif($name -eq 'legacy'){'../other-pairs.mjs'}else{"$P/reverse.mjs"}
    $settings+=@('--stable',$stable,'--candidate',$dist,'--series',$Series,'--output',$out)
  }else{
    $file="$tools/measure-flight.mjs"
    $settings+=@('--sha',$sha,'--dist',$dist,'--output',"$out/$item",'--seconds',"$seconds")
    if ($name.StartsWith('core-')){
      $settings+=@('--query',('district=vertical-core&visual='+$name.Replace('core-','')),'--city')
      if ($name -eq 'core-hybrid' -and !$native){$settings+=@('--cycles','12')}
    }else{
      $settings+=@('--query',"theme=$name&gen=4&seed=16838")
    }
    if($native){
      $exe="$P/isolated-rc2/skimmer-scraper.exe"
      $expected=(Get-Content "$P/windows-source.json" -Raw|ConvertFrom-Json).exe
      $settings+=@('--exe',$exe,'--exeSha',$expected)
    }
  }
  "$([DateTime]::Now.ToString('o')) $item" |Tee-Object -FilePath "$out/log.txt" -Append
  $tracker=Start-Job -FilePath "$P/observe.ps1" -ArgumentList "$out/os-$item.json",$monitor,$item
  node $file @settings *> "$out/$item.log"
  "$item exit $LASTEXITCODE" |Tee-Object -FilePath "$out/log.txt" -Append
  Wait-Job $tracker -Timeout 8 |Out-Null
  if($tracker.State -eq 'Running'){Stop-Job $tracker}
  Receive-Job $tracker -ErrorAction Continue *>> "$out/log.txt"
  Remove-Job $tracker
}
