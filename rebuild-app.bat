@echo off
set PATH=%USERPROFILE%\.cargo\bin;%PATH%
cd src-tauri
cargo build --release
cd ..
copy /Y "src-tauri\target\release\app.exe" "Omnicentric-DMS-v2.4.0.exe"
echo Done rebuilding desktop app!
