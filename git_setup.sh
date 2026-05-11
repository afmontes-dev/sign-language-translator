#!/bin/bash
echo "🔒 Inicializando repositorio Git..."
git init
git add .
git commit -m "feat: release v1.0-stable - Real-time ASL Translator with local ML"
git branch -M main
git remote add origin https://github.com/afmontes-dev/sign-language-translator.git
echo "⬆️ Subiendo código a GitHub..."
git push -u origin main
echo "✅ Repositorio configurado exitosamente!"
