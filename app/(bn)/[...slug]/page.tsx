import { pagePaths, SitePage, pageMetadata } from "../../../lib/routes";
export const revalidate = 900;
export function generateStaticParams() {
  return pagePaths
    .filter(Boolean)
    .map((p) => ({ slug: p ? p.split("/") : [] }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  return pageMetadata(((await params).slug ?? []).join("/"), "bn");
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  return <SitePage path={((await params).slug ?? []).join("/")} locale="bn" />;
}
