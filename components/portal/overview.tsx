"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import { portalRequest } from "../../lib/browser-portal";
import { DAY, formatDate, showSession } from "../../lib/portal-preview";
import type { AdminOverview, MemberViewProps } from "../../lib/portal-types";
import Link from "../locale-link";

export function Overview({
  locale,
  t,
  state,
  now,
  demo,
  path,
  selectSession,
}: MemberViewProps & {
  demo: boolean;
  path: (section: string) => string;
  selectSession: (id: string) => void;
}) {
  const [stats, setStats] = useState<AdminOverview>();
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (demo) return;
    let current = true;
    portalRequest("/api/portal/overview")
      .then((data) => {
        if (current) {
          setStats(data);
          setError("");
        }
      })
      .catch((err) => {
        if (current) setError(err.message);
      });
    return () => {
      current = false;
    };
  }, [demo, attempt, state]);
  const accounts = Object.values(state.accounts);
  const summary: AdminOverview | undefined = demo
    ? {
        active_members: accounts.filter((a) => a.expires > now).length,
        expiring_members: accounts.filter(
          (a) => a.expires > now && a.expires <= now + 7 * DAY,
        ).length,
        playbook_owners: accounts.filter((a) => a.ownsBook).length,
        revenue_30d: 0,
        paid_orders_30d: 0,
        review_orders: 0,
      }
    : stats;
  const format = new Intl.NumberFormat(locale === "en" ? "en-BD" : "bn-BD");
  const session = showSession(state, now);
  const questions = state.questions.filter((q) => q.session === session?.id);
  return (
    <div className="coach-overview">
      {error && (
        <p role="alert">
          {error}{" "}
          <button className="portal-link" onClick={() => retry(attempt + 1)}>
            {t("আবার চেষ্টা করুন", "Retry")}
          </button>
        </p>
      )}
      {!summary && !error && (
        <p role="status">{t("পরিসংখ্যান লোড হচ্ছে…", "Loading statistics…")}</p>
      )}
      {summary && (
        <dl className="coach-metrics">
          {[
            [
              t("সক্রিয় সদস্য", "Active members"),
              format.format(summary.active_members),
              t("বর্তমানে সেশনে যোগ দিতে পারেন", "Have session access today"),
            ],
            [
              t("Playbook ক্রেতা", "Playbook owners"),
              format.format(summary.playbook_owners),
              t("স্থায়ী লাইব্রেরি অ্যাক্সেস", "Have lifetime library access"),
            ],
            [
              t("পরিশোধিত বিক্রি", "Paid sales"),
              "৳" + format.format(summary.revenue_30d),
              t(
                "গত ৩০ দিনে পরিশোধিত অর্ডার",
                "Paid orders in the last 30 days",
              ) +
                " · " +
                format.format(summary.paid_orders_30d),
            ],
            [
              t("মেয়াদ শেষ হবে", "Expiring soon"),
              format.format(summary.expiring_members),
              t("আগামী ৭ দিনের মধ্যে", "Memberships ending within 7 days"),
            ],
          ].map(([label, value, detail]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {value}
                <small>{detail}</small>
              </dd>
            </div>
          ))}
        </dl>
      )}
      <div className="console-columns">
        <section className="portal-paper overview-session">
          <p className="session-meta">
            <CalendarDays size={18} />
            {t("পরবর্তী সেশন", "Next session")}
          </p>
          <h2>
            {session
              ? session.topic || t("Nur-এর সঙ্গে প্রশ্নোত্তর", "Live Q&A with Nur")
              : t("সেশন নির্ধারিত নেই", "No session scheduled")}
          </h2>
          {session && (
            <>
              <p>
                {formatDate(session.start, locale, true)} · {t("ঢাকা", "Dhaka")}
              </p>
              <dl className="overview-details">
                <div>
                  <dt>Google Meet</dt>
                  <dd>
                    {session.meeting
                      ? t("লিংক প্রস্তুত", "Link ready")
                      : t("লিংক যোগ করুন", "Link needed")}
                  </dd>
                </div>
                <div>
                  <dt>{t("জমা দেওয়া প্রশ্ন", "Submitted questions")}</dt>
                  <dd>{format.format(questions.length)}</dd>
                </div>
              </dl>
            </>
          )}
          <Link
            locale={locale}
            href={path("sessions")}
            className="portal-link"
            onClick={() => selectSession(session?.id || "new")}
          >
            {session
              ? t("সেশন প্রস্তুত করুন", "Prepare session")
              : t("সেশন তৈরি করুন", "Schedule a session")}{" "}
            <ArrowUpRight size={16} />
          </Link>
        </section>
        <section className="portal-paper overview-activity">
          <h2>{t("অর্ডার ও প্রকাশনা", "Orders and publishing")}</h2>
          <Link locale={locale} href={path("orders") + "&filter=review"}>
            <div>
              <strong>{t("পেমেন্ট যাচাই", "Payment review")}</strong>
              {summary && (
                <small>
                  {t("যাচাইয়ের অপেক্ষায়", "Orders under review")} ·{" "}
                  {format.format(summary.review_orders)}
                </small>
              )}
            </div>
            <ArrowUpRight size={17} />
          </Link>
          <Link locale={locale} href={path("playbook")}>
            <div>
              <strong>{t("সর্বশেষ Playbook", "Latest Playbook")}</strong>
              <small>
                {state.editions?.[0]?.version ||
                  t("কোনো সংস্করণ প্রকাশিত হয়নি", "No published editions")}
              </small>
            </div>
            <ArrowUpRight size={17} />
          </Link>
          <Link locale={locale} href={path("email")}>
            <div>
              <strong>{t("ইমেইল কার্যক্রম", "Email activity")}</strong>
              <small>
                {t(
                  "পাঠানো ইমেইল ও ব্যর্থ ডেলিভারি দেখুন",
                  "Check sent messages and failed deliveries",
                )}
              </small>
            </div>
            <ArrowUpRight size={17} />
          </Link>
        </section>
      </div>
    </div>
  );
}
