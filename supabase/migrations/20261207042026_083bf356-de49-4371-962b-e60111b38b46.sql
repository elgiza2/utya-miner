ALTER TABLE public.lumi_ad_views ADD COLUMN IF NOT EXISTS used_game_run uuid;
CREATE OR REPLACE FUNCTION public.lumi_begin_video(p_player bigint, p_game text, p_seed bigint, p_ad uuid) RETURNS uuid LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE run uuid;
BEGIN
 IF p_game NOT IN ('runner','flappy','snake','breakout','stack','shooter','rain','catch','whack','tiles','jumper','pong','asteroid','timing','lanes') THEN RAISE EXCEPTION 'Unknown game'; END IF;
 PERFORM 1 FROM public.lumi_players WHERE id=p_player FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown player'; END IF;
 PERFORM 1 FROM public.lumi_ad_views WHERE id=p_ad AND player_id=p_player AND placement='games' AND completed_at IS NOT NULL AND completed_at>now()-interval '15 minutes' AND used_game_run IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'A fresh confirmed games ad is required'; END IF;
 run=public.lumi_begin_arcade(p_player,p_game,p_seed);
 UPDATE public.lumi_ad_views SET used_game_run=run WHERE id=p_ad;
 RETURN run;
END $$;
REVOKE ALL ON FUNCTION public.lumi_begin_video(bigint,text,bigint,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lumi_begin_video(bigint,text,bigint,uuid) TO service_role;