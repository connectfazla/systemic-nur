"use client";
import { Button } from "@base-ui/react/button";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  Clapperboard,
  LogOut,
  MessageSquare,
  UserRound,
  Languages,
  type LucideIcon,
} from "lucide-react";
import Link from "../locale-link";
import { Brand } from "../brand";
import { AuthForm, useSession } from "./auth";
import { HomeView, QuestionView, Recordings, Library, Account } from "./member";
import { EmailPreference } from "./email-preference";
import { Admin, OrderList } from "./admin";
import {
  PortalContext,
  PortalNavLink,
  sections,
  type PortalView,
} from "./context";
import type { Locale } from "../../lib/language";
import type {
  AssetKind,
  PortalAction,
  PortalState,
  Translate,
} from "../../lib/portal-types";
import { authClient, portalRequest } from "../../lib/browser-portal";
import { parseRecordingLinks, parseTitledReplays, youtubeWatchUrl } from "../../lib/recordings";
import {
  readPreview,
  updatePreview,
  showSession,
  safeUrl,
  previewKey,
  CUTOFF,
} from "../../lib/portal-preview";

type ScreenProps = { locale: Locale; view?: PortalView; demo?: boolean };

export default function PortalScreen({
  locale,
  view = "home",
  demo = false,
}: ScreenProps) {
  const session = useSession();
  const t: Translate = (bn, en) => (locale === "en" ? en : bn);
  if (!demo && session === undefined)
    return <p className="wrap portal-loading">{t("লোড হচ্ছে…", "Loading…")}</p>;
  if (!demo && !session)
    return <AuthForm locale={locale} returnPath={sections[view]} />;
  return (
    <Workspace
      key={(demo ? "demo" : session?.user.id) + view}
      {...{ locale, view, demo, t }}
    />
  );
}
type MemberView = Exclude<PortalView, "admin">;
function isMemberView(value: string | null): value is MemberView {
  return value !== null && value !== "admin" && Object.hasOwn(sections, value);
}

