#!/usr/bin/env python3
"""Generate Hanabi Finder festival guide pages from the app's event feed.

Usage (from the repo root):
    python3 scripts/build_hanabi_pages.py [--data PATH_OR_URL] [--today YYYY-MM-DD]

--data defaults to ../hanabifinder-data/events.json (the sibling data repo), falling
back to the live feed at https://relsirc.github.io/hanabifinder-data/events.json.
--today defaults to today's date in Japan; it decides which dates count as upcoming,
so re-run the script after each data publish and periodically during the season.

Writes (all generated; do not hand-edit):
    hanabi-finder/festivals/                     English hub + one page per festival
    hanabi-finder/{ja,ko,zh-hans,zh-hant}/festivals/   same, per language
    hanabi-finder/festivals/festival.css         shared styles
    hanabi-finder/assets/festivals-data.js       compact feed for the landing page's map/calendar
    sitemap-hanabi.xml                           sitemap with hreflang alternates

Stdlib only. Premium-only viewing spots are never published.
"""
import argparse
import datetime as dt
import html
import json
import os
import re
import shutil
import sys
import urllib.request
from collections import OrderedDict, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hanabi_i18n import (HTML_LANG, LANG_NAME, LANGS, OG_LOCALE, PATH_PREFIX, RAIN, REGION, REGION_ORDER,  # noqa: E402
                         SHOW_TYPE, T, fmt_date, fmt_month, fmt_short_date, ko_copula, ko_topic)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://relsirc.github.io"
APP_STORE = "https://apps.apple.com/us/app/hanabi-finder-japan-fireworks/id6792519666"
FEED_URL = SITE + "/hanabifinder-data/events.json"
JST = dt.timezone(dt.timedelta(hours=9))

esc = lambda s: html.escape(str(s), quote=True)  # noqa: E731


# ---------------------------------------------------------------- data
def load(src):
    if src.startswith("http"):
        with urllib.request.urlopen(src, timeout=30) as r:
            return json.load(r)
    with open(src, encoding="utf-8") as f:
        return json.load(f)


def series_key(event_id):
    # atami_2027_02_21 -> atami; atami_1_2026 (duplicate id for the same festival) -> atami
    key = re.sub(r"_\d{4}(_\d{2}_\d{2})?$", "", event_id)
    return re.sub(r"_\d{1,2}$", "", key)


def loc(e, field, lang):
    """Localized scalar field: ja = base field, en = <field>En, others = translations."""
    if lang == "ja":
        return e.get(field) or e.get(field + "En")
    en = e.get(field + "En")
    if lang == "en":
        return en or e.get(field)
    tr = (e.get("translations") or {}).get(lang) or {}
    return tr.get(field) or en or e.get(field)


def loc_optional(e, field, lang):
    """Like loc, but no cross-language fallback (for text we'd rather omit than mix)."""
    if lang == "ja":
        return e.get(field)
    if lang == "en":
        return e.get(field + "En")
    return ((e.get("translations") or {}).get(lang) or {}).get(field)


def spot_text(e, spot, lang):
    if lang == "ja":
        return spot.get("name"), spot.get("description")
    if lang == "en":
        return spot.get("nameEn") or spot.get("name"), spot.get("descriptionEn")
    tr = (((e.get("translations") or {}).get(lang) or {}).get("spots") or {}).get(spot.get("name")) or {}
    return tr.get("name") or spot.get("nameEn"), tr.get("description") or spot.get("descriptionEn")


def place(e, lang):
    pref, city = loc(e, "prefecture", lang), loc(e, "city", lang)
    return pref, city


def num(n):
    return f"{n:,}"


def url_for(lang, slug=None):
    base = f"/hanabi-finder/{PATH_PREFIX[lang]}festivals/"
    return base + (f"{slug}/" if slug else "")


# ---------------------------------------------------------------- text helpers
def summary_sentences(s, lang, today):
    t = T[lang]
    e = s["primary"]
    name = loc(e, "name", lang)
    pref, city = place(e, lang)
    d = s["primary_date"]
    out = []
    intro = t["sum_intro"].format(name=name, city=city, pref=pref, topic=ko_topic(name) if lang == "ko" else "")
    out.append(intro)
    out.append(when_sentence(s, lang, today))
    shells, visitors = e.get("fireworksCount") or 0, e.get("attendance") or 0
    if shells and visitors:
        out.append(t["sum_both"].format(shells=num(shells), visitors=num(visitors)))
    elif shells:
        out.append(t["sum_shells"].format(shells=num(shells)))
    elif visitors:
        out.append(t["sum_visitors"].format(visitors=num(visitors)))
    st = station_sentence(e, lang, t["sum_station"])
    if st:
        out.append(st)
    return out


