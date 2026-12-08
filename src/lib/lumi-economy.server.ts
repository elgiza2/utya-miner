import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { telegramIdentity, readPlayer } from "./lumi-identity.server";
import {
  claimSession,
  startSession,
  completeTask,
  convertCoins,
  creditGameScore,
  checkWithdrawal,
  isPayoutAddress,
  requestWithdrawal,
  TASK_REWARD_FLNT,
  type GameId,
} from "./mining";
import { WITHDRAWAL_OPEN_LABEL, withdrawalWindow } from "./withdrawal-window";
import { replayDrop, replayMemory } from "./arcade";
import { fetchPrices } from "./gram-price";
import { telegramCall } from "./lumi-bot.server";
import { replay2048, replayFlight, type GameProof } from "./game-replay";
export async function performMiningAction(data: {
  initData: string;
  action: string;
  taskId?: string | undefined;
  amount?: number | undefined;
  asset?: "FLNT" | "GRAM" | undefined;
  address?: string | undefined;
  game?: GameId | undefined;
  score?: number | undefined;
  reference?: string | undefined;
  serverId?: string | undefined;
  proof?: GameProof | undefined;
}) {
  const user = await telegramIdentity(data.initData);
  const now = Date.now();
  let verifiedScore = 0;
  if (data.action === "game") {
    if (!data.proof || !data.game) throw new Error("Game session required.");
    const { data: run, error } = await supabaseAdmin
      .from("lumi_game_runs")
      .select("*")
      .eq("id", data.proof.runId)
      .eq("player_id", user.id)
      .maybeSingle();
    if (error || !run || run.game !== data.game) throw new Error("Invalid game session.");
    if (run.finished_at) return (await readPlayer(user.id)).state;
    const replay =
      data.game === "flight"
        ? replayFlight(run.seed, data.proof.inputs, data.proof.ticks)
        : data.game === "g2048" ? replay2048(run.seed, data.proof.inputs)
        : data.game === "drop" ? replayDrop(run.seed, data.proof.inputs, data.proof.ticks)
        : replayMemory(run.seed, data.proof.inputs, data.proof.ticks);
    if (!replay.over || replay.score !== (data.score ?? 0))
      throw new Error("Game score could not be verified.");
    const elapsed = now - new Date(run.started_at).getTime();
    if (data.game !== "g2048" && (data.proof.ticks / 60) * 1000 > elapsed + 2000)
      throw new Error("Game timing could not be verified.");
    verifiedScore = replay.score;
  }
  if (data.action === "fee" || data.action === "purchase") {
    if (!data.reference) throw new Error("Payment reference required.");
    const { error } = await supabaseAdmin
      .from("lumi_payments")
      .insert({
        player_id: user.id,
        kind: data.action === "fee" ? "fee" : "nft",
        reference: data.reference,
      });
    if (error && error.code !== "23505") throw new Error("Could not save payment.");
    // Verify the transfer on-chain (fast provider first) and grant it: the
    // fee sets feePaid, an NFT purchase records the server in state. A
    // transfer that is not indexed yet stays pending — the Check button
    // re-verifies it later without sending another payment. A provider
    // outage must not fail the recorded submission either.
    try {
      const { confirmFeePayment, confirmNftPayment } = await import("./shop.server");
      if (data.action === "fee") await confirmFeePayment(user.id);
      else if (data.serverId) await confirmNftPayment(user.id, data.serverId);
    } catch {
      // Recorded as pending; confirmation is retried from the Check button.
    }
    return (await readPlayer(user.id)).state;
  }
  if (data.action === "ad") throw new Error("Ad verification is not available yet.");
  // Withdrawal requests are recorded, not paid out: the balance is deducted
  // here and the Ducky team pays manually after review. Check every gate
  // with a specific error before the save loop, so a rejected request never
  // looks like a silent success.
  if (data.action === "withdraw") {
    if (!data.asset || !data.address || !(data.amount != null && data.amount > 0))
      throw new Error("Choose an amount and connect your wallet first.");
    const { state } = await readPlayer(user.id);
    const available = data.asset === "GRAM" ? state.gram : state.coins;
    const check = checkWithdrawal({
      balance: data.amount,
      asset: data.asset,
      feePaid: state.feePaid,
      referrals: state.referrals,
      purchasedServer: state.serverPurchases.length > 0,
      adsWatched: state.adsWatched,
    });
    if (!withdrawalWindow(now).open)
      throw new Error(`Withdrawals open ${WITHDRAWAL_OPEN_LABEL}.`);
    if (!check.allowed) throw new Error("Complete all withdrawal steps first.");
    if (data.amount > available) throw new Error("Amount is more than your balance.");
    if (!isPayoutAddress(data.address))
      throw new Error("That wallet address doesn't look right. Reconnect your wallet and try again.");
    if ((state.withdrawals ?? []).some((w) => w.asset === data.asset && w.status === "pending"))
      throw new Error(`You already have a pending ${data.asset} withdrawal.`);
  }
  let reward = 0;
  if (data.action === "task") {
    const { data: task } = await supabaseAdmin
      .from("lumi_tasks")
      .select("*")
      .eq("id", data.taskId ?? "")
      .maybeSingle();
    if (!task) throw new Error("Task is no longer available.");
    if (task.kind !== "app") {
      if (!/^https:\/\/t\.me\/[A-Za-z0-9_]+$/.test(task.url))
        throw new Error("This task needs a public Telegram username for verification.");
      const chat = "@" + new URL(task.url).pathname.slice(1);
      const member = (await telegramCall("getChatMember", { chat_id: chat, user_id: user.id })) as {
        status: string;
        is_member?: boolean;
      };
      if (
        !["creator", "administrator", "member"].includes(member.status) &&
        !(member.status === "restricted" && member.is_member)
      )
        throw new Error("Join the community first, then try again.");
    }
    reward = TASK_REWARD_FLNT;
  }
  const prices = data.action === "convert" ? await fetchPrices() : null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const { state, version } = await readPlayer(user.id);
    const next =
      data.action === "start"
        ? startSession(state, now)
        : data.action === "claim"
          ? claimSession(state, now)
          : data.action === "task"
            ? completeTask(state, data.taskId ?? "", reward)
            : data.action === "convert"
              ? convertCoins(state, data.amount ?? 0, prices?.coin ?? null, prices?.gram ?? null)
              : data.action === "withdraw"
                ? requestWithdrawal(state, {
                    asset: data.asset ?? "GRAM",
                    amount: data.amount ?? 0,
                    address: data.address ?? "",
                    now,
                  })
              : data.action === "game" && data.game
                ? creditGameScore(state, data.game, verifiedScore, now)
                : state;
    if (next === state && data.action !== "game") {
      // A withdrawal that no longer applies (balance moved between the
      // pre-check and the save) must fail loudly, never silently succeed.
      if (data.action === "withdraw") throw new Error("Balance changed. Please try again.");
      return state;
    }
    const { data: saved, error } =
      data.action === "game" && data.proof
        ? await supabaseAdmin.rpc("lumi_finish_game", {
            p_id: user.id,
            p_run: data.proof.runId,
            p_version: version,
            p_state: JSON.parse(JSON.stringify(next)),
            p_score: verifiedScore,
          })
        : await supabaseAdmin.rpc("lumi_save_state", {
            p_id: user.id,
            p_version: version,
            p_state: JSON.parse(JSON.stringify(next)),
          });
    if (error) throw new Error("Could not save your balance.");
    if (saved) {
      return next;
    }
  }
  throw new Error("Balance changed. Please try again.");
}
