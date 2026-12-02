"use client";
import { createContext, useContext } from "react";
import Link from "../locale-link";
export const PortalContext = createContext(null);
export function usePortal() {
  return useContext(PortalContext);
}
export const sections = {
  home: "/members/portal",
  question: "/members/question",
  recordings: "/members/recordings",
  library: "/members/library",
  reader: "/members/library/playbook",
  account: "/members/account",
  admin: "/members/admin",
};
export function PortalNavLink({ href, locale, ...rest }) {
  const { demo } = usePortal() || {};
  const match = Object.entries(sections).find(([, path]) => path === href);
  return (
    <Link
      locale={locale}
      href={demo && match ? "/members/preview?view=" + match[0] : href}
      {...rest}
    />
  );
}
