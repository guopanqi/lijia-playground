#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
npm run build
cd dist
COPYFILE_DISABLE=1 tar --no-xattrs -czf - index.html assets *.webp *.min.glb |
  ssh -p 27661 -i ~/.ssh/playground-vps-admin root@64.83.26.247 '
    set -eu
    base=/var/www/tea-study
    mkdir -p "$base"
    release=$(mktemp -d "$base/release.XXXXXXXX")
    tar -xzf - --no-same-owner -C "$release"
    chmod -R a+rX "$release"
    test -s "$release/index.html"
    ln -s "$release" "$release.link"
    mv -Tf "$release.link" "$base/current"
  '