def when_sentence(s, lang, today):
    t = T[lang]
    e, d = s["primary"], s["primary_date"]
    if s["estimated"]:
        text = t["sum_est"].format(year=d.year, date=fmt_date(d, lang), start=e["startTime"], end=e["endTime"])
        if s["last_held"]:
            sep = "" if lang in ("ja", "zh-Hans", "zh-Hant") else " "
            text += sep + t["sum_last"].format(date=fmt_date(s["last_held"], lang))
        return text
    if d >= today:
        return t["sum_next"].format(date=fmt_date(d, lang), start=e["startTime"], end=e["endTime"])
    return t["sum_past"].format(year=d.year, date=fmt_date(d, lang), start=e["startTime"], end=e["endTime"])


def station_sentence(e, lang, template):
    t = T[lang]
    station, line = loc(e, "nearestStation", lang), loc(e, "stationLine", lang)
    if not station:
        return None
    walk = t["sum_walk"].format(n=e["nearestStationWalkMinutes"]) if e.get("nearestStationWalkMinutes") else ""
    text = template.format(station=station, line=line or "", walk=walk, cop="")
    if lang == "ko":
        text = template.format(station=station, line=line or "", walk=walk, cop=ko_copula(station + walk))
    return re.sub(r"\s+", " ", text).replace(" .", ".")


def faq_items(s, lang, today):
    t = T[lang]
    e = s["primary"]
    name = loc(e, "name", lang)
    topic = ko_topic(name) if lang == "ko" else ""
    items = [(t["q_when"].format(name=name, year=s["primary_date"].year), when_sentence(s, lang, today))]
    items.append((t["q_rain"].format(name=name, topic=topic), t["a_rain"][e.get("cancellationPolicy") or "unknown"]))
    st = station_sentence(e, lang, t["a_station"])
    if st:
        items.append((t["q_station"].format(name=name), st))
    items.append((t["q_seat"].format(name=name), t["a_seat_yes"] if e.get("hasPaidSeating") else t["a_seat_no"]))
    return items


