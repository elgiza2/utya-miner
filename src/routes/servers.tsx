import { createFileRoute } from "@tanstack/react-router";
import { useTonAddress, useTonConnectUI } from "@tonconnect/ui-react";
import { Check, Loader2, Wallet, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { AppScreen } from "@/components/gram/AppScreen";
import { UserHeader } from "@/components/gram/UserHeader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useMining } from "@/hooks/use-mining";
import { COIN_SYMBOL, SERVERS } from "@/lib/mining";
import { serverImages } from "@/lib/server-images";
import { serverPurchaseTx, shortAddress } from "@/lib/payments";

export const Route = createFileRoute("/servers")({
  head: () => ({ meta: [
    { title: "Duck NFTs — UTYA" },
    { name: "description", content: "Collect 9 Duck NFTs from 1 TON. Each NFT boosts your FLNT mining." },
    { property: "og:title", content: "Duck NFTs — UTYA" },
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
  useEffect(() => tonConnectUI.onModalStateChange((modal) => setModalOpen(modal.status === "opened")), [tonConnectUI]);
  const selected = SERVERS.find((s) => s.id === selectedId);
  const owned = (id: string) => state.serverPurchases.some((p) => p.serverId === id);

  const buy = async () => {
    if (!selected || busy || owned(selected.id)) return;
    setError(null);
    if (!address) {
      setModalOpen(true);
      try { await tonConnectUI.openModal(); } catch { setModalOpen(false); setError("Could not open your wallet. Please try again."); }
      return;
    }
    setBusy(true);
    try {
      const result = await tonConnectUI.sendTransaction(serverPurchaseTx(selected.id));
      if (!result.boc) throw new Error("Wallet did not return a transaction");
      recordPurchase(selected.id, result.boc);
      setSubmitted(true);
    } catch {
      setError("Purchase not completed. Your wallet may have cancelled the transaction. Try again when ready.");
    } finally { setBusy(false); }
  };

  return <AppScreen>
    <UserHeader balance={state.coins} />
    <header className="mb-5" data-enter>
      <h1 className="font-display text-3xl font-bold">THE COLLECTION.</h1>
      <p className="mt-1 text-sm text-muted-foreground">9 editions. One unmistakable collection.</p>
    </header>

    <p className="mb-5 border-y border-border py-3 text-xs text-muted-foreground">Collectible previews. On-chain NFT delivery is not active yet. A payment submission does not prove NFT ownership or unlock a payout.</p>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" data-enter>
      {SERVERS.map((nft) => {
        const isOwned = owned(nft.id);
        return <Button
          key={nft.id}
          type="button"
          variant="secondary"
          disabled={isOwned}
          onClick={() => { setSelectedId(nft.id); setSubmitted(false); setError(null); }}
          className="nft-item group block text-left"
        >
          <div className="poster-nft">
            <img src={serverImages[nft.imageIndex]?.url} alt={nft.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
            <span className="poster-edition">UTYA / {String(nft.imageIndex + 1).padStart(2, "0")}<br/>{nft.rarity.toUpperCase()}</span><span className="poster-title">{["NOIR", "ORBIT", "SCARLET", "GOLD", "COBALT", "CHROME", "FOLD", "EMBER", "ICON"][nft.imageIndex]}</span>
            {isOwned && <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-success text-primary-foreground"><Check className="h-3.5 w-3.5" /></span>}
          </div>
          <div className="nft-details">
            <p className="truncate font-display text-sm font-bold">{nft.name}</p>
            <div className="mt-1 flex items-center justify-between gap-2 text-xs">
              <span className="font-display font-bold tabular-nums text-accent">{nft.priceTon} TON</span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-success tabular-nums"><Zap className="h-3 w-3" />+{nft.sessionReward}</span>
            </div>
          </div>
        </Button>;
      })}
    </div>

    <Dialog open={selected != null && !modalOpen} onOpenChange={(open) => { if (!open && !busy) setSelectedId(null); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto" onInteractOutside={(event) => { if (busy) event.preventDefault(); }}>
        <DialogTitle className="font-display">{submitted ? "Transaction submitted" : selected?.name}</DialogTitle>
        <DialogDescription>{submitted ? "Saved on this device. Blockchain confirmation and real payouts are not available yet." : `${selected?.rarity ?? ""} Duck NFT · approve the purchase in your TON wallet.`}</DialogDescription>
        {selected && <>
          <img src={serverImages[selected.imageIndex]?.url} alt={selected.name} className="mx-auto aspect-[3/4] w-48 object-cover" />
          <dl className="space-y-2.5 rounded-2xl bg-secondary/60 p-4 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">Price</dt><dd className="font-display font-bold text-accent">{selected.priceTon} TON</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Extra per 2h</dt><dd className="font-display font-bold text-success">+{selected.sessionReward} {COIN_SYMBOL}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Wallet</dt><dd className="font-mono text-xs">{address ? shortAddress(address) : "Not connected"}</dd></div>
          </dl>
          <p className="text-xs text-muted-foreground">Payment submission is pending, not proof of NFT ownership. On-chain NFT delivery and withdrawal eligibility are not available yet. Network fees may apply.</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {submitted ? <Button className="rounded-xl" onClick={() => setSelectedId(null)}><Check /> Done</Button> : <Button className="h-12 rounded-xl bg-peach-gradient font-display font-bold text-primary-foreground shadow-peach" disabled={busy || !!address} onClick={buy}>{busy ? <Loader2 className="animate-spin" /> : <Wallet />}{busy ? "Waiting for wallet…" : address ? `Pay ${selected.priceTon} TON` : "Connect wallet"}</Button>}
        </>}
      </DialogContent>
    </Dialog>
  </AppScreen>;
}