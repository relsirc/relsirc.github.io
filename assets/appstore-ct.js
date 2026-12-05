/*
 * App Store campaign tagging.
 *
 * Adds App Store Connect campaign parameters (pt, ct, mt) to every App Store
 * app link on the page, so App Store Connect → Analytics → Acquisition →
 * Campaigns shows product page views and downloads per page and per traffic
 * source.
 *
 *   ct = <page>-<source>   e.g. orati-google, guide-ja-chatgpt, home-direct
 *
 * <page> comes from the data-page attribute on this script tag.
 * <source> comes from ?utm_source= or document.referrer, and is kept for the
 * browser session (sessionStorage), so a visitor who lands from Google on the
 * hub and then opens a festival page is still counted as "google".
 *
 * Nothing is sent anywhere; the script only rewrites link URLs.
 * Does nothing until PROVIDER_TOKEN is set.
 */
(function () {
  "use strict";

  // App Store Connect provider token (the pt= value of a generated campaign link).
  var PROVIDER_TOKEN = "382118";

  if (!PROVIDER_TOKEN) return;

  var script = document.currentScript;
  var page = (script && script.getAttribute("data-page")) || "site";
  var SITE_HOST = "relsirc.github.io";
  var STORE_KEY = "asc-src";

  // Order matters: more specific hosts first (gemini.google.com before google.*).
  var SOURCES = [
    [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/, "chatgpt"],
    [/(^|\.)perplexity\.ai$/, "perplexity"],
    [/^copilot\.microsoft\.com$|(^|\.)copilot\.com$/, "copilot"],
    [/^gemini\.google\.com$|^bard\.google\.com$/, "gemini"],
    [/(^|\.)claude\.ai$/, "claude"],
    [/(^|\.)you\.com$/, "youcom"],
    [/(^|\.)phind\.com$/, "phind"],
    [/(^|\.)deepseek\.com$/, "deepseek"],
    [/(^|\.)google\.[a-z.]+$/, "google"],
    [/(^|\.)bing\.com$/, "bing"],
    [/(^|\.)duckduckgo\.com$/, "ddg"],
    [/(^|\.)yahoo\.(co\.jp|com)$|search\.yahoo\./, "yahoo"],
    [/(^|\.)naver\.com$/, "naver"],
    [/(^|\.)baidu\.com$/, "baidu"],
    [/(^|\.)yandex\.[a-z]+$/, "yandex"],
    [/(^|\.)ecosia\.org$/, "ecosia"],
    [/^t\.co$|(^|\.)x\.com$|(^|\.)twitter\.com$/, "x"],
    [/(^|\.)facebook\.com$|^fb\.me$/, "facebook"],
    [/(^|\.)instagram\.com$/, "instagram"],
    [/(^|\.)threads\.(net|com)$/, "threads"],
    [/(^|\.)reddit\.com$/, "reddit"],
    [/(^|\.)linkedin\.com$|^lnkd\.in$/, "linkedin"],
    [/(^|\.)youtube\.com$|^youtu\.be$/, "youtube"],
    [/(^|\.)line\.me$/, "line"]
  ];

  function slug(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function fromHost(host) {
    host = host.replace(/^www\./, "");
    for (var i = 0; i < SOURCES.length; i++) {
      if (SOURCES[i][0].test(host)) return SOURCES[i][1];
    }
    // Unknown site: keep its main label, e.g. news.ycombinator.com -> ycombinator.
    var parts = host.split(".");
    return "ref-" + slug(parts.length > 1 ? parts[parts.length - 2] : host).slice(0, 16);
  }

  function detect() {
    try {
      var utm = new URLSearchParams(location.search).get("utm_source");
      if (utm) return /\./.test(utm) ? fromHost(utm.toLowerCase()) : slug(utm).slice(0, 16);
    } catch (e) {}
    var ref = "";
    try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) {}
    if (!ref) return "direct";
    if (ref === SITE_HOST || ref === location.hostname) return "";
    return fromHost(ref);
  }

  var source = detect();
  var stored = "";
  try { stored = sessionStorage.getItem(STORE_KEY) || ""; } catch (e) {}
  if (!source) source = stored || "internal";
  else if (!stored || source !== "direct") {
    try { sessionStorage.setItem(STORE_KEY, source); } catch (e) {}
  }
  if (source === "direct" && stored) source = stored;

  // App Store Connect allows up to 40 characters for ct.
  var ct = slug(page + "-" + source).slice(0, 40);

  function tag(a) {
    var url;
    try { url = new URL(a.href); } catch (e) { return; }
    if (url.hostname !== "apps.apple.com" || !/\/app\//.test(url.pathname)) return;
    url.searchParams.set("pt", PROVIDER_TOKEN);
    url.searchParams.set("ct", ct);
    url.searchParams.set("mt", "8");
    a.href = url.toString();
  }

  function tagAll() {
    var links = document.querySelectorAll('a[href*="apps.apple.com/"]');
    for (var i = 0; i < links.length; i++) tag(links[i]);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tagAll);
  else tagAll();

  // Links added later (or rewritten by other scripts) get tagged on use.
  document.addEventListener("pointerdown", function (e) {
    var a = e.target.closest && e.target.closest('a[href*="apps.apple.com/"]');
    if (a) tag(a);
  }, true);
})();
