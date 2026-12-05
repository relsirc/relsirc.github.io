---
name: landing-page
description: Build, redesign or improve a landing page or marketing site (app landing pages, product pages, homepages, festival/guide pages, apps hubs) the way this repo does it — SEO + AEO built in, App Store campaign tracking, fast and engaging on mobile, and ambitious-but-safe 3D when asked. Use this whenever the user asks to create, redesign, "make cooler", "be ambitious", add 3D/WebGL/animations to, improve SEO/AEO of, or add download tracking to any web page or landing site, even if they don't say "landing page". Also use before committing or pushing landing-page work, because it holds the checklist of mistakes we already made.
---

# Landing page

How we build landing pages here, written from the ORATI, Train Nap, Hanabi Finder, apps hub and Glacier homepage work (Sep–Dec 2026). The good patterns are what shipped and what the user approved. The mistakes are real ones we made and had to fix, so read `references/mistakes.md` before you start, not after.

The user's standing taste, from many sessions: **"be ambitious, give me options"**, then pick or mix one, then "commit page only", then push. They test on their own iPhone and will ask how it runs on mobile before choosing. Plan for all of that up front.

## What "done" means

A page is done when all of these hold:

1. **Searchable and quotable.** Keyword-led title and h1, full meta/OG/Twitter, a JSON-LD `@graph`, and a visible FAQ that matches its FAQPage markup word for word. It's also listed in the sitemap and in `llms.txt`. Copy answers the obvious question in the first sentence of each section. See `references/seo-aeo.md`.
2. **Trackable.** Every App Store link carries campaign tokens through `assets/appstore-ct.js` with the right `data-page`, so App Store Connect shows downloads per page and per source (google, chatgpt, perplexity…). See `references/campaign-tracking.md`.
3. **Fast and good on a phone.** No sideways scroll at 375px. The text-first content paints before any 3D. Taps respond at once. The page works with no WebGL, with reduced motion, and if the 3D never loads. See `references/mobile-ux.md`.
4. **Memorable.** If the page has 3D, it tells the product's story, not decoration: real data, the real app screen, a real interaction. It's tuned so it never blows out, crops, or covers text on mobile. See `references/3d-webgl.md`.
5. **Verified.** Checked in the browser at 1440×900 and 375×812 with no console errors, and `scripts/check_page.py` passes. After push, the live URL serves the new version. See `references/verification.md`.

## Workflow

### 1. Brief (before writing code)

Get or infer these. Don't interrogate the user; read the existing page, the app's App Store listing and screenshots, and the repo first.

- **Product and the one action:** almost always "download on the App Store". For the homepage it's "contact".
- **Audience and their search words**, in every language we serve. For Japan-facing apps, include Japanese terms (e.g. スピーチ タイマー). Hanabi has 5 languages.
- **The product's signature visual:** the ORATI ring timeline, Train Nap's Dynamic Island wake alert, Hanabi's map of real festivals. The hero and 3D come from this.
- **Real assets available:** screenshots, icon, data feeds. Never invent features, ratings, review counts or download numbers.
- **Where data lives** if the page shows data. Check sibling repos before assuming paths: the Hanabi page reads a generated file from `../hanabifinder-data`, not a folder we guessed.

### 2. Options as prototypes ("be ambitious")

Build **three genuinely different directions** as standalone files. Different metaphors, not three colour swaps. Put them in `redesign/<page>/option-a-<name>.html` etc., with a `redesign/<page>/index.html` picker. `redesign/` stays untracked.

