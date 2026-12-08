import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { AD_PLACEMENTS } from './ads';
const identity=z.object({initData:z.string().min(1).max(16384)});
export const adAvailability=createServerFn({method:'GET'}).handler(async()=>({available:Boolean(process.env['MONETAG_POSTBACK_SECRET'])}));
export const beginAd=createServerFn({method:'POST'}).inputValidator(z.object({initData:z.string().min(1).max(16384),placement:z.enum(AD_PLACEMENTS)})).handler(async({data})=>{
  if(!process.env['MONETAG_POSTBACK_SECRET']) throw new Error('Rewarded ads are not configured yet.');
  const {telegramIdentity}=await import('./lumi-identity.server');const user=await telegramIdentity(data.initData);
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:view,error}=await supabaseAdmin.from('lumi_ad_views').insert({player_id:user.id,placement:data.placement}).select('id').single();
  if(error)throw new Error('Could not start ad.');return {id:view.id};
});
/** Record one withdrawal-verification link-ad view. The Monetag SDK flow
 * never worked (its postback secret was never configured), so verification
 * ads are the user's own link instead: one tap opens it and records one
 * view here. The view is confirmed through the same atomic lumi_confirm_ad
 * RPC the Monetag postback uses, so one recorded view is exactly +1
 * adsWatched, idempotent per view row. Capped at WITHDRAWAL_ADS and
 * refused inside the cooldown after the player's last recorded view. */
export const recordWithdrawalLinkAd=createServerFn({method:'POST'}).inputValidator(identity).handler(async({data})=>{
  const {telegramIdentity,readPlayer}=await import('./lumi-identity.server');const user=await telegramIdentity(data.initData);
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {canRecordLinkAd}=await import('./ads');
  const first=await readPlayer(user.id);
  const {data:last}=await supabaseAdmin.from('lumi_ad_views').select('created_at').eq('player_id',user.id).eq('placement','wallet-verification').order('created_at',{ascending:false}).limit(1).maybeSingle();
  const gate=canRecordLinkAd(first.state.adsWatched ?? 0,last?.created_at?new Date(last.created_at).getTime():null);
  if(!gate.ok&&gate.reason==='capped')return first.state;
  if(!gate.ok)throw new Error('Wait a few seconds before the next ad.');
  const {data:view,error}=await supabaseAdmin.from('lumi_ad_views').insert({player_id:user.id,placement:'wallet-verification'}).select('id').single();
  if(error||!view)throw new Error('Could not record the ad view.');
  const {data:confirmed}=await supabaseAdmin.rpc('lumi_confirm_ad',{p_view:view.id});
  if(!confirmed)throw new Error('Could not record the ad view.');
  return (await readPlayer(user.id)).state;
});
