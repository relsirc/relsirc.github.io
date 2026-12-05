# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

`relsirc.github.io` — GitHub Pages site (repo name form triggers Pages auto-publish). No build tooling, no package manager, no test suite. A root `.nojekyll` file turns Jekyll off, so files are served as-is (needed because `samples/relay/` contains Next.js `_next/` and `__next.*` files, which Jekyll would drop). Nothing in the repo uses front matter or Liquid; `_config.yml` is now inert.

## Commands

No package manager, lint, test suite or CI. The one build step is `python3 scripts/build_hanabi_pages.py` (stdlib only), which regenerates the Hanabi festival guide pages; run it after the Hanabi data feed changes. Changes go live by committing to `main`; GitHub Pages serves the files as-is (Jekyll is off via `.nojekyll`). To preview HTML/Markdown changes, open the file directly in a browser or use a static file server (e.g. `python3 -m http.server`).

## Files

- `index.html` — main consulting site ("Glacier" design: light icy palette, Instrument Serif + Geist). Self-contained HTML/CSS/JS; contact form posts to Web3Forms. Its "Sample client site" section (`#showcase`) links to `samples/relay/`.
- `samples/relay/` — **generated** static export of the private `relsirc/pitch-site` repo (Next.js SaaS landing template, fictional "Relay" brand). Don't hand-edit. To rebuild, in a copy of that repo: add `output: "export"`, `basePath: "/samples/relay"`, `trailingSlash: true`, `images: { unoptimized: true }` to `next.config.ts`; set `cacheComponents: false` and remove `partialPrefetching` (incompatible with export); prefix `/avatars/`, `/logos/`, `/images/` paths in `src/config/site.ts` with `/samples/relay`; set `meta.url` to `https://relsirc.github.io/samples/relay`; run `npx next build`; copy `out/` here.
- `_config.yml` — leftover Jekyll theme config; ignored because of `.nojekyll`.
- `hanabi-finder/index.html` — Hanabi Finder landing page. Self-contained HTML/CSS/JS (does not use `/apps/assets/site.css`), with two three.js scenes (jsDelivr importmap, three@0.170.0): a WebGL night map of Japan (coastline fetched at runtime from the `world-atlas` + `topojson-client` npm packages on jsDelivr, one light pillar per festival, month scrubber) for the hero and season section, then a scroll-pinned firework-shell story whose particles morph into the six features. Only one scene renders at a time; the shell scene is created lazily. Both fall back to CSS when WebGL is missing or reduced motion is set. It reads `hanabi-finder/assets/festivals-data.js` (`window.HANABI`), which is **generated** by the build script below. The hand-written copy ("98 shows", "91 festival guides") is not data-driven.
- `hanabi-finder/festivals/`, `hanabi-finder/{ja,ko,zh-hans,zh-hant}/festivals/`, `hanabi-finder/assets/festivals-data.js`, `sitemap-hanabi.xml` — **generated** festival guide pages (one per festival × 5 languages, plus a hub per language) built from the Hanabi Finder event feed. Don't hand-edit; change `scripts/build_hanabi_pages.py` (templates) or `scripts/hanabi_i18n.py` (UI strings) and re-run `python3 scripts/build_hanabi_pages.py` from the repo root. It reads `../hanabifinder-data/events.json` (or the live feed if that's missing), deletes and rewrites those folders, and decides "upcoming vs past" from today's date in JST, so re-run after every data publish and periodically during the season. Premium-only viewing spots are deliberately never published; last-train times are omitted (many feed values are placeholder `24:00`); unverified events get a visible notice and no Event schema.
- `orati/index.html` + `orati/stage.js`, `train-nap/index.html` + `train-nap/stage.js` — app landing pages ("Spotlight Stage" and "Night Line+" designs; prototypes in `redesign/`). Self-contained HTML/CSS; the three.js scene lives in `stage.js`, loaded as a module after `window` load + idle (jsDelivr importmap, three@0.170.0). A head script sets `gl`/`no-gl`/`rm`/`immersive`; the CSS fallback shows when WebGL is missing, reduced motion is set, or the scene isn't ready within 15 s. Keep the SEO head, JSON-LD graph and visible FAQ in sync (FAQPage text must match the `#faq` details).
- `llms.txt` — plain-text site summary for AI answer engines; keep in sync when adding pages.
- `assets/appstore-ct.js` — adds App Store Connect campaign params (`pt`, `ct=<page>-<source>`, `mt=8`) to App Store app links, with the source taken from `utm_source`/referrer and kept for the session (google, chatgpt, perplexity, direct…). Loaded with `data-page` on `index.html` (home), the three app landing pages, and every festival guide (`guide-<lang>`, via `head()` in the build script). `PROVIDER_TOKEN` is the account's ASC provider token (382118). Results: ASC → Analytics → Acquisition → Campaigns.
- `assets/hero3d.js` — lazy-loaded three.js (jsDelivr importmap in `index.html`) WebGL hero; decorative, desktop-only.
- `README.md` — GitHub Pages default boilerplate (editor/Jekyll/theme instructions), not project-specific documentation.
- `config.json` — standalone settings blob (chat/call flags, work hours); not consumed by any code in this repo.
- `pets.json` — standalone data file (array of pet entries: image_url, title, content_url, date_added); not referenced by any HTML in this repo.
- `test1.html` — scratch/test page with sample button and form markup, plus an embedded `<div id="json">` containing an unrelated product-variant JSON blob (apparent copy-paste scratch data, not wired to any script).

Note: `config.json`, `pets.json`, and `test1.html` are disconnected from each other — nothing in the repo loads or links them together. Treat each as independent scratch content unless a task says otherwise.
