#!/bin/sh
# Checks the deployed site the way visitors' browsers meet it: the security headers,
# the service worker's own policy, byte ranges for the film, which Safari needs to
# play it, the film's posters, pages free of scripts the host adds, and 404s for
# anything that is not a published page. With EXPECT_COMMIT
# set, it first waits for that commit to go live.
set -eu

site=${SITE:-https://pastesafe.in}
failed=0
fail() { echo "FAIL: $1" >&2; failed=1; }
headers() { curl -fsS -o /dev/null -D - "$@" | tr -d '\r' | tr 'A-Z' 'a-z'; }

if [ -n "${EXPECT_COMMIT:-}" ]; then
  want=$(printf '%s' "$EXPECT_COMMIT" | cut -c1-7)
  tries=0
  until curl -fsS "$site/src/version.js" | grep -q "COMMIT = \"$want\""; do
    tries=$((tries + 1))
    [ "$tries" -lt 40 ] || { echo "FAIL: $want did not go live within 20 minutes" >&2; exit 1; }
    sleep 30
  done
  echo "Live: $want"
fi

home=$(headers "$site/")
echo "$home" | grep -q "^content-security-policy: .*connect-src 'none'.*frame-ancestors 'none'" || fail "home page CSP"
echo "$home" | grep -q "^x-frame-options: deny" || fail "home page X-Frame-Options"
echo "$home" | grep -q "^x-content-type-options: nosniff" || fail "home page nosniff"
echo "$home" | grep -q "^cache-control: .*no-transform" || fail "home page no-transform"
headers "$site/sw.js" | grep -q "^content-security-policy: default-src 'none'; connect-src 'self'" || fail "service worker CSP"

for cut in tall wide; do
  for ext in mp4 webm; do
    range=$(headers -H "Range: bytes=0-1" "$site/assets/film/paste-safe-$cut.$ext")
    echo "$range" | grep -q "^http/[0-9.]* 206" || fail "$cut.$ext range request did not get 206"
    echo "$range" | grep -q "^content-range: bytes 0-1/" || fail "$cut.$ext Content-Range"
    echo "$range" | grep -q "^x-content-type-options: nosniff" || fail "$cut.$ext X-Content-Type-Options"
  done
  headers "$site/assets/film/paste-safe-$cut.png" | grep -q "^content-type: image/png" || fail "$cut poster"
done

# Cloudflare can insert its own scripts into pages, such as Web Analytics or bot
# detection. The CSP blocks them, but each shows up as a request to another site in
# the header's counter, so the pages as served must carry only the site's own scripts.
for page in / /privacy /security; do
  html=$(curl -fsSL "$site$page")
  if echo "$html" | grep -qiE '<script>|<script [^>]*src="(https?:)?//|cloudflareinsights|challenge-platform'; then
    fail "$page carries a script the site did not ship"
  fi
done

# Unknown addresses get the 404 page, and nothing outside the published files is served.
status() { curl -sS -o /dev/null -w "%{http_code}" "$@"; }
for path in /no-such-page /.git/config /package.json /tests/ /assets/film/no-such-file; do
  [ "$(status "$site$path")" = 404 ] || fail "$path did not get 404"
done
[ "$(status -X POST "$site/assets/film/paste-safe-tall.mp4")" = 405 ] || fail "film POST did not get 405"

[ "$failed" -eq 0 ] && echo "Live site checks passed: $site"
exit "$failed"
