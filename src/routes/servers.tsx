import { createFileRoute } from "@tanstack/react-router";
import { useTonAddress, useTonConnectUI } from "@tonconnect/ui-react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck, Bolt, KeyRound, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { FlintShell } from "@/components/flint/FlintShell";
import { BigButton, FlintKicker, FlintSheet } from "@/components/flint/primitives";
import { Button } from "@/components/ui/button";
import { useMining } from "@/hooks/use-mining";
import { COIN_SYMBOL, SERVERS } from "@/lib/mining";
import { serverImages } from "@/lib/server-images";
import { serverPurchaseTx, shortAddress } from "@/lib/payments";
import { verifyNftFn } from "@/lib/shop.functions";
import { getTelegramUser, getWebApp } from "@/lib/telegram";
import { userErrorMessage } from "@/lib/user-errors";

const POSTER_WORDS = ["NOIR", "ORBIT", "SCARLET", "GOLD", "COBALT", "CHROME", "FOLD", "EMBER", "ICON"];

export const Route = createFileRoute("/servers")({
  head: () => ({ meta: [
    { title: "Duck NFTs — Ducky" },
    { name: "description", content: "Collect 9 Duck NFTs from 1 TON. Each NFT boosts your FLNT mining." },
    { property: "og:title", content: "Duck NFTs — Ducky" },
    { property: "og:description", content: "Collect 9 Duck NFTs that boost your FLNT mining." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: ServersPage,
});

function ServersPage() {
  const { state, recordPurchase } = useMining();
  const [tonConnectUI] = useTonConnectUI();
  const address = useTonAddress();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [checking, setChecking] = useState(false);
  const client = useQueryClient();
  const checkNft = useServerFn(verifyNftFn);
  useEffect(() => tonConnectUI.onModalStateChange((modal) => setModalOpen(modal.status === "opened")), [tonConnectUI]);
  const selected = SERVERS.find((s) => s.id === selectedId);
  const owned = (id: string) => state.serverPurchases.some((p) => p.serverId === id);

  const buy = async () => {
    if (!selected || busy || owned(selected.id)) return;
    setError(null);
    const playerId = getTelegramUser()?.id;
    if (!playerId) { setError("Open Ducky from Telegram to buy an NFT."); return; }
    if (!address) {
      setModalOpen(true);
      try { await tonConnectUI.openModal(); } catch { setModalOpen(false); setError("Could not open your wallet. Please try again."); }
      return;
    }
    setBusy(true);
    try {
      const result = await tonConnectUI.sendTransaction(serverPurchaseTx(selected.id, playerId));
      if (!result.boc) throw new Error("Wallet did not return a transaction");
      recordPurchase(selected.id, result.boc);
      setSubmitted(true);
    } catch {
      setError("Purchase not completed. Your wallet may have cancelled the transaction. Try again when ready.");
    } finally { setBusy(false); }
  };

  // Re-check a purchase that was sent but not indexed yet — never pay twice.
  const checkPurchase = async () => {
    if (!selected || checking) return;
    const initData = getWebApp()?.initData ?? "";
    if (!initData) { setError("Open Ducky from Telegram to check your purchase."); return; }
    setError(null);
    setChecking(true);
    try {
      const result = await checkNft({ data: { initData, serverId: selected.id, sender: address || undefined } });
      await client.invalidateQueries({ queryKey: ["lumi-mining"] });
      if (!result.paid) setError("Payment not confirmed yet. Wait a few seconds and check again.");
    } catch (e) {
      setError(
        userErrorMessage(e, "Could not check your purchase yet. Wait a few seconds and try again."),
      );
    } finally {
      setChecking(false);
    }
  };

  return <FlintShell>
    <header className="mb-5" data-flint-enter>
      <FlintKicker className="text-primary">DUCKY / THE COLLECTION</FlintKicker>
      <h1 className="mt-2 font-display text-4xl">NINE DUCKS.<br />ONE WALL.</h1>
      <p className="mt-2 text-sm text-muted-foreground">9 editions. Each one boosts your FLNT mining.</p>
    </header>

    <p className="mb-5 rounded-2xl border border-border bg-card/60 p-3 text-xs text-muted-foreground">Collectible previews. On-chain NFT delivery is not active yet. A payment submission does not prove NFT ownership or unlock a payout.</p>

    {/* Poster wall. */}
    <div className="flint-nft-grid" data-flint-enter>
      {SERVERS.map((nft) => {
        const isOwned = owned(nft.id);
        return <button
          key={nft.id}
          type="button"
          disabled={isOwned}
          onClick={() => { setSelectedId(nft.id); setSubmitted(false); setError(null); }}
          className="flint-nft"
          aria-label={`${nft.name} — ${nft.priceTon} TON`}
        >
          <div className="flint-nft-media">
            <img src={serverImages[nft.imageIndex]?.url} alt={nft.name} loading="lazy" />
            <span className="flint-nft-edition">DUCKY / {String(nft.imageIndex + 1).padStart(2, "0")}<br />{nft.rarity.toUpperCase()}</span>
            <span className="flint-nft-title">{POSTER_WORDS[nft.imageIndex]}</span>
            {isOwned && <span className="flint-nft-owned"><BadgeCheck className="h-3.5 w-3.5" /></span>}
          </div>
          <div className="px-1 py-3">
            <p className="truncate font-display text-base font-bold">{nft.name}</p>
            <div className="mt-1 flex items-center justify-between gap-2 text-xs">
              <span className="font-display font-bold tabular-nums text-accent">{nft.priceTon} TON</span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-success tabular-nums"><Bolt className="h-3 w-3" />+{nft.sessionReward}</span>
            </div>
          </div>
        </button>;
      })}
    </div>

    {/* Detail opens as a full-screen poster sheet. */}
    <FlintSheet
      open={selected != null && !modalOpen}
      onClose={() => { if (!busy) setSelectedId(null); }}
      title={submitted ? "Transaction submitted" : selected?.name ?? "Duck NFT"}
      fullscreen
    >
      {selected && <>
        <div className="flint-nft-media mt-2">
          <img src={serverImages[selected.imageIndex]?.url} alt={selected.name} />
          <span className="flint-nft-edition">DUCKY / {String(selected.imageIndex + 1).padStart(2, "0")}<br />{selected.rarity.toUpperCase()}</span>
          <span className="flint-nft-title">{POSTER_WORDS[selected.imageIndex]}</span>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{submitted ? "Saved on this device. Blockchain confirmation and real payouts are not available yet." : `${selected.rarity} Duck NFT · approve the purchase in your TON wallet.`}</p>
        <dl className="mt-4 space-y-2.5 rounded-2xl bg-secondary/60 p-4 text-sm">
          <div className="flex justify-between"><dt className="text-muted-foreground">Price</dt><dd className="font-display font-bold text-accent">{selected.priceTon} TON</dd></div>
          <div className="flex justify-between"><dt className="text-muted-foreground">Extra per 2h</dt><dd className="font-display font-bold text-success">+{selected.sessionReward} {COIN_SYMBOL}</dd></div>
          <div className="flex justify-between"><dt className="text-muted-foreground">Wallet</dt><dd className="font-mono text-xs">{address ? shortAddress(address) : "Not connected"}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">Payment submission is pending, not proof of NFT ownership. On-chain NFT delivery and withdrawal eligibility are not available yet. Network fees may apply.</p>
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
        <div className="mt-5">
          {submitted ? <BigButton variant="dark" onClick={() => setSelectedId(null)}><BadgeCheck className="mr-2 inline size-5" /> Done</BigButton> : <BigButton variant="red" disabled={busy} onClick={() => void buy()}>{busy ? <LoaderCircle className="mr-2 inline size-5 animate-spin" /> : <KeyRound className="mr-2 inline size-5" />}{busy ? "Waiting for wallet…" : address ? `Pay ${selected.priceTon} TON` : "Connect wallet"}</BigButton>}
          {submitted && !owned(selected.id) && (
            <>
              <p className="mt-3 text-center text-xs text-muted-foreground">Already paid? Don&apos;t pay again — check the payment instead.</p>
              <Button type="button" variant="outline" onClick={() => void checkPurchase()} disabled={checking} className="mt-2 h-12 w-full rounded-xl font-display text-sm font-bold">
                {checking ? <LoaderCircle className="mr-2 inline size-5 animate-spin" /> : null} Check payment
              </Button>
            </>
          )}
        </div>
      </>}
    </FlintSheet>
  </FlintShell>;
}
