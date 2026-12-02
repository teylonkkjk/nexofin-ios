@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Iniciando publicacao automatica e geracao do NexoFin-iOS.ipa...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build_and_download_ipa.ps1"
pause
