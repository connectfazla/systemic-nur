import type { Locale, Localized } from "../lib/language";
import messages from "../content/ui/session.json";
import { CalendarDays, ArrowUpRight } from "lucide-react";
import Link from "../components/locale-link";
import { nextSession } from "../lib/schedule";
export { nextSession };
export function dateString(d: Date, locale: Locale = "bn") {
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "bn-BD", {
    day: "numeric",
    month: "long",
    timeZone: "Asia/Dhaka",
  }).format(d);
}
export function LiveStrip({ locale = "bn" }: Localized) {
  const copy = messages[locale];

  const date = nextSession();
  return (
    <div className="live-strip">
      <div className="wrap live-inner">
        <span className="live-name">
          <CalendarDays size={21} /> Members Live
        </span>
        <span>
          <time dateTime={date.toISOString()}>{dateString(date, locale)}</time>{" "}
          {copy.label930PmDhaka}
        </span>
        <Link locale={locale} href="/membership">
          {copy.bringYourQuestion} <ArrowUpRight size={17} />
        </Link>
      </div>
    </div>
  );
}
