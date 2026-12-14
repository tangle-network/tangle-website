# Home hero start button: before and after

These are screenshots of branch `growth-entry/hero-signup` at commit `e194953dd0578e6ce850301ea726ec677e1398ea`, taken 2026-12-14 at about 06:20 UTC.

- **Before:** the live https://tangle.tools home page.
- **After:** that commit built with `pnpm build` and served with `astro preview`.
- **Browser:** Playwright 1.66.0, Chromium headless shell. The viewports were 1440x900 and 390x844, at device scale 1.
- **Fonts:** the capture box had no system fonts, so text that is not a web font renders in Liberation or DejaVu.

| File | What it shows |
|---|---|
| `before-home-1440.png` | Live home page, first screen, 1440 wide. The hero has no button, and the header button reads "Open the console". |
| `before-home-390.png` | Live home page, first screen, 390 wide. |
| `after-home-1440.png` | Built home page, first screen, 1440 wide. The hero shows "Start a sandbox" with the price line under it, and the header button reads "Sign in". |
| `after-home-390.png` | Built home page, first screen, 390 wide. |
| `after-home-full-1440.png` | Built home page, full length, 1440 wide. |
| `after-home-full-390.png` | Built home page, full length, 390 wide. |
| `after-hero-start-landing-1440.png` | The page you reach after clicking "Start a sandbox" at 1440: "Create your Tangle account" with the Sign Up tab selected. |
| `after-hero-start-landing-390.png` | The same landing page at 390. |
| `after-mobile-menu-open-390.png` | At 390 the header button is inside the menu, so the menu is shown open here with "Sign in" at the bottom. |
| `after-sign-in-landing-1440.png` | The page you reach after clicking the header "Sign in" at 1440: "Sign in to Tangle" with the Sign In tab selected. |
| `after-sign-in-landing-390.png` | The same landing page at 390, reached from the menu's "Sign in". |

## Where the clicks went (main-frame navigations, the same at both widths)

These are the URLs from the 1440 run, with the query strings shortened. `+s` is the number of seconds after the click.

"Start a sandbox":

1. +0.00 s, 200: `sandbox.tangle.tools/login?mode=signup&returnTo=/dashboard/new`
2. +0.88 s, 302: `sandbox.tangle.tools/auth/login?redirect_to=…/dashboard/new&mode=signup`
3. +1.25 s, 302: `id.tangle.tools/cross-site/authorize?app=sandbox&…&mode=signup`. The state returns the visitor to `sandbox.tangle.tools/dashboard/new`.
4. +1.37 s, 200: `id.tangle.tools/login?mode=signup&callbackUrl=…`. The heading reads "Create your Tangle account".

Header "Sign in":

1. +0.00 s, 200: `sandbox.tangle.tools/login?mode=login&returnTo=/dashboard`
2. +0.89 s, 302: `sandbox.tangle.tools/auth/login?redirect_to=…/dashboard`
3. +1.19 s, 302: `id.tangle.tools/cross-site/authorize?app=sandbox&…`. The state returns the visitor to `sandbox.tangle.tools/dashboard`.
4. +2.05 s, 200: `id.tangle.tools/login?callbackUrl=…`. The heading reads "Sign in to Tangle".
