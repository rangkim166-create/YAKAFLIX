// Public catalogue metadata bridge for YAKAFLIX.
// Fetches only public listing pages. It does not access accounts, protected pages,
// video files, download endpoints, or store catalogue data in Supabase.
const ORIGIN = "https://kawogomovies.com";
const PAGES = { movies: "/movies", series: "/series" };

function decodeEntities(value = "") {
  return value
    .replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}
function cleanText(html = "") {
  return decodeEntities(html.replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/[\s\u00a0]+/g, " ").trim();
}
function absoluteUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(decodeEntities(value), ORIGIN);
    return url.origin === ORIGIN && /^https?:$/.test(url.protocol) ? url.href : "";
  } catch { return ""; }
}
function parseListing(html, section) {
  const found = new Map();
  const anchors = html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || [];
  for (const anchor of anchors) {
    const hrefMatch = anchor.match(/\bhref\s*=\s*["']([^"']+)["']/i);
    if (!hrefMatch) continue;
    const url = absoluteUrl(hrefMatch[1]);
    if (!url) continue;
    const path = new URL(url).pathname;
    if (!path.startsWith(section === "series" ? "/series/" : "/movies/")) continue;
    if (/\/genre\//i.test(path)) continue;

    const titleText = cleanText(anchor);
    const vjMatch = titleText.match(/\b(VJ\s*[A-Z0-9 .'-]{2,24}?)(?=\s*\(|$)/i);
    const yearMatch = titleText.match(/\b(19\d{2}|20\d{2})\b/);
    let title = titleText
      .replace(/\bVJ\s*[A-Z0-9 .'-]{2,24}?(?=\s*\(|$)/i, "")
      .replace(/\b(19\d{2}|20\d{2})\b/g, "")
      .replace(/[·|–—-]+$/g, "").trim();
    if (!title) {
      title = decodeURIComponent(path.split("/").filter(Boolean).pop() || "")
        .replace(/-\d+$/, "").replace(/-\d{4}$/, "").replace(/-/g, " ");
    }
    const imageMatch = anchor.match(/<(?:img|source)\b[^>]*(?:src|data-src|data-original)\s*=\s*["']([^"']+)["'][^>]*>/i)
      || anchor.match(/\bdata-src\s*=\s*["']([^"']+)["']/i);
    const poster = imageMatch ? absoluteUrl(imageMatch[1]) : "";
    const item = {
      id: path, title: title.slice(0, 180), year: yearMatch ? yearMatch[1] : "",
      vj: vjMatch ? vjMatch[1].replace(/\s+/g, " ").trim() : "",
      type: section === "series" ? "Series" : "Movie",
      poster, sourceUrl: url, source: "Kawogo Movies"
    };
    if (!found.has(path)) found.set(path, item);
  }
  return [...found.values()];
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=900");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const requested = String(req.query.section || "all").toLowerCase();
  const sections = requested === "all" ? ["movies", "series"] : [requested];
  if (sections.some(section => !PAGES[section])) {
    return res.status(400).json({ error: "section must be movies, series, or all" });
  }
  try {
    const results = await Promise.all(sections.map(async section => {
      const response = await fetch(ORIGIN + PAGES[section], {
        headers: { "User-Agent": "YAKAFLIX public catalogue preview/1.0", "Accept": "text/html" },
        signal: AbortSignal.timeout(12000)
      });
      if (!response.ok) throw new Error("Kawogo returned HTTP " + response.status + " for " + section);
      const html = await response.text();
      if (html.length > 4_000_000) throw new Error("Catalogue page exceeded the size limit");
      return parseListing(html, section);
    }));
    const q = String(req.query.q || "").trim().toLowerCase().slice(0, 100);
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 80));
    let titles = results.flat();
    if (q) titles = titles.filter(item => (item.title + " " + item.vj + " " + item.year).toLowerCase().includes(q));
    return res.status(200).json({
      provider: "Kawogo Movies",
      source: ORIGIN,
      fetchedAt: new Date().toISOString(),
      count: titles.length,
      titles: titles.slice(0, limit),
      note: "Public catalogue metadata only. YAKAFLIX does not host or proxy Kawogo video streams."
    });
  } catch (error) {
    return res.status(502).json({
      error: "Could not read Kawogo's public catalogue right now.",
      detail: String(error.message || error).slice(0, 240)
    });
  }
};
