import { createClient } from "@supabase/supabase-js";
import { getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { telegramIdentity } from "./lumi-identity.server";

/**
 * Parse the TELEGRAM_ADMIN_IDS allowlist: comma-separated numeric Telegram
 * user ids (e.g. "123456,789012"). Anything that is not a positive integer
 * is ignored; an empty/absent value means "no allowlist".
 */
export function parseAdminIds(raw: string | undefined): number[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((part) => Number(part.trim()))
    .filter((id) => Number.isSafeInteger(id) && id > 0);
}

/** Earliest-registered player in lumi_players, or null when the table is empty. */
async function earliestPlayerId(): Promise<number | null> {
  const { data, error } = await supabaseAdmin
    .from("lumi_players")
    .select("id")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error || !data || typeof data.id !== "number") return null;
  return data.id;
}

/**
 * Who may use /101 (task add/delete, stats, daily posts) from Telegram.
 *
 * 1. PRIMARY — the TELEGRAM_ADMIN_IDS allowlist. Put the founder's Telegram
 *    user id there; never hardcode ids in the repo.
 * 2. BOOTSTRAP FALLBACK — while the allowlist is empty, the
 *    earliest-registered player (the founder, who /start'ed first) is admin,
 *    so /101 works with zero setup. Setting TELEGRAM_ADMIN_IDS disables it.
 *
 * Anything else is denied (fail closed). The old @lumaeio-creator check is
 * gone on purpose: the bot is not an admin of that channel, so getChatMember
 * always threw and /101 was unusable for everyone.
 */
export async function isLumiAdminId(userId: number): Promise<boolean> {
  const allowlist = parseAdminIds(process.env["TELEGRAM_ADMIN_IDS"]);
  if (allowlist.length > 0) return allowlist.includes(userId);
  const first = await earliestPlayerId();
  return first != null && first === userId;
}

export async function requireLumiAdmin(initData: string) {
  if (initData) {
    const user = await telegramIdentity(initData);
    if (!(await isLumiAdminId(user.id))) throw new Error("Admin access is required.");
    const { error } = await supabaseAdmin
      .from("lumi_telegram_roles")
      .upsert({ user_id: user.id, role: "admin" });
    if (error) throw new Error("Could not verify admin access.");
    return;
  }
  const authorization = getRequestHeader("authorization");
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!authorization?.startsWith("Bearer ") || !url || !key)
    throw new Error("Sign in to access admin.");
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization }, fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
      headers.set('apikey', key);
      return fetch(input, { ...init, headers });
    } },
  });
  const { data, error } = await client.auth.getUser(authorization.slice(7));
  if (error || !data.user) throw new Error("Sign in to access admin.");
  const { data: role, error: roleError } = await client
    .from("user_roles")
    .select("role")
    .eq("user_id", data.user.id)
    .eq("role", "admin")
    .maybeSingle();
  if (roleError || !role)
    throw new Error(
      "Admin access is required. Open this page from Telegram as the community owner.",
    );
}
