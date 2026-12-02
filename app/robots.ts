import { localPath } from "../lib/language";
export default function robots() {
  const privatePaths = ["/members$", "/members/", "/checkout", "/payment/"];
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: privatePaths.flatMap((path) => [path, localPath(path, "en")]),
    },
    sitemap: "https://systemicnur.com/sitemap.xml",
  };
}
