Add-Type -AssemblyName System.Windows.Forms

$desktopPath = [Environment]::GetFolderPath('Desktop')
$startMenuPath = "$env:APPDATA\Microsoft\Windows\Start Menu\Programs"

$sourceExe = Join-Path $PSScriptRoot "Omnicentric-DMS-Enterprise-Hub.exe"
if (-not (Test-Path $sourceExe)) {
    $sourceExe = "Omnicentric-DMS-Enterprise-Hub.exe"
}

Write-Host "Copying to Desktop: $desktopPath"
Copy-Item -Force $sourceExe "$desktopPath\Omnicentric DMS.exe"

Write-Host "Copying to Start Menu: $startMenuPath"
if (-not (Test-Path $startMenuPath)) {
    New-Item -ItemType Directory -Force -Path $startMenuPath | Out-Null
}
Copy-Item -Force $sourceExe "$startMenuPath\Omnicentric DMS.exe"

[System.Windows.Forms.MessageBox]::Show("Omnicentric DMS Enterprise Hub v2.4.0 has been successfully installed to your Desktop and Start Menu!", "Omnicentric DMS Setup", [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Information) | Out-Null

Start-Process "$desktopPath\Omnicentric DMS.exe"
