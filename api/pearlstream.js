// PearlStream Uganda catalogue connector based on the app's own public catalogue calls.
// Only non-premium categories are queried. Premium categories and flagged paid rows are excluded.
// The upstream catalogue endpoint is HTTP, so it is called server-side only.
const API_ROOT = "http://137.184.0.250/api.php";
const API_KEY = "kaju";
const FREE_CATEGORIES = [
  "Trending Movies",
  "Animation",
  "Horror",
  "Mini Series",
  "Sci-Fi"
];
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; YAKAFLIX-PearlStream/1.0)",
  "Accept": "application/json"
};

function truthyFlag(value) {
  if (value === true || value === 1) return true;
  const v = String(value ?? "").trim().toLowerCase();
  return ["1","true","yes","y","premium","paid"].includes(v);
}
function falsyFlag(value) {
  if (value === false || value === 0) return true;
  const v = String(value ?? "").trim().toLowerCase();
  return ["0","false","no","n","free"].includes(v);
}
function rowsFrom(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  for (const key of ["movies","data","results","items","content","records","response"]) {
    if (Array.isArray(payload[key])) return payload[key];
    if (payload[key] && typeof payload[key] === "object") {
      const nested = rowsFrom(payload[key]);
      if (nested.length) return nested;
    }
  }
  return [];
}
function safeHttps(raw) {
  try {
    const url = new URL(String(raw || "").trim());
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}
function cleanText(value, max=1800) {
  return String(value ?? "").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,max);
}
function normalize(row, category) {
  if (!row || typeof row !== "object") return null;
  const title = cleanText(row.name || row.title || row.movie_name || row.movieTitle, 180);
  const id = String(row.id ?? row.movie_id ?? row.video_id ?? "").trim();
  const stream = safeHttps(row.live_url || row.videoUrl || row.video_url || row.url);
  if (!title || !id || !stream) return null;
  if (truthyFlag(row.premium) || truthyFlag(row.isPremium) || falsyFlag(row.isFree)) return null;
  const poster = safeHttps(row.thumbnail || row.poster || row.image || row.image_url);
  const categoryName = cleanText(row.category || category, 80) || category;
  const isSeries = /series/i.test(categoryName);
  return {
    id: "pearlstream-" + id,
    title,
    description: cleanText(row.description || row.desc || "", 1500),
    poster,
    category: categoryName,
    type: isSeries ? "Series" : "Movie",
    streamUrl: stream,
    streamType: /\.m3u8(?:$|[?#])/i.test(stream) ? "hls"
      : /\.mpd(?:$|[?#])/i.test(stream) ? "dash"
      : /\.mp4(?:$|[?#])/i.test(stream) ? "video/mp4" : "",
    sourceUrl: "",
    source: "PearlStream Uganda"
  };
}
async function fetchCategory(category) {
  const url = new URL(API_ROOT);
  url.searchParams.set("key", API_KEY);
  url.searchParams.set("id", "1");
  url.searchParams.set("cat", category);
  const response = await fetch(url, {
    headers: HEADERS,
    redirect: "error",
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error(category + " returned HTTP " + response.status);
  const text = await response.text();
  if (text.length > 5_000_000) throw new Error(category + " response exceeded the size limit");
  let payload;
  try { payload = JSON.parse(text); }
  catch { throw new Error(category + " did not return valid JSON"); }
  return { category, rows: rowsFrom(payload) };
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "s-maxage=180, stale-while-revalidate=300");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  try {
    const results = await Promise.allSettled(FREE_CATEGORIES.map(fetchCategory));
    const titles = [];
    const categories = [];
    const failures = [];
    const seen = new Set();
    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      if (result.status !== "fulfilled") {
        failures.push({ category: FREE_CATEGORIES[i], error: String(result.reason?.message || "Upstream unavailable").slice(0,160) });
        continue;
      }
      const group = result.value;
      categories.push({ category: group.category, records: group.rows.length });
      for (const row of group.rows) {
        const item = normalize(row, group.category);
        if (!item || seen.has(item.id)) continue;
        seen.add(item.id);
        titles.push(item);
      }
    }
    const q = cleanText(req.query.q || "", 80).toLowerCase();
    const filtered = q
      ? titles.filter(item => (item.title + " " + item.description + " " + item.category).toLowerCase().includes(q))
      : titles;
    const limit = Math.max(1, Math.min(250, Number(req.query.limit) || 200));
    return res.status(200).json({
      provider: "PearlStream Uganda",
      fetchedAt: new Date().toISOString(),
      count: Math.min(filtered.length, limit),
      titles: filtered.slice(0, limit),
      categories,
      failures,
      note: "Free/non-premium categories only. Rows flagged premium or not free, and streams without HTTPS, are excluded. Confirm reuse rights with the app owner before public distribution."
    });
  } catch (error) {
    return res.status(502).json({
      provider: "PearlStream Uganda",
      count: 0,
      titles: [],
      error: "Could not read PearlStream Uganda's catalogue.",
      detail: String(error?.message || error).slice(0,180)
    });
  }
};
