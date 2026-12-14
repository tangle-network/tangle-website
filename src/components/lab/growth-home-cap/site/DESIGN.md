# Tangle site system (lab draft, 2026-12-14)

Written for one case: a site whose subject is agents working inside machines.
The product is already a picture: a terminal streaming, a diff landing, tests going green, twelve machines at once, a ledger line per charge, and a cap that refuses the next charge.
So the site draws nothing. Every picture is the product's own console, replaying a production record.

Source: a measured teardown of modal.com and devin.ai, the two sites Drew ranked unbeaten on 2026-12-14 (`lanes/growth-home-cap/teardown/`: `styles1.json` computed styles at 1440 and 390, `structure.md` section by section, the lead's `reference/teardown-20261214/metrics.json`).

## What the two do, measured

| | modal.com | devin.ai | tangle.tools today |
|---|---|---|---|
| Families carrying the text | ABC Diatype + DM Mono | Inter + Skandia, SF Mono for code | serif + Inter + mono |
| Weights | 400, 500 | 400, 500 | 400 to 700 |
| H1 | 60 px, 500, -0.01em | 36 px, 400, -0.03em | 78 px serif |
| H2 / H3 | 38 / 18 px | 36 / 20 px | mixed |
| Body | 16/24, 15/22 | 14/20, 16/22 | 17-20 |
| Radius | 7 px everywhere | 12-14 px cards | mixed |
| Page edge at 1440 / 390 | 64 / 24 px | 96 / 20 px | 48-128 / 16 px |
| Grid | 24 columns, 20 px gap | 4 or 2 columns, 32-36 px gap | none shared |
| Pictures | live panels, one dotted-solid motif | the real app as interface, painted skies behind | two paintings |

Both keep headlines modest and tight, use two weights, one radius and one grid from hero to footer, and let the product's own interface carry each claim.

## The system

**Ground and colour.** Brand dark website theme (`html[data-theme="website"].dark`): ground `--bg-root` #0b0a13, consoles `--bg-card` #191826, lines `--border-default` #37354d, text #d7d7d7 and #ababab.
One accent, `--accent-text` #ccc7fd, for live data (tool calls, the model share, a hold).
One action colour, `--btn-primary-bg` #5f53cc, only on buttons.
Product semantics stay the product's: `--surface-success-text` for passing tests and settled machines, `--surface-danger-text` for failures.

**Type.** Inter for everything, Geist Mono for anything the machine wrote (ids, times, amounts, commands). Weights 400 and 500 only.

| Role | Size / line | Weight | Tracking |
|---|---|---|---|
| Display (one per page, and the closing line) | 56/60 at 1440, 34/37 at 390 | 500 | -0.025em |
| Section heading | 36/42, 28/33 | 500 | -0.02em |
| Card heading | 18/26 | 500 | -0.005em |
| Lead | 19/28, 17/25 | 400 | 0 |
| Body / small | 16/24, 14/20 | 400 | 0 |
| Mono | 13/20, 12/18, 11/16 | 400 | 0 |

**Grid and rhythm.** Content 1200 px, page edge `clamp(20px, 4.4vw, 64px)`, 12 columns, 24 px gap.
A section is a short sticky text column (4 of 12) beside a large console (8 of 12); under 900 px they stack.
Sections sit 160 px apart at 1440 and 96 px on a phone. Radius 8 px everywhere.

**The motif: the console.** One component frames every picture: an 8 px-radius card on the console surface, a 40 px mono header with a status square, what it shows and a live clock, and a mono footer with the source.
It appears in the hero (twelve machines), the timing board, the cap test, the stop-and-resume run, the fleet code, the ledger and the price list.

**Facts.** A number in mono beside a one-line meaning, under a section's text.
Every number is read at build time from the record that owns it (benchmarks, price list, plans, ledger, cap test), so the page cannot drift from the product.

**Motion.** Only replays of production records, driven by requestAnimationFrame.
Each console shows its finished run as a poster, plays from the start when it scrolls into view, pauses off screen and in a hidden tab, and holds the finished frame under reduced motion.
No scroll-triggered fades and no decoration.

**Words.** A heading says what Tangle does in the reader's terms. One lead sentence under it. No counting in sentences (numbers go in facts and consoles), no narrating the interface, no repeated labels.

## Pages built with it

- `/lab/growth-home-cap/site/`: hero line, two actions and the price, twelve customers' machines filling the screen, the agents it runs, then one section per surface (start, cap, stop and resume, fleets under a budget), plans, and a closing line.
- `/lab/growth-home-cap/site/pricing/`: price first (plans), then the per-second price list read from the live endpoint with a stated machine cost, a real run's full ledger, the latest cap test's receipt, and questions.

## Not yet

- No customer logos: there is no named customer approved for the site. The row under the hero names the agents Tangle runs instead.
- The app (sign-up, new sandbox, credit wall, running sandbox) does not use this system yet.
