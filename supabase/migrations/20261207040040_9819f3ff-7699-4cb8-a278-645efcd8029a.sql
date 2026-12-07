ALTER TABLE public.lumi_game_runs DROP CONSTRAINT IF EXISTS lumi_game_runs_game_check;
ALTER TABLE public.lumi_game_runs ADD CONSTRAINT lumi_game_runs_game_check CHECK (game = ANY (ARRAY['flight','g2048','drop','memory','signal','sudoku','runner','flappy','snake','breakout','stack','shooter','rain','catch','whack','tiles','jumper','pong','asteroid','timing','lanes']));
CREATE OR REPLACE FUNCTION public.lumi_begin_arcade(p_player bigint, p_game text, p_seed bigint)
 RETURNS uuid LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE s jsonb; d text=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD'); used integer; extras integer; run uuid;
BEGIN
 IF p_game NOT IN ('drop','memory','signal','sudoku','runner','flappy','snake','breakout','stack','shooter','rain','catch','whack','tiles','jumper','pong','asteroid','timing','lanes') THEN RAISE EXCEPTION 'Unknown game'; END IF;
 SELECT state INTO s FROM public.lumi_players WHERE id=p_player FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown player'; END IF;
 used=CASE WHEN s->>'attemptsDay'=d THEN coalesce((s->>'attemptsUsed')::integer,0) ELSE 0 END;
 extras=coalesce((s->>'extraAttempts')::integer,0);
 IF used>=3 THEN IF extras<=0 THEN RAISE EXCEPTION 'Daily attempts used'; END IF; extras=extras-1; END IF;
 s=s || jsonb_build_object('attemptsDay',d,'attemptsUsed',used+1,'extraAttempts',extras);
 UPDATE public.lumi_players SET state=s,version=version+1 WHERE id=p_player;
 INSERT INTO public.lumi_game_runs(player_id,game,seed) VALUES(p_player,p_game,p_seed) RETURNING id INTO run;
 RETURN run;
END $function$;