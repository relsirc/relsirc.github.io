# Mistakes we made, and the rule that prevents each

Every item happened in this repo between Sep and Dec 2026. Each has the symptom, the cause, and the rule to follow. Add new ones at the bottom of the right section when they happen.

## Process

1. **Assumed a folder that didn't exist.** We looked for a Hanabi Finder folder that wasn't there; the data lives in a separate repo (`../hanabifinder-data`). The user had to correct us.
   → Rule: `ls` the repo and its siblings before naming paths. Ask only if it's still unclear.

2. **Showed subagent prototypes with visual bugs.** Bloom overexposure, slow catch-up on scroll, cropped framing, blank hero on load, hero overlap, CTA clutter, a 3D phone covering text on mobile. All of these came back from agents and had to be sent back.
   → Rule: review every prototype yourself at 1440×900 and 375×812 (screenshots plus console) before the user sees it.

3. **Didn't report mobile performance with the options.** The user had to ask "how is the performance in mobile" before deciding.
   → Rule: every option comes with its mobile plan: DPR cap, particle or instance counts, what's dropped on phones, fallback.

4. **Subagents left mess behind.** An open `file://` tab, a temporary `launch.json` entry.
   → Rule: after agents finish, close their tabs and remove temporary config before reporting.

5. **Shared checkout, other sessions' work in the tree.** `apps/index.html`, `apps/assets/feed.js` and a `CLAUDE.md` line from another session were uncommitted while we committed ours.
   → Rule: stage by path, never `git add -A`. Split shared files so only your hunk is staged. Tell the user what was left out and whose it is.

6. **Claimed done without checking live.** Pages deploy 1–2 min after push.
   → Rule: poll the live asset (`curl` loop in the background) until it serves the new content, then open it in the browser.

## SEO / AEO

7. **Title and description too long** (76 and 205 characters). As of Dec 2026, most English festival guide titles are 91–108 characters ("…Date, Time, Access & Viewing Spots | Hanabi Finder"), and most app page descriptions are 161–163.
   → Rule: measure display width, where CJK characters count 2. Titles ≤ 60. Descriptions ≤ 160 on Latin pages, ≈ 240 (120 full-width characters) on Japanese, Korean and Chinese pages. Put the search phrase first, so a cut loses the brand, not the point. `check_page.py` warns over the limit and fails far over it.

8. **Share image in the wrong shape.** ORATI, Train Nap, Hanabi Finder and all 460 festival guides use a ~415×900 portrait screenshot as `og:image` with `twitter:card=summary_large_image`. Link previews crop it badly. Only the homepage has a proper 1200×630 card.
   → Rule: make a 1200×630 landscape share card per page (title + key visual), and set `og:image:width/height` and `og:image:alt`. For generated pages, have the generator use one card per hub, or render a card per page.

9. **Hand-typed counts drift from data.** "98 shows" and "91 festival guides" are hard-coded while the feed changes.
   → Rule: compute counts from the data file or the build script, or have the build script check them.

10. **The same rule implemented twice gave different answers.** The landing page's "biggest shells" table showed the 2026 season while the guides used 2027, because estimated and unverified editions were filtered differently.
    → Rule: one source of truth for data rules. Generate the data with the rule already applied, or copy the exact rule and note where it lives.

11. **FAQ schema must match the visible FAQ.** It drifted during edits once.
    → Rule: FAQPage text is copied from the `#faq` `<details>`, and `check_page.py` compares them.

## Campaign tracking

12. **App Store links shipped with no campaign tokens.** For weeks App Store Connect could only say "Web Referrer", so SEO and AEO couldn't be told apart.
    → Rule: every page with App Store links loads `assets/appstore-ct.js` with a `data-page` from day one. New pages too: the apps hub redesign shipped without it (and without `og:image`) and was tagged afterwards.

12b. **Missed a page when adding tagging.** The Japanese homepage `ja/index.html` was left untagged because the search for App Store links listed folders by hand and skipped `ja/`.
    → Rule: find pages with `grep -rl 'apps.apple.com' --include='*.html' . | grep -v -e samples/ -e redesign/ -e worktrees/`, then run `check_page.py` on every hit. Don't trust a hand-picked list of folders.

13. **Expecting the Smart App Banner to be tracked.** Banner taps can't carry `ct`.
    → Rule: keep the banner (it converts), and read its downloads as Web Referrer in ASC.

## 3D / WebGL

14. **White blowouts.** Phone screens and the open firework shell went pure white under bloom.
    → Rule: keep screen textures below the bloom threshold (`toneMapped:false`, colour multiplier < 1). Cap particle colour and core brightness. Check the brightest moment, not just the first frame.

15. **Object missing or lagging at some scroll positions.** At low fps a `dt` cap of 0.05 made the damped value crawl, so Train Nap's phone was missing at scrollY 2400.
    → Rule: damping `s += (target - s) * (1 - exp(-dt * 6))` with `dt = min(dt, 0.1)`, and snap close when the jump is huge (`|target - s| > 1`).

16. **Blank hero while shaders compile.**
    → Rule: the CSS hero is visible until `gl-ready`. Render the first frame right after boot, `compileAsync` for the second scene, and load the scene after `load` + idle.

17. **Mobile framing broken.** The map was missing from the mobile hero, cards covered shapes, the HUD legend overlapped the month list, the phone covered text.
    → Rule: set a separate camera and layout for portrait phones. Hide non-essential HUD at ≤767px. Put text in panels over the scene, with the scene pushed to the top or bottom on phones.

18. **Two scenes rendering at once.**
    → Rule: one scene renders at a time, the second is created lazily, and loops stop when off-screen or the tab is hidden.

19. **CDN data dependency.** The coastline is fetched from jsDelivr at runtime.
    → Rule: if a fetch fails, degrade (lights without the coastline), don't break. Wrap boot in try/catch and call the fail hook.

## Mobile layout

20. **Horizontal overflow on phones** (scroll width 480 and 453 at a 375 viewport).
    → Rule: `html{overflow-x:clip}`. Don't use `overflow:hidden` on html, which breaks sticky. Check `document.documentElement.scrollWidth <= innerWidth`.

## Local tooling

21. **Preview server can't start.** `PermissionError` at `os.getcwd()`: macOS privacy blocks the app-launched Python from reading `~/Documents`. A `cwd` field didn't help ("cwd must be a relative path"), and adding another `launch.json` config with `--directory` also failed (Dec 5).
    → Rule: don't retry `preview_start`. Either run `python3 -m http.server <port>` from Bash with `run_in_background` and use a url-form launch config, or copy the site to the scratchpad and serve it from there. Use a port that no other session uses (8765 is often taken).

22. **Measurements froze.** A hidden browser pane pauses `requestAnimationFrame`, so scroll animations never ran and scripts timed out.
    → Rule: show the pane before timing anything, and don't judge scroll motion from a hidden pane.

23. **Smooth scroll inflated measured lag.**
    → Rule: in tests set `document.documentElement.style.scrollBehavior = 'auto'` before scripted scrolling.