# ---------------------------------------------------------------- html shell
CSS = r"""
.fest-main{padding:clamp(96px,12vw,132px) 0 72px}
.fest-shell{width:min(var(--max),calc(100% - 40px));margin:0 auto}
.crumbs{display:flex;flex-wrap:wrap;gap:8px;font-size:13px;color:var(--muted);margin:0 0 22px;padding:0;list-style:none}
.crumbs li+li::before{content:"›";margin-right:8px;opacity:.6}
.crumbs a{color:var(--muted)}.crumbs a:hover{color:var(--ink)}
.fest-head h1{font-family:var(--display);font-weight:400;font-size:clamp(40px,6vw,72px);line-height:1;letter-spacing:-.02em;margin:0;color:var(--ink)}
:lang(ja) .fest-head h1,:lang(ko) .fest-head h1,:lang(zh-Hans) .fest-head h1,:lang(zh-Hant) .fest-head h1,
:lang(ja) .hub-head h1,:lang(ko) .hub-head h1,:lang(zh-Hans) .hub-head h1,:lang(zh-Hant) .hub-head h1,
:lang(ja) .fest-section h2,:lang(ko) .fest-section h2,:lang(zh-Hans) .fest-section h2,:lang(zh-Hant) .fest-section h2{font-family:var(--sans);font-weight:700;letter-spacing:-.01em}
.fest-sub{margin:12px 0 0;color:var(--muted);font-size:18px}
.fest-summary{max-width:760px;margin:28px 0 0;font-size:clamp(17px,1.6vw,19px);line-height:1.7;color:var(--ink)}
.notice{display:flex;gap:12px;align-items:flex-start;margin:24px 0 0;padding:14px 18px;border-radius:14px;border:1px solid color-mix(in srgb,#f5b74a 45%,transparent);background:color-mix(in srgb,#f5b74a 12%,transparent);color:var(--ink);font-size:15px;line-height:1.55;max-width:760px}
.notice::before{content:"!";flex:none;display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:#f5b74a;color:#1a1300;font-weight:800;font-size:13px}
.fest-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:28px;margin-top:40px;align-items:start}
.facts{margin:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;background:var(--line);border:1px solid var(--line);border-radius:20px;overflow:hidden}
.facts div{background:var(--paper);padding:16px 18px}
.facts dt{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:0 0 6px}
:lang(ja) .facts dt,:lang(ko) .facts dt,:lang(zh-Hans) .facts dt,:lang(zh-Hant) .facts dt{letter-spacing:.02em;text-transform:none}
.facts dd{margin:0;font-size:16px;line-height:1.45;color:var(--ink);font-weight:600}
.facts dd small{display:block;font-weight:400;color:var(--muted);font-size:13.5px;margin-top:2px}
.facts .wide{grid-column:1/-1}
.facts a{color:var(--accent)}
.side-card{border:1px solid var(--line);border-radius:20px;padding:22px;background:var(--panel)}
.side-card h2{font-size:18px;margin:0 0 12px;color:var(--ink);font-family:var(--sans);font-weight:700}
.side-card p{margin:0 0 16px;color:var(--muted);font-size:15px;line-height:1.6}
.dates{list-style:none;margin:0;padding:0;display:grid;gap:6px;max-height:340px;overflow:auto}
.dates li{display:flex;justify-content:space-between;gap:12px;font-size:14.5px;color:var(--ink);padding:6px 0;border-bottom:1px solid var(--line)}
.dates li.past{color:var(--muted)}
.tag{display:inline-block;font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:color-mix(in srgb,#f5b74a 18%,transparent);color:#f5b74a;white-space:nowrap}
.fest-section{margin-top:56px;max-width:860px}
.fest-section h2{font-family:var(--display);font-weight:400;font-size:clamp(28px,3.4vw,40px);line-height:1.05;margin:0 0 20px;color:var(--ink)}
.spots{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
.spot{border:1px solid var(--line);border-radius:18px;padding:18px;background:var(--panel)}
.spot h3{margin:0 0 6px;font-size:17px;color:var(--ink)}
.spot p{margin:0;color:var(--muted);font-size:14.5px;line-height:1.6}
.spot .meta{margin-top:10px;font-size:13px;color:var(--accent)}
.premium{margin:14px 0 0;font-size:14.5px;color:var(--muted)}
.prose p{color:var(--muted);font-size:16.5px;line-height:1.7;margin:0 0 14px}
.faq-list{display:grid;gap:10px}
.faq-item{border:1px solid var(--line);border-radius:16px;background:var(--panel);padding:0 20px}
.faq-item summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;gap:14px;align-items:center;padding:18px 0;font-size:17px;font-weight:600;color:var(--ink)}
.faq-item summary::-webkit-details-marker{display:none}
.faq-item summary::after{content:"+";flex:none;font-size:22px;font-weight:400;color:var(--accent);transition:transform .25s}
.faq-item[open] summary::after{transform:rotate(45deg)}
.faq-item summary:focus-visible{outline:2px solid var(--accent);outline-offset:4px;border-radius:6px}
.faq-item p{margin:0 0 18px;color:var(--muted);font-size:16px;line-height:1.65}
.cta-band{margin-top:64px;border-radius:24px;padding:clamp(24px,4vw,40px);border:1px solid var(--line);background:linear-gradient(135deg,color-mix(in srgb,var(--accent) 22%,transparent),transparent 70%),var(--panel);display:flex;gap:24px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.cta-band h2{margin:0 0 8px;font-size:24px;color:var(--ink);font-family:var(--sans);font-weight:700}
.cta-band p{margin:0;max-width:620px;color:var(--muted);line-height:1.6}
.related{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
.fest-link{display:block;border:1px solid var(--line);border-radius:16px;padding:14px 16px;background:var(--panel);color:var(--ink);transition:border-color .2s,transform .2s}
.fest-link:hover{border-color:var(--accent);transform:translateY(-2px);color:var(--ink)}
.fest-link strong{display:block;font-size:15.5px;line-height:1.35}
.fest-link span{display:block;margin-top:4px;font-size:13px;color:var(--muted)}
.fine{margin-top:40px;font-size:13.5px;color:var(--muted);line-height:1.6;max-width:760px}
.lang-switch{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 26px}
.lang-switch a{font-size:13px;padding:5px 11px;border-radius:999px;border:1px solid var(--line);color:var(--muted)}
.lang-switch a[aria-current]{border-color:var(--accent);color:var(--ink)}
.hub-head h1{font-family:var(--display);font-weight:400;font-size:clamp(44px,7vw,86px);line-height:.98;letter-spacing:-.02em;margin:0;color:var(--ink)}
.hub-intro{max-width:780px;margin:24px 0 0;font-size:18px;line-height:1.7;color:var(--muted)}
.month h3,.region h3{margin:34px 0 14px;font-size:15px;letter-spacing:.08em;text-transform:uppercase;color:var(--accent)}
:lang(ja) .month h3,:lang(ko) .month h3,:lang(zh-Hans) .month h3,:lang(zh-Hant) .month h3,:lang(ja) .region h3,:lang(ko) .region h3,:lang(zh-Hans) .region h3,:lang(zh-Hant) .region h3{letter-spacing:.02em;text-transform:none}
@media (max-width:860px){.fest-grid{grid-template-columns:1fr}.facts{grid-template-columns:1fr}}
"""


