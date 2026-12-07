import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useTonConnectUI, useTonAddress } from '@tonconnect/ui-react';
import { useState } from 'react';
import { Gift, Ticket, Zap, RefreshCw, Wallet, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { AppScreen } from '@/components/gram/AppScreen';
import { UserHeader } from '@/components/gram/UserHeader';
import { Button } from '@/components/ui/button';
import { useMining } from '@/hooks/use-mining';
import { getWebApp } from '@/lib/telegram';
import { createShopOrder, verifyShopOrder, readShopOrders } from '@/lib/shop.functions';
import { SHOP_PRODUCTS, type ProductId } from '@/lib/shop';
import art from '@/assets/arcade/drop-rush.png.asset.json';
export const Route=createFileRoute('/shop')({head:()=>({meta:[{title:'Boost shop — UTYA Miner'},{name:'description',content:'Extra game attempts, mystery packs and timed mining upgrades with TON.'},{property:'og:title',content:'Boost shop — UTYA Miner'},{property:'og:description',content:'Browse UTYA game attempts and timed mining upgrades.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),component:ShopPage});
function ShopPage() {
  const {state,now}=useMining(), client=useQueryClient();
  const create=useServerFn(createShopOrder), verify=useServerFn(verifyShopOrder), read=useServerFn(readShopOrders);
  const [ton]=useTonConnectUI(), address=useTonAddress(), [busy,setBusy]=useState<string|null>(null);
  const initData=now>0 ? getWebApp()?.initData ?? '' : '';
  const orders=useQuery({queryKey:['utya-shop-orders'],queryFn:()=>read({data:{initData}}),enabled:!!initData,retry:false});
  const check=async(id:string)=>{setBusy(id);try{const result=await verify({data:{initData,orderId:id}});toast[result.paid?'success':'info'](result.paid?'Purchase confirmed. Your upgrade is ready.':'Waiting for blockchain confirmation. Check again shortly.');await Promise.all([orders.refetch(),client.invalidateQueries({queryKey:['lumi-mining']})]);}catch(e){toast.error(e instanceof Error?e.message:'Could not confirm purchase');}finally{setBusy(null);}};
  const buy=async(product:ProductId)=>{
    if(!initData){toast.info('Open UTYA from Telegram to associate your purchase with your account.');return;}
    if(!address){await ton.openModal();return;}
    setBusy(product);
    try{const order=await create({data:{initData,product}});await orders.refetch();await ton.sendTransaction(order.transaction);toast.info('Transfer submitted. Your upgrade unlocks after blockchain confirmation.');await check(order.id);}catch(e){toast.error(e instanceof Error?e.message:'Purchase not completed');}finally{setBusy(null);}
  };
  const icons={box:Gift,attempts:Ticket,boost:Zap};
  return <AppScreen><UserHeader balance={state.coins}/><header className="mb-6 flex items-center justify-between"><div><p className="mb-1 text-xs font-semibold text-primary">UTYA / SHOP</p><h1 className="text-3xl font-bold">Power up.</h1></div><ShoppingBag className="size-8 text-primary"/></header>
    <div className="relative mb-6 overflow-hidden border-b border-border pb-6"><img src={art.url} alt="Mint crystals and silver coins" className="float-right ml-4 aspect-square w-28 rounded-lg object-cover"/><h2 className="text-xl font-bold">A little extra play.</h2><p className="mt-2 text-sm text-muted-foreground">{state.extraAttempts ?? 0} extra attempts</p><p className="mt-1 text-sm text-primary">{(state.boostUntil ?? 0)>now ? '2× mining boost active' : 'No active boost'}</p></div>
    <div className="space-y-3">{SHOP_PRODUCTS.map(product=>{const Icon=icons[product.id];return <article key={product.id} className="stone-surface p-4"><div className="flex gap-3"><span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="size-6"/></span><div className="min-w-0 flex-1"><h2 className="font-bold">{product.name}</h2><p className="mt-1 text-xs text-muted-foreground">{product.detail}</p></div><span className="shrink-0 font-bold text-primary">{product.ton} TON</span></div>{product.id==='box' && <p className="mt-3 text-xs text-muted-foreground">5 plays: 70% · 10 plays: 25% · 20 plays: 5%. No cash prizes.</p>}<Button disabled={busy!==null || (product.id==='boost' && (state.boostUntil ?? 0)>now)} onClick={()=>buy(product.id)} className="mt-4 w-full" variant="secondary"><Wallet/>{busy===product.id?'Waiting…':!address?'Connect wallet':product.id==='boost' && (state.boostUntil ?? 0)>now?'Boost active':`Buy · ${product.ton} TON`}</Button></article>})}</div>
    <p className="mt-4 text-xs text-muted-foreground">Network fees may apply. Purchases unlock only after confirmed payment. Rewards and withdrawals are not guaranteed.</p>
    <section className="mt-8"><h2 className="mb-3 text-lg font-bold">Purchase history</h2>{orders.isError && <p role="alert" className="text-sm text-destructive">Could not load purchases.</p>}{!orders.data?.length && <p className="text-sm text-muted-foreground">No purchases yet.</p>}{orders.data?.map(order=><div key={order.id} className="flex items-center justify-between gap-3 border-b border-border py-3"><div><p className="text-sm font-semibold">{SHOP_PRODUCTS.find(p=>p.id===order.product)?.name}</p><p className="text-xs text-muted-foreground">{order.ton_nano/1e9} TON · {order.status}</p>{order.status==='paid' && <p className="text-xs text-primary">Upgrade delivered</p>}</div>{order.status==='pending' && <Button variant="ghost" size="icon" aria-label="Check payment" disabled={busy!==null} onClick={()=>check(order.id)}><RefreshCw className={busy===order.id?'animate-spin':''}/></Button>}</div>)}</section>
  </AppScreen>;
}