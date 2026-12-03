const videoId = /^[A-Za-z0-9_-]{11}$/;
export const MAX_REPLAY_TITLE = 160;

export function youtubeWatchUrl(id: string) {
  return "https://www.youtube.com/watch?v=" + encodeURIComponent(id);
}

function parseVideoLink(value: string) {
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
  return id && videoId.test(id) ? id : null;
}

export function parseRecordingLinks(input: string): string[] | null {
  const ids = new Set<string>();
  for (const line of input.split(/\r?\n/)) {
    const value = line.trim();
    if (!value) continue;
    const id = parseVideoLink(value);
    if (!id) return null;
    ids.add(id);
  }
  return [...ids];
}

export type ReplayInput = { title: string; url: string };

export function parseTitledReplays(input: unknown) {
  if (!Array.isArray(input)) throw new Error("Provide a list of recordings.");
  const titles = new Map<string, string>();
  for (const [index, row] of input.entries()) {
    const title = typeof row?.title === "string" ? row.title.trim() : "";
    if (!title || title.length > MAX_REPLAY_TITLE)
      throw new Error(
        `Enter a title of up to ${MAX_REPLAY_TITLE} characters for recording ${index + 1}.`,
      );
    const url = typeof row.url === "string" ? row.url.trim() : "";
    const id = /\s/.test(url) ? null : parseVideoLink(url);
    if (!id)
      throw new Error(
        `Enter an HTTPS YouTube video link for recording ${index + 1}.`,
      );
    if (titles.has(id))
      throw new Error(
        `Recording ${index + 1} repeats a video already in this session.`,
      );
    titles.set(id, title);
  }
  return { ids: [...titles.keys()], titles: Object.fromEntries(titles) };
}
