#!/bin/bash

# Exit on error
set -e

echo "🚀 Iniciando Backend (FastAPI)..."
cd ~/Dev/personal/sign-language-translator/backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

echo "🚀 Iniciando Frontend (React + Vite)..."
cd ~/Dev/personal/sign-language-translator
rm -rf frontend
npm create vite@latest frontend -- --template react-ts
cd frontend
npm install
npm install tailwindcss postcss autoprefixer
npx tailwindcss init -p

echo "✅ ¡Inicialización completada con éxito!"
