"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { portalRequest } from "../../lib/browser-portal";
import {
  MAX_ACCESS_REASON_LENGTH,
  type MemberAccessAction,
  type MemberAccessRequest,
  type MemberDetail,
} from "../../lib/member-management";
import {
  changePreviewAccess,
  formatDate,
  previewMemberDetail,
} from "../../lib/portal-preview";
import type { DirectoryMember, MemberViewProps } from "../../lib/portal-types";

type EditorProps = Omit<MemberViewProps, "state"> & {
  member: DirectoryMember;
  demo: boolean;
  onChange: (member: DirectoryMember) => void;
  onClose: () => void;
};

export function MemberEditor({
  member,
  demo,
  now,
  locale,
  t,
  onChange,
  onClose,
}: EditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [detail, setDetail] = useState<MemberDetail>();
  const [attempt, reload] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [notice, setNotice] = useState<"stale" | "failed" | "saved" | null>(
    null,
  );
  const [action, setAction] = useState<MemberAccessAction | "">("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const lastRequest = useRef<MemberAccessRequest | null>(null);
  const [historyPage, setHistoryPage] = useState(0);
  const path = `/api/portal/members/${encodeURIComponent(member.id)}` as const;

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    let current = true;
    async function load() {
      try {
        const data = demo
          ? previewMemberDetail(member.id)
          : await portalRequest(path);
        if (current) {
          setDetail(data);
          onChange(data.member);
        }
      } catch {
        if (current) setLoadFailed(true);
      }
    }
    void load();
    return () => {
      current = false;
    };
  }, [demo, member.id, path, attempt, onChange]);

  const account = detail?.member ?? member;
  const active =
    !!account.member_until && Date.parse(account.member_until) > now;
  const labels: Record<MemberAccessAction, string> = {
    extend: active
      ? t("সদস্যপদ ৩০ দিন বাড়ান", "Extend membership by 30 days")
      : t("৩০ দিনের সদস্যপদ দিন", "Grant 30 days of membership"),
    end: t("সদস্যপদ এখনই শেষ করুন", "End membership now"),
    grant_book: t("Playbook অ্যাক্সেস দিন", "Grant Playbook access"),
    revoke_book: t("Playbook অ্যাক্সেস সরান", "Remove Playbook access"),
  };
  const changes: Record<MemberAccessAction, string> = {
    extend: t("৩০ দিনের সদস্যপদ যোগ করা হয়েছে", "Added 30 days of membership"),
    end: t("সদস্যপদ শেষ করা হয়েছে", "Ended membership"),
    grant_book: t("Playbook অ্যাক্সেস দেওয়া হয়েছে", "Granted Playbook access"),
    revoke_book: t("Playbook অ্যাক্সেস সরানো হয়েছে", "Removed Playbook access"),
  };
  const bookAction = account.owns_playbook ? "revoke_book" : "grant_book";
  const allowed =
    action === "extend" ||
    (action === "end" && active) ||
    action === bookAction;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = reason.trim();
    if (!detail || !action || !allowed || !text || pending.current) return;
    pending.current = true;
    setSaving(true);
    setNotice(null);
    try {
      const previous = lastRequest.current;
      const request: MemberAccessRequest =
        previous &&
        previous.action === action &&
        previous.reason === text &&
        previous.expectedUntil === detail.member.member_until &&
        previous.expectedBook === detail.member.owns_playbook
          ? previous
          : {
              action,
              reason: text,
              expectedUntil: detail.member.member_until,
              expectedBook: detail.member.owns_playbook,
              requestId: crypto.randomUUID(),
            };
      lastRequest.current = request;
      const data = demo
        ? changePreviewAccess(member.id, request)
        : await portalRequest(path, request, "PATCH");
      setDetail(data);
      onChange(data.member);
      setAction("");
      setReason("");
      setHistoryPage(0);
      lastRequest.current = null;
      setNotice("saved");
    } catch (error) {
      if (error instanceof Error && "status" in error && error.status === 409) {
        lastRequest.current = null;
        setAction("");
        setDetail(undefined);
        setLoadFailed(false);
        setHistoryPage(0);
        setNotice("stale");
        reload((n) => n + 1);
      } else {
        setNotice("failed");
      }
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  const history = detail?.history ?? [];
  const historySize = 5;

  return (
    <dialog
      ref={dialog}
      className="member-editor"
      aria-labelledby={id + "-title"}
      onClose={() => {
        if (!dialog.current?.open) onClose();
      }}
      onCancel={(event) => {
        if (pending.current) event.preventDefault();
      }}
    >
      <div className="member-editor-heading">
        <h1 id={id + "-title"}>{t("সদস্যের অ্যাক্সেস", "Member access")}</h1>
        <form method="dialog">
          <button
            type="submit"
            className="member-editor-close"
            autoFocus
            disabled={saving}
            aria-label={t("বন্ধ করুন", "Close")}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </form>
      </div>
      <p className="member-editor-email">
        <bdi>{account.email}</bdi>
      </p>
      {notice === "stale" && (
        <p className="member-editor-notice" role="alert">
          {t(
            "এই অ্যাকাউন্টের অ্যাক্সেস বদলেছে। সর্বশেষ তথ্য দেখে আবার একটি পদক্ষেপ বেছে নিন।",
            "Access has changed. Review the latest details and choose an action again.",
          )}
        </p>
      )}
      {loadFailed ? (
        <p role="alert">
          {t(
            "সদস্যের তথ্য লোড করা যায়নি।",
            "Couldn’t load this member’s details.",
          )}{" "}
          <button
            className="portal-link"
            onClick={() => {
              setLoadFailed(false);
              reload((n) => n + 1);
            }}
          >
            {t("আবার চেষ্টা করুন", "Try again")}
          </button>
        </p>
      ) : !detail ? (
        <p role="status">
          {t("সদস্যের তথ্য লোড হচ্ছে…", "Loading member details…")}
        </p>
      ) : (
        <>
          <dl className="member-editor-facts">
            <div>
              <dt>{t("অ্যাকাউন্ট", "Account")}</dt>
              <dd>
                {account.verified
                  ? t("যাচাইকৃত", "Verified")
                  : t("যাচাই বাকি", "Awaiting verification")}
                {account.is_admin && " · " + t("কোচ", "Coach")}
              </dd>
            </div>
            {account.joined_at && (
              <div>
                <dt>{t("যোগ দিয়েছেন", "Joined")}</dt>
                <dd>{formatDate(Date.parse(account.joined_at), locale)}</dd>
              </div>
            )}
            <div>
              <dt>{t("সদস্যপদ", "Membership")}</dt>
              <dd>
                {active
                  ? t("সক্রিয়", "Active")
                  : account.member_until
                    ? t("মেয়াদ শেষ", "Expired")
                    : t("ফ্রি", "Free")}
              </dd>
            </div>
            <div>
              <dt>{t("মেয়াদ শেষের সময়", "Membership expiry")}</dt>
              <dd>
                {account.member_until ? (
                  <time dateTime={account.member_until}>
                    {formatDate(Date.parse(account.member_until), locale, true)}{" "}
                    · {t("ঢাকা", "Dhaka")}
                  </time>
                ) : (
                  t("প্রযোজ্য নয়", "No expiry on record")
                )}
              </dd>
            </div>
            <div>
              <dt>Playbook</dt>
              <dd>
                {account.owns_playbook
                  ? t("অ্যাক্সেস আছে", "Has access")
                  : t("অ্যাক্সেস নেই", "No access")}
              </dd>
            </div>
          </dl>
          <section className="member-editor-section">
            <h2>{t("অ্যাক্সেস পরিবর্তন", "Change access")}</h2>
            <form onSubmit={save} className="member-editor-form">
              <label htmlFor={id + "-action"}>{t("পদক্ষেপ", "Action")}</label>
              <select
                id={id + "-action"}
                required
                value={allowed ? action : ""}
                disabled={saving}
                onChange={(e) => {
                  setAction(e.target.value as MemberAccessAction);
                  setNotice(null);
                }}
              >
                <option value="">
                  {t("পদক্ষেপ বেছে নিন", "Choose an action")}
                </option>
                <option value="extend">{labels.extend}</option>
                {active && <option value="end">{labels.end}</option>}
                <option value={bookAction}>{labels[bookAction]}</option>
              </select>
              <label htmlFor={id + "-reason"}>
                {t("পরিবর্তনের কারণ", "Reason for change")}
              </label>
              <textarea
                id={id + "-reason"}
                required
                rows={2}
                maxLength={MAX_ACCESS_REASON_LENGTH}
                value={reason}
                disabled={saving}
                onChange={(e) => setReason(e.target.value)}
              />
              <div>
                <button
                  className="action"
                  type="submit"
                  disabled={saving || !allowed || !reason.trim()}
                  data-destructive={
                    action === "end" || action === "revoke_book"
                  }
                >
                  {saving
                    ? t("সংরক্ষণ হচ্ছে…", "Saving…")
                    : action && allowed
                      ? labels[action]
                      : t("পরিবর্তন নিশ্চিত করুন", "Confirm change")}
                </button>
              </div>
            </form>
            <p role="status" className="member-editor-feedback">
              {saving && t("অ্যাক্সেস সংরক্ষণ হচ্ছে…", "Saving access change…")}
              {notice === "saved" &&
                t("অ্যাক্সেস পরিবর্তন সংরক্ষিত হয়েছে।", "Access change saved.")}
            </p>
            {notice === "failed" && (
              <p role="alert" className="portal-error">
                {t(
                  "পরিবর্তন নিশ্চিত করা যায়নি। আবার চেষ্টা করুন।",
                  "Couldn’t confirm the change. Try again.",
                )}
              </p>
            )}
          </section>
          <section className="member-editor-section">
            <h2>{t("পরিবর্তনের ইতিহাস", "Access history")}</h2>
            {history.length ? (
              <ol className="member-editor-history">
                {history
                  .slice(
                    historyPage * historySize,
                    (historyPage + 1) * historySize,
                  )
                  .map((entry) => (
                    <li key={entry.id}>
                      <strong>{changes[entry.action]}</strong>
                      <p>{entry.reason}</p>
                      <small>
                        <time dateTime={entry.created_at}>
                          {formatDate(
                            Date.parse(entry.created_at),
                            locale,
                            true,
                          )}
                        </time>
                        {entry.actor_email && (
                          <>
                            {" "}
                            · <bdi>{entry.actor_email}</bdi>
                          </>
                        )}
                      </small>
                      <small>
                        {entry.member_until ? (
                          <>
                            {t("সদস্যপদের মেয়াদ", "Membership expiry")} ·{" "}
                            <time dateTime={entry.member_until}>
                              {formatDate(
                                Date.parse(entry.member_until),
                                locale,
                                true,
                              )}
                            </time>
                          </>
                        ) : (
                          t("সদস্যপদ নেই", "No membership")
                        )}
                        {" · "}
                        {entry.owns_playbook
                          ? t("Playbook অ্যাক্সেস আছে", "Has Playbook access")
                          : t("Playbook অ্যাক্সেস নেই", "No Playbook access")}
                      </small>
                    </li>
                  ))}
              </ol>
            ) : (
              <p>
                {t(
                  "অ্যাক্সেস পরিবর্তনের কোনো রেকর্ড নেই।",
                  "No access changes recorded.",
                )}
              </p>
            )}
            {history.length > historySize && (
              <nav
                className="member-history-pages"
                aria-label={t(
                  "পরিবর্তনের ইতিহাসের পৃষ্ঠা",
                  "Access history pages",
                )}
              >
                <button
                  className="portal-link"
                  disabled={!historyPage}
                  onClick={() => setHistoryPage(historyPage - 1)}
                >
                  {t("আগের পৃষ্ঠা", "Previous")}
                </button>
                <span aria-current="page">
                  {t("পৃষ্ঠা", "Page")}{" "}
                  {(historyPage + 1).toLocaleString(locale)}
                </span>
                <button
                  className="portal-link"
                  disabled={(historyPage + 1) * historySize >= history.length}
                  onClick={() => setHistoryPage(historyPage + 1)}
                >
                  {t("পরের পৃষ্ঠা", "Next")}
                </button>
              </nav>
            )}
          </section>
        </>
      )}
    </dialog>
  );
}
