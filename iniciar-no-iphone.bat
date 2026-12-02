@echo off
chcp 65001 >nul
cd /d "%~dp0"

if not exist "dist\index.html" (
  echo Compilando versao otimizada para o iPhone...
  call npm run build
)

echo Iniciando servidor Wi-Fi do NexoFin para iPhone 16...
python server.py --host 0.0.0.0 --port 8765
pause
