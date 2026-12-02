import { languageAlternates, localPath } from "../lib/language";
export default function sitemap() {
  const routes = [
    "/",
    "/live",
    "/playbook",
    "/membership",
    "/consultation",
    "/masterclass",
    "/results",
    "/about",
    "/news/ai-playbook-v3",
    "/free-courses",
  ];
  const origin = "https://systemicnur.com";
  return routes.flatMap((p) =>
    (["bn", "en"] as const).map((locale) => ({
      url: origin + localPath(p, locale),
      alternates: {
        languages: Object.fromEntries(
          Object.entries(languageAlternates(p, locale).languages).map(
            ([lang, path]) => [lang, origin + path],
          ),
        ),
      },
    })),
  );
}
