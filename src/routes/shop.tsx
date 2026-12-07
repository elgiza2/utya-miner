import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useTonConnectUI, useTonAddress } from '@tonconnect/ui-react';
import { useState } from 'react';
import { ArrowRight, BadgeCheck, Bolt, Hourglass, KeyRound, LoaderCircle, Package, RotateCw, TicketCheck } from 'lucide-react';
import { toast } from 'sonner';
import { FlintShell } from '@/components/flint/FlintShell';
import { Chip, FlintKicker } from '@/components/flint/primitives';
import { Button } from '@/components/ui/button';
import { useMining } from '@/hooks/use-mining';
import { getWebApp } from '@/lib/telegram';
import { createShopOrder, verifyShopOrder, verifyLuckOrderFn, readShopOrders, grantShopTicketsFn } from '@/lib/shop.functions';
import { SHOP_PRODUCTS, LUCK_PRODUCTS, isLuckProduct, type ProductId } from '@/lib/shop';
import { FLINT_CHARACTERS } from '@/lib/flint-characters';
import boxArt from '@/assets/boxes/box-gold.webp';
import ticketArt from '@/assets/ticket.webp';

/** Bundled product art — the old Lovable-hosted video/poster pointers 404 everywhere. */
const media = {
  box: { img: boxArt, tag: 'SURPRISE / 01', benefit: '5–20 tickets', Icon: Package },
  tickets: { img: ticketArt, tag: 'TICKETS / 02', benefit: '5 tickets', Icon: TicketCheck },
  boost: { img: FLINT_CHARACTERS.fox.url, tag: 'MINING / 03', benefit: '2× mining · 24 hours', Icon: Bolt },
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
  return <FlintShell>
    <header className="mb-5" data-flint-enter>
      <FlintKicker className="text-primary">DUCKY / TON STORE</FlintKicker>
      <h1 className="mt-2 font-display text-4xl">SMALL PRICE.<br />MORE LUCK.</h1>
      <div className="mt-3 flex flex-wrap gap-2">
        <Chip><TicketCheck className="size-3 text-accent" />{state.tickets ?? 0} tickets</Chip>
        <Chip tone={boosted ? 'green' : 'plain'}><Bolt className="size-3" />{boosted ? `2× boost · ${boostHours}h left` : 'Boost not active'}</Chip>
        {address && <Chip><KeyRound className="size-3" />{address.slice(0, 5)}…{address.slice(-5)}</Chip>}
      </div>
    </header>

    {/* One product per swipe card, TON price as giant type. */}
    <div className="flint-strip" data-flint-enter>
      {SHOP_PRODUCTS.map(product => {
        const item = media[product.id], Icon = item.Icon;
        const active = product.id === 'boost' && boosted;
        return <article key={product.id} className="flint-product">
          <div className="flint-product-media"><img src={item.img} alt={product.name} className="shop-media" /></div>
          <div className="flex flex-1 flex-col p-5">
            <p className="mb-2 flex items-center justify-between text-[10px] font-bold tracking-[0.2em] text-muted-foreground"><span>{item.tag}</span><Icon className="size-4 text-accent" /></p>
            <h2 className="font-display text-2xl">{product.name}</h2>
            <p className="mt-1 text-sm font-bold text-accent">{item.benefit}</p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{product.detail}</p>
            {product.id === 'box' && <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">5 tickets: 70% · 10 tickets: 25% · 20 tickets: 5%. No cash prizes.</p>}
            <div className="mb-4 mt-auto flex items-baseline justify-between gap-2 pt-5">
              <span className="flint-product-price">{product.ton}<span className="ml-1 font-sans text-xs font-bold text-muted-foreground">TON</span></span>
              <span className="flex items-center gap-1 text-[10px] text-muted-foreground"><BadgeCheck className="size-3" />Verified delivery</span>
            </div>
            <Button disabled={busy !== null || active} onClick={() => buy(product.id)} className="flint-big-button flint-big-button-red h-12 text-base">{busy === product.id ? <LoaderCircle className="animate-spin" /> : active ? <BadgeCheck /> : <KeyRound />}{busy === product.id ? 'Waiting…' : active ? 'Boost active' : !address ? 'Connect wallet' : 'Buy now'}{!active && busy !== product.id && <ArrowRight className="ml-auto" />}</Button>
          </div>
        </article>;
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
