# Quickstart restored in the hall beat (lead-2328-entry-quickstart)

- `/?example=sandboxes%2Ffix-and-commit#quickstart-title` lands on the quickstart with
  "Fix a test, then commit" open; the beat is `SandboxQuickstart` again, so `#quickstart-title`
  and the `?example=` handling are back on the home page.
- quickstart-1440.png / quickstart-390.png: the landing at 1440x900 and 390x844.
- quickstart-scroll-1440.webm / quickstart-scroll-390.webm: a full-page scroll; every shot
  (wide, one, rooms, room, desk, hall, three, ledger, pair, hallin, plans, close) still arrives.
- Captured on the branch build (local chromium against `pnpm build` output, 2026-12-14 ~23:55Z).
  The only refused request was id.tangle.tools/journey.js with NotSameSite, an artefact of the
  localhost origin; no image, font or stylesheet was refused.
