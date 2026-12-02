"use client";
import { Button } from "@base-ui/react/button";
import type { Localized } from "../lib/language";
import messages from "../content/ui/workflow.json";

import { useState } from "react";
import dataBn from "../content/workflow.json";
import dataEn from "../content/en/workflow.json";
export default function Workflow({ locale = "bn" }: Localized) {
  const data = locale === "en" ? dataEn : dataBn;
  const copy = messages[locale];

  const [index, choose] = useState(0);
  const step = data[index];
  return (
    <div className="workflow">
      <div className="steps" aria-label={copy.campaignSteps}>
        {data.map((x, i) => (
          <Button
            key={x.label}
            type="button"
            aria-pressed={i === index}
            onClick={() => choose(i)}
          >
            <span>{String(i + 1).padStart(2, "0")}</span> {x.label}
          </Button>
        ))}
      </div>
      <div className="workflow-content" aria-live="polite">
        <h3>{step.title}</h3>
        <p>{step.body}</p>
        <dl>
          <div>
            <dt>{copy.yourInput}</dt>
            <dd>{step.input}</dd>
          </div>
          <div>
            <dt>Playbook-guided output</dt>
            <dd>{step.output}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
