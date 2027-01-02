# Style

How Paste-Safe looks and moves. Every page shares `css/style.css`, and the tokens on
`:root` there are the only source of colour.

## Page

- One dark theme. The page is near-black `--bg`; sections sit on it with hairline
  `--rule` borders, and cards use `--surface`.
- The hero: a two-line headline (the promise in ink, the second line in
  grey), one sentence, the actions and one quiet line of facts, centred above the
  film. The film plays in place inside a raised window with a title bar, like the
  tool; nothing pins or grows it. On phones the window keeps only its frame.
- The tool comes right after the film. Its window introduces itself, so it has no
  visible section heading, only one for screen readers. Every
  "Paste a log" jumps straight to its Paste button. One primary action per screen. Primary buttons show their keyboard shortcut in a small key chip where there
  is a keyboard, and every box that holds text has a Clear button.
- The tool is a raised terminal window: a title bar with three dots and a
  monospaced title, on `--raised` with a crisp dark outline, so it is the brightest,
  highest thing on the page. It has no soft shadow: WebKit redraws a large blur on
  every frame while the window is on screen. The film window keeps `--shadow-raised`. It shows one step at a time: paste, copy the
  safe text, restore the answer. Each step has a heading in plain words, one primary
  button and a way back. Above every step, the empty start included, a stepper
  names all three steps (paste your text, copy the safe version into your AI, paste
  the AI's answer back), with the current one in violet and finished ones checked,
  so the idea of the tool never scrolls away; on phones only the current step keeps
  its name. It opens on a drop area that shows a two-line before and after, a Paste
  button, "Type it instead" and an example. The copy step ends in a numbered list of
  what to do now (copy the safe text, paste it into an AI, come back with the answer),
  as three cards side by side where there is room and stacked on phones. The card to
  do now has a violet outline and number, cards still to come are dimmed (not under
  more contrast), and done ones are ticked: copying ticks the first, leaving for an AI
  chat ticks the second. The findings are a one-line summary that
  opens into the list; the AI's own text sits behind "Show the AI's answer", with a
  caption on each box, and an answer that uses no labels says so instead. Tools most people
  never need (open a file, the example, plain mode) live in a small More menu.
- After the tool, in order, each under one plain heading in ink, centred above its
  panel: "How it works" (one line of a log through the three steps, as three panes
  of one panel), "Check it yourself" (one sentence, the source and the security
  policy) and "Questions" (one centred column). No eyebrows above headings, no
  two-tone headlines after the hero, no stat tiles and no closing banner: the tool is
  already on the page. Add to one of these before you add a section, and say each
  thing once; the live request count belongs to the header and the hero's facts.
- Long reference material (the full coverage list, how to check the build) goes
  into a question or onto its own page, not into a section of the home page.
- The footer has the logo, one row of links and the legal line, the same on every
  page. Links read as plain words, with no trailing chevrons.

## Colour

- Plain surfaces only, from dark to light: `--surface-2` for wells inside the tool,
  `--bg` for the page, `--surface` for cards, `--raised` for the tool and film
  windows. No gradients anywhere: no coloured washes or glows behind the page, no
  gradient buttons, lines or text. A test fails if `css/style.css` contains one.
  The logo keeps its own shield; `assets/logo-dark.svg` is the same logo with
  light letters, for the dark header and footer.
- Three accents, each with one job:
  - violet `--violet` (`#5039ee`) marks hidden values, and fills primary buttons
    and switches that are on;
  - pink `--pink` (`#f968cf`) marks values that came back;
  - visor blue `--visor` (`#3db8ff`) marks only what is live or scanning, and stays
    small.
- The three steps wear these colours wherever they appear (the stepper, the
  numbers in "How it works"): pasting and
  scanning in blue, hiding in violet, getting values back in pink. "Copy answer" is
  the one pink button, with dark text. Headings and body text stay ink and grey.
- On touch screens every text box uses 16px text: Safari on iPhone zooms the page
  into smaller text when a box is tapped. Pages fit phones down to 320px wide.
- Text uses ink `#f5f5f7`, the greys, or an accent's `-ink` shade (light enough for
  4.5:1 on the dark surfaces), never a bright accent. Labels sit on `--violet-50`,
  values that came back on `--pink-50`. No red, orange or green tints.
- Shadows are neutral and deep: `rgb(0 0 0 / …)`, never tinted with an accent.
  Borders are the `--rule` hairline, or `--rule-strong` on raised windows.

## Shape and type

- Raised windows are rounded at 20px, section panels and cards at 22px, buttons and
  pills fully round.
- The system font, and the system monospace for logs, labels and window titles.
  Sentence case for every label and heading. No uppercase labels.

## Motion

- Motion says something: the film plays in the hero and sections fade up once. In
  the tool, a thin visor line sweeps once over newly masked text and each step
  slides in as it opens.
- Gestures follow the pointer and settle on springs (`src/ui/spring.js`). Buttons
  react on press.
- Scroll effects run only under `html.has-motion`. Reduced motion gets a still
  page, and reduced transparency and more contrast get solid surfaces and brighter
  borders.

## Checks before a change ships

- Desktop and a 390px phone in Chromium, Firefox and WebKit, with no sideways
  scrolling.
- Reduced motion.
- Screenshots or a short video shown to the owner before the pull request.
