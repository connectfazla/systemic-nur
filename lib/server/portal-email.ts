import "server-only";
import { setTimeout as delay } from "node:timers/promises";
import { DeliveryOutcomeUnknownError, sendPortalEmail } from "./email-provider";
import type { EmailEvent } from "../portal-email";
import type { Database } from "./database";
import { ApiError, read, type PortalDatabase } from "./portal";

type ClaimedEmail =
  Database["public"]["Functions"]["sn_claim_portal_email"]["Returns"][number];
const portalPages: Record<EmailEvent, string> = {
  welcome: "/members",
  purchase: "/members/account",
  renewal: "/members/account",
  expiry: "/members/account",
  playbook_edition: "/members/library/playbook",
  meeting_reminder: "/members",
  new_replay: "/members/recordings",
};
const formatDhaka = new Intl.DateTimeFormat("bn-BD", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function renderMail(job: ClaimedEmail, origin: string) {
  const values = {
    ...job.context,
    portal_url: origin + portalPages[job.event],
  } as Record<string, string>;
  if (job.event === "purchase") {
    values.product = values.product === "playbook" ? "এআই প্লেবুক" : "সদস্যপদ";
  }
  for (const key of ["member_until", "starts_at"]) {
    if (values[key])
      values[key] = formatDhaka.format(new Date(values[key])) + " (ঢাকা)";
  }
  const render = (template: string) =>
    template.replace(/\{\{([a-z_]+)\}\}/g, (_match, name: string) => {
      if (typeof values[name] !== "string")
        throw new Error("Invalid template variable.");
      return values[name];
    });
  return {
    to: job.recipient,
    subject: render(job.subject).replace(/[\x00-\x1f\x7f]+/g, " "),
    text: render(job.body),
    idempotencyKey: job.id,
  };
}

async function deliver(
  client: PortalDatabase,
  job: ClaimedEmail,
  origin: string,
) {
  let failure: string | null = null;
  let uncertain = false;
  try {
    await sendPortalEmail(renderMail(job, origin));
  } catch (error) {
    uncertain = error instanceof DeliveryOutcomeUnknownError;
    // Provider exceptions can contain URLs, credentials or recipient details.
    if (
      error instanceof DeliveryOutcomeUnknownError ||
      error instanceof ApiError
    ) {
      failure = error.message;
    } else {
      failure =
        "Delivery failed. Check the email provider settings and its delivery log.";
    }
  }
  // A DB failure after provider acceptance must leave the original claim
  // intact. Lease recovery flags it for reconciliation on the next run.
  const saved = await read(
    client.rpc("sn_finish_portal_email", {
      p_id: job.id,
      p_token: job.claim_token,
      p_error: failure,
      p_uncertain: uncertain,
    }),
  );
  if (!saved)
    throw new ApiError(409, "Delivery claim expired. Check the delivery log.");
  return failure === null;
}

export async function dispatchPortalEmail(client: PortalDatabase) {
  let origin: string;
  try {
    const url = new URL(process.env.SITE_URL ?? "");
    if (url.protocol !== "https:" || url.username || url.password)
      throw new Error();
    origin = url.origin;
  } catch {
    throw new ApiError(
      503,
      "Configure SITE_URL with the public HTTPS portal origin.",
    );
  }
  await read(client.rpc("sn_prepare_portal_email", {}));
  const jobs = await read(client.rpc("sn_claim_portal_email", { p_limit: 10 }));
  const results = await Promise.allSettled(
    jobs.map(async (job, index) => {
      // Stagger sends to fit the standard Resend limit of two requests per second.
      if (index > 0) await delay(index * 600);
      return deliver(client, job, origin);
    }),
  );
  for (const result of results)
    if (result.status === "rejected") throw result.reason;
  const sent = results.filter(
    (result) => result.status === "fulfilled" && result.value,
  ).length;
  return { attempted: jobs.length, sent, unsuccessful: jobs.length - sent };
}
