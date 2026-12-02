import { pagePaths, SitePage, pageMetadata } from "../../../lib/routes";
export const revalidate = 900;
export function generateStaticParams() {
  return pagePaths.map((p) => ({ slug: p ? p.split("/") : [] }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  return pageMetadata(((await params).slug ?? []).join("/"), "en");
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  return <SitePage path={((await params).slug ?? []).join("/")} locale="en" />;
}
