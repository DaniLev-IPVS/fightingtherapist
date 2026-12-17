import type { NextConfig } from "next";

/**
 * Pages from the old WordPress site, sent to the closest page here.
 * `moved` is permanent. `parked` is temporary: the articles and French pages may come back.
 */
const moved: Record<string, string> = {
  "/athletic-therapy": "/programs/rehab",
  "/personal-training": "/programs/nutrition",
  "/virtual-booking": "/programs/nutrition",
  "/mma-training": "/programs",
  "/book": "/contact",
  "/book-an-appointment": "/contact",
  "/press": "/about",
  "/thanks": "/",
};
const parked: Record<string, string> = {
  "/a-guide-to-pre-and-post-workout-nutrition": "/programs/nutrition",
  "/the-fundamentals-of-building-a-balanced-workout-routine": "/programs/nutrition",
  "/why-an-mma-infused-program-will-get-you-results-fast": "/programs/nutrition",
  "/blog": "/",
  "/fr/therapeute-du-sport": "/programs/rehab",
  "/fr/entrainement-personnel": "/programs/nutrition",
  "/fr/reservation-virtuelle": "/programs/nutrition",
  "/fr/formation-mma": "/programs",
  "/fr/prenez-rendez-vous": "/contact",
  "/fr/contact": "/contact",
  "/fr/presse": "/about",
  "/fr/guide-sur-la-nutrition-avant-et-apres-lentrainement": "/programs/nutrition",
  "/fr/les-principes-fondamentaux-pour-creer-une-routine-dentrainement-equilibree": "/programs/nutrition",
  "/fr/pourquoi-un-programme-infuse-de-mma-vous-donnera-des-resultats-rapidement": "/programs/nutrition",
  "/fr/:path*": "/",
};
const toRedirects = (map: Record<string, string>, permanent: boolean) =>
  Object.entries(map).map(([source, destination]) => ({ source, destination, permanent }));

/** One address for the site: the www and vercel.app copies go to fightingtherapist.com. */
const oneHost = ["www\\.fightingtherapist\\.com", "fightingtherapist\\.vercel\\.app"].map((host) => ({
  source: "/:path((?!api/|_next/).*)",
  has: [{ type: "host" as const, value: host }],
  destination: "https://fightingtherapist.com/:path",
  permanent: true,
}));

const nextConfig: NextConfig = {
  redirects: async () => [...oneHost, ...toRedirects(moved, true), ...toRedirects(parked, false)],
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    qualities: [75, 85],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
