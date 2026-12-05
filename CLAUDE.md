# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

`relsirc.github.io` — GitHub Pages site (repo name form triggers Pages auto-publish). No build tooling, no package manager, no test suite. A root `.nojekyll` file turns Jekyll off, so files are served as-is (needed because `samples/relay/` contains Next.js `_next/` and `__next.*` files, which Jekyll would drop). Nothing in the repo uses front matter or Liquid; `_config.yml` is now inert.

## Commands

There are no build, lint, or test commands — this repo has no `package.json`, `Gemfile`, or CI config. Changes go live by committing to `main`; GitHub Pages rebuilds via Jekyll automatically. To preview HTML/Markdown changes, open the file directly in a browser or use a static file server (e.g. `python3 -m http.server`).

## Files

- `index.html` — main consulting site ("Glacier" design: light icy palette, Instrument Serif + Geist). Self-contained HTML/CSS/JS; contact form posts to Web3Forms. Its "Sample client site" section (`#showcase`) links to `samples/relay/`.
- `samples/relay/` — **generated** static export of the private `relsirc/pitch-site` repo (Next.js SaaS landing template, fictional "Relay" brand). Don't hand-edit. To rebuild, in a copy of that repo: add `output: "export"`, `basePath: "/samples/relay"`, `trailingSlash: true`, `images: { unoptimized: true }` to `next.config.ts`; set `cacheComponents: false` and remove `partialPrefetching` (incompatible with export); prefix `/avatars/`, `/logos/`, `/images/` paths in `src/config/site.ts` with `/samples/relay`; set `meta.url` to `https://relsirc.github.io/samples/relay`; run `npx next build`; copy `out/` here.
- `_config.yml` — leftover Jekyll theme config; ignored because of `.nojekyll`.
- `README.md` — GitHub Pages default boilerplate (editor/Jekyll/theme instructions), not project-specific documentation.
- `config.json` — standalone settings blob (chat/call flags, work hours); not consumed by any code in this repo.
- `pets.json` — standalone data file (array of pet entries: image_url, title, content_url, date_added); not referenced by any HTML in this repo.
- `test1.html` — scratch/test page with sample button and form markup, plus an embedded `<div id="json">` containing an unrelated product-variant JSON blob (apparent copy-paste scratch data, not wired to any script).

Note: `config.json`, `pets.json`, and `test1.html` are disconnected from each other — nothing in the repo loads or links them together. Treat each as independent scratch content unless a task says otherwise.
