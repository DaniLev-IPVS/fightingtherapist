import type { MetadataRoute } from "next";
import { site } from "@/content/site";

/** Name and icons used when someone adds the site to their phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name,
    short_name: "Fighting Therapist",
    description: site.description,
    start_url: "/",
    display: "browser",
    background_color: "#0e1a2b",
    theme_color: "#0e1a2b",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
