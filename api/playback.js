// YAKAFLIX private MP4 playback resolver.
// Requires a valid signed-in YAKAFLIX user, an active entitlement, and a private
// Supabase Storage object. Provider catalogue pages are never treated as streams.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function reply(res, status, body) {
  res.setHeader("Cache-Control", "no-store, private");
  return res.status(status).json(body);
}
function activeNow(entitlement, now) {
  const starts = entitlement.starts_at ? Date.parse(entitlement.starts_at) : null;
  const ends = entitlement.expires_at ? Date.parse(entitlement.expires_at) : null;
  return entitlement.status === "active"
    && (starts === null || (Number.isFinite(starts) && starts <= now))
    && (ends === null || (Number.isFinite(ends) && ends > now));
}
function objectPath(value) {
  const raw = String(value || "").trim().replace(/^\/+/, "");
  if (!raw || raw.length > 900 || raw.includes("?") || raw.includes("#") || raw.includes("\\") || /^https?:\/\//i.test(raw)) return "";
  const parts = raw.split("/");
  if (parts.some(part => !part || part === "." || part === "..")) return "";
  return parts.join("/");
}
async function readJson(response) {
  try { return await response.json(); } catch { return {}; }
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, private");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return reply(res, 405, { error: "Method not allowed" });
  }

  const supabaseUrl = String(process.env.YAKA_SUPABASE_URL || process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const publicKey = process.env.YAKA_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || "";
  const serviceKey = process.env.YAKA_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const bucket = process.env.YAKA_MEDIA_BUCKET || "yakaflix-media";
  if (!supabaseUrl || !publicKey || !serviceKey) {
    return reply(res, 503, { error: "YAKAFLIX playback is not configured on the server yet." });
  }

  let body = req.body || {};
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { return reply(res, 400, { error: "Invalid JSON body" }); }
  }
  const titleId = String(body.titleId || "");
  if (!UUID.test(titleId)) return reply(res, 400, { error: "A valid YAKAFLIX title ID is required." });

  const auth = String(req.headers.authorization || "");
  const match = auth.match(/^Bearer\s+(.+)$/i);
  if (!match) return reply(res, 401, { error: "Sign in to YAKAFLIX to play this title." });
  const accessToken = match[1].trim();

  try {
    const base = new URL(supabaseUrl);
    if (base.protocol !== "https:") return reply(res, 500, { error: "The Supabase server URL must use HTTPS." });

    // Validate the viewer token with Supabase Auth before using the service key.
    const userResponse = await fetch(new URL("/auth/v1/user", base), {
      headers: { apikey: publicKey, Authorization: "Bearer " + accessToken, Accept: "application/json" }
    });
    const user = await readJson(userResponse);
    if (!userResponse.ok || !user.id) return reply(res, 401, { error: "Your YAKAFLIX session has expired. Sign in again." });

    // New sb_secret_* keys belong on apikey only; legacy service_role JWTs
    // also need Authorization so PostgREST evaluates them as service_role.
    const serviceHeaders = { apikey: serviceKey, Accept: "application/json" };
    if (!serviceKey.startsWith("sb_secret_")) serviceHeaders.Authorization = "Bearer " + serviceKey;

    const titleUrl = new URL("/rest/v1/titles", base);
    titleUrl.searchParams.set("select", "id");
    titleUrl.searchParams.set("id", "eq." + titleId);
    titleUrl.searchParams.set("is_published", "eq.true");
    titleUrl.searchParams.set("limit", "1");
    const titleResponse = await fetch(titleUrl, { headers: serviceHeaders });
    const titleRows = await readJson(titleResponse);
    if (!titleResponse.ok || !Array.isArray(titleRows)) {
      return reply(res, 502, { error: "YAKAFLIX could not verify the published title." });
    }
    if (!titleRows.length) return reply(res, 404, { error: "This title is not published in YAKAFLIX." });

    const entitlementsUrl = new URL("/rest/v1/entitlements", base);
    entitlementsUrl.searchParams.set("select", "title_id,status,starts_at,expires_at,entitlement_type");
    entitlementsUrl.searchParams.set("user_id", "eq." + user.id);
    entitlementsUrl.searchParams.set("status", "eq.active");
    const entitlementResponse = await fetch(entitlementsUrl, { headers: serviceHeaders });
    const entitlements = await readJson(entitlementResponse);
    if (!entitlementResponse.ok || !Array.isArray(entitlements)) {
      return reply(res, 502, { error: "YAKAFLIX could not verify playback entitlement." });
    }

    const now = Date.now();
    const entitled = entitlements.some(item =>
      (item.title_id === titleId || item.title_id === null) && activeNow(item, now)
    );
    if (!entitled) return reply(res, 403, { error: "This title needs an active YAKAFLIX subscription, rental or purchase entitlement." });

    const assetsUrl = new URL("/rest/v1/video_assets", base);
    assetsUrl.searchParams.set("select", "playback_url,mime_type,quality_label");
    assetsUrl.searchParams.set("title_id", "eq." + titleId);
    assetsUrl.searchParams.set("asset_kind", "eq.stream");
    assetsUrl.searchParams.set("is_active", "eq.true");
    assetsUrl.searchParams.set("order", "created_at.asc");
    assetsUrl.searchParams.set("limit", "20");
    const assetsResponse = await fetch(assetsUrl, { headers: serviceHeaders });
    const assets = await readJson(assetsResponse);
    if (!assetsResponse.ok || !Array.isArray(assets)) {
      return reply(res, 502, { error: "YAKAFLIX could not load this title's media asset." });
    }
    if (!assets.length) return reply(res, 404, { error: "This YAKAFLIX title has no video file attached yet." });

    // This first secure delivery path intentionally supports single-file MP4.
    // HLS/DASH packages need per-segment signing or a manifest-aware media gateway.
    const asset = assets.find(item =>
      String(item.mime_type || "").toLowerCase().split(";")[0] === "video/mp4"
      || /\.mp4$/i.test(String(item.playback_url || ""))
    );
    if (!asset) {
      return reply(res, 415, { error: "No MP4 asset is attached. Private HLS/DASH packages need a segment-aware signer before playback can be enabled." });
    }

    const path = objectPath(asset.playback_url);
    if (!path) return reply(res, 500, { error: "The stored media path is invalid. Store a private bucket object path, not a full URL." });
    const encodedPath = path.split("/").map(encodeURIComponent).join("/");
    const signUrl = new URL("/storage/v1/object/sign/" + encodeURIComponent(bucket) + "/" + encodedPath, base);
    const signResponse = await fetch(signUrl, {
      method: "POST",
      headers: { ...serviceHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ expiresIn: 14400 })
    });
    const signed = await readJson(signResponse);
    if (!signResponse.ok || !signed.signedURL) {
      return reply(res, 502, { error: "YAKAFLIX could not sign the private video file. Check the media bucket and object path." });
    }

    const signedUrl = new URL(signed.signedURL, base);
    if (signedUrl.origin !== base.origin) return reply(res, 502, { error: "The storage service returned an unexpected playback host." });
    if (!signedUrl.pathname.startsWith("/storage/v1/")) {
      signedUrl.pathname = "/storage/v1" + (signedUrl.pathname.startsWith("/") ? signedUrl.pathname : "/" + signedUrl.pathname);
    }
    return reply(res, 200, {
      streamUrl: signedUrl.href,
      mimeType: asset.mime_type || "video/mp4",
      quality: asset.quality_label || null,
      expiresIn: 14400
    });
  } catch (error) {
    console.error("YAKAFLIX playback resolver failed:", String(error && error.message || error));
    return reply(res, 500, { error: "YAKAFLIX could not prepare this video right now." });
  }
};
