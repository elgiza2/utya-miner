import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { verifyTelegramInitData } from "./telegram-auth.server";
import { FREE_GIFT_FLNT, initialMiningState, type MiningState } from "./mining";
import { referralId } from "./referrals";

export async function telegramIdentity(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) {
    // Server misconfiguration, NOT Telegram being down: the bot token was
    // never set as a Vercel env var, so no initData can be verified at all
    // (identity, mining, wallet actions and the /start webhook all fail).
    // Say so plainly instead of blaming Telegram.
    console.error("TELEGRAM_BOT_TOKEN is not configured; cannot verify Telegram identity");
    throw new Error("Telegram sign-in is not set up on the server yet.");
  }
  const identity = await verifyTelegramInitData(initData, token);
  await registerPlayer(identity.user.id, identity.user.first_name, referralId(identity.startParam));
  return identity.user;
}
export async function registerPlayer(id: number, firstName: string, referrer: number | null) {
  let validReferrer: number | null = null;
  if (referrer && referrer !== id) {
    const { data } = await supabaseAdmin
      .from("lumi_players")
      .select("id")
      .eq("id", referrer)
      .maybeSingle();
    validReferrer = data?.id ?? null;
  }
  const { error } = await supabaseAdmin
    .from("lumi_players")
    .upsert(
      {
        id,
        first_name: firstName,
        referrer_id: validReferrer,
        state: JSON.parse(JSON.stringify({ ...initialMiningState(), coins: FREE_GIFT_FLNT, freeGiftGranted: true })),
      },
      { onConflict: "id", ignoreDuplicates: true },
    );
  if (error) throw new Error("Could not save your Telegram account.");
}
export async function readPlayer(id: number) {
  const { data, error } = await supabaseAdmin
    .from("lumi_players")
    .select("state,version")
    .eq("id", id)
    .single();
  if (error) throw new Error("Could not load your balance.");
  return {
    state: { ...initialMiningState(), ...(data.state as unknown as Partial<MiningState>) },
    version: data.version,
  };
}
