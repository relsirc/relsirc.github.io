# Verification

## 1. Static checks

```bash
python3 .claude/skills/landing-page/scripts/check_page.py orati/index.html train-nap/index.html
```

It checks:
- title and description length; canonical; viewport; `lang`;
- OG/Twitter tags; `og:image` size (when the image is local);
- the JSON-LD parses; FAQPage questions match the visible `<details><summary>`;
- `apple-itunes-app` meta; App Store links have `appstore-ct.js` with `data-page`;
- one `<h1>`; images without `alt`; duplicate ids;
- the page is listed in `llms.txt` and a sitemap.

Fix every FAIL. WARNs need a reason to leave them.

## 2. Local preview

macOS privacy blocks the desktop app's launched Python from reading `~/Documents` (`PermissionError` at `os.getcwd()`). Don't retry `preview_start` with new configs. Pick one of these:

- **Serve from Bash** (worked on Dec 5): `python3 -m http.server 8770 --bind 127.0.0.1` with `run_in_background`, run from the repo root. Then add or use a url-form launch config: `{"name":"static-site-url","url":"http://localhost:8770","port":8770}`.
- **Serve a copy:** copy the site to the scratchpad and serve it from there.

Port 8765 is often held by another session. Use a free one.

## 3. Browser checks

At 1440×900 and 375×812 (`resize_window` preset `mobile`, then reset to `desktop`):

- `read_console_messages` with `onlyErrors`: should be empty.
- Overflow: `document.documentElement.scrollWidth <= innerWidth`.
- Scroll the story with `document.documentElement.style.scrollBehavior='auto'` and check each beat with a screenshot. Show the pane first; a hidden pane pauses rAF.
- Fallbacks:
  - remove `gl`/`immersive` and add `no-gl` on `<html>`, then reload the layout;
  - emulate reduced motion if possible, or add `rm`.
- Campaign links:
  ```js
  [...document.querySelectorAll('a[href*="apps.apple.com"]')].map(a=>a.href)
  ```
  Open the page with `?utm_source=chatgpt.com` and expect `ct=<page>-chatgpt`.
- Interactions: the toy works by mouse, touch emulation and keyboard.

If the browser can't run at all, test logic in Node with stubs (that's how `appstore-ct.js` was verified), and say plainly that the browser check didn't happen.

## 4. Real device

Ask the user to open the page on their iPhone. Smoothness, heat and bloom on a real GPU can't be checked from here. They will tell you ("Smooth, keep going").

## 5. After push

GitHub Pages takes about 1–2 minutes. Poll in the background:

```bash
for i in $(seq 1 40); do curl -fsS "https://relsirc.github.io/<path>?n=$i" | grep -q '<marker>' && { echo live; exit 0; }; sleep 10; done; exit 1
```

Then open the live URL in the browser and repeat the campaign-link check.
