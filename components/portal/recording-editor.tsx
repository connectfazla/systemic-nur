"use client";

import { useState } from "react";
import { usePortal } from "./context";
import type { PortalSession, Translate } from "../../lib/portal-types";
import { MAX_REPLAY_TITLE, type ReplayInput } from "../../lib/recordings";

type ReplayRow = ReplayInput & { key: string };
type ReplayDraft = { revision: number; rows: ReplayRow[] };

export function RecordingEditor({
  session,
  t,
  busy,
  work,
}: {
  session: PortalSession;
  t: Translate;
  busy: boolean;
  work: (operation: () => Promise<void>, success?: string) => Promise<void>;
}) {
  const { run, reload } = usePortal();
  const [draft, setDraft] = useState<ReplayDraft | null>(null);
  const revision = draft?.revision ?? session.recordingRevision ?? 0;
  const rows =
    draft?.rows ??
    (session.recordingLinks ?? []).map((url, i) => ({
      key: url,
      url,
      title:
        session.recordingTitles?.[i] ||
        t(`রেকর্ডিং ${i + 1}`, `Recording ${i + 1}`),
    }));
  function edit(next: ReplayRow[]) {
    setDraft({ revision, rows: next });
  }
  function move(index: number, offset: number) {
    const next = [...rows];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    edit(next);
  }
  function change(index: number, field: keyof ReplayInput, value: string) {
    edit(
      rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
  }
  return (
    <form
      className="recording-editor"
      aria-label={t("সেশনের রেকর্ডিং", "Session recordings")}
      onSubmit={(event) => {
        event.preventDefault();
        work(async () => {
          await run({
            action: "recordings",
            session: session.id,
            revision,
            replays: rows.map(({ title, url }) => ({ title, url })),
          });
          setDraft(null);
        });
      }}
    >
      {!rows.length && (
        <p>
          {t(
            "এই সেশনে কোনো YouTube রেকর্ডিং নেই।",
            "This session has no YouTube recordings.",
          )}
        </p>
      )}
      {rows.map((row, i) => (
        <fieldset key={row.key} disabled={busy}>
          <legend>{t(`রেকর্ডিং ${i + 1}`, `Recording ${i + 1}`)}</legend>
          <label className="field">
            {t("শিরোনাম", "Title")}
            <input
              name="title"
              required
              maxLength={MAX_REPLAY_TITLE}
              value={row.title}
              onChange={(e) => change(i, "title", e.target.value)}
            />
          </label>
          <label className="field">
            {t("Unlisted YouTube লিংক", "Unlisted YouTube link")}
            <input
              name="url"
              required
              type="url"
              value={row.url}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(e) => change(i, "url", e.target.value)}
            />
          </label>
          <div className="actions">
            <button
              type="button"
              className="portal-link"
              disabled={i === 0}
              onClick={() => move(i, -1)}
            >
              {t("উপরে নিন", "Move up")}
            </button>
            <button
              type="button"
              className="portal-link"
              disabled={i === rows.length - 1}
              onClick={() => move(i, 1)}
            >
              {t("নিচে নিন", "Move down")}
            </button>
            <button
              type="button"
              className="portal-link"
              onClick={() => edit(rows.filter((_, index) => index !== i))}
            >
              {t("সরান", "Remove")}
            </button>
          </div>
        </fieldset>
      ))}
      <div className="actions">
        <button
          type="button"
          className="portal-link"
          disabled={busy}
          onClick={() =>
            edit([...rows, { key: crypto.randomUUID(), title: "", url: "" }])
          }
        >
          {t("রেকর্ডিং যোগ করুন", "Add recording")}
        </button>
        {draft && (
          <button
            type="button"
            className="portal-link"
            disabled={busy}
            onClick={() =>
              work(
                async () => {
                  await reload();
                  setDraft(null);
                },
                t("সংরক্ষিত রেকর্ডিং লোড হয়েছে।", "Saved recordings reloaded."),
              )
            }
          >
            {t("সংরক্ষিত তালিকা আবার লোড করুন", "Reload saved recordings")}
          </button>
        )}
      </div>
      <button type="submit" className="action" disabled={busy || !draft}>
        {t("রেকর্ডিং সংরক্ষণ করুন", "Save recordings")}
      </button>
    </form>
  );
}
