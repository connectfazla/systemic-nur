import "server-only";
import {
  createClient,
  type SupabaseClient,
  type User,
} from "@supabase/supabase-js";
import type { Database } from "./database";
import type { EditionSummary } from "../portal-types";

export const bucket = "sn-member-content";
export const products = {
  membership: { amount: 499, name: "Systemic Nur Members · 30 days" },
  playbook: { amount: 1990, name: "AI Playbook V4 + 30 days of membership" },
};
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    throw new ApiError(503, "The portal service is not configured.");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export type PortalDatabase = SupabaseClient<Database>;

export async function identity(request: Request, client: PortalDatabase) {
  const auth = request.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer "))
    throw new ApiError(401, "Sign in to continue.");
  const { data, error } = await client.auth.getUser(auth.slice(7));
  if (error || !data.user?.email_confirmed_at || !data.user.email)
    throw new ApiError(401, "Sign in with a verified email to continue.");
  return { ...data.user, email: data.user.email };
}
type Result = { data: unknown; error: null } | { data: null; error: object };

export function read<T extends Result>(
  query: PromiseLike<T>,
): Promise<Extract<T, { error: null }>["data"]>;
export async function read(query: PromiseLike<Result>): Promise<unknown> {
  const { data, error } = await query;
  if (error !== null)
    throw new ApiError(500, "The portal could not complete this request.");
  return data;
}
// PostgREST caps rows per request. Keep historical editions selectable as the archive grows.
export async function listEditions(
  client: PortalDatabase,
): Promise<EditionSummary[]> {
  const editions: EditionSummary[] = [];
  const pageSize = 250;
  for (let offset = 0; ; offset += pageSize) {
    const page = await read(
      client
        .from("sn_portal_playbook_editions")
        .select("id,version,released_on,has_cover")
        .order("released_on", { ascending: false })
        .order("published_at", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + pageSize - 1),
    );
    editions.push(...page);
    if (page.length < pageSize) return editions;
  }
}
export async function isAdmin(client: PortalDatabase, user: User) {
  return !!(await read(
    client
      .from("sn_portal_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle(),
  ));
}
export async function readBody(
  request: Request,
): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (!isJsonObject(body)) throw new ApiError(400, "Invalid request body.");
  return body;
}
export function isJsonObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
export function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)
  );
}
export function respond(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export function failure(err: unknown) {
  return respond(
    {
      error:
        err instanceof ApiError
          ? err.message
          : "The service is temporarily unavailable.",
    },
    err instanceof ApiError ? err.status : 503,
  );
}
export function publicOrigin() {
  let url;
  try {
    url = new URL(process.env.SITE_URL ?? "");
  } catch {
    throw new ApiError(
      503,
      "The public payment callback URL is not configured.",
    );
  }
  if (url.protocol !== "https:")
    throw new ApiError(503, "Payment callbacks need a public HTTPS site URL.");
  return url.origin;
}
