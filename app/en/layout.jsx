import SiteLayout, { siteMetadata } from "../../components/site-layout";
export const metadata = siteMetadata("en");
export default function Layout({ children }) {
  return <SiteLayout locale="en">{children}</SiteLayout>;
}
