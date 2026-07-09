$ErrorActionPreference = "Stop"

$appRoot = Split-Path -Parent $PSScriptRoot
$toolsDir = Join-Path $appRoot ".tools\go2rtc"
$zipPath = Join-Path $toolsDir "go2rtc_win64.zip"
$exePath = Join-Path $toolsDir "go2rtc.exe"
$configPath = Join-Path $appRoot "cctv\go2rtc.local.yaml"
$downloadUrl = "https://github.com/AlexxIT/go2rtc/releases/download/v1.9.14/go2rtc_win64.zip"

if (!(Test-Path $configPath)) {
  throw "Missing $configPath. Copy cctv\go2rtc.example.yaml to cctv\go2rtc.local.yaml and fill in the recorder credentials."
}

New-Item -ItemType Directory -Force -Path $toolsDir | Out-Null

if (!(Test-Path $exePath)) {
  Write-Host "Downloading go2rtc..."
  Invoke-WebRequest -Uri $downloadUrl -OutFile $zipPath
  Expand-Archive -Path $zipPath -DestinationPath $toolsDir -Force
}

$existing = Get-NetTCPConnection -LocalPort 1984 -State Listen -ErrorAction SilentlyContinue
if ($existing) {
  Write-Host "go2rtc/API port 1984 is already listening."
  exit 0
}

Start-Process -FilePath $exePath -ArgumentList "-config `"$configPath`"" -WorkingDirectory $toolsDir -WindowStyle Hidden
Start-Sleep -Seconds 2

if (Get-NetTCPConnection -LocalPort 1984 -State Listen -ErrorAction SilentlyContinue) {
  Write-Host "go2rtc started at http://localhost:1984"
} else {
  throw "go2rtc did not start on port 1984."
}
