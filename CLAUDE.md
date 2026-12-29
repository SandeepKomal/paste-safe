# Paste-Safe

A static site that masks secrets in logs before they are pasted into an AI, and puts
the real values back into the answer. Everything runs in the visitor's tab: no
server code that sees visitor text, no build step, no network requests. The one
function, `functions/assets/film/[name].js`, only sends the film in byte ranges on
Cloudflare Pages, which Safari needs to play video.

## Commands

- `npm start` serves the site at http://localhost:8080.
- `npm run check` runs eslint, tsc (JSDoc types, `jsconfig.json`) and the unit tests.
- `npm run test:e2e` runs Playwright in Chromium, Firefox and WebKit, each at desktop
  and phone sizes (`playwright.config.js`). They serve the site with `tests/serve.mjs`; CI runs
  them in Playwright's own Docker image, whose tag follows the version in `package-lock.json`.
- `node tools/changelog.mjs` rebuilds `changelog.html` after `CHANGELOG.md` changes.
  A unit test fails if they disagree.

## Rules that tests enforce

- Every page has a strict CSP: `connect-src 'none'`, `script-src 'self'`,
  `style-src 'self'`, `font-src 'none'`. That means no inline scripts or `<style>`
  tags, no fetch, and nothing loaded from another site.
- A new shipped file must be added in three places: the `FILES` list in `sw.js`,
  `SHIPPED` in `tests/unit/assets.test.mjs`, and the `cp` line in
  `tools/build-site.sh`, which builds the site for Cloudflare Pages.
- `_headers` sends the security headers on Cloudflare Pages. Its CSP must match the
  pages' own `<meta>` CSP plus `frame-ancestors 'none'`; a unit test checks this.
- The version appears in `src/version.js`, `index.html` and the cache name in `sw.js`.
- Tests that use `watchProblems` fail on any console error or request to another site.

## Design

`STYLE.md` is the full style guide; keep it in step with the CSS. In short:

- One dark theme, near-black `#0b0b0e`, with three accents set as tokens on `:root`:
  violet `#5039ee` marks hidden values, pink `#f968cf` marks values that came back, and
  visor blue `#3db8ff` marks only what is live or scanning (keep it small). Text uses ink
  `#f5f5f7` and the light `-ink` shades, never the bright ones. Use no red, orange or green
  tints. Greys are neutral or slightly cool. The header and footer use
  `assets/logo-dark.svg`.
- The tool is a raised terminal window (title bar, `--raised`, a crisp outline and no soft shadow), the
  highest thing on the page. The hero holds the film, which plays in place under the
  headline in a matching window. Sections after the tool share one heading style and sit
  on hairline-bordered panels.
- Motion follows the pointer and settles on springs (`src/ui/spring.js`): drags track 1:1,
  a flick's momentum decides where things land, edges stretch instead of stopping, and a new
  touch takes over from wherever the motion is. Damping 1 by default, about 0.8 only after a
  flick. Buttons react on press. Respect reduced motion, reduced transparency and more contrast.
- Plain surfaces only: no gradients, coloured washes, glows or tinted shadows anywhere.
- The home page goes hero and film, then the tool; further explanation comes after the tool.
- Every change must work on desktop and phones in Chromium, Firefox and WebKit, with no
  sideways scrolling.
- Scroll effects run only under `html.has-motion`; reduced motion gets a static page.
- Pages about the site (`privacy`, `terms`, `security`, `changelog`, `source`) share a
  header with "Back to the tool" and the `.nav--doc` tabs.

## Working here

- Before a PR that changes how the site looks, show the owner screenshots or a short
  video first.
- WebKit on GitHub runners is slow at decoding video. The film (`src/ui/film.js`)
  attaches its sources only after it has been on screen for a moment; keep it that way
  or WebKit tests time out.
- WebKit on GitHub runners is also slow per action, so its projects get a 60-second test
  timeout on CI (`playwright.config.js`). Keep tests short rather than raising it again.
- Let CI finish on all six browser projects before merging.
- Code comments are plain sentences about what the code does and why. Match the
  surrounding style.

## Branches, commits and pull requests

- Name branches `devopsnimbus/<topic>`, for example `devopsnimbus/slack-webhook-rule`.
- Author commits as `SandeepKomal <99358567+SandeepKomal@users.noreply.github.com>` and
  end every commit message with exactly these trailers:

  ```
  Co-authored-by: SandeepKomal <99358567+SandeepKomal@users.noreply.github.com>
  Co-authored-by: DevopsNimbus <324168627+DevopsNimbus@users.noreply.github.com>
  ```

- No AI attribution anywhere: no AI co-author or session lines in commits, no
  "generated with" footers or tool links in pull request descriptions, comments or
  merge messages. If a tool adds one, edit it out before finishing.
- Write commits, pull requests and code comments as a careful senior engineer would:
  plain, specific and short. No filler, no emoji, no headings for one-line answers,
  no leftover debug code, commented-out code or unused exports.
