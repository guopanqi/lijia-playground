#!/bin/bash
# Run on the VPS with a tar archive containing backend/ and health-bank/ on stdin.
set -euo pipefail
base=/opt/playground-api
mkdir -p "$base/releases"
release=$(mktemp -d "$base/releases/build-XXXXXXXX")
chmod 755 "$release"
tar -xzf - -C "$release" --no-same-owner
cd "$release/backend"
npm ci --ignore-scripts --no-audit --no-fund
npm test
previous=$(readlink -f "$base/current" || true)
switch_release() {
  ln -sfn "$1" "$base/current.next"
  mv -Tf "$base/current.next" "$base/current"
  systemctl restart playground-api
}
switch_release "$release"
for attempt in {1..15}; do
  if curl -fs http://127.0.0.1:8128/healthz >/dev/null &&
    curl -fs http://127.0.0.1:8128/api/intake/status | grep -q '"available":true'; then
    echo "Published $release"
    exit 0
  fi
  sleep 1
done
if [[ -d "$previous" ]]; then switch_release "$previous"; fi
exit 1
