import type { Localized } from "../lib/language";
import messages from "../content/ui/home.json";
import Link from "../components/locale-link";
import Image from "next/image";
import {
  ArrowUpRight,
  ArrowDown,
  BookOpen,
  UsersRound,
  MessagesSquare,
  Play,
} from "lucide-react";
import { Action, Portrait, Section, Demo } from "../components/shared";
import { LiveStrip } from "../components/session";
import Workflow from "../components/workflow";

export default function Home({ locale = "bn" }: Localized) {
  const copy = messages[locale];

  const paths = [
    {
      title: "AI Playbook",
      href: "/playbook",
      Icon: BookOpen,
      body: copy.turnYourOfferIntoACampaign,
      price: copy.bdt1990Once,
      note: copy.newPurchasesInclude30DaysOf,
    },
    {
      title: "Members",
      href: "/membership",
      Icon: UsersRound,
      body: copy.submitAQuestionAndJoinThe,
      price: copy.bdt49930Days,
      note: copy.liveOnTheFirstAndThird,
    },
    {
      title: "Consultation",
      href: "/consultation",
      Icon: MessagesSquare,
      body: copy.getPersonalGuidanceOnOneDecision,
      price: copy.fromBdt5000,
      note: copy.applicationsAreReviewedForFitActive,
    },
  ];
  return (
    <>
      <section className="home-hero">
        <div className="wrap home-grid">
          <div className="home-copy">
            <h1>
              {locale === "en" ? (
                <>
                  You have the skills.
                  <br />
                  Now let’s build a system for <em>finding clients.</em>
                </>
              ) : (
                <>
                  আপনার দক্ষতা আছে।
                  <br />
                  চলুন, এবার <em>ক্লায়েন্ট খোঁজার নিজস্ব পদ্ধতি</em> গড়ে তুলি।
                </>
              )}
            </h1>
            <p>{copy.findClientsBeyondTheMarketplacesStart}</p>
            <div className="actions">
              <Action locale={locale} href="/live">
                {copy.watchTheMasterclass}
              </Action>
              <Link locale={locale} className="text-link" href="#start-here">
                {copy.exploreYourOptions} <ArrowDown size={16} />
              </Link>
            </div>
          </div>
          <Portrait locale={locale} priority />
        </div>
      </section>
      <LiveStrip locale={locale} />
      <section className="wrap section" id="start-here">
        <div className="section-head">
          <h2>{copy.whereShouldYouStart}</h2>
          <p>
            {copy.chooseTheSupportYouNeed}
            <br />
            {copy.forTheWorkInFrontOf}
          </p>
        </div>
        <div className="paths">
          {paths.map(({ title, href, Icon, body, price, note }) => (
            <Link locale={locale} className="path" href={href} key={href}>
              <div className="path-head">
                <Icon size={27} strokeWidth={1.55} />
                <ArrowUpRight size={20} />
              </div>
              <h3>{title}</h3>
              <p>{body}</p>
              <strong>{price}</strong>
              <small>{note}</small>
            </Link>
          ))}
        </div>
      </section>
      <section className="watch" id="watch">
        <div className="wrap watch-grid">
          <div>
            <h2>
              {copy.whatGoesInto}
              <br />
              {copy.anOutreachCampaign}
            </h2>
            <p>{copy.aCampaignStartsBeforeTheFirst}</p>
            <p>{copy.inThisDemoIWalkThrough}</p>
            <Action locale={locale} href="/playbook" subtle>
              {copy.exploreThePlaybook}
            </Action>
          </div>
          <div className="video-feature">
            <a
              className="video-image"
              href="https://www.youtube.com/watch?v=gMLgzHOp3p4"
              aria-label={copy.watchTheAiPlaybookDemoOn}
            >
              <Image
                src="/media/demo.webp"
                fill
                alt=""
                sizes="(max-width:760px) 92vw, 39vw"
              />
              <span>
                <Play fill="currentColor" size={23} />
              </span>
            </a>
            <Demo locale={locale} />
          </div>
        </div>
      </section>
      <Section title={copy.fromYourAnswersToACampaign} id="system">
        <p className="intro-text">{copy.seeHowThePlaybookHelpsYou}</p>
        <Workflow locale={locale} />
        <p className="note">{copy.anIllustrativeExampleForChatgptOr}</p>
      </Section>
      <div className="evidence-wrap">
        <div className="wrap evidence-grid">
          <div>
            <h2>
              {copy.readTheStory}
              <br />
              {copy.behindTheNumbers}
            </h2>
            <p>{copy.of89Replies18WerePositive}</p>
            <Action locale={locale} href="/results" light>
              {copy.seeTheCampaignEvidence}
            </Action>
          </div>
          <figure>
            <Image
              src="/media/email-stats-30days-C0_Z1HXw.webp"
              alt={copy.campaignFiguresFromThePublishedPlusvibe}
              width={960}
              height={430}
              sizes="(max-width:760px) 92vw, 40vw"
            />
            <figcaption>{copy.plusvibeArchive10March9April}</figcaption>
          </figure>
        </div>
      </div>
      <div className="wrap end-note">
        <span>{copy.understandTheWorkThenBuildThe}</span>
        <Link locale={locale} href="/about">
          {copy.readNurSStory} <ArrowUpRight size={17} />
        </Link>
      </div>
    </>
  );
}
