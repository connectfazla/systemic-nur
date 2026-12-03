"use client";
import { Button } from "@base-ui/react/button";
import { Input } from "@base-ui/react/input";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { localPath, type Locale } from "../../lib/language";
import type { Translate } from "../../lib/portal-types";
import {
  changeAccountPassword,
  discardRecovery,
  openRecovery,
  passwordAuthConfigured,
  updateRecoveryPassword,
} from "../../lib/password-auth";
import Link from "../locale-link";

const resetPath = "/members/reset-password";

function passwordError(error: unknown, t: Translate) {
  const code =
    error && typeof error === "object" && "code" in error && error.code;
  switch (code) {
    case "invalid_credentials":
      return t(
        "বর্তমান পাসওয়ার্ডটি মিলছে না। আবার লিখুন।",
        "Check your current password and try again.",
      );
    case "same_password":
      return t(
        "আগের পাসওয়ার্ড থেকে আলাদা একটি পাসওয়ার্ড দিন।",
        "Choose a password different from your previous one.",
      );
    case "weak_password":
      return t(
        "আরও শক্তিশালী পাসওয়ার্ড দিন। অক্ষর, সংখ্যা ও চিহ্ন ব্যবহার করুন।",
        "Use a stronger password with letters, numbers and symbols.",
      );
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return t(
        "অনুগ্রহ করে কিছুক্ষণ পরে আবার চেষ্টা করুন।",
        "Please wait a little before trying again.",
      );
    default:
      return t(
        "অনুরোধটি সম্পন্ন হয়নি। আবার চেষ্টা করুন অথবা নতুন লিংক নিন।",
        "The request could not be completed. Try again or request a new link.",
      );
  }
}

function NewPassword({ t }: { t: Translate }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <>
      <label className="field" htmlFor={id}>
        {t(
          "নতুন পাসওয়ার্ড (অন্তত ৮ অক্ষর)",
          "New password (at least 8 characters)",
        )}
        <Input
          id={id}
          type={visible ? "text" : "password"}
          name="password"
          required
          minLength={8}
          autoComplete="new-password"
        />
      </label>
      <Button
        type="button"
        className="portal-link"
        aria-pressed={visible}
        onClick={() => setVisible(!visible)}
      >
        {t("নতুন পাসওয়ার্ড দেখুন", "Show new password")}
      </Button>
    </>
  );
}

