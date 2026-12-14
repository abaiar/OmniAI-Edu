@echo off
cd /d "%~dp0"
set "PY="
where python >nul 2>nul
if %errorlevel%==0 set "PY=python"
if "%PY%"=="" where py >nul 2>nul
if "%PY%"=="" if %errorlevel%==0 set "PY=py -3"
if "%PY%"=="" goto NOPY
%PY% tools\launcher.py
set "RC=%ERRORLEVEL%"
if not "%RC%"=="0" goto FAIL
exit /b 0
:NOPY
echo.
echo Python not found. Please install Python 3.8+ and add it to PATH.
pause
exit /b 1
:FAIL
echo.
echo Startup failed. See logs\launcher.log for details.
pause
exit /b 1
