# Repository Agent Notes

## Product direction

Before writing a heading, subline, button, meta description or example comment, read the brand
[copy bible](https://github.com/tangle-network/brand/blob/main/docs/copy-bible.md): a line about our
process or proof instead of what the reader gets is rejected copy.

Before changing positioning, product hierarchy, industry claims or primary CTAs,
read [PRODUCT_DIRECTION.md](PRODUCT_DIRECTION.md). It is the website's strategy
entrypoint and distinguishes proposals from current delivery evidence.
Visual decisions follow "How pages are built" below and the Brand
[design bible](https://github.com/tangle-network/brand/blob/main/docs/design-bible.md). Resolve conflicts
explicitly; a design refresh does not itself approve new product availability,
customer claims, a GTM-only pivot or an Intelligence-led company story.

## How pages are built

Build from shared parts. A local copy of a shared part is a bug: add the missing prop in its owner repo with a story, then use it here.

- Shared parts: `@tangle-network/ui/primitives` (`Button`, `Select`, `Dialog`, `DataTable`, `Tabs`, `SegmentedControl`, `StatCard`, `ComplianceBadge`), `@tangle-network/ui/marketing` (`SiteNav`, `SiteFooter`, `Section`, `InstallRow`, `InstallCloser`, `UseCaseCards`, `PlanTable`, `TerminalReplay`, `RunTrace`, `HarnessStrip`) with `@tangle-network/ui/styles/marketing.css`, and `@tangle-network/sandbox-ui`.
- A marketing page is light: wrap its sections in `src/layouts/SitePage.astro`, take type, grid, tabs, screens and questions from `src/styles/site.css` and `src/components/site/`, and use `.mk-btn.mk-primary` for its one button. The header and footer are `SiteNav` and `SiteFooter` from `@tangle-network/ui/site-frame`, which every Tangle site shares (`src/components/Header.astro`, `Footer.astro`). They follow the page's ground, and their links live in `src/data/nav.mjs`; an Industries menu appears with the first page listed there.
- `@tangle-network/ui` has no hosted catalog yet: read its source and stories in [tangle-network/brand](https://github.com/tangle-network/brand) `packages/ui/src`. Hosted catalogs: [sandbox-ui](https://sandbox-ui-storybook.pages.dev/) and [agent-app](https://agent-app-storybook.pages.dev/). Check a prop against the version pinned in `package.json`.
- An `.astro` file renders a React part directly; add a `client:` directive only when it must respond in the browser. `src/components/pricing/Estimate.tsx` shows `Select` in an island.
- A control takes a size name from the Brand [control scale](https://github.com/tangle-network/brand/blob/main/docs/control-scale.md), such as `<Button size="lg">`, and its hover, press and selected states from [surfaces and states](https://github.com/tangle-network/brand/blob/main/docs/surfaces-and-states.md). Never give a control a pixel height, `min-height` or padding of its own. Controls in one row share one size. A button beside a command box uses the `.mk-btn` and `.mk-install` pair, which share one height.
- A section or dialog has at most one primary button and one outline button, side by side at the same size: `Button` and `Button variant="outline"`, or `.mk-btn.mk-primary` and `.mk-btn.mk-ghost` in a `.mk-btn` row. A link that acts as a button takes the same look from `buttonVariants` (`@tangle-network/ui/presentation`). A screen still shows one primary action. Any other route is a card or row the reader clicks as a whole, never an underlined link under the buttons. Outside the nav and footer, a link sits only inside a sentence.
- A fact is shown inside the thing it proves: a time on the replay's clock, SOC 2 as `ComplianceBadge`, a price on its bar. A fact is never an underlined link under a button. A link is not proof. A fact that needs a source names it once, in the section's footer note.
- A row, tab, tile or option that names an agent, model maker or app shows its logo, never a bare name or a generic glyph. Use `ProductMark` from `@tangle-network/ui/primitives`. Stories and charts that require image URLs get the same artwork from the static image routes.
- Tables use the shared `DataTable`. Choices use `Select` or `SegmentedControl`, never a native `<select>`. Dialogs use `Dialog`; `DialogContent` draws its own close button, so never hand-make one.
- A recording plays by itself while it is on screen and starts again after its last frame (the clocks in `@tangle-network/ui/story`: `CodeRunPanel`, `useRunClock`). It has no Play, Pause or Replay button and no clip-length caption; reduced motion shows its finished frame. The homepage's illustration moves for longer than five seconds, so it keeps one Pause button. On a page whose job is to inspect one run (`/watch/prettier-bootstrap/`), picking a step or a moment holds the same clock there (`atMs`) and "Follow the run" lets it go on.
- One row per distinct thing: a second run of the same agent is history, not a second row.
- Say each fact once per page. If a column says it, the footnote does not.
- Before you report a page done, render it at 1440 and 390 px wide and look at both pictures; headless Chrome's `--screenshot` needs no install. Checks that read only words do not show whether the page looks right.

## Delivery

Before merging a change to the site, gate its exact head with `pnpm verify`, the deploy's own pre-deploy checks; a subset has failed three deploys (2026-11-16). Instruction-only changes need diff and link checks.
Reuse valid results and finish authorized delivery once the relevant checks pass.
Honor explicit CI waivers while preserving hooks and enforced protections.
Track unrelated failures separately from the product change.
Verify the requested served page before claiming it is live.
To look at a pushed commit before it merges, run `scripts/preview.sh <full sha> <out dir> [route ...]` (for example `/ /cli/ /pricing/`).
A gate host builds it, runs `scripts/check-frame.mjs` in deploy.yml's Playwright image as the deploy does, and screenshots each route at 1440 and 390 px; `<slug>-<width>.png`, `manifest.json` and `frame/frame.json` land in the out dir, and the exit is the frame check's.
Judge a visual change from those screenshots, not from CSS arithmetic. `PREVIEW_VERIFY=1` runs `pnpm verify` in the same gate.
To get a page's faults next to today's version and a real company's page, give those screenshots to the [page judge](https://github.com/tangle-network/agent-eval/blob/main/docs/page-judge.md), with a case per page in `evals/page-judge.json` named by its slug. It is advice, never runs in CI, and its runs stay outside this repository:

```sh
npx -y -p @tangle-network/agent-eval@4 -p playwright agent-eval page-judge evals/page-judge.json --only cli --with new=<out dir> --out ~/private/page-judge \
  --reader 'claude-opus-5-6=claude -p --model claude-opus-5-6 --tools Read'
```

`pnpm verify` runs `pnpm check:drift`; [README](README.md#checks) says which rules it keeps and how to lower a count.
Pictures and recordings that show a change go in its pull request, not in this repository.

## Tangle Blog Skills

Before auditing, rewriting, or creating blog posts in `src/content/blog`, load the relevant repo-local skill:

- Existing post audit or rewrite: `.codex/skills/tangle-blog-editor/SKILL.md`
- New agent-intent/SEO/AEO post: `.codex/skills/tangle-agent-intent-series/SKILL.md`
- Pre-publish proof check: `.codex/skills/tangle-blog-proof/SKILL.md`

The proof skill includes an executable checker:

```bash
node .codex/skills/tangle-blog-proof/scripts/check-post.mjs src/content/blog/<slug>.mdx
```

Substantive blog changes should also run:

```bash
pnpm build
```
