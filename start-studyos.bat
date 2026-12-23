@echo off
cd /d "%~dp0"
py -3 --version >nul 2>&1
if errorlevel 1 goto try_python
py -3 start.py
goto finished
:try_python
python --version >nul 2>&1
if errorlevel 1 goto missing
python start.py
goto finished
:missing
echo Python 3 was not found. Install Python from python.org, then try again.
:finished
pause
