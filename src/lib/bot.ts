export const BOT_USERNAME = "Limiappbot";
export const BOT_URL = `https://t.me/${BOT_USERNAME}`;
export const COMMUNITY_URL = "https://t.me/lumaeio";
/** Telegram chat that receives the daily post. */
export const COMMUNITY_CHAT = "@lumaeio";

/** Link every bot button uses to open the Mini App inside Telegram. */
export const APP_LINK = `https://t.me/${BOT_USERNAME}?startapp`;

/** Public address of the Mini App; image URLs in bot messages resolve against it. */
export const MINI_APP_URL = "https://project--d22f6294-2eb4-41fe-9c64-03edd06ec9c7.lovable.app";

/** Opens the bot chat with the inviter's referral code for /start. */
export const inviteLink = (userId: number | null) =>
  `${BOT_URL}?start=${userId != null ? `r${userId}` : "lumi"}`;
