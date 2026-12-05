#!/usr/bin/env python3
"""Static checks for a landing page (stdlib only).

Usage: python3 check_page.py page.html [more.html ...]

Prints PASS / WARN / FAIL lines per page and exits 1 if any FAIL.
Checks SEO head, Open Graph image shape, JSON-LD, FAQ schema vs visible
FAQ, App Store campaign tagging, basic a11y/markup, and llms.txt/sitemap
listing. Written from mistakes made in this repo; see
references/mistakes.md.
"""
import difflib
import json
import os
import re
import struct
import sys
import unicodedata
from html.parser import HTMLParser

SITE = "https://relsirc.github.io"
# Lengths are in display width: full-width (CJK) characters count 2, others 1.
# Google cuts by pixel width: ~60 for titles; descriptions ~160 for Latin pages,
# while Japanese snippets show ~120 full-width characters (240). Over the soft
# limit is a warning; far over is a failure (we once shipped 205).
TITLE_MAX = 60
DESC_SOFT, DESC_HARD = 160, 170
CJK_DESC_SOFT, CJK_DESC_HARD = 240, 320
CJK_LANGS = ("ja", "ko", "zh")


def width(s):
    return sum(2 if unicodedata.east_asian_width(c) in "WF" else 1 for c in s)


def norm(s):
    return re.sub(r"\s+", " ", s or "").strip()


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.lang = None
        self.title = ""
        self.meta = {}
        self.links = {}
        self.ldjson = []
        self.scripts = []
        self.store_links = []
        self.h1 = 0
        self.img_no_alt = 0
        self.ids = {}
        self.details = []  # [summary, body]
        self._stack = []
        self._in_title = self._in_ld = self._in_summary = False
        self._ld_buf = ""
        self._details_depth = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids[a["id"]] = self.ids.get(a["id"], 0) + 1
        if tag == "html":
            self.lang = a.get("lang")
        elif tag == "title":
            self._in_title = True
        elif tag == "meta":
            key = a.get("name") or a.get("property")
            if key:
                self.meta.setdefault(key.lower(), a.get("content", ""))
        elif tag == "link" and a.get("rel"):
            self.links.setdefault(a["rel"].lower(), a.get("href", ""))
        elif tag == "script":
            if a.get("type") == "application/ld+json":
                self._in_ld, self._ld_buf = True, ""
            if a.get("src"):
                self.scripts.append(a)
        elif tag == "a" and "apps.apple.com" in (a.get("href") or "") and "/app/" in a.get("href", ""):
            self.store_links.append(a["href"])
        elif tag == "h1":
            self.h1 += 1
        elif tag == "img" and not a.get("alt") and a.get("alt") != "":
            if "alt" not in a:
                self.img_no_alt += 1
        elif tag == "details":
            self._details_depth += 1
            if self._details_depth == 1:
                self.details.append(["", ""])
        elif tag == "summary" and self._details_depth:
            self._in_summary = True

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False
        elif tag == "script" and self._in_ld:
            self._in_ld = False
            self.ldjson.append(self._ld_buf)
        elif tag == "summary":
            self._in_summary = False
        elif tag == "details" and self._details_depth:
            self._details_depth -= 1

    def handle_data(self, data):
        if self._in_title:
            self.title += data
        elif self._in_ld:
            self._ld_buf += data
        elif self._details_depth and self.details:
            self.details[-1][0 if self._in_summary else 1] += data


def repo_root(start):
    d = os.path.abspath(start)
    while d != os.path.dirname(d):
        if os.path.isdir(os.path.join(d, ".git")) or os.path.isfile(os.path.join(d, ".git")):
            return d
        d = os.path.dirname(d)
    return None


def image_size(path):
    try:
        with open(path, "rb") as f:
            head = f.read(32)
            if head[:8] == b"\x89PNG\r\n\x1a\n":
                return struct.unpack(">II", head[16:24])
            if head[:2] == b"\xff\xd8":
                f.seek(2)
                while True:
                    marker = f.read(2)
                    if len(marker) < 2 or marker[0] != 0xFF:
                        return None
                    if marker[1] in (0xC0, 0xC1, 0xC2):
                        f.read(3)
                        h, w = struct.unpack(">HH", f.read(4))
                        return w, h
                    seg = struct.unpack(">H", f.read(2))[0]
                    f.seek(seg - 2, 1)
    except OSError:
        return None
    return None


def walk(node):
    if isinstance(node, dict):
        yield node
        for v in node.values():
            yield from walk(v)
    elif isinstance(node, list):
        for v in node:
            yield from walk(v)


