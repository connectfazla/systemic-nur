"use client";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { authClient, portalRequest } from "../../lib/browser-portal";
import { localPath } from "../../lib/language";
import Link from "../locale-link";

export function useSession() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    const client = authClient();
    if (!client) {
      setSession(null);
      return;
    }
    const { data } = client.auth.onAuthStateChange((_event, next) =>
      setSession(next),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}
export function AuthForm({ locale, returnPath = "/members/portal" }) {
  const t = (bn, en) => (locale === "en" ? en : bn);
  const [mode, setMode] = useState("signup"),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const configured = !!authClient();
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      email = String(f.get("email")).trim(),
      password = String(f.get("password"));
    setBusy(true);
    setNotice("");
    try {
      const client = authClient();
      const r =
        mode === "signup"
          ? await client.auth.signUp({
              email,
              password,
              options: {
                emailRedirectTo:
                  location.origin + localPath(returnPath, locale),
              },
            })
          : await client.auth.signInWithPassword({ email, password });
      if (r.error) throw r.error;
      if (!r.data.session)
        setNotice(
          t(
            "ইমেইল যাচাইয়ের লিংক দেখুন।",
            "Check your inbox for the email verification link.",
          ),
        );
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="wrap form-layout form-page">
      <div>
        <h1>{t("আপনার মেম্বার পোর্টাল", "Your member portal")}</h1>
        <p className="lead">
          {t(
            "বিনামূল্যে অ্যাকাউন্ট খুলুন। কেনার পরে আপনার সেশন, রেকর্ডিং ও Playbook এই অ্যাকাউন্টেই পাবেন।",
            "Create a free account. Your sessions, recordings and purchased Playbook all live here.",
          )}
        </p>
        <Link className="portal-link" locale={locale} href="/members/preview">
          {t("নমুনা পোর্টাল ঘুরে দেখুন", "Explore a demo account")}
          <ArrowRight size={16} />
        </Link>
      </div>
      <form className="form-sheet" onSubmit={submit}>
        <div className="portal-tabs">
          {[
            ["signup", t("অ্যাকাউন্ট খুলুন", "Sign up")],
            ["signin", t("সাইন ইন", "Sign in")],
          ].map(([v, name]) => (
            <button
              type="button"
              aria-pressed={v === mode}
              key={v}
              onClick={() => {
                setMode(v);
                setNotice("");
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <h2>
          {mode === "signup"
            ? t("ফ্রি অ্যাকাউন্ট খুলুন", "Create a free account")
            : t("আবার স্বাগতম", "Welcome back")}
        </h2>
        <label className="field">
          Email
          <input type="email" name="email" autoComplete="email" required />
        </label>
        <label className="field">
          {t("পাসওয়ার্ড", "Password")}
          <input
            type="password"
            name="password"
            minLength={mode === "signup" ? 8 : 1}
            required
            autoComplete={
              mode === "signup" ? "new-password" : "current-password"
            }
          />
        </label>
        <button className="action" disabled={!configured || busy}>
          {mode === "signup"
            ? t("অ্যাকাউন্ট খুলুন", "Create account")
            : t("সাইন ইন করুন", "Sign in")}
          <ArrowRight size={17} />
        </button>
        {!configured && (
          <p className="note">
            {t(
              "এই ইনস্টলেশনে অ্যাকাউন্ট সেবা এখনও সংযুক্ত হয়নি। নমুনা পোর্টাল ব্যবহার করতে পারেন।",
              "The account service is awaiting configuration on this installation. You can explore the demo account.",
            )}
          </p>
        )}
        <p role="status">{notice}</p>
      </form>
    </div>
  );
}
export function Checkout({ locale, product }) {
  const session = useSession(),
    t = (bn, en) => (locale === "en" ? en : bn);
  if (session === undefined)
    return <p className="wrap portal-loading">{t("লোড হচ্ছে…", "Loading…")}</p>;
  if (!session)
    return (
      <AuthForm
        locale={locale}
        returnPath={product === "playbook" ? "/checkout" : "/members/checkout"}
      />
    );
  return (
    <Billing
      key={session.user.id + product}
      {...{ locale, product, session, t }}
    />
  );
}
function Billing({ product, locale, session, t }) {
  const [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  const isBook = product === "playbook";
  async function pay(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const form = new FormData(e.currentTarget),
        key = "sn-checkout:" + session.user.id + ":" + product;
      let requestKey = sessionStorage.getItem(key);
      if (!requestKey) {
        requestKey = crypto.randomUUID();
        sessionStorage.setItem(key, requestKey);
      }
      const r = await portalRequest("/api/checkout", {
        ...Object.fromEntries(form),
        requestKey,
        consent: form.has("consent"),
        product,
        locale,
      });
      sessionStorage.removeItem(key);
      if (r.paid) {
        location.assign(localPath("/members/account", locale));
        return;
      }
      location.assign(r.url);
    } catch (error) {
      setNotice(error.message);
      setBusy(false);
    }
  }
  return (
    <div className="wrap form-layout form-page">
      <div>
        <h1>
          {isBook
            ? "AI Playbook V4"
            : t("৩০ দিনের সদস্যপদ", "30-day membership")}
        </h1>
        <p className="lead">
          {isBook
            ? t(
                "একবার কিনুন। ওয়ার্কবুক, guided video ও ৩০ দিনের সদস্যপদ পাবেন।",
                "Pay once for the workbook, guided video and 30 days of membership.",
              )
            : t(
                "বর্তমান মেয়াদ থাকলে তার শেষে ৩০ দিন যোগ হবে।",
                "Renewing an active membership adds 30 days to the end of the current term.",
              )}
        </p>
        <Link locale={locale} className="portal-link" href="/members/account">
          {t("আমার অর্ডার দেখুন", "View my orders")}
          <ArrowRight size={16} />
        </Link>
      </div>
      <form className="form-sheet" onSubmit={pay}>
        <h2>{t("বিলিং তথ্য", "Billing details")}</h2>
        <p>{session.user.email}</p>
        <div className="form-grid">
          {[
            ["name", t("পূর্ণ নাম", "Full name"), "name"],
            ["phone", t("ফোন", "Phone"), "tel"],
            ["address", t("ঠিকানা", "Street address"), "street-address"],
            ["city", t("শহর", "City"), "address-level2"],
            ["country", t("দেশ", "Country"), "country-name"],
          ].map(([name, label, auto]) => (
            <label className="field" key={name}>
              {label}
              <input
                name={name}
                required
                maxLength={50}
                type={name === "phone" ? "tel" : "text"}
                autoComplete={auto}
                defaultValue={name === "country" ? "Bangladesh" : undefined}
              />
            </label>
          ))}
        </div>
        <div className="total">
          <span>{t("মোট", "Total")}</span>
          <strong>{isBook ? "BDT 1,990" : "BDT 499"}</strong>
        </div>
        <label className="check">
          <input type="checkbox" name="consent" required />
          {t(
            "মূল্য ও শর্ত মেনে নিচ্ছি। ভুল বা দ্বৈত চার্জ সংশোধন করা হবে। অন্য পেমেন্ট ফেরতযোগ্য নয়।",
            "I accept the price and terms. Incorrect or duplicate charges are corrected. Other purchases are nonrefundable.",
          )}
        </label>
        <button className="action" disabled={busy}>
          {busy
            ? t("অপেক্ষা করুন…", "Please wait…")
            : t("SSLCommerz দিয়ে পেমেন্ট করুন", "Pay with SSLCommerz")}
          <ArrowRight size={16} />
        </button>
        <p role="status">{notice}</p>
        {notice && (
          <button
            type="button"
            className="portal-link"
            onClick={() => {
              sessionStorage.removeItem(
                "sn-checkout:" + session.user.id + ":" + product,
              );
              setNotice("");
            }}
          >
            {t("নতুন পেমেন্ট চেষ্টা শুরু করুন", "Start a new checkout attempt")}
          </button>
        )}
      </form>
    </div>
  );
}
