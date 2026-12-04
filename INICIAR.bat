@echo off
setlocal
cd /d "%~dp0"
title Anime Card Clash - Card Database
where node >nul 2>nul
if errorlevel 1 (
 echo Node.js nao encontrado. Instale a versao LTS em https://nodejs.org e tente novamente.
 pause
 exit /b 1
)
node -e "const v=process.versions.node.split('.').map(Number);process.exit(v[0]>22||(v[0]===22&&v[1]>=12)?0:1)"
if errorlevel 1 (
 echo Versao antiga do Node.js. Instale Node.js 22.12 ou uma versao LTS mais recente.
 pause
 exit /b 1
)
if not exist node_modules\vite\package.json (
 echo Instalando dependencias na primeira execucao...
 call npm.cmd ci
 if errorlevel 1 goto :erro
)
if not exist dist\index.html (
 echo Preparando a versao de producao...
 call npm.cmd run build
 if errorlevel 1 goto :erro
)
if not defined ACC_PORT set ACC_PORT=4173
echo Iniciando em http://127.0.0.1:%ACC_PORT%
echo Mantenha esta janela aberta. Use Ctrl+C para encerrar.
node scripts\server.mjs --open
if errorlevel 1 goto :erro
exit /b 0
:erro
echo Nao foi possivel iniciar. Confira a mensagem acima.
pause
exit /b 1
