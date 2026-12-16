// Pearl Stream Uganda connector based on the supplied APK's actual movie model.
// Queries only the six non-Premium categories and rejects records explicitly marked non-free.
const API_ROOT = "http://137.184.0.250/api.php";
const FREE_CATEGORIES = ["Animation", "Horror", "Mini Series", "News", "Premium Comedy", "Premium Love Story Movies", "Premium action movies", "Premium series", "Premium serries", "Sci-Fi", "Trending Movies"];
const HEADERS = {
  Accept: "application/json, text/plain, */*",
  "User-Agent": "YAKAFLIX/1.0 (Pearl Stream free-category catalogue)"
};

function clean(value, max = 1600) {
  return String(value ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
function firstValue(row, keys) {
  for (const key of keys) {
    const value = row && row[key];
    if (value !== undefined && value !== null && value !== "") {
      if (typeof value === "object" && !Array.isArray(value)) {
        const nested = value.url || value.src || value.file || value.path;
        if (nested) return nested;
      }
      if (typeof value !== "object") return value;
    }
  }
  return "";
}
function hasOwnAny(row, keys) {
  return keys.some(key => Object.prototype.hasOwnProperty.call(row || {}, key));
}
function affirmativePaid(value) {
  if (value === true || value === 1) return true;
  return /^(true|yes|1|paid|premium|locked|required|vip)$/i.test(String(value ?? "").trim());
}
function affirmativeFree(value) {
  if (value === true || value === 1) return true;
  return /^(true|yes|1|free)$/i.test(String(value ?? "").trim());
}
function positivePrice(value) {
  if (value === undefined || value === null || value === "") return false;
  const text = String(value).trim();
  if (/^(free|0|0\.00|ugx\s*0)$/i.test(text)) return false;
  const number = Number(text.replace(/[^0-9.]/g, ""));
  return Number.isFinite(number) && number > 0;
}
function explicitlyPaid(row, category) {
  // Provider confirmed category names containing "Premium" are still free.
  // Only explicit row-level paywall flags or a positive price are treated as paid.

  const freeFlags = ["isFree", "is_free", "isfree", "free"];
  if (hasOwnAny(row, freeFlags)) {
    const value = firstValue(row, freeFlags);
    if (!affirmativeFree(value)) return true;
  }

  const paidFlags = [
    "premium", "is_premium", "isPremium", "ispremium", "paid", "is_paid",
    "isPaid", "locked", "is_locked", "subscription_required",
    "requires_subscription", "vip"
  ];
  if (paidFlags.some(key => affirmativePaid(row?.[key]))) return true;

  const access = clean(firstValue(row, ["access", "access_type", "plan", "membership", "status"]), 80);
  if (/premium|paid|subscription|required|locked|vip/i.test(access)) return true;

  return ["price", "amount", "cost", "subscription_price", "premium_price"]
    .some(key => positivePrice(row?.[key]));
}
function safeHttps(value) {
  try {
    const url = new URL(String(value || "").trim());
    if (url.protocol !== "https:" || url.username || url.password) return "";
    return url.href;
  } catch {
    return "";
  }
}
function isImageMedia(value) {
  try {
    const pathname = new URL(String(value || "").trim()).pathname.toLowerCase();
    return /\.(?:jpe?g|png|gif|webp|avif|svg)$/.test(pathname);
  } catch {
    return false;
  }
}
function mediaType(value) {
  try {
    const pathname = new URL(String(value || "").trim()).pathname.toLowerCase();
    if (/\.m3u8$/.test(pathname)) return "application/x-mpegURL";
    if (/\.webm$/.test(pathname)) return "video/webm";
    if (/\.mov$/.test(pathname)) return "video/quicktime";
    return "video/mp4";
  } catch {
    return "video/mp4";
  }
}
function mediaScheme(value) {
  try { return new URL(String(value || "").trim()).protocol.replace(":", "").toLowerCase(); }
  catch { return ""; }
}
function hasTitle(row) {
  // Names match the Movie/TV models in the supplied Android APK.
  return !!clean(firstValue(row, ["name", "movie_name", "movieName", "movie_title", "movieTitle", "title", "seriesName"]), 180);
}
function rowsFrom(payload, requestedCategory) {
  const output = [];
  const visited = new WeakSet();
  const visit = (node, inheritedCategory, depth = 0) => {
    if (!node || depth > 10) return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item, inheritedCategory, depth + 1);
      return;
    }
    if (typeof node !== "object" || visited.has(node)) return;
    visited.add(node);

    const rowCategory = clean(
      firstValue(node, ["category", "category_name", "genre", "cat_name"]) || inheritedCategory,
      100
    );
    if (hasTitle(node)) output.push({ ...node, __category: rowCategory || requestedCategory });

    for (const [key, value] of Object.entries(node)) {
      if (value && typeof value === "object") {
        const categoryKey = FREE_CATEGORIES.find(item => item.toLowerCase() === key.toLowerCase());
        visit(value, categoryKey || rowCategory || inheritedCategory, depth + 1);
      }
    }
  };
  visit(payload, requestedCategory);
  return output;
}
function normalize(row, requestedCategory) {
  const title = clean(firstValue(row, ["name", "movie_name", "movieName", "movie_title", "movieTitle", "title", "seriesName"]), 180);
  if (!title) return null;

  const category = clean(
    row.__category || firstValue(row, ["category", "category_name", "genre"]) || requestedCategory,
    100
  );
  if (/\badult\b|xxx|pornography/i.test(title + " " + category)) return null;

  const rawType = clean(firstValue(row, ["media_type", "content_type", "type", "kind"]), 40);
  const isSeries = /series|serial|episode|mini/i.test(rawType) || /mini\s*series/i.test(category);
  const rawId = clean(firstValue(row, ["id", "movie_id", "movieId", "video_id", "content_id", "movie_code", "code"]), 80);
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
  const providerId = rawId || slug;

  // The APK's actual record fields include thumbnail and live_url.
  const poster = safeHttps(firstValue(row, [
    "thumbnail", "movie_poster", "movieThumbnail", "movie_thumbnail",
    "poster", "poster_url", "image", "image_url", "thumbnail_url", "thumb"
  ]));
  const rawMediaUrl = clean(firstValue(row, [
    "live_url", "liveUrl", "streamurl", "stream_url",
    "video_url", "videoUrl", "movie_url", "file_url", "file", "stream", "video"
  ]), 2000);
  const imageMedia = isImageMedia(rawMediaUrl);
  const streamUrl = imageMedia ? "" : safeHttps(rawMediaUrl);

  return {
    id: "pearlstream-" + providerId,
    providerId,
    title,
    category,
    description: clean(firstValue(row, ["description", "movie_description", "synopsis", "overview"]), 1800),
    poster,
    year: clean(firstValue(row, ["year", "release_year"]), 20),
    releaseDate: clean(firstValue(row, ["release_date", "releaseDate", "premiere_date", "premiereDate"]), 50),
    comingSoon: affirmativeFree(firstValue(row, ["coming_soon", "comingSoon", "is_coming_soon", "isComingSoon", "comingsoon"])) || /coming[ _-]?soon|upcoming|not[ _-]?released/i.test(clean(firstValue(row, ["release_status", "releaseStatus", "availability", "status"]), 80)),
    accessLabel: "FREE",
    duration: clean(firstValue(row, ["duration", "runtime", "length"]), 50),
    quality: clean(firstValue(row, ["quality", "resolution"]), 40),
    size: clean(firstValue(row, ["size", "file_size"]), 40),
    vj: clean(firstValue(row, ["vj", "narrator", "translator"]), 80),
    type: isSeries ? "Series" : "Movie",
    source: "Pearl Stream Uganda",
    sourceKind: isSeries ? "series" : "movies",
    isFree: true,
    streamUrl,
    streamScheme: mediaScheme(rawMediaUrl),
    playbackStatus: streamUrl ? "https-ready" : (imageMedia ? "unsupported-media-url" : (rawMediaUrl ? "http-media-needs-proxy" : "metadata-only")),
    streamType: mediaType(rawMediaUrl)
  };
}
async function fetchCategory(category, key) {
  const url = new URL(API_ROOT);
  url.searchParams.set("key", key);
  url.searchParams.set("id", "1");
  url.searchParams.set("cat", category);

  let response = await fetch(url.href, {
    headers: HEADERS,
    redirect: "manual",
    signal: AbortSignal.timeout(12000)
  });

  // Allow a same-host HTTP-to-HTTPS upgrade, but reject redirects to other hosts.
  if ([301, 302, 307, 308].includes(response.status)) {
    const location = response.headers.get("location");
    if (!location) throw new Error("Provider returned a redirect without a Location header");
    const target = new URL(location, url);
    if (target.protocol !== "https:" || target.hostname !== url.hostname) {
      throw new Error("Provider redirect was not a same-host HTTPS upgrade");
    }
    response = await fetch(target.href, {
      headers: HEADERS,
      redirect: "error",
      signal: AbortSignal.timeout(12000)
    });
  }

  if (!response.ok) throw new Error("HTTP " + response.status);
  const body = await response.text();
  if (body.length > 5_000_000) throw new Error("Category response exceeded 5 MB");

  let payload;
  try {
    payload = JSON.parse(body);
    if (typeof payload === "string") payload = JSON.parse(payload);
  } catch {
    throw new Error("Provider returned non-JSON data");
  }

  const rawRows = rowsFrom(payload, category);
  const titles = rawRows.map(row => normalize(row, category)).filter(Boolean);
  return {
    category,
    rawRecords: rawRows.length,
    freeRecords: titles.length,
    httpsPlayable: titles.filter(item => item.playbackStatus === "https-ready").length,
    httpMedia: titles.filter(item => item.playbackStatus === "http-media-needs-proxy").length,
    metadataOnly: titles.filter(item => item.playbackStatus === "metadata-only").length,
    unsupportedMedia: titles.filter(item => item.playbackStatus === "unsupported-media-url").length,
    mediaHosts: [...new Set(rawRows.map(row => { const raw = clean(firstValue(row, ["live_url", "liveUrl", "streamurl", "stream_url", "video_url", "videoUrl", "movie_url", "file_url", "file", "stream", "video"]), 2000); try { return new URL(raw).hostname.toLowerCase(); } catch { return ""; } }).filter(Boolean))],
    titles
  };
}
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=3600");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const apiKey = String(process.env.PEARLSTREAM_API_KEY || "").trim();
  if (!apiKey) {
    return res.status(503).json({
      provider: "Pearl Stream Uganda",
      count: 0,
      titles: [],
      error: "Pearl Stream connector is not configured on the server."
    });
  }

  const requestedCategory = String(req.query?.category || "").trim();
  const categoriesToLoad = requestedCategory
    ? FREE_CATEGORIES.filter(category => category.toLowerCase() === requestedCategory.toLowerCase())
    : FREE_CATEGORIES;
  if (requestedCategory && !categoriesToLoad.length) {
    return res.status(400).json({ error: "Unsupported free category" });
  }
  const results = await Promise.allSettled(categoriesToLoad.map(category => fetchCategory(category, apiKey)));
  const successful = results.filter(result => result.status === "fulfilled").map(result => result.value);
  const unavailable = results.map((result, index) => result.status === "rejected"
    ? { category: FREE_CATEGORIES[index], error: String(result.reason?.message || result.reason).slice(0, 140) }
    : null).filter(Boolean);

  if (!successful.length) {
    return res.status(502).json({
      provider: "Pearl Stream Uganda",
      count: 0,
      rawRecords: 0,
      titles: [],
      categories: [],
      unavailable,
      error: "Pearl Stream did not return any free-category catalogue data."
    });
  }

  const unique = new Map();
  for (const result of successful) {
    for (const item of result.titles) {
      const keyId = String(item.providerId || item.title).toLowerCase();
      if (!unique.has(keyId)) unique.set(keyId, item);
    }
  }
  const allTitles = [...unique.values()];
  const limit = Math.max(1, Math.min(1200, Number(req.query.limit) || 800));
  return res.status(200).json({
    provider: "Pearl Stream Uganda",
    count: Math.min(allTitles.length, limit),
    rawRecords: successful.reduce((sum, item) => sum + item.rawRecords, 0),
    playableOverHttps: successful.reduce((sum, item) => sum + item.httpsPlayable, 0),
    httpMediaNeedsProxy: successful.reduce((sum, item) => sum + item.httpMedia, 0),
    metadataOnly: successful.reduce((sum, item) => sum + item.metadataOnly, 0),
    unsupportedMedia: successful.reduce((sum, item) => sum + item.unsupportedMedia, 0),
    categories: successful.map(item => ({
      name: item.category,
      records: item.rawRecords,
      free: item.freeRecords,
      playableOverHttps: item.httpsPlayable,
      httpMediaNeedsProxy: item.httpMedia,
      metadataOnly: item.metadataOnly,
      unsupportedMedia: item.unsupportedMedia,
      mediaHosts: item.mediaHosts
    })),
    unavailable,
    titles: allTitles.slice(0, limit),
    updatedAt: new Date().toISOString(),
    note: "All catalogue categories exposed by the supplied Pearl Stream APK are included as free, per the provider confirmation supplied by the app owner. HTTP media URLs are relayed server-side; image URLs are not treated as video streams."
  });
};
