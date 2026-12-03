"use client";
import { Button } from "@base-ui/react/button";
import { Input } from "@base-ui/react/input";
import { useEffect, useId, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { ArrowRight } from "lucide-react";
import { authClient, portalRequest } from "../../lib/browser-portal";
import { localPath, type Locale } from "../../lib/language";
import type { Product, Translate } from "../../lib/portal-types";
import Link from "../locale-link";

export function useSession() {
  const [session, setSession] = useState<Session | null>();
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
export function AuthForm({
  locale,
  returnPath = "/members/portal",
}: {
  locale: Locale;
  returnPath?: string;
}) {
  const t: Translate = (bn, en) => (locale === "en" ? en : bn);
  const coach = returnPath === "/members/admin";
  const emailId = useId();
  const passwordId = useId();
  const [mode, setMode] = useState<"signup" | "signin">(
      coach ? "signin" : "signup",
    ),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("signin") === "1")
      setMode("signin");
  }, []);
  const configured = !!authClient();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget),
      email = String(f.get("email")).trim(),
      password = String(f.get("password"));
    setBusy(true);
    setNotice("");
    try {
      const client = authClient();
      if (!client) throw new Error("The account service is unavailable.");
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
      const code = err && typeof err === "object" && "code" in err && err.code;
      switch (code) {
        case "invalid_credentials":
          setNotice(
            t(
              "ইমেইল ও পাসওয়ার্ড মিলিয়ে আবার চেষ্টা করুন।",
              "Check your email and password and try again.",
            ),
          );
          break;
        case "email_not_confirmed":
          setNotice(
            t(
              "আগে ইমেইলের লিংক দিয়ে অ্যাকাউন্ট যাচাই করুন।",
              "Confirm your account using the link in your email.",
            ),
          );
          break;
        case "weak_password":
          setNotice(
            t(
              "আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।",
              "Please choose a stronger password.",
            ),
          );
          break;
        case "over_request_rate_limit":
        case "over_email_send_rate_limit":
          setNotice(
            t(
              "কিছুক্ষণ পরে আবার চেষ্টা করুন।",
              "Please wait a little before trying again.",
            ),
          );
          break;
        default:
          setNotice(
            t(
              "অনুরোধটি সম্পন্ন হয়নি। তথ্য মিলিয়ে আবার চেষ্টা করুন।",
              "The request could not be completed. Check your details and try again.",
            ),
          );
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="wrap form-layout form-page member-auth">
      <div>
        <h1>
          {coach
            ? t("কোচ প্যানেল", "Coach panel")
            : t("আপনার মেম্বার পোর্টাল", "Your member portal")}
        </h1>
        <p className="lead">
          {coach
            ? t(
                "আপনার অ্যাডমিন অ্যাকাউন্ট দিয়ে সাইন ইন করুন।",
                "Sign in with your administrator account.",
              )
            : t(
                "বিনামূল্যে অ্যাকাউন্ট খুলুন। কেনার পরে আপনার সেশন, রেকর্ডিং ও Playbook এই অ্যাকাউন্টেই পাবেন।",
                "Create a free account. Your sessions, recordings and purchased Playbook all live here.",
              )}
        </p>
        {!coach && (
          <Link className="portal-link" locale={locale} href="/members/preview">
            {t("নমুনা পোর্টাল ঘুরে দেখুন", "Explore a demo account")}
            <ArrowRight size={16} />
          </Link>
        )}
      </div>
      <form className="form-sheet" method="post" onSubmit={submit}>
        {!coach && (
          <div className="portal-tabs">
            {(
              [
                ["signup", t("অ্যাকাউন্ট খুলুন", "Sign up")],
                ["signin", t("সাইন ইন", "Sign in")],
              ] as const
            ).map(([v, name]) => (
              <Button
                type="button"
                disabled={busy}
                aria-pressed={v === mode}
                key={v}
                onClick={() => {
                  setMode(v);
                  setNotice("");
                }}
              >
                {name}
              </Button>
            ))}
          </div>
        )}
        <h2>
          {mode === "signup"
            ? t("ফ্রি অ্যাকাউন্ট খুলুন", "Create a free account")
            : t("আবার স্বাগতম", "Welcome back")}
        </h2>
        <label className="field" htmlFor={emailId}>
          {t("ইমেইল", "Email")}
          <Input
            id={emailId}
            type="email"
            name="email"
            spellCheck={false}
            autoComplete="username"
            required
          />
        </label>
        <label className="field" htmlFor={passwordId}>
          {t("পাসওয়ার্ড", "Password")}
          <Input
            id={passwordId}
            type="password"
            name="password"
            minLength={mode === "signup" ? 8 : 1}
            required
            autoComplete={
              mode === "signup" ? "new-password" : "current-password"
            }
          />
        </label>
        <Button type="submit" className="action" disabled={!configured || busy}>
          {mode === "signup"
            ? t("অ্যাকাউন্ট খুলুন", "Create account")
            : t("সাইন ইন করুন", "Sign in")}
          <ArrowRight size={17} />
        </Button>
        <Link
          locale={locale}
          className="portal-link"
          href="/members/reset-password"
        >
          {t("পাসওয়ার্ড ভুলে গেছেন?", "Forgot your password?")}
        </Link>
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
export function Checkout({
  locale,
  product,
}: {
  locale: Locale;
  product: Product;
}) {
  const session = useSession();
  const t: Translate = (bn, en) => (locale === "en" ? en : bn);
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
function Billing({
  product,
  locale,
  session,
  t,
}: {
  product: Product;
  locale: Locale;
  session: Session;
  t: Translate;
}) {
  const [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  const isBook = product === "playbook";
  async function pay(e: FormEvent<HTMLFormElement>) {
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
        name: String(form.get("name") ?? ""),
        phone: String(form.get("phone") ?? ""),
        address: String(form.get("address") ?? ""),
        city: String(form.get("city") ?? ""),
        country: String(form.get("country") ?? ""),
        requestKey,
        consent: form.has("consent"),
        product,
        locale,
      });
      sessionStorage.removeItem(key);
      if ("paid" in r) {
        location.assign(localPath("/members/account", locale));
        return;
      }
      location.assign(r.url);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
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
                "একবার কিনলেই Playbook-এর পুরোনো ও নতুন সব সংস্করণ, ওয়ার্কবুক, গাইডেড ভিডিও ও ৩০ দিনের সদস্যপদ পাবেন।",
                "One purchase includes all past and future Playbook editions, the workbook, the guided video, and 30 days of membership.",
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
      <form className="form-sheet" method="post" onSubmit={pay}>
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
              <Input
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
        <Button type="submit" className="action" disabled={busy}>
          {busy
            ? t("অপেক্ষা করুন…", "Please wait…")
            : t("SSLCommerz দিয়ে পেমেন্ট করুন", "Pay with SSLCommerz")}
          <ArrowRight size={16} />
        </Button>
        <p role="status">{notice}</p>
        {notice && (
          <Button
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
          </Button>
        )}
      </form>
    </div>
  );
}
