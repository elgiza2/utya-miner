ALTER TABLE public.lumi_game_runs DROP CONSTRAINT lumi_game_runs_game_check;
ALTER TABLE public.lumi_game_runs ADD CONSTRAINT lumi_game_runs_game_check CHECK (game IN ('flight','g2048','drop','memory','signal','sudoku'));
CREATE OR REPLACE FUNCTION public.lumi_begin_arcade(p_player bigint, p_game text, p_seed bigint) RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE s jsonb; d text=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD'); used integer; extras integer; run uuid;
BEGIN
 IF p_game NOT IN ('drop','memory','signal','sudoku') THEN RAISE EXCEPTION 'Unknown game'; END IF;
 SELECT state INTO s FROM public.lumi_players WHERE id=p_player FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown player'; END IF;
 used=CASE WHEN s->>'attemptsDay'=d THEN coalesce((s->>'attemptsUsed')::integer,0) ELSE 0 END;
 extras=coalesce((s->>'extraAttempts')::integer,0);
 IF used>=3 THEN IF extras<=0 THEN RAISE EXCEPTION 'Daily attempts used'; END IF; extras=extras-1; END IF;
 s=s || jsonb_build_object('attemptsDay',d,'attemptsUsed',used+1,'extraAttempts',extras);
 UPDATE public.lumi_players SET state=s,version=version+1 WHERE id=p_player;
 INSERT INTO public.lumi_game_runs(player_id,game,seed) VALUES(p_player,p_game,p_seed) RETURNING id INTO run;
 RETURN run;
END $$;
REVOKE EXECUTE ON FUNCTION public.lumi_begin_arcade(bigint,text,bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lumi_begin_arcade(bigint,text,bigint) TO service_role;
CREATE OR REPLACE FUNCTION public.lumi_confirm_ad(p_view uuid) RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $$
DECLARE player bigint; location text;
BEGIN
 SELECT player_id,placement INTO player,location FROM public.lumi_ad_views WHERE id=p_view FOR UPDATE;
 IF player IS NULL THEN RETURN false; END IF;
 PERFORM 1 FROM public.lumi_players WHERE id=player FOR UPDATE;
 UPDATE public.lumi_ad_views SET completed_at=now() WHERE id=p_view AND completed_at IS NULL;
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE public.lumi_players SET state=state || jsonb_build_object('adsWatched',coalesce((state->>'adsWatched')::integer,0)+1) || CASE WHEN location='games' THEN jsonb_build_object('extraAttempts',coalesce((state->>'extraAttempts')::integer,0)+1) ELSE '{}'::jsonb END,version=version+1 WHERE id=player;
 RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.lumi_confirm_ad(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lumi_confirm_ad(uuid) TO service_role;