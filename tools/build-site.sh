#!/bin/sh
# Assembles the published site in _site/ for GitHub Pages and Cloudflare Pages, so
# both serve the same files. It stamps the deployed commit into the header and the
# offline cache name, and stops if there is no commit to stamp.
set -eu

commit=${GITHUB_SHA:-${CF_PAGES_COMMIT_SHA:-}}
sha=$(printf '%s' "$commit" | cut -c1-7)
if ! printf '%s' "$sha" | grep -Eq '^[0-9a-f]{7}$'; then
  echo "build-site: set GITHUB_SHA or CF_PAGES_COMMIT_SHA to the commit being deployed" >&2
  exit 1
fi

rm -rf _site
mkdir _site
cp -r index.html privacy.html terms.html security.html changelog.html source.html \
  sw.js manifest.webmanifest _headers css src assets _site/

sed -i "s/export const COMMIT = \"dev\";/export const COMMIT = \"$sha\";/" _site/src/version.js
sed -i "s/const CACHE = \"paste-safe-\([0-9.]*\)\";/const CACHE = \"paste-safe-\1-$sha\";/" _site/sw.js
grep -q "COMMIT = \"$sha\"" _site/src/version.js
grep -q "const CACHE = \"paste-safe-[0-9.]*-$sha\";" _site/sw.js
touch _site/.nojekyll
