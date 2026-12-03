import type {
  DirectoryMember,
  PortalState,
  PortalSession,
} from "./portal-types";
import type {
  MemberAccessChange,
  MemberAccessRequest,
  MemberDetail,
} from "./member-management";
import type { Locale } from "./language";
import { nextSession } from "./schedule";
export const DAY = 86400000;
export const CUTOFF = 2 * DAY;
export const LIVE_WINDOW = 60 * 60 * 1000;
export const previewKey = "systemicnur.portal.preview.v2";
export const publicDemo = "https://www.youtube.com/watch?v=gMLgzHOp3p4";
const profiles = ["buyer", "member", "expired", "free"];
type Preview = PortalState & {
  version: 1;
  receipts: unknown[];
  memberHistory?: Record<string, MemberAccessChange[]>;
};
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
    recording: "",
    recordingCount: 1,
    recordingLinks: [publicDemo],
    recordingTitles: ["Playbook workflow"],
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
      ) {
        // Older previews stored the sample YouTube URL in the private-file slot.
        const sample = (s.sessions as PortalSession[]).find(
          (session) => session.id === "sample-recording",
        );
        if (sample?.recording === publicDemo) {
          const links = sample.recordingLinks ?? [];
          const titles = links.map(
            (_, index) => sample.recordingTitles?.[index] ?? "",
          );
          if (!links.includes(publicDemo)) {
            links.push(publicDemo);
            titles.push("Playbook workflow");
          }
          sample.recordingLinks = links;
          sample.recordingTitles = titles;
          sample.recordingCount = links.length;
          sample.recording = "";
          persist(s);
        }
        return s;
      }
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
export function previewDirectoryMember(
  id: string,
  account: PortalState["accounts"][string],
): DirectoryMember {
  return {
    id,
    email: id + "@example.test",
    verified: true,
    is_admin: false,
    joined_at: "",
    member_until: account.expires
      ? new Date(account.expires).toISOString()
      : null,
    owns_playbook: account.ownsBook,
  };
}

export function previewMemberDetail(
  id: string,
  state = readPreview(),
): MemberDetail {
  return {
    member: previewDirectoryMember(id, state.accounts[id]),
    history: state.memberHistory?.[id] ?? [],
  };
}

export function changePreviewAccess(
  id: string,
  request: MemberAccessRequest,
): MemberDetail {
  const updated = updatePreview((state) => {
    const { member, history } = previewMemberDetail(id, state);
    if (history.some((entry) => entry.id === request.requestId)) return;
    const now = Date.now();
    const account = state.accounts[id];
    if (
      request.expectedUntil !== member.member_until ||
      request.expectedBook !== account.ownsBook ||
      (request.action === "end" && account.expires <= now) ||
      (request.action === "grant_book" && account.ownsBook) ||
      (request.action === "revoke_book" && !account.ownsBook)
    ) {
      throw Object.assign(new Error("Member access changed."), { status: 409 });
    }
    switch (request.action) {
      case "extend":
        account.expires = Math.max(now, account.expires) + 30 * DAY;
        break;
      case "end":
        account.expires = now;
        break;
      case "grant_book":
      case "revoke_book":
        account.ownsBook = request.action === "grant_book";
        break;
    }
    state.memberHistory ??= {};
    state.memberHistory[id] = [
      {
        id: request.requestId,
        action: request.action,
        reason: request.reason,
        created_at: new Date(now).toISOString(),
        actor_email: "coach@example.test",
        member_until: account.expires
          ? new Date(account.expires).toISOString()
          : null,
        owns_playbook: account.ownsBook,
      },
      ...history,
    ];
  });
  return previewMemberDetail(id, updated);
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
