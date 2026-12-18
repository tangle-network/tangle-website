# Repository Agent Notes

## Product direction

Before writing a heading, subline, button, meta description or example comment, read the brand
[copy bible](https://github.com/tangle-network/brand/blob/main/docs/copy-bible.md): a line about our
process or proof instead of what the reader gets is rejected copy.

Before changing positioning, product hierarchy, industry claims or primary CTAs,
read [PRODUCT_DIRECTION.md](PRODUCT_DIRECTION.md). It is the website's strategy
entrypoint and distinguishes proposals from current delivery evidence.
Use the existing Brand guidelines for shared visual decisions. Resolve conflicts
explicitly; a design refresh does not itself approve new product availability,
customer claims, a GTM-only pivot or an Intelligence-led company story.

## Delivery

Before merging a change to the site, gate its exact head with `pnpm verify`, the deploy's own pre-deploy checks; a subset has failed three deploys (2026-11-16). Instruction-only changes need diff and link checks.
Reuse valid results and finish authorized delivery once the relevant checks pass.
Honor explicit CI waivers while preserving hooks and enforced protections.
Track unrelated failures separately from the product change.
Verify the requested served page before claiming it is live.
To look at a pushed commit before it merges, run `scripts/preview.sh <full sha> <out dir> [route ...]` (for example `/ /cli/ /pricing/`).
A gate host builds it, runs `scripts/check-frame.mjs` in deploy.yml's Playwright image as the deploy does, and screenshots each route at 1440 and 390 px; `<slug>-<width>.png`, `manifest.json` and `frame/frame.json` land in the out dir, and the exit is the frame check's.
Judge a visual change from those screenshots, not from CSS arithmetic. `PREVIEW_VERIFY=1` runs `pnpm verify` in the same gate.
Styling changes run `pnpm check:drift`; when counts fall, commit, then lower `drift-baseline.json` with `pnpm exec tangle-drift check --surface website --repo-dir . --baseline drift-baseline.json --update-baseline`.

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
