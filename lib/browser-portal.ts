import type { MemberAccessRequest, MemberDetail } from "./member-management";
import type { EmailTemplate, PortalEmailState } from "./portal-email";
import type { EmailSettings, SaveEmailProvider } from "./portal-email-settings";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  AdminOverview,
  OrderSummary,
  AssetRequest,
  CheckoutRequest,
  CheckoutResult,
  LibraryCover,
  MemberDirectory,
  PortalAction,
  PortalState,
  PlaybookLibrary,
  PublishEdition,
  UploadRequest,
} from "./portal-types";

let singleton: SupabaseClient | undefined;
export function authClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return (singleton ??= createClient(url, key));
}
type Payload =
  | CheckoutRequest
  | MemberAccessRequest
  | SaveEmailProvider
  | EmailTemplate
  | { action: "retry"; id: string }
  | PortalAction
  | AssetRequest
  | UploadRequest
  | PublishEdition;

export class PortalRequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function portalRequest(
  path: `/api/portal/members/${string}`,
): Promise<MemberDetail>;
export function portalRequest(
  path: `/api/portal/members/${string}`,
  body: MemberAccessRequest,
  method: "PATCH",
): Promise<MemberDetail>;
export function portalRequest(
  path: "/api/portal" | "/api/portal?view=admin",
): Promise<PortalState>;
export function portalRequest(
  path: "/api/portal",
  body: AssetRequest,
): Promise<{ url: string }>;
export function portalRequest(
  path: "/api/portal",
  body: UploadRequest,
): Promise<{ path: string; token: string }>;
export function portalRequest(
  path: "/api/portal",
  body: PortalAction,
): Promise<{ ok: true }>;
export function portalRequest(
  path: "/api/checkout",
  body: CheckoutRequest,
): Promise<CheckoutResult>;
export function portalRequest(
  path: "/api/portal/playbook?view=cover",
): Promise<{ edition: LibraryCover | null }>;
export function portalRequest(
  path: "/api/portal/playbook" | `/api/portal/playbook?edition=${string}`,
): Promise<PlaybookLibrary>;
export function portalRequest(
  path: "/api/portal/playbook",
  body: PublishEdition,
): Promise<{ ok: true }>;
export function portalRequest(
  path: `/api/portal/orders?${string}`,
): Promise<{ orders: OrderSummary[]; hasMore: boolean }>;
export function portalRequest(
  path: "/api/portal/overview",
): Promise<AdminOverview>;
export function portalRequest(
  path: `/api/portal/members?${string}`,
): Promise<MemberDirectory>;
export function portalRequest(
  path: "/api/portal/email" | `/api/portal/email?${string}`,
): Promise<PortalEmailState>;
export function portalRequest(
  path: "/api/portal/email",
  body: EmailTemplate,
  method: "PATCH",
): Promise<{ ok: true }>;
export function portalRequest(
  path: "/api/portal/email",
  body: { action: "retry"; id: string },
): Promise<{ ok: true }>;
export function portalRequest(
  path: "/api/portal/email/providers",
): Promise<EmailSettings>;
export function portalRequest(
  path: "/api/portal/email/providers",
  body: SaveEmailProvider,
  method: "PATCH",
): Promise<EmailSettings>;
export async function portalRequest(
  path: string,
  body?: Payload,
  method = body ? "POST" : "GET",
): Promise<unknown> {
  const client = authClient(),
    session = client && (await client.auth.getSession()).data.session;
  if (!session) throw new PortalRequestError(401, "Sign in to continue.");
  const r = await fetch(path, {
    method,
    cache: "no-store",
    headers: {
      Authorization: "Bearer " + session.access_token,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!r.ok) {
    const data: unknown = await r.json().catch(() => null);
    const message =
      data &&
      typeof data === "object" &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : "Please try again.";
    throw new PortalRequestError(r.status, message);
  }
  return r.json();
}
