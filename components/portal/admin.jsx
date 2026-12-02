"use client";
import { useState } from "react";
import { usePortal } from "./context";
import { formatDate } from "../../lib/portal-preview";
export function OrderList({ orders, locale, t, staff = false }) {
  const { run, demo } = usePortal();
  const [checking, setChecking] = useState(null);
  const [notice, setNotice] = useState("");
  async function refresh(id) {
    setChecking(id);
    setNotice("");
    try {
      await run({ action: "refreshOrder", id });
      setNotice(t("অর্ডারের সর্বশেষ অবস্থা দেখানো হচ্ছে।", "Showing the latest order status."));
    } catch (e) {
      setNotice(e.message);
    } finally {
      setChecking(null);
    }
  }
  return (
    <section className="portal-paper">
      <h2>
        {staff
          ? t("সাম্প্রতিক অর্ডার", "Recent orders")
          : t("আমার অর্ডার", "My orders")}
      </h2>
      {!orders.length ? (
        <p>{t("এখনও কোনো অর্ডার নেই।", "No orders yet.")}</p>
      ) : (
        <ul className="order-list">
          {orders.map((o) => (
            <li key={o.id}>
              <div>
                <strong>
                  {o.product === "playbook"
                    ? "AI Playbook V4"
                    : "Systemic Nur Members"}
                </strong>
                <span>
                  {staff ? o.buyer_email + " · " : ""}
                  {formatDate(Date.parse(o.created_at), locale)} · BDT{" "}
                  {Number(o.amount).toLocaleString("en")}
                </span>
                <small>{o.id}</small>
              </div>
              <b>
                {
                  {
                    paid: t("পরিশোধিত", "Paid"),
                    pending: t("অপেক্ষমাণ", "Pending"),
                    creating: t("শুরু হয়েছে", "Started"),
                    review: t("যাচাই চলছে", "Under review"),
                    failed: t("ব্যর্থ", "Failed"),
                    cancelled: t("বাতিল", "Cancelled"),
                  }[o.status]
                }
              </b>
              {!demo && ["pending", "review", "creating"].includes(o.status) && (
                <button className="portal-link" disabled={!!checking} onClick={() => refresh(o.id)}>
                  {t("পেমেন্ট যাচাই করুন", "Check payment status")}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <p role="status">{notice}</p>
    </section>
  );
}
export function Admin({ locale, t, state }) {
  const { run, demo, upload } = usePortal(),
    [chosen, choose] = useState("new"),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const ordered = [...state.sessions].sort((a, b) => b.start - a.start),
    s = ordered.find((x) => x.id === chosen);
  const [filter, setFilter] = useState("");
  async function work(fn) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await fn();
      setMessage(t("সংরক্ষিত হয়েছে।", "Saved."));
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  const title = (x) => x.topic || t("প্রশ্নোত্তর সেশন", "Q&A session");
  return (
    <>
      <h1>{t("অ্যাডমিন ডেস্ক", "Admin desk")}</h1>
      <p className="portal-intro">
        {t(
          "সেশন পরিচালনা, প্রশ্ন বাছাই ও সদস্যদের পণ্য প্রকাশ করুন।",
          "Schedule sessions, select questions, and publish member materials.",
        )}
      </p>
      <p role="status" aria-live="polite">
        {message}
      </p>
      <section className="portal-paper">
        <h2>{t("সেশন পরিচালনা", "Manage sessions")}</h2>
        <label className="field">
          {t("সেশন বেছে নিন", "Choose session")}
          <select value={chosen} onChange={(e) => choose(e.target.value)}>
            <option value="new">{t("নতুন সেশন", "New session")}</option>
            {ordered.map((x) => (
              <option key={x.id} value={x.id}>
                {formatDate(x.start, locale)} · {title(x)}
              </option>
            ))}
          </select>
        </label>
        <form
          key={chosen}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            work(async () => {
              const start = Date.parse(f.get("start") + ":00+06:00");
              await run({
                action: "session",
                id: s?.id,
                topic: f.get("topic"),
                start,
                meeting: f.get("meeting"),
              });
            });
          }}
        >
          <label className="field">
            {t("বিষয়", "Session topic")}
            <input
              required
              maxLength={160}
              name="topic"
              defaultValue={s ? title(s) : ""}
            />
          </label>
          <div className="form-grid">
            <label className="field">
              {t("তারিখ ও সময় (ঢাকা)", "Date and time (Dhaka)")}
              <input
                type="datetime-local"
                name="start"
                required
                defaultValue={
                  s
                    ? new Date(s.start + 21600000).toISOString().slice(0, 16)
                    : ""
                }
              />
            </label>
            <label className="field">
              {t("মিটিং লিংক", "Meeting link")}
              <input
                type="url"
                name="meeting"
                pattern="https://.+"
                defaultValue={s?.meeting || ""}
              />
            </label>
          </div>
          <button className="action" disabled={busy}>
            {t("সেশন সংরক্ষণ করুন", "Save session")}
          </button>
        </form>
      </section>
      <section className="portal-paper">
        <h2>{t("প্রশ্ন বাছাই", "Question queue")}</h2>
        <label className="field">
          {t("সেশন অনুযায়ী দেখুন", "Filter by session")}
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">{t("সব সেশন", "All sessions")}</option>
            {ordered.map((x) => (
              <option key={x.id} value={x.id}>
                {formatDate(x.start, locale)} · {title(x)}
              </option>
            ))}
          </select>
        </label>
        {state.questions
          .filter((q) => !filter || q.session === filter)
          .map((q) => (
            <div className="queue-row" key={q.session + q.profile}>
              <p>{q.text}</p>
              <small>{formatDate(q.updated, locale, true)}</small>
              <label className="check">
                <input
                  type="checkbox"
                  checked={q.selected}
                  disabled={busy}
                  onChange={(e) =>
                    work(() =>
                      run({
                        action: "select",
                        session: q.session,
                        profile: q.profile,
                        selected: e.target.checked,
                      }),
                    )
                  }
                />
                {t(
                  "আলোচনার জন্য নির্বাচিত (ব্যক্তিগত)",
                  "Selected for discussion (private)",
                )}
              </label>
            </div>
          ))}
        {!state.questions.some((q) => !filter || q.session === filter) && (
          <p>{t("এখনও প্রশ্ন আসেনি।", "No questions yet.")}</p>
        )}
      </section>
      <section className="portal-paper">
        <h2>{t("সুরক্ষিত কনটেন্ট প্রকাশ", "Publish protected content")}</h2>
        {demo ? (
          <p>
            {t(
              "লাইভ অ্যাডমিন অ্যাকাউন্ট থেকে সুরক্ষিত ফাইল আপলোড করা যায়।",
              "Protected file uploads are available in the live admin account.",
            )}
          </p>
        ) : (
          <PublishForm
            {...{ ordered, title, t, busy }}
            onPublish={(...args) => work(() => upload(...args))}
          />
        )}
      </section>
      {!demo && (
        <section className="portal-paper">
          <h2>{t("পুরোনো কেনাকাটা যুক্ত করুন", "Link an existing purchase")}</h2>
          <p>
            {t(
              "পুরোনো পেমেন্টের রসিদ যাচাই করে তথ্য দিন। একই ইমেইল যাচাই করা অ্যাকাউন্ট অ্যাক্সেস পাবে।",
              "Check the original payment record first. Access is claimed by the verified account with the matching email.",
            )}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              work(() =>
                run({
                  action: "legacy",
                  email: f.get("email"),
                  reference: f.get("reference"),
                  ownsBook: f.has("book"),
                  until: f.get("until") ? f.get("until") + ":00+06:00" : null,
                }),
              );
            }}
          >
            <label className="field">
              Email
              <input type="email" name="email" required />
            </label>
            <label className="field">
              {t("পেমেন্ট রেফারেন্স", "Original payment reference")}
              <input name="reference" required maxLength={120} />
            </label>
            <label className="check">
              <input type="checkbox" name="book" />
              AI Playbook V4
            </label>
            <label className="field">
              {t(
                "সদস্যপদের শেষ সময় (ঢাকা, ঐচ্ছিক)",
                "Membership expiry (Dhaka, optional)",
              )}
              <input type="datetime-local" name="until" />
            </label>
            <button className="action" disabled={busy}>
              {t("কেনাকাটা যুক্ত করুন", "Link purchase")}
            </button>
          </form>
        </section>
      )}
      <OrderList orders={state.orders || []} {...{ locale, t }} staff />
    </>
  );
}
function PublishForm({ ordered, title, t, busy, onPublish }) {
  const [kind, setKind] = useState("workbook");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        onPublish(kind, f.get("file"), f.get("session"));
      }}
    >
      <label className="field">
        {t("ফাইলের ধরন", "Material")}
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="workbook">Playbook PDF</option>
          <option value="video">
            {t("Playbook guided video", "Playbook guided video")}
          </option>
          <option value="recording">
            {t("সেশন রেকর্ডিং", "Session recording")}
          </option>
        </select>
      </label>
      {kind === "recording" && (
        <label className="field">
          {t("সেশন", "Session")}
          <select name="session" required>
            {ordered.map((x) => (
              <option key={x.id} value={x.id}>
                {title(x)} · {new Date(x.start).toISOString().slice(0, 10)}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="field">
        {t("ফাইল", "File")}
        <input
          key={kind}
          type="file"
          name="file"
          required
          accept={kind === "workbook" ? ".pdf" : ".mp4,.webm"}
        />
      </label>
      <button className="action" disabled={busy}>
        {t("আপলোড ও প্রকাশ করুন", "Upload and publish")}
      </button>
    </form>
  );
}
