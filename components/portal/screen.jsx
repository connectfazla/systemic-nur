"use client";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  Clapperboard,
  LogOut,
  MessageSquare,
  Settings2,
  UserRound,
  PanelLeft,
} from "lucide-react";
import Link from "../locale-link";
import { AuthForm, useSession } from "./auth";
import { HomeView, QuestionView, Recordings, Library, Account } from "./member";
import { Admin, OrderList } from "./admin";
import { PortalContext, PortalNavLink, sections } from "./context";
import { authClient, portalRequest } from "../../lib/browser-portal";
import {
  readPreview,
  updatePreview,
  showSession,
  safeUrl,
  previewKey,
  CUTOFF,
} from "../../lib/portal-preview";

export default function PortalScreen({ locale, view = "home", demo = false }) {
  const session = useSession(),
    t = (bn, en) => (locale === "en" ? en : bn);
  if (!demo && session === undefined)
    return <p className="wrap portal-loading">{t("লোড হচ্ছে…", "Loading…")}</p>;
  if (!demo && !session)
    return <AuthForm locale={locale} returnPath={sections[view]} />;
  return (
    <Workspace
      key={(demo ? "demo" : session.user.id) + view}
      {...{ locale, view, demo, t }}
    />
  );
}
function Workspace({ locale, view, demo, t }) {
  const params = useSearchParams(),
    requested = params.get("view"),
    screen = demo && Object.hasOwn(sections, requested) ? requested : view;
  const [state, setState] = useState(null),
    [error, setError] = useState(""),
    [now, setNow] = useState(Date.now);
  const reload = useCallback(async () => {
    const data = demo
      ? readPreview()
      : await portalRequest(
          "/api/portal" + (screen === "admin" ? "?view=admin" : ""),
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
              "/api/portal" + (screen === "admin" ? "?view=admin" : ""),
            );
        if (alive) {
          setState(data);
          setError("");
          setNow(Date.now());
        }
      } catch (e) {
        if (alive) setError(e.message);
      }
    };
    sync();
    const poll = setInterval(() => {
      if (!document.hidden) sync();
    }, 30000);
    const storage = (e) => {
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
    if (!demo && screen === "account" && /^[0-9a-f]{28}$/.test(order || "")) {
      portalRequest("/api/portal", { action: "refreshOrder", id: order })
        .then(reload)
        .catch((e) => setError(e.message));
    }
  }, [order, demo, screen, reload]);
  async function run(d) {
    if (demo) {
      updatePreview((s) => {
        if (d.action === "session") {
          if (d.meeting && !safeUrl(d.meeting))
            throw new Error(t("HTTPS লিংক দিন।", "Enter an HTTPS link."));
          const item = s.sessions.find((x) => x.id === d.id) || {
            id: crypto.randomUUID(),
            recording: "",
          };
          Object.assign(item, {
            topic: d.topic,
            start: d.start,
            meeting: d.meeting,
          });
          if (!d.id) s.sessions.push(item);
        } else if (d.action === "select") {
          const q = s.questions.find(
            (q) => q.profile === d.profile && q.session === d.session,
          );
          if (q) q.selected = d.selected;
        } else if (d.action === "question") {
          const next = showSession(s, Date.now());
          if (
            next?.id !== d.session ||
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
  async function openAsset(kind, id) {
    try {
      if (demo) {
        const url = state.sessions.find((s) => s.id === id)?.recording;
        if (safeUrl(url)) location.assign(url);
        return;
      }
      const data = await portalRequest("/api/portal", {
        action: "asset",
        kind,
        id,
      });
      location.assign(data.url);
    } catch (e) {
      setError(e.message);
    }
  }
  async function upload(kind, file, session) {
    const { path, token } = await portalRequest("/api/portal", {
      action: "upload",
      kind,
      ext: file.name.split(".").pop().toLowerCase(),
    });
    const { error } = await authClient()
      .storage.from("sn-member-content")
      .uploadToSignedUrl(path, token, file);
    if (error) throw error;
    await run({ action: "publish", kind, path, session });
  }
  const tabs = [
    ["home", CalendarDays, t("মেম্বার হোম", "Member home")],
    ["question", MessageSquare, t("আমার প্রশ্ন", "My question")],
    ["recordings", Clapperboard, t("রেকর্ডিং", "Recordings")],
    ["library", BookOpen, t("আমার লাইব্রেরি", "My library")],
    ["account", UserRound, t("সদস্যপদ ও অর্ডার", "Membership & orders")],
  ];
  if (demo || state?.admin)
    tabs.push(["admin", Settings2, t("অ্যাডমিন ডেস্ক", "Admin desk")]);
  const props = { locale, t, state, now };
  return (
    <PortalContext.Provider value={{ demo, run, openAsset, upload }}>
      <div className="wrap portal-shell">
        <aside className="portal-rail">
          <div className="rail-title">
            <PanelLeft size={18} />
            Systemic Nur Members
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
                      t("মেয়াদোত্তীর্ণ ক্রেতা", "Expired member, owns Playbook"),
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
              <button
                className="portal-link"
                onClick={() => authClient().auth.signOut({ scope: "local" })}
              >
                <LogOut size={16} />
                {t("সাইন আউট", "Sign out")}
              </button>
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
            <HomeView {...props} />
          ) : screen === "question" ? (
            <QuestionView {...props} />
          ) : screen === "recordings" ? (
            <Recordings {...props} />
          ) : screen === "library" || screen === "reader" ? (
            <Library {...props} reader={screen === "reader"} />
          ) : screen === "admin" ? (
            <Admin {...props} />
          ) : (
            <>
              <Account {...props} />
              <OrderList {...props} orders={state.orders || []} />
            </>
          )}
        </div>
      </div>
    </PortalContext.Provider>
  );
}
