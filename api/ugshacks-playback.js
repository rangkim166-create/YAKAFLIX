// Resolve the provider stream before handing it to the browser player.
// The provider route can redirect to signed MP4/HLS media or return a small JSON URL response.
const API_ROOT = "https://movie-api.shacks.tech";

function safePublicHttps(value) {
  try {
    const url = new URL(String(value || "").trim());
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return null;
    if (/^(10\.|127\.|192\.168\.|169\.254\.)/.test(host)) return null;
    const private172 = host.match(/^172\.(\d+)\./);
    if (private172 && Number(private172[1]) >= 16 && Number(private172[1]) <= 31) return null;
    if (host === "0.0.0.0" || host === "::1") return null;
    return url;
  } catch {
    return null;
  }
}

function findStreamUrl(value, depth = 0) {
  if (!value || depth > 7) return "";
  if (typeof value === "string") {
    const url = safePublicHttps(value);
    return url ? url.href : "";
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      const found = findStreamUrl(entry, depth + 1);
      if (found) return found;
    }
    return "";
  }
  if (typeof value === "object") {
    for (const key of ["stream_url", "streamUrl", "video_url", "videoUrl", "play_url", "playUrl", "url", "src", "file", "hls"]) {
      if (value[key]) {
        const found = findStreamUrl(value[key], depth + 1);
        if (found) return found;
      }
    }
    for (const key of ["data", "stream", "playback", "result", "media", "sources", "links"]) {
      if (value[key]) {
        const found = findStreamUrl(value[key], depth + 1);
        if (found) return found;
      }
    }
  }
  return "";
}

async function readSmallBody(response, maxBytes = 65536) {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let output = "";
  try {
    while (output.length < maxBytes) {
      const { value, done } = await reader.read();
      if (done) break;
      output += decoder.decode(value, { stream: true });
    }
  } finally {
    try { await reader.cancel(); } catch {}
  }
  return output.slice(0, maxBytes);
}

async function inspectStream(url) {
  const response = await fetch(url, {
    method: "GET",
    headers: {
      "Accept": "video/*, application/vnd.apple.mpegurl, application/x-mpegURL, application/octet-stream, application/json, text/plain, */*",
      "Range": "bytes=0-1023",
      "User-Agent": "YAKAFLIX/1.0 playback resolver"
    },
    redirect: "follow",
    signal: AbortSignal.timeout(15000)
  });

  const finalUrl = safePublicHttps(response.url || url);
  const contentType = String(response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const status = response.status;
  const acceptRanges = response.headers.get("accept-ranges") || "";
  const contentRange = response.headers.get("content-range") || "";

  if (!finalUrl) {
    try { await response.body?.cancel(); } catch {}
    throw new Error("The provider redirected to an unsupported or insecure media address.");
  }

  if (!response.ok && status !== 206) {
    const preview = await readSmallBody(response, 3000);
    throw new Error("The provider stream returned HTTP " + status + (preview ? ": " + preview.replace(/\s+/g, " ").slice(0, 180) : ""));
  }

  if (/json|text\/plain|text\/html/.test(contentType)) {
    const body = await readSmallBody(response);
    if (body.trim().startsWith("#EXTM3U")) {
      return {
        streamUrl: finalUrl.href,
        contentType: "application/vnd.apple.mpegurl",
        status,
        acceptRanges,
        contentRange
      };
    }

    let payload = null;
    try { payload = JSON.parse(body); } catch {}
    const nestedUrl = findStreamUrl(payload);
    if (nestedUrl && nestedUrl !== finalUrl.href) {
      return inspectStream(nestedUrl);
    }
    const plainUrl = safePublicHttps(body.trim());
    if (plainUrl) return inspectStream(plainUrl.href);

    throw new Error(
      "The provider returned " + (contentType || "text") +
      " instead of a video stream" +
      (payload?.message || payload?.error ? ": " + String(payload.message || payload.error).slice(0, 160) : ".")
    );
  }

  if (!/^(video\/|audio\/|application\/(vnd\.apple\.mpegurl|x-mpegurl|octet-stream|mp2t))/.test(contentType)) {
    try { await response.body?.cancel(); } catch {}
    throw new Error("The provider returned an unsupported media type: " + (contentType || "unknown"));
  }

  try { await response.body?.cancel(); } catch {}
  return {
    streamUrl: finalUrl.href,
    contentType,
    status,
    acceptRanges,
    contentRange
  };
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Accept");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const id = String(req.query?.id || "").trim();
  if (!/^sha-\d+$/.test(id)) return res.status(400).json({ error: "A valid SHACKS media ID is required." });

  try {
    const result = await inspectStream(API_ROOT + "/stream/" + id);
    return res.status(200).json({
      provider: "UG SHACKS",
      id,
      streamUrl: result.streamUrl,
      contentType: result.contentType,
      upstreamStatus: result.status,
      acceptRanges: result.acceptRanges,
      contentRange: result.contentRange,
      note: "The provider stream was resolved using a small HTTP Range request; no full video was downloaded."
    });
  } catch (error) {
    return res.status(502).json({
      provider: "UG SHACKS",
      id,
      error: "Could not resolve an in-app playable stream.",
      detail: String(error?.message || error).replace(/https?:\/\/\S+/gi, "[provider URL]").slice(0, 240)
    });
  }
};