def check(path):
    out = []
    ok = lambda m: out.append(("PASS", m))
    warn = lambda m: out.append(("WARN", m))
    fail = lambda m: out.append(("FAIL", m))

    with open(path, encoding="utf-8") as f:
        html = f.read()
    p = Page()
    p.feed(html)
    root = repo_root(os.path.dirname(path)) or os.getcwd()

    # Head basics
    cjk = (p.lang or "").lower().startswith(CJK_LANGS)
    d_soft, d_hard = (CJK_DESC_SOFT, CJK_DESC_HARD) if cjk else (DESC_SOFT, DESC_HARD)
    t = norm(p.title)
    tw = width(t)
    if not t:
        fail("no <title>")
    elif tw > TITLE_MAX:
        # Over the limit only gets cut off in results; far over usually hides the brand and the point.
        (fail if tw > TITLE_MAX * 1.5 else warn)(f"title width {tw} (aim ≤{TITLE_MAX}): {t}")
    else:
        ok(f"title width {tw}")
    d = norm(p.meta.get("description"))
    dw = width(d)
    if not d:
        fail("no meta description")
    elif dw > d_hard:
        fail(f"description width {dw} (max {d_hard})")
    elif dw > d_soft:
        warn(f"description width {dw}; may be cut after ~{d_soft}")
    else:
        ok(f"description width {dw}")
    canonical = p.links.get("canonical")
    (ok if canonical else fail)("canonical link" + ("" if canonical else " missing"))
    (ok if p.lang else fail)(f"html lang={p.lang}" if p.lang else "html lang missing")
    vp = p.meta.get("viewport", "")
    (ok if "width=device-width" in vp else fail)("viewport meta" + ("" if vp else " missing"))
    if "theme-color" not in p.meta:
        warn("no theme-color")

    # Open Graph / Twitter
    missing = [k for k in ("og:title", "og:description", "og:url", "og:image", "og:type", "twitter:card") if not p.meta.get(k)]
    (fail if missing else ok)("OG/Twitter tags" + (f" missing: {', '.join(missing)}" if missing else ""))
    img = p.meta.get("og:image", "")
    if img.startswith(SITE):
        local = os.path.join(root, img[len(SITE):].lstrip("/"))
        size = image_size(local)
        if size:
            w, h = size
            if p.meta.get("twitter:card") == "summary_large_image" and (w < 1200 or h > w or abs(w / h - 1.91) > 0.15):
                fail(f"og:image is {w}x{h}; summary_large_image wants 1200x630 landscape")
            else:
                ok(f"og:image {w}x{h}")
        else:
            warn(f"couldn't read og:image size ({local})")
    if img and not p.meta.get("og:image:alt"):
        warn("no og:image:alt")

    # JSON-LD
    graph = []
    for raw in p.ldjson:
        try:
            graph.extend(walk(json.loads(raw)))
        except ValueError as e:
            fail(f"JSON-LD doesn't parse: {e}")
    types = {n.get("@type") for n in graph if isinstance(n.get("@type"), str)}
    if p.ldjson:
        ok("JSON-LD types: " + ", ".join(sorted(types)))
    else:
        fail("no JSON-LD")

    # FAQ schema vs visible FAQ
    faq_q = {}
    for n in graph:
        if n.get("@type") == "Question":
            faq_q[norm(n.get("name"))] = norm((n.get("acceptedAnswer") or {}).get("text"))
    # Only <details> whose summary is a question count as FAQ (not nav menus).
    visible = {norm(s): norm(b) for s, b in p.details if norm(s).endswith(("?", "？"))}
    visible.update({norm(s): norm(b) for s, b in p.details if norm(s) in faq_q})
    if faq_q or visible:
        only_schema = [q for q in faq_q if q not in visible]
        only_page = [q for q in visible if q not in faq_q] if faq_q else []
        if only_schema:
            fail(f"FAQPage questions not visible on page: {only_schema[:3]}")
        if only_page:
            warn(f"visible FAQ questions not in FAQPage: {only_page[:3]}")
        drift = [q for q, a in faq_q.items() if q in visible and difflib.SequenceMatcher(None, a, visible[q]).ratio() < 0.9]
        if drift:
            fail(f"FAQ answers differ from schema: {drift[:3]}")
        if faq_q and not only_schema and not drift:
            ok(f"FAQPage matches visible FAQ ({len(faq_q)} questions)")
        if visible and not faq_q:
            warn("visible <details> but no FAQPage schema")

    # App Store + campaign tagging
    if p.store_links:
        ct = [s for s in p.scripts if s.get("src", "").endswith("appstore-ct.js")]
        if not ct:
            fail(f"{len(p.store_links)} App Store links but no appstore-ct.js")
        elif not ct[0].get("data-page"):
            fail("appstore-ct.js without data-page")
        else:
            ok(f"campaign tagging data-page={ct[0]['data-page']} ({len(p.store_links)} links)")
        if "apple-itunes-app" not in p.meta:
            warn("App Store links but no apple-itunes-app Smart App Banner meta")

    # Markup
    if p.h1 != 1:
        (fail if p.h1 == 0 else warn)(f"{p.h1} <h1> elements")
    else:
        ok("one <h1>")
    if p.img_no_alt:
        fail(f"{p.img_no_alt} <img> without alt")
    dup = [i for i, c in p.ids.items() if c > 1]
    if dup:
        fail(f"duplicate ids: {dup[:5]}")

    # Listed in llms.txt and a sitemap
    if canonical and canonical.startswith(SITE):
        rel = canonical[len(SITE):] or "/"
        llms = os.path.join(root, "llms.txt")
        if os.path.exists(llms):
            txt = open(llms, encoding="utf-8").read()
            # A generated detail page is covered when its hub (a parent path) is listed.
            parents = [canonical[: i + 1] for i in range(len(SITE) + 1, len(canonical) - 1) if canonical[i] == "/"]
            if canonical in txt:
                ok("listed in llms.txt")
            elif any(par in txt for par in parents):
                ok("parent page listed in llms.txt")
            else:
                warn(f"{rel} not in llms.txt")
        maps = [os.path.join(root, f) for f in os.listdir(root) if f.startswith("sitemap") and f.endswith(".xml")]
        found = any(canonical in open(m, encoding="utf-8").read() for m in maps)
        (ok if found else warn)("in sitemap" if found else f"{rel} not in any sitemap*.xml")
    return out


def main(argv):
    if not argv:
        print(__doc__)
        return 2
    failed = False
    for path in argv:
        print(f"\n== {path}")
        for level, msg in check(path):
            failed |= level == "FAIL"
            print(f"  {level:4} {msg}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
