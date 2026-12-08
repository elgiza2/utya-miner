import { Address, Cell } from '@ton/core';
import { z } from 'zod';

/** Hard cap on any single provider call: a slow provider fails fast to the next one instead of hanging the server function. */
export const TON_PROVIDER_TIMEOUT_MS = 8000;
/** TonAPI pagination cap: 5 pages x 100 events is far more history than a fresh order needs. */
const TON_API_MAX_PAGES = 5;

const eventsSchema=z.object({events:z.array(z.object({event_id:z.string(),timestamp:z.number(),in_progress:z.boolean(),actions:z.array(z.object({type:z.string(),status:z.string(),TonTransfer:z.object({sender:z.object({address:z.string()}).optional(),recipient:z.object({address:z.string()}),amount:z.number().int().positive(),comment:z.string().optional()}).optional()}))}))});
/**
 * Options shared by both provider matchers.
 * - `sender`: only transfers from this wallet may match (raw or friendly form).
 * - `commentless`: match only transfers that carry NO text comment. This is
 *   the fallback for payments whose comment payload never reached the chain
 *   (zero `utya-` comments have ever landed on the merchant wallet): the
 *   transfer is identified by sender + exact amount + time window instead.
 * - `excludeChargeIds`: charge ids already spent by another paid order —
 *   one on-chain transfer must never pay for two orders.
 */
export interface MatchOptions {
  sender?: string | undefined;
  commentless?: boolean | undefined;
  excludeChargeIds?: string[] | undefined;
}
export function matchTonPayment(body:unknown,destination:string,nano:number,comment:string,after:number,opts: MatchOptions = {}):string|null {
  const parsed=eventsSchema.safeParse(body);
  if(!parsed.success) throw new Error('TON confirmation response unavailable. Purchase remains pending.');
  const wantFrom = opts.sender ? normalizeTonAddress(opts.sender) : null;
  if(opts.sender && !wantFrom) throw new Error('TON confirmation response unavailable. Purchase remains pending.');
  const excluded = new Set(opts.excludeChargeIds ?? []);
  for(const event of parsed.data.events) {
    if(event.in_progress || event.timestamp<after) continue;
    if(excluded.has(event.event_id)) continue;
    for(const action of event.actions) {
      const transfer=action.TonTransfer;
      if(action.type!=='TonTransfer' || action.status!=='ok' || !transfer) continue;
      if(transfer.recipient.address!==destination || transfer.amount!==nano) continue;
      if(opts.commentless) {
        // Comment-less only: no comment field at all, and the sender must be
        // the buyer's own wallet (without it, any stranger's same-amount
        // transfer in the window would match).
        if(!wantFrom) continue;
        if(transfer.comment != null && transfer.comment !== '') continue;
        const from = transfer.sender?.address ? normalizeTonAddress(transfer.sender.address) : null;
        if(from !== wantFrom) continue;
        return event.event_id;
      }
      if(transfer.comment===comment) return event.event_id;
    }
  }
  return null;
}

