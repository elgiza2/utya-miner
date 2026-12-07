import { Address, beginCell } from '@ton/core';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { PAYMENT_ADDRESS } from './payments';
import { LUCK_PRODUCTS, SHOP_PRODUCTS, boxAttempts, isLuckProduct, type LuckProductId, type ProductId } from './shop';
import { matchTonPayment } from './ton-payment';
import { readPlayer } from './lumi-identity.server';
function orderTransaction(order: {id:string;ton_nano:number}) {
  const comment = `utya-shop:${order.id}`;
  return { id:order.id, transaction:{validUntil:Math.floor(Date.now()/1000)+600,messages:[{address:PAYMENT_ADDRESS,amount:String(order.ton_nano),payload:beginCell().storeUint(0,32).storeStringTail(comment).endCell().toBoc().toString('base64')}]}};
}
/** Find the matching TON payment for an order on TonAPI (null = not paid yet). */
async function matchCharge(order: {id:string;ton_nano:number;created_at:string}) {
  const destination=Address.parse(PAYMENT_ADDRESS).toRawString();
  let charge:string|null=null, before:string|null=null;
  const after=Math.floor(new Date(order.created_at).getTime()/1000)-30;
  for(let page=0;page<20;page++) {
    const response=await fetch(`https://tonapi.io/v2/accounts/${encodeURIComponent(destination)}/events?limit=100&start_date=${after}${before ? `&before_lt=${before}` : ''}`);
    if(!response.ok) throw new Error(`TON confirmation unavailable (${response.status}). Your purchase remains pending.`);
    const body=await response.json() as {events?:unknown[];next_from?:number};
    charge=matchTonPayment(body,destination,order.ton_nano,`utya-shop:${order.id}`,after);
    if(charge || !body.next_from || (body.events?.length ?? 0)<100) break;
    before=String(body.next_from);
  }
  return charge;
}
export async function createOrder(playerId: number, product: ProductId | LuckProductId) {
  const item = SHOP_PRODUCTS.find(p => p.id === product) ?? LUCK_PRODUCTS.find(p => p.id === product);
  if (!item) throw new Error('Unknown product');
  const {state}=await readPlayer(playerId);
  if(product==='boost' && (state.boostUntil ?? 0)>Date.now()) throw new Error('Your boost is already active. Wait until it expires before buying another.');
  const {data:pending,error:pendingError}=await supabaseAdmin.from('lumi_shop_orders').select('id,ton_nano').eq('player_id',playerId).eq('product',product).eq('status','pending').order('created_at',{ascending:false}).limit(1).maybeSingle();
  if(pendingError) throw new Error('Could not check pending purchases');
  if(pending) return orderTransaction(pending);
  const random = (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / 4294967296;
  // Reward JSON shape is frozen: lumi_deliver_ton_shop grants extraAttempts from
  // reward.attempts. Ticket products keep { attempts: N } here; the tickets are
  // converted into state.tickets by grantShopTickets after payment is confirmed.
  // Luck products (TON boxes / spins) NEVER go through that RPC — their reward
  // is { box } / { spin } and verifyLuckOrder credits it directly.
  const reward = isLuckProduct(product)
    ? product === 'spin'
      ? { spin: 1 }
      : { box: product === 'diamond-box' ? 'diamond' : 'mythic' }
    : product === 'boost' ? { hours:24 } : { attempts:product === 'box' ? boxAttempts(random) : 5 };
  const { data: order, error } = await supabaseAdmin.from('lumi_shop_orders').insert({player_id:playerId,product,ton_nano:Math.round(item.ton * 1e9),reward}).select('id,ton_nano').single();
  if (error || !order) throw new Error('Could not create purchase');
  return orderTransaction(order);
}
export async function verifyOrder(playerId:number, orderId:string) {
  const { data:order,error }=await supabaseAdmin.from('lumi_shop_orders').select('*').eq('id',orderId).eq('player_id',playerId).single();
  if(error || !order) throw new Error('Purchase not found');
  if(order.status==='paid') return { paid:true,reward:order.reward };
  if(order.status!=='pending') throw new Error('Purchase is not pending');
  const charge=await matchCharge(order);
  if(!charge) return {paid:false,reward:null};
  const {data:saved,error:saveError}=await supabaseAdmin.rpc('lumi_deliver_ton_shop',{p_order:order.id,p_player:playerId,p_nano:order.ton_nano,p_charge:charge});
  if(saveError || !saved) throw new Error('Could not confirm purchase. Try again; you will not be charged again.');
  return {paid:true,reward:order.reward};
}
/**
 * Verify a luck-product order (TON box / spin) and credit it. This path does
 * NOT call lumi_deliver_ton_shop: that RPC only understands attempts/hours
 * and would corrupt the reward. The order is marked paid directly and the
 * credit is granted into state idempotently (one grant per order id).
 */
export async function verifyLuckOrder(playerId:number, orderId:string) {
  const { data:order,error }=await supabaseAdmin.from('lumi_shop_orders').select('*').eq('id',orderId).eq('player_id',playerId).single();
  if(error || !order) throw new Error('Purchase not found');
  if(!isLuckProduct(order.product as string)) throw new Error('Not a luck purchase');
  if(order.status==='paid') {
    const { grantLuckCredit } = await import('./luckbox.server');
    await grantLuckCredit(playerId, order.id, order.reward as { box?: string; spin?: number });
    return { paid:true,reward:order.reward };
  }
  if(order.status!=='pending') throw new Error('Purchase is not pending');
  const charge=await matchCharge(order);
  if(!charge) return {paid:false,reward:null};
  const { error:markError }=await supabaseAdmin.from('lumi_shop_orders').update({status:'paid',charge_id:charge}).eq('id',order.id).eq('status','pending');
  if(markError) throw new Error('Could not confirm purchase. Try again; you will not be charged again.');
  const { grantLuckCredit } = await import('./luckbox.server');
  await grantLuckCredit(playerId, order.id, order.reward as { box?: string; spin?: number });
  return {paid:true,reward:order.reward};
}
/**
 * Convert a paid ticket order into state.tickets. Call after verifyOrder
 * reports paid. Idempotent: an order id already in shopTicketsGranted grants
 * nothing a second time. Boost orders grant no tickets.
 */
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