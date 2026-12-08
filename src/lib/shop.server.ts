import { Address, beginCell } from '@ton/core';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { PAYMENT_ADDRESS } from './payments';
import { LUCK_PRODUCTS, SHOP_PRODUCTS, boxAttempts, isBoostProduct, isCustomProduct, isLuckProduct, luckProductBox, luckProductBoxCount, productTicketCount, type LuckProductId, type ProductId } from './shop';
import { matchChargeOnChain } from './ton-payment';
import { WITHDRAWAL_FEE, SERVERS, recordServerPurchase } from './mining';
import { readPlayer } from './lumi-identity.server';
function orderTransaction(order: {id:string;ton_nano:number}) {
  const comment = `utya-shop:${order.id}`;
  return { id:order.id, transaction:{validUntil:Math.floor(Date.now()/1000)+600,messages:[{address:PAYMENT_ADDRESS,amount:String(order.ton_nano),payload:beginCell().storeUint(0,32).storeStringTail(comment).endCell().toBoc().toString('base64')}]}};
}
/**
 * Find the matching TON payment for an order: TonCenter first, TonAPI fallback. Null = not paid yet.
 * The comment (`utya-shop:<orderId>`) is tried first; when the buyer's
 * wallet is known, a comment-less transfer from that wallet with the exact
 * amount inside the order window also counts — comment payloads do not
 * always reach the chain. Charges already spent by another paid order of
 * this player are excluded, so one transfer can never pay for two orders.
 */
async function matchCharge(order: {id:string;ton_nano:number;created_at:string}, playerId: number, sender?: string) {
  const destination=Address.parse(PAYMENT_ADDRESS).toRawString();
  const after=Math.floor(new Date(order.created_at).getTime()/1000)-30;
  const { data: paid, error: paidError } = await supabaseAdmin.from('lumi_shop_orders').select('charge_id').eq('player_id',playerId).eq('status','paid');
  if (paidError) throw new Error('Could not check previous purchases');
  const excludeChargeIds = (paid ?? []).map((row) => row.charge_id).filter((c): c is string => typeof c === 'string' && c.length > 0);
  return matchChargeOnChain({destination, nano: order.ton_nano, comment: `utya-shop:${order.id}`, after, sender, excludeChargeIds});
}
/** True when another paid order of this player already spent this charge — guards the concurrent-verify race. */
async function chargeAlreadySpent(playerId: number, orderId: string, charge: string) {
  const { data, error } = await supabaseAdmin.from('lumi_shop_orders').select('id').eq('player_id',playerId).eq('status','paid').eq('charge_id',charge).neq('id',orderId).limit(1);
  if (error) throw new Error('Could not check previous purchases');
  return (data ?? []).length > 0;
}

/**
 * Verify a direct (non-order) payment: the wallet fee and NFT purchases.
 * Matches by exact comment first; when `sender` is given, a comment-less
 * transfer from that wallet also counts (legacy payments sent before the
 * comment payload existed). Returns the charge id or null. Throws only when
 * both confirmation providers are unusable.
 */
