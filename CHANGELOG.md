# Changelog

## Unreleased
- Step 2 ends in a numbered list of what to do now: copy the safe text, paste it into your AI chat, then come back with its answer. The item to do now is outlined in violet and the rest are dimmed: copying ticks off the first, and leaving for an AI chat ticks off the second, so coming back lands on the last.
- Step 3 explains how to get the AI's answer, and the option to keep labels is described in plain words.

## 3.1.0
- Names of people and companies, and passwords written in a sentence, are now hidden from the words around them, and Paste-Safe moves to pastesafe.in with pages that arrive exactly as published
- The Security page explains why browser extensions and a compromised browser can see what is pasted, and lists steps to keep a browser safe to paste into: private windows, few extensions, updates, clearing the clipboard and trusted devices
- Pages are sent with `Cache-Control: no-transform`, so Cloudflare no longer adds its bot-detection script to them and the header's counter of requests to other sites stays at 0. The page's security policy already blocked that script from running
- Each page's canonical address and the sitemap use the address Cloudflare Pages serves, such as /privacy, rather than privacy.html, which redirects there
- People's names, company names and passwords written in a sentence are now hidden when the words around them say what they are: "approved by Priya Sharma", "customer: Northwind Traders", "Infosys Pvt Ltd", "I logged in with hunter2". Bots, teams and sign-in methods in the same places, such as "approved by Jenkins" or "logged in with Google", are left alone. A name with nothing around it still needs the word list
- Shared links show the Paste-Safe logo as a small square beside the title, as most sites do, in place of a large card in the old light design. `node tools/og.mjs` makes it from `tools/og/card.html`
- The film's poster images load again. Since 3.0.0 the film's server function answered only for the videos and returned 404 for the posters beside them
- The daily live-site check fails if the host adds scripts to the pages, which would show as requests to other sites in the header's counter
- Paste-Safe now lives at pastesafe.in. Every page names it as its address for search engines, and a sitemap and robots.txt list the pages. Settings saved in the browser belong to the address they were saved on, so a word list kept on paste-safe.pages.dev needs exporting there and importing on pastesafe.in
- The privacy notice (version 1.3) names pastesafe.in and says Cloudflare, not GitHub, serves the files

