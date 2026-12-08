import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useTonConnectUI, useTonAddress } from '@tonconnect/ui-react';
import { useState } from 'react';
import { ArrowRight, BadgeCheck, Bolt, Check, Gift, Hourglass, KeyRound, LoaderCircle, RotateCw, ShieldCheck, TicketCheck, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { FlintShell } from '@/components/flint/FlintShell';
import { Chip, FlintKicker } from '@/components/flint/primitives';
import { Button } from '@/components/ui/button';
import { useMining } from '@/hooks/use-mining';
import { getWebApp } from '@/lib/telegram';
import { userErrorMessage } from "@/lib/user-errors";
import { createShopOrder, verifyShopOrder, verifyLuckOrderFn, verifyCustomOrderFn, readShopOrders, grantShopTicketsFn } from '@/lib/shop.functions';
import { SHOP_PRODUCTS, LUCK_PRODUCTS, isBoostProduct, isCustomProduct, isLuckProduct, productTicketCount, type LuckProductId, type ProductId } from '@/lib/shop';
import shopMystery from '@/assets/shop/shop-mystery.webp';
import shopTickets from '@/assets/shop/shop-tickets.webp';
import shopTickets20 from '@/assets/shop/shop-tickets-20.webp';
import shopBoost from '@/assets/shop/shop-boost.webp';
import shopBoost48h from '@/assets/shop/shop-boost-48h.webp';
import shopGoldBundle from '@/assets/shop/shop-gold-bundle.webp';
import shopStarter from '@/assets/shop/shop-starter.webp';
import '../styles-shop8.css';

/**
 * STORE v8 — a shelf, not a poster. v7 was one big hero + one featured pack
 * + a 2-column grid; v8 is a compact header, one featured deal, then
 * horizontal snap-scroll shelves per category (Tickets / Boosts / Bundles),
 * each card with its own art, a clear value line and a per-unit price.
 * Every product is bought with TON and delivered after verified payment.
 */
const media: Record<ProductId, { img: string; tag: string; benefit: string; detail: string; per?: string; save?: string }> = {
  box: { img: shopMystery, tag: 'MYSTERY', benefit: '5–20 tickets', detail: 'One pack: 5 tickets (70%), 10 (25%) or 20 (5%). No cash prizes.', per: 'as low as 0.01 TON per ticket' },
  tickets: { img: shopTickets, tag: 'TICKETS', benefit: '5 tickets', detail: 'Straight into your ticket wallet. Open boxes right away.' , per: '0.02 TON per ticket' },
  'tickets-2': { img: shopTickets, tag: 'TICKETS', benefit: '2 tickets', detail: 'Just enough for one more vault. Tops up your wallet instantly.', per: '0.025 TON per ticket' },
  'tickets-20': { img: shopTickets20, tag: 'TICKETS', benefit: '20 tickets', detail: 'A full vault of tickets. Open boxes all week without stopping.', per: '0.0175 TON per ticket · cheapest' },
  boost: { img: shopBoost, tag: 'MINING', benefit: '2× mining · 24 hours', detail: '2× base mining for 24 hours · daily cap unchanged.' },
  'boost-12h': { img: shopBoost, tag: 'MINING', benefit: '2× mining · 12 hours', detail: 'A half-day of double mining. Daily cap unchanged.' },
  'boost-48h': { img: shopBoost48h, tag: 'MINING', benefit: '2× mining · 48 hours', detail: 'Two full days of double mining. Daily cap unchanged.', save: 'BEST VALUE' },
  starter: { img: shopStarter, tag: 'BUNDLE', benefit: '10 tickets + 12h boost + 1 Silver open', detail: 'Everything a new player needs in one box.', save: 'SAVE 0.13 TON' },
};

export const Route = createFileRoute('/shop')({
  head: () => ({ meta: [
    { title: 'TON store — Ducky' }, { name: 'description', content: 'Ticket packs, mystery packs, mining boosts and box bundles, purchased with TON.' },
    { property: 'og:title', content: 'TON store — Ducky' },
    { property: 'og:description', content: 'Browse Ducky ticket packs, boosts and bundles. Delivery follows verified TON payment.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: ShopPage,
});

function ShopPage() {
  const { state, now } = useMining(), client = useQueryClient();
  const create = useServerFn(createShopOrder), verify = useServerFn(verifyShopOrder), verifyLuck = useServerFn(verifyLuckOrderFn), verifyCustom = useServerFn(verifyCustomOrderFn), read = useServerFn(readShopOrders), grantTickets = useServerFn(grantShopTicketsFn);
  const [ton] = useTonConnectUI(), address = useTonAddress(), [busy, setBusy] = useState<string | null>(null);
  const initData = now > 0 ? getWebApp()?.initData ?? '' : '';
  const boosted = now > 0 && (state.boostUntil ?? 0) > now;
  const boostHours = Math.ceil(Math.max(0, (state.boostUntil ?? 0) - now) / 3600000);
  const orders = useQuery({ queryKey: ['utya-shop-orders'], queryFn: () => read({ data: { initData } }), enabled: !!initData, retry: false });
  const check = async (id: string, attempts = 1, product?: string) => {
    setBusy(id);
    try {
      const order = orders.data?.find((o) => o.id === id);
      // Route by the product the caller already knows, not only by the
      // orders query: right after buy() creates the order, this closure
      // still holds the pre-buy query data (the new order is not in it),
      // so a lookup-only route sent luck/custom orders to the plain verify
      // path, which always throws "different confirmation path".
      const kind = product ?? order?.product;
      // The buyer's connected wallet: the server can then also confirm a
      // transfer whose comment payload never reached the chain (sender +
      // exact amount + order window), which is how real payments arrive.
      const sender = address || undefined;
      const runOnce = () =>
        kind && isLuckProduct(kind)
          ? verifyLuck({ data: { initData, orderId: id, sender } })
          : kind && isCustomProduct(kind)
            ? verifyCustom({ data: { initData, orderId: id, sender } })
            : verify({ data: { initData, orderId: id, sender } });
      // The transfer needs a few seconds to be indexed: retry before telling
      // the player to check again manually.
      let result: Awaited<ReturnType<typeof runOnce>> | null = null;
      let lastError: unknown = null;
      for (let attempt = 0; attempt < attempts; attempt++) {
        try {
          result = await runOnce();
          lastError = null;
          if (result.paid) break;
        } catch (e) {
          lastError = e;
          result = null;
        }
        if (attempt + 1 < attempts) await new Promise((resolve) => setTimeout(resolve, 4000));
      }
      if (lastError) throw lastError;
      if (!result) throw new Error('Purchase not completed');
      if (result.paid) {
        // Ticket orders need one extra step: the on-chain RPC still grants
        // legacy attempts, so convert them into state.tickets server-side.
        // Custom orders (starter bundle) already grant their tickets.
        // Use `kind` (the product the caller passed), not the query lookup:
        // at buy time the fresh order is not in the query data yet, so the
        // lookup is empty and the ticket grant would silently be skipped.
        if (kind && (kind === 'box' || productTicketCount(kind) > 0)) {
          try {
            const granted = await grantTickets({ data: { initData, orderId: id } });
            if (granted.granted > 0) toast.success(`+${granted.granted} tickets added to your balance.`);
          } catch { /* already granted — the purchase itself is confirmed */ }
        }
        toast.success('Purchase confirmed. Your upgrade is ready.');
      } else {
        toast.info("Payment sent. We're checking it now — this usually takes a few seconds.");
      }
      await Promise.all([orders.refetch(), client.invalidateQueries({ queryKey: ['lumi-mining'] })]);
    } catch (e) {
      toast.error(
        userErrorMessage(e, "Something went wrong with your purchase. Please try again."),
      );
    }
    finally { setBusy(null); }
  };
  const buy = async (product: ProductId | LuckProductId) => {
    setBusy(product);
    try {
      if (!address) { await ton.openModal(); return; }
      if (!initData) {
        toast.info("Open Ducky from Telegram so we can link this purchase to your account.");
        return;
      }
      const order = await create({ data: { initData, product } });
      await orders.refetch();
      await ton.sendTransaction(order.transaction);
      toast.info(
        "Payment sent. Your upgrade unlocks once we've confirmed it — usually a few seconds.",
      );
      // Indexing lags a few seconds: retry the check instead of failing on
      // the first not-yet-indexed attempt.
      await check(order.id, 3, product);
    } catch (e) {
      toast.error(
        userErrorMessage(e, "Something went wrong with your purchase. Please try again."),
      );
    }
    finally { setBusy(null); }
  };

  const starter = SHOP_PRODUCTS.find((p) => p.id === 'starter')!;
  const ticketIds: ProductId[] = ['tickets-2', 'tickets', 'tickets-20', 'box'];
  const tickets = ticketIds.map((id) => SHOP_PRODUCTS.find((p) => p.id === id)!);
  const boostIds: ProductId[] = ['boost-12h', 'boost', 'boost-48h'];
  const boosts = boostIds.map((id) => SHOP_PRODUCTS.find((p) => p.id === id)!);
  const goldBundle = LUCK_PRODUCTS.find((p) => p.id === 'gold-bundle')!;

  const buyButton = (product: ProductId | LuckProductId, active: boolean, variant: 'red' | 'cream' = 'red') => (
    <Button disabled={busy !== null || active} onClick={() => buy(product)} className={`flint-big-button flint-big-button-${variant} h-12 text-base`}>
      {busy === product ? <LoaderCircle className="animate-spin" /> : active ? <BadgeCheck /> : <KeyRound />}
      {busy === product ? 'Waiting…' : active ? 'Boost active' : !address ? 'Connect wallet' : 'Buy now'}
      {!active && busy !== product && <ArrowRight className="ml-auto" />}
    </Button>
  );

  const packCard = (product: (typeof SHOP_PRODUCTS)[number]) => {
    const item = media[product.id];
    const active = isBoostProduct(product.id) && boosted;
    return (
      <article key={product.id} className="shop8-card">
        <div className="shop8-card-art">
          <img src={item.img} alt={product.name} />
          {product.id === 'box' && <span className="shop8-stamp">BEST SELLER</span>}
          {product.id === 'tickets-20' && <span className="shop8-stamp">BEST VALUE</span>}
          {product.id === 'boost-48h' && <span className="shop8-stamp">BEST VALUE</span>}
          {active && <span className="shop8-stamp"><Bolt className="size-3" />ACTIVE · {boostHours}h</span>}
        </div>
        <div className="shop8-card-body">
          <p className="text-[10px] font-bold tracking-[0.2em] text-muted-foreground">{item.tag}</p>
          <h3 className="font-display mt-1">{product.name}</h3>
          <p className="shop8-value">{item.benefit}</p>
          <p className="shop8-detail">{item.detail}</p>
          {item.per && <p className="shop8-per">{item.per}</p>}
          <div className="shop8-card-foot">
            <span className="shop8-price-sm font-display">{product.ton}<small>TON</small></span>
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground"><BadgeCheck className="size-3" />Verified</span>
          </div>
          {buyButton(product.id, active)}
        </div>
      </article>
    );
  };

  return <FlintShell>
    {/* ===== HEADER v8 — compact strip, no poster hero ===== */}
    <header className="shop8-head" data-flint-enter>
      <div>
        <FlintKicker>DUCKY / TON STORE</FlintKicker>
        <h1 className="font-display mt-2">STOCK UP.<br />WIN BIG.</h1>
      </div>
      <p className="max-w-[140px] text-right text-xs leading-relaxed text-muted-foreground">Paid with TON.<br />Delivered after verified payment.</p>
    </header>
    <div className="shop8-chips" data-flint-enter>
      <Chip><TicketCheck className="size-3 text-accent" />{state.tickets ?? 0} tickets</Chip>
      <Chip tone={boosted ? 'green' : 'plain'}><Bolt className="size-3" />{boosted ? `2× boost · ${boostHours}h left` : 'Boost not active'}</Chip>
      {address && <Chip><KeyRound className="size-3" />{address.slice(0, 5)}…{address.slice(-5)}</Chip>}
    </div>

    {/* ===== FEATURED DEAL — starter bundle, horizontal ===== */}
    <article className="shop8-deal" data-flint-enter>
      <div className="shop8-deal-art">
        <img src={media.starter.img} alt="Starter bundle — tiger with tickets and a gift box" />
      </div>
      <div className="shop8-deal-body">
        <p className="flex items-center justify-between gap-2 text-[10px] font-bold tracking-[0.2em] opacity-85"><span>DEAL OF THE WEEK</span><span className="shop8-save">{media.starter.save}</span></p>
        <h2 className="font-display mt-1">{starter.name}</h2>
        <ul className="shop8-deal-list">
          <li><Check />10 tickets — open boxes right away</li>
          <li><Check />2× mining for 12 hours</li>
          <li><Check />1 Silver box open included</li>
        </ul>
        <div className="shop8-deal-foot">
          <span className="shop8-price font-display">{starter.ton}<small>TON</small></span>
          <span className="text-[11px] opacity-75">worth 0.58 TON separately</span>
        </div>
        <div className="mt-3">{buyButton(starter.id, boosted, 'cream')}</div>
      </div>
    </article>

    {/* ===== TICKETS shelf ===== */}
    <section className="shop8-section" data-flint-enter>
      <div className="shop8-section-head">
        <h2 className="font-display">TICKETS</h2>
        <p>Feed the vaults · swipe →</p>
      </div>
      <div className="shop8-rail">{tickets.map(packCard)}</div>
    </section>

    {/* ===== BOOSTS shelf ===== */}
    <section className="shop8-section" data-flint-enter>
      <div className="shop8-section-head">
        <h2 className="font-display">BOOSTS</h2>
        <p>2× mining · cap unchanged</p>
      </div>
      <div className="shop8-rail">{boosts.map(packCard)}</div>
    </section>

    {/* ===== BOX BUNDLES shelf ===== */}
    <section className="shop8-section" data-flint-enter>
      <div className="shop8-section-head">
        <h2 className="font-display">BOX BUNDLES</h2>
        <p>Paid opens, ready to crack</p>
      </div>
      <article className="shop8-wide">
        <div className="shop8-wide-art">
          <img src={shopGoldBundle} alt="Gold Box bundle — three gold gift boxes" />
        </div>
        <div className="shop8-wide-body">
          <p className="flex items-center justify-between gap-2 text-[10px] font-bold tracking-[0.2em] text-muted-foreground"><span>BUNDLE</span><span className="shop8-save">SAVE 0.05 TON</span></p>
          <h3 className="font-display mt-1">Gold Box ×3</h3>
          <p className="shop8-value">3 paid Gold box opens</p>
          <p className="shop8-detail">Three cracks at up to 200 FLNT or 2 GRAM each. Opens land on your Luck page, ready to open.</p>
          <div className="shop8-card-foot">
            <span className="shop8-price-sm font-display">{goldBundle.ton}<small>TON</small></span>
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground"><BadgeCheck className="size-3" />Verified</span>
          </div>
          <div className="mt-3">{buyButton('gold-bundle', false)}</div>
        </div>
      </article>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Single boxes — Wooden to Mythic, tickets or TON — live on the <a className="font-bold text-primary underline" href="/games">Luck page</a>.</p>
    </section>

    {/* ===== HOW IT WORKS ===== */}
    <section className="shop8-steps" data-flint-enter>
      <div className="shop8-step"><Wallet /><b>1 · Pay with TON</b><span>Send the exact amount to the store wallet.</span></div>
      <div className="shop8-step"><ShieldCheck /><b>2 · Payment checked</b><span>We confirm your payment before anything is delivered.</span></div>
      <div className="shop8-step"><Gift /><b>3 · Delivered</b><span>Tickets, boosts and box opens land in your account.</span></div>
    </section>
    <p className="mb-6 mt-4 text-xs leading-relaxed text-muted-foreground">Digital items · delivered after verified payment. Network fees may apply. Rewards and withdrawals are not guaranteed.</p>

    <section className="mt-8" data-flint-enter>
      <div className="mb-3 flex items-center justify-between"><h2 className="font-display text-2xl">YOUR PURCHASES</h2>{initData && <Button variant="ghost" size="icon" aria-label="Refresh purchases" disabled={orders.isFetching} onClick={() => orders.refetch()}><RotateCw className={orders.isFetching ? 'animate-spin' : ''} /></Button>}</div>
      {!initData ? <p className="text-sm text-muted-foreground">Telegram account not connected.</p> : orders.isPending ? <p role="status" className="text-sm text-muted-foreground">Loading purchases…</p> : orders.isError ? <p role="alert" className="text-sm text-destructive">Could not load purchases.</p> : !orders.data?.length ? <p className="text-sm text-muted-foreground">No purchases yet.</p> : (
        <div className="flint-card flint-receipt">
          {orders.data.map(order => <div key={order.id} className="flint-receipt-row">
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{SHOP_PRODUCTS.find(p => p.id === order.product)?.name ?? LUCK_PRODUCTS.find(p => p.id === order.product)?.name ?? 'Purchase'}</p><p className="mt-0.5 text-xs text-muted-foreground">{order.ton_nano / 1e9} TON</p><p className={`mt-1 flex items-center gap-1 text-xs ${order.status === 'paid' ? 'text-success' : 'text-muted-foreground'}`}>{order.status === 'paid' ? <BadgeCheck className="size-3" /> : <Hourglass className="size-3" />}{order.status === 'paid' ? 'Delivered' : order.status === 'pending' ? 'Waiting for payment check' : order.status}</p></div>
            {order.status === 'pending' && <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => check(order.id, 1, order.product)}><RotateCw className={busy === order.id ? 'animate-spin' : ''} />Check</Button>}
          </div>)}
        </div>
      )}
    </section>
  </FlintShell>;
}