def head(lang, title, desc, canonical, alternates, jsonld, og_image):
    alt_links = "".join(
        f'<link rel="alternate" hreflang="{HTML_LANG[l]}" href="{SITE}{u}">' for l, u in alternates.items()
    ) + f'<link rel="alternate" hreflang="x-default" href="{SITE}{alternates["en"]}">'
    return (
        f'<!doctype html><html lang="{HTML_LANG[lang]}"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        f"<title>{esc(title)}</title>"
        f'<meta name="description" content="{esc(desc)}">'
        f'<link rel="canonical" href="{SITE}{canonical}">{alt_links}'
        '<meta name="robots" content="max-image-preview:large, max-snippet:-1">'
        f'<meta property="og:type" content="article"><meta property="og:site_name" content="Hanabi Finder">'
        f'<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}">'
        f'<meta property="og:url" content="{SITE}{canonical}"><meta property="og:image" content="{og_image}">'
        f'<meta property="og:locale" content="{OG_LOCALE[lang]}">'
        '<meta name="twitter:card" content="summary_large_image">'
        '<meta name="apple-itunes-app" content="app-id=6792519666">'
        '<meta name="theme-color" content="#110f25">'
        '<link rel="icon" type="image/png" href="/apps/assets/hanabi-finder-icon.png">'
        '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
        '<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">'
        '<link rel="stylesheet" href="/apps/assets/site.css"><link rel="stylesheet" href="/hanabi-finder/festivals/festival.css">'
        f'<script type="application/ld+json">{json.dumps(jsonld, ensure_ascii=False, separators=(",", ":"))}</script>'
        f'<script src="/assets/appstore-ct.js" data-page="guide-{lang.lower()}" defer></script>'
        "</head>"
    )


def header(lang):
    t = T[lang]
    return (
        '<body class="hanabi"><a class="skip-link" href="#main">Skip to content</a>'
        '<header class="site-header"><nav class="nav shell">'
        '<a class="wordmark" href="/hanabi-finder/"><img src="/apps/assets/hanabi-finder-icon.png" alt="">Hanabi Finder</a>'
        '<button class="nav-menu" aria-expanded="false" aria-controls="nav-links">Menu</button>'
        '<div class="nav-links" id="nav-links">'
        f'<a href="/hanabi-finder/">{esc(t["nav_overview"])}</a>'
        f'<a href="{url_for(lang)}" aria-current="page">{esc(t["nav_festivals"])}</a>'
        f'<a href="/hanabi-finder/support/">{esc(t["nav_support"])}</a>'
        f'<a href="/apps/">{esc(t["nav_apps"])}</a>'
        "</div></nav></header>"
    )


def footer():
    return (
        '<footer class="site-footer"><div class="footer-grid shell"><span>Hanabi Finder</span><small>Japan fireworks, mapped.</small>'
        '<div class="footer-links"><a href="/hanabi-finder/support/">Support</a><a href="/hanabi-finder/privacy/">Privacy</a>'
        '<a href="/apps/">All apps</a></div></div></footer><script src="/apps/assets/site.js"></script></body></html>'
    )


def lang_switch(lang, alternates):
    cur = ' aria-current="true"'
    links = "".join(
        '<a href="%s" hreflang="%s" lang="%s"%s>%s</a>' % (u, HTML_LANG[l], HTML_LANG[l], cur if l == lang else "", LANG_NAME[l])
        for l, u in alternates.items()
    )
    return f'<nav class="lang-switch" aria-label="Language">{links}</nav>'


def fest_card(s, lang, today):
    e = s["primary"]
    name = loc(e, "name", lang)
    pref, city = place(e, lang)
    d = s["next_date"] or s["primary_date"]
    extra = ""
    if s["next_date"] and len(s["upcoming"]) > 1:
        extra = " · " + T[lang]["more_dates"].format(n=len(s["upcoming"]) - 1)
    if s["estimated"]:
        tag = f' <span class="tag">{esc(T[lang]["estimated"])}</span>'
    elif not s["verified"]:
        tag = f' <span class="tag">{esc(T[lang]["unconfirmed"])}</span>'
    else:
        tag = ""
    where = f"{city}, {pref}" if lang == "en" else (f"{pref} {city}" if lang == "ko" else f"{pref}{city}")
    return (
        f'<a class="fest-link" href="{url_for(lang, s["slug"])}"><strong>{esc(name)}{tag}</strong>'
        f'<span>{esc(fmt_short_date(d, lang))} · {esc(where)}{esc(extra)}</span></a>'
    )


# ---------------------------------------------------------------- festival page
def event_jsonld(e, d, lang, page_url):
    pref, city = place(e, lang)
    name = loc(e, "name", lang)
    free_spots = [sp for sp in e.get("viewingSpots", []) if not sp.get("isPremiumOnly")]
    venue = spot_text(e, free_spots[0], lang)[0] if free_spots else city
    ev = {
        "@type": "Event",
        "name": name,
        "startDate": f"{d.isoformat()}T{e['startTime']}:00+09:00",
        "endDate": f"{d.isoformat()}T{e['endTime']}:00+09:00",
        "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
        "eventStatus": "https://schema.org/EventScheduled",
        "location": {
            "@type": "Place",
            "name": venue,
            "address": {"@type": "PostalAddress", "addressLocality": city, "addressRegion": pref, "addressCountry": "JP"},
            "geo": {"@type": "GeoCoordinates", "latitude": e["latitude"], "longitude": e["longitude"]},
        },
        "description": " ".join(x for x in [loc(e, "tips", lang)] if x),
        "url": page_url,
        "inLanguage": HTML_LANG[lang],
    }
    if e.get("officialWebsite"):
        ev["sameAs"] = e["officialWebsite"]
    return ev


