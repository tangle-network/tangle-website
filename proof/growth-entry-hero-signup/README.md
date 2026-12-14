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

## Videos

These were recorded the same way on 2026-12-14 at about 06:30 UTC. Each is VP9 WebM at 25 fps and full viewport size, made with Playwright `recordVideo`.

Each video does the following:

1. Opens the built home page and holds on the first screen for about 1 s.
2. Clicks "Start a sandbox" and waits for "Create your Tangle account" with the Sign Up tab selected, then holds about 2 s.
3. Returns to the home page and clicks the header "Sign in". At 390 the menu is opened first.
4. Waits for "Sign in to Tangle" and holds about 2 s.

| File | Size | Length | Main moments (seconds into the video) |
|---|---|---|---|
| `hero-click-through-1440.webm` | 1440x900 | 13.92 s | 2.6 click "Start a sandbox"; 4.9 Sign Up page; 7.1 back home; 9.3 click "Sign in"; 11.8 Sign In page |
| `hero-click-through-390.webm` | 390x844 | 13.32 s | 2.2 click "Start a sandbox"; 4.2 Sign Up page; 6.4 back home; 8.5 menu open; 9.4 click "Sign in"; 11.2 Sign In page |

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
