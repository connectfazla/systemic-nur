import type { Localized } from "../lib/language";
import messages from "../content/ui/shared.json";
import NextLink from "next/link";
import { localPath } from "../lib/language";
import Image from "next/image";
import Link from "../components/locale-link";
import { ArrowRight, ArrowUpRight, CirclePlay } from "lucide-react";
import Folio from "./folio";
import PaymentBanner from "./payment-banner";
import { Brand } from "./brand";

export function Action({
  locale = "bn",
  href,
  children,
  subtle = false,
  light = false,
}: Localized & {
  href: string;
  children: React.ReactNode;
  subtle?: boolean;
  light?: boolean;
}) {
  const Control = href.startsWith("#") ? "a" : NextLink;
  return (
    <Control
      href={href.startsWith("#") ? href : localPath(href, locale)}
      className={`action ${subtle ? "subtle" : ""} ${light ? "light" : ""}`}
    >
      {children}
      <ArrowRight size={18} aria-hidden="true" />
    </Control>
  );
}
export function Portrait({
  locale = "bn",
  priority = false,
}: Localized & { priority?: boolean }) {
  const copy = messages[locale];

  return (
    <figure className="portrait">
      <div className="portrait-image">
        <Image
          src="/media/nur-photo-CrzDYDmU.webp"
          alt={copy.nurIslamShaon}
          priority={priority}
          fill
          sizes="(max-width: 760px) 94vw, 38vw"
        />
      </div>
      <figcaption>
        <span>Nur Islam Shaon</span>
        <small>Founder, Systemic Nur &amp; Evaluake</small>
      </figcaption>
    </figure>
  );
}
export function Cover() {
  return (
    <div className="cover-stage" aria-hidden="true">
      <div className="book-cover">
        <Brand />
        <strong>
          AI
          <br />
          <i>Playbook</i>
        </strong>
        <div className="book-lines" />
        <small>
          Campaign workbook <b>V4</b>
        </small>
      </div>
    </div>
  );
}
export function Demo({ locale = "bn" }: Localized) {
  const copy = messages[locale];

  return (
    <a
      className="demo-link"
      href="https://www.youtube.com/watch?v=gMLgzHOp3p4"
      target="_blank"
      rel="noreferrer"
    >
      <CirclePlay size={37} strokeWidth={1.3} />
      <span>
        AI Playbook demo<small>{copy.label3MinutesWatchOnYoutube}</small>
      </span>
      <ArrowUpRight aria-hidden="true" />
    </a>
  );
}
export function Footer({ locale = "bn" }: Localized) {
  const copy = messages[locale];

  const groups: [string, [string, string][]][] = [
    [
      copy.learning,
      [
        ["Masterclass", "/live"],
        ["AI Playbook", "/playbook"],
        ["Members", "/membership"],
        ["Free Courses", "/free-courses"],
      ],
    ],
    [
      "Systemic Nur",
      [
        ["Consultation", "/consultation"],
        ["Results", "/results"],
        ["About Nur", "/about"],
        ["Systemic News", "/news/ai-playbook-v3"],
      ],
    ],
    [
      copy.connect,
      [
        ["Facebook", "https://www.facebook.com/systemicnur/"],
        ["YouTube", "https://www.youtube.com/@SystemicNur"],
        ["Instagram", "https://www.instagram.com/systemicnur"],
        ["Member login", "/members"],
      ],
    ],
  ];
  return (
    <footer>
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <Link locale={locale} href="/" aria-label="Systemic Nur home">
              <Brand />
            </Link>
            <p>Systems Over Shortcuts.</p>
            <Folio />
          </div>
          {groups.map(([label, items]) => (
            <div key={label}>
              <h2>{label}</h2>
              {items.map(([l, u]) => (
                <Link locale={locale} key={u} href={u}>
                  {l}
                  {u.startsWith("https") && <ArrowUpRight size={13} />}
                </Link>
              ))}
            </div>
          ))}
        </div>
        <PaymentBanner locale={locale} />
        <div className="footer-foot">
          © Systemic Nur <span>{copy.forFreelancersInBangladesh}</span>
        </div>
      </div>
    </footer>
  );
}
export function PageTop({
  locale = "bn",
  name,
  title,
  body,
  children,
  aside,
}: Localized & {
  name: string;
  title: React.ReactNode;
  body?: React.ReactNode;
  children?: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <section className={"page-top " + (aside ? "split" : "")}>
      <div className="wrap">
        <div className="crumb">
          <Link locale={locale} href="/">
            Home
          </Link>{" "}
          / {name}
        </div>
        <div className="intro-grid">
          <div>
            <h1>{title}</h1>
            {body && <p className="lead">{body}</p>}
            {children && <div className="actions">{children}</div>}
          </div>
          {aside}
        </div>
      </div>
    </section>
  );
}
export function Section({
  title,
  children,
  id,
}: {
  title: React.ReactNode;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="wrap section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="bullet-list">
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  );
}
