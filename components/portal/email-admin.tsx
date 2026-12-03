"use client";

import { useEffect, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@base-ui/react/button";
import { portalRequest } from "../../lib/browser-portal";
import {
  emailVariables,
  type EmailEvent,
  type EmailTemplate,
  type PortalEmailState,
} from "../../lib/portal-email";
import {
  defaultManysendConfig,
  type EmailProvider,
  type EmailSettings,
  type SaveEmailProvider,
} from "../../lib/portal-email-settings";
import type { Translate } from "../../lib/portal-types";
import { usePortal } from "./context";
import "./email-admin.css";

const names = {
  welcome: ["স্বাগতম", "Welcome"],
  purchase: ["কেনাকাটা", "Purchase confirmation"],
  renewal: ["নবায়নের স্মরণবার্তা", "Renewal reminder"],
  expiry: ["সদস্যপদের মেয়াদ শেষ", "Membership expiry"],
  playbook_edition: ["প্লেবুক সংস্করণ", "Playbook edition"],
  meeting_reminder: ["মিটিংয়ের স্মরণবার্তা", "Meeting reminder"],
  new_replay: ["নতুন রেকর্ডিং", "New replay"],
} satisfies Record<EmailEvent, [string, string]>;

const statuses = {
  queued: ["অপেক্ষমাণ", "Queued"],
  sending: ["পাঠানো হচ্ছে", "Sending"],
  sent: ["সেবা গ্রহণ করেছে", "Provider accepted"],
  failed: ["ব্যর্থ", "Failed"],
  skipped: ["বাদ দেওয়া হয়েছে", "Skipped"],
} as const;

const demoEmail: PortalEmailState = {
  templates: (Object.keys(names) as EmailEvent[]).map((event) => ({
    event,
    enabled: true,
    subject: names[event][0],
    body: names[event][0] + "\n\n{{portal_url}}",
  })),
  deliveries: [
    {
      id: "demo-retry",
      event: "purchase",
      recipient: "reader@example.test",
      status: "failed",
      attempts: 3,
      last_error: "HTTP 429",
      created_at: "2026-12-01T04:00:00Z",
      available_at: "2026-12-01T04:35:00Z",
      sent_at: null,
    },
    {
      id: "demo",
      event: "welcome",
      recipient: "member@example.test",
      status: "sent",
      attempts: 1,
      last_error: null,
      created_at: "2026-12-01T03:00:00Z",
      available_at: "2026-12-01T03:00:00Z",
      sent_at: "2026-12-01T03:00:03Z",
    },
  ],
};
const demoProviders: EmailSettings = {
  active: "resend",
  revision: "preview",
  resend: { sender: "coach@example.test", hasKey: true },
  manysend: { sender: "", hasKey: false, config: defaultManysendConfig },
};

const emailPath = "/api/portal/email";
const providerPath = "/api/portal/email/providers";
const providerName = (provider: EmailProvider) =>
  provider === "resend" ? "Resend" : "Manysend";
const field = (data: FormData, key: string) =>
  String(data.get(key) ?? "").trim();

export default function EmailAdmin() {
  const { demo } = usePortal();
  const pathname = usePathname();
  const english = pathname === "/en" || pathname.startsWith("/en/");
  const t: Translate = (bn, en) => (english ? en : bn);
  const [view, setView] = useState<"templates" | "deliveries" | "providers">(
    "templates",
  );
  const [email, setEmail] = useState<PortalEmailState | null>(
    demo ? demoEmail : null,
  );
  const [settings, setSettings] = useState<EmailSettings | null>(
    demo ? demoProviders : null,
  );
  const [event, setEvent] = useState<EmailEvent>("welcome");
  const [provider, setProvider] = useState<EmailProvider>("resend");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [deliveryPage, setDeliveryPage] = useState(1);
  const [failedOnly, setFailedOnly] = useState(false);
  const deliveriesPath =
    `/api/portal/email?page=${deliveryPage}&status=${failedOnly ? "failed" : "all"}` as const;
  const rows =
    email?.deliveries.filter((row) => !failedOnly || row.status === "failed") ??
    [];
  const [refresh, setRefresh] = useState(0);
  const isProviderView = view === "providers";

  useEffect(() => {
    if (demo) return;
    let current = true;
    setError("");
    setBusy(true);
    const request = isProviderView
      ? portalRequest(providerPath).then((data) => {
          if (current) setSettings(data);
        })
      : portalRequest(deliveriesPath).then((data) => {
          if (current) setEmail(data);
        });
    request
      .catch((err: Error) => {
        if (current) setError(err.message);
      })
      .finally(() => {
        if (current) setBusy(false);
      });
    return () => {
      current = false;
    };
  }, [demo, isProviderView, deliveriesPath, refresh]);

  async function save(task: () => Promise<void>, success: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await task();
      setMessage(success);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("আবার চেষ্টা করুন।", "Please try again."),
      );
    } finally {
      setBusy(false);
    }
  }

  function saveTemplate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const template = {
      event,
      subject: field(data, "subject"),
      body: field(data, "body"),
      enabled: data.has("enabled"),
    };
    void save(
      async () => {
        if (!demo) await portalRequest(emailPath, template, "PATCH");
        setEmail(
          (prev) =>
            prev && {
              ...prev,
              templates: prev.templates.map((row) =>
                row.event === event ? template : row,
              ),
            },
        );
      },
      t("টেমপ্লেট সংরক্ষিত হয়েছে।", "Template saved."),
    );
  }

  function retry(id: string) {
    void save(
      async () => {
        if (demo) {
          setEmail(
            (prev) =>
              prev && {
                ...prev,
                deliveries: prev.deliveries.map((row) =>
                  row.id === id
                    ? { ...row, status: "queued", last_error: null }
                    : row,
                ),
              },
          );
        } else {
          await portalRequest(emailPath, { action: "retry", id });
          setEmail(await portalRequest(deliveriesPath));
        }
      },
      t("পুনরায় পাঠানোর তালিকায় যোগ হয়েছে।", "Queued for another attempt."),
    );
  }

  function saveProvider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!settings) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const body: SaveEmailProvider = {
      provider,
      revision: settings.revision,
      sender: field(data, "sender"),
      apiKey: field(data, "apiKey"),
      activate: data.has("activate"),
      ...(provider === "manysend"
        ? {
            config: {
              endpoint: field(data, "endpoint"),
              header: field(data, "header"),
              prefix: field(data, "prefix"),
              payload: field(data, "payload"),
              successField: field(data, "successField"),
              successValue: field(data, "successValue"),
            },
          }
        : {}),
    };
    void save(
      async () => {
        if (demo) {
          setSettings({
            ...settings,
            revision: crypto.randomUUID(),
            active: body.activate ? provider : settings.active,
            [provider]: {
              sender: body.sender,
              hasKey: true,
              ...(body.config && { config: body.config }),
            },
          });
        } else {
          const updated = await portalRequest(providerPath, body, "PATCH");
          setSettings(updated);
        }
        form.reset();
      },
      t("প্রদানকারীর সেটিংস সংরক্ষিত হয়েছে।", "Provider settings saved."),
    );
  }

  const template = email?.templates.find((row) => row.event === event);
  const labels = {
    templates: t("টেমপ্লেট", "Templates"),
    deliveries: t("পাঠানোর ইতিহাস", "Delivery history"),
    providers: t("প্রদানকারী", "Providers"),
  };
  return (
    <div className="email-workspace">
      <div className="email-tools">
        <div
          className="email-views"
          role="group"
          aria-label={t("ইমেইল পরিচালনা", "Email workspace")}
        >
          {(Object.keys(labels) as (keyof typeof labels)[]).map((item) => (
            <button
              type="button"
              key={item}
              aria-pressed={view === item}
              disabled={busy}
              onClick={() => {
                setView(item);
                setError("");
                setMessage("");
              }}
            >
              {labels[item]}
            </button>
          ))}
        </div>
        {!demo && (
          <Button
            className="portal-link"
            disabled={busy}
            onClick={() => setRefresh((n) => n + 1)}
          >
            {t("রিফ্রেশ", "Refresh")}
          </Button>
        )}
      </div>
      {demo && (
        <p className="email-note">
          {t(
            "প্রিভিউতে পরিবর্তন শুধু এই পৃষ্ঠায় দেখা যাবে।",
            "Preview changes last until you leave this page.",
          )}
        </p>
      )}
      {error && (
        <p role="alert" className="portal-error">
          {error}
        </p>
      )}
      <p role="status" className="email-feedback">
        {busy ? t("কাজ চলছে…", "Working…") : message}
      </p>
      {view === "templates" && email && (
        <section className="portal-paper">
          <h2 id="email-template-title">
            {t("ইমেইল টেমপ্লেট সম্পাদনা", "Edit email template")}
          </h2>
          <label className="field" htmlFor="email-event">
            {t("কখন পাঠানো হবে", "Trigger")}
            <select
              id="email-event"
              value={event}
              disabled={busy}
              onChange={(e) => {
                setEvent(e.target.value as EmailEvent);
                setMessage("");
              }}
            >
              {email.templates.map((row) => (
                <option key={row.event} value={row.event}>
                  {t(...names[row.event])}
                </option>
              ))}
            </select>
          </label>
          {template && (
            <form
              key={[
                template.event,
                template.subject,
                template.body,
                template.enabled,
              ].join("|")}
              aria-labelledby="email-template-title"
              onSubmit={saveTemplate}
            >
              <label className="field" htmlFor="email-subject">
                {t("বিষয়", "Subject")}
                <input
                  id="email-subject"
                  name="subject"
                  defaultValue={template.subject}
                  required
                  maxLength={200}
                />
              </label>
              <label className="field" htmlFor="email-body">
                {t("বার্তা", "Message")}
                <textarea
                  id="email-body"
                  name="body"
                  rows={6}
                  defaultValue={template.body}
                  required
                  maxLength={10000}
                />
              </label>
              <p className="email-note">
                {t("ব্যবহারযোগ্য ভেরিয়েবল", "Available variables")} ·{" "}
                {["portal_url", ...emailVariables[event]].map((token) => (
                  <code key={token}>{"{{" + token + "}} "}</code>
                ))}
              </p>
              <label className="check" htmlFor="email-enabled">
                <input
                  type="checkbox"
                  id="email-enabled"
                  name="enabled"
                  defaultChecked={template.enabled}
                />
                {t("এই ইমেইল চালু রাখুন", "Enable this email")}
              </label>
              <Button className="action" type="submit" disabled={busy}>
                {t("টেমপ্লেট সংরক্ষণ", "Save template")}
              </Button>
            </form>
          )}
        </section>
      )}
      {view === "deliveries" && email && (
        <section className="portal-paper">
          <h2>{t("সাম্প্রতিক ইমেইল", "Recent deliveries")}</h2>
          <label className="check">
            <input
              type="checkbox"
              checked={failedOnly}
              disabled={busy}
              onChange={(e) => {
                setFailedOnly(e.target.checked);
                setDeliveryPage(1);
              }}
            />
            {t("শুধু ব্যর্থ ডেলিভারি", "Show failed deliveries only")}
          </label>
          {!rows.length ? (
            <p>{t("এখনও কোনো ইমেইল নেই।", "No deliveries yet.")}</p>
          ) : (
            <ul className="email-deliveries">
              {rows.map((row) => (
                <li key={row.id}>
                  <div>
                    <strong>{row.recipient}</strong>
                    <span>{t(...names[row.event])}</span>
                  </div>
                  <div>
                    <strong>
                      {t(statuses[row.status][0], statuses[row.status][1])}
                    </strong>
                    <span>
                      {t("চেষ্টা", "Attempts")} · {row.attempts}
                    </span>
                  </div>
                  <time dateTime={row.sent_at || row.available_at}>
                    {new Date(row.sent_at || row.available_at).toLocaleString(
                      english ? "en-GB" : "bn-BD",
                      {
                        timeZone: "Asia/Dhaka",
                        dateStyle: "medium",
                        timeStyle: "short",
                      },
                    )}{" "}
                    · {t("ঢাকা", "Dhaka")}
                  </time>
                  {row.last_error && <p>{row.last_error}</p>}
                  {row.status === "failed" && (
                    <Button
                      className="portal-link"
                      disabled={busy}
                      onClick={() => retry(row.id)}
                    >
                      {t("আবার চেষ্টা করুন", "Retry delivery")}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {(deliveryPage > 1 || email.hasMore) && (
            <div className="actions">
              <Button
                className="portal-link"
                disabled={busy || deliveryPage === 1}
                onClick={() => setDeliveryPage(deliveryPage - 1)}
              >
                {t("আগের পাতা", "Previous page")}
              </Button>
              <Button
                className="portal-link"
                disabled={busy || !email.hasMore}
                onClick={() => setDeliveryPage(deliveryPage + 1)}
              >
                {t("পরের পাতা", "Next page")}
              </Button>
            </div>
          )}
        </section>
      )}
      {isProviderView && settings && (
        <section className="portal-paper">
          <h2 id="email-provider-title">
            {t("ইমেইল প্রদানকারী", "Sending provider")}
          </h2>
          <p>
            {t("বর্তমান প্রদানকারী", "Active provider")} ·{" "}
            <strong>{providerName(settings.active)}</strong>
          </p>
          <label className="field" htmlFor="email-provider">
            {t("সেটিংস সম্পাদনা", "Configure provider")}
            <select
              id="email-provider"
              value={provider}
              disabled={busy}
              onChange={(e) => {
                setProvider(e.target.value as EmailProvider);
                setMessage("");
              }}
            >
              <option value="resend">Resend</option>
              <option value="manysend">Manysend</option>
            </select>
          </label>
          <form
            key={provider + settings.revision}
            onSubmit={saveProvider}
            aria-labelledby="email-provider-title"
          >
            <label className="field" htmlFor="email-sender">
              {t("প্রেরকের ইমেইল", "Sender address")}
              <input
                id="email-sender"
                type="email"
                name="sender"
                autoComplete="off"
                required
                maxLength={254}
                defaultValue={settings[provider].sender}
              />
            </label>
            <label className="field" htmlFor="email-api-key">
              {t("API কী", "API key")}
              <input
                type="password"
                id="email-api-key"
                name="apiKey"
                autoComplete="new-password"
                maxLength={4096}
                disabled={demo}
                required={!demo && !settings[provider].hasKey}
                aria-describedby="email-key-help"
              />
            </label>
            <p id="email-key-help" className="email-note">
              {demo
                ? t("প্রিভিউতে নমুনা কী ব্যবহৃত হয়।", "Preview uses a sample key.")
                : settings[provider].hasKey
                  ? t(
                      "একটি কী সংরক্ষিত আছে। বদলাতে নতুন কী দিন।",
                      "A key is stored. Leave blank to keep it, or enter a replacement.",
                    )
                  : t(
                      "প্রদানকারীর ড্যাশবোর্ড থেকে একটি API কী দিন।",
                      "Enter an API key from your provider dashboard.",
                    )}
            </p>
            {provider === "manysend" && (
              <ManysendFields config={settings.manysend.config} t={t} />
            )}
            {provider !== settings.active && (
              <label className="check" htmlFor="email-activate">
                <input id="email-activate" type="checkbox" name="activate" />
                {t(
                  "পোর্টালের ইমেইল এই প্রদানকারী দিয়ে পাঠান",
                  "Use this provider for portal email",
                )}
              </label>
            )}
            <Button type="submit" className="action" disabled={busy}>
              {t("সেটিংস সংরক্ষণ", "Save provider settings")}
            </Button>
          </form>
        </section>
      )}
    </div>
  );
}

function ManysendFields({
  config,
  t,
}: {
  config: EmailSettings["manysend"]["config"];
  t: Translate;
}) {
  return (
    <>
      <label className="field" htmlFor="many-endpoint">
        {t("পাঠানোর HTTPS ঠিকানা", "HTTPS sending endpoint")}
        <input
          id="many-endpoint"
          type="url"
          name="endpoint"
          required
          maxLength={2048}
          defaultValue={config.endpoint}
        />
      </label>
      <p className="email-note">
        {t(
          "ঠিকানা বা প্রমাণীকরণ বদলালে কী আবার দিন।",
          "Re-enter the key when changing the endpoint or authentication method.",
        )}
      </p>
      <div className="form-grid">
        <label className="field" htmlFor="many-header">
          {t("প্রমাণীকরণ হেডার", "Authentication header")}
          <input
            id="many-header"
            required
            name="header"
            maxLength={80}
            defaultValue={config.header}
          />
        </label>
        <label className="field" htmlFor="many-prefix">
          {t("কী উপসর্গ (ঐচ্ছিক)", "Key prefix (optional)")}
          <input
            id="many-prefix"
            name="prefix"
            maxLength={40}
            defaultValue={config.prefix}
          />
        </label>
      </div>
      <p className="email-note">
        {t(
          "সরাসরি কী পাঠাতে উপসর্গ খালি রাখুন।",
          "Leave the prefix blank to send the raw key.",
        )}
      </p>
      <label className="field" htmlFor="many-payload">
        {t("JSON রিকোয়েস্ট বডি", "JSON request body")}
        <textarea
          id="many-payload"
          name="payload"
          required
          maxLength={8192}
          rows={8}
          defaultValue={config.payload}
          spellCheck={false}
        />
      </label>
      <p className="email-note">
        {t(
          "প্রদানকারীর ফিল্ডের নাম ব্যবহার করুন। প্রতিটি ভেরিয়েবল একটি সম্পূর্ণ JSON স্ট্রিং হিসেবে রাখুন। কী শুধু API কী ঘরে দিন।",
          "Use your provider’s field names. Keep each placeholder as a whole JSON string. Enter credentials in the API key field.",
        )}
      </p>
      <div className="form-grid">
        <label className="field" htmlFor="many-success">
          {t("সফলতার JSON ফিল্ড (ঐচ্ছিক)", "Success JSON field (optional)")}
          <input
            id="many-success"
            name="successField"
            maxLength={128}
            defaultValue={config.successField}
            placeholder="data.id"
          />
        </label>
        <label className="field" htmlFor="many-value">
          {t("প্রত্যাশিত মান (ঐচ্ছিক)", "Expected value (optional)")}
          <input
            id="many-value"
            name="successValue"
            maxLength={128}
            defaultValue={config.successValue}
          />
        </label>
      </div>
      <p className="email-note">
        {t(
          "ফিল্ড খালি থাকলে HTTP 2xx সফল ধরা হবে। ফিল্ড দিলে তাতে একটি মান থাকতে হবে বা সেটি প্রত্যাশিত মানের সঙ্গে মিলতে হবে।",
          "A blank field accepts any HTTP 2xx response. A specified field must contain a value, or match the expected value if supplied.",
        )}
      </p>
    </>
  );
}
