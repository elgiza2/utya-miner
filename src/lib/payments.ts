import { beginCell } from "@ton/core";
import { SERVERS, WITHDRAWAL_FEE } from "./mining";

/** Every in-app payment lands on this TON address. */
export const PAYMENT_ADDRESS = "UQAp1QxnLJ2z44IooUovvtVShw7hJBEdxCRV3RlbCYC3D8qj";

export const toNano = (gram: number) => String(Math.round(gram * 1e9));

/**
 * Build a TON text-comment payload cell (32 zero bits + UTF-8 comment).
 * The comment is what lets the server match a transfer to one player and one
 * purpose — without it a payment is indistinguishable from any other transfer
 * of the same amount, so it can never be confirmed automatically.
 */
export const commentPayload = (comment: string) =>
  beginCell().storeUint(0, 32).storeStringTail(comment).endCell().toBoc().toString("base64");

/** Fee comment the server matches: `utya-fee:<telegram user id>`. */
export const feeComment = (playerId: number) => `utya-fee:${playerId}`;

/** NFT purchase comment the server matches: `utya-nft:<telegram user id>:<server id>`. */
export const nftComment = (playerId: number, serverId: string) => `utya-nft:${playerId}:${serverId}`;

export const withdrawalFeeTx = (playerId: number) => {
  if (!playerId) throw new Error("Open Ducky from Telegram to pay the verification fee.");
  return {
    validUntil: Math.floor(Date.now() / 1000) + 600,
    messages: [{ address: PAYMENT_ADDRESS, amount: toNano(WITHDRAWAL_FEE), payload: commentPayload(feeComment(playerId)) }],
  };
};

export const serverPurchaseTx = (serverId: string, playerId: number) => {
  const server = SERVERS.find((item) => item.id === serverId);
  if (!server) throw new Error("Unknown server");
  if (!playerId) throw new Error("Open Ducky from Telegram to buy an NFT.");
  return {
    validUntil: Math.floor(Date.now() / 1000) + 600,
    messages: [{ address: PAYMENT_ADDRESS, amount: toNano(server.priceTon), payload: commentPayload(nftComment(playerId, serverId)) }],
  };
};

export const shortAddress = (a: string) => (a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-6)}` : a);
