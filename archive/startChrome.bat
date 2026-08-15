@echo off

echo Closing existing Chrome...
taskkill /F /IM chrome.exe >nul 2>&1

timeout /t 2 >nul

echo Starting Chrome with Remote Debugging...

start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" ^
--remote-debugging-port=9222 ^
--user-data-dir="%TEMP%\TenderBookChrome"

timeout /t 3

echo Chrome started.
pause