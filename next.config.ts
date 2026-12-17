import type { NextConfig } from "next";

/**
 * Pages from the old WordPress site, sent to the closest page here.
 * `moved` is permanent. `parked` is temporary: the articles and French pages may come back.
 */
const moved: Record<string, string> = {
  "/athletic-therapy": "/programs/rehab",
  "/personal-training": "/programs/training",
  "/virtual-booking": "/programs/training",
  "/mma-training": "/programs",
  "/book": "/contact",
  "/book-an-appointment": "/contact",
  "/press": "/about",
  "/thanks": "/",
};
const parked: Record<string, string> = {
  "/a-guide-to-pre-and-post-workout-nutrition": "/programs/nutrition",
  "/the-fundamentals-of-building-a-balanced-workout-routine": "/programs/training",
  "/why-an-mma-infused-program-will-get-you-results-fast": "/programs/training",
  "/blog": "/",
  "/fr/therapeute-du-sport": "/programs/rehab",
  "/fr/entrainement-personnel": "/programs/training",
  "/fr/reservation-virtuelle": "/programs/training",
  "/fr/formation-mma": "/programs",
  "/fr/prenez-rendez-vous": "/contact",
  "/fr/contact": "/contact",
  "/fr/presse": "/about",
  "/fr/guide-sur-la-nutrition-avant-et-apres-lentrainement": "/programs/nutrition",
  "/fr/les-principes-fondamentaux-pour-creer-une-routine-dentrainement-equilibree": "/programs/training",
  "/fr/pourquoi-un-programme-infuse-de-mma-vous-donnera-des-resultats-rapidement": "/programs/training",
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
