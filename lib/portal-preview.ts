import type { PortalState, PortalSession } from "./portal-types";
import type { Locale } from "./language";
import { nextSession } from "./schedule";
export const DAY = 86400000;
export const CUTOFF = 2 * DAY;
export const LIVE_WINDOW = 60 * 60 * 1000;
export const previewKey = "systemicnur.portal.preview.v2";
export const publicDemo = "https://www.youtube.com/watch?v=gMLgzHOp3p4";
const profiles = ["buyer", "member", "expired", "free"];
type Preview = PortalState & { version: 1; receipts: unknown[] };
let memory: Preview | undefined;

export function seedPreview(now = Date.now()): Preview {
  const sessions = [];
  let start = nextSession(new Date(now - LIVE_WINDOW)).getTime();
  for (let i = 0; i < 3; i++) {
    sessions.push({
      id: "session-" + start,
      start,
      topic: "",
      meeting: "",
      recording: "",
    });
    start = nextSession(new Date(start + 1)).getTime();
  }
  const past = nextSession(new Date(now - 24 * DAY)).getTime();
  sessions.push({
    id: "sample-recording",
    start: past,
    topic: "",
    meeting: "",
    recording: publicDemo,
  });
  return {
    version: 1,
    profile: "buyer",
    accounts: {
      free: { expires: 0, ownsBook: false },
      buyer: { expires: now + 30 * DAY, ownsBook: true },
      member: { expires: now + 12 * DAY, ownsBook: false },
      expired: { expires: now - DAY, ownsBook: true },
    },
    sessions,
    questions: [],
    receipts: [],
  };
}

export function readPreview(): Preview {
  try {
    const raw = localStorage.getItem(previewKey);
    if (raw) {
      const s = JSON.parse(raw);
      if (
        s.version === 1 &&
        profiles.includes(s.profile) &&
        profiles.every((p) => s.accounts?.[p]) &&
        Array.isArray(s.sessions) &&
        Array.isArray(s.questions) &&
        Array.isArray(s.receipts)
      )
        return s;
    }
  } catch {
    /* Private browsing can disable storage. */
  }
  if (!memory) {
    memory = seedPreview();
    persist(memory);
  }
  return memory;
}
function persist(value: Preview) {
  memory = value;
  try {
    localStorage.setItem(previewKey, JSON.stringify(value));
  } catch {
    /* The preview still works for this visit. */
  }
}
export function updatePreview(change: (state: Preview) => void) {
  const value = structuredClone(readPreview());
  change(value);
  persist(value);
  window.dispatchEvent(new Event("portal-preview-change"));
  return value;
}
export function showSession(
  s: PortalState,
  now: number,
): PortalSession | undefined {
  return s.sessions
    .filter((x) => x.start + LIVE_WINDOW > now)
    .sort((a, b) => a.start - b.start)[0];
}
export function formatDate(time: number, locale: Locale, withTime = false) {
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "bn-BD", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit", hour12: true } : {}),
  }).format(time);
}
export function safeUrl(raw: unknown) {
  if (typeof raw !== "string") return "";
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
}
