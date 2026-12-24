# Style

How Paste-Safe looks and moves. Every page shares `css/style.css`, and the tokens on
`:root` there are the only source of colour.

## Page

- The tool comes first. The home page opens with a short hero (one headline, one
  sentence, three facts) and the tool right under it. Everything after the tool
  explains, and a visitor never has to scroll through it to use the tool.
- After the tool, in order: the film, the gallery ("Take a closer look"), the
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

## Shape and type

- Tiles are rounded at 28px (22px on phones), cards at `--radius-lg`, buttons and
  pills fully round.
- The system font only. Sentence case for every label and heading. No uppercase
  labels.
- Full-width black `.is-dark` sections (the film) use the `--night-*` tokens. The
  header turns dark over them by itself (`src/ui/feel.js`).

## Motion

- Motion says something: the film grows as you scroll, the gallery moves on, the
  story's stage follows the chapter being read, sections fade up once.
- Gestures follow the pointer and settle on springs (`src/ui/spring.js`). Buttons
  react on press.
- Scroll effects run only under `html.has-motion`. Reduced motion gets a still
  page, and reduced transparency and more contrast get solid surfaces and borders.

## Checks before a change ships

- Desktop and a 390px phone, with no sideways scrolling.
- Reduced motion.
- Screenshots or a short video shown to the owner before the pull request.
