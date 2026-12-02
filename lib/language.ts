export type Locale = "bn" | "en";
export type Localized = { locale?: Locale };
export function localPath(path: string, locale: Locale) {
  if (locale !== "en" || !path.startsWith("/") || path.startsWith("//"))
    return path;
  return path === "/" ? "/en" : "/en" + path;
}
export function languageAlternates(path: string, locale: Locale) {
  return {
    canonical: localPath(path, locale),
    languages: { bn: path, en: localPath(path, "en"), "x-default": path },
  };
}
