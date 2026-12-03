"use client";
import type { LocaleLinkProps } from "../locale-link";
import type { AssetKind, PortalAction } from "../../lib/portal-types";

export type PortalControls = {
  demo: boolean;
  reload: () => Promise<void>;
  run: (action: PortalAction) => Promise<void>;
  openAsset: (
    kind: AssetKind,
    id?: string,
    recordingIndex?: number,
  ) => Promise<void>;
  upload: (kind: AssetKind, file: File, session?: string) => Promise<void>;
};
import { createContext, useContext } from "react";
import Link from "../locale-link";
export const PortalContext = createContext<PortalControls | null>(null);
export function usePortal() {
  const controls = useContext(PortalContext);
  if (!controls) throw new Error("Portal context is unavailable.");
  return controls;
}
export type PortalView = keyof typeof sections;
export const sections = {
  home: "/members/portal",
  question: "/members/question",
  recordings: "/members/recordings",
  library: "/members/library",
  reader: "/members/library/playbook",
  account: "/members/account",
  admin: "/members/admin",
};
export function PortalNavLink({ href, locale, ...rest }: LocaleLinkProps) {
  const { demo } = usePortal();
  const match = Object.entries(sections).find(([, path]) => path === href);
  return (
    <Link
      locale={locale}
      href={
        demo && match
          ? match[0] === "admin"
            ? "/members/admin/preview"
            : "/members/preview?view=" + match[0]
          : href
      }
      {...rest}
    />
  );
}
