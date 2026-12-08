import { Address, Cell } from '@ton/core';
import { z } from 'zod';

/** Hard cap on any single provider call: a slow provider fails fast to the next one instead of hanging the server function. */
export const TON_PROVIDER_TIMEOUT_MS = 8000;
/** TonAPI pagination cap: 5 pages x 100 events is far more history than a fresh order needs. */
const TON_API_MAX_PAGES = 5;

const eventsSchema=z.object({events:z.array(z.object({event_id:z.string(),timestamp:z.number(),in_progress:z.boolean(),actions:z.array(z.object({type:z.string(),status:z.string(),TonTransfer:z.object({recipient:z.object({address:z.string()}),amount:z.number().int().positive(),comment:z.string().optional()}).optional()}))}))});
export function matchTonPayment(body:unknown,destination:string,nano:number,comment:string,after:number):string|null {
  const parsed=eventsSchema.safeParse(body);
  if(!parsed.success) throw new Error('TON confirmation response unavailable. Purchase remains pending.');
  for(const event of parsed.data.events) {
    if(event.in_progress || event.timestamp<after) continue;
    for(const action of event.actions) {
      const transfer=action.TonTransfer;
      if(action.type==='TonTransfer' && action.status==='ok' && transfer?.recipient.address===destination && transfer.amount===nano && transfer.comment===comment) return event.event_id;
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
 * Match a payment in a TonCenter getTransactions response. Same semantics as
 * matchTonPayment: exact recipient, exact nano amount, exact comment, and
 * utime at or after `after`. Optional `sender` narrows to transfers from one
 * wallet (legacy comment-less payments). Returns a stable charge id
 * (`lt:hash`) or null. Throws when the response shape is unusable.
 */
export function matchTonCenterPayment(
  body: unknown,
  destination: string,
  nano: number,
  comment: string,
  after: number,
  sender?: string,
): string | null {
  const parsed = tonCenterTxSchema.safeParse(body);
  if (!parsed.success || !parsed.data.ok) throw new Error('TON confirmation response unavailable. Purchase remains pending.');
  const wantTo = normalizeTonAddress(destination);
  const wantFrom = sender ? normalizeTonAddress(sender) : null;
  if (!wantTo) throw new Error('TON confirmation response unavailable. Purchase remains pending.');
  for (const tx of parsed.data.result) {
    if (tx.utime < after) continue;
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
    if (decoded !== comment) continue;
    return `${tx.transaction_id.lt}:${tx.transaction_id.hash}`;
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
  /** Per-call fetch timeout override (tests). */
  timeoutMs?: number;
}

/**
 * Find a matching TON payment, fast: TonCenter first (sub-second in
 * practice), TonAPI as fallback. A slow provider fails fast to the next one
 * instead of hanging the function. Returns the charge id or null when no
 * matching transfer exists yet. Throws only when both providers are
 * unusable — the purchase then stays pending and is never double-charged.
 */
export async function matchChargeOnChain(opts: ChargeMatch): Promise<string | null> {
  const timeout = opts.timeoutMs ?? TON_PROVIDER_TIMEOUT_MS;
  const destinationRaw = Address.parse(opts.destination).toRawString();
  try {
    const url = `https://toncenter.com/api/v2/getTransactions?address=${encodeURIComponent(destinationRaw)}&limit=100&archival=true`;
    const response = await fetchWithTimeout(url, timeout);
    if (!response.ok) throw new Error(`TonCenter ${response.status}`);
    const body = (await response.json()) as unknown;
    const charge = matchTonCenterPayment(body, opts.destination, opts.nano, opts.comment, opts.after, opts.sender);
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
    const charge = matchTonPayment(body, destinationRaw, opts.nano, opts.comment, opts.after);
    if (charge) return charge;
    if (!body.next_from || (body.events?.length ?? 0) < 100) break;
    before = String(body.next_from);
  }
  return null;
}
