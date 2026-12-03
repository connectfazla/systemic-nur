import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { authClient } from "./browser-portal";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const passwordAuthConfigured = Boolean(url && key);

const storageKey = "sn-password-recovery:" + url;
const expiresKey = storageKey + ":expires";
let recoveryClient: SupabaseClient | undefined;

function recoveryAuth() {
  if (!url || !key) throw new Error("unconfigured");
  // The mail link can open another tab. Only PKCE state is shared between
  // tabs. The account session stays in the one that redeemed the link.
  const storage = (name: string) =>
    name.endsWith("-code-verifier")
      ? window.localStorage
      : window.sessionStorage;
  recoveryClient ??= createClient(url, key, {
    auth: {
      storageKey,
      flowType: "pkce",
      detectSessionInUrl: false,
      autoRefreshToken: false,
      storage: {
        getItem: (name) => storage(name).getItem(name),
        setItem: (name, value) => storage(name).setItem(name, value),
        removeItem: (name) => storage(name).removeItem(name),
      },
    },
  });
  return recoveryClient.auth;
}

export function discardRecovery() {
  window.sessionStorage.removeItem(storageKey);
  window.sessionStorage.removeItem(expiresKey);
}

export async function openRecovery() {
  const location = new URL(window.location.href);
  const callback = Boolean(location.search || location.hash);
  const code = location.searchParams.get("code");
  if (callback) {
    // A failed link must never fall back to an earlier recovery grant.
    window.history.replaceState(window.history.state, "", location.pathname);
    discardRecovery();
  }
  const auth = recoveryAuth();
  if (callback) {
    if (code && !location.searchParams.has("error") && !location.hash) {
      const { data, error } = await auth.exchangeCodeForSession(code);
      if (!error && data.user.email && data.session.expires_at) {
        window.sessionStorage.setItem(
          expiresKey,
          String(data.session.expires_at * 1000),
        );
        return { auth, email: data.user.email, invalid: false };
      }
    }
    return { auth, email: null, invalid: true };
  }
  const deadline = window.sessionStorage.getItem(expiresKey);
  if (!(Number(deadline) > Date.now())) {
    discardRecovery();
    return { auth, email: null, invalid: deadline !== null };
  }
  const { data, error } = await auth.getSession();
  return { auth, email: data.session?.user.email ?? null, invalid: !!error };
}

export async function updateRecoveryPassword(email: string, password: string) {
  const auth = recoveryAuth();
  const { data } = await auth.getSession();
  if (
    !(Number(window.sessionStorage.getItem(expiresKey)) > Date.now()) ||
    data.session?.user.email !== email
  ) {
    discardRecovery();
    return false;
  }
  const { error } = await auth.updateUser({ password });
  if (error) throw error;
  // The password is saved even if the subsequent logout request fails.
  await auth.signOut({ scope: "local" }).catch(() => {});
  discardRecovery();
  return true;
}

export async function changeAccountPassword(
  userId: string,
  email: string,
  current: string,
  password: string,
) {
  const portal = authClient();
  if (!url || !key || !portal) throw new Error("unconfigured");
  // Keep both operations on the same verified identity, even if another
  // browser tab changes the portal's active account during reauthentication.
  const auth = createClient(url, key, {
    auth: {
      storageKey: "sn-password-change",
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }).auth;
  try {
    const { data, error } = await auth.signInWithPassword({
      email,
      password: current,
    });
    if (error) throw error;
    if (data.user.id !== userId) throw new Error("account_changed");
    const update = await auth.updateUser({
      current_password: current,
      password,
    });
    if (update.error) throw update.error;
    // Supabase may invalidate older sessions after a password change. Adopt
    // the verified one only if the same account is still open in the portal.
    try {
      const active = await portal.auth.getSession();
      if (active.data.session?.user.id !== userId) return false;
      const resumed = await portal.auth.setSession(data.session);
      return !resumed.error;
    } catch {
      // The password was saved. Prompt for a fresh sign-in if resuming fails.
      return false;
    }
  } finally {
    await auth.dispose();
  }
}
