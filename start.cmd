@echo off
rem ---------------------------------------------------------------
rem  One-click launcher for the demo (no npm required).
rem  Usage:  start.cmd            -> server + cron (dashboard)
rem          start.cmd pipeline   -> run the pipeline once
rem          start.cmd push       -> push latest report
rem ---------------------------------------------------------------
setlocal
cd /d "%~dp0"

set "NODE_EXE=node"
where node >nul 2>nul
if errorlevel 1 (
  if exist "D:\node\node.exe" (
    set "NODE_EXE=D:\node\node.exe"
  ) else (
    echo [x] Node.js not found. Install Node 18+ and retry.
    pause
    exit /b 1
  )
)

set "CMD=%~1"
if "%CMD%"=="" set "CMD=all"

"%NODE_EXE%" "%~dp0src\index.js" %CMD%