export async function fetchWithTimeout(url: string, ms: number = TON_PROVIDER_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Decode a TON text-comment cell: 32 zero bits followed by the UTF-8 comment.
 * Returns null for empty bodies, non-text payloads and undecodable cells.
 * The app's own payloads are built the same way (beginCell().storeUint(0,32).storeStringTail(comment)).
 */
export function decodeTonComment(bodyB64: string): string | null {
  try {
    const cells = Cell.fromBoc(Buffer.from(bodyB64, 'base64'));
    const first = cells[0];
    if (!first) return null;
    const slice = first.beginParse();
    if (slice.remainingBits < 32) return null;
    if (slice.loadUint(32) !== 0) return null;
    const bytes = slice.loadBuffer(Math.floor(slice.remainingBits / 8));
    return bytes.toString('utf8');
  } catch {
    return null;
  }
}

const tonCenterTxSchema = z.object({
  ok: z.boolean(),
  result: z.array(z.object({
    utime: z.number(),
    transaction_id: z.object({ lt: z.string(), hash: z.string() }),
    in_msg: z.object({
      source: z.string(),
      destination: z.string(),
      value: z.union([z.string(), z.number()]),
      msg_data: z.object({ body: z.string() }).optional(),
    }).optional(),
  })),
});

/** Normalize any TON address form (raw 0:... or friendly EQ/UQ) to the bounceable friendly form for comparison. */
export function normalizeTonAddress(address: string): string | null {
  try {
    return Address.parse(address).toString();
  } catch {
    return null;
  }
}

/**
 * Match a payment in a TonCenter getTransactions response. Comment mode is
 * the same as matchTonPayment: exact recipient, exact nano amount, exact
 * comment, and utime at or after `after`. Optional `sender` narrows to
 * transfers from one wallet. With `opts.commentless`, matches only transfers
 * with no text comment (empty body, or an empty/undecodable body cell —
 * that is what comment-less transfers carry on-chain) from `sender`; a
 * sender is required for that mode, otherwise nothing matches. Returns a
 * stable charge id (`lt:hash`) or null. Throws when the response shape is
 * unusable.
 */
export function matchTonCenterPayment(
  body: unknown,
  destination: string,
  nano: number,
  comment: string,
  after: number,
  sender?: string,
  opts: MatchOptions = {},
): string | null {
  const parsed = tonCenterTxSchema.safeParse(body);
  if (!parsed.success || !parsed.data.ok) throw new Error('TON confirmation response unavailable. Purchase remains pending.');
  const wantTo = normalizeTonAddress(destination);
  const wantFrom = sender ? normalizeTonAddress(sender) : null;
  if (!wantTo) throw new Error('TON confirmation response unavailable. Purchase remains pending.');
  if (sender && !wantFrom) throw new Error('TON confirmation response unavailable. Purchase remains pending.');
  const excluded = new Set(opts.excludeChargeIds ?? []);
  for (const tx of parsed.data.result) {
    if (tx.utime < after) continue;
    const chargeId = `${tx.transaction_id.lt}:${tx.transaction_id.hash}`;
    if (excluded.has(chargeId)) continue;
    const msg = tx.in_msg;
    if (!msg) continue;
    if (normalizeTonAddress(msg.destination) !== wantTo) continue;
    if (Number(msg.value) !== nano) continue;
    if (wantFrom && normalizeTonAddress(msg.source) !== wantFrom) continue;
    const bodyB64 = msg.msg_data?.body ?? '';
    // An empty message body carries no comment; a non-empty one must decode
    // to exactly the expected comment. A sender-bound legacy check passes
    // comment === '' and matches only comment-less transfers.
    const decoded = bodyB64 === '' ? '' : decodeTonComment(bodyB64);
    if (opts.commentless) {
      // Comment-less only, from the buyer's own wallet. `decoded === null`
      // is an empty or non-text body cell — also comment-less (that is the
      // shape real comment-less transfers carry).
      if (!wantFrom) continue;
      if (decoded !== '' && decoded !== null) continue;
      return chargeId;
    }
    if (decoded !== comment) continue;
    return chargeId;
  }
  return null;
}

export interface ChargeMatch {
  destination: string;
  nano: number;
  comment: string;
  /** Earliest accepted unix timestamp (seconds). */
  after: number;
  /** Optional sender wallet (legacy comment-less payments only). */
  sender?: string | undefined;
  /** Charge ids already spent by another paid order — never match them again. */
  excludeChargeIds?: string[] | undefined;
  /** Per-call fetch timeout override (tests). */
  timeoutMs?: number;
}

/**
 * One matching pass over both providers: TonCenter first (sub-second in
 * practice), TonAPI as fallback. A slow provider fails fast to the next one
 * instead of hanging the function. Returns the charge id or null when no
 * matching transfer exists yet. Throws only when the TonAPI leg is unusable
 * after TonCenter also failed to produce a match.
 */
async function matchViaProviders(
  opts: ChargeMatch,
  destinationRaw: string,
  timeout: number,
  commentless: boolean,
): Promise<string | null> {
  const matchOpts: MatchOptions = {
    sender: opts.sender,
    commentless,
    excludeChargeIds: opts.excludeChargeIds,
  };
  try {
    const url = `https://toncenter.com/api/v2/getTransactions?address=${encodeURIComponent(destinationRaw)}&limit=100&archival=true`;
    const response = await fetchWithTimeout(url, timeout);
    if (!response.ok) throw new Error(`TonCenter ${response.status}`);
    const body = (await response.json()) as unknown;
    const charge = matchTonCenterPayment(body, opts.destination, opts.nano, opts.comment, opts.after, opts.sender, matchOpts);
    if (charge) return charge;
  } catch {
    // Fall through to TonAPI below (covers deeper history too).
  }
  let before: string | null = null;
  for (let page = 0; page < TON_API_MAX_PAGES; page++) {
    const response = await fetchWithTimeout(
      `https://tonapi.io/v2/accounts/${encodeURIComponent(destinationRaw)}/events?limit=100&start_date=${opts.after}${before ? `&before_lt=${before}` : ''}`,
      timeout,
    );
    if (!response.ok) throw new Error(`TON confirmation unavailable (${response.status}). Your purchase remains pending.`);
    const body = (await response.json()) as { events?: unknown[]; next_from?: number };
    const charge = matchTonPayment(body, destinationRaw, opts.nano, opts.comment, opts.after, matchOpts);
    if (charge) return charge;
    if (!body.next_from || (body.events?.length ?? 0) < 100) break;
    before = String(body.next_from);
  }
  return null;
}

/**
 * Find a matching TON payment, fast: TonCenter first (sub-second in
 * practice), TonAPI as fallback. A slow provider fails fast to the next one
 * instead of hanging the function. Returns the charge id or null when no
 * matching transfer exists yet. Throws only when both providers are
 * unusable — the purchase then stays pending and is never double-charged.
 *
 * Two passes: first the exact `utya-shop:<orderId>` comment, then — only
 * when the buyer's wallet is known — a comment-less transfer from that
 * wallet with the exact amount inside the order window. The second pass
 * exists because comment payloads do not always reach the chain: zero
 * `utya-` comments have ever landed on the merchant wallet, so
 * comment-only matching can never confirm a real shop payment. The sender
 * restriction is what keeps the fallback exact: a stranger's same-amount
 * transfer in the window can never match.
 */
export async function matchChargeOnChain(opts: ChargeMatch): Promise<string | null> {
  const timeout = opts.timeoutMs ?? TON_PROVIDER_TIMEOUT_MS;
  const destinationRaw = Address.parse(opts.destination).toRawString();
  const commented = await matchViaProviders(opts, destinationRaw, timeout, false);
  if (commented) return commented;
  if (!opts.sender) return null;
  return matchViaProviders(opts, destinationRaw, timeout, true);
}
