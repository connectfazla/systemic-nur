"use client";
import { Button } from "@base-ui/react/button";
import type {
  LibraryCover,
  MemberViewProps,
  PortalSession,
} from "../../lib/portal-types";
import { portalRequest } from "../../lib/browser-portal";
import type { Locale } from "../../lib/language";
import { lazy, Suspense, useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CirclePlay,
  Clock3,
  Video,
} from "lucide-react";
import { PortalNavLink as Link, usePortal } from "./context";
import { AccountPassword } from "./password";
import {
  CUTOFF,
  DAY,
  formatDate,
  safeUrl,
  showSession,
} from "../../lib/portal-preview";
import workflowBn from "../../content/workflow.json";
import workflowEn from "../../content/en/workflow.json";
const PlaybookReader = lazy(() => import("./playbook-reader"));

function PortalLink({
  locale,
  to,
  children,
  primary = false,
}: React.PropsWithChildren<{ locale: Locale; to: string; primary?: boolean }>) {
  return (
    <Link
      locale={locale}
      href={to}
      className={primary ? "action" : "portal-link"}
    >
      {children}
      <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}
export function HomeView({ locale, t, state, now }: MemberViewProps) {
  const session = showSession(state, now),
    a = state.accounts[state.profile],
    active = a.expires > now;
  const question = state.questions.find(
    (q) => q.session === session?.id && q.profile === state.profile,
  );
  const live = session && now >= session.start,
    open = session && now < session.start - CUTOFF;
  const meeting = active ? safeUrl(session?.meeting) : "";
  const { openAsset } = usePortal();
  const latestReplay =
    active &&
    state.sessions
      .filter(
        (item) => item.start <= now && (item.recording || item.recordingCount),
      )
      .sort((left, right) => right.start - left.start)[0];
  const expiresBeforeSession = active && session && a.expires <= session.start;
  const leadWithBook = !active && a.ownsBook;
  return (
    <>
      <h1>{t("মেম্বার হোম", "Member home")}</h1>
      {leadWithBook && (
        <section className="member-owned-book">
          <BookOpen aria-hidden="true" />
          <div>
            <h2>{t("আমার Playbook", "My Playbook")}</h2>
            <p>
              {t(
                "সদস্যপদের মেয়াদ শেষ হলেও সব সংস্করণ আপনার লাইব্রেরিতে আছে।",
                "Your membership has ended. Every Playbook edition is still in your library.",
              )}
            </p>
          </div>
          <PortalLink primary locale={locale} to="/members/library/playbook">
            {t("পড়া শুরু করুন", "Read Playbook")}
          </PortalLink>
        </section>
      )}
      <section className="portal-session">
        <div>
          <p className="session-meta">
            <CalendarDays size={18} />
            {live
              ? t("এখন লাইভ", "Live now")
              : t("পরবর্তী লাইভ সেশন", "Next live session")}
          </p>
          <h2>
            {session?.topic || t("Nur-এর সঙ্গে প্রশ্নোত্তর", "Live Q&A with Nur")}
          </h2>
          {session ? (
            <p>
              <time dateTime={new Date(session.start).toISOString()}>
                {formatDate(session.start, locale, true)}
              </time>{" "}
              · {t("ঢাকা", "Dhaka")}
            </p>
          ) : (
            <p>
              {t("নতুন সময় এখানে প্রকাশ হবে।", "The next date will appear here.")}
            </p>
          )}
          <div className="actions">
            {!active ? (
              <PortalLink primary locale={locale} to="/members/account">
                {t("মেয়াদ ও রিনিউয়াল", "Review membership")}
              </PortalLink>
            ) : expiresBeforeSession ? (
              <PortalLink primary locale={locale} to="/members/checkout">
                {t("সদস্যপদ রিনিউ করুন", "Renew membership")}
              </PortalLink>
            ) : meeting ? (
              <a
                className="action"
                href={meeting}
                target="_blank"
                rel="noreferrer"
              >
                <Video size={17} />
                {meeting.startsWith("https://meet.google.com/")
                  ? t("Google Meet খুলুন", "Open Google Meet")
                  : t("মিটিং খুলুন", "Open meeting")}
              </a>
            ) : session ? (
              <PortalLink primary locale={locale} to="/members/question">
                {open
                  ? question
                    ? t("প্রশ্ন সম্পাদনা করুন", "Edit my question")
                    : t("প্রশ্ন জমা দিন", "Submit a question")
                  : t("প্রশ্নের অবস্থা দেখুন", "View question status")}
              </PortalLink>
            ) : null}
            {meeting && !live && open && (
              <PortalLink locale={locale} to="/members/question">
                {question
                  ? t("প্রশ্ন সম্পাদনা করুন", "Edit my question")
                  : t("প্রশ্ন জমা দিন", "Submit a question")}
              </PortalLink>
            )}
          </div>
          {active && live && !session.meeting && (
            <small>
              {t("মিটিং লিংক প্রকাশের অপেক্ষায়।", "The meeting link is pending.")}
            </small>
          )}
        </div>
        <div className="session-access">
          <h3>{t("আমার সদস্যপদ", "My membership")}</h3>
          <strong>
            {active
              ? t("সক্রিয়", "Active")
              : a.expires
                ? t("মেয়াদ শেষ", "Expired")
                : t("ফ্রি অ্যাকাউন্ট", "Free account")}
          </strong>
          {a.expires > 0 && (
            <p>
              {active
                ? t("মেয়াদ শেষ হবে", "Access ends")
                : t("মেয়াদ শেষ হয়েছে", "Ended")}{" "}
              · {formatDate(a.expires, locale)}
            </p>
          )}
          {expiresBeforeSession && (
            <p>
              {t(
                "এই সেশনে যোগ দিতে আগে রিনিউ করুন।",
                "Renew before this session to attend.",
              )}
            </p>
          )}
          <PortalLink locale={locale} to="/members/account">
            {t("সদস্যপদের তথ্য", "Membership details")}
          </PortalLink>
        </div>
      </section>
      <div className="portal-summary">
        <section>
          <h2>{t("আমার প্রশ্ন", "My question")}</h2>
          <p>
            {question?.text ||
              (!active
                ? t(
                    "প্রশ্ন জমা দিতে সদস্যপদ নিন।",
                    "Join the membership to submit a question.",
                  )
                : session && open
                  ? t(
                      "এই সেশনের জন্য একটি প্রশ্ন লিখতে পারবেন।",
                      "You can submit one question for this session.",
                    )
                  : t(
                      "এই মুহূর্তে প্রশ্ন নেওয়া হচ্ছে না।",
                      "Submissions are currently closed.",
                    ))}
          </p>
          {session && active && open && (
            <PortalLink locale={locale} to="/members/question">
              {question
                ? t("প্রশ্ন সম্পাদনা করুন", "Edit question")
                : t("প্রশ্ন লিখুন", "Write a question")}
            </PortalLink>
          )}
          {session && (
            <small>
              {t("জমার শেষ সময়", "Deadline")} ·{" "}
              {formatDate(session.start - CUTOFF, locale, true)} (
              {t("ঢাকা", "Dhaka")})
            </small>
          )}
        </section>
        {active && (
          <section>
            <h2>{t("সর্বশেষ রেকর্ডিং", "Latest replay")}</h2>
            {latestReplay ? (
              <>
                <p>
                  {latestReplay.recordingTitles?.[0] ||
                    latestReplay.topic ||
                    t("Nur-এর সঙ্গে প্রশ্নোত্তর", "Live Q&A with Nur")}{" "}
                  · {formatDate(latestReplay.start, locale)}
                </p>
                <Button
                  className="portal-link"
                  onClick={() =>
                    openAsset(
                      "recording",
                      latestReplay.id,
                      latestReplay.recordingCount ? 0 : undefined,
                    )
                  }
                >
                  {t("রেকর্ডিং দেখুন", "Watch replay")} <ArrowRight size={16} />
                </Button>
              </>
            ) : (
              <p>
                {t(
                  "প্রকাশিত হলে সর্বশেষ রেকর্ডিং এখানে পাবেন।",
                  "Your latest replay will appear here when published.",
                )}
              </p>
            )}
          </section>
        )}
        {!leadWithBook && (
          <section>
            <h2>{t("আমার Playbook", "My Playbook")}</h2>
            <p>
              {a.ownsBook
                ? t(
                    "আপনি পুরোনো ও নতুন সব সংস্করণ পড়তে পারবেন।",
                    "Every edition is yours to read, including future updates.",
                  )
                : t(
                    "কেনা Playbook এখানে পাবেন।",
                    "Your purchased Playbook appears in your library.",
                  )}
            </p>
            <PortalLink
              locale={locale}
              to={a.ownsBook ? "/members/library/playbook" : "/members/library"}
            >
              {a.ownsBook
                ? t("Playbook পড়ুন", "Read Playbook")
                : t("লাইব্রেরি খুলুন", "Open library")}
            </PortalLink>
          </section>
        )}
      </div>
    </>
  );
}
export function QuestionView({ locale, t, state, now }: MemberViewProps) {
  const s = showSession(state, now);
  if (!s)
    return (
      <>
        <h1>{t("আমার প্রশ্ন", "My question")}</h1>
        <p>
          {t(
            "পরের সেশন প্রকাশ হলে এখানে প্রশ্ন লিখুন।",
            "You can submit a question when the next session is announced.",
          )}
        </p>
      </>
    );
  return (
    <QuestionForm
      key={s.id + state.profile}
      {...{ locale, t, state, now, s }}
    />
  );
}
function QuestionForm({
  locale,
  t,
  state,
  now,
  s,
}: MemberViewProps & { s: PortalSession }) {
  const saved = state.questions.find(
    (q) => q.profile === state.profile && q.session === s.id,
  );
  const [draft, setDraft] = useState<string | null>(null),
    [notice, setNotice] = useState("");
  const active = state.accounts[state.profile].expires > now,
    open = now < s.start - CUTOFF;
  const { run } = usePortal();
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = (draft ?? saved?.text ?? "").trim();
    if (!text)
      return setNotice(t("একটি প্রশ্ন লিখুন।", "Write a question first."));
    try {
      await run({ action: "question", session: s.id, text });
      setDraft(null);
      setNotice(t("প্রশ্ন সংরক্ষিত হয়েছে।", "Your question has been saved."));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
    }
  }
  return (
    <>
      <h1>{t("আমার প্রশ্ন", "My question")}</h1>
      <p className="portal-intro">
        {t(
          "একটি সেশনের জন্য একটি প্রশ্ন। লাইভের ৪৮ ঘণ্টা আগে পর্যন্ত সম্পাদনা করতে পারবেন।",
          "Submit one question per session. You can edit it until 48 hours before the live session.",
        )}
      </p>
      <section className="portal-paper">
        <h2>{s.topic || t("Nur-এর সঙ্গে প্রশ্নোত্তর", "Live Q&A with Nur")}</h2>
        <p className="session-meta">
          <Clock3 size={17} />
          {t("শেষ সময়", "Deadline")} ·{" "}
          {formatDate(s.start - CUTOFF, locale, true)} ({t("ঢাকা", "Dhaka")})
        </p>
        {active && open ? (
          <form onSubmit={save}>
            <label className="field">
              {t("কোথায় আটকে আছেন?", "Where are you stuck?")}
              <textarea
                required
                maxLength={1200}
                rows={5}
                value={draft ?? saved?.text ?? ""}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setNotice("");
                }}
              />
            </label>
            <Button type="submit" className="action">
              {saved
                ? t("পরিবর্তন সংরক্ষণ করুন", "Save changes")
                : t("প্রশ্ন জমা দিন", "Submit question")}
              <ArrowRight size={16} />
            </Button>
          </form>
        ) : (
          <>
            <p>
              {!active
                ? t(
                    "প্রশ্ন জমা দিতে সক্রিয় সদস্যপদ প্রয়োজন।",
                    "An active membership is required to submit a question.",
                  )
                : t(
                    "এই সেশনের প্রশ্ন জমা বন্ধ হয়েছে।",
                    "Submissions for this session are closed.",
                  )}
            </p>
            {saved && <blockquote>{saved.text}</blockquote>}
            {!active && (
              <PortalLink to="/members/account" locale={locale}>
                {t("সদস্যপদ দেখুন", "View membership")}
              </PortalLink>
            )}
          </>
        )}
        {saved && (
          <small>
            {t("শেষ সংরক্ষণ", "Last saved")} ·{" "}
            {formatDate(saved.updated, locale, true)}
          </small>
        )}
        <p role="status">{notice}</p>
      </section>
      <p className="note">
        {t(
          "Nur আলোচনার জন্য প্রশ্ন বাছাই করেন। সব প্রশ্নের উত্তর নিশ্চিত নয়।",
          "Nur selects questions for discussion. An answer to every question is not guaranteed.",
        )}
      </p>
    </>
  );
}
export function Recordings({ locale, t, state, now }: MemberViewProps) {
  const active = state.accounts[state.profile].expires > now;
  const { openAsset } = usePortal();
  const recordings = state.sessions
    .filter((s) => s.start <= now && (s.recording || s.recordingCount))
    .sort((a, b) => b.start - a.start);
  return (
    <>
      <h1>{t("সেশনের রেকর্ডিং", "Session recordings")}</h1>
      <p className="portal-intro">
        {t(
          "সদস্যপদ সক্রিয় থাকলে প্রকাশিত সেশনগুলো আবার দেখতে পারবেন।",
          "Revisit published sessions while your membership is active.",
        )}
      </p>
      {!active ? (
        <section className="portal-paper">
          <h2>
            {state.accounts[state.profile].expires
              ? t("সদস্যপদের মেয়াদ শেষ", "Your membership has expired")
              : t("রেকর্ডিং দেখতে সদস্যপদ নিন", "Join to watch the recordings")}
          </h2>
          <PortalLink locale={locale} to="/members/checkout">
            {state.accounts[state.profile].expires
              ? t("রিনিউ করুন", "Renew membership")
              : t("সদস্যপদ নিন", "Get membership")}
          </PortalLink>
        </section>
      ) : (
        <div className="portal-list">
          {recordings.map((s) => (
            <article key={s.id}>
              <CirclePlay />
              <div>
                <small>{formatDate(s.start, locale)}</small>
                <h2>
                  {s.topic ||
                    t(
                      "Playbook workflow · নমুনা ভিডিও",
                      "Playbook workflow · sample video",
                    )}
                </h2>
              </div>
              <div className="replay-actions">
                {Array.from({ length: s.recordingCount ?? 0 }, (_, index) => (
                  <Button
                    className="portal-link"
                    key={index}
                    onClick={() => openAsset("recording", s.id, index)}
                  >
                    {s.recordingTitles?.[index] ||
                      (s.recordingCount === 1
                        ? t("YouTube-এ দেখুন", "Watch on YouTube")
                        : t(
                            `ভিডিও ${index + 1} দেখুন`,
                            `Watch video ${index + 1}`,
                          ))}
                    <ArrowRight size={16} />
                  </Button>
                ))}
                {s.recording && (
                  <Button
                    className="portal-link"
                    onClick={() => openAsset("recording", s.id)}
                  >
                    {s.recordingCount
                      ? t("সংরক্ষিত ভিডিও", "Archived video")
                      : t("দেখুন", "Watch")}
                    <ArrowRight size={16} />
                  </Button>
                )}
              </div>
            </article>
          ))}
          {!recordings.length && (
            <p>
              {t(
                "রেকর্ডিং প্রকাশ হলে এখানে পাবেন।",
                "Published recordings will appear here.",
              )}
            </p>
          )}
        </div>
      )}
    </>
  );
}
export function Library({
  locale,
  t,
  state,
  reader,
}: MemberViewProps & { reader: boolean }) {
  const { openAsset, demo } = usePortal();
  const owned = state.accounts[state.profile].ownsBook,
    steps = locale === "en" ? workflowEn : workflowBn;
  const download = owned && state.materials?.includes("workbook") && (
    <Button
      type="button"
      className="action"
      onClick={() => openAsset("workbook")}
    >
      {t("Playbook PDF ডাউনলোড করুন", "Download Playbook PDF")}
    </Button>
  );
  const hasVideo = owned && state.materials?.includes("video");
  const [latest, setLatest] = useState<LibraryCover | null>(null);
  useEffect(() => {
    setLatest(null);
    if (reader || !owned || demo) return;
    let current = true;
    portalRequest("/api/portal/playbook?view=cover")
      .then(({ edition }) => {
        if (current) setLatest(edition);
      })
      .catch(() => {
        /* Keep the standard book artwork available. */
      });
    return () => {
      current = false;
    };
  }, [reader, owned, demo, state.profile]);
  return (
    <>
      <h1>{reader ? "AI Playbook" : t("আমার লাইব্রেরি", "My library")}</h1>
      <p className="portal-intro">
        {t(
          "Playbook একবার কিনলেই নতুন ও পুরোনো সব সংস্করণ পাবেন, সদস্যপদের মেয়াদ শেষ হলেও।",
          "Buy the Playbook once and keep access to every edition, even after your membership expires.",
        )}
      </p>
      {reader && (download || hasVideo) && (
        <div className="actions">
          {download}
          {hasVideo && (
            <Button
              type="button"
              className="portal-link"
              onClick={() => openAsset("video")}
            >
              {t("গাইডেড ভিডিও দেখুন", "Watch guided video")}
            </Button>
          )}
        </div>
      )}
      {reader && owned && !demo && (
        <Suspense
          fallback={
            <p role="status">{t("সংস্করণ লোড হচ্ছে…", "Loading editions…")}</p>
          }
        >
          <PlaybookReader {...{ locale, t }} />
        </Suspense>
      )}
      {(!reader || !owned) && (
        <section className="library-product">
          {owned && latest?.cover_image ? (
            <img
              className="library-edition-cover"
              src={latest.cover_image}
              alt=""
              width={118}
              height={158}
            />
          ) : (
            <div className="mini-cover" aria-hidden="true">
              <BookOpen />
              <span>
                AI
                <br />
                <i>Playbook</i>
              </span>
              <b>{(owned && latest?.version) || "V4"}</b>
            </div>
          )}
          <div>
            <small>
              {owned
                ? t("কেনা হয়েছে", "Purchased")
                : t("আলাদা পণ্য", "Separate purchase")}
            </small>
            <h2>AI Playbook {(owned && latest?.version) || "V4"}</h2>
            <p>
              {t(
                "Offer থেকে follow-up পর্যন্ত campaign workbook ও guided video।",
                "The campaign workbook and guided video, from shaping an offer to following up.",
              )}
            </p>
            {owned ? (
              <div className="actions">
                {download}
                <PortalLink
                  primary={!download}
                  locale={locale}
                  to="/members/library/playbook"
                >
                  {download
                    ? t("সংস্করণগুলো পড়ুন", "Read editions")
                    : t("Playbook খুলুন", "Open Playbook")}
                </PortalLink>
              </div>
            ) : (
              <PortalLink primary locale={locale} to="/playbook">
                {t("Playbook দেখুন", "Explore the Playbook")}
              </PortalLink>
            )}
          </div>
        </section>
      )}
      {reader && owned && demo && (
        <section className="portal-paper">
          <h2>{t("ওয়ার্কবুকের নমুনা", "Workbook sample")}</h2>
          <p>
            {t(
              "একটি উদাহরণে পাঁচ ধাপের কাজ দেখুন।",
              "Explore five steps in a sample campaign.",
            )}
          </p>
          {steps.map((step) => (
            <details key={step.label}>
              <summary>
                {step.label} · {step.title}
              </summary>
              <p>{step.body}</p>
              <p>{step.output}</p>
            </details>
          ))}
        </section>
      )}
    </>
  );
}
export function Account({ locale, t, state, now }: MemberViewProps) {
  const { demo } = usePortal();
  const a = state.accounts[state.profile],
    active = a.expires > now;
  return (
    <>
      <h1>{t("আমার সদস্যপদ", "My membership")}</h1>
      <section className="portal-paper">
        <h2>
          {active
            ? t("সক্রিয় সদস্যপদ", "Active membership")
            : a.expires
              ? t("সদস্যপদের মেয়াদ শেষ", "Membership expired")
              : t("ফ্রি অ্যাকাউন্ট", "Free account")}
        </h2>
        <dl className="account-facts">
          <div>
            <dt>{t("মেয়াদ শেষ", "Access ends")}</dt>
            <dd>
              {a.expires
                ? formatDate(a.expires, locale, true) +
                  " · " +
                  t("ঢাকা", "Dhaka")
                : t("সদস্যপদ কেনা হয়নি", "No membership purchased")}
            </dd>
          </div>
          <div>
            <dt>{t("রিনিউয়াল", "Renewal")}</dt>
            <dd>
              {t("৳৪৯৯ / ৩০ দিন · ম্যানুয়াল", "BDT 499 / 30 days · manual")}
            </dd>
          </div>
          <div>
            <dt>{t("আজ রিনিউ করলে", "Renew today for access until")}</dt>
            <dd>{formatDate(Math.max(now, a.expires) + 30 * DAY, locale)}</dd>
          </div>
        </dl>
        <PortalLink primary locale={locale} to="/members/checkout">
          {a.expires
            ? t("সদস্যপদ রিনিউ করুন", "Renew membership")
            : t("সদস্যপদ নিন", "Get membership")}
        </PortalLink>
      </section>
      <div className="portal-paper">
        <h2>{t("কেনা পণ্য", "Purchased products")}</h2>
        <p>
          {a.ownsBook
            ? "AI Playbook V4"
            : t("এখনো কোনো পণ্য কেনা হয়নি।", "No products purchased yet.")}
        </p>
        <PortalLink locale={locale} to="/members/library">
          {t("লাইব্রেরি খুলুন", "Open library")}
        </PortalLink>
      </div>
      {!demo && state.email && (
        <AccountPassword
          locale={locale}
          email={state.email}
          userId={state.profile}
        />
      )}
    </>
  );
}
