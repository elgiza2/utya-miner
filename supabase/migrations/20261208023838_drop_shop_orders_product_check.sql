-- Drop the stale product allowlist on lumi_shop_orders.
--
-- The original table (20261207025608) constrained product to
-- ('box','attempts','boost'). Every product added since then violates that
-- CHECK, so createOrder's INSERT fails and the app shows
-- "Could not create purchase" before any payment happens:
-- tickets, tickets-2, tickets-20, boost-12h, boost-48h, starter, and every
-- luck product (wooden/bronze/silver/gold/diamond/mythic-box, gold-bundle,
-- spin). Only 'box' and 'boost' could ever be ordered — the 0.2 TON orders
-- that DID succeed were 'box' (mystery pack) orders.
--
-- Product validity is enforced in code (the zod enum on createShopOrder in
-- src/lib/shop.functions.ts plus SHOP_PRODUCTS / LUCK_PRODUCTS in
-- src/lib/shop.ts), so the DB allowlist is dropped instead of extended:
-- an extended list would break again silently on the next new product,
-- exactly as this one did.
--
-- Apply via the Supabase dashboard SQL editor (project synljmeikscfaspdlrzt);
-- Vercel deploys do not run migrations.
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.lumi_shop_orders'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%product%IN%'
  LOOP
    EXECUTE format('ALTER TABLE public.lumi_shop_orders DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;
-- Belt and braces for the known auto-generated name.
ALTER TABLE public.lumi_shop_orders DROP CONSTRAINT IF EXISTS lumi_shop_orders_product_check;
