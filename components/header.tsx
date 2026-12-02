"use client";
import { Button } from "@base-ui/react/button";
import type { Locale } from "../lib/language";
import { useEffect, useRef, useState } from "react";
import Link from "./locale-link";
import { localPath } from "../lib/language";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, X, LogIn } from "lucide-react";
import { Brand } from "./brand";
const items = [
  ["Masterclass", "/live"],
  ["AI Playbook", "/playbook"],
  ["Members", "/membership"],
  ["Consultation", "/consultation"],
];
export default function Header({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const path =
    locale === "en" ? pathname.replace(/^\/en(?=\/|$)/, "") || "/" : pathname;
  const english = locale === "en";
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (e: KeyboardEvent | PointerEvent) => {
      if (e.type === "keydown" && "key" in e && e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
      if (
        e.type === "pointerdown" &&
        e.target instanceof Node &&
        !header.current?.contains(e.target)
      )
        setOpen(false);
    };
    const wide = matchMedia("(min-width: 1000px)");
    const resize = () => {
      if (wide.matches) setOpen(false);
    };
    document.addEventListener("keydown", dismiss);
    document.addEventListener("pointerdown", dismiss);
    wide.addEventListener("change", resize);
    return () => {
      document.removeEventListener("keydown", dismiss);
      document.removeEventListener("pointerdown", dismiss);
      wide.removeEventListener("change", resize);
    };
  }, [open]);
  const close = () => setOpen(false);
  return (
    <header className="site-header" ref={header}>
      <div className="wrap header-row">
        <Link
          locale={locale}
          className="brand-link"
          href="/"
          onClick={close}
          aria-label="Systemic Nur home"
        >
          <Brand />
        </Link>
        <nav
          className="language-switch"
          aria-label={english ? "Website language" : "ওয়েবসাইটের ভাষা"}
        >
          {(["bn", "en"] as const).map((lang) => (
            <a
              key={lang}
              lang={lang}
              hrefLang={lang}
              href={localPath(path, lang)}
              aria-label={lang === "en" ? "English" : "বাংলা"}
              aria-current={lang === locale ? "true" : undefined}
              onClick={(e) => {
                e.currentTarget.href =
                  localPath(path, lang) +
                  window.location.search +
                  window.location.hash;
                close();
              }}
            >
              {lang.toUpperCase()}
            </a>
          ))}
        </nav>
        <Button
          className="menu-toggle"
          aria-label="Menu"
          ref={trigger}
          aria-expanded={open}
          aria-controls="site-nav"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />} <span>Menu</span>
        </Button>
        <nav
          id="site-nav"
          aria-label={english ? "Main navigation" : "প্রধান মেনু"}
          className={open ? "opened" : ""}
        >
          {items.map(([label, url]) => (
            <Link
              locale={locale}
              key={url}
              href={url}
              aria-current={
                url === path ||
                (url === "/live" && path.startsWith("/masterclass"))
                  ? "page"
                  : undefined
              }
              onClick={close}
            >
              {label}
            </Link>
          ))}
          <Link
            locale={locale}
            className="login-link"
            href="/members"
            onClick={close}
            aria-current={path === "/members" ? "page" : undefined}
          >
            <LogIn size={15} /> {english ? "Member portal" : "মেম্বার পোর্টাল"}
          </Link>
          <Link
            locale={locale}
            className="nav-join"
            href="/members/checkout"
            onClick={close}
          >
            {english ? "Join Members" : "Members-এ যোগ দিন"}{" "}
            <ArrowUpRight size={16} />
          </Link>
          <Link
            locale={locale}
            className="mobile-recording"
            href="/masterclass#recording"
            onClick={close}
          >
            {english ? "Watch the recordings" : "Recording দেখুন"}
          </Link>
        </nav>
      </div>
    </header>
  );
}