def festival_page(s, lang, today, by_region, updated):
    t = T[lang]
    e = s["primary"]
    name = loc(e, "name", lang)
    pref, city = place(e, lang)
    d = s["primary_date"]
    alternates = OrderedDict((l, url_for(l, s["slug"])) for l in LANGS)
    page_url = SITE + url_for(lang, s["slug"])

    summary = summary_sentences(s, lang, today)
    joiner = "" if lang in ("ja", "zh-Hans", "zh-Hant") else " "
    desc = joiner.join(summary)
    if len(desc) > 158:
        desc = desc[:155].rstrip() + "…"
    title = t["title"].format(name=name, year=d.year)
    faqs = faq_items(s, lang, today)

    graph = [
        {"@type": "WebPage", "@id": page_url + "#webpage", "url": page_url, "name": title, "inLanguage": HTML_LANG[lang],
         "dateModified": updated, "isPartOf": {"@id": SITE + "/#website"}},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Hanabi Finder", "item": SITE + "/hanabi-finder/"},
            {"@type": "ListItem", "position": 2, "name": t["crumb_fest"], "item": SITE + url_for(lang)},
            {"@type": "ListItem", "position": 3, "name": name, "item": page_url}]},
        {"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]},
    ]
    if s["verified"]:
        # Event markup only for confirmed, verified dates: upcoming ones, else the last held edition.
        firm = [x for x in s["events"] if x[0].get("dataVerified") and x[0].get("dateStatus") != "estimated"]
        dates = [x for x in firm if x[1] >= today] or firm[-1:]
        for ev_e, ev_d in dates[:30]:
            graph.append(event_jsonld(ev_e, ev_d, lang, page_url))
    jsonld = {"@context": "https://schema.org", "@graph": graph}

    # facts
    facts = []
    facts.append((t["date"], fmt_date(d, lang), t["estimated"] if s["estimated"] else None, ""))
    facts.append((t["time"], f"{e['startTime']}–{e['endTime']} JST", None, ""))
    if e.get("fireworksCount"):
        facts.append((t["shells"], t["shells_fmt"].format(n=num(e["fireworksCount"])), None, ""))
    if e.get("attendance"):
        facts.append((t["visitors"], t["visitors_fmt"].format(n=num(e["attendance"])), None, ""))
    station = loc(e, "nearestStation", lang)
    if station:
        sub = loc(e, "stationLine", lang) or ""
        if e.get("nearestStationWalkMinutes"):
            sub += (" · " if sub else "") + t["walk_fmt"].format(n=e["nearestStationWalkMinutes"])
        facts.append((t["station"], station, sub, ""))
    facts.append((t["rain"], RAIN[e.get("cancellationPolicy") or "unknown"][lang], None, ""))
    facts.append((t["crowd"], t["crowd_fmt"].format(n=e.get("crowdLevel", 3)), None, ""))
    seat = t["seating_yes"] if e.get("hasPaidSeating") else t["no"]
    seat_html = esc(seat)
    if e.get("hasPaidSeating") and e.get("paidSeatingUrl"):
        seat_html += f' · <a href="{esc(e["paidSeatingUrl"])}" rel="noopener" target="_blank">{esc(t["seating_link"])} ↗</a>'
    facts.append((t["seating"], None, None, seat_html))
    facts.append((t["stalls"], t["yes"] if e.get("hasFoodVendors") else t["no"], None, ""))
    types = [SHOW_TYPE[x][lang] for x in e.get("fireworksTypes", []) if x in SHOW_TYPE]
    if types:
        facts.append((t["types"], " · ".join(types), None, ""))
    facts_html = ""
    for label, value, sub, raw in facts:
        body = raw or esc(value)
        if sub:
            body += f"<small>{esc(sub)}</small>"
        facts_html += f"<div><dt>{esc(label)}</dt><dd>{body}</dd></div>"
    map_url = f"https://www.google.com/maps/search/?api=1&query={e['latitude']},{e['longitude']}"
    loc_html = f'{esc(pref)}{" " if lang in ("en", "ko") else ""}{esc(city)} · <a href="{map_url}" rel="noopener" target="_blank">{esc(t["open_map"])} ↗</a>'
    if lang == "en":
        loc_html = f'{esc(city)}, {esc(pref)} · <a href="{map_url}" rel="noopener" target="_blank">{esc(t["open_map"])} ↗</a>'
    facts_html += f'<div class="wide"><dt>{esc(t["location"])}</dt><dd>{loc_html}</dd></div>'
    if e.get("officialWebsite"):
        facts_html += (f'<div class="wide"><dt>{esc(t["official"])}</dt><dd><a href="{esc(e["officialWebsite"])}" rel="noopener" target="_blank">'
                       f'{esc(re.sub(r"^https?://", "", e["officialWebsite"]).rstrip("/"))} ↗</a></dd></div>')

    # side: dates (multi) or app card
    side = ""
    if len(s["events"]) > 1:
        lis = ""
        for ev_e, ev_d in s["events"]:
            cls = ' class="past"' if ev_d < today else ""
            if ev_e.get("dateStatus") == "estimated":
                tag = f' <span class="tag">{esc(t["estimated"])}</span>'
            else:
                tag = "" if ev_e.get("dataVerified") else f' <span class="tag">{esc(t["unconfirmed"])}</span>'
            lis += f"<li{cls}><span>{esc(fmt_date(ev_d, lang))}{tag}</span><span>{esc(ev_e['startTime'])}</span></li>"
        side += f'<div class="side-card"><h2>{esc(t["dates_h"])}</h2><ul class="dates">{lis}</ul></div>'
    gap = ' style="margin-top:16px"' if side else ""
    side += (f'<div class="side-card"{gap}><h2>{esc(t["cta_h"])}</h2><p>{esc(t["cta_p"])}</p>'
             f'<a class="button primary" href="{APP_STORE}">{esc(t["cta_btn"])} ↗</a></div>')

    # spots
    free = [sp for sp in e.get("viewingSpots", []) if not sp.get("isPremiumOnly")]
    premium_n = sum(1 for sp in e.get("viewingSpots", []) if sp.get("isPremiumOnly"))
    spots_html = ""
    for sp in free:
        sn, sd = spot_text(e, sp, lang)
        meta = []
        if sp.get("walkMinutesFromStation"):
            meta.append(t["walk_fmt"].format(n=sp["walkMinutesFromStation"]))
        if sp.get("crowdLevel"):
            meta.append(f'{t["crowd"]} {t["crowd_fmt"].format(n=sp["crowdLevel"])}')
        desc_html = "<p>%s</p>" % esc(sd) if sd else ""
        meta_html = '<div class="meta">%s</div>' % esc(" · ".join(meta)) if meta else ""
        spots_html += f'<article class="spot"><h3>{esc(sn)}</h3>{desc_html}{meta_html}</article>'
    premium_html = ""
    if premium_n:
        premium_html = f'<p class="premium">🔒 {esc(t["premium_more_1"] if premium_n == 1 else t["premium_more"].format(n=premium_n))}</p>'

    tips = loc_optional(e, "tips", lang) or (loc(e, "tips", lang) if lang in ("en", "ja") else None)
    crowd_tip = loc_optional(e, "crowdAvoidanceTip", lang)
    tips_html = ""
    if tips:
        tips_html += f'<section class="fest-section prose"><h2>{esc(t["tips_h"])}</h2><p>{esc(tips)}</p></section>'
    if crowd_tip:
        tips_html += f'<section class="fest-section prose"><h2>{esc(t["crowd_tip_h"])}</h2><p>{esc(crowd_tip)}</p></section>'

    faq_html = "".join(
        f'<details class="faq-item"{" open" if i == 0 else ""}><summary>{esc(q)}</summary><p>{esc(a)}</p></details>'
        for i, (q, a) in enumerate(faqs)
    )

    related = [x for x in by_region[e["region"]] if x["slug"] != s["slug"]]
    related.sort(key=lambda x: (x["next_date"] is None, x["next_date"] or x["primary_date"]))
    related_html = "".join(fest_card(x, lang, today) for x in related[:6])

    sub = ""
    if lang != "ja":
        sub = f'<p class="fest-sub" lang="ja">{esc(e["name"])}</p>'
    notice = ""
    if s["estimated"]:
        notice += f'<p class="notice">{esc(t["notice_est"].format(year=d.year))}</p>'
    if not s["verified"]:
        notice += f'<p class="notice">{esc(t["unverified"])}</p>'

    body = (
        header(lang)
        + '<main id="main" class="fest-main"><div class="fest-shell">'
        + f'<ol class="crumbs"><li><a href="/hanabi-finder/">Hanabi Finder</a></li><li><a href="{url_for(lang)}">{esc(t["crumb_fest"])}</a></li><li aria-current="page">{esc(name)}</li></ol>'
        + lang_switch(lang, alternates)
        + f'<header class="fest-head"><h1>{esc(name)}</h1>{sub}</header>'
        + f'<p class="fest-summary">{esc(joiner.join(summary))}</p>{notice}'
        + f'<div class="fest-grid"><dl class="facts">{facts_html}</dl><aside>{side}</aside></div>'
        + (f'<section class="fest-section"><h2>{esc(t["spots_h"])}</h2><div class="spots">{spots_html}</div>{premium_html}</section>' if spots_html else "")
        + tips_html
        + f'<section class="fest-section" id="faq"><h2>{esc(t["faq_h"].format(name=name))}</h2><div class="faq-list">{faq_html}</div></section>'
        + (f'<section class="fest-section" style="max-width:none"><h2>{esc(t["related_h"].format(region=REGION[e["region"]][lang]))}</h2><div class="related">{related_html}</div></section>' if related_html else "")
        + f'<p class="fine">{esc(t["disclaimer"])} {esc(t["updated"].format(date=updated))}</p>'
        + "</div></main>"
        + footer()
    )
    return head(lang, title, desc, url_for(lang, s["slug"]), alternates, jsonld,
                SITE + "/apps/assets/hanabi-home.png") + body


