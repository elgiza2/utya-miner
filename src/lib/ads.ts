export const AD_ZONE='12414832';
export const AD_SDK='show_12414832';
export type AdPlacement='home'|'tasks'|'games'|'refer'|'servers'|'wallet'|'wallet-verification';
export const AD_PLACEMENTS:readonly AdPlacement[]=['home','tasks','games','refer','servers','wallet','wallet-verification'];
export function isConfirmedAdEvent(event:string,reward:string) { return event==='impression' && (reward==='valued' || reward==='non_valued'); }
