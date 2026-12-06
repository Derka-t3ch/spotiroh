@echo off
chcp 65001 >nul
cd /d "%~dp0"
call installer.bat || (echo. & echo L'installation a échoué. & pause & exit /b 1)
"%LOCALAPPDATA%\SpotirohKaraoke\.venv\Scripts\python.exe" instrumentaux.py %*
echo.
pause
