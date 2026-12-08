import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
const identity = z.object({ initData: z.string().min(1).max(16384) });
export const createShopOrder = createServerFn({ method: 'POST' })
  .inputValidator(identity.extend({ product: z.enum(['box', 'tickets', 'tickets-2', 'tickets-20', 'boost', 'boost-12h', 'boost-48h', 'starter', 'wooden-box', 'bronze-box', 'silver-box', 'gold-box', 'diamond-box', 'mythic-box', 'gold-bundle', 'spin']) }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { createOrder } = await import('./shop.server');
    return createOrder(user.id, data.product);
  });
export const verifyShopOrder = createServerFn({ method: 'POST' })
  .inputValidator(identity.extend({ orderId: z.string().uuid(), sender: z.string().max(68).optional() }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { verifyOrder } = await import('./shop.server');
    return verifyOrder(user.id, data.orderId, data.sender);
  });
/** Verify a luck-product order (TON box / spin) — never routes through the frozen shop RPC. */
export const verifyLuckOrderFn = createServerFn({ method: 'POST' })
  .inputValidator(identity.extend({ orderId: z.string().uuid(), sender: z.string().max(68).optional() }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { verifyLuckOrder } = await import('./shop.server');
    return verifyLuckOrder(user.id, data.orderId, data.sender);
  });
/** Verify a custom-product order (12h/48h boost, starter bundle) — also never routes through the frozen shop RPC. */
export const verifyCustomOrderFn = createServerFn({ method: 'POST' })
  .inputValidator(identity.extend({ orderId: z.string().uuid(), sender: z.string().max(68).optional() }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { verifyCustomOrder } = await import('./shop.server');
    return verifyCustomOrder(user.id, data.orderId, data.sender);
  });
export const grantShopTicketsFn = createServerFn({ method: 'POST' })
  .inputValidator(identity.extend({ orderId: z.string().uuid() }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { grantShopTickets } = await import('./shop.server');
    return grantShopTickets(user.id, data.orderId);
  });
/**
 * Re-check a wallet verification fee payment without sending another
 * transaction: matches the `utya-fee:<playerId>` transfer (or, for a legacy
 * comment-less payment, a 0.5 TON transfer from the caller's own wallet) and
 * sets feePaid. The fee button uses this after a payment that was not
 * indexed yet, so the player never pays the fee twice.
 */
export const verifyFeeFn = createServerFn({ method: 'POST' })
  .inputValidator(identity.extend({ sender: z.string().max(64).optional() }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { confirmFeePayment } = await import('./shop.server');
    return confirmFeePayment(user.id, data.sender);
  });
/** Re-check an NFT (server) purchase the same way, without a new transaction. */
export const verifyNftFn = createServerFn({ method: 'POST' })
  .inputValidator(identity.extend({ serverId: z.string().min(1).max(40), sender: z.string().max(64).optional() }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { confirmNftPayment } = await import('./shop.server');
    return confirmNftPayment(user.id, data.serverId, data.sender);
  });
export const readShopOrders = createServerFn({ method: 'POST' })
  .inputValidator(identity)
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: orders, error } = await supabaseAdmin.from('lumi_shop_orders').select('id,product,ton_nano,status,reward,created_at').eq('player_id',user.id).order('created_at',{ascending:false}).limit(20);
    if (error) throw new Error('Could not load purchases');
    return (orders ?? []).map(order=>({...order,reward:order.status==='paid' ? order.reward : null}));
  });