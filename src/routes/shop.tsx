import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useTonConnectUI, useTonAddress } from '@tonconnect/ui-react';
import { useState } from 'react';
import { ArrowRight, BadgeCheck, Bolt, Hourglass, KeyRound, LoaderCircle, RotateCw, TicketCheck } from 'lucide-react';
import { toast } from 'sonner';
import { FlintShell } from '@/components/flint/FlintShell';
import { Chip, FlintKicker } from '@/components/flint/primitives';
import { Button } from '@/components/ui/button';
import { useMining } from '@/hooks/use-mining';
import { getWebApp } from '@/lib/telegram';
import { createShopOrder, verifyShopOrder, verifyLuckOrderFn, readShopOrders, grantShopTicketsFn } from '@/lib/shop.functions';
import { SHOP_PRODUCTS, LUCK_PRODUCTS, isLuckProduct, type ProductId } from '@/lib/shop';
import shopMystery from '@/assets/shop/shop-mystery.webp';
import shopTickets from '@/assets/shop/shop-tickets.webp';
import shopBoost from '@/assets/shop/shop-boost.webp';
import ticketArt from '@/assets/ticket.webp';

/** Bundled product art — square 1:1, tiger cast, red-poster style. */
const media = {
  box: { img: shopMystery, tag: 'MYSTERY / 01', benefit: '5–20 tickets', detail: '5 tickets: 70% · 10 tickets: 25% · 20 tickets: 5%. No cash prizes.' },
  tickets: { img: shopTickets, tag: 'TICKETS / 02', benefit: '5 tickets', detail: 'Straight into your ticket wallet. Open boxes right away.' },
  boost: { img: shopBoost, tag: 'MINING / 03', benefit: '2× mining · 24 hours', detail: '2× base mining for 24 hours · daily cap unchanged.' },
};
export const Route = createFileRoute('/shop')({
  head: () => ({ meta: [
    { title: 'TON store — Ducky' }, { name: 'description', content: 'Mystery ticket packs, ticket packs and 24-hour mining boosts, purchased with TON.' },
    { property: 'og:title', content: 'TON store — Ducky' },
    { property: 'og:description', content: 'Browse Ducky ticket packs and mining boosts. Delivery follows verified TON payment.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: ShopPage,
});

function ShopPage() {
  const { state, now } = useMining(), client = useQueryClient();
  const create = useServerFn(createShopOrder), verify = useServerFn(verifyShopOrder), verifyLuck = useServerFn(verifyLuckOrderFn), read = useServerFn(readShopOrders), grantTickets = useServerFn(grantShopTicketsFn);
  const [ton] = useTonConnectUI(), address = useTonAddress(), [busy, setBusy] = useState<string | null>(null);
  const initData = now > 0 ? getWebApp()?.initData ?? '' : '';
  const boosted = now > 0 && (state.boostUntil ?? 0) > now;
  const boostHours = Math.ceil(Math.max(0, (state.boostUntil ?? 0) - now) / 3600000);
  const orders = useQuery({ queryKey: ['utya-shop-orders'], queryFn: () => read({ data: { initData } }), enabled: !!initData, retry: false });
  const check = async (id: string) => {
    setBusy(id);
    try {
      const order = orders.data?.find((o) => o.id === id);
      // Luck orders (TON boxes / spins) use their own verify path — the frozen
      // shop RPC only understands attempts/hours and must never see them.
      const result = order && isLuckProduct(order.product)
        ? await verifyLuck({ data: { initData, orderId: id } })
        : await verify({ data: { initData, orderId: id } });
      if (result.paid) {
        // Ticket orders need one extra step: the on-chain RPC still grants
        // legacy attempts, so convert them into state.tickets server-side.
        if (order && (order.product === 'box' || order.product === 'tickets')) {
          try {
            const granted = await grantTickets({ data: { initData, orderId: id } });
            if (granted.granted > 0) toast.success(`+${granted.granted} tickets added to your balance.`);
          } catch { /* already granted — the purchase itself is confirmed */ }
        }
        toast.success('Purchase confirmed. Your upgrade is ready.');
      } else {
        toast.info('Waiting for blockchain confirmation. Check again shortly.');
      }
      await Promise.all([orders.refetch(), client.invalidateQueries({ queryKey: ['lumi-mining'] })]);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Purchase not completed'); }
    finally { setBusy(null); }
  };
  const buy = async (product: ProductId) => {
    setBusy(product);
    try {
      if (!address) { await ton.openModal(); return; }
      if (!initData) { toast.info('Open UTYA from Telegram to associate your purchase with your account.'); return; }
      const order = await create({ data: { initData, product } });
      await orders.refetch();
      await ton.sendTransaction(order.transaction);
      toast.info('Transfer submitted. Your upgrade unlocks after blockchain confirmation.');
      await check(order.id);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Purchase not completed'); }
    finally { setBusy(null); }
  };

  const featured = SHOP_PRODUCTS.find((p) => p.id === 'box')!;
  const rest = SHOP_PRODUCTS.filter((p) => p.id !== 'box');

  const buyButton = (product: ProductId, active: boolean) => (
    <Button disabled={busy !== null || active} onClick={() => buy(product)} className="flint-big-button flint-big-button-red h-12 text-base">
      {busy === product ? <LoaderCircle className="animate-spin" /> : active ? <BadgeCheck /> : <KeyRound />}
      {busy === product ? 'Waiting…' : active ? 'Boost active' : !address ? 'Connect wallet' : 'Buy now'}
      {!active && busy !== product && <ArrowRight className="ml-auto" />}
    </Button>
  );

  return <FlintShell>
    {/* ===== HERO v7 — poster stage with the mystery stack ===== */}
    <section className="flint-poster shop7-hero" data-flint-enter>
      <div className="shop7-hero-top">
        <div>
          <FlintKicker>DUCKY / TON STORE</FlintKicker>
          <h1 className="mt-2 font-display text-4xl">STOCK UP.<br />WIN BIG.</h1>
          <p className="mt-2 max-w-xs text-sm opacity-85">Ticket packs, mystery packs and mining boosts — paid with TON, delivered after verified payment.</p>
        </div>
        <img src={ticketArt} alt="Ticket" className="shop7-hero-ticket" />
      </div>
      <div className="shop7-hero-art">
        <img src={shopMystery} alt="Mystery pack — stack of gift boxes with the tiger" className="flint-float" />
        <span className="shop7-hero-stamp">BEST SELLER</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Chip><TicketCheck className="size-3 text-accent" />{state.tickets ?? 0} tickets</Chip>
        <Chip tone={boosted ? 'green' : 'plain'}><Bolt className="size-3" />{boosted ? `2× boost · ${boostHours}h left` : 'Boost not active'}</Chip>
        {address && <Chip><KeyRound className="size-3" />{address.slice(0, 5)}…{address.slice(-5)}</Chip>}
      </div>
    </section>

    {/* ===== FEATURED — mystery pack, full width ===== */}
    <article className="shop7-featured" data-flint-enter>
      <div className="shop7-featured-art"><img src={media.box.img} alt="Mystery pack" /></div>
      <div className="shop7-featured-body">
        <p className="flex items-center justify-between text-[10px] font-bold tracking-[0.2em] text-muted-foreground"><span>{media.box.tag}</span><span className="shop7-stamp">BEST SELLER</span></p>
        <h2 className="font-display mt-1 text-3xl">{featured.name}</h2>
        <p className="mt-1 text-sm font-bold text-accent">{media.box.benefit}</p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{featured.detail}</p>
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{media.box.detail}</p>
        <div className="mb-4 mt-auto flex items-baseline justify-between gap-2 pt-5">
          <span className="shop7-price">{featured.ton}<span className="ml-1 font-sans text-xs font-bold text-muted-foreground">TON</span></span>
          <span className="flex items-center gap-1 text-[10px] text-muted-foreground"><BadgeCheck className="size-3" />Verified delivery</span>
        </div>
        {buyButton(featured.id, false)}
      </div>
    </article>

    {/* ===== THE REST — 2-column pack grid ===== */}
    <div className="shop7-grid" data-flint-enter>
      {rest.map((product) => {
        const item = media[product.id];
        const active = product.id === 'boost' && boosted;
        return (
          <article key={product.id} className={`shop7-pack ${product.id === 'boost' ? 'shop7-pack-dark' : ''}`}>
            <div className="shop7-pack-art">
              <img src={item.img} alt={product.name} />
              {active && <span className="shop7-stamp shop7-stamp-on"><Bolt className="size-3" />ACTIVE · {boostHours}h</span>}
            </div>
            <div className="shop7-pack-body">
              <p className="text-[10px] font-bold tracking-[0.2em] text-muted-foreground">{item.tag}</p>
              <h2 className="font-display mt-1 text-2xl">{product.name}</h2>
              <p className="mt-0.5 text-sm font-bold text-accent">{item.benefit}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{item.detail}</p>
              <div className="mb-3 mt-auto flex items-baseline justify-between gap-2 pt-4">
                <span className="shop7-price-sm">{product.ton}<span className="ml-1 font-sans text-[11px] font-bold text-muted-foreground">TON</span></span>
                <span className="flex items-center gap-1 text-[10px] text-muted-foreground"><BadgeCheck className="size-3" />Verified</span>
              </div>
              {buyButton(product.id, active)}
            </div>
          </article>
        );
      })}
    </div>
    <p className="mb-6 mt-4 text-xs leading-relaxed text-muted-foreground">Digital items · delivered after verified payment. Network fees may apply. Rewards and withdrawals are not guaranteed.</p>

    <section className="mt-8" data-flint-enter>
      <div className="mb-3 flex items-center justify-between"><h2 className="font-display text-2xl">YOUR PURCHASES</h2>{initData && <Button variant="ghost" size="icon" aria-label="Refresh purchases" disabled={orders.isFetching} onClick={() => orders.refetch()}><RotateCw className={orders.isFetching ? 'animate-spin' : ''} /></Button>}</div>
      {!initData ? <p className="text-sm text-muted-foreground">Telegram account not connected.</p> : orders.isPending ? <p role="status" className="text-sm text-muted-foreground">Loading purchases…</p> : orders.isError ? <p role="alert" className="text-sm text-destructive">Could not load purchases.</p> : !orders.data?.length ? <p className="text-sm text-muted-foreground">No purchases yet.</p> : (
        <div className="flint-card flint-receipt">
          {orders.data.map(order => <div key={order.id} className="flint-receipt-row">
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{SHOP_PRODUCTS.find(p => p.id === order.product)?.name ?? LUCK_PRODUCTS.find(p => p.id === order.product)?.name ?? 'Purchase'}</p><p className="mt-0.5 text-xs text-muted-foreground">{order.ton_nano / 1e9} TON</p><p className={`mt-1 flex items-center gap-1 text-xs ${order.status === 'paid' ? 'text-success' : 'text-muted-foreground'}`}>{order.status === 'paid' ? <BadgeCheck className="size-3" /> : <Hourglass className="size-3" />}{order.status === 'paid' ? 'Delivered' : order.status === 'pending' ? 'Awaiting payment confirmation' : order.status}</p></div>
            {order.status === 'pending' && <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => check(order.id)}><RotateCw className={busy === order.id ? 'animate-spin' : ''} />Check</Button>}
          </div>)}
        </div>
      )}
    </section>
  </FlintShell>;
}
