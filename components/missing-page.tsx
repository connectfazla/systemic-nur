import type { Localized } from "../lib/language";
import messages from "../content/ui/not-found.json";
import { Action, PageTop } from "../components/shared";
export default function NotFound({ locale = "bn" }: Localized) {
  const copy = messages[locale];

  return (
    <PageTop
      locale={locale}
      name="404"
      title={copy.pageNotFound}
      body={copy.exploreTheLearningOptionsFromThe}
    >
      <Action locale={locale} href="/">
        {copy.returnHome}
      </Action>
    </PageTop>
  );
}