export async function verifyDirectPayment(opts: {
  nano: number;
  comment: string;
  sender?: string | undefined;
  windowSeconds?: number;
}): Promise<string | null> {
  const after = Math.floor(Date.now() / 1000) - (opts.windowSeconds ?? 900);
  return matchChargeOnChain({
    destination: Address.parse(PAYMENT_ADDRESS).toRawString(),
    nano: opts.nano,
    comment: opts.comment,
    after,
    sender: opts.sender,
  });
}
export async function createOrder(playerId: number, product: ProductId | LuckProductId) {
  const item = SHOP_PRODUCTS.find(p => p.id === product) ?? LUCK_PRODUCTS.find(p => p.id === product);
  if (!item) throw new Error('Unknown product');
  const {state}=await readPlayer(playerId);
  // Any product that grants a boost (incl. the starter bundle) is blocked
  // while a boost is active — buying another would waste the boost hours.
  if(isBoostProduct(product) && (state.boostUntil ?? 0)>Date.now()) throw new Error('Your boost is already active. Wait until it expires before buying another.');
  const {data:pending,error:pendingError}=await supabaseAdmin.from('lumi_shop_orders').select('id,ton_nano').eq('player_id',playerId).eq('product',product).eq('status','pending').order('created_at',{ascending:false}).limit(1).maybeSingle();
  if(pendingError) { console.error('createOrder: pending lookup failed', { playerId, product, code: pendingError.code, message: pendingError.message }); throw new Error('Could not check pending purchases'); }
  if(pending) return orderTransaction(pending);
  const random = (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / 4294967296;
  // Reward JSON shape is frozen: lumi_deliver_ton_shop grants extraAttempts from
  // reward.attempts, and hardcodes a 24h boost when product is exactly 'boost'.
  // Ticket products keep { attempts: N } here; the tickets are converted into
  // state.tickets by grantShopTickets after payment is confirmed. Luck products
  // (TON boxes / spins) NEVER go through that RPC — their reward is
  // { box, count? } / { spin } and verifyLuckOrder credits it directly.
  // Custom products (12h/48h boosts, starter bundle) NEVER go through it
  // either — the RPC would read a 12h/48h boost as attempts, or drop the
  // starter's boost/box parts; verifyCustomOrder grants them into state.
  const reward = isLuckProduct(product)
    ? product === 'spin'
      ? { spin: 1 }
      : { box: luckProductBox(product), count: luckProductBoxCount(product) }
    : isCustomProduct(product)
      ? product === 'boost-12h'
        ? { hours: 12 }
        : product === 'boost-48h'
          ? { hours: 48 }
          : { attempts: 10, hours: 12, box: 'silver', count: 1 }
      : product === 'boost' ? { hours:24 } : { attempts:product === 'box' ? boxAttempts(random) : productTicketCount(product) };
  const { data: order, error } = await supabaseAdmin.from('lumi_shop_orders').insert({player_id:playerId,product,ton_nano:Math.round(item.ton * 1e9),reward}).select('id,ton_nano').single();
  // Log the underlying DB error: the user-facing toast stays generic, but a
  // failed insert is otherwise invisible — server functions log nothing and
  // Vercel shows no error group. A CHECK violation here (e.g. a product the
  // table's allowlist does not know) is exactly what this log is for.
  if (error || !order) { console.error('createOrder: insert failed', { playerId, product, ton_nano: Math.round(item.ton * 1e9), code: error?.code, message: error?.message, details: error?.details }); throw new Error('Could not create purchase'); }
  return orderTransaction(order);
}
export async function verifyOrder(playerId:number, orderId:string, sender?: string) {
  const { data:order,error }=await supabaseAdmin.from('lumi_shop_orders').select('*').eq('id',orderId).eq('player_id',playerId).single();
  if(error || !order) throw new Error('Purchase not found');
  if(isLuckProduct(order.product as string) || isCustomProduct(order.product as string)) throw new Error('This purchase uses a different confirmation path. Please check it from the shop again.');
  if(order.status==='paid') return { paid:true,reward:order.reward };
  if(order.status!=='pending') throw new Error('Purchase is not pending');
  const charge=await matchCharge(order, playerId, sender);
  if(!charge) return {paid:false,reward:null};
  if(await chargeAlreadySpent(playerId, order.id, charge)) return {paid:false,reward:null};
  const {data:saved,error:saveError}=await supabaseAdmin.rpc('lumi_deliver_ton_shop',{p_order:order.id,p_player:playerId,p_nano:order.ton_nano,p_charge:charge});
  if(saveError || !saved) throw new Error('Could not confirm purchase. Try again; you will not be charged again.');
  return {paid:true,reward:order.reward};
}
/**
 * Verify a custom-product order (12h/48h boost, starter bundle) and grant it.
 * This path does NOT call lumi_deliver_ton_shop: that RPC hardcodes a 24h
 * boost and only understands attempts, so it would corrupt the reward.
 * The order is marked paid directly and the reward is granted into state
 * idempotently (one grant per order id).
 */
export async function verifyCustomOrder(playerId:number, orderId:string, sender?: string) {
  const { data:order,error }=await supabaseAdmin.from('lumi_shop_orders').select('*').eq('id',orderId).eq('player_id',playerId).single();
  if(error || !order) throw new Error('Purchase not found');
  if(!isCustomProduct(order.product as string)) throw new Error('Not a custom purchase');
  if(order.status==='paid') {
    await grantCustomReward(playerId, order.id, order.reward as { attempts?: number; hours?: number; box?: string; count?: number });
    return { paid:true,reward:order.reward };
  }
  if(order.status!=='pending') throw new Error('Purchase is not pending');
  const charge=await matchCharge(order, playerId, sender);
  if(!charge) return {paid:false,reward:null};
  if(await chargeAlreadySpent(playerId, order.id, charge)) return {paid:false,reward:null};
  const { error:markError }=await supabaseAdmin.from('lumi_shop_orders').update({status:'paid',charge_id:charge}).eq('id',order.id).eq('status','pending');
  if(markError) throw new Error('Could not confirm purchase. Try again; you will not be charged again.');
  await grantCustomReward(playerId, order.id, order.reward as { attempts?: number; hours?: number; box?: string; count?: number });
  return {paid:true,reward:order.reward};
}
/**
 * Grant a custom-product reward into state: tickets (attempts), boost hours
 * and/or paid box opens, in a single save. Idempotent per order id via
 * shopTicketsGranted. A boost is only granted when none is active — the
 * order itself is refused while a boost runs, so a stale grant never
 * overwrites a live boost.
 */
export async function grantCustomReward(
  playerId:number,
  orderId:string,
  reward: { attempts?: number; hours?: number; box?: string; count?: number },
) {
  const { grantPaidBox } = await import('./mining');
  for(let attempt=0; attempt<4; attempt++) {
    const {state,version}=await readPlayer(playerId);
    if(state.shopTicketsGranted.includes(orderId)) return {state,granted:0};
    let next={...state,shopTicketsGranted:[...state.shopTicketsGranted,orderId]};
    let granted=false;
    if(typeof reward.attempts === 'number' && reward.attempts > 0) {
      next={...next,tickets:next.tickets+reward.attempts};
      granted=true;
    }
    if(typeof reward.hours === 'number' && reward.hours > 0) {
      if((next.boostUntil ?? 0) > Date.now()) throw new Error('Your boost is already active. Wait until it expires before buying another.');
      next={...next,boostUntil:Date.now()+reward.hours*3600000};
      granted=true;
    }
    if(typeof reward.box === 'string' && reward.box) {
      const count = typeof reward.count === 'number' && reward.count > 0 ? Math.floor(reward.count) : 1;
      // paidBoxes is typed diamond|mythic in mining.ts; the record holds any
      // tier key at runtime (same cast the luck-box open path already uses).
      for(let i=0;i<count;i++) next=grantPaidBox(next, reward.box as 'diamond' | 'mythic');
      granted=true;
    }
    if(!granted) throw new Error('This purchase does not grant a reward');
    const {data:saved,error:saveError}=await supabaseAdmin.rpc('lumi_save_state',{p_id:playerId,p_version:version,p_state:JSON.parse(JSON.stringify(next))});
    if(saveError) throw new Error('Could not save your purchase.');
    if(saved) return {state:next,granted:1};
  }
  throw new Error('Balance changed. Please try again.');
}
/**
 * Verify a luck-product order (TON box / spin) and credit it. This path does
 * NOT call lumi_deliver_ton_shop: that RPC only understands attempts/hours
 * and would corrupt the reward. The order is marked paid directly and the
 * credit is granted into state idempotently (one grant per order id).
 */
export async function verifyLuckOrder(playerId:number, orderId:string, sender?: string) {
  const { data:order,error }=await supabaseAdmin.from('lumi_shop_orders').select('*').eq('id',orderId).eq('player_id',playerId).single();
  if(error || !order) throw new Error('Purchase not found');
  if(!isLuckProduct(order.product as string)) throw new Error('Not a luck purchase');
  if(order.status==='paid') {
    const { grantLuckCredit } = await import('./luckbox.server');
    await grantLuckCredit(playerId, order.id, order.reward as { box?: string; spin?: number; count?: number });
    return { paid:true,reward:order.reward };
  }
  if(order.status!=='pending') throw new Error('Purchase is not pending');
  const charge=await matchCharge(order, playerId, sender);
  if(!charge) return {paid:false,reward:null};
  if(await chargeAlreadySpent(playerId, order.id, charge)) return {paid:false,reward:null};
  const { error:markError }=await supabaseAdmin.from('lumi_shop_orders').update({status:'paid',charge_id:charge}).eq('id',order.id).eq('status','pending');
  if(markError) throw new Error('Could not confirm purchase. Try again; you will not be charged again.');
  const { grantLuckCredit } = await import('./luckbox.server');
  await grantLuckCredit(playerId, order.id, order.reward as { box?: string; spin?: number; count?: number });
  return {paid:true,reward:order.reward};
}
/**
 * Confirm the 0.5 TON wallet verification fee for a player: match the
 * `utya-fee:<playerId>` transfer (or, for a legacy comment-less payment, a
 * 0.5 TON transfer from the player's own wallet) and set feePaid in state.
 * Idempotent: an already-paid fee returns paid without touching state.
 * A provider outage surfaces as an error — the fee stays pending and the
 * Check button retries it later; the player is never charged twice.
 */
export async function confirmFeePayment(playerId: number, sender?: string) {
  const { state } = await readPlayer(playerId);
  if (state.feePaid) return { paid: true, charge: null as string | null };
  const charge = await verifyDirectPayment({
    nano: Math.round(WITHDRAWAL_FEE * 1e9),
    comment: `utya-fee:${playerId}`,
    sender,
  });
  if (!charge) return { paid: false, charge: null };
  for (let attempt = 0; attempt < 4; attempt++) {
    const { state: current, version } = await readPlayer(playerId);
    if (current.feePaid) return { paid: true, charge };
    const next = { ...current, feePaid: true };
    const { data: saved, error } = await supabaseAdmin.rpc('lumi_save_state', { p_id: playerId, p_version: version, p_state: JSON.parse(JSON.stringify(next)) });
    if (error) throw new Error('Could not save your payment.');
    if (saved) return { paid: true, charge };
  }
  throw new Error('Balance changed. Please try again.');
}

/**
 * Confirm an NFT (server) purchase: match the `utya-nft:<playerId>:<serverId>`
 * transfer (or a legacy comment-less transfer from the player's wallet) and
 * record the server in state, which unlocks its mining boost and the owned
 * badge. This grants the in-app benefit only — on-chain NFT delivery is a
 * separate feature and is not claimed here.
 */
export async function confirmNftPayment(playerId: number, serverId: string, sender?: string) {
  const server = SERVERS.find((s) => s.id === serverId);
  if (!server) throw new Error('Unknown server');
  const { state } = await readPlayer(playerId);
  if (state.serverPurchases.some((p) => p.serverId === serverId)) return { paid: true, charge: null as string | null };
  const charge = await verifyDirectPayment({
    nano: Math.round(server.priceTon * 1e9),
    comment: `utya-nft:${playerId}:${serverId}`,
    sender,
  });
  if (!charge) return { paid: false, charge: null };
  for (let attempt = 0; attempt < 4; attempt++) {
    const { state: current, version } = await readPlayer(playerId);
    // The charge id doubles as the payment reference stored on the purchase.
    const next = recordServerPurchase(current, { serverId, boc: charge, submittedAt: Date.now() });
    if (next === current) return { paid: true, charge };
    const { data: saved, error } = await supabaseAdmin.rpc('lumi_save_state', { p_id: playerId, p_version: version, p_state: JSON.parse(JSON.stringify(next)) });
    if (error) throw new Error('Could not save your purchase.');
    if (saved) return { paid: true, charge };
  }
  throw new Error('Balance changed. Please try again.');
}
export async function grantShopTickets(playerId:number, orderId:string) {
  const { data:order,error }=await supabaseAdmin.from('lumi_shop_orders').select('*').eq('id',orderId).eq('player_id',playerId).single();
  if(error || !order) throw new Error('Purchase not found');
  if(order.status!=='paid') throw new Error('Purchase is not paid yet');
  const tickets = typeof (order.reward as {attempts?:unknown} | null)?.attempts === 'number' ? (order.reward as {attempts:number}).attempts : 0;
  if(!tickets || tickets <= 0) throw new Error('This purchase does not grant tickets');
  for(let attempt=0; attempt<4; attempt++) {
    const {state,version}=await readPlayer(playerId);
    if(state.shopTicketsGranted.includes(order.id)) return {state,granted:0,tickets:state.tickets};
    const next={...state,tickets:state.tickets+tickets,shopTicketsGranted:[...state.shopTicketsGranted,order.id]};
    const {data:saved,error:saveError}=await supabaseAdmin.rpc('lumi_save_state',{p_id:playerId,p_version:version,p_state:JSON.parse(JSON.stringify(next))});
    if(saveError) throw new Error('Could not save your tickets.');
    if(saved) return {state:next,granted:tickets,tickets:next.tickets};
  }
  throw new Error('Balance changed. Please try again.');
}