# ---------------------------------------------------------------- hub page
def hub_page(series, lang, today, updated):
    t = T[lang]
    alternates = OrderedDict((l, url_for(l)) for l in LANGS)
    page_url = SITE + url_for(lang)
    n = len(series)
    upcoming = sorted([s for s in series if s["next_date"]], key=lambda s: s["next_date"])
    past = [s for s in series if not s["next_date"]]
    three = [s for s in series if s["primary"].get("isThreeBigFestivals")]

    months = OrderedDict()
    for s in upcoming:
        months.setdefault((s["next_date"].year, s["next_date"].month), []).append(s)
    up_html = "".join(
        f'<div class="month"><h3>{esc(fmt_month(y, m, lang))}</h3><div class="related">{"".join(fest_card(s, lang, today) for s in items)}</div></div>'
        for (y, m), items in months.items()
    )
    regions = OrderedDict((r, []) for r in REGION_ORDER)
    for s in sorted(past, key=lambda s: s["primary_date"]):
        regions[s["primary"]["region"]].append(s)
    past_html = "".join(
        f'<div class="region"><h3>{esc(REGION[r][lang])}</h3><div class="related">{"".join(fest_card(s, lang, today) for s in items)}</div></div>'
        for r, items in regions.items() if items
    )
    three_html = "".join(fest_card(s, lang, today) for s in three)

    item_list = {"@type": "ItemList", "name": t["hub_h1"], "numberOfItems": n, "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "url": SITE + url_for(lang, s["slug"]), "name": loc(s["primary"], "name", lang)}
        for i, s in enumerate(upcoming + past)]}
    jsonld = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "@id": page_url + "#webpage", "url": page_url, "name": t["hub_title"],
         "inLanguage": HTML_LANG[lang], "dateModified": updated, "about": {"@id": SITE + "/hanabi-finder/#app"}},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Hanabi Finder", "item": SITE + "/hanabi-finder/"},
            {"@type": "ListItem", "position": 2, "name": t["crumb_fest"], "item": page_url}]},
        item_list]}

    body = (
        header(lang)
        + '<main id="main" class="fest-main"><div class="fest-shell">'
        + f'<ol class="crumbs"><li><a href="/hanabi-finder/">Hanabi Finder</a></li><li aria-current="page">{esc(t["crumb_fest"])}</li></ol>'
        + lang_switch(lang, alternates)
        + f'<header class="hub-head"><p class="kicker">{esc(t["hub_kicker"])}</p><h1>{esc(t["hub_h1"])}</h1></header>'
        + f'<p class="hub-intro">{esc(t["hub_intro"].format(n=n))}</p>'
        + (f'<section class="fest-section" style="max-width:none"><h2>{esc(t["three_h"])}</h2><div class="related">{three_html}</div></section>' if three_html else "")
        + (f'<section class="fest-section" style="max-width:none"><h2>{esc(t["upcoming_h"])}</h2>{up_html}</section>' if up_html else "")
        + (f'<section class="fest-section" style="max-width:none"><h2>{esc(t["past_h"])}</h2>{past_html}</section>' if past_html else "")
        + f'<div class="cta-band"><div><h2>{esc(t["cta_h"])}</h2><p>{esc(t["cta_p"])}</p></div><a class="button primary" href="{APP_STORE}">{esc(t["cta_btn"])} ↗</a></div>'
        + f'<p class="fine">{esc(t["disclaimer"])} {esc(t["updated"].format(date=updated))}</p>'
        + "</div></main>"
        + footer()
    )
    return head(lang, t["hub_title"], t["hub_desc"].format(n=n), url_for(lang), alternates, jsonld,
                SITE + "/apps/assets/hanabi-home.png") + body


