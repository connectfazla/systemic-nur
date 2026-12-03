import type { Locale } from "./language";
import type { PortalView } from "../components/portal/context";
import { notFound } from "next/navigation";
import {
  Playbook,
  Membership,
  Consultation,
  Masterclass,
} from "../components/programs";
import { Results, About, News, FreeCourses, Qr } from "../components/editorial";
import Home from "../components/home";
import { languageAlternates } from "./language";
import { Suspense } from "react";
import PortalScreen from "../components/portal/screen";
import { PasswordRecovery } from "../components/portal/password";
import { Checkout } from "../components/portal/auth";
function portal(view: PortalView, demo = false) {
  return function PortalPage({ locale }: { locale: Locale }) {
    return (
      <Suspense fallback={<div className="wrap portal-loading">…</div>}>
        <PortalScreen locale={locale} view={view} demo={demo} />
      </Suspense>
    );
  };
}
const routes: Record<
  string,
  [string, React.ComponentType<{ locale: Locale }>]
> = {
  "": ["Systems Over Shortcuts", Home],
  live: ["Masterclass recordings", Masterclass],
  masterclass: ["Masterclass recordings", Masterclass],
  "masterclass/readiness": ["Masterclass readiness check", Masterclass],
  playbook: ["AI Playbook V4", Playbook],
  membership: ["Systemic Nur Members", Membership],
  consultation: ["Consultation", Consultation],
  members: ["Member portal", portal("home")],
  "members/portal": ["Member home", portal("home")],
  "members/question": ["My question", portal("question")],
  "members/recordings": ["Session recordings", portal("recordings")],
  "members/library": ["My library", portal("library")],
  "members/library/playbook": ["My Playbook", portal("reader")],
  "members/reset-password": ["Reset password", PasswordRecovery],
  "members/account": ["Membership and orders", portal("account")],
  "members/admin": ["Admin desk", portal("admin")],
  "members/admin/preview": ["Coach panel preview", portal("admin", true)],
  "members/preview": ["Demo portal", portal("home", true)],
  "members/checkout": [
    "Membership checkout",
    (props) => <Checkout {...props} product="membership" />,
  ],
  checkout: [
    "Playbook checkout",
    (props) => <Checkout {...props} product="playbook" />,
  ],
  results: ["Campaign results", Results],
  about: ["About Nur", About],
  "news/ai-playbook-v3": ["AI Playbook V3 · Systemic News", News],
  news: ["Systemic News", News],
  "free-courses": ["Free courses", FreeCourses],
  "payment/qr": ["Pubali Bank Bangla QR", Qr],
};
export const pagePaths = Object.keys(routes);
export function pageMetadata(path: string, locale: Locale) {
  if (!Object.hasOwn(routes, path)) notFound();
  const url = path ? "/" + path : "/";
  return {
    title: routes[path][0],
    alternates: languageAlternates(url, locale),
    robots:
      path.startsWith("members/") ||
      ["members", "checkout", "payment/qr"].includes(path)
        ? { index: false, follow: false }
        : undefined,
  };
}
export function SitePage({ path, locale }: { path: string; locale: Locale }) {
  if (!Object.hasOwn(routes, path)) notFound();
  const Screen = routes[path][1];
  return <Screen locale={locale} />;
}
