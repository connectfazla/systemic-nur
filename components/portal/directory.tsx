"use client";
import { useEffect, useState } from "react";
import { Check, Search } from "lucide-react";
import { Input } from "@base-ui/react/input";
import { Button } from "@base-ui/react/button";
import { portalRequest } from "../../lib/browser-portal";
import type { MemberDirectory, MemberViewProps } from "../../lib/portal-types";

export function Directory({
  state,
  now,
  t,
  demo,
}: MemberViewProps & { demo: boolean }) {
  const [query, search] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<MemberDirectory>();
  const [error, setError] = useState("");
  useEffect(() => {
    if (demo) return;
    let current = true;
    setResult(undefined);
    setError("");
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ page: String(page), query });
      portalRequest(`/api/portal/members?${params}`)
        .then((data) => {
          if (current) setResult(data);
        })
        .catch((err) => {
          if (current) setError(err.message);
        });
    }, 150);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [demo, page, query]);
  const rows = demo
    ? Object.entries(state.accounts)
        .map(([name, account]) => ({
          id: name,
          email: name + "@example.test",
          owns_playbook: account.ownsBook,
          verified: true,
          member_until: account.expires
            ? new Date(account.expires).toISOString()
            : null,
        }))
        .filter((item) => item.email.includes(query.trim().toLowerCase()))
    : result?.members;
  return (
    <section className="portal-paper directory">
      <div className="directory-tools">
        <h2>{t("সদস্য তালিকা", "Member directory")}</h2>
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
      </div>
      {error ? (
        <p role="alert">{error}</p>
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
                  <div className="directory-identity">
                    <span aria-hidden="true">
                      {member.email.slice(0, 1).toUpperCase()}
                    </span>
                    <div>{member.email}</div>
                  </div>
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
                        : Date.parse(member.member_until) > now
                          ? "active"
                          : "expired"
                    }
                  >
                    {!member.member_until
                      ? t("ফ্রি", "Free")
                      : Date.parse(member.member_until) > now
                        ? t("সক্রিয়", "Active")
                        : t("মেয়াদ শেষ", "Expired")}
                  </span>
                </td>
                <td>
                  {member.owns_playbook ? (
                    <span className="book-access">
                      <Check size={15} />
                      {t("কেনা হয়েছে", "Purchased")}
                    </span>
                  ) : (
                    t("কেনা হয়নি", "No access")
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!demo && (page > 1 || result?.hasMore) && (
        <div className="directory-pages">
          <Button
            className="portal-link"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            {t("আগের পৃষ্ঠা", "Previous")}
          </Button>
          <span>
            {t("পৃষ্ঠা", "Page")} {page}
          </span>
          <Button
            className="portal-link"
            disabled={!result?.hasMore}
            onClick={() => setPage(page + 1)}
          >
            {t("পরের পৃষ্ঠা", "Next")}
          </Button>
        </div>
      )}
    </section>
  );
}