# ---------------------------------------------------------------- main
def build_series(events, today):
    groups = defaultdict(list)
    for e in events:
        groups[series_key(e["id"])].append((e, dt.date.fromisoformat(e["date"])))
    series = []
    for key, evs in groups.items():
        evs.sort(key=lambda x: x[1])
        upcoming = [x for x in evs if x[1] >= today]
        primary, pdate = upcoming[0] if upcoming else evs[-1]
        confirmed = [x for x in evs if x[0].get("dateStatus") != "estimated"]
        series.append({
            "slug": key.replace("_", "-"),
            "events": evs,
            "upcoming": upcoming,
            "primary": primary,
            "primary_date": pdate,
            "next_date": upcoming[0][1] if upcoming else None,
            # Confirmed facts come from the latest non-estimated edition; an estimated
            # next-year clone doesn't make a verified festival "unverified".
            "verified": bool((confirmed[-1][0] if confirmed else primary).get("dataVerified")),
            "estimated": primary.get("dateStatus") == "estimated",
            "last_held": max((x[1] for x in confirmed if x[1] < today), default=None),
        })
    slugs = [s["slug"] for s in series]
    assert len(slugs) == len(set(slugs)), "duplicate slugs"
    return series


def landing_data(series, updated):
    """Compact per-date list for the landing page's WebGL map and calendar (hanabi-finder/index.html)."""
    rows = []
    for s in series:
        for e, d in s["events"]:
            if e.get("latitude") is None or e.get("longitude") is None:
                continue
            rows.append({
                "id": e["id"], "slug": s["slug"],
                "name": e.get("nameEn") or e["name"], "ja": e["name"],
                "pref": e.get("prefectureEn"), "city": e.get("cityEn"), "region": e["region"],
                "date": d.isoformat(), "start": e.get("startTime"),
                "shells": e.get("fireworksCount") or 0, "crowd": e.get("attendance") or 0,
                "lat": round(e["latitude"], 4), "lng": round(e["longitude"], 4),
                "station": e.get("nearestStationEn"),
                "verified": bool(e.get("dataVerified")), "estimated": e.get("dateStatus") == "estimated",
            })
    rows.sort(key=lambda r: (r["date"], r["id"]))
    return ("// Generated by scripts/build_hanabi_pages.py from the Hanabi Finder feed; do not hand-edit.\n"
            f"// Feed updated {updated}.\n"
            "window.HANABI=" + json.dumps(rows, ensure_ascii=False, separators=(",", ":")) + ";\n")


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)