function Workspace({
  locale,
  view,
  demo,
  t,
}: Required<ScreenProps> & { t: Translate }) {
  const params = useSearchParams(),
    requested = params.get("view"),
    screen =
      demo && view !== "admin" && isMemberView(requested) ? requested : view;
  const [state, setState] = useState<PortalState | null>(null),
    [error, setError] = useState(""),
    [now, setNow] = useState(Date.now);
  const reload = useCallback(async () => {
    const data = demo
      ? readPreview()
      : await portalRequest(
          screen === "admin" ? "/api/portal?view=admin" : "/api/portal",
        );
    setState(data);
    setNow(Date.now());
  }, [demo, screen]);
  useEffect(() => {
    let alive = true;
    const sync = async () => {
      try {
        const data = demo
          ? readPreview()
          : await portalRequest(
              screen === "admin" ? "/api/portal?view=admin" : "/api/portal",
            );
        if (alive) {
          setState(data);
          setError("");
          setNow(Date.now());
        }
      } catch (e) {
        if (alive) {
          if (screen === "admin") setState(null);
          setError(e instanceof Error ? e.message : String(e));
        }
      }
    };
    sync();
    const poll = setInterval(() => {
      if (!document.hidden) sync();
    }, 30000);
    const storage = (e: StorageEvent) => {
      if (!e.key || e.key === previewKey) sync();
    };
    window.addEventListener("focus", sync);
    if (demo) {
      window.addEventListener("portal-preview-change", sync);
      window.addEventListener("storage", storage);
    }
    return () => {
      alive = false;
      clearInterval(poll);
      window.removeEventListener("focus", sync);
      window.removeEventListener("portal-preview-change", sync);
      window.removeEventListener("storage", storage);
    };
  }, [demo, screen]);
  const order = params.get("order");
  useEffect(() => {
    if (
      !demo &&
      screen === "account" &&
      order &&
      /^[0-9a-f]{28}$/.test(order)
    ) {
      portalRequest("/api/portal", { action: "refreshOrder", id: order })
        .then(reload)
        .catch((e) => setError(e instanceof Error ? e.message : String(e)));
    }
  }, [order, demo, screen, reload]);
  async function run(d: PortalAction) {
    if (demo) {
      updatePreview((s) => {
        if (d.action === "session") {
          if (d.meeting && !safeUrl(d.meeting))
            throw new Error(t("HTTPS লিংক দিন।", "Enter an HTTPS link."));
          const videos =
            d.recordings === undefined
              ? undefined
              : parseRecordingLinks(d.recordings);
          if (videos === null)
            throw new Error(
              t(
                "প্রতি লাইনে একটি YouTube লিংক দিন।",
                "Enter one YouTube link per line.",
              ),
            );
          const existing = s.sessions.find((x) => x.id === d.id);
          const links = videos?.map(youtubeWatchUrl);
          const details = {
            topic: d.topic,
            start: d.start,
            meeting: d.meeting,
            ...(links
              ? {
                  recordingCount: links.length,
                  recordingLinks: links,
                  recordingTitles: links.map((url) => {
                    const index = existing?.recordingLinks?.indexOf(url) ?? -1;
                    return existing?.recordingTitles?.[index] ?? "";
                  }),
                  recordingRevision:
                    (existing?.recordingRevision ?? 0) +
                    Number(
                      JSON.stringify(links) !==
                        JSON.stringify(existing?.recordingLinks ?? []),
                    ),
                }
              : {}),
          };
          if (existing) Object.assign(existing, details);
          else if (!d.id)
            s.sessions.push({
              ...details,
              id: crypto.randomUUID(),
              recording: "",
            });
        } else if (d.action === "recordings") {
          const session = s.sessions.find((x) => x.id === d.session);
          if (!session || (session.recordingRevision ?? 0) !== d.revision)
            throw new Error(
              t(
                "রেকর্ডিং বদলেছে। সংরক্ষিত তালিকাটি আবার লোড করুন।",
                "The recordings changed. Reload the saved recordings before editing again.",
              ),
            );
          const { ids, titles } = parseTitledReplays(d.replays);
          session.recordingCount = ids.length;
          session.recordingLinks = ids.map(youtubeWatchUrl);
          session.recordingTitles = ids.map((id) => titles[id]);
          session.recordingRevision = d.revision + 1;
        } else if (d.action === "emailPreference") {
          s.accounts[s.profile].contentUpdates = d.enabled;
        } else if (d.action === "select") {
          const q = s.questions.find(
            (q) => q.profile === d.profile && q.session === d.session,
          );
          if (q) q.selected = d.selected;
        } else if (d.action === "question") {
          const next = showSession(s, Date.now());
          if (
            !next ||
            next.id !== d.session ||
            Date.now() >= next.start - CUTOFF ||
            s.accounts[s.profile].expires <= Date.now()
          )
            throw new Error(t("প্রশ্ন জমা বন্ধ।", "Submissions are closed."));
          const existing = s.questions.find(
            (q) => q.session === d.session && q.profile === s.profile,
          );
          const q = {
            text: d.text,
            session: d.session,
            profile: s.profile,
            updated: Date.now(),
            selected: false,
          };
          if (existing) Object.assign(existing, q);
          else s.questions.push(q);
        }
      });
    } else await portalRequest("/api/portal", d);
    await reload();
  }
  async function openAsset(
    kind: AssetKind,
    id?: string,
    recordingIndex?: number,
  ) {
    try {
      const displayed = state?.sessions.find((s) => s.id === id);
      const recordingRevision =
        recordingIndex === undefined
          ? undefined
          : (displayed?.recordingRevision ?? 0);
      if (demo) {
        const preview = readPreview();
        const session = preview.sessions.find((s) => s.id === id);
        if (
          kind === "recording" &&
          (preview.accounts[preview.profile].expires <= Date.now() ||
            !session ||
            session.start > Date.now())
        )
          throw new Error(
            t("রেকর্ডিংটি এখন দেখা যাবে না।", "This recording is unavailable."),
          );
        if (
          recordingRevision !== undefined &&
          recordingRevision !== (session?.recordingRevision ?? 0)
        )
          throw new Error(
            t(
              "রেকর্ডিং বদলেছে। পেজ রিফ্রেশ করে আবার বেছে নিন।",
              "The recordings changed. Refresh the page and choose your replay again.",
            ),
          );
        const url = safeUrl(
          recordingIndex === undefined
            ? session?.recording
            : session?.recordingLinks?.[recordingIndex],
        );
        if (url) location.assign(url);
        return;
      }
      const data = await portalRequest("/api/portal", {
        action: "asset",
        kind,
        id,
        recordingIndex,
        recordingRevision,
      });
      location.assign(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  async function upload(kind: AssetKind, file: File, session?: string) {
    const client = authClient();
    if (!client) throw new Error("The account service is unavailable.");
    const { path, token } = await portalRequest("/api/portal", {
      action: "upload",
      kind,
      ext: file.name.split(".").pop()?.toLowerCase() ?? "",
    });
    const { error } = await client.storage
      .from("sn-member-content")
      .uploadToSignedUrl(path, token, file);
    if (error) throw error;
    await run({ action: "publish", kind, path, session });
  }
  const tabs: [MemberView, LucideIcon, string][] = [
    ["home", CalendarDays, t("মেম্বার হোম", "Member home")],
    ["question", MessageSquare, t("আমার প্রশ্ন", "My question")],
    ["recordings", Clapperboard, t("রেকর্ডিং", "Recordings")],
    ["library", BookOpen, t("আমার লাইব্রেরি", "My library")],
    ["account", UserRound, t("সদস্যপদ ও অর্ডার", "Membership & orders")],
  ];
  const props = { locale, t, now };
  return (
    <PortalContext.Provider value={{ demo, run, openAsset, upload, reload }}>
      {screen === "admin" ? (
        state && (demo || state.admin) ? (
          <Admin {...props} state={state} error={error} />
        ) : (
          <section className="wrap portal-loading">
            <h1>{t("অ্যাডমিন প্যানেল", "Admin panel")}</h1>
            <p role={error ? "alert" : "status"}>
              {error || t("লোড হচ্ছে…", "Loading…")}
            </p>
            <PortalNavLink locale={locale} href={sections.home}>
              {t("মেম্বার হোম", "Member home")}
            </PortalNavLink>
          </section>
        )
      ) : (
        <div className="member-workspace">
          <div className="member-bar">
            <div className="wrap">
              <Link locale={locale} href="/" aria-label="Systemic Nur">
                <Brand />
              </Link>
              <span>{t("সদস্য পোর্টাল", "Member portal")}</span>
              <Link
                locale={locale === "en" ? "bn" : "en"}
                href={
                  (demo ? "/members/preview" : sections[screen]) +
                  (params.size ? "?" + params.toString() : "")
                }
              >
                <Languages size={16} />
                {locale === "en" ? "বাংলা" : "English"}
              </Link>
            </div>
          </div>
          <div className="wrap portal-shell">
            <aside className="portal-rail">
              <div className="rail-title">
                {t("আমার অ্যাকাউন্ট", "My account")}
              </div>
              <nav aria-label={t("পোর্টাল মেনু", "Portal navigation")}>
                {tabs.map(([v, Icon, label]) => (
                  <PortalNavLink
                    key={v}
                    locale={locale}
                    href={sections[v]}
                    aria-current={
                      screen === v || (v === "library" && screen === "reader")
                        ? "page"
                        : undefined
                    }
                  >
                    <Icon size={18} />
                    {label}
                  </PortalNavLink>
                ))}
              </nav>
              {demo && state ? (
                <details className="preview-settings">
                  <summary>{t("ডেমো অ্যাকাউন্ট", "Demo account")}</summary>
                  <label className="field">
                    {t("নমুনা প্রোফাইল", "Sample profile")}
                    <select
                      value={state.profile}
                      onChange={(e) => {
                        const profile = e.target.value;
                        updatePreview((s) => {
                          s.profile = profile;
                        });
                      }}
                    >
                      {[
                        ["buyer", t("Playbook ক্রেতা", "Playbook buyer")],
                        ["member", t("শুধু সদস্য", "Member only")],
                        [
                          "expired",
                          t(
                            "মেয়াদোত্তীর্ণ ক্রেতা",
                            "Expired member, owns Playbook",
                          ),
                        ],
                        ["free", t("ফ্রি অ্যাকাউন্ট", "Free account")],
                      ].map(([v, l]) => (
                        <option value={v} key={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </label>
                </details>
              ) : (
                !demo && (
                  <Button
                    className="portal-link"
                    onClick={() =>
                      authClient()?.auth.signOut({ scope: "local" })
                    }
                  >
                    <LogOut size={16} />
                    {t("সাইন আউট", "Sign out")}
                  </Button>
                )
              )}
            </aside>
            <div className="portal-main">
              {error && (
                <p role="alert" className="portal-error">
                  {error}
                </p>
              )}
              {!state ? (
                <>
                  <h1>{t("মেম্বার পোর্টাল", "Member portal")}</h1>
                  {!error && <p>{t("লোড হচ্ছে…", "Loading…")}</p>}
                  <Link locale={locale} href="/members/portal">
                    {t("মেম্বার হোম", "Member home")}
                  </Link>
                </>
              ) : screen === "home" ? (
                <HomeView {...props} state={state} />
              ) : screen === "question" ? (
                <QuestionView {...props} state={state} />
              ) : screen === "recordings" ? (
                <Recordings {...props} state={state} />
              ) : screen === "library" || screen === "reader" ? (
                <Library
                  {...props}
                  state={state}
                  reader={screen === "reader"}
                />
              ) : (
                <>
                  <Account {...props} state={state} />
                  <EmailPreference
                    t={t}
                    enabled={
                      state.accounts[state.profile].contentUpdates ?? true
                    }
                  />
                  <OrderList {...props} orders={state.orders || []} />
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </PortalContext.Provider>
  );
}