export function AccountPassword({
  locale,
  userId,
  email,
}: {
  locale: Locale;
  userId: string;
  email: string;
}) {
  const t: Translate = (bn, en) => (locale === "en" ? en : bn);
  const currentId = useId();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  async function change(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setNotice("");
    try {
      const signedIn = await changeAccountPassword(
        userId,
        email,
        String(fields.get("current")),
        String(fields.get("password")),
      );
      form.reset();
      setNotice(
        signedIn
          ? t("পাসওয়ার্ড পরিবর্তন হয়েছে।", "Your password has been changed.")
          : t(
              "পাসওয়ার্ড পরিবর্তন হয়েছে। নতুন পাসওয়ার্ড দিয়ে আবার সাইন ইন করুন।",
              "Your password has been changed. Sign in again with your new password.",
            ),
      );
    } catch (error) {
      setNotice(passwordError(error, t));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="portal-paper">
      <h2>{t("পাসওয়ার্ড পরিবর্তন", "Change password")}</h2>
      <form method="post" onSubmit={change}>
        <input
          type="hidden"
          name="email"
          autoComplete="username"
          value={email}
        />
        <label className="field" htmlFor={currentId}>
          {t("বর্তমান পাসওয়ার্ড", "Current password")}
          <Input
            id={currentId}
            type="password"
            name="current"
            autoComplete="current-password"
            required
          />
        </label>
        <NewPassword t={t} />
        <Button type="submit" className="action" disabled={busy}>
          {t("পাসওয়ার্ড পরিবর্তন করুন", "Change password")}
        </Button>
        <p role="status">{notice}</p>
      </form>
      <Link locale={locale} className="portal-link" href={resetPath}>
        {t("পাসওয়ার্ড ভুলে গেছেন?", "Forgot your password?")}
      </Link>
    </section>
  );
}

type Recovery = Awaited<ReturnType<typeof openRecovery>>;
export function PasswordRecovery({ locale }: { locale: Locale }) {
  const t: Translate = (bn, en) => (locale === "en" ? en : bn);
  const id = useId();
  const pending = useRef<Promise<Recovery> | null>(null);
  const [recovery, setRecovery] = useState<Recovery | null>(null);
  const [unavailable, setUnavailable] = useState(!passwordAuthConfigured);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!passwordAuthConfigured) return;
    let active = true;
    // Strict Mode can mount the effect twice. Redeem each one-time code once.
    pending.current ??= openRecovery();
    pending.current.then(
      (result) => {
        if (active) setRecovery(result);
      },
      () => {
        if (active) setUnavailable(true);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  function restart() {
    if (!recovery) return;
    discardRecovery();
    setRecovery({ ...recovery, email: null, invalid: false });
    setNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !recovery) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setNotice("");
    try {
      if (recovery.email) {
        if (
          await updateRecoveryPassword(
            recovery.email,
            String(fields.get("password")),
          )
        ) {
          setDone(true);
        } else {
          setRecovery({ ...recovery, email: null, invalid: true });
        }
      } else {
        const { error } = await recovery.auth.resetPasswordForEmail(
          String(fields.get("email")).trim(),
          {
            redirectTo: window.location.origin + localPath(resetPath, locale),
          },
        );
        if (error) throw error;
        setRecovery({ ...recovery, invalid: false });
        setNotice(
          t(
            "এই ইমেইলে অ্যাকাউন্ট থাকলে একটি লিংক পাবেন। এই ব্রাউজারেই সর্বশেষ লিংকটি খুলুন।",
            "If you have an account with that email, you’ll receive a reset link. Open the newest link in this browser.",
          ),
        );
      }
    } catch (error) {
      setNotice(passwordError(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wrap form-layout form-page member-auth">
      <div>
        <h1>{t("পাসওয়ার্ড রিসেট", "Reset your password")}</h1>
        <Link
          locale={locale}
          className="portal-link"
          href="/members/portal?signin=1"
        >
          {t("মেম্বার পোর্টালে ফিরুন", "Return to the member portal")}
        </Link>
      </div>
      {unavailable ? (
        <p role="status">
          {t(
            "অ্যাকাউন্ট সেবা পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।",
            "The account service is unavailable. Please try again later.",
          )}
        </p>
      ) : !recovery ? (
        <p role="status">{t("লোড হচ্ছে…", "Loading…")}</p>
      ) : done ? (
        <div className="form-sheet" role="status">
          <h2>{t("পাসওয়ার্ড পরিবর্তন হয়েছে", "Password updated")}</h2>
          <p>
            {t(
              "পরের বার সাইন ইন করতে নতুন পাসওয়ার্ড ব্যবহার করুন।",
              "Use your new password the next time you sign in.",
            )}
          </p>
        </div>
      ) : (
        <form className="form-sheet" method="post" onSubmit={submit}>
          {recovery.email ? (
            <>
              <h2>{t("নতুন পাসওয়ার্ড দিন", "Choose a new password")}</h2>
              <p>{recovery.email}</p>
              <input
                type="hidden"
                name="email"
                autoComplete="username"
                value={recovery.email}
              />
              <NewPassword t={t} />
            </>
          ) : (
            <>
              <h2>{t("ইমেইলে রিসেট লিংক নিন", "Get a reset link by email")}</h2>
              {recovery.invalid && (
                <p role="alert">
                  {t(
                    "লিংকটি ব্যবহার করা যায়নি। এই ব্রাউজার থেকে নতুন লিংক নিন।",
                    "This link could not be used. Request a new link from this browser.",
                  )}
                </p>
              )}
              <label className="field" htmlFor={id}>
                {t("অ্যাকাউন্টের ইমেইল", "Account email")}
                <Input
                  id={id}
                  type="email"
                  name="email"
                  autoComplete="username"
                  spellCheck={false}
                  required
                />
              </label>
            </>
          )}
          <Button type="submit" className="action" disabled={busy}>
            {recovery.email
              ? t("নতুন পাসওয়ার্ড সংরক্ষণ করুন", "Save new password")
              : t("রিসেট লিংক পাঠান", "Send reset link")}
          </Button>
          {recovery.email && (
            <Button
              type="button"
              className="portal-link"
              disabled={busy}
              onClick={restart}
            >
              {t("নতুন লিংক নিন", "Request a new link")}
            </Button>
          )}
          <p role="status">{notice}</p>
        </form>
      )}
    </div>
  );
}