For each option, give the user:
- the concept in one line;
- the signature moment (what they'll remember);
- **how it runs on mobile** (DPR cap, particle count, what's dropped on phones, fallback). The user asks this before choosing, so answer it unasked.

Then give your recommendation, including a mix ("A's opener + B's feature story" is what they picked for Hanabi). If you use subagents to build options in parallel, review every prototype yourself in the browser at both sizes before showing it. Agent prototypes came back with bloom blowouts, cropped framing and phones covering text every time.

Wait for the user to look ("Let me look first") and pick.

### 3. Build the real page

- Start from the chosen prototype, but **carry over the existing page's SEO head, JSON-LD and FAQ**. Don't regenerate them from scratch and lose keyword work.
- Keep pages self-contained (inline CSS, small inline JS, 3D in a separate module like `orati/stage.js`) unless the repo already shares assets.
- Wire in `assets/appstore-ct.js` with a `data-page` slug, and the `apple-itunes-app` Smart App Banner meta.
- If the page shows numbers that come from data ("98 shows", "91 guides", "biggest shells"), compute them from the data file or the build script. Hand-typed counts drift from the data.
- Update `CLAUDE.md` and `llms.txt` for the new or changed page.

### 4. Verify

Follow `references/verification.md`. In short:
- Run `python3 .claude/skills/landing-page/scripts/check_page.py <page.html>` and fix every FAIL. When a change touches many pages (tagging, head template), run it on every page from `grep -rl 'apps.apple.com' --include='*.html' . | grep -v -e samples/ -e redesign/ -e worktrees/`, not a hand-picked list.
- Check the browser at desktop and mobile, the console, horizontal overflow, and the `no-gl` / reduced-motion fallbacks.
- Ask the user to try it on their iPhone before calling it shipped. We can't test real devices.

### 5. Commit and push (only when asked)

- Stage **only this task's files by path**. Never `git add -A` / `git add .`. This checkout is shared with other sessions: their half-done files (e.g. another redesign, another line in CLAUDE.md) sit in the same working tree. If a shared file has someone else's hunk, stage just yours (build the blob from `HEAD` plus your change, or use `git apply --cached`).
- `redesign/` prototypes and `.claude/` local config (`launch.json`, `worktrees/`) stay uncommitted unless the user says otherwise. The exception is `.claude/skills/`, which is meant to be committed.
- Commit and push are separate approvals. After pushing, poll the live URL until the new file is served, then check it in the browser. Don't claim "live" from the push alone.

## Defaults worth keeping

| Topic | Default | Why |
|---|---|---|
| Hosting | Static files, no build, GitHub Pages with `.nojekyll` | Nothing to break. The only build step is a generator for data pages. |
| Fonts | Google Fonts with `preconnect` + `display=swap`, a display serif (Instrument Serif) + a clean sans (Inter/Geist) | Looks premium, no invisible-text flash. |
| 3D | three.js pinned (`three@0.170.0`) via jsDelivr importmap, loaded after `load` + idle | Never competes with first paint. A pinned version never shifts under us. |
| HTML classes | Head script sets `js gl/no-gl rm immersive` on `<html>` | CSS picks the right layout before any JS runs. |
| Fallback timer | 15 s: if the scene isn't ready, switch to `no-gl` | Slow networks get the CSS version, not a blank hero. |
| DPR | ≤1.5 desktop, ≤1.25 mobile | The biggest single GPU saving on phones. |
| Overflow | `html{overflow-x:clip}` | Stops sideways scroll and keeps `position:sticky` working, which `hidden` breaks. |
| CTA | Same App Store button in nav, hero and the final section | One action, always reachable. |
| Data pages | Generated by a stdlib Python script, never hand-edited | 460 Hanabi guides stay correct by re-running one command. |

## Reference files

Read the one you need when you reach that step:

- `references/mistakes.md`: every mistake so far and the rule that prevents it. **Read first.**
- `references/seo-aeo.md`: head template, JSON-LD graph, FAQ sync, `llms.txt`, sitemaps, hreflang, generated long-tail pages, robots for AI crawlers.
- `references/campaign-tracking.md`: App Store campaign links, `appstore-ct.js`, `data-page` naming, reading results in ASC, what can't be tracked.
- `references/mobile-ux.md`: engagement patterns that work now, mobile layout rules, performance budget, CSS-first motion.
- `references/3d-webgl.md`: what "ambitious" means, scene architecture, loading, budgets, tuning pitfalls (bloom, damping, framing), fallbacks.
- `references/verification.md`: local preview (macOS blocks the app's server from reading Documents), browser checks, the checker script, live check after push.
- `scripts/check_page.py`: static checks for one or more HTML files (stdlib Python).
