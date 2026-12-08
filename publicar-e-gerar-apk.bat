@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Iniciando publicacao automatica e geracao do NexoFin-Android.apk...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build_and_download_apk.ps1"
pause
