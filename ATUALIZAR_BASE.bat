@echo off
setlocal
cd /d "%~dp0"
title Anime Card Clash - Atualizar base
where node >nul 2>nul
if errorlevel 1 (
 echo Instale Node.js LTS em https://nodejs.org antes de atualizar.
 pause
 exit /b 1
)
node -e "const v=process.versions.node.split('.').map(Number);process.exit(v[0]>22||(v[0]===22&&v[1]>=12)?0:1)"
if errorlevel 1 (
 echo Versao antiga do Node.js. Instale Node.js 22.12 ou uma versao LTS mais recente.
 pause
 exit /b 1
)
if not exist node_modules\tsx\package.json (
 call npm.cmd ci
 if errorlevel 1 goto :erro
)
call npm.cmd run data:update
if errorlevel 1 goto :erro
call npm.cmd run data:validate
if errorlevel 1 goto :erro
echo Base atualizada. Recarregue o album no navegador.
pause
exit /b 0
:erro
echo Atualizacao nao concluida. A base anterior foi preservada.
pause
exit /b 1
