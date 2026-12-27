@echo off
cd /d "%~dp0"
if not exist "frontend\dist\index.html" (
  echo Frontend dist not found, building...
  cd frontend && call npm run build && cd ..
)
if not exist "target\release\stack-site.exe" (
  echo Release binary not found, building...
  cargo build --release
)
echo Starting Mineral Stack site on http://127.0.0.1:8787
start "" "http://127.0.0.1:8787"
"%~dp0target\release\stack-site.exe"
