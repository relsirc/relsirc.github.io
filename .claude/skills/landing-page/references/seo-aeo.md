# SEO and AEO

Classic search ranks pages; answer engines (ChatGPT, Perplexity, Copilot, Gemini, Google AI Overviews/AI Mode) quote them. The same page has to serve both: clear structure for crawlers, and short, self-contained answers an engine can lift.

## Head checklist (in this order)

```html
<!doctype html>
<html lang="en" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>ORATI — Speech Rehearsal Timer for iPhone &amp; Apple Watch</title>   <!-- width ≤60 (CJK counts 2), keyword first, brand last -->
<meta name="description" content="…">                                   <!-- ≤160 Latin / ≈120 full-width CJK; says what + who + why -->
<link rel="canonical" href="https://relsirc.github.io/orati/">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<meta name="author" content="Crisler Chee">
<meta name="apple-itunes-app" content="app-id=6805661407">               <!-- Smart App Banner -->
<meta property="og:type" content="website"> og:site_name, og:locale, og:url, og:title, og:description
<meta property="og:image" content="…/share-1200x630.png"> + og:image:width=1200, og:image:height=630, og:image:alt
<meta name="twitter:card" content="summary_large_image"> + twitter:title/description/image
<link rel="icon" …> <meta name="theme-color" content="…">
<script type="application/ld+json">{ "@context": "https://schema.org", "@graph": [ … ] }</script>
<script src="/assets/appstore-ct.js" data-page="orati" defer></script>
```

- **Title:** search phrase first ("Speech Rehearsal Timer"), then platform, then brand. The OG title can be more emotional ("Rehearse on time, privately").
- **Multilingual:** each language gets its own URL, `lang`, canonical, `og:locale`, and reciprocal `hreflang` links including `x-default`. The `/ja/` homepage, the `/<page>/ja/` app pages and the Hanabi guides in en/ja/ko/zh-Hans/zh-Hant follow this. EN/JA page pairs also carry the inline `/* Language:` head snippet (copy it from `index.html` unchanged): Japanese-first browsers go EN → JA, an explicit EN/日本語 switch click is remembered and wins, crawlers and English browsers on a JA URL are never redirected, so both URLs stay indexable.
- **Share image:** 1200×630 landscape. Don't reuse a portrait screenshot (see mistakes #8).

## JSON-LD graph for an app page

One `@graph` with linked `@id`s (see `orati/index.html` line 16):

- `MobileApplication`:
  - `name`, `alternateName` (App Store title variants), `description`
  - `url`, `downloadUrl`/`installUrl` (App Store), `sameAs`
  - `image`, `screenshot[]`
  - `operatingSystem`, `applicationCategory`, `availableOnDevice`
  - `featureList[]`
  - `offers` (price 0 + what Pro costs/does)
  - `author`/`publisher` → `https://relsirc.github.io/#person`
  - `keywords`, including Japanese terms
- `WebPage`: `about` / `mainEntity` → the app, `breadcrumb`, `isPartOf` → `#website`, `inLanguage`.
- `BreadcrumbList`: Apps → app.
- `FAQPage`: the same questions and answers as the visible FAQ.
- Event pages (Hanabi guides): `Event` only for confirmed, verified editions. Estimated or unverified dates get a visible notice and no Event schema, so we never assert a date we don't know.

Never mark up things that aren't on the page: ratings, review counts, prices that aren't true.

**FAQ rich results:** Google stopped showing FAQ rich results on 7 May 2026. Keep FAQPage markup anyway. It's still valid, Google still reads it to understand the page, and AI retrieval systems parse it. The visible FAQ is what answer engines quote, so write it well.

## Copy that answer engines quote

- **Answer first.** The first sentence of each section answers its question in plain words ("ORATI is a speech rehearsal timer that turns your script into timed blocks…"). Engines lift lead sentences nearly verbatim.
- **Visible FAQ** (6–8 questions) before the final CTA, as `<details><summary>`. Pick the questions people actually ask an assistant: price, privacy, device support, how it differs, offline use, languages.
- **Specific nouns over slogans.** Name the platform, the use case, the places (Sumida River, Omagari), the numbers (shell counts, dates).
- **Privacy answers must match the privacy policy** word for word in substance.

## Site-level files

- `sitemap.xml` (+ `sitemap-hanabi.xml` for generated pages), listed in `robots.txt`; `lastmod` follows real data changes.
- `robots.txt` already allows every crawler (`User-agent: *` / `Allow: /`) and lists both sitemaps. Keep it that way. Blocking AI search crawlers (`OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot`) removes us from their answers.
- `llms.txt`: plain-text summary of the site with one line per page. It's cheap to keep, but there's no evidence that engines use it, so don't spend effort here instead of on the page itself. Update it when pages change, since `CLAUDE.md` asks for that.
- **Google Search Console** is verified (`googlef17851f35887ea61.html` at the root) and both sitemaps are submitted. Use its Performance report for search queries and clicks. AI Overviews and AI Mode are counted inside web search, not separately.

## Long-tail pages from data

The Hanabi guides are the model:
- One page per entity × language: 91 festivals × 5 languages = 460 pages.
- Built by a stdlib Python script from a data feed.
- Each page has a hub link, FAQ, hreflang alternates, and a sitemap entry.
- Rules:
  - The generator deletes and rewrites its output folders, so nobody hand-edits them.
  - "Upcoming vs past" depends on today's date in JST, so re-run after each data publish and during the season.
  - Never publish what the product sells as premium (premium-only viewing spots).
  - Omit fields the feed fills with placeholders (last-train `24:00`).
