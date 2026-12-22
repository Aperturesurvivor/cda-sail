#!/bin/zsh
# Build the public version into deploy/
set -e
cd "$(dirname "$0")/.."
VITE_PACK=1 npx vite build
.venv/bin/python tools/webpack_data.py deploy
.venv/bin/python tools/webpack_data.py deploy/m phone
cat > deploy/vercel.json <<'J'
{"framework":null,"buildCommand":null,"installCommand":null,"outputDirectory":".","headers":[{"source":"/assets/(.*)","headers":[{"key":"Cache-Control","value":"public, max-age=31536000, immutable"}]},{"source":"/(data|tex|rocks|m)/(.*)","headers":[{"key":"Cache-Control","value":"public, max-age=604800"}]}]}
J
printf '.env*\n.vercel\n.gitignore\n' > deploy/.vercelignore
