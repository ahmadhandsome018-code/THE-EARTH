const ALLOWED_ASSETS = new Set(["jacaranda_tree", "quiver_tree_02"]);
const API_USER_AGENT = "THE-EARTH-3D/1.0 (https://the-earth-d3b.pages.dev; Poly Haven asset integration)";

export async function onRequestGet({ params }) {
  const id = String(params.id || "").toLowerCase();
  if (!ALLOWED_ASSETS.has(id)) {
    return new Response("Asset not allowed", { status: 404 });
  }

  try {
    const upstream = await fetch(`https://api.polyhaven.com/files/${encodeURIComponent(id)}`, {
      headers: {
        "User-Agent": API_USER_AGENT,
        Accept: "application/json"
      },
      cf: { cacheEverything: true, cacheTtl: 21600 }
    });

    if (!upstream.ok) {
      return new Response("Poly Haven metadata service is unavailable", {
        status: 502,
        headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" }
      });
    }

    const body = await upstream.text();
    JSON.parse(body);

    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=21600, s-maxage=21600",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch (error) {
    return new Response("Could not read Poly Haven asset metadata", {
      status: 502,
      headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" }
    });
  }
}
