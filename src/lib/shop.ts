export type ProductId = 'box' | 'tickets' | 'boost';
// Owner-approved TON prices; the server freezes each order amount.
export const SHOP_PRODUCTS = [
  { id: 'box' as const, name: 'Mystery pack', detail: '5, 10 or 20 tickets', ton: 0.2 },
  { id: 'tickets' as const, name: 'Ticket pack', detail: '5 tickets', ton: 0.1 },
  { id: 'boost' as const, name: 'Mining boost', detail: '2× base mining for 24 hours · daily cap unchanged', ton: 0.5 },
];

/** Luck-page products: TON boxes and spins. Bought from the Luck page, NOT listed in the shop — they use the luck verify path (verifyLuckOrder), never the frozen lumi_deliver_ton_shop RPC, whose reward shape only understands attempts/hours. */
export type LuckProductId = 'diamond-box' | 'mythic-box' | 'spin';
export const LUCK_PRODUCTS = [
  { id: 'diamond-box' as const, name: 'Diamond Box', detail: '1 paid Diamond box open', ton: 0.2 },
  { id: 'mythic-box' as const, name: 'Mythic Box', detail: '1 paid Mythic box open', ton: 0.5 },
  { id: 'spin' as const, name: 'Lucky Spin', detail: '1 paid spin on the lucky wheel', ton: 0.1 },
];
export const isLuckProduct = (product: string): product is LuckProductId =>
  LUCK_PRODUCTS.some((p) => p.id === product);
/** Mystery pack ticket count: 5 (70%), 10 (25%) or 20 (5%). */
export function boxAttempts(random: number) {
  if (!Number.isFinite(random) || random < 0 || random >= 1) throw new Error('Invalid random value');
  return random < 0.7 ? 5 : random < 0.95 ? 10 : 20;
}
