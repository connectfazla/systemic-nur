"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Search } from "lucide-react";
import { Input } from "@base-ui/react/input";
import { Button } from "@base-ui/react/button";
import { portalRequest } from "../../lib/browser-portal";
import { DAY, previewDirectoryMember } from "../../lib/portal-preview";
import type {
  DirectoryMember,
  MemberDirectory,
  MemberViewProps,
} from "../../lib/portal-types";
import { MemberEditor } from "./member-editor";
import "./member-editor.css";

function matchesFilter(member: DirectoryMember, filter: string, now: number) {
  const until =
    member.member_until === null ? null : Date.parse(member.member_until);
  switch (filter) {
    case "active":
      return until !== null && until > now;
    case "expiring":
      return until !== null && until > now && until <= now + 7 * DAY;
    case "expired":
      return until !== null && until <= now;
    case "free":
      return until === null;
    case "playbook":
      return member.owns_playbook;
    default:
      return true;
  }
}

export function Directory({
  state,
  now,
  locale,
  t,
  demo,
}: MemberViewProps & { demo: boolean }) {
  const [query, search] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<MemberDirectory>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [selected, selectMember] = useState<DirectoryMember>();
  const filterControl = useRef<HTMLSelectElement>(null);
  const [checkedAt, setCheckedAt] = useState(now);
  const currentTime = Math.max(now, checkedAt);
  const latestMember = useRef<DirectoryMember | null>(null);
  const updateRow = useCallback((updated: DirectoryMember) => {
    latestMember.current = updated;
    setCheckedAt(Date.now());
    setResult(
      (current) =>
        current && {
          ...current,
          members: current.members.map((row) =>
            row.id === updated.id ? updated : row,
          ),
        },
    );
  }, []);
  useEffect(() => {
    if (demo) return;
    let current = true;
    setResult(undefined);
    setLoadFailed(false);
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ page: String(page), query, filter });
      portalRequest(`/api/portal/members?${params}`)
        .then((data) => {
          if (!current) return;
          if (page > 1 && !data.members.length) setPage(page - 1);
          else setResult(data);
        })
        .catch(() => {
          if (current) setLoadFailed(true);
        });
    }, 150);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [demo, page, query, filter, attempt]);
  const previewRows = demo
    ? Object.entries(state.accounts)
        .map(([name, account]) => previewDirectoryMember(name, account))
        .filter((item) =>
          item.email.toLowerCase().includes(query.trim().toLowerCase()),
        )
        .filter((item) => matchesFilter(item, filter, currentTime))
    : undefined;
  const rows =
    previewRows?.slice((page - 1) * 25, page * 25) ?? result?.members;
  const hasMore = previewRows
    ? page * 25 < previewRows.length
    : result?.hasMore;
  return (
    <section className="portal-paper directory">
      <div className="directory-tools">
        <h2>{t("সদস্য তালিকা", "Member directory")}</h2>
        <div className="directory-filters">
          <label className="directory-search">
            <Search size={17} aria-hidden="true" />
            <span className="console-sr">
              {t("ইমেইল দিয়ে খুঁজুন", "Search by email")}
            </span>
            <Input
              placeholder={t("ইমেইল দিয়ে খুঁজুন", "Search by email")}
              type="search"
              maxLength={254}
              value={query}
              onChange={(e) => {
                search(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="directory-filter">
            <span className="console-sr">
              {t("অ্যাক্সেস অনুযায়ী দেখুন", "Filter by access")}
            </span>
            <select
              ref={filterControl}
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">{t("সব অ্যাকাউন্ট", "All accounts")}</option>
              <option value="active">
                {t("সক্রিয় সদস্য", "Active members")}
              </option>
              <option value="expiring">
                {t("৭ দিনের মধ্যে মেয়াদ শেষ", "Expiring within 7 days")}
              </option>
              <option value="expired">{t("মেয়াদ শেষ", "Expired")}</option>
              <option value="free">
                {t("ফ্রি অ্যাকাউন্ট", "Free accounts")}
              </option>
              <option value="playbook">
                {t("Playbook অ্যাক্সেস আছে", "Playbook access")}
              </option>
            </select>
          </label>
        </div>
      </div>
      {loadFailed ? (
        <p role="alert">
          {t(
            "সদস্য তালিকা লোড করা যায়নি।",
            "Couldn’t load the member directory.",
          )}{" "}
          <button className="portal-link" onClick={() => retry(attempt + 1)}>
            {t("আবার চেষ্টা করুন", "Try again")}
          </button>
        </p>
      ) : !rows ? (
        <p role="status">{t("লোড হচ্ছে…", "Loading members…")}</p>
      ) : rows.length === 0 ? (
        <p>{t("কোনো সদস্য পাওয়া যায়নি।", "No matching accounts.")}</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th scope="col">{t("অ্যাকাউন্ট", "Account")}</th>
              <th scope="col">{t("সদস্যপদ", "Membership")}</th>
              <th scope="col">Playbook</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((member) => (
              <tr key={member.id}>
                <th scope="row">
                  <button
                    className="directory-identity directory-member-button"
                    aria-haspopup="dialog"
                    onClick={() => {
                      latestMember.current = member;
                      selectMember(member);
                    }}
                  >
                    <span aria-hidden="true">
                      {member.email.slice(0, 1).toUpperCase()}
                    </span>
                    <bdi>{member.email}</bdi>
                  </button>
                  {!member.verified && (
                    <small>{t("যাচাই বাকি", "Awaiting verification")}</small>
                  )}
                </th>
                <td>
                  <span
                    className="member-status"
                    data-status={
                      !member.member_until
                        ? "free"
                        : Date.parse(member.member_until) > currentTime
                          ? "active"
                          : "expired"
                    }
                  >
                    {!member.member_until
                      ? t("ফ্রি", "Free")
                      : Date.parse(member.member_until) > currentTime
                        ? t("সক্রিয়", "Active")
                        : t("মেয়াদ শেষ", "Expired")}
                  </span>
                </td>
                <td>
                  {member.owns_playbook ? (
                    <span className="book-access">
                      <Check size={15} aria-hidden="true" />
                      {t("অ্যাক্সেস আছে", "Has access")}
                    </span>
                  ) : (
                    t("অ্যাক্সেস নেই", "No access")
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {(page > 1 || hasMore) && (
        <nav
          className="directory-pages"
          aria-label={t("সদস্য তালিকার পৃষ্ঠা", "Member directory pages")}
        >
          <Button
            className="portal-link"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            {t("আগের পৃষ্ঠা", "Previous")}
          </Button>
          <span aria-current="page">
            {t("পৃষ্ঠা", "Page")} {page.toLocaleString(locale)}
          </span>
          <Button
            className="portal-link"
            disabled={!hasMore}
            onClick={() => setPage(page + 1)}
          >
            {t("পরের পৃষ্ঠা", "Next")}
          </Button>
        </nav>
      )}
      {selected && (
        <MemberEditor
          key={selected.id}
          member={selected}
          {...{ demo, locale, t }}
          now={currentTime}
          onChange={updateRow}
          onClose={() => {
            selectMember(undefined);
            if (
              latestMember.current &&
              !matchesFilter(latestMember.current, filter, Date.now())
            ) {
              filterControl.current?.focus();
              if (!demo) retry((n) => n + 1);
            }
          }}
        />
      )}
    </section>
  );
}
