@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title AI E-Commerce Price Prediction

echo ==============================================
echo AI E-Commerce Price Prediction
echo First run may take several minutes to install.
echo ==============================================
echo.

set "PYEXE="
where py >nul 2>nul
if not errorlevel 1 (
  py -3.12 --version >nul 2>nul
  if not errorlevel 1 set "PYEXE=py -3.12"
)
if not defined PYEXE (
  where python >nul 2>nul
  if not errorlevel 1 set "PYEXE=python"
)
if not defined PYEXE (
  echo Python was not found.
  echo Install Python 3.12 or 3.11 from https://www.python.org/downloads/
  echo During installation, enable "Add Python to PATH".
  pause
  exit /b 1
)

if not exist ".venv\\Scripts\\python.exe" (
  echo Creating the project environment...
  %PYEXE% -m venv .venv
  if errorlevel 1 goto error
)

echo Installing or checking required packages...
".venv\\Scripts\\python.exe" -m pip install --upgrade pip
if errorlevel 1 goto error
".venv\\Scripts\\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto error

if not exist ".env" (
  copy ".env.example" ".env" >nul
  echo.
  echo Created .env. Add your SERPAPI_KEY for live shopping.
  echo Google Shopping Try-On is external and needs no Gemini key.
)

if not exist "models\\price_model.joblib" (
  echo Training the Random Forest model...
  ".venv\\Scripts\\python.exe" scripts\\train_model.py
  if errorlevel 1 goto error
)

echo.
echo Starting the application at http://127.0.0.1:5000
start "" http://127.0.0.1:5000
".venv\\Scripts\\python.exe" app.py
goto end

:error
echo.
echo Setup failed. Check the error above and your internet connection.
pause
exit /b 1

:end
pause
