@echo off
setlocal
title TatuFit
cd /d "%~dp0backend\DoceControle.Api" || exit /b 1
if not exist "bin\Debug\net10.0\DoceControle.dll" goto preparar
if not exist "wwwroot\index.html" goto preparar
set "ASPNETCORE_ENVIRONMENT=Development"
set "DOTNET_ENVIRONMENT=Development"
set "Hospedagem__MostrarEndereco=true"
set "Hospedagem__AbrirNavegador=false"
set "IA__AtivarGroq=true"
set "ASPNETCORE_URLS="
set "DOTNET_URLS="
set "URLS="
dotnet bin\Debug\net10.0\DoceControle.dll
if errorlevel 1 pause
exit /b

:preparar
echo Compile o projeto primeiro. Siga a secao Executar localmente do README.md.
pause
exit /b 1
