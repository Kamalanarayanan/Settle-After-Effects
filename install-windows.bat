@echo off
setlocal
powershell.exe -NoProfile -NonInteractive -File "%~dp0install-windows.ps1"
if errorlevel 1 (
 echo Upgrade failed. Check the message above and close After Effects before retrying.
 pause
 exit /b 1
)
pause
exit /b 0
