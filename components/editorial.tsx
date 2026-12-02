import type { Localized } from "../lib/language";
import messages from "../content/ui/editorial.json";
import Link from "../components/locale-link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { Action, Demo, PageTop, Portrait, Section, BulletList } from "./shared";
import aboutBn from "../content/about.json";
import aboutEn from "../content/en/about.json";
import resultsBn from "../content/results.json";
import resultsEn from "../content/en/results.json";
import newsBn from "../content/news.json";
import newsEn from "../content/en/news.json";
function Metrics({ items }: { items: string[][] }) {
  return (
    <dl className="metrics">
      {items.map(([value, label]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
function Exhibit({
  locale = "bn",
  item,
}: Localized & { item: typeof resultsBn.linkedinImage }) {
  const copy = messages[locale];

  return (
    <figure className="exhibit">
      <a href={item.src} aria-label={item.title + " " + copy.viewFullSize}>
        <Image
          src={item.src}
          width={item.width}
          height={item.height}
          alt={item.title}
          sizes="(max-width:760px) 92vw, 42vw"
        />
        <span aria-hidden="true">
          <ArrowUpRight size={18} />
        </span>
      </a>
      <figcaption>
        <strong>{item.title}</strong>
        <span>{item.details.join(" · ")}</span>
      </figcaption>
    </figure>
  );
}
export function Results({ locale = "bn" }: Localized) {
  const results = locale === "en" ? resultsEn : resultsBn;
  const copy = messages[locale];

  return (
    <>
      <PageTop
        locale={locale}
        name="Results"
        title={
          <>
            {copy.realCampaignResults}
            <br />
            <em>{copy.inContext}</em>
          </>
        }
        body={results.intro}
      />
      <div className="wrap">
        <Metrics items={results.metrics} />
      </div>
      <Section title="Email campaign archive">
        <p className="intro-text">{results.email}</p>
        <div className="exhibits">
          {results.emailImages.map((item) => (
            <Exhibit locale={locale} item={item} key={item.src} />
          ))}
        </div>
        <p className="note">{results.emailNote}</p>
      </Section>
      <section className="tinted">
        <div className="wrap product-detail">
          <div>
            <h2>LinkedIn outreach</h2>
            <p>{results.linkedin}</p>
            <p>{results.linkedinNote}</p>
          </div>
          <Exhibit locale={locale} item={results.linkedinImage} />
        </div>
      </section>
      <Section title="LinkedIn conversations">
        <p className="intro-text">
          Actual conversation screenshots · {results.repliesNote}
        </p>
        <div className="replies">
          {results.replies.map((item) => (
            <Exhibit locale={locale} key={item.src} item={item} />
          ))}
        </div>
      </Section>
      <div className="wrap end-note">
        <div>
          <h2>{copy.seeTheWorkBehindTheCampaign}</h2>
          <p>
            {copy.exploreTargetingOutreachAndFollowUp}{" "}
            <a href="https://evaluake.com/">Evaluake</a>
            {copy.period}
          </p>
        </div>
        <div className="actions">
          <Action locale={locale} href="/masterclass">
            {copy.watchTheRecordings}
          </Action>
          <Action locale={locale} subtle href="/playbook">
            AI Playbook
          </Action>
        </div>
      </div>
    </>
  );
}
export function About({ locale = "bn" }: Localized) {
  const about = locale === "en" ? aboutEn : aboutBn;
  const copy = messages[locale];

  return (
    <>
      <PageTop
        locale={locale}
        name="About Nur"
        title={
          <>
            {copy.iMNur}
            <br />
            <em>{copy.iHelpFreelancersFindDirectClients}</em>
          </>
        }
        body={about.intro}
        aside={<Portrait locale={locale} priority />}
      >
        <Action locale={locale} href="#my-story">
          {copy.myStory}
        </Action>
        <Action locale={locale} href="#my-work" subtle>
          {copy.myWork}
        </Action>
      </PageTop>
      <section id="my-story" className="wrap product-detail">
        <h2>{copy.fromFreelancingToRunningAnAgency}</h2>
        <div>
          {about.story.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <Action
            locale={locale}
            subtle
            href="https://www.facebook.com/share/v/18YSAXQDud/"
          >
            {copy.watchTheStory}
          </Action>
        </div>
      </section>
      <div className="tinted">
        <Section id="my-work" title={copy.practisedAtEvaluakeTaughtAtSystemic}>
          <div className="two-col">
            <div>
              <h3>Evaluake</h3>
              <p>{about.evaluake}</p>
              <Action locale={locale} subtle href="https://evaluake.com/">
                {copy.exploreTheAgency}
              </Action>
            </div>
            <div>
              <h3>Systemic Nur</h3>
              <p>{about.systemic}</p>
              <Action locale={locale} subtle href="/masterclass">
                {copy.watchTheMasterclass}
              </Action>
            </div>
          </div>
          <div className="feature-lines columns">
            {about.decisions.map((p) => (
              <article key={p.title}>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
              </article>
            ))}
          </div>
        </Section>
      </div>
      <Section id="campaign" title={copy.whatHappensAfterAReplyMatters}>
        <p>{copy.evaluakeUkConsultingOutreachCampaignThrough}</p>
        <Metrics items={about.metrics.map(([l, v]) => [v, l])} />
        <div className="prose">
          {about.case.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <Action locale={locale} href="/results" subtle>
            {copy.exploreTheCampaignArchive}
          </Action>
        </div>
      </Section>
      <div className="tinted">
        <div className="wrap product-detail">
          <div>
            <h2>{copy.seeHowIApproachTheWork}</h2>
            <Demo locale={locale} />
          </div>
          <div>
            {about.method.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </div>
      </div>
      <Section title={copy.whereICanHelp} id="fit">
        <div className="process">
          {about.fit.map((p) => (
            <div key={p.title}>
              <h3>{p.title}</h3>
              <p>{p.body}</p>
            </div>
          ))}
        </div>
        <p className="intro-text">{about.closing}</p>
        <div className="actions">
          <Action locale={locale} href="/consultation">
            {copy.exploreConsultation}
          </Action>
          <Action
            locale={locale}
            subtle
            href="https://linkedin.com/in/nurislamshaon"
          >
            LinkedIn
          </Action>
          <Action
            locale={locale}
            subtle
            href="https://www.facebook.com/nurislamshaon32588"
          >
            Facebook
          </Action>
        </div>
      </Section>
    </>
  );
}
export function News({ locale = "bn" }: Localized) {
  const news = locale === "en" ? newsEn : newsBn;
  const copy = messages[locale];

  return (
    <>
      <PageTop
        locale={locale}
        name="Systemic News"
        title={
          <>
            {copy.aiPlaybookReaches}
            <br />
            <em>Version 3.</em>
          </>
        }
        body={copy.label19September2026ExistingBuyersGet}
      />
      <article className="reading">
        {news.sections.map((s) => (
          <section key={s.heading}>
            <h2>{s.heading}</h2>
            {s.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </section>
        ))}
        <Action locale={locale} href="/playbook">
          {copy.seeTheCurrentAiPlaybook}
        </Action>
      </article>
    </>
  );
}
export function FreeCourses({ locale = "bn" }: Localized) {
  const copy = messages[locale];

  return (
    <>
      <PageTop
        locale={locale}
        name="Free Courses"
        title={
          <>
            {copy.learnForFree}
            <br />
            <em>{copy.atYourOwnPace}</em>
          </>
        }
        body={copy.bringYourTimeAndCuriosityMore}
      />
      <Section title="Free Courses">
        <div className="course-list">
          {[
            [
              copy.unlockYourEnglishWithGemini,
              copy.useGeminiAsAPersonalEnglish,
              copy.label4ModulesModules1And2,
              copy.enrollNow,
            ],
            [
              copy.getStartedWithFreelancing,
              copy.forPeopleWithSixMonthsTo,
              copy.label6ModulesComingSoon,
              "Notify me",
            ],
            [
              "Cold Outreach Introduction",
              copy.learnWhatColdOutreachIsAnd,
              copy.comingSoon,
              "Notify me",
            ],
          ].map(([t, d, meta, cta]) => (
            <article key={t}>
              <div>
                <h3>{t}</h3>
                <p>{d}</p>
                <small>{meta}</small>
              </div>
              <Action
                locale={locale}
                subtle
                href="https://systemicnur.com/free-courses"
              >
                {cta}
              </Action>
            </article>
          ))}
        </div>
      </Section>
    </>
  );
}
export function Qr({ locale = "bn" }: Localized) {
  const copy = messages[locale];

  return (
    <>
      <PageTop
        locale={locale}
        name="Payment"
        title={
          <>
            Pubali Bank
            <br />
            <em>Bangla QR.</em>
          </>
        }
        body={copy.merchantEvaluakeConsultationPaymentsAreVerified}
      />
      <div className="reading">
        <h2>{copy.beforeYouPay}</h2>
        <BulletList
          items={[
            copy.ifAPreviousAttemptDebitedYour,
            copy.useTheCurrentQrCodeOn,
            copy.onTheSamePhoneSaveThe,
            copy.sendNurYourReceiptNameAnd,
          ]}
        />
        <Action locale={locale} href="https://systemicnur.com/payment/qr">
          {copy.openTheLiveQrPaymentPage}
        </Action>
        <p>
          {copy.support}{" "}
          <a href="mailto:nur@systemicnur.com">nur@systemicnur.com</a>
        </p>
        <Link locale={locale} href="/checkout">
          AI Playbook checkout
        </Link>
      </div>
    </>
  );
}
