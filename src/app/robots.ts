import type { MetadataRoute } from "next";

const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private areas and personal pages must not be indexed
      disallow: ["/admin", "/admin-login", "/api/", "/payment", "/status", "/photo-card/", "/success"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
