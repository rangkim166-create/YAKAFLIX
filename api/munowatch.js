// YAKAFLIX MunoWatch public-catalogue availability check.
// MunoWatch currently exposes a sign-in page rather than a public catalogue.
// This endpoint checks only public pages; it never signs in or accesses protected APIs/media.
const ORIGIN = "https://munowatch.com";
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; YAKAFLIX-Catalogue/1.0)",
  "Accept": "text/html,application/xhtml+xml"
};

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=900");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  try {
    const response = await fetch(ORIGIN + "/", {
      headers: HEADERS,
      redirect: "follow",
      signal: AbortSignal.timeout(10000)
    });
    const html = await response.text();
    const loginGated = /href=["'][^"']*\/login|\bLog\s*In\b|\bSign\s*In\b/i.test(html) &&
      !/href=["'][^"']*\/(?:movies|series)(?:["'?/])/i.test(html);
    return res.status(200).json({
      provider: "MunoWatch",
      source: ORIGIN,
      sourceUrl: ORIGIN + "/",
      catalogueAvailable: !loginGated && response.ok,
      titles: [],
      status: loginGated
        ? "MunoWatch's public homepage directs visitors to sign in; no public catalogue feed was exposed."
        : "A public catalogue page may be available, but a supported listing feed has not yet been verified.",
      requiresPartnerFeed: true,
      note: "No account, protected API, video, or download endpoints are accessed."
    });
  } catch (error) {
    return res.status(502).json({
      provider: "MunoWatch",
      catalogueAvailable: false,
      titles: [],
      status: "MunoWatch public site could not be reached right now.",
      detail: String(error.message || error).slice(0, 180)
    });
  }
};
