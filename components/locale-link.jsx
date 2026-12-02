import Link from "next/link";
import { localPath } from "../lib/language";
export default function LocaleLink({ locale = "bn", href, ...props }) {
  return <Link href={localPath(href, locale)} {...props} />;
}
