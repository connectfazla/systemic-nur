import type { Locale } from "../lib/language";
import type { Metadata } from "next";
import "../app/site.css";
import Header from "./header";
import { Footer } from "./shared";
export function siteMetadata(locale: Locale): Metadata {
  return {
    metadataBase: new URL("https://systemicnur.com"),
    title: { default: "Systemic Nur", template: "%s | Systemic Nur" },
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/favicon.svg", type: "image/svg+xml" },
      ],
      apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
    },
    description:
      locale === "en"
        ? "Masterclasses, the AI Playbook, membership and personal guidance from Nur Islam Shaon for freelancers building direct client relationships."
        : "বাংলাদেশি freelancers-এর জন্য direct client, outreach ও campaign নিয়ে Nur Islam Shaon-এর masterclass, AI Playbook, Members ও consultation।",
  };
}
export default function SiteLayout({
  children,
  locale,
}: React.PropsWithChildren<{ locale: Locale }>) {
  return (
    <html lang={locale}>
      <body>
        <a className="skip" href="#main">
          {locale === "en" ? "Skip to content" : "মূল কনটেন্টে যান"}
        </a>
        <Header locale={locale} />
        <main id="main">{children}</main>
        <Footer locale={locale} />
      </body>
    </html>
  );
}
