@echo off
chcp 65001 >nul
title EF - Banco de juegos
cd /d "%~dp0"
echo.
echo   La app está funcionando. Cierra esta ventana para pararla.
echo   Dirección: http://localhost:8000
echo.
start "" http://localhost:8000/
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
echo.
echo   El servidor se ha parado. Pulsa una tecla para cerrar.
pause >nul
