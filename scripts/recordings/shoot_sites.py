"""Screenshot each agent-built HTML file headless, offline (all network requests blocked), at 1440 and 390."""
import glob, os, sys
from playwright.sync_api import sync_playwright

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
shells = sorted(glob.glob(os.path.expanduser(
    '~/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-mac-arm64/chrome-headless-shell')),
    key=lambda p: int(p.split('chromium_headless_shell-')[1].split('/')[0]))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=shells[-1], headless=True)
    for name in ('dusk', 'press', 'pulse'):
        html = open(os.path.join(src, name + '.html'), encoding='utf-8').read()
        for w, h in ((1440, 900), (390, 844)):
            ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if w == 390 else 1)
            page = ctx.new_page()
            blocked = []
            page.route('**/*', lambda r: (blocked.append(r.request.url), r.abort()) if not r.request.url.startswith('about:') else r.continue_())
            page.set_content(html, wait_until='load')
            page.wait_for_timeout(600)
            page.screenshot(path=os.path.join(out, f'{name}-{w}.png'))
            page.screenshot(path=os.path.join(out, f'{name}-{w}-full.png'), full_page=True)
            sw = page.evaluate('document.documentElement.scrollWidth')
            print(name, w, 'scrollWidth', sw, 'blocked', blocked[:3])
            ctx.close()
    b.close()
