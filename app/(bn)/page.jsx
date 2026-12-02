import { SitePage, pageMetadata } from "../../lib/routes";
export const metadata = pageMetadata("", "bn");
export const revalidate = 900;
export default function Page() {
  return <SitePage path="" locale="bn" />;
}
