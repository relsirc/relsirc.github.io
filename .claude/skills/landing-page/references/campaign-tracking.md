# Campaign tracking (which page and which source drives downloads)

## What App Store Connect can and can't see

App Analytics → Acquisition → **Sources** puts each first-time download in one of these buckets: App Store Search, App Store Browse, App Referrer (tap inside another app, such as the ChatGPT app or Instagram), Web Referrer (tap on a web page in Safari, shown by domain), or Unavailable.

That's not enough on its own. A visitor who searched Google and one who was sent by ChatGPT both reach our site first, so both show as Web Referrer `relsirc.github.io`. Only the site knows where the visitor came from, so the site has to put it in the link.

## Campaign links

App Store URLs accept `pt` (provider token), `ct` (campaign, ≤ 40 characters) and `mt=8`. App Store Connect → Analytics → Acquisition → **Campaigns** then reports per `ct`: product page views (impressions), first-time downloads, conversion rate, proceeds, sessions and retention.

- Our provider token is **382118**. It identifies the developer account and isn't secret; it's part of every campaign link ASC generates.
- To get a token for another account: ASC → Apps → any app → Analytics → Acquisition → Campaigns → Generate Campaign Link, then read the `pt=` value.

## `assets/appstore-ct.js`

A small classic script, already in the repo, that rewrites every App Store app link on the page to add `pt`, `ct=<page>-<source>` and `mt=8`.

- **page** comes from the script tag: `<script src="/assets/appstore-ct.js" data-page="orati" defer></script>`.
- **source** comes from `?utm_source=` if present (ChatGPT adds `utm_source=chatgpt.com` to the links it gives), otherwise from `document.referrer`, and is mapped to a short name:
  - AEO: `chatgpt`, `perplexity`, `copilot`, `gemini`, `claude`, `youcom`, `phind`, `deepseek`
  - SEO: `google`, `bing`, `ddg`, `yahoo`, `naver`, `baidu`, `yandex`, `ecosia`
  - social: `x`, `facebook`, `instagram`, `threads`, `reddit`, `linkedin`, `youtube`, `line`
  - no referrer: `direct`; same site: kept from the session; anything else: `ref-<site>`
- The source is kept in `sessionStorage` for the visit, so someone who lands on the hub from Google and taps the button on a guide page still counts as `google`.
- It skips non-app links (developer pages) and sends nothing anywhere.

### `data-page` slugs in use

| Page | `data-page` |
|---|---|
| `index.html` (homepage) | `home` |
| `orati/index.html` | `orati` |
| `train-nap/index.html` | `trainnap` |
| `hanabi-finder/index.html` | `hanabi` |
| Hanabi festival guides | `guide-<lang>` (`guide-en`, `guide-ja`, `guide-ko`, `guide-zh-hans`, `guide-zh-hant`), set in `head()` of `scripts/build_hanabi_pages.py` |
| `ja/index.html` (Japanese homepage) | `home-ja` |
| `apps/index.html` (apps hub) | `apps` |
| Japanese app pages `<page>/ja/index.html` | EN slug + `-ja` (`apps-ja`, `orati-ja`, `trainnap-ja`, `hanabi-ja`, `first-voice-ja`) |

For a new page, pick a short lowercase slug. Keep `page + "-" + source` within 40 characters; the script truncates anything longer.

### Adding it to a new page

1. Add the script tag before `</head>`.
2. If the page is generated, add it to the generator's head template and rebuild.
3. Keep App Store links as plain `<a href="https://apps.apple.com/...">`. The script handles query strings, and links added later get tagged on `pointerdown`.

## Reading the results

- The first data shows up about 24–48 hours after traffic arrives.
- ASC hides campaigns below Apple's privacy threshold, and only users who share analytics with developers are counted, so small campaigns may stay blank for a while.
- **SEO vs AEO:** compare campaigns ending in `-google`/`-bing`/… with those ending in `-chatgpt`/`-perplexity`/…
- **Which page converts:** compare by the prefix (`orati-*` vs `guide-ja-*`).
- **Top of funnel:** visits by source come from site analytics (none installed yet) and Google Search Console (queries and clicks).

## What can't be tracked

- **Google AI Overviews and AI Mode** send `google.com` as the referrer, so they count as `google`. No site can separate them.
- **Smart App Banner** taps (the `apple-itunes-app` meta) can't carry `ct`. They show as Web Referrer.
- **In-app browsers** (ChatGPT app, Instagram) often strip the referrer, so those visits show as `direct` unless the link had `utm_source`.

## Optional next steps

- **Custom product pages:** one App Store page per channel, linked with `?ppid=<id>`. ASC reports each separately, and each can have its own screenshots.
- **Privacy-friendly site analytics** (Plausible, GoatCounter, Cloudflare Web Analytics) for visits per source and App Store button clicks.
- **QR code for desktop visitors:** desktop users can't install an iPhone app from their laptop. A QR code next to the badge, pointing at the tagged App Store link with `ct=<page>-qr`, turns that dead end into a download.
