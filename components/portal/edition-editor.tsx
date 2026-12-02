"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@base-ui/react/button";
import { Input } from "@base-ui/react/input";
import { portalRequest } from "../../lib/browser-portal";
import {
  MAX_MARKDOWN_BYTES,
  type EditionSummary,
  type Translate,
} from "../../lib/portal-types";

export function EditionEditor({
  editions,
  demo,
  t,
  reload,
}: {
  editions: EditionSummary[];
  demo: boolean;
  t: Translate;
  reload: () => Promise<void>;
}) {
  const [id, choose] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const current = editions.find((item) => item.id === id);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || demo) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const version = String(fields.get("version") ?? "").trim();
    const released_on = String(fields.get("date") ?? "") || undefined;
    const file = fields.get("file");
    setBusy(true);
    setMessage("");
    try {
      let markdown: string | undefined;
      if (file instanceof File && file.name) {
        if (
          !/\.(?:md|markdown)$/i.test(file.name) ||
          file.size > MAX_MARKDOWN_BYTES
        )
          throw new Error(
            t(
              "১ MiB-এর মধ্যে একটি Markdown ফাইল দিন।",
              "Choose a Markdown file up to 1 MiB.",
            ),
          );
        markdown = new TextDecoder("utf-8", { fatal: true }).decode(
          await file.arrayBuffer(),
        );
      }
      if (current)
        await portalRequest("/api/portal/playbook", {
          id: current.id,
          version,
          released_on,
          markdown,
        });
      else {
        if (!markdown)
          throw new Error(
            t("একটি Markdown ফাইল দিন।", "Choose a Markdown file."),
          );
        await portalRequest("/api/portal/playbook", {
          version,
          released_on,
          markdown,
        });
      }
      await reload();
      form.reset();
      choose("");
      setMessage(t("সংস্করণটি সংরক্ষিত হয়েছে।", "Edition saved."));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="portal-paper">
      <h2>{t("Playbook সংস্করণ", "Playbook editions")}</h2>
      <p>
        {t(
          "নতুন সংস্করণ যোগ করলে ক্রেতারা পুরোনো সংস্করণও পড়তে পারবেন।",
          "Publish a new edition to give every buyer the update and keep earlier editions in their library.",
        )}
      </p>
      <label className="field">
        {t("সম্পাদনা করুন", "Choose an edition")}
        <select
          value={id}
          onChange={(e) => {
            choose(e.target.value);
            setMessage("");
          }}
        >
          <option value="">{t("নতুন সংস্করণ", "New edition")}</option>
          {editions.map((item) => (
            <option key={item.id} value={item.id}>
              {item.version}
            </option>
          ))}
        </select>
      </label>
      <form key={id} onSubmit={save}>
        <label className="field">
          {t("সংস্করণের নাম", "Edition name")}
          <Input
            name="version"
            defaultValue={current?.version}
            required
            maxLength={60}
            placeholder="V4.1"
          />
        </label>
        <label className="field">
          {t("প্রকাশের তারিখ", "Release date")}
          <input type="date" name="date" defaultValue={current?.released_on} />
        </label>
        <label className="field">
          {current
            ? t(
                "বিকল্প Markdown ফাইল (ঐচ্ছিক)",
                "Replacement Markdown file (optional)",
              )
            : t("Markdown ফাইল", "Markdown file")}
          <input
            type="file"
            name="file"
            accept=".md,.markdown,text/markdown"
            required={!current}
          />
        </label>
        <Button type="submit" className="action" disabled={demo || busy}>
          {current
            ? t("পরিবর্তন সংরক্ষণ করুন", "Save changes")
            : t("সংস্করণ প্রকাশ করুন", "Publish edition")}
        </Button>
        {demo && (
          <p>
            {t(
              "প্রকাশ করতে অ্যাডমিন অ্যাকাউন্টে প্রবেশ করুন।",
              "Sign in as an admin to publish.",
            )}
          </p>
        )}
      </form>
      <p role="status">{message}</p>
    </section>
  );
}
