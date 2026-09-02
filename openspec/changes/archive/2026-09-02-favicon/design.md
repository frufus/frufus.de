# Design

## 1. The mark is the drop crossing the waterline

**Chosen.** A square split by the waterline, with a circle crossing it: dark on
water above, light on ink below. It is the page's own idea — the ink inverting
what it passes through — at the one size where the page itself cannot be shown.

**Rejected: an "f" for frufus.** The obvious move, and it fails at the size that
matters. A letterform at 16 pixels is four or five legible pixels of stroke; the
counters close up and it reads as a smudge. Two half-tones divided by one line
survive the same reduction, which was checked by rendering the mark at 16, 24,
32 and 64 pixels on both a light and a dark tab strip rather than by looking at
it large and hoping.

**Rejected: a plain ink drop.** It says "ink" and stops there. The inversion is
what distinguishes this page from any other page with a fluid background.

**Adjusted after looking.** The first version put the circle mostly above the
line, which reads as a sunrise: the inversion was there but too small to notice
at 16 pixels. The circle now sits astride the line, so the flip is the mark's
dominant feature rather than a detail of it.

## 2. The colours are transcribed, and therefore checked

**Chosen.** `--fds-canvas` and `--fds-ink` are written into the SVG as literal
`oklch()` values, per appearance, with a `prefers-color-scheme` block.

There is no alternative to transcribing them: a favicon is fetched as its own
document, with no stylesheet, so no custom property resolves. What there is an
alternative to is *trusting* the transcription — so a test reads both the SVG
and the design system's shipped `tokens.css` and fails when they disagree.

**Rejected: leaving the values unchecked.** This is the one place in the project
where a colour is not a token reference. Unchecked, it would drift the first
time the design system moves its pin, and nothing would say so.

**Rejected: generating the SVG from the tokens at build time.** It would remove
the copy, and add a build step, a generator and a committed artefact that must
agree with it — the very shape the design system uses for its own tokens, which
is right for 97 values and disproportionate for two.
