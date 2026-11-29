#!/usr/bin/env bash
# Publica o build em https://nicolaspietrodev.github.io/calculo1-toolkit/
set -euo pipefail
cd "$(dirname "$0")/.."

npm run build

rm -rf .deploy
mkdir -p .deploy
cp -r dist/. .deploy/
touch .deploy/.nojekyll

cd .deploy
git init -q -b gh-pages
git add -A
git -c commit.gpgsign=false commit -q -m "Publica build no GitHub Pages"
git push -q --force "$(git -C .. remote get-url origin)" gh-pages
cd ..

rm -rf .deploy
echo "publicado em https://nicolaspietrodev.github.io/calculo1-toolkit/"
