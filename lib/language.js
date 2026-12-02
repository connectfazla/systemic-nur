export function localPath(path, locale) {
  if (locale !== "en" || !path.startsWith("/") || path.startsWith("//"))
    return path;
  return path === "/" ? "/en" : "/en" + path;
}
export function languageAlternates(path, locale) {
  return {
    canonical: localPath(path, locale),
    languages: { bn: path, en: localPath(path, "en"), "x-default": path },
  };
}
