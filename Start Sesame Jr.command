#!/bin/zsh
set -eu
app_dir="${0:A:h}"
cd "$app_dir"
if [[ -x "$HOME/.nvm/versions/node/v22.18.0/bin/node" ]]; then
  export PATH="$HOME/.nvm/versions/node/v22.18.0/bin:$PATH"
fi
if ! node -e 'const [major,minor]=process.versions.node.split(".").map(Number);if(major<22||(major===22&&minor<18))process.exit(1)' 2>/dev/null; then
  echo 'Sesame Jr. needs Node 22.18 or newer. Select that version and try again.'
  read '?Press Return to close.'
  exit 1
fi
if [[ ! -d node_modules ]]; then npm ci; fi
npm run build
lan_address="$(ipconfig getifaddr en0 2>/dev/null || true)"
echo 'Open http://localhost:3000 on this Mac.'
if [[ -n "$lan_address" ]]; then echo "On an iPad on the same Wi-Fi, open http://${lan_address}:3000"; fi
echo 'Leave this window open. Press Control-C to stop Sesame Jr.'
export HOST=0.0.0.0
exec npm start
