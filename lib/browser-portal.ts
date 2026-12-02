import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  AssetRequest,
  CheckoutRequest,
  CheckoutResult,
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
  | PortalAction
  | AssetRequest
  | UploadRequest
  | PublishEdition;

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
  path: "/api/portal/playbook" | `/api/portal/playbook?edition=${string}`,
): Promise<PlaybookLibrary>;
export function portalRequest(
  path: "/api/portal/playbook",
  body: PublishEdition,
): Promise<{ ok: true }>;
export function portalRequest(
  path: `/api/portal/members?${string}`,
): Promise<MemberDirectory>;
export async function portalRequest(
  path: string,
  body?: Payload,
): Promise<unknown> {
  const client = authClient(),
    session = client && (await client.auth.getSession()).data.session;
  if (!session) throw new Error("Sign in to continue.");
  const r = await fetch(path, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: {
      Authorization: "Bearer " + session.access_token,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data: unknown = await r.json();
  if (!r.ok) {
    const message =
      data &&
      typeof data === "object" &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : "Please try again.";
    throw new Error(message);
  }
  return data;
}
