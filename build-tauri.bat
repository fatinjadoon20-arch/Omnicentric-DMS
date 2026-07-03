@echo off
set PATH=%USERPROFILE%\.cargo\bin;%PATH%
echo Testing Cargo in Batch:
cargo --version
npx tauri build
