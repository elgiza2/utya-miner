import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
const identity = z.object({ initData: z.string().min(1).max(16384) });

export const claimDailyTicket = createServerFn({ method: "POST" })
  .inputValidator(identity)
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { claimDailyTicketServer } = await import("./luckbox.server");
    return claimDailyTicketServer(data.initData);
  });

export const openLuckBox = createServerFn({ method: "POST" })
  .inputValidator(identity.extend({ box: z.enum(["wooden", "bronze", "silver", "gold", "diamond", "mythic"]), payment: z.enum(["tickets", "ton"]).default("tickets") }))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { openLuckBoxServer } = await import("./luckbox.server");
    return openLuckBoxServer(data.initData, data.box, data.payment);
  });

export const spinLuckWheel = createServerFn({ method: "POST" })
  .inputValidator(identity.extend({ payment: z.enum(["free", "tickets", "ton"]) }))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { spinLuckWheelServer } = await import("./luckbox.server");
    return spinLuckWheelServer(data.initData, data.payment);
  });
