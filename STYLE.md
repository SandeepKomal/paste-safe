# Style

How Paste-Safe looks and moves. Every page shares `css/style.css`, and the tokens on
`:root` there are the only source of colour.

## Page

- The hero: a badge, a two-line headline (the promise in ink, the second line in
  `--faint`), one sentence, the actions and one quiet line of facts, centred above
  the film. The film plays in place as a white card with a hairline and a soft
  shadow; nothing pins or grows it.
- The tool comes right after the film, and the hero's "Paste a log" jumps straight
  to its Paste button. One primary action per screen.
- The tool is one card that shows one step at a time: paste, copy the safe text,
  restore the answer. Each step has a heading in plain words, one primary button
  and a way back; "Step 2 of 3" and Start over sit above it. It opens on an open
  drop area that shows a two-line before and after, a Paste button, and three cards
  on what happens next. The findings are a one-line summary that opens into the
  list; the AI's own text sits behind "Show the AI's answer". Tools most people
  never need (open a file, the example, plain mode) live in a small More menu.
- After the tool, in order: the gallery ("Take a closer look"), the
  scrolling "How it works" story and the questions. Add to one of these before you
  add a section, and do not explain the same thing twice.
- Long reference material (the full coverage list, how to check the build) goes
  into a question or onto its own page, not into a section of the home page.

## Colour

- Plain surfaces only: white `--surface`, near-white `--bg` and the soft grey
  `--bg-soft`. No gradients anywhere: no coloured washes or glows behind the page,
  no gradient buttons, lines or text. A test fails if `css/style.css` contains one.
- Three accents, each with one job:
  - violet `--violet` (`#5039ee`) marks hidden values, and fills primary buttons
    and switches that are on;
  - pink `--pink` (`#f968cf`) marks values that came back;
  - visor blue `--visor` (`#3db8ff`) marks only what is live or scanning, and stays
    small.
- Text uses ink `#1d1d1f`, the greys, or an accent's `-ink` shade, never a bright
  accent. No red, orange or green tints, including warm beiges.
- Shadows are neutral and soft: `rgb(0 0 0 / …)`, never tinted with an accent.
  Borders are the `--rule` hairline.

## Shape and type

- Tiles are rounded at 28px (22px on phones), cards at `--radius-lg`, buttons and
  pills fully round.
- The system font only. Sentence case for every label and heading. No uppercase
  labels.
- A full-width black section, if one is added, uses `.is-dark` and the `--night-*`
  tokens. The header turns dark over it by itself (`src/ui/feel.js`).

## Motion

- Motion says something: the film plays in the hero, the gallery moves on, the
  story's stage follows the chapter being read, sections fade up once. In the tool,
  a thin visor line sweeps once over newly masked text and each step slides in as it
  opens.
- Gestures follow the pointer and settle on springs (`src/ui/spring.js`). Buttons
  react on press.
- Scroll effects run only under `html.has-motion`. Reduced motion gets a still
  page, and reduced transparency and more contrast get solid surfaces and borders.

## Checks before a change ships

- Desktop and a 390px phone, with no sideways scrolling.
- Reduced motion.
- Screenshots or a short video shown to the owner before the pull request.
