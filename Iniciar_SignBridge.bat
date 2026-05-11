@echo off
title SignBridge - Traductor ASL
echo ===================================================
echo 🚀 Iniciando SignBridge (Traductor ASL con IA)
echo ===================================================
echo.
echo Iniciando el motor de Inteligencia Artificial (Backend)...
start wsl -d Ubuntu-24.04 -- bash -c "cd ~/Dev/personal/sign-language-translator/backend && source venv/bin/activate && uvicorn app.api.main:app --reload"

echo Iniciando la Interfaz Grafica (Frontend)...
start wsl -d Ubuntu-24.04 -- bash -c "cd ~/Dev/personal/sign-language-translator/frontend && npm run dev"

echo.
echo Esperando que los servidores arranquen...
timeout /t 4 /nobreak > nul

echo Abriendo tu navegador en http://localhost:5174/ ...
start http://localhost:5174/

echo.
echo ✅ Listo. Puedes minimizar esta ventana negra.
exit
