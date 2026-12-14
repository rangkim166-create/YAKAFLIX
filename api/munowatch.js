// YAKAFLIX MunoWatch public-catalogue connector.
// Discovers and reads only public pages on MunoWatch's own web properties.
// It does not submit credentials, call private APIs, or extract media/download URLs.
const ROOTS = ["https://web.munowatch.com", "https://www.munowatch.com"];
const UA = "Mozilla/5.0 (compatible; YAKAFLIX-MunoWatch/1.0)";
const BLOCKED = /\/(?:login|signup|register|logout|account|profile|payment|subscribe|checkout)(?:\/|$)/i;
const headers = { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,application/xml,text/xml" };

function decode(s = "") {
  return String(s).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}
function textOf(s = "") {
  return decode(String(s).replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}
function attr(tag, key) {
  const m = tag.match(new RegExp("\\b" + key + "\\s*=\\s*([\"'])(.*?)\\1", "i"));
  return decode(m?.[2] || "");
}
function allowedUrl(raw) {
  try {
    const u = new URL(decode(raw));
    if (u.protocol !== "https:" || !ROOTS.includes(u.origin) || BLOCKED.test(u.pathname)) return "";
    return u.href;
  } catch { return ""; }
}
function meta(html, key) {
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    if ((attr(tag, "property") || attr(tag, "name")).toLowerCase() === key.toLowerCase()) return attr(tag, "content");
  }
  return "";
}
async function get(url) {
  const r = await fetch(url, { headers, redirect: "follow", signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error("HTTP " + r.status + " for " + new URL(url).pathname);
  const body = await r.text();
  if (body.length > 3_000_000) throw new Error("Page too large");
  const final = new URL(r.url);
  if (!ROOTS.includes(final.origin) || BLOCKED.test(final.pathname)) throw new Error("Redirected to a restricted page");
  return { html: body, url: final.href };
}
function titleFromUrl(url) {
  return decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).pop() || "")
    .replace(/\.(?:html?|php)$/i, "").replace(/[-_]+/g, " ").replace(/\b\w/g, x => x.toUpperCase());
}
function parsePage(html, url) {
  const ogTitle = meta(html, "og:title");
  const h1 = (html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/i) || [])[0];
  const title = textOf(h1 || ogTitle || (html.match(/<title\b[^>]*>[\s\S]*?<\/title>/i) || [])[0]) || titleFromUrl(url);
  const description = meta(html, "og:description") || meta(html, "description");
  const poster = meta(html, "og:image") || meta(html, "twitter:image");
  const body = textOf(html);
  const year = (body.match(/\b(?:19|20)\d{2}\b/) || [])[0] || "";
  const vj = (body.match(/\bVJ\s+[A-Z0-9 .'-]{2,28}/i) || [""])[0].trim();
  const type = /series|season|episode|tv show/i.test(body + " " + url) ? "Series" : "Movie";
  return { id: url, title: title.slice(0, 180), description: decode(description).slice(0, 1000),
    poster: allowedImage(poster, url), year, vj, type, source: "MunoWatch", sourceUrl: url };
}
function allowedImage(raw, base) {
  try {
    const u = new URL(decode(raw), base);
    return ["https:", "http:"].includes(u.protocol) ? u.href : "";
  } catch { return ""; }
}
async function discover() {
  const urls = new Set();
  const pages = [];
  for (const root of ROOTS) {
    for (const path of ["/sitemap.xml", "/sitemap_index.xml", "/"]) {
      try {
        const { html, url } = await get(root + path);
        if (/sitemap.*xml|<urlset|<sitemapindex/i.test(html)) {
          for (const m of html.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)) {
            const u = allowedUrl(m[1]);
            if (u) urls.add(u);
          }
        } else {
          pages.push({ html, url });
          for (const a of html.match(/<a\b[^>]*>/gi) || []) {
            const u = allowedUrl(attr(a, "href"));
            if (u) urls.add(u);
          }
        }
      } catch { /* try next public entry point */ }
    }
  }
  return { urls: [...urls].slice(0, 150), pages };
}
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=900");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  try {
    const { urls, pages } = await discover();
    const candidates = new Set();
    for (const p of pages) {
      for (const a of p.html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || []) {
        const href = allowedUrl(attr(a, "href"));
        const label = textOf(a);
        if (href && label.length > 1 && !/^https:\/\/(?:web|www)\.munowatch\.com\/(?:$|about|dmca|privacy|terms)/i.test(href)) candidates.add(href);
      }
    }
    for (const u of urls) {
      if (!/\.(?:xml|jpg|jpeg|png|webp|css|js)(?:\?|$)/i.test(u) && !BLOCKED.test(new URL(u).pathname)) candidates.add(u);
    }
    const q = String(req.query.q || "").trim().toLowerCase().slice(0, 80);
    const results = [];
    // Only read a small bounded set of public pages; no parallel flood of the provider.
    for (const url of [...candidates].slice(0, 40)) {
      try {
        const { html, url: finalUrl } = await get(url);
        if (/sign in to continue|create a free account|password\s*:/i.test(textOf(html).slice(0, 900))) continue;
        const item = parsePage(html, finalUrl);
        if (!item.title || item.title.length < 2) continue;
        if (q && !(item.title + " " + item.description + " " + item.vj).toLowerCase().includes(q)) continue;
        if (!results.some(x => x.sourceUrl === item.sourceUrl)) results.push(item);
      } catch { /* skip inaccessible or non-content pages */ }
      if (results.length >= 100) break;
    }
    return res.status(200).json({
      provider: "MunoWatch", source: "https://web.munowatch.com",
      fetchedAt: new Date().toISOString(), count: results.length, titles: results,
      catalogueAvailable: results.length > 0,
      status: results.length
        ? "Public MunoWatch pages were discovered. Confirm each item and playback rights before publishing."
        : "No public title pages were discoverable without signing in. The connector is ready for an authorised feed or access method.",
      note: "Public page metadata only. No account login, private API, video stream, or download URL is accessed."
    });
  } catch (error) {
    return res.status(502).json({ provider: "MunoWatch", titles: [], catalogueAvailable: false,
      status: "MunoWatch public catalogue could not be checked.", detail: String(error.message || error).slice(0, 180) });
  }
};
