import type { MetadataRoute } from "next";
import { site } from "@/content/site";

/** The admin isn't blocked here: its pages are marked noindex, and Google has to be able to read that. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/portal/"] },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
