"use client";
import type { Locale } from "../lib/language";
import { usePathname } from "next/navigation";
export default function PaymentBanner({ locale }: { locale: Locale }) {
  const path = usePathname();
  if (path !== "/" && path !== "/en") return null;
  return (
    <figure className="payment-banner">
      <picture>
        <source
          media="(max-width:639px)"
          srcSet="/media/eps-footer-mobile.png"
          width="900"
          height="162"
        />
        <img
          src="/media/eps-footer-desktop.png"
          alt={
            locale === "en"
              ? "Supported payment methods, powered by EPS"
              : "EPS-এর মাধ্যমে গ্রহণযোগ্য পেমেন্ট পদ্ধতি"
          }
          width="1600"
          height="82"
          loading="lazy"
        />
      </picture>
    </figure>
  );
}
