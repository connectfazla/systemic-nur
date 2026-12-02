import type { Localized } from "../lib/language";
import messages from "../content/ui/programs.json";
import Link from "../components/locale-link";
import { Video, CalendarDays, BookOpen } from "lucide-react";
import {
  Action,
  BulletList,
  Cover,
  Demo,
  PageTop,
  Portrait,
  Section,
} from "./shared";
import { dateString, nextSession } from "./session";
import { FrontendForm } from "./forms";
import playbookBn from "../content/playbook.json";
import playbookEn from "../content/en/playbook.json";
import membersBn from "../content/membership.json";
import membersEn from "../content/en/membership.json";
import consultBn from "../content/consultation.json";
import consultEn from "../content/en/consultation.json";

export function Playbook({ locale = "bn" }: Localized) {
  const playbook = locale === "en" ? playbookEn : playbookBn;
  const copy = messages[locale];

  return (
    <>
      <PageTop
        locale={locale}
        name="AI Playbook"
        title={
          <>
            AI <em>Playbook.</em>
          </>
        }
        body={copy.buildYourOwnClientAcquisitionSystem + " " + playbook.intro}
        aside={<Cover />}
      >
        <Action locale={locale} href="/checkout">
          {copy.getThePlaybookForBdt1}
        </Action>
        <Action locale={locale} href="#inside" subtle>
          {copy.lookInside}
        </Action>
      </PageTop>
      <section className="wrap product-detail" id="inside">
        <div>
          <h2>{copy.whatSNewInVersion4}</h2>
          <p>{copy.existingBuyersGetTheV4Update}</p>
          <Demo locale={locale} />
        </div>
        <div className="feature-lines">
          {playbook.features.map((x) => (
            <article key={x.title}>
              <h3>{x.title}</h3>
              <p>{x.body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="tinted">
        <div className="wrap section">
          <h2>{copy.putItToWorkInYour}</h2>
          <p className="intro-text">{playbook.implementation}</p>
          <BulletList items={playbook.includes} />
          {playbook.terms.map((x) => (
            <p className="note" key={x}>
              {x}
            </p>
          ))}
        </div>
      </section>
      <div className="wrap end-note">
        <div>
          <h2>AI Playbook + guided video</h2>
          <p>{copy.payOnceAccessArrivesByEmail}</p>
        </div>
        <Action locale={locale} href="/checkout">
          {copy.getThePlaybookForBdt1}
        </Action>
      </div>
    </>
  );
}
export function Membership({ locale = "bn" }: Localized) {
  const members = locale === "en" ? membersEn : membersBn;
  const copy = messages[locale];

  const session = nextSession();
  return (
    <>
      <PageTop
        locale={locale}
        name="Members"
        title={
          <>
            {copy.stuckOnTheNextStep}
            <br />
            <em>{copy.bringYourQuestion}</em>
          </>
        }
        body={members.intro}
        aside={
          <aside className="session-card">
            <div className="session-label">
              <CalendarDays /> Members Live
            </div>
            <h2>{dateString(session, locale)}</h2>
            <strong>{copy.label930PmDhakaTime}</strong>
            <p>{copy.groupQAOnGoogleMeet}</p>
            <div className="session-rule">
              {copy.questionDeadline}
              <br />
              <b>
                {dateString(new Date(+session - 48 * 3600000), locale)}{" "}
                {copy.label930Pm}
              </b>
            </div>
          </aside>
        }
      >
        <Action locale={locale} href="/members/checkout">
          {copy.joinForBdt499}
        </Action>
        <Action locale={locale} href="/members" subtle>
          Member login
        </Action>
      </PageTop>
      <section className="wrap two-col section">
        <div>
          <h2>{copy.whatCanYouAskAbout}</h2>
          <BulletList items={members.topics} />
        </div>
        <div>
          <h2>{copy.beforeYouJoin}</h2>
          <BulletList items={members.limits} />
        </div>
      </section>
      <section className="tinted">
        <div className="wrap product-detail" id="rules">
          <div>
            <h2>{copy.membershipTerms}</h2>
            <p>{copy.bdt499For30DaysRenewals}</p>
          </div>
          <BulletList items={members.rules} />
        </div>
      </section>
      <div className="wrap end-note">
        <div>
          <h2>{copy.needAGuideToBuildYour}</h2>
          <p>{members.bonus}</p>
        </div>
        <Action locale={locale} href="/playbook" subtle>
          {copy.exploreThePlaybook}
        </Action>
      </div>
    </>
  );
}
export function Consultation({ locale = "bn" }: Localized) {
  const consult = locale === "en" ? consultEn : consultBn;
  const copy = messages[locale];

  return (
    <>
      <PageTop
        locale={locale}
        name="Consultation"
        title={
          <>
            {copy.whereAreYouStuck}
            <br />
            <em>{copy.letSStartThere}</em>
          </>
        }
        body={consult.intro}
        aside={<Portrait locale={locale} priority />}
      >
        <Action locale={locale} href="#sessions">
          {copy.chooseASession}
        </Action>
      </PageTop>
      <Section id="sessions" title={copy.chooseTheSupportYouNeed}>
        <p className="intro-text">{consult.credit}</p>
        <div className="plans">
          {consult.plans.map((p, i) => (
            <article key={p.name}>
              <h3>{p.name}</h3>
              <strong className="price">{p.price}</strong>
              <p>{p.description}</p>
              <BulletList items={p.includes} />
              <Action
                locale={locale}
                href={i ? "#apply-strategic" : "#apply-clarity"}
              >
                {copy.applyForThisSession}
              </Action>
            </article>
          ))}
        </div>
      </Section>
      <div className="tinted">
        <div className="wrap section">
          <h2>{copy.howASessionWorks}</h2>
          <div className="process">
            {consult.process.map((p) => (
              <div key={p.title}>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
              </div>
            ))}
          </div>
          <div className="two-col">
            <div>
              <h3>{copy.aClaritySessionFitsIfYou}</h3>
              <BulletList items={consult.fit} />
            </div>
            <div>
              <h3>{copy.outsideTheSessionScope}</h3>
              <BulletList items={consult.limits} />
            </div>
          </div>
        </div>
      </div>
      <section className="wrap form-layout" id="apply">
        <div>
          <h2>{copy.applyForASession}</h2>
          <p>{copy.applyFirstNurWillReviewWhether}</p>
          <p>
            {copy.onceYouHaveAgreedOnThe}{" "}
            <Link locale={locale} href="/payment/qr">
              {copy.payWithEvaluakeBanglaQr}
            </Link>
          </p>
        </div>
        <div className="form-target">
          <span id="apply-clarity" />
          <span id="apply-strategic" />
          <FrontendForm
            locale={locale}
            kind="consult"
            livePath="/consultation#apply"
          />
        </div>
      </section>
    </>
  );
}
export function Masterclass({ locale = "bn" }: Localized) {
  const copy = messages[locale];

  return (
    <div className="wrap form-layout form-page" id="recording">
      <div>
        <div className="crumb">
          <Link locale={locale} href="/">
            Home
          </Link>{" "}
          / Masterclass
        </div>
        <h1>
          {copy.fiveLiveSessions}
          <br />
          <em>{copy.inOnePlace}</em>
        </h1>
        <p className="lead">{copy.answerSixQuestionsAboutWhereYou}</p>
        <div className="facts">
          <span>
            <Video />
            {copy.label5MasterclassRecordings}
          </span>
          <span>
            <BookOpen />
            {copy.label6ReadinessQuestions}
          </span>
        </div>
        <p className="note">{copy.yourAnswersHelpIdentifyYourCurrent}</p>
      </div>
      <FrontendForm locale={locale} kind="recording" livePath="/live" />
    </div>
  );
}
