// YAKAFLIX PearlPlay public catalogue connector.
// Reads public catalogue metadata only; does not unlock paid titles or copy protected media.
const ORIGIN = "https://pearlplayug.com";
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; YAKAFLIX/1.0)", "Accept": "text/html,application/xhtml+xml" };

function decode(s = "") {
  return String(s).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}
function clean(s = "") {
  return decode(String(s).replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")).replace(/[\s\u00a0]+/g, " ").trim();
}
function attr(tag, name) {
  const re = new RegExp("\\b" + name + "\\s*=\\s*([\"'])(.*?)\\1", "i");
  return decode((tag.match(re) || [])[2] || "");
}
function safePage(raw) {
  try {
    const u = new URL(decode(raw), ORIGIN);
    return u.protocol === "https:" && u.hostname === "pearlplayug.com" ? u.href : "";
  } catch { return ""; }
}
function imageUrl(raw, base = ORIGIN) {
  if (!String(raw || "").trim()) return "";
  try {
    const u = new URL(decode(raw), base);
    return ["https:", "http:"].includes(u.protocol) ? u.href : "";
  } catch { return ""; }
}
function meta(html, key) {
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    if ((attr(tag, "property") || attr(tag, "name")).toLowerCase() === key.toLowerCase()) return attr(tag, "content");
  }
  return "";
}
async function get(path) {
  const url = safePage(path);
  if (!url) throw new Error("Invalid public PearlPlay URL");
  const r = await fetch(url, { headers: HEADERS, redirect: "follow", signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error("PearlPlay HTTP " + r.status);
  const html = await r.text();
  if (html.length > 4_000_000) throw new Error("Page too large");
  if (!safePage(r.url)) throw new Error("Unexpected redirect");
  return { html, url: r.url };
}
function parseCards(html) {
  const out = new Map();
  const anchors = html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || [];
  for (const a of anchors) {
    const href = safePage(attr(a, "href"));
    if (!href) continue;
    const u = new URL(href);
    if (!/^\/(?:movie|series)\/\d+\/?$/i.test(u.pathname)) continue;
    const raw = clean(a);
    const imgs = a.match(/<img\b[^>]*>/gi) || [];
    const alt = imgs.map(t => attr(t, "alt").trim()).find(x => x && !/logo|pearl\s*play/i.test(x)) || "";
    const titleText = raw
      .replace(/\bVJ\s+[A-Za-z0-9 .'-]{2,35}/gi, " ")
      .replace(/\bUGX\s*[\d,]+/gi, " ")
      .replace(/\b\d{1,2}h\s*\d{1,2}m\b/gi, " ")
      .replace(/\b\d{1,3}m\b/gi, " ")
      .replace(/\b(?:19|20)\d{2}\b/g, " ")
      .replace(/\bS\d+\s*:\s*E\d+(?:\s*[-–]\s*E?\d+)?/gi, " ")
      .replace(/[•·|]/g, " ").replace(/\s+/g, " ").trim();
    const title = (alt || titleText).replace(/^(?:movie|series)\s*[:|-]?\s*/i, "").trim();
    if (!title || /^(?:logo|watch series|home|pearl play)$/i.test(title)) continue;
    let poster = "";
    for (const tag of imgs) {
      if (/logo|pearl\s*play/i.test(attr(tag, "alt"))) continue;
      const candidates = [attr(tag, "data-src"), attr(tag, "data-lazy-src"), attr(tag, "data-original"),
        attr(tag, "data-image"), attr(tag, "src"), attr(tag, "srcset").split(",")[0].trim().split(/\s+/)[0]];
      poster = candidates.map(x => imageUrl(x)).find(Boolean) || "";
      if (poster) break;
    }
    const year = (raw.match(/\b(?:19|20)\d{2}\b/) || [""])[0];
    const vj = (raw.match(/\bVJ\s+[A-Za-z]+(?:\s+[A-Za-z]+)?/i) || [""])[0].trim().replace(/\s+SERIES$/i, "");
    const duration = (raw.match(/\b\d{1,2}h\s*\d{1,2}m\b/i) || raw.match(/\b\d{1,3}m\b/i) || [""])[0];
    const type = u.pathname.startsWith("/series/") || /\bSERIES\b/i.test(raw) ? "Series" : "Movie";
    out.set(u.pathname, { id: u.pathname, title: title.slice(0, 180), year, vj, duration, type, poster, sourceUrl: href, source: "PearlPlay" });
  }
  return [...out.values()];
}
function parseDetail(html, url) {
  const h1 = (html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/i) || [""])[0];
  const title = clean(h1) || meta(html, "og:title");
  const body = clean(html);
  const unlockPrice = body.match(/Unlock\s+Access\s*\(\s*UGX\s*([\d,]+)\s*\)/i);
  const requiresPaidUnlock = /Unlock\s+to\s+Watch|Unlock\s+Access/i.test(body);
  return {
    title, description: (/premier\s+luganda\s+dubbed\s+streaming\s+app/i.test(meta(html, "og:description") || meta(html, "description")) ? "" : (meta(html, "og:description") || meta(html, "description"))).slice(0, 1500),
    poster: imageUrl(meta(html, "og:image") || meta(html, "twitter:image"), url),
    year: (body.match(/\b(?:19|20)\d{2}\b/) || [""])[0],
    vj: ((body.match(/\bVJ\s+[A-Za-z]+(?:\s+[A-Za-z]+)?/i) || [""])[0] || "").trim().replace(/\s+SERIES$/i, ""),
    duration: (body.match(/\b\d{1,2}h\s*\d{1,2}m\b/i) || [""])[0],
    requiresPaidUnlock,
    unlockPriceUGX: unlockPrice ? Number(unlockPrice[1].replace(/,/g, "")) : null,
    playerSurface: {
      iframeCount: (html.match(/<iframe\b/gi) || []).length,
      iframeHosts: [...new Set((html.match(/<iframe\b[^>]*>/gi) || []).map(tag => { try { return new URL(attr(tag, "src"), ORIGIN).hostname; } catch { return ""; } }).filter(Boolean))],
      videoElementCount: (html.match(/<video\b/gi) || []).length,
      sourceElementCount: (html.match(/<source\b/gi) || []).length,
      hlsReferencePresent: /\.m3u8/i.test(html),
      dashReferencePresent: /\.mpd/i.test(html),
      mp4ReferencePresent: /\.mp4/i.test(html)
    },
    sourceUrl: url, media: null
  };
}
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=900");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  // Diagnostic for the provider's own public homepage feature link. This probes
  // only one byte and never downloads or unlocks a paid title.
  if (req.query.probe === "featured") {
    try {
      const page = await get("/");
      const anchors = page.html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || [];
      const anchor = anchors.find(a => /Watch Movie Now/i.test(clean(a)));
      if (!anchor) return res.status(404).json({ provider: "PearlPlay", probe: "featured", error: "No public featured movie link found." });
      const raw = attr(anchor, "href");
      const mediaUrl = new URL(decode(raw));
      if (mediaUrl.protocol !== "https:" || !/\.s3[.-][a-z0-9-]+\.amazonaws\.com$/i.test(mediaUrl.hostname) || !/\.mp4$/i.test(mediaUrl.pathname)) {
        return res.status(403).json({ provider: "PearlPlay", probe: "featured", error: "Featured link is not an expected public S3 MP4 URL." });
      }
      const excerpt = page.html.slice(Math.max(0, page.html.indexOf(anchor) - 2500), page.html.indexOf(anchor));
      const headings = [...excerpt.matchAll(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/gi)];
      const title = headings.length ? clean(headings[headings.length - 1][1]) : clean(anchor);
      const upstream = await fetch(mediaUrl.href, {
        headers: { Range: "bytes=0-0", "User-Agent": "Mozilla/5.0 (compatible; YAKAFLIX/1.0)" },
        redirect: "follow",
        signal: AbortSignal.timeout(12000)
      });
      const finalUrl = new URL(upstream.url);
      const contentType = upstream.headers.get("content-type") || "";
      const contentRange = upstream.headers.get("content-range") || "";
      const acceptRanges = upstream.headers.get("accept-ranges") || "";
      let upstreamErrorCode = "";
      let upstreamErrorMessage = "";
      if (!upstream.ok && /xml|text/i.test(contentType)) {
        const errorXml = (await upstream.text()).slice(0, 2000);
        upstreamErrorCode = (errorXml.match(new RegExp("<Code>([^<]+)</Code>", "i")) || [])[1] || "";
        upstreamErrorMessage = (errorXml.match(new RegExp("<Message>([^<]+)</Message>", "i")) || [])[1] || "";
      } else {
        await upstream.body?.cancel();
      }
      return res.status(200).json({
        provider: "PearlPlay",
        probe: "provider-published homepage featured link",
        title,
        httpStatus: upstream.status,
        contentType,
        acceptRanges,
        contentRange,
        upstreamErrorCode,
        upstreamErrorMessage,
        totalBytes: (contentRange.match(/\/(\d+)$/) || [])[1] ? Number(contentRange.match(/\/(\d+)$/)[1]) : null,
        finalHost: finalUrl.hostname,
        rangeSupported: upstream.status === 206 && /^video\/(mp4|x-m4v)/i.test(contentType),
        note: "One-byte range request only; no movie file was downloaded."
      });
    } catch (error) {
      return res.status(502).json({ provider: "PearlPlay", probe: "featured", error: String(error.message || error).slice(0, 220) });
    }
  }
  try {
    const path = String(req.query.path || "");
    if (path) {
      const url = safePage(path);
      if (!url || !/^\/(?:movie|series)\/\d+\/?$/i.test(new URL(url).pathname))
        return res.status(400).json({ error: "Only public PearlPlay title pages are supported" });
      const page = await get(url);
      return res.status(200).json({ provider: "PearlPlay", detail: parseDetail(page.html, page.url) });
    }
    const allowedGenres = ["Action", "Adventure", "Animation / Kids", "Christian", "Comedy", "Drama", "Fantasy", "Horror", "Indian", "Martial Arts", "Romance", "Sci-Fi", "Thriller", "TV Series", "TV-PROGRAM K-DRAMA/C-DRAMA"];
    const genre = String(req.query.genre || "").trim();
    if (genre && !allowedGenres.includes(genre)) return res.status(400).json({ error: "Unsupported PearlPlay genre" });
    const page = await get(genre ? "/?genre=" + encodeURIComponent(genre) : "/");
    let titles = parseCards(page.html);
    const section = String(req.query.section || "all").toLowerCase();
    if (section === "series" || genre === "TV Series") titles = titles.filter(x => x.type === "Series");
    if (section === "movies") titles = titles.filter(x => x.type === "Movie");
    const q = String(req.query.q || "").trim().toLowerCase().slice(0, 100);
    if (q) titles = titles.filter(x => (x.title + " " + x.vj + " " + x.year).toLowerCase().includes(q));
    const limit = Math.max(1, Math.min(150, Number(req.query.limit) || 150));
    return res.status(200).json({ provider: "PearlPlay", source: ORIGIN, fetchedAt: new Date().toISOString(),
      count: titles.length, titles: titles.slice(0, limit),
      note: "Public catalogue metadata only. Paid streaming, downloads and protected links are not copied or unlocked." });
  } catch (error) {
    return res.status(502).json({ provider: "PearlPlay", titles: [], error: "Could not read PearlPlay's public catalogue.", detail: String(error.message || error).slice(0, 180) });
  }
};
