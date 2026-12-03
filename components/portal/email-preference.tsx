"use client";
import { useState } from "react";
import type { Translate } from "../../lib/portal-types";
import { usePortal } from "./context";

export function EmailPreference({
  enabled,
  t,
}: {
  enabled: boolean;
  t: Translate;
}) {
  const { run } = usePortal();
  const [pending, setPending] = useState<boolean | null>(null);
  const [notice, setNotice] = useState("");
  async function save(value: boolean) {
    setPending(value);
    setNotice("");
    try {
      await run({ action: "emailPreference", enabled: value });
      setNotice(t("পছন্দ সংরক্ষিত হয়েছে।", "Email preference saved."));
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : t("আবার চেষ্টা করুন।", "Please try again."),
      );
    } finally {
      setPending(null);
    }
  }
  return (
    <section className="portal-paper">
      <h2>{t("ইমেইল পছন্দ", "Email preferences")}</h2>
      <label className="check">
        <input
          type="checkbox"
          checked={pending ?? enabled}
          disabled={pending !== null}
          onChange={(e) => save(e.target.checked)}
        />
        {t(
          "Playbook আপডেট, সেশনের রিমাইন্ডার ও নতুন রেকর্ডিং পাঠান",
          "Email me about Playbook updates, upcoming sessions, and new replays",
        )}
      </label>
      <p>
        {t(
          "কেনাকাটা ও সদস্যপদের মেয়াদ সংক্রান্ত ইমেইল আলাদাভাবে পাঠানো হয়।",
          "Purchase and membership notices are sent separately.",
        )}
      </p>
      <p role="status">{notice}</p>
    </section>
  );
}
