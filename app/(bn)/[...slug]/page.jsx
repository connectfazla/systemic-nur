import { pagePaths, SitePage, pageMetadata } from "../../../lib/routes";
export const revalidate = 900;
export function generateStaticParams() {
  return pagePaths
    .filter(Boolean)
    .map((p) => ({ slug: p ? p.split("/") : [] }));
}
export async function generateMetadata({ params }) {
  return pageMetadata(((await params).slug ?? []).join("/"), "bn");
}
export default async function Page({ params }) {
  return <SitePage path={((await params).slug ?? []).join("/")} locale="bn" />;
}
