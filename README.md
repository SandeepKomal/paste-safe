<p align="center">
  <img src="assets/logo.svg" alt="Paste-Safe" width="320">
</p>

<p align="center">
  Mask secrets in logs before you paste them into an AI, then put the real values back into its answer.<br>
  Runs entirely in your browser. Nothing leaves the tab.
</p>

<p align="center">
  <a href="https://pastesafe.in/"><img alt="Try it online" src="https://img.shields.io/badge/try_it-online-5039ee?style=flat-square"></a>
  <a href="https://github.com/SandeepKomal/paste-safe/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/SandeepKomal/paste-safe/ci.yml?branch=main&label=CI&style=flat-square"></a>
  <a href="https://github.com/SandeepKomal/paste-safe/actions/workflows/codeql.yml"><img alt="CodeQL" src="https://img.shields.io/github/actions/workflow/status/SandeepKomal/paste-safe/codeql.yml?branch=main&label=CodeQL&style=flat-square"></a>
  <a href="CHANGELOG.md"><img alt="Version" src="https://img.shields.io/github/package-json/v/SandeepKomal/paste-safe?style=flat-square&color=3f2bd6"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/SandeepKomal/paste-safe?style=flat-square&color=3f2bd6"></a>
</p>

<p align="center">
  <a href="#privacy-and-security"><img alt="0 requests to other sites" src="https://img.shields.io/badge/requests_to_other_sites-0-3db8ff?style=flat-square"></a>
  <a href="#privacy-and-security"><img alt="No backend" src="https://img.shields.io/badge/backend-none-3db8ff?style=flat-square"></a>
  <a href="package.json"><img alt="Runtime dependencies: 0" src="https://img.shields.io/badge/runtime_dependencies-0-3db8ff?style=flat-square"></a>
  <a href="#what-gets-hidden"><img alt="56 detectors" src="https://img.shields.io/badge/detectors-56-f968cf?style=flat-square"></a>
  <a href="docs/ACCURACY.md"><img alt="94.5% hidden in benchmark" src="https://img.shields.io/badge/benchmark-94.5%25_hidden-f968cf?style=flat-square"></a>
  <a href="#install-it-or-use-it-offline"><img alt="Works offline" src="https://img.shields.io/badge/works-offline-f968cf?style=flat-square"></a>
</p>

<p align="center">
  <b><a href="https://pastesafe.in/">Open Paste-Safe</a></b> · free, no sign-up, nothing to install
</p>

![Paste-Safe home page: "Paste logs into AI. Keep the secrets." above the film](docs/screenshots/hero.jpg)

## Contents