## 3.0.0
- The first public release: a dark design with the tool as a raised terminal window, a guided three-step tool with Paste buttons and keyboard shortcuts, a shorter home page, hosting on Cloudflare Pages with full security headers, and a security review before launch
- Two detection patterns, for JWTs and private keys, slowed down sharply on long repetitive text: a crafted 200 KB log could freeze detection for seconds, and a large file for much longer. Both now read the text once; every pattern is checked to stay fast, and a test keeps it that way
- The film's byte-range function answers only GET and HEAD for its video files: other methods get 405 and other paths 404, instead of a slice of the home page
- Unknown addresses show a "Page not found" page with a 404 status, instead of the home page with 200
- Small grey text (window titles, hints, upcoming steps) is lighter, to meet the WCAG contrast minimum, and code blocks that scroll can be reached from the keyboard
- The lint tools' minimatch is updated past a denial-of-service advisory. None of it ships to visitors
- The header no longer shows the author's name; the footer on every page reads "Built by Sandeep Komal Pothu"
- The home page says each thing once and is a quarter shorter: no badge, labels above headings or two-tone section headlines, no stat tiles that repeated the header's request count, and no closing banner below the questions. The footer is one row of links on every page
- On phones, "Paste a log" stops with the Paste button fully on screen again, not at the bottom edge
- "Paste a log" always lands on the tool: if the browser stops its smooth scroll short, the page jumps the rest of the way
- On touch screens the text boxes use 16px text, so Safari on iPhone no longer zooms into the page when you tap one and leave it wider than the screen
- Moving to the next step brings back only the tool window when it has scrolled away, not the heading above it, so pasting no longer throws the page upwards
- The header and the tool's start screen fit phones as narrow as 320px
- The logo's blue and pink are used down the page, each keeping its meaning: the stepper, the How it works numbers and the Safe by design figures go blue for pasting, violet for hiding and pink for getting values back, and Copy answer is pink
- Ctrl+C, or Cmd+C on a Mac, with nothing selected copies the safe text in step 2 and the answer with your real values in step 3, like their Copy buttons. A selection of your own copies as usual
- The main buttons show their shortcut (Ctrl V, Ctrl C, or ⌘ on a Mac) where there is a keyboard
- Clear buttons: one in the tool's bar that starts over, one inside the text box while you type, and "Clear answer" in step 3, so nothing needs selecting before it is deleted
- The tool window is lifted by a crisp outline instead of a large soft shadow. WebKit redrew the blur on every frame while the window was on screen, which starved slower machines of animation frames and failed the WebKit tests
- The tool names all three steps above every screen, the empty start included: paste your text, copy the safe version into your AI, paste the AI's answer back. The current step is violet and finished ones are checked, so the idea of the tool never scrolls away; phones keep only the current step's name. This replaces the "Step 2 of 3" bar and the three cards under the start
- "Type it instead" on the start screen opens an empty box to type into, and typing in the safe text goes back to step 1 with the key at the end of the text
- In step 3 the AI's own text and the restored answer each have a caption when both show, and an answer that uses none of the labels says so and offers nothing to compare
- The Copy buttons keep their label centred
- A dark redesign. The whole site is one dark theme, and the tool is a raised terminal window with a title bar, so it stands out as the thing to use. The film plays in a matching window under the same hero. After the tool come "How it works" (one line of a log through the three steps), "Safe by design" (the numbers, the source and the security policy), the questions beside their heading, and a closing "Paste a log". The gallery and the scrolling story are gone, with their code. The logo keeps its shield, with light letters on the dark header and footer, and every page shares a new footer with columns of links. Every "Paste a log" now lands on the tool window itself, and focuses its Paste button before scrolling, since Safari stops a smooth scroll when focus moves
- The film pauses as soon as most of it has scrolled away. WebKit resumed a muted video by itself when a sliver came back into view, which kept it decoding behind the tool and starved the page of animation frames
- Security: the film's Pages Function now sends nosniff, a same-origin resource policy and no-referrer itself, because Cloudflare does not apply `_headers` to a Function's responses. The live site check looks for nosniff on the film
- The tool shows one step at a time instead of four text boxes and two toolbars at once. Step 2 is the safe text with a one-line summary of what was hidden, one Copy button, links to ChatGPT, Claude and Gemini, and "I have the AI's answer", which becomes the main button once the text is copied. Step 3 asks for the answer with one Paste button, then shows only the answer with real values; the AI's own text is behind "Show the AI's answer". Typing stays on step 1 until Continue. Open a file, the example and plain mode moved into a More menu, and there is one plain mode switch instead of two. The word list can now be opened when nothing was found
- Step 1 explains itself. Instead of an empty grey text box with a scrollbar, the tool opens on an open drop area that shows a two-line before and after ("password=Tr0ub4dor&3" becomes "password=[PASSWORD_1]"), with Paste your log, Open a file and an example, and three cards underneath on what happens next. The step bar appears from step 2
- The tool walks through three steps under a 1-2-3 step bar. It opens on one large box with a Paste button that reads the clipboard in one tap, plus Open file and Try an example; the safe text, the findings and step 3 appear only when there is something to show. Copying the safe text opens step 3, which has its own Paste answer button. The findings table is now a one-line summary with a Review button. An AI answer pasted into the first box, recognised by its labels, goes to step 3, and Ctrl+V or Cmd+V outside a text box goes to the step it belongs to. Ctrl+Enter, or Cmd+Return, copies the result of the box being typed in. A thin line sweeps once over newly masked text, and on phones the page moves to the safe text after a paste. The example no longer loads by itself. The privacy notice (version 1.2) says the Paste buttons read the clipboard only when pressed
- The film starts by itself on iPhones. Both cuts were 4K H.264 at level 6.0, above what iPhones decode in hardware, and the VP9 WebM came first, which phones may decode in software. The cuts are now 1080x1350 (level 4.0) and 2560x1440 (level 5.0), the MP4 comes first, and the video is muted in code as well as in the markup. A phone now downloads 1.2 MB instead of 2.6 MB
- The film plays on iPhones and iPads again. Cloudflare Pages answers every request for a file with the whole file, and Safari plays video only when the server sends the byte ranges it asks for, so a small Pages Function now does that for the film's files and nothing else. The film's play button is now a dark circle, so it shows on the light poster when a phone blocks autoplay, as Low Power Mode does
- A Live site workflow checks the deployed site after each deploy and every day: the security headers, the service worker's policy, and byte ranges for the film. Tests run against a local server, which could not show that Cloudflare Pages ignores ranges
- Paste-Safe now lives at https://paste-safe.pages.dev/ only. The GitHub Pages copy and its workflow are gone, so the site no longer shares an origin, and its browser storage, with any other pages. The privacy notice (version 1.1), README, social preview and docs name the new address
- Ready for Cloudflare Pages: tools/build-site.sh builds the site for GitHub Pages and Cloudflare Pages alike, and stops if it has no commit to stamp. On Cloudflare, `_headers` sends the page's CSP as a real header with `frame-ancestors 'none'`, X-Frame-Options, nosniff, a no-referrer policy and HSTS, which closes the framing gap GitHub Pages can't. A unit test keeps those headers in step with each page's own CSP. The service worker gets its own policy there that lets it fetch only this site's files, and caches each page under its address without ".html", since Cloudflare redirects /privacy.html to /privacy; without both, the offline copy would not work on Cloudflare. The privacy notice names both hosts
- Security: the lint tooling's minimatch is pinned to 11.0.22 and cross-spawn moves to 7.1.2, closing new advisories against both (minimatch 11.0.3 had become vulnerable). Neither ships to visitors
- "Paste a log" leaves clicks with a modifier key alone, so it can open the tool in a new tab
- A visual audit test renders every page in all six browser projects, fails on anything that sticks out past the screen's edge, and keeps a full-page screenshot of each for CI's visual audit artifact. tools/screenshots.mjs retakes the README screenshots, which now show the new design
- A new hero built around the film: the promise sits centred above it and the film plays in place as a white card, with the tool right after it. "Paste a log" jumps to the tool with the example selected, ready to paste over
- The home page is shorter: the hero and film, the tool, then the gallery, the "How it works" story and a few questions. The product scene, the statement, the number tiles, "Why not just paste it?", the use-case ring and the Coverage and Verify sections are gone; the live coverage list and the self-host commands now sit inside the questions
- Plain surfaces everywhere: no coloured wash behind the pages, and buttons, switches, lines and headline words use solid colours instead of gradients. STYLE.md describes the style
- Security: a real value put back inside a link to a site your text never named is outlined, and the note says so. A log can carry text that asks the AI to build such a link, which would hand a real key to that site once restored
- Security: the text boxes stay disabled until the page has checked it is not inside another site's frame, so a frame that blocks scripts can't show a tool that takes text and masks nothing
- Security: the AI's answer box is no longer kept in the browser's form history, plain mode also blurs the word list, and the hover preview clears the value it showed when it closes
- The privacy notice says that other pages on sandeepkomal.github.io share the browser storage that holds the word list
- Security: the lint tooling uses minimatch 11.0.3, which fixes a denial of service through crafted glob patterns (Dependabot alert 1). It is a development tool only and never ships with the site
- A spring that stops getting animation frames still comes to rest on time, so the gallery can't be left mid-settle with snapping off
- The pictures in "Take a closer look" all sit on the same small white card, and their chips match the tool: violet labels, a pink value put back, dashed raw values
- The statement that lights up word by word stays whole on screen while it is pinned, on short windows and phones too: it is sized by the screen's height as well as its width and sits below the header. The number tiles follow it in their own section
- The README's "How it works" diagram is a drawn SVG instead of a Mermaid chart: each step lights up in turn, out along the top and back along the bottom, and it follows light and dark mode and stays still under reduced motion. The accuracy report and the README gain a bar chart of results by kind of secret
- A closed phone sheet no longer shows the top of its panel once the findings fill it in; it tucks away again whenever its contents change size
- A tap on a switch that wobbles a few pixels still toggles it, and switches no longer capture the pointer before a real drag starts
- Drags and flicks read their speed correctly on slow devices, and a spring always comes to rest even if animation frames stall
- A redesign in the manner of a product page. The header is a translucent bar with a Start masking button, and it turns dark while a dark section passes under it. The film, the statement and "Check the copy you're running" sit in full-width black sections, the figures are tiles, and headlines are larger with tighter letter-spacing
- Controls you can handle directly. Switches follow your finger, fill in as they move and are decided by a flick; a tap still works. The gallery can be dragged and thrown with a mouse, settles on a card, and stretches at its ends. Every button reacts the moment it is pressed
- On phones the action bar is a sheet: pull it up or tap it to see what the AI won't see, with links to the findings and the answer box. It follows your finger, a flick opens or closes it, and it stretches past either end
- The value preview grows out of the label you point at and glides between labels. Phones that support it give a short buzz when a copy works, a switch flips by drag, or the sheet snaps
- Respects reduced transparency and increased contrast settings: the header turns solid, and tiles get outlines
- Security: the detection worker ignores messages from any origin but its own page, and messages of the wrong shape (CodeQL alert 6). The test server checks and reads each file through one open handle, so the file can't be swapped in between (CodeQL alert 7)
- The README explains how masking and restoring work, walks through the tool with new screenshots of the current design, and lists the privacy and security guarantees with how each is enforced
- Security: the offline cache only stores the site's own files, each under its own path, so links with made-up query strings can't fill it. Offline answers come only from Paste-Safe's own cache, and a missing script or file fails instead of being answered with the page
- Security: updating Paste-Safe no longer deletes the offline caches of other sites on sandeepkomal.github.io, which share its origin
- Security: every page's policy also blocks embedded frames (`frame-src 'none'`) and names where workers, media and the app manifest may come from
- Security: the build and deploy workflows pin each GitHub Action to a commit and don't leave the access token on disk; CodeQL runs the extended security queries
- A richer palette on the white page: violet for hidden values, pink for values that came back, and a touch of visor blue for what is live, like the request light and the editor while you type. Headlines, buttons, switches and card edges pick up the violet to pink blend, and soft colour fields sit behind the hero
- The logo's shield is now drawn as a vector in the violet to pink blend with a visor-blue check, and "Safe" carries the same blend. The favicon, app icons and link preview use the new shield, and the app background is white instead of beige
- The header credits Sandeep Komal with a link to the GitHub profile, and GitHub is its own button (an icon on phones); the footer name links to the profile too
- The tool and the privacy page refuse to run inside another site's frame, so a page on top can't trick you into typing or clicking in them
- A 24-second film under the hero: Ctrl C, Ctrl V, the secrets turn into labels, the AI answers and the values come back. 4K, silent, with a wide cut for larger screens and a tall cut for phones. As you scroll it pins, the headline steps back and the film grows until it fills the screen. It plays only while on screen, has a pause button, and waits for a press under reduced motion. Its source is `tools/promo/`
- The gallery moves on by one card every few seconds, holds under the pointer or focus, and stops once you scroll it or press pause
- Reel cards are drawn at twice their size and scaled down, so their text stays sharp while the ring turns
- The figures sit under the statement, centred, with even spacing
- Apple-style pinned scenes: the masking scene grows to full width and finds the secrets one by one as you scroll, and the statement lights up word by word
- "Take a closer look" gallery of feature cards with arrow buttons
- A Plain mode switch on the answer panel, kept in step with the one in the toolbar
- New Paste-Safe logo in the header and footer; new favicon and app icons
- Footer sits on its own light grey band
- Reel labels wrap inside their card instead of running into the next one, and the reel is smaller on phones
- Scroll effects in the style of product pages, also on phones: sections fade up, the hero recedes, the product window tilts into place, three headlines light up word by word, and the detector count counts up. All of it is off for reduced motion
- The reel no longer clips its front card, and the grey shadow under it is gone
- "Why not just paste it?" uses a light grey card instead of black
- Copyright line in every footer
- 20 more detectors for IT teams: HashiCorp Vault, DigitalOcean, Doppler, PyPI, Postman, Grafana, New Relic, Sentry DSNs, Atlassian, Linear, Supabase, Mailgun, SonarQube, Databricks, kubeconfig client keys, Azure shared access keys, AWS account IDs in ARNs, `--password`/`--token` flags, password hashes (bcrypt, argon2, SHA-crypt) and NTLM hashes; PGP private key blocks
- The hero reel is back above the product window, with a card for each kind of IT work showing a value and the label it becomes
- One monochrome palette: raw values and alerts use a dashed outline instead of orange, restored values and status marks are grey and ink instead of green, links are ink
- Hero shows a made-up log next to what the AI sees, masked by the real detector, instead of the turning ring of cards
- Hero figures explain themselves: the live request count, how many secret formats are detected, no accounts or trackers, MIT
- "Why not just paste it?" compares pasting a raw log with pasting through Paste-Safe
- On phones, a bar with the hidden count and Copy appears while the tool is on screen and its own Copy button is not
- On phones and tablets, the "How it works" picture stays pinned under the header and changes with the step being read

