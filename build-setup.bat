@echo off
set PATH=%USERPROFILE%\.cargo\bin;%PATH%
cd src-tauri
cargo build --release --bin setup
cd ..
copy /Y "src-tauri\target\release\setup.exe" "Omnicentric-DMS-Setup.exe"
echo Compiled native Setup.exe!
