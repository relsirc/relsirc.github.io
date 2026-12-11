// Festival-feed helpers for /apps/ and /apps/ja/. Reads window.HANABI (festival feed).
// Language comes from <html lang>: "ja" gets Japanese dates, prefectures, guide links and the JP storefront; anything else is English.
(function () {
  const DATA = Array.isArray(window.HANABI) ? window.HANABI : [];
  const JST = 9 * 3600e3;
  const JA = (document.documentElement.lang || "").slice(0, 2) === "ja";
  const PREF_JA = {
    Hokkaido: "北海道", Aomori: "青森県", Iwate: "岩手県", Miyagi: "宮城県", Akita: "秋田県", Yamagata: "山形県", Fukushima: "福島県",
    Ibaraki: "茨城県", Tochigi: "栃木県", Gunma: "群馬県", Saitama: "埼玉県", Chiba: "千葉県", Tokyo: "東京都", Kanagawa: "神奈川県",
    Niigata: "新潟県", Toyama: "富山県", Ishikawa: "石川県", Fukui: "福井県", Yamanashi: "山梨県", Nagano: "長野県", Gifu: "岐阜県",
    Shizuoka: "静岡県", Aichi: "愛知県", Mie: "三重県", Shiga: "滋賀県", Kyoto: "京都府", Osaka: "大阪府", Hyogo: "兵庫県", Nara: "奈良県",
    Wakayama: "和歌山県", Tottori: "鳥取県", Shimane: "島根県", Okayama: "岡山県", Hiroshima: "広島県", Yamaguchi: "山口県",
    Tokushima: "徳島県", Kagawa: "香川県", Ehime: "愛媛県", Kochi: "高知県", Fukuoka: "福岡県", Saga: "佐賀県", Nagasaki: "長崎県",
    Kumamoto: "熊本県", Oita: "大分県", Miyazaki: "宮崎県", Kagoshima: "鹿児島県", Okinawa: "沖縄県",
  };

  // Today's date in JST as YYYY-MM-DD
  function todayJST() {
    return new Date(Date.now() + JST).toISOString().slice(0, 10);
  }
  // Show start as epoch ms (feed times are JST)
  function startMs(e) {
    const t = /^\d\d:\d\d$/.test(e.start || "") ? e.start : "19:00";
    return Date.parse(e.date + "T" + t + ":00+09:00");
  }
  function upcoming(n) {
    const now = Date.now() - 2 * 3600e3; // keep a show "live" for 2h after start
    return DATA.filter((e) => startMs(e) > now)
      .sort((a, b) => startMs(a) - startMs(b))
      .slice(0, n || 999);
  }
  function relDay(e) {
    const days = Math.round((Date.parse(e.date) - Date.parse(todayJST())) / 864e5);
    if (JA) {
      if (days <= 0) return "今夜";
      if (days === 1) return "明日";
      if (days < 7) return days + "日後";
      return new Date(e.date + "T00:00:00Z").toLocaleDateString("ja-JP", { month: "long", day: "numeric", timeZone: "UTC" });
    }
    if (days <= 0) return "Tonight";
    if (days === 1) return "Tomorrow";
    if (days < 7) return "In " + days + " days";
    return new Date(e.date + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  }
  function fmtDate(e) {
    if (JA) return new Date(e.date + "T00:00:00Z").toLocaleDateString("ja-JP", { weekday: "short", month: "long", day: "numeric", timeZone: "UTC" });
    return new Date(e.date + "T00:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  }
  function countdown(ms) {
    let s = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(s / 86400); s -= d * 86400;
    const h = Math.floor(s / 3600); s -= h * 3600;
    const m = Math.floor(s / 60); s -= m * 60;
    return { d, h, m, s };
  }
  function fmtNum(n) {
    if (!n) return "—";
    return n >= 10000 ? (n / 10000).toFixed(n % 10000 ? 1 : 0).replace(/\.0$/, "") + "万" : n.toLocaleString("en-US");
  }
  function fmtK(n) {
    if (!n) return "—";
    if (JA) return fmtNum(n);
    return n >= 1000 ? Math.round(n / 1000).toLocaleString("en-US") + "k" : String(n);
  }
  function guideUrl(e) { return "/hanabi-finder/" + (JA ? "ja/" : "") + "festivals/" + e.slug + "/"; }
  // Festival name and prefecture in the page language
  function name(e) { return JA ? e.ja || e.name : e.name.replace(/\s*\(.*?\)\s*/g, " ").trim(); }
  function pref(e) { return JA ? PREF_JA[e.pref] || e.pref : e.pref; }
  // Simple equirectangular projection tuned for Japan's bounding box
  function project(lat, lng, w, h, pad) {
    pad = pad || 0;
    const minLng = 127.5, maxLng = 146.2, minLat = 24.0, maxLat = 45.6;
    const k = Math.cos((35 * Math.PI) / 180);
    const sx = (w - pad * 2) / ((maxLng - minLng) * k), sy = (h - pad * 2) / (maxLat - minLat);
    const s = Math.min(sx, sy);
    const ox = (w - (maxLng - minLng) * k * s) / 2, oy = (h - (maxLat - minLat) * s) / 2;
    return [ox + (lng - minLng) * k * s, oy + (maxLat - lat) * s];
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  window.APPS = {
    DATA, todayJST, startMs, upcoming, relDay, fmtDate, countdown, fmtNum, fmtK, guideUrl, name, pref, project, reduced,
    lang: JA ? "ja" : "en",
    store: {
      hanabi: "https://apps.apple.com/" + (JA ? "jp" : "us") + "/app/hanabi-finder-japan-fireworks/id6792519666",
      orati: "https://apps.apple.com/" + (JA ? "jp" : "us") + "/app/orati-rehearsal-timer/id6805661407",
      train: "https://apps.apple.com/" + (JA ? "jp" : "us") + "/app/trainnap-transit-alarm/id6804350906",
    },
  };

  // Reveal-on-scroll
  document.documentElement.classList.add("js");
  const io = new IntersectionObserver((es) => es.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
  }), { threshold: 0.12 });
  addEventListener("DOMContentLoaded", () => document.querySelectorAll(".rv").forEach((el) => io.observe(el)));
})();
