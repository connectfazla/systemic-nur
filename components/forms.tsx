"use client";
import { Button } from "@base-ui/react/button";
import { Input } from "@base-ui/react/input";
import type { Localized } from "../lib/language";
import messages from "../content/ui/forms.json";

import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, CheckCircle2 } from "lucide-react";
const liveOrigin = "https://systemicnur.com";

function Field({
  label,
  type = "text",
  name,
  required = true,
  autoComplete,
}: {
  label: string;
  type?: string;
  name: string;
  required?: boolean;
  autoComplete?: string;
}) {
  return (
    <label className="field">
      {label}
      <Input
        name={name}
        type={type}
        required={required}
        autoComplete={autoComplete}
      />
    </label>
  );
}
function Check({
  children,
  required = false,
}: React.PropsWithChildren<{ required?: boolean }>) {
  return (
    <label className="check">
      <input type="checkbox" required={required} />
      <span>{children}</span>
    </label>
  );
}
export function FrontendForm({
  locale = "bn",
  kind,
  livePath,
}: Localized & { kind: "consult" | "recording"; livePath: string }) {
  const copy = messages[locale];

  const options: [string, string[]][] = [
    [
      copy.whatStageAreYouAt,
      [
        copy.iHaveASkillAndAm,
        "Active freelancer",
        copy.iWorkWithDirectClients,
        "Small agency owner",
      ],
    ],
    [
      copy.whichServiceDoYouSell,
      [
        copy.iHavenTChosenAService,
        "Marketing / Growth",
        "Design / Creative",
        "Development / Tech",
        copy.anotherService,
      ],
    ],
    [copy.haveYouWorkedWithAPaying, [copy.yes, copy.no]],
    [
      "Outreach launch timeline?",
      [copy.within30Days, copy.in13Months, copy.iMJustLearning],
    ],
    [
      copy.whatSupportWouldHelp,
      [
        copy.iLlImplementItMyself,
        copy.iDLikeGuidanceForMy,
        copy.iWantToUnderstandTheBasics,
      ],
    ],
    [
      "Implementation investment range?",
      [
        copy.freeResourcesOnlyForNow,
        copy.belowBdt5000,
        copy.bdt500020000,
        copy.bdt20000,
      ],
    ],
  ];
  const [complete, setComplete] = useState(false),
    [plan, setPlan] = useState("clarity");
  useEffect(() => {
    const handle = () => {
      if (location.hash === "#apply-strategic") setPlan("strategic");
      if (location.hash === "#apply-clarity") setPlan("clarity");
    };
    handle();
    window.addEventListener("hashchange", handle);
    return () => window.removeEventListener("hashchange", handle);
  }, []);
  const recording = kind === "recording",
    consult = kind === "consult";
  const liveUrl = liveOrigin + livePath;
  const title = recording ? "Readiness Check" : copy.tellUsAboutYourSituation;
  return (
    <form
      className="form-sheet"
      onChange={() => setComplete(false)}
      onSubmit={(e) => {
        e.preventDefault();
        setComplete(true);
      }}
    >
      <h2>{title}</h2>
      <p className="form-note">
        {copy.formPreviewYourInformationStaysIn}{" "}
        <a href={liveUrl}>
          {copy.openTheLiveForm} <ArrowUpRight size={13} />
        </a>
      </p>
      {consult && (
        <fieldset>
          <legend>{copy.chooseASession}</legend>
          <div className="choices">
            {[
              ["clarity", copy.label45MinutesBdt5000],
              ["strategic", copy.strategicBdt20000],
            ].map(([v, l]) => (
              <label key={v}>
                <input
                  type="radio"
                  name="tier"
                  checked={plan === v}
                  onChange={() => setPlan(v)}
                />
                {l}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="form-grid">
        <Field label={copy.yourName} name="name" autoComplete="name" />
        <Field
          label="Email address"
          type="email"
          name="email"
          autoComplete="email"
        />
        <Field
          label={
            recording ? copy.whatsappNumberOptional : copy.phoneOrWhatsappNumber
          }
          type="tel"
          name="phone"
          autoComplete="tel"
          required={!recording}
        />
        {consult && (
          <>
            <Field label={copy.yourProfessionOrBusiness} name="business" />
            <Field
              label={copy.websiteOrProfileLinkOptional}
              name="website"
              type="url"
              required={false}
            />
          </>
        )}
      </div>
      {recording && (
        <>
          <div className="form-grid questions">
            {options.map(([label, items], i) => (
              <label className="field" key={label}>
                {i + 1}. {label}
                <select defaultValue="" required>
                  <option value="" disabled>
                    {copy.selectAnOption}
                  </option>
                  {items.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <p>{copy.completingTheLiveFormUnlocksFive}</p>
          <Check>{copy.iDLikeCampaignFieldNotes}</Check>
          <Check>{copy.iDLikeRelevantUpdatesAnd}</Check>
        </>
      )}
      {consult && (
        <>
          <label className="field">
            {copy.whereAreYouStuck}
            <textarea rows={4} required />
          </label>
          <label className="field">
            {copy.whatWouldYouLikeToLearn}
            <textarea rows={3} required />
          </label>
          <p>{copy.paymentComesLaterYouLlReceive}</p>
        </>
      )}
      <Button className="action" type="submit">
        {copy.checkForm} <ArrowRight size={17} />
      </Button>
      {complete && (
        <p className="valid" role="status">
          <CheckCircle2 size={18} /> {copy.yourDetailsAreCompleteToContinue}{" "}
          <a href={liveUrl}>{copy.openTheLiveForm}</a>
          {copy.period}
        </p>
      )}
    </form>
  );
}
