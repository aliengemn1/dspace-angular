@echo off
cd /d C:\dspace-angular-dspace-9.2
set PORT=5000
set NODE_ENV=development
call npm run serve -- --watch