def main():
    ap = argparse.ArgumentParser()
    default_local = os.path.join(os.path.dirname(ROOT), "hanabifinder-data", "events.json")
    ap.add_argument("--data", default=default_local if os.path.exists(default_local) else FEED_URL)
    ap.add_argument("--today", default=dt.datetime.now(JST).date().isoformat())
    args = ap.parse_args()

    feed = load(args.data)
    today = dt.date.fromisoformat(args.today)
    updated = (feed.get("updatedAt") or args.today)[:10]
    series = build_series(feed["events"], today)
    by_region = defaultdict(list)
    for s in series:
        by_region[s["primary"]["region"]].append(s)

    out_dirs = [os.path.join(ROOT, "hanabi-finder", PATH_PREFIX[l], "festivals") for l in LANGS]
    for d in out_dirs:
        if os.path.isdir(d):
            shutil.rmtree(d)
    write(os.path.join(ROOT, "hanabi-finder", "festivals", "festival.css"), CSS.strip() + "\n")
    write(os.path.join(ROOT, "hanabi-finder", "assets", "festivals-data.js"), landing_data(series, updated))

    pages = 0
    for lang in LANGS:
        write(os.path.join(ROOT, "hanabi-finder", PATH_PREFIX[lang], "festivals", "index.html"), hub_page(series, lang, today, updated))
        pages += 1
        for s in series:
            write(os.path.join(ROOT, "hanabi-finder", PATH_PREFIX[lang], "festivals", s["slug"], "index.html"),
                  festival_page(s, lang, today, by_region, updated))
            pages += 1

    # sitemap with hreflang alternates
    urls = [None] + [s["slug"] for s in series]
    sm = ['<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for slug in urls:
        alts = "".join(f'<xhtml:link rel="alternate" hreflang="{HTML_LANG[l]}" href="{SITE}{url_for(l, slug)}"/>' for l in LANGS)
        alts += f'<xhtml:link rel="alternate" hreflang="x-default" href="{SITE}{url_for("en", slug)}"/>'
        for l in LANGS:
            sm.append(f"<url><loc>{SITE}{url_for(l, slug)}</loc><lastmod>{updated}</lastmod>{alts}</url>")
    sm.append("</urlset>")
    write(os.path.join(ROOT, "sitemap-hanabi.xml"), "\n".join(sm) + "\n")

    n_up = sum(1 for s in series if s["next_date"])
    n_unv = sum(1 for s in series if not s["verified"])
    print(f"{len(series)} festivals ({n_up} with upcoming dates, {n_unv} unverified) x {len(LANGS)} languages = {pages} pages")


if __name__ == "__main__":
    main()
