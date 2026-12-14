import { authenticateAdminRequest } from "@/lib/admin-auth";
export async function handleAdminManifest(request: Request, env: Env): Promise<Response | null> {
  if (
    !["/manifest.webmanifest", "/api/v1/admin/pwa/manifest"].includes(new URL(request.url).pathname)
  )
    return null;
  const headers = {
    "cache-control": "private, no-store",
    "x-robots-tag": "noindex, nofollow",
    vary: "Cookie",
  };
  try {
    await authenticateAdminRequest(request, env);
    if (!["GET", "HEAD"].includes(request.method))
      return new Response(null, { status: 405, headers });
    const manifest = {
      id: "/admin",
      name: "Cutiuța Magică Admin",
      short_name: "Cutiuța Admin",
      description: "Administrarea magazinului Cutiuța Magică.",
      start_url: "/admin",
      scope: "/",
      display: "standalone",
      background_color: "#0b1120",
      theme_color: "#0b1120",
      lang: "ro",
      categories: ["business", "productivity"],
      prefer_related_applications: false,
      icons: [
        {
          src: new URL("/icon-192.png", env.PUBLIC_SITE_URL).href,
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        },
        {
          src: new URL("/icon-512.png", env.PUBLIC_SITE_URL).href,
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        },
        {
          src: new URL("/icon-512-maskable.png", env.PUBLIC_SITE_URL).href,
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
      shortcuts: [
        { name: "Comenzi", url: "/admin/orders" },
        { name: "Produse", url: "/admin/products" },
      ],
    };
    return new Response(request.method === "HEAD" ? null : JSON.stringify(manifest), {
      headers: { ...headers, "content-type": "application/manifest+json; charset=utf-8" },
    });
  } catch (e) {
    const status = e && typeof e === "object" && "statusCode" in e ? Number(e.statusCode) : 401;
    return new Response(null, { status, headers });
  }
}
