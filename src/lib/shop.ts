export type ProductId =
  | 'box'
  | 'tickets'
  | 'tickets-2'
  | 'tickets-20'
  | 'boost'
  | 'boost-12h'
  | 'boost-48h'
  | 'starter';
// Owner-approved TON prices; the server freezes each order amount.
export const SHOP_PRODUCTS = [
  { id: 'box' as const, name: 'Mystery pack', detail: '5, 10 or 20 tickets', ton: 0.2 },
  { id: 'tickets' as const, name: 'Ticket pack', detail: '5 tickets', ton: 0.1 },
  { id: 'tickets-2' as const, name: 'Ticket duo', detail: '2 tickets', ton: 0.05 },
  { id: 'tickets-20' as const, name: 'Ticket vault', detail: '20 tickets', ton: 0.35 },
  { id: 'boost' as const, name: 'Mining boost', detail: '2× base mining for 24 hours · daily cap unchanged', ton: 0.5 },
  { id: 'boost-12h' as const, name: 'Boost · 12 hours', detail: '2× base mining for 12 hours · daily cap unchanged', ton: 0.3 },
  { id: 'boost-48h' as const, name: 'Boost · 48 hours', detail: '2× base mining for 48 hours · daily cap unchanged', ton: 0.9 },
  { id: 'starter' as const, name: 'Starter bundle', detail: '10 tickets + 2× mining for 12 hours + 1 Silver box open', ton: 0.45 },
];

/**
 * How a shop product is delivered. 'frozen' goes through the frozen
 * lumi_deliver_ton_shop RPC (attempts/hours only — the legacy box, tickets
 * and 24h boost). 'custom' is delivered by verifyCustomOrder in
 * shop.server.ts, which grants the reward straight into state: the frozen
 * RPC hardcodes a 24h boost and reads only attempts, so 12h/48h boosts and
 * the mixed starter bundle must never reach it. Luck products are delivered
 * by verifyLuckOrder (see below).
 */
export type DeliveryKind = 'frozen' | 'custom';
export const isBoostProduct = (product: string): boolean =>
  product === 'boost' || product === 'boost-12h' || product === 'boost-48h' || product === 'starter';
export const isCustomProduct = (product: string): boolean =>
  product === 'boost-12h' || product === 'boost-48h' || product === 'starter';
export const shopDelivery = (product: string): DeliveryKind => (isCustomProduct(product) ? 'custom' : 'frozen');

/** Ticket count granted by a pure ticket product (0 for non-ticket products). */
export const productTicketCount = (product: string): number =>
  product === 'tickets-2' ? 2 : product === 'tickets-20' ? 20 : product === 'tickets' ? 5 : 0;

/** Luck-page products: TON boxes and spins. Bought from the Luck page, NOT listed in the shop — they use the luck verify path (verifyLuckOrder), never the frozen lumi_deliver_ton_shop RPC, whose reward shape only understands attempts/hours. */
export type LuckProductId =
  | 'wooden-box'
  | 'bronze-box'
  | 'silver-box'
  | 'gold-box'
  | 'diamond-box'
  | 'mythic-box'
  | 'gold-bundle'
  | 'spin';
export const LUCK_PRODUCTS = [
  { id: 'wooden-box' as const, name: 'Wooden Box', detail: '1 paid Wooden box open', ton: 0.02 },
  { id: 'bronze-box' as const, name: 'Bronze Box', detail: '1 paid Bronze box open', ton: 0.04 },
  { id: 'silver-box' as const, name: 'Silver Box', detail: '1 paid Silver box open', ton: 0.08 },
  { id: 'gold-box' as const, name: 'Gold Box', detail: '1 paid Gold box open', ton: 0.15 },
  { id: 'diamond-box' as const, name: 'Diamond Box', detail: '1 paid Diamond box open', ton: 0.2 },
  { id: 'mythic-box' as const, name: 'Mythic Box', detail: '1 paid Mythic box open', ton: 0.5 },
  { id: 'gold-bundle' as const, name: 'Gold Box ×3', detail: '3 paid Gold box opens', ton: 0.4 },
  { id: 'spin' as const, name: 'Lucky Spin', detail: '1 paid spin on the lucky wheel', ton: 0.1 },
];
export const isLuckProduct = (product: string): product is LuckProductId =>
  LUCK_PRODUCTS.some((p) => p.id === product);

/** The box tier a luck product opens ('gold-bundle' opens Gold 3 times — see its count). */
export const luckProductBox = (product: string): string | null => {
  switch (product) {
    case 'wooden-box': return 'wooden';
    case 'bronze-box': return 'bronze';
    case 'silver-box': return 'silver';
    case 'gold-box': return 'gold';
    case 'gold-bundle': return 'gold';
    case 'diamond-box': return 'diamond';
    case 'mythic-box': return 'mythic';
    default: return null;
  }
};
/** How many box opens a luck product grants (3 for the Gold bundle, 1 otherwise). */
export const luckProductBoxCount = (product: string): number => (product === 'gold-bundle' ? 3 : 1);

/** Mystery pack ticket count: 5 (70%), 10 (25%) or 20 (5%). */
export function boxAttempts(random: number) {
  if (!Number.isFinite(random) || random < 0 || random >= 1) throw new Error('Invalid random value');
  return random < 0.7 ? 5 : random < 0.95 ? 10 : 20;
}
