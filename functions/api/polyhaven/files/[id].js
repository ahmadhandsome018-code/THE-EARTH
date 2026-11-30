const ALLOWED_ASSETS = new Set([
  "jacaranda_tree",
  "quiver_tree_02"
]);

const API_USER_AGENT =
  "THE-EARTH-3D/1.0 (https://the-earth-d3b.pages.dev; Poly Haven integration)";

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": status === 200
        ? "public, max-age=21600, s-maxage=21600"
        : "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export async function onRequestGet({ params }) {
  const id = String(params.id || "").toLowerCase();

  if (!ALLOWED_ASSETS.has(id)) {
    return jsonResponse({ error: "Asset not allowed" }, 404);
  }

  try {
    const upstream = await fetch(
      `https://api.polyhaven.com/files/${encodeURIComponent(id)}`,
      {
        headers: {
          "User-Agent": API_USER_AGENT,
          "Accept": "application/json"
        },
        cf: {
          cacheEverything: true,
          cacheTtl: 21600
        }
      }
    );

    if (!upstream.ok) {
      return jsonResponse({
        error: "Poly Haven metadata service unavailable"
      }, 502);
    }

    const data = await upstream.json();

    // البحث عن نسخ glTF المتاحة
    const gltfFormats = data.gltf || {};
    const resolutions = Object.keys(gltfFormats);

    if (resolutions.length === 0) {
      return jsonResponse({
        asset: id,
        available: false,
        message: "This asset has no GLTF files in the API response.",
        availableFormats: Object.keys(data)
      }, 404);
    }

    const results = {};

    for (const resolution of resolutions) {
      const entry = gltfFormats[resolution]?.gltf;

      if (!entry || typeof entry.url !== "string") {
        continue;
      }

      const url = new URL(entry.url);

      // السماح فقط بخادم ملفات Poly Haven
      if (url.protocol !== "https:" ||
          url.hostname !== "dl.polyhaven.org") {
        continue;
      }

      results[resolution] = {
        url: entry.url,
        size: entry.size,
        md5: entry.md5,
        include: entry.include || {}
      };
    }

    if (Object.keys(results).length === 0) {
      return jsonResponse({
        asset: id,
        available: false,
        message: "No valid GLTF download links found."
      }, 404);
    }

    return jsonResponse({
      asset: id,
      available: true,
      format: "gltf",
      resolutions: results,
      poweredBy: "Poly Haven"
    });

  } catch (error) {
    return jsonResponse({
      error: "Could not process Poly Haven response"
    }, 502);
  }
}
