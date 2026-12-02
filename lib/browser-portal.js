import { createClient } from "@supabase/supabase-js";
let singleton;
export function authClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return (singleton ??= createClient(url, key));
}
export async function portalRequest(path, body) {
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
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || "Please try again.");
  return data;
}
