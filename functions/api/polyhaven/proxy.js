const API_USER_AGENT = "THE-EARTH-3D/1.0 (https://the-earth-d3b.pages.dev; Poly Haven asset integration)";

export async function onRequestGet({ request }) {
  const requestUrl = new URL(request.url);
  const rawTarget = requestUrl.searchParams.get("url");

  if (!rawTarget || rawTarget.length > 3000) {
    return new Response("Missing or invalid asset URL", { status: 400 });
  }

  let target;
  try {
    target = new URL(rawTarget);
  } catch {
    return new Response("Invalid asset URL", { status: 400 });
  }

  // Strict allow-list: this endpoint cannot be used as a general-purpose proxy.
  if (
    target.protocol !== "https:" ||
    target.hostname !== "dl.polyhaven.org" ||
    target.username ||
    target.password ||
    !target.pathname.startsWith("/file/ph-assets/Models/")
  ) {
    return new Response("Asset host or path not allowed", { status: 403 });
  }

  try {
    const upstream = await fetch(target.href, {
      headers: { "User-Agent": API_USER_AGENT },
      cf: { cacheEverything: true, cacheTtl: 86400 }
    });

    if (!upstream.ok) {
      return new Response("Poly Haven asset download failed", {
        status: upstream.status === 404 ? 404 : 502,
        headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" }
      });
    }

    const sizeHeader = upstream.headers.get("Content-Length");
    if (sizeHeader && Number(sizeHeader) > 60 * 1024 * 1024) {
      return new Response("Asset file is larger than the game download limit", { status: 413 });
    }

    const headers = new Headers();
    headers.set("Content-Type", upstream.headers.get("Content-Type") || "application/octet-stream");
    headers.set("Cache-Control", "public, max-age=86400, s-maxage=86400");
    headers.set("X-Content-Type-Options", "nosniff");

    if (sizeHeader) headers.set("Content-Length", sizeHeader);

    return new Response(upstream.body, { status: 200, headers });
  } catch (error) {
    return new Response("Could not download Poly Haven asset", {
      status: 502,
      headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" }
    });
  }
}
