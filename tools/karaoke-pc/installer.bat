@echo off
rem Installe (une seule fois) Demucs dans %LOCALAPPDATA%\SpotirohKaraoke (chemin court : Windows refuse les chemins trop longs).
chcp 65001 >nul
cd /d "%~dp0"
set "VENV=%LOCALAPPDATA%\SpotirohKaraoke\.venv"
if exist "%VENV%\ok.txt" exit /b 0
set "PY="
py -3.12 -c "" >nul 2>nul && set "PY=py -3.12"
if not defined PY python -c "" >nul 2>nul && set "PY=python"
if not defined PY (
  echo Python est introuvable. Installe Python 3.12 depuis python.org ^(coche « Add python.exe to PATH »^), puis relance.
  exit /b 1
)
echo Première fois : installation de Demucs ^(quelques minutes, une seule fois^)...
if not exist "%VENV%\Scripts\python.exe" %PY% -m venv "%VENV%" || exit /b 1
"%VENV%\Scripts\python.exe" -m pip install --upgrade pip || exit /b 1
nvidia-smi >nul 2>nul
if %errorlevel%==0 (
  echo Carte graphique NVIDIA trouvée : version rapide ^(gros téléchargement, environ 3 Go^).
  "%VENV%\Scripts\python.exe" -m pip install torch torchaudio --index-url https://download.pytorch.org/whl/cu126 || exit /b 1
) else (
  "%VENV%\Scripts\python.exe" -m pip install torch torchaudio || exit /b 1
)
"%VENV%\Scripts\python.exe" -m pip install demucs soundfile imageio-ffmpeg || exit /b 1
echo ok> "%VENV%\ok.txt"
exit /b 0
