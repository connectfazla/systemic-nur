import SiteLayout, { siteMetadata } from "../../components/site-layout";
export const metadata = siteMetadata("bn");
export default function Layout({ children }) {
  return <SiteLayout locale="bn">{children}</SiteLayout>;
}