- [Why](#why)
- [How it works](#how-it-works)
- [A walk through](#a-walk-through)
- [What gets hidden](#what-gets-hidden)
- [Privacy and security](#privacy-and-security)
- [Install it or use it offline](#install-it-or-use-it-offline)
- [Run your own copy](#run-your-own-copy)
- [FAQ](#faq)
- [Development](#development)
- [License](#license)

## Why

Pasting a failing deploy log into ChatGPT, Claude or Gemini is the fastest way to debug it. It also sends every password, key, token, internal hostname and email in that log to a third party, where it may be stored, reviewed or used for training.

Paste-Safe sits in between. It swaps each secret for a stable label such as `[AWS_KEY_1]`, so the AI still sees the structure of the problem but none of the values. When the answer comes back, it swaps the labels back, so you get a reply you can act on straight away.

## How it works

<p align="center"><img src="docs/diagrams/flow.svg" alt="How it works: 1. your log has password=Tr0ub4dor; 2. the safe text reads password=[SECRET_1]; any AI sees labels, never values; 3. its answer says rotate [SECRET_1]; 4. Paste-Safe puts the value back: rotate Tr0ub4dor. The label map is kept only in this tab." width="880"></p>

1. **Detect.** 56 rules for known key and token formats, connection strings, auth headers, personal details and network addresses run in your browser, followed by a check for long random-looking strings. Large files are checked in a background worker so the page stays responsive.
2. **Mask.** Each distinct value gets one label, used everywhere it appears, so the AI can still tell that two log lines mention the same host.
3. **Restore.** Labels in the reply are matched even when the AI changes them slightly (`IP_1`, `[ip-1]`, `[IP 1]`). Anything that still looks like a label afterwards is flagged, so you never act on a half-restored answer.

The label map lives only in memory. Close or reload the tab and it is gone.

## A walk through

The tool shows one step at a time, each with one main button and a way back.

**1. Paste a log, config or stack trace.** Paste-Safe swaps everything that looks secret for a label and shows you the safe version, with one line saying what was hidden. Hover or tap a label to peek at the value behind it, then copy the safe text into your AI chat.

![Step 2 of 3: "Your text is safe to share", the safe text with labels, and a Copy safe text button](docs/screenshots/mask.png)

**2. Review the findings, if you want.** "See what was hidden" lists every value with its label, kind and how often it appears. Switch off anything that is fine to share. The text updates instantly.

![The findings list: each label with its category, kind, count and a shortened preview of the value](docs/screenshots/findings.png)

**3. Paste the AI's answer.** The labels turn back into your real values, highlighted so you can see what was restored. Copy the result in one click.

![Step 3 of 3: the AI's answer with the real values put back and a Copy answer button](docs/screenshots/restore.png)

**On a phone** the steps fit the screen and the menu folds behind a button. When the open findings list pushes the Copy button away, a bar with the hidden count and Copy stays at the bottom. Pull it up, or tap it, and it opens as a sheet showing what the AI won't see.

<p align="center">
  <img src="docs/screenshots/phone.jpg" alt="Paste-Safe on a phone: the home page, and the findings with the sheet pulled up" width="640">
</p>

### Other things you can do

- **Open or drop a file:** `.log`, `.env`, `.yaml`, `.json` and other text files up to 50 MB.
- **Add your own words:** client, company or server names that no pattern could know (Findings → Words). The list is saved in your browser only and can be imported or exported as a text file, so a team can share one without sharing any logs. Lines starting with `#` are notes.
- **Drag or flick any switch**, or tap it. A finding switched off shows its value in the safe text again.
- **Use Plain mode** when you share your screen. It hides every real value on the page, and copying the restored answer asks first.
- **Keep the note on.** By default, copying adds one line asking the AI to keep labels like `[IP_1]` exactly as written.
- **Open an empty chat:** the links under the safe text open a new ChatGPT, Claude or Gemini chat. They carry none of your text.

## What gets hidden

The page's "What does it catch?" question runs the real detector on made-up samples in your browser and shows what it catches and misses:

![What does it catch: each sample format with its masked output and whether it was caught](docs/screenshots/coverage.png)


- Keys and tokens: AWS, Azure (account and shared access keys), Google Cloud, GitHub, GitLab, npm, PyPI, Slack, Stripe, SendGrid, Mailgun, Twilio, Shopify, Hugging Face, Discord, Google, OpenAI/Anthropic, JWTs, private key blocks (including PGP)
- DevOps and platform: HashiCorp Vault, DigitalOcean, Doppler, Grafana, New Relic, Sentry DSNs, SonarQube, Databricks, Supabase, Postman, Atlassian, Linear, kubeconfig client keys, AWS account IDs in ARNs, secrets passed as `--password` / `--token` flags
- Security: password hashes (bcrypt, argon2, SHA-crypt) and NTLM hashes
- Auth headers and logins: bearer tokens, `Authorization: Basic`, Docker registry logins, session cookies, tokens in URLs (`?access_token=`, signed S3/GCS links)
- Passwords in connection URLs and in settings like `DB_PASSWORD=`, `client_secret:`, `api_key=`
- Personal details: emails, phone numbers, payment card numbers (Luhn-checked), usernames in paths like `/home/jane` or `C:\Users\jane`
- Names where the words around them say what they are: people after "approved by", "assigned to", "owner:" or in a `Signed-off-by:` line; companies after "customer:" or "client:", or ending in Ltd, Inc, LLC, GmbH and similar; passwords in a sentence, like "the password is hunter2" or "logged in with hunter2"
- Network details: IPv4 and IPv6 addresses, MAC addresses, internal/cloud hostnames
- Your own words, such as client, company or server names (under Findings → Words, saved in your browser only). Lists can be imported and exported as a text file, so a team can share one without sharing any logs; lines starting with `#` are notes
- Long random-looking strings that none of the above matched

Things like `localhost`, commit hashes, UUIDs, file paths and `${VAR}` references are left alone.

In a benchmark of 618 made-up secrets across 48 formats, 94.5% were hidden, and 2 of 30 harmless lines were masked by mistake. See [docs/ACCURACY.md](docs/ACCURACY.md) for the method, the misses and the known limits.

<p align="center"><img src="docs/diagrams/accuracy.svg" alt="Detection accuracy: 94.5% of 618 made-up secrets hidden. Every kind is at 100% except password settings 30 of 36, password hashes 8 of 12, command-line flags 6 of 18 and Slack webhook URLs 0 of 12." width="880"></p>

Detection is pattern-based, so it can miss things. **Names of people and companies are not detected** unless they are on your word list. The page's "What does it catch?" question runs the detector on fake samples in your browser and lists what it misses. Check the output before you paste it anywhere.

## Privacy and security

Everything runs in your browser. There is no backend, no analytics and no account.

| Guarantee | How it is enforced |
| --- | --- |
| Your text can't be sent anywhere | The Content Security Policy sets `connect-src 'none'`, so the browser blocks every network request the page might try. The header shows a live count of requests to other sites; it should stay at 0. |
| Only this site's code runs | `script-src 'self'` and `style-src 'self'`; no inline scripts, CDNs, fonts or analytics. Pasted text is only ever inserted as text, never as HTML. |
| Nothing can frame or redirect the page | `frame-src 'none'`, `form-action 'none'`, `base-uri 'none'`, `object-src 'none'`, and the tool refuses to run inside another site's frame. |
| Your text is never stored | Text and labels live in memory only. Settings (your word list, plain mode, the note) are the only things saved, in this browser. The privacy page has a button that erases them. |
| You can check which code is running | The header shows the version and, on the live site, the commit. Compare it with the [changelog](CHANGELOG.md) and the source. |
| The offline cache stays small and private | The service worker caches only the site's own files, reads only from its own cache, and never touches other sites' caches. |

The build is hardened as well: every GitHub Action is pinned to a commit, checkouts don't keep the token, CodeQL runs the extended security queries, and the tests fail on any request to another site.

Read the [privacy notice](https://pastesafe.in/privacy.html), the [terms](https://pastesafe.in/terms.html) and, for India's DPDP Act, the [compliance checklist](docs/DPDP-COMPLIANCE.md). To report a vulnerability privately, see [SECURITY.md](SECURITY.md).

## Install it or use it offline

After your first visit, Paste-Safe works with no internet connection. In Chrome or Edge, use **Install** in the address bar or the menu; on iPhone, **Share → Add to Home Screen**. It then opens like an app.

Supported browsers: current Chrome, Edge, Firefox and Safari 16.4 or newer, on desktop and mobile.

## Run your own copy

It is static files with no build step and no runtime dependencies:

```bash
git clone https://github.com/SandeepKomal/paste-safe
cd paste-safe
python3 -m http.server 8080   # or any static web server
```

Review the files, then serve that folder. [docs/SELF-HOSTING.md](docs/SELF-HOSTING.md) covers which files to copy, the security headers a real server can add, caching, and nginx, Apache and Docker examples. To host a fork on Cloudflare Pages, connect it with the build command `npm test && sh tools/build-site.sh` and the output directory `_site`.

## FAQ

**Is it safe to paste real secrets into this page?** The page can't send them anywhere, and you can check: the request counter, the CSP in `index.html`, and the source code are all public. Still, treat it like any tool: use it on a device you trust, and check the safe text before you share it.

**Can I run it on my own server?** Yes, and if you want to be sure which code you run, you should. See [Run your own copy](#run-your-own-copy).

**Is there a browser extension?** Not yet. An add-on that masks text as you paste it into an AI chat would use the same detection code and still have no server; the website stays the version anyone can audit.

**It missed a secret, or hid something harmless.** Please [open an issue](https://github.com/SandeepKomal/paste-safe/issues/new/choose) with a made-up example in the same format. Never post a real secret.

## Development

Requires Node 22 and Python 3. There is no build step.

```bash
npm ci
npm start              # serves the site at localhost:8080
npm run check          # eslint, tsc (JSDoc types) and unit tests
npx playwright install chromium firefox webkit
npm run test:e2e       # Chromium, Firefox and WebKit, desktop and phone
```

| Path | What it holds |
| --- | --- |
| `src/core/` | Detection, masking and restoring. No DOM; tested in Node. |
| `src/ui/` | Page behaviour, wired together in `src/main.js`. `spring.js` and `feel.js` hold the motion: switches and the phone sheet follow the pointer and settle on springs. |
| `types/index.d.ts` | Shared types for the JSDoc checks. |
| `css/style.css` | One stylesheet; colours and sizes are tokens on `:root`. |
| `sw.js` | Offline support and install as an app. |
| `tests/unit/`, `tests/e2e/` | Node unit tests and Playwright browser tests. |
| `tools/promo/` | Source of the film on the home page. |
| `tools/screenshots.mjs` | Retakes the screenshots in `docs/screenshots/` from a running copy of the site. |

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to add a detector. The film is drawn in `tools/promo/scene.html` (open it in a browser to watch it); `node tools/promo/render.mjs <out-dir>` renders it frame by frame with ffmpeg, and the 4K files go in `assets/film/`.

## License

MIT, see [LICENSE](LICENSE). No third-party code, fonts or images are shipped; the site uses your device's own fonts. Please follow the [code of conduct](CODE_OF_CONDUCT.md).

Made by [Sandeep Komal](https://github.com/SandeepKomal).