## 2.1.0
- New white and grey design: one theme, system fonts, a centred hero and a cleaner workbench on desktop and phones
- The header shows the version (and, on the live site, the commit) next to the request counter
- "What this copy catches": the page runs the detector on fake samples and lists what it misses, such as people's names
- Restoring now reports labels the AI changed beyond recognition: "5 labels put back. 1 still looks like a label." Those stay highlighted
- Plain mode hides real values on the page for a shared screen; copying the restored answer asks first while it is on
- Copy safe text says what was copied: "11 secrets replaced, raw text not copied."
- Word lists: import and export as a file, start from a sample list, and add notes with `#`
- Links to open an empty ChatGPT, Claude or Gemini chat (your text is not sent with them)
- Removed the Board, Lens and Sticker themes and their code
- Privacy notice and terms of use, written for India's DPDP Act, 2023 and DPDP Rules, 2025, with a button that erases everything the site saved; compliance checklist in `docs/DPDP-COMPLIANCE.md`
- Simpler scroll story and reel code; settings storage in one module

## 2.0.0
- Installable as an app and works offline (service worker caches only this site's files)
- Share image, app icons, issue and PR templates, code of conduct
- Copy adds a note asking the AI to keep labels as they are; restore also accepts labels the AI changed slightly (`IP_1`, `[ip-1]`)
- New detectors: Google Cloud key IDs, Hugging Face, Shopify, Twilio and Discord tokens, Basic auth, Docker logins, session cookies, tokens in URLs, card numbers, phone numbers, usernames in paths, IPv6 and MAC addresses
- Your own words to always hide, saved in the browser
- Open or drop a text file; large inputs are checked in a worker
- Fix: very large logs no longer freeze the page (highlights switch off above 2,000 labels)
- Warn before closing the tab while labels are in use
- Board theme, now the default: split-flap labels and a departure board in the intro; the workbench turns over between your text and the safe text
- Fix slow matching on crafted input in the SECRET, HOST, EMAIL and DB_PASSWORD rules
- Move JSDoc types into `types/index.d.ts`; trim comments

## 1.2.0
- Use system fonts; no third-party assets shipped (`font-src 'none'`)
- Test that blocks font files, external URLs and key-shaped strings

## 1.1.0
- Lens and Sticker themes with a switcher
- Hover a label to peek at its value
- Category colours for labels and findings

## 1.0.0
- New UI with live highlighting and a findings table
- Azure, GitLab, npm and SendGrid detectors
- Linear-time detection (1 MB in well under a second)
- Request counter in the header

## 0.1.0
- First release
