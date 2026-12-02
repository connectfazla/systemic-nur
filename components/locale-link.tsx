import type { Localized } from "../lib/language";
import Link from "next/link";
import { localPath } from "../lib/language";
export type LocaleLinkProps = Omit<React.ComponentProps<typeof Link>, "href"> &
  Localized & { href: string };
export default function LocaleLink({
  locale = "bn",
  href,
  ...props
}: LocaleLinkProps) {
  return <Link href={localPath(href, locale)} {...props} />;
}
