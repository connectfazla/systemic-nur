"use client";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Clapperboard,
  Languages,
  LayoutDashboard,
  Mail,
  Settings2,
  LogOut,
  ReceiptText,
  UsersRound,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import Link from "../locale-link";
import { Brand } from "../brand";
import { PortalNavLink, sections } from "./context";
import { authClient, portalRequest } from "../../lib/browser-portal";
import "./admin.css";
import EmailAdmin from "./email-admin";
import { Overview } from "./overview";
import { Directory } from "./directory";
import { RecordingEditor } from "./recording-editor";
import { EditionEditor } from "./edition-editor";
import { Button } from "@base-ui/react/button";
import { Input } from "@base-ui/react/input";
import type {
  AssetKind,
  MemberViewProps,
  OrderSummary,
  PortalSession,
  Translate,
} from "../../lib/portal-types";
import type { PortalControls } from "./context";
import { useEffect, useState } from "react";
import { usePortal } from "./context";
import { formatDate } from "../../lib/portal-preview";
export function OrderList({
  orders,
  locale,
  t,
  staff = false,
  title,
  onRefresh,
}: Pick<MemberViewProps, "locale" | "t"> & {
  orders: OrderSummary[];
  staff?: boolean;
  title?: string;
  onRefresh?: () => void;
}) {
  const { run, demo } = usePortal();
  const [checking, setChecking] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  async function refresh(id: string) {
    setChecking(id);
    setNotice("");
    try {
      await run({ action: "refreshOrder", id });
      onRefresh?.();
      setNotice(
        t(
          "অর্ডারের সর্বশেষ অবস্থা দেখানো হচ্ছে।",
          "Showing the latest order status.",
        ),
      );
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    } finally {
      setChecking(null);
    }
  }
  return (
    <section className="portal-paper">
      <h2>
        {title ??
          (staff
            ? t("সাম্প্রতিক অর্ডার", "Recent orders")
            : t("আমার অর্ডার", "My orders"))}
      </h2>
      {!orders.length ? (
        <p>{t("এখনও কোনো অর্ডার নেই।", "No orders yet.")}</p>
      ) : (
        <ul className="order-list">
          {orders.map((o) => (
            <li key={o.id}>
              <div>
                <strong>
                  {o.product === "playbook"
                    ? "AI Playbook V4"
                    : "Systemic Nur Members"}
                </strong>
                <span>
                  {staff ? o.buyer_email + " · " : ""}
                  {formatDate(Date.parse(o.created_at), locale)} · BDT{" "}
                  {Number(o.amount).toLocaleString("en")}
                </span>
                <small>{o.id}</small>
              </div>
              <b>
                {
                  {
                    paid: t("পরিশোধিত", "Paid"),
                    pending: t("অপেক্ষমাণ", "Pending"),
                    creating: t("শুরু হয়েছে", "Started"),
                    review: t("যাচাই চলছে", "Under review"),
                    failed: t("ব্যর্থ", "Failed"),
                    cancelled: t("বাতিল", "Cancelled"),
                  }[o.status]
                }
              </b>
              {!demo &&
                ["pending", "review", "creating"].includes(o.status) && (
                  <Button
                    className="portal-link"
                    disabled={!!checking}
                    onClick={() => refresh(o.id)}
                  >
                    {t("পেমেন্ট যাচাই করুন", "Check payment status")}
                  </Button>
                )}
            </li>
          ))}
        </ul>
      )}
      <p role="status">{notice}</p>
    </section>
  );
}
function StaffOrders({
  locale,
  t,
  demo,
  path,
}: Pick<MemberViewProps, "locale" | "t"> & {
  demo: boolean;
  path: (id: string) => string;
}) {
  const filter =
    useSearchParams().get("filter") === "review" ? "review" : "all";
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<{
    orders: OrderSummary[];
    hasMore: boolean;
  }>();
  const [error, setError] = useState("");
  useEffect(() => {
    if (demo) return;
    let current = true;
    setResult(undefined);
    setError("");
    portalRequest(`/api/portal/orders?page=${page}&filter=${filter}`)
      .then((data) => {
        if (current) setResult(data);
      })
      .catch((e) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [filter, page, demo, refresh]);
  return (
    <div className="staff-orders">
      <nav
        className="order-filters"
        aria-label={t("অর্ডার ফিল্টার", "Order filters")}
      >
        {(["all", "review"] as const).map((value) => (
          <Link
            key={value}
            locale={locale}
            href={path("orders") + (value === "review" ? "&filter=review" : "")}
            aria-current={filter === value ? "page" : undefined}
            onClick={() => setPage(1)}
          >
            {value === "all"
              ? t("সব অর্ডার", "All orders")
              : t("যাচাই প্রয়োজন", "Under review")}
          </Link>
        ))}
      </nav>
      {error ? (
        <p role="alert">
          {error}{" "}
          <button
            className="portal-link"
            onClick={() => setRefresh((n) => n + 1)}
          >
            {t("আবার চেষ্টা করুন", "Retry")}
          </button>
        </p>
      ) : result || demo ? (
        <OrderList
          orders={result?.orders ?? []}
          {...{ locale, t }}
          staff
          onRefresh={() => setRefresh((n) => n + 1)}
          title={
            filter === "review"
              ? t("যাচাইয়ের অপেক্ষায় থাকা অর্ডার", "Orders under review")
              : undefined
          }
        />
      ) : (
        <p role="status">{t("অর্ডার লোড হচ্ছে…", "Loading orders…")}</p>
      )}
      {(page > 1 || result?.hasMore) && (
        <div className="actions">
          <button
            className="portal-link"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            {t("আগের পাতা", "Previous page")}
          </button>
          <button
            className="portal-link"
            disabled={!result?.hasMore}
            onClick={() => setPage(page + 1)}
          >
            {t("পরের পাতা", "Next page")}
          </button>
        </div>
      )}
    </div>
  );
}
export function Admin({
  locale,
  t,
  state,
  now,
  error,
}: MemberViewProps & { error: string }) {
  const { run, demo, upload, reload } = usePortal(),
    [chosen, choose] = useState("new"),
    [replaySession, setReplaySession] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const ordered = [...state.sessions].sort((a, b) => b.start - a.start),
    s = ordered.find((x) => x.id === chosen);
  const replay = ordered.find((x) => x.id === replaySession)
    ?? ordered.find((x) => x.start <= now) ?? ordered[0];
  const [filter, setFilter] = useState("");
  async function work(fn: () => Promise<void>, success = t("সংরক্ষিত হয়েছে।", "Saved.")) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await fn();
      setMessage(success);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  const title = (x: PortalSession) =>
    x.topic || t("প্রশ্নোত্তর সেশন", "Q&A session");
  const destinations = [
    {
      id: "overview",
      icon: LayoutDashboard,
      label: t("একনজরে", "Overview"),
      description: t(
        "সদস্যপদ, বিক্রি ও পরবর্তী সেশনের প্রস্তুতি দেখুন।",
        "Track membership, sales, and preparations for your next session.",
      ),
    },
    {
      id: "members",
      icon: UsersRound,
      label: t("সদস্য", "Members"),
      description: t(
        "অ্যাকাউন্ট খুঁজুন, সদস্যপদের মেয়াদ ও Playbook অ্যাক্সেস পরিচালনা করুন।",
        "Find an account, adjust membership or Playbook access, and review past changes.",
      ),
    },
    {
      id: "sessions",
      icon: CalendarDays,
      label: t("সেশন", "Sessions"),
      description: t(
        "সেশনের সময়, Google Meet লিংক ও প্রশ্ন পরিচালনা করুন।",
        "Schedule meetings and review questions.",
      ),
    },
    {
      id: "recordings",
      icon: Clapperboard,
      label: t("রেকর্ডিং", "Recordings"),
      description: t(
        "প্রতি সেশনের YouTube রেকর্ডিং যোগ করুন, নাম দিন ও ক্রম সাজান।",
        "Add, title, and order the YouTube replays for each session.",
      ),
    },
    {
      id: "playbook",
      icon: BookOpen,
      label: "Playbook",
      description: t(
        "ক্রেতাদের জন্য Markdown সংস্করণ ও অতিরিক্ত উপকরণ প্রকাশ করুন।",
        "Publish Markdown editions and manage materials for buyers.",
      ),
    },
    {
      id: "orders",
      icon: ReceiptText,
      label: t("অর্ডার", "Orders"),
      description: t(
        "পেমেন্ট যাচাই করুন ও পুরোনো কেনাকাটা যুক্ত করুন।",
        "Review payments and link earlier purchases to an account.",
      ),
    },
    {
      id: "email",
      icon: Mail,
      label: t("ইমেইল", "Email"),
      description: t(
        "ইমেইলের লেখা, পাঠানোর সেবা ও ডেলিভারি পরিচালনা করুন।",
        "Manage message templates, sending providers, and delivery history.",
      ),
    },
  ];
  const requested = useSearchParams().get("section");
  const current =
    destinations.find((item) => item.id === requested) ?? destinations[0];
  const path = (id: string) =>
    demo
      ? "/members/admin/preview?section=" + id
      : "/members/admin?section=" + id;
  return (
    <div className="admin-console">
      <aside className="console-rail">
        <Link href="/" locale={locale} className="console-brand">
          <Brand />
        </Link>
        <nav aria-label={t("অ্যাডমিন বিভাগ", "Admin sections")}>
          {destinations.map(({ id, icon: Icon, label }) => (
            <Link
              locale={locale}
              href={path(id)}
              key={id}
              aria-current={current.id === id ? "page" : undefined}
              onClick={() => setMessage("")}
            >
              <Icon size={19} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
        <div className="console-account">
          <PortalNavLink locale={locale} href={sections.home}>
            <ArrowUpRight size={17} />
            {t("মেম্বার পোর্টাল", "Member portal")}
          </PortalNavLink>
          <PortalNavLink locale={locale} href={sections.account}>
            <Settings2 size={17} /> {t("অ্যাকাউন্ট", "Account")}
          </PortalNavLink>
          {!demo && (
            <Button
              onClick={() => authClient()?.auth.signOut({ scope: "local" })}
            >
              <LogOut size={17} />
              {t("সাইন আউট", "Sign out")}
            </Button>
          )}
        </div>
      </aside>
      <div className="console-surface">
        <div className="console-bar">
          <div>
            {demo ? t("অ্যাডমিন প্রিভিউ", "Admin preview") : t("অ্যাডমিন প্যানেল", "Admin panel")}
            <ChevronRight size={14} />
            <strong>{current.label}</strong>
          </div>
          <Link
            href={path(current.id)}
            locale={locale === "en" ? "bn" : "en"}
            lang={locale === "en" ? "bn" : "en"}
          >
            <Languages size={16} />
            {locale === "en" ? "বাংলা" : "English"}
          </Link>
        </div>
        <div className="console-content">
          <header>
            <h1>{current.label}</h1>
            <p>{current.description}</p>
          </header>
          {error && (
            <p className="portal-error" role="alert">
              {error}
            </p>
          )}
          <p className="console-notice" role="status">
            {message}
          </p>
          {current.id === "overview" && (
            <Overview
              {...{ locale, t, state, now, demo, path }}
              selectSession={(id) => {
                choose(id);
                setFilter(id === "new" ? "" : id);
              }}
            />
          )}
          {current.id === "email" && <EmailAdmin />}
          {current.id === "members" && (
            <Directory {...{ state, now, locale, t, demo }} />
          )}
          {current.id === "recordings" && (
            <section className="portal-paper">
              {replay ? (
                <>
                  <label className="field">
                    {t("সেশন বেছে নিন", "Choose session")}
                    <select
                      value={replay.id}
                      disabled={busy}
                      onChange={(e) => {
                        setReplaySession(e.target.value);
                        setMessage("");
                      }}
                    >
                      {ordered.map((x) => (
                        <option key={x.id} value={x.id}>
                          {formatDate(x.start, locale, true)} · {title(x)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <RecordingEditor key={replay.id} session={replay} {...{ t, busy, work }} />
                </>
              ) : (
                <Link href={path("sessions")} locale={locale} className="portal-link">
                  {t("রেকর্ডিং যোগ করতে আগে সেশন তৈরি করুন", "Create a session to add recordings")}
                </Link>
              )}
            </section>
          )}
          {current.id === "sessions" && (
            <div className="console-columns">
              <section className="portal-paper">
                <h2>{t("সেশন পরিচালনা", "Manage sessions")}</h2>
                <label className="field">
                  {t("সেশন বেছে নিন", "Choose session")}
                  <select
                    value={chosen}
                    onChange={(e) => choose(e.target.value)}
                  >
                    <option value="new">{t("নতুন সেশন", "New session")}</option>
                    {ordered.map((x) => (
                      <option key={x.id} value={x.id}>
                        {formatDate(x.start, locale)} · {title(x)}
                      </option>
                    ))}
                  </select>
                </label>
                <form
                  key={chosen}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    work(async () => {
                      const start = Date.parse(f.get("start") + ":00+06:00");
                      await run({
                        action: "session",
                        id: s?.id,
                        topic: String(f.get("topic") || ""),
                        start,
                        meeting: String(f.get("meeting") || ""),
                      });
                    });
                  }}
                >
                  <label className="field">
                    {t("বিষয়", "Session topic")}
                    <Input
                      required
                      maxLength={160}
                      name="topic"
                      defaultValue={s ? title(s) : ""}
                    />
                  </label>
                  <div className="form-grid">
                    <label className="field">
                      {t("তারিখ ও সময় (ঢাকা)", "Date and time (Dhaka)")}
                      <input
                        type="datetime-local"
                        name="start"
                        required
                        defaultValue={
                          s
                            ? new Date(s.start + 21600000)
                                .toISOString()
                                .slice(0, 16)
                            : ""
                        }
                      />
                    </label>
                    <label className="field">
                      {t("Google Meet লিংক", "Google Meet link")}
                      <Input
                        type="url"
                        name="meeting"
                        placeholder="https://meet.google.com/…"
                        pattern="https://.+"
                        defaultValue={s?.meeting || ""}
                      />
                    </label>
                  </div>
                  <Button type="submit" className="action" disabled={busy}>
                    {t("সেশন সংরক্ষণ করুন", "Save session")}
                  </Button>
                </form>
              </section>
              <section className="portal-paper">
                <h2>{t("প্রশ্ন বাছাই", "Question queue")}</h2>
                <label className="field">
                  {t("সেশন অনুযায়ী দেখুন", "Filter by session")}
                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="">{t("সব সেশন", "All sessions")}</option>
                    {ordered.map((x) => (
                      <option key={x.id} value={x.id}>
                        {formatDate(x.start, locale)} · {title(x)}
                      </option>
                    ))}
                  </select>
                </label>
                {state.questions
                  .filter((q) => !filter || q.session === filter)
                  .map((q) => (
                    <div className="queue-row" key={q.session + q.profile}>
                      <p>{q.text}</p>
                      <small>{formatDate(q.updated, locale, true)}</small>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={q.selected}
                          disabled={busy}
                          onChange={(e) =>
                            work(() =>
                              run({
                                action: "select",
                                session: q.session,
                                profile: q.profile,
                                selected: e.target.checked,
                              }),
                            )
                          }
                        />
                        {t(
                          "আলোচনার জন্য নির্বাচিত (ব্যক্তিগত)",
                          "Selected for discussion (private)",
                        )}
                      </label>
                    </div>
                  ))}
                {!state.questions.some(
                  (q) => !filter || q.session === filter,
                ) && <p>{t("এখনও প্রশ্ন আসেনি।", "No questions yet.")}</p>}
              </section>
            </div>
          )}
          {current.id === "playbook" && (
            <div className="console-columns">
              <EditionEditor
                editions={state.editions ?? []}
                {...{ demo, t, reload }}
              />
              <section className="portal-paper">
                <h2>{t("সুরক্ষিত কনটেন্ট প্রকাশ", "Publish protected content")}</h2>
                {demo ? (
                  <p>
                    {t(
                      "লাইভ অ্যাডমিন অ্যাকাউন্ট থেকে সুরক্ষিত ফাইল আপলোড করা যায়।",
                      "Protected file uploads are available in the live admin account.",
                    )}
                  </p>
                ) : (
                  <PublishForm
                    {...{ t, busy }}
                    onPublish={(...args) => work(() => upload(...args))}
                  />
                )}
              </section>
            </div>
          )}
          {current.id === "orders" && (
            <div className="console-columns">
              {!demo && (
                <section className="portal-paper">
                  <h2>
                    {t("পুরোনো কেনাকাটা যুক্ত করুন", "Link an existing purchase")}
                  </h2>
                  <p>
                    {t(
                      "পুরোনো পেমেন্টের রসিদ যাচাই করে তথ্য দিন। একই ইমেইল যাচাই করা অ্যাকাউন্ট অ্যাক্সেস পাবে।",
                      "Check the original payment record first. Access is claimed by the verified account with the matching email.",
                    )}
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      work(() =>
                        run({
                          action: "legacy",
                          email: String(f.get("email") || ""),
                          reference: String(f.get("reference") || ""),
                          ownsBook: f.has("book"),
                          until: f.get("until")
                            ? f.get("until") + ":00+06:00"
                            : null,
                        }),
                      );
                    }}
                  >
                    <label className="field">
                      Email
                      <Input type="email" name="email" required />
                    </label>
                    <label className="field">
                      {t("পেমেন্ট রেফারেন্স", "Original payment reference")}
                      <Input name="reference" required maxLength={120} />
                    </label>
                    <label className="check">
                      <input type="checkbox" name="book" />
                      AI Playbook V4
                    </label>
                    <label className="field">
                      {t(
                        "সদস্যপদের শেষ সময় (ঢাকা, ঐচ্ছিক)",
                        "Membership expiry (Dhaka, optional)",
                      )}
                      <input type="datetime-local" name="until" />
                    </label>
                    <Button type="submit" className="action" disabled={busy}>
                      {t("কেনাকাটা যুক্ত করুন", "Link purchase")}
                    </Button>
                  </form>
                </section>
              )}
              <StaffOrders {...{ locale, t, demo, path }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
function PublishForm({
  t,
  busy,
  onPublish,
}: {
  t: Translate;
  busy: boolean;
  onPublish: PortalControls["upload"];
}) {
  const [kind, setKind] = useState<AssetKind>("video");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const file = f.get("file");
        if (file instanceof File) onPublish(kind, file);
      }}
    >
      <label className="field">
        {t("ফাইলের ধরন", "Material")}
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as AssetKind)}
        >
          <option value="workbook">Playbook PDF</option>
          <option value="video">
            {t("Playbook guided video", "Playbook guided video")}
          </option>
        </select>
      </label>
      <label className="field">
        {t("ফাইল", "File")}
        <input
          key={kind}
          type="file"
          name="file"
          required
          accept={kind === "workbook" ? ".pdf" : ".mp4,.webm"}
        />
      </label>
      <Button type="submit" className="action" disabled={busy}>
        {t("আপলোড ও প্রকাশ করুন", "Upload and publish")}
      </Button>
    </form>
  );
}
