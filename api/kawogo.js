// YAKAFLIX public catalogue connector.
// Reads publicly accessible catalogue/detail pages only. It never logs in,
// bypasses access controls, fetches media files, or extracts protected stream URLs.
const ORIGIN = "https://kawogomovies.com";
const PAGES = { movies: "/movies", series: "/series" };
const GENRES = {
  "Action":"action","Adventure":"adventure","Animation":"animation","Comedy":"comedy",
  "Crime":"crime","Documentary":"documentary","Drama":"drama","Family":"family",
  "Fantasy":"fantasy","History":"history","Horror":"horror","Music":"music",
  "Mystery":"mystery","Romance":"romance","Science Fiction":"science-fiction",
  "Thriller":"thriller","TV Movie":"tv-movie","War":"war","Western":"western"
};
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; YAKAFLIX-Catalogue/1.1)",
  "Accept": "text/html,application/xhtml+xml"
};

function decodeEntities(value = "") {
  return String(value).replace(/&amp;/gi, "&").replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'").replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}
function cleanText(html = "") {
  return decodeEntities(String(html).replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")).replace(/[\s\u00a0]+/g, " ").trim();
}
function safeSiteUrl(value) {
  try {
    const u = new URL(decodeEntities(value), ORIGIN);
    return u.origin === ORIGIN && u.protocol === "https:" ? u.href : "";
  } catch { return ""; }
}
function safeImageUrl(value) {
  try {
    const u = new URL(decodeEntities(value), ORIGIN);
    return ["https:", "http:"].includes(u.protocol) ? u.href : "";
  } catch { return ""; }
}
function attr(tag, name) {
  const re = new RegExp("\\b" + name + "\\s*=\\s*([\"'])(.*?)\\1", "i");
  return (tag.match(re) || [])[2] || "";
}
function meta(html, key) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const name = attr(tag, "property") || attr(tag, "name");
    if (name.toLowerCase() === key.toLowerCase()) return decodeEntities(attr(tag, "content"));
  }
  return "";
}
function imageFrom(html, scope = html) {
  const og = meta(html, "og:image") || meta(html, "twitter:image");
  if (og) return safeImageUrl(og);
  const tags = scope.match(/<(?:img|source)\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const src = attr(tag, "data-src") || attr(tag, "data-lazy-src") ||
      attr(tag, "data-original") || attr(tag, "src") || attr(tag, "srcset").split(",")[0].trim().split(/\s+/)[0];
    const url = safeImageUrl(src);
    if (url) return url;
  }
  return "";
}
function parseListing(html, section) {
  const found = new Map();
  const anchors = html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || [];
  for (const anchor of anchors) {
    const href = safeSiteUrl(attr(anchor, "href"));
    if (!href) continue;
    const path = new URL(href).pathname;
    if (!path.startsWith(section === "series" ? "/series/" : "/movies/") || /\/genre\//i.test(path)) continue;
    const text = cleanText(anchor);
    const vj = (text.match(/\bVJ\s*[A-Z0-9 .'-]{1,28}/i) || [""])[0].trim();
    const year = (text.match(/\b(?:19|20)\d{2}\b/) || path.match(/\b(?:19|20)\d{2}\b/) || [""])[0];
    let title = text.replace(/\bVJ\s*[A-Z0-9 .'-]{1,28}/i, "").replace(/\b(?:19|20)\d{2}\b/g, "")
      .replace(/[·|–—-]+/g, " ").replace(/\s+/g, " ").trim();
    if (!title) title = decodeURIComponent(path.split("/").filter(Boolean).pop() || "").replace(/-\d+$/, "").replace(/-/g, " ");
    const posterId = (path.match(/-(\d+)\/?$/) || [])[1];
    const poster = imageFrom("", anchor) || (posterId ? ORIGIN + "/api/og?type=" + (section === "series" ? "series" : "movies") + "&id=" + posterId : "");
    if (!found.has(path)) found.set(path, {
      id: path, title: title.slice(0, 180), year, vj,
      type: section === "series" ? "Series" : "Movie",
      poster, sourceUrl: href, source: "Kawogo Movies"
    });
  }
  return [...found.values()];
}
function parseDetail(html, path) {
  const title = cleanText((html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/i) || [])[0]) ||
    cleanText((html.match(/<title\b[^>]*>[\s\S]*?<\/title>/i) || [])[0]);
  const description = meta(html, "description") || meta(html, "og:description");
  const poster = imageFrom(html);
  const bodyText = cleanText(html);
  const year = (bodyText.match(/\b(?:Released|Release year|Year)\s*:?\s*(?:19|20)\d{2}\b/i) || bodyText.match(/\b(?:19|20)\d{2}\b/) || [""])[0].replace(/[^\d]/g, "");
  const slugVj = (path.match(/-vj-([a-z0-9]+(?:-[a-z0-9]+){0,2})-/i) || [,""])[1];
  const vj = slugVj ? "VJ " + slugVj.split("-").map(x => x.charAt(0).toUpperCase() + x.slice(1)).join(" ") :
    ((bodyText.match(/\bVJ\s+[A-Z0-9]+(?:\s+[A-Z0-9]+){0,2}/i) || [""])[0] || "").trim();
  const genreLine = (bodyText.match(/(?:Genres?|Genre)\s*:?\s*([A-Za-z0-9 &·,-]{2,100})/i) || [])[1] || "";
  const castLine = ""; // Avoid mistaking unrelated recommendation cards for the title's cast.
  const duration = (bodyText.match(/\b\d{1,3}\s*(?:min|minutes|hr|hours)\b/i) || [""])[0];
  const seasonEpisode = (bodyText.match(/\b\d+\s+seasons?,?\s*\d+\s+episodes?\b/i) || [""])[0];

  // Episode links are page references only. Video and download URLs are deliberately excluded.
  const episodes = [];
  const anchors = html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || [];
  for (const a of anchors) {
    const href = safeSiteUrl(attr(a, "href"));
    if (!href) continue;
    const p = new URL(href).pathname;
    const label = cleanText(a);
    if (/episode|\/season\/|\/seasons\//i.test(p) || /\b(?:episode|season)\s*\d+/i.test(label)) {
      if (!episodes.some(x => x.url === href)) episodes.push({ title: label.slice(0, 160) || "Episode", url: href });
    }
  }
  const ld = [];
  for (const match of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { ld.push(JSON.parse(match[1])); } catch {}
  }
  const structured = [];
  const walk = value => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) return value.forEach(walk);
    if (value.name || value.description || value.datePublished) structured.push(value);
    Object.values(value).forEach(walk);
  };
  ld.forEach(walk);
  const schema = structured.find(x => x.description || x.datePublished) || {};
  return {
    path, sourceUrl: ORIGIN + path,
    title: title.replace(/\s*[|–-]\s*Kawogo Movies.*$/i, "").slice(0, 180),
    description: String(description || schema.description || "").slice(0, 1200),
    poster: poster || safeImageUrl(schema.image?.url || schema.image || ""),
    year: year || String(schema.datePublished || "").slice(0, 4),
    vj, genres: genreLine.split(/[·,]/).map(x => x.trim()).filter(Boolean).slice(0, 8),
    cast: castLine.trim().slice(0, 500), duration, seasonEpisode,
    episodes: episodes.slice(0, 100),
    playerSurface: {
      iframeCount: (html.match(/<iframe\b/gi) || []).length,
      iframeHosts: [...new Set((html.match(/<iframe\b[^>]*>/gi) || []).map(tag => { try { return new URL(attr(tag, "src"), ORIGIN).hostname; } catch { return ""; } }).filter(Boolean))],
      videoElementCount: (html.match(/<video\b/gi) || []).length,
      sourceElementCount: (html.match(/<source\b/gi) || []).length,
      hlsReferencePresent: /\.m3u8/i.test(html),
      dashReferencePresent: /\.mpd/i.test(html),
      mp4ReferencePresent: /\.mp4/i.test(html)
    },
    // No media URLs are returned; playback requires a separately authorised provider integration.
    media: null
  };
}
async function fetchPage(path) {
  const response = await fetch(ORIGIN + path, { headers: HEADERS, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Kawogo returned HTTP " + response.status);
  const html = await response.text();
  if (html.length > 4_000_000) throw new Error("Page exceeded size limit");
  return html;
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=900");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const detailPath = String(req.query.path || "");
  if (detailPath) {
    const url = safeSiteUrl(detailPath);
    if (!url) return res.status(400).json({ error: "Invalid public catalogue path" });
    const path = new URL(url).pathname;
    if (!/^\/(?:movies|series)\/[a-z0-9][a-z0-9/_-]*\/?$/i.test(path) || /\/genre\//i.test(path)) {
      return res.status(400).json({ error: "Only public movie and series detail pages are supported" });
    }
    try {
      const html = await fetchPage(path);
      return res.status(200).json({ provider: "Kawogo Movies", detail: parseDetail(html, path) });
    } catch (error) {
      return res.status(502).json({ error: "Could not read this public title page.", detail: String(error.message || error).slice(0, 200) });
    }
  }

  const requested = String(req.query.section || "all").toLowerCase();
  const requestedGenre = String(req.query.genre || "").trim();
  if (requestedGenre && !Object.prototype.hasOwnProperty.call(GENRES, requestedGenre))
    return res.status(400).json({ error: "Unsupported Kawogo genre" });
  const sections = requestedGenre ? ["movies"] : requested === "all" ? ["movies", "series"] : [requested];
  if (sections.some(section => !PAGES[section])) return res.status(400).json({ error: "section must be movies, series, or all" });
  try {
    const lists = await Promise.all(sections.map(async section => {
      const pagePath = requestedGenre ? "/movies/genre/" + GENRES[requestedGenre] : PAGES[section];
      return parseListing(await fetchPage(pagePath), section);
    }));
    const q = String(req.query.q || "").trim().toLowerCase().slice(0, 100);
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 100));
    let titles = lists.flat();
    if (q) titles = titles.filter(x => (x.title + " " + x.vj + " " + x.year).toLowerCase().includes(q));
    return res.status(200).json({
      provider: "Kawogo Movies", source: ORIGIN, fetchedAt: new Date().toISOString(),
      count: titles.length, titles: titles.slice(0, limit),
      note: "Public catalogue metadata from the selected listing page only. No protected video or download URLs are collected."
    });
  } catch (error) {
    return res.status(502).json({ error: "Could not read Kawogo's public catalogue right now.", detail: String(error.message || error).slice(0, 240) });
  }
};
