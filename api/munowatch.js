// YAKAFLIX MunoWatch public-catalogue connector.
// Reads publicly accessible catalogue pages only. It never logs in, calls private APIs,
// bypasses access controls, or extracts video/download URLs.
const ROOTS = ["https://web.munowatch.com", "https://munowatch.com", "https://www.munowatch.com"];
const UA = "Mozilla/5.0 (compatible; YAKAFLIX-MunoWatch/1.1)";
const BLOCKED = /\/(?:login|signup|register|logout|account|profile|payment|subscribe|checkout|dashboard)(?:\/|$)/i;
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
function allowedUrl(raw, base) {
  try {
    const u = new URL(decode(raw), base);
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
function allowedImage(raw, base) {
  try { const u = new URL(decode(raw), base); return ["https:", "http:"].includes(u.protocol) ? u.href : ""; }
  catch { return ""; }
}
async function get(url) {
  const r = await fetch(url, { headers, redirect: "follow", signal: AbortSignal.timeout(7000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const body = await r.text();
  if (body.length > 3_000_000) throw new Error("Page too large");
  const final = new URL(r.url);
  if (!ROOTS.includes(final.origin) || BLOCKED.test(final.pathname)) throw new Error("Restricted page");
  return { html: body, url: final.href };
}
function titleFromUrl(url) {
  return decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).pop() || "")
    .replace(/\.(?:html?|php)$/i, "").replace(/[-_]+/g, " ").replace(/\b\w/g, x => x.toUpperCase());
}
function parsePage(html, url) {
  const ogTitle = meta(html, "og:title");
  const h1 = (html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/i) || [])[0];
  const titleTag = (html.match(/<title\b[^>]*>[\s\S]*?<\/title>/i) || [])[0];
  const title = textOf(h1 || ogTitle || titleTag) || titleFromUrl(url);
  const description = meta(html, "og:description") || meta(html, "description");
  const poster = meta(html, "og:image") || meta(html, "twitter:image");
  const body = textOf(html);
  const year = (body.match(/\b(?:19|20)\d{2}\b/) || [""])[0];
  const vj = (body.match(/\bVJ\s+[A-Z0-9 .'-]{2,28}/i) || [""])[0].trim();
  const type = /series|season|episode|tv show/i.test(body + " " + url) ? "Series" : "Movie";
  return { id: url, title: title.slice(0, 180), description: decode(description).slice(0, 1000),
    poster: allowedImage(poster, url), year, vj, type, source: "MunoWatch", sourceUrl: url };
}
async function discover() {
  const seeds = [];
  for (const root of ROOTS) {
    for (const path of ["/sitemap.xml", "/sitemap_index.xml", "/"]) {
      try { seeds.push(await get(root + path)); } catch {}
    }
  }
  const candidates = new Set();
  for (const page of seeds) {
    const isXml = /<urlset|<sitemapindex|<loc>/i.test(page.html);
    if (isXml) {
      for (const m of page.html.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)) {
        const u = allowedUrl(m[1], page.url);
        if (u && !/\.(?:xml|jpg|jpeg|png|webp|css|js)(?:\?|$)/i.test(u)) candidates.add(u);
      }
    } else {
      for (const a of page.html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || []) {
        const u = allowedUrl(attr(a, "href"), page.url);
        const label = textOf(a);
        if (u && label.length > 1 && !/^https:\/\/(?:web\.)?munowatch\.com\/(?:$|about|dmca|privacy|terms)/i.test(u)) candidates.add(u);
      }
    }
  }
  return [...candidates].slice(0, 24);
}
async function mapLimit(items, limit, fn) {
  const out = []; let next = 0;
  const workers = Array.from({length: Math.min(limit, items.length)}, async () => {
    while (next < items.length) { const i = next++; try { out[i] = await fn(items[i]); } catch { out[i] = null; } }
  });
  await Promise.all(workers); return out.filter(Boolean);
}
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=900");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  try {
    const detail = String(req.query.path || "");
    if (detail) {
      const url = allowedUrl(detail, ROOTS[0]);
      if (!url || !/^\/(?:movies|movie|series|tv|watch)\/[a-z0-9/_-]+\/?$/i.test(new URL(url).pathname))
        return res.status(400).json({ error: "Only public MunoWatch title pages are supported" });
      const page = await get(url);
      const item = parsePage(page.html, page.url);
      return res.status(200).json({ provider: "MunoWatch", detail: item });
    }
    const discovered = await discover();
    // Only inspect actual title-shaped routes; homepage and legal pages are not catalogue entries.
    const candidates = discovered.filter(url => {
      const path = new URL(url).pathname;
      return /^\/(?:movies|movie|series|tv|watch)\/[a-z0-9][a-z0-9/_-]*\/?$/i.test(path);
    });
    const q = String(req.query.q || "").trim().toLowerCase().slice(0, 80);
    const pages = await mapLimit(candidates, 5, async url => {
      const page = await get(url);
      if (/sign in to continue|create a free account|password\s*:/i.test(textOf(page.html).slice(0, 900))) return null;
      const item = parsePage(page.html, page.url);
      if (!item.title || item.title.length < 2) return null;
      if (/\$\{[^}]+\}|watch translated movies online|premier.*streaming app/i.test(item.title)) return null;
      if (!/(?:movie|series|season|episode|watch|film|vj)/i.test(page.url + " " + item.title + " " + item.description)) return null;
      if (q && !(item.title + " " + item.description + " " + item.vj).toLowerCase().includes(q)) return null;
      return item;
    });
    const unique = [...new Map(pages.map(x => [x.sourceUrl, x])).values()].slice(0, 100);
    return res.status(200).json({
      provider: "MunoWatch", source: "https://web.munowatch.com",
      fetchedAt: new Date().toISOString(), count: unique.length, titles: unique,
      catalogueAvailable: unique.length > 0,
      status: unique.length
        ? "Public MunoWatch title pages discovered. Confirm listing coverage and playback permissions before publishing."
        : "MunoWatch currently exposes registration/sign-in rather than a public title catalogue to this connector. No private account or API was accessed.",
      note: "Public page metadata only. No account login, private API, video stream, or download URL is accessed."
    });
  } catch (error) {
    return res.status(502).json({ provider: "MunoWatch", titles: [], catalogueAvailable: false,
      status: "MunoWatch public catalogue could not be checked.", detail: String(error.message || error).slice(0, 180) });
  }
};
