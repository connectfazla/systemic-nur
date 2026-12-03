"use client";
import { useEffect, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { portalRequest } from "../../lib/browser-portal";
import type { Locale } from "../../lib/language";
import type { PlaybookLibrary, Translate } from "../../lib/portal-types";

export default function PlaybookReader({
  locale,
  t,
}: {
  locale: Locale;
  t: Translate;
}) {
  const [selected, select] = useState("");
  const [library, setLibrary] = useState<PlaybookLibrary>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    portalRequest(
      selected
        ? `/api/portal/playbook?edition=${encodeURIComponent(selected)}`
        : "/api/portal/playbook",
    )
      .then((data) => {
        if (current) setLibrary(data);
      })
      .catch((err) => {
        if (current) setError(err.message);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [selected]);
  return (
    <section className="portal-paper edition-reader">
      {!!library?.editions.length && (
        <label className="field">
          {t("সংস্করণ", "Edition")}
          <select
            aria-label={t("সংস্করণ", "Edition")}
            value={selected || library.editions[0].id}
            onChange={(event) => select(event.target.value)}
          >
            {library.editions.map((edition) => (
              <option key={edition.id} value={edition.id}>
                {edition.version} ·{" "}
                {new Intl.DateTimeFormat(locale, {
                  dateStyle: "medium",
                  timeZone: "UTC",
                }).format(new Date(edition.released_on))}
              </option>
            ))}
          </select>
        </label>
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : loading ? (
        <p role="status">{t("লোড হচ্ছে…", "Loading edition…")}</p>
      ) : library?.edition ? (
        <article className="playbook-text" aria-label={library.edition.version}>
          {library.edition.cover_image && (
            <img
              className="edition-cover"
              src={library.edition.cover_image}
              width={300}
              height={400}
              alt={t(
                `${library.edition.version} সংস্করণের প্রচ্ছদ`,
                `Cover of ${library.edition.version}`,
              )}
            />
          )}
          <Markdown
            skipHtml
            remarkPlugins={[remarkGfm]}
            components={{
              h1: ({ children }) => <h2>{children}</h2>,
              h2: ({ children }) => <h3>{children}</h3>,
              table: ({ children }) => (
                <div className="markdown-table">
                  <table>{children}</table>
                </div>
              ),
            }}
          >
            {library.edition.markdown}
          </Markdown>
        </article>
      ) : (
        <p>
          {t(
            "প্রথম সংস্করণ প্রকাশ হলে এখানে পাবেন।",
            "Your first edition will appear here when Nur publishes it.",
          )}
        </p>
      )}
    </section>
  );
}
