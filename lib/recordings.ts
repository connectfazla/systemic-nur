const videoId = /^[A-Za-z0-9_-]{11}$/;

export function youtubeWatchUrl(id: string) {
  return "https://www.youtube.com/watch?v=" + encodeURIComponent(id);
}

export function parseRecordingLinks(input: string): string[] | null {
  const ids = new Set<string>();
  for (const line of input.split(/\r?\n/)) {
    const value = line.trim();
    if (!value) continue;
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      return null;
    }
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      return null;
    let id: string | null = null;
    if (url.hostname === "youtu.be") {
      id = /^\/([\w-]{11})\/?$/.exec(url.pathname)?.[1] ?? null;
    } else if (
      ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)
    ) {
      id =
        url.pathname === "/watch"
          ? url.searchParams.get("v")
          : (/^\/(?:live|embed)\/([\w-]{11})\/?$/.exec(url.pathname)?.[1] ??
            null);
    }
    if (!id || !videoId.test(id)) return null;
    ids.add(id);
  }
  return [...ids];
}
