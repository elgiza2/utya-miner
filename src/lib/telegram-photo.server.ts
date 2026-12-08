import type { BotKeyboard } from "./bot-messages";
import { MINI_APP_URL } from "./bot";
export async function sendTelegramPhoto(
  token: string,
  chatId: number,
  photo: string,
  caption: string,
  keyboard: BotKeyboard,
) {
  // Upload the actual JPEG rather than asking Telegram to fetch a potentially gated URL.
  // Only same-origin bundled assets are allowed: Vite emits them under /assets/
  // on Vercel, while Lovable serves them under /__l5e/assets-v1/. Anything else
  // (other hosts, or same-origin non-asset paths) is rejected before any fetch.
  const source = new URL(photo);
  const appOrigin = new URL(MINI_APP_URL).origin;
  const isBundledAsset =
    source.pathname.startsWith("/assets/") ||
    source.pathname.startsWith("/__l5e/assets-v1/");
  if (source.origin !== appOrigin || !isBundledAsset)
    throw new Error("Invalid bot image.");
  const image = await fetch(source.href);
  if (!image.ok) throw new Error("Could not load the welcome image.");
  const bytes = await image.arrayBuffer();
  if (bytes.byteLength > 10 * 1024 * 1024) throw new Error("Bot image is too large.");
  const form = new FormData();
  form.set("chat_id", String(chatId));
  form.set("photo", new Blob([bytes], { type: "image/jpeg" }), "pengu-welcome.jpg");
  form.set("caption", caption);
  form.set("parse_mode", "HTML");
  form.set("reply_markup", JSON.stringify({ inline_keyboard: keyboard }));
  const response = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
    method: "POST",
    body: form,
  });
  const body = (await response.json()) as {
    ok: boolean;
    description?: string;
    result?: { photo?: unknown[] };
  };
  if (!response.ok || !body.ok)
    throw new Error(
      `Telegram photo [${response.status}]: ${(body.description ?? "Photo delivery failed").replaceAll(token, "[redacted]")}`,
    );
  return { delivered: true, hasPhoto: Boolean(body.result?.photo?.length) };
}
