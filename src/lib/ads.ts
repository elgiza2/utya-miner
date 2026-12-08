import { WITHDRAWAL_ADS } from "./mining";
export { WITHDRAWAL_ADS };
export const AD_ZONE='12414832';
export const AD_SDK='show_12414832';
/** The user's own ads link for withdrawal verification. One tap opens it
 * and records one view. It redirects straight to the destination (a MelBet
 * affiliate page) — no timer or continue button on the page, so there is
 * nothing to wait for after opening it. */
export const WITHDRAWAL_AD_URL='https://uplcm.com/4/8586234';
/** Minimum gap between two recorded withdrawal-link ad views for one player. */
export const LINK_AD_COOLDOWN_MS=10_000;
/** Whether a withdrawal-link ad view may be recorded right now: blocked
 * once the player reached the required count, or while the cooldown from
 * their last recorded view is still running. */
export function canRecordLinkAd(adsWatched:number,lastViewAt:number|null,now=Date.now()):{ok:true}|{ok:false;reason:'capped'|'cooldown'}{
  if((adsWatched ?? 0)>=WITHDRAWAL_ADS)return{ok:false,reason:'capped'};
  if(lastViewAt!=null&&Number.isFinite(lastViewAt)&&now-lastViewAt<LINK_AD_COOLDOWN_MS)return{ok:false,reason:'cooldown'};
  return{ok:true};
}
export type AdPlacement='home'|'tasks'|'games'|'refer'|'servers'|'wallet'|'wallet-verification';
export const AD_PLACEMENTS:readonly AdPlacement[]=['home','tasks','games','refer','servers','wallet','wallet-verification'];
export function isConfirmedAdEvent(event:string,reward:string) { return event==='impression' && (reward==='valued' || reward==='non_valued'); }
export function adPlayConfirmed(previous: {adsWatched: number; extraAttempts?: number}, current: {adsWatched: number; extraAttempts?: number}, placement: AdPlacement) {
  return current.adsWatched > previous.adsWatched && (placement !== 'games' || (current.extraAttempts ?? 0) > (previous.extraAttempts ?? 0));
}
