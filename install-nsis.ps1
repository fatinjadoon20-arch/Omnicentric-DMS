$headers = @{
    "User-Agent" = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
}
$url = "https://downloads.sourceforge.net/project/nsis/NSIS%203/3.12/nsis-3.12-setup.exe"
$out = "$env:TEMP\nsis-setup.exe"

Write-Host "Downloading NSIS setup from SourceForge..."
Invoke-WebRequest -Uri $url -Headers $headers -OutFile $out

Write-Host "Installing NSIS silently..."
Start-Process -FilePath $out -ArgumentList "/S" -Wait

Write-Host "NSIS Installation Complete!"
