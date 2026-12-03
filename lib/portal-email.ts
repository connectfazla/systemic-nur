export const emailVariables = {
  welcome: [],
  purchase: ["product", "order_id"],
  renewal: ["member_until"],
  expiry: ["member_until"],
  playbook_edition: ["version"],
  meeting_reminder: ["topic", "starts_at"],
  new_replay: ["topic", "starts_at"],
} as const;

export type EmailEvent = keyof typeof emailVariables;
export type EmailTemplate = {
  event: EmailEvent;
  subject: string;
  body: string;
  enabled: boolean;
};
export type EmailDelivery = {
  id: string;
  event: EmailEvent;
  recipient: string;
  status: "queued" | "sending" | "sent" | "failed" | "skipped";
  attempts: number;
  last_error: string | null;
  created_at: string;
  available_at: string;
  sent_at: string | null;
};
export type PortalEmailState = {
  templates: EmailTemplate[];
  deliveries: EmailDelivery[];
  hasMore?: boolean;
};

export function isEmailEvent(value: unknown): value is EmailEvent {
  return typeof value === "string" && Object.hasOwn(emailVariables, value);
}
