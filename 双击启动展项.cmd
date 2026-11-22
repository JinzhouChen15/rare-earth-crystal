@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 goto use_python
py -3 -B serve_exhibit.py --open
goto done
:use_python
python -B serve_exhibit.py --open
:done
if errorlevel 1 pause
