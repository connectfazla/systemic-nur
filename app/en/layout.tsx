import SiteLayout, { siteMetadata } from "../../components/site-layout";
export const metadata = siteMetadata("en");
export default function Layout({ children }: React.PropsWithChildren) {
  return <SiteLayout locale="en">{children}</SiteLayout>;
}
