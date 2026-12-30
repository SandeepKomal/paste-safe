#!/bin/sh
# Assembles the published site in _site/ for Cloudflare Pages, or for any server.
# It stamps the deployed commit into the header and the offline cache name, and
# stops if there is no commit to stamp.
set -eu

commit=${CF_PAGES_COMMIT_SHA:-$(git rev-parse HEAD 2>/dev/null || true)}
sha=$(printf '%s' "$commit" | cut -c1-7)
if ! printf '%s' "$sha" | grep -Eq '^[0-9a-f]{7}$'; then
  echo "build-site: run it in a git checkout, or set CF_PAGES_COMMIT_SHA to the commit being deployed" >&2
  exit 1
fi

rm -rf _site
mkdir _site
cp -r index.html privacy.html terms.html security.html changelog.html source.html 404.html robots.txt sitemap.xml \
  sw.js manifest.webmanifest _headers css src assets _site/

sed -i "s/export const COMMIT = \"dev\";/export const COMMIT = \"$sha\";/" _site/src/version.js
sed -i "s/const CACHE = \"paste-safe-\([0-9.]*\)\";/const CACHE = \"paste-safe-\1-$sha\";/" _site/sw.js
grep -q "COMMIT = \"$sha\"" _site/src/version.js
grep -q "const CACHE = \"paste-safe-[0-9.]*-$sha\";" _site/sw.js
