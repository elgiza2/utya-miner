import {describe,it,expect} from 'vitest';
import {AD_ZONE,AD_SDK,isConfirmedAdEvent,adPlayConfirmed,WITHDRAWAL_AD_URL,WITHDRAWAL_ADS,LINK_AD_COOLDOWN_MS,canRecordLinkAd} from './ads';
import {WITHDRAWAL_ADS as WITHDRAWAL_ADS_FROM_MINING} from './mining';
import {qualifiesReferral} from './referral-qualification';
describe('requested ad and referral rules',()=>{
 it('uses zone 12414832 and its SDK function',()=>{expect(AD_ZONE).toBe('12414832');expect(AD_SDK).toBe('show_12414832');});
 it('qualifies after account verification without requiring a withdrawal',()=>{expect(qualifiesReferral({verifiedAt:'2026-12-03T18:00:00Z',withdrawn:false})).toBe(true);expect(qualifiesReferral({verifiedAt:null,withdrawn:true})).toBe(false);});
 it('counts confirmed impressions, not clicks',()=>{expect(isConfirmedAdEvent('impression','valued')).toBe(true);expect(isConfirmedAdEvent('impression','non_valued')).toBe(true);expect(isConfirmedAdEvent('click','valued')).toBe(false);});
 it('confirms one added play only when the server reports both the view and extra attempt',()=>{
   const previous={adsWatched:2,extraAttempts:4};
   expect(adPlayConfirmed(previous,{adsWatched:3,extraAttempts:5},'games')).toBe(true);
   expect(adPlayConfirmed(previous,{adsWatched:2,extraAttempts:4},'games')).toBe(false);
   expect(adPlayConfirmed(previous,{adsWatched:3,extraAttempts:4},'games')).toBe(false);
 });
 it('uses the user ads link for withdrawal verification, one hundred views',()=>{
   expect(WITHDRAWAL_AD_URL).toBe('https://uplcm.com/4/8586234');
   expect(WITHDRAWAL_ADS).toBe(100);
   expect(WITHDRAWAL_ADS_FROM_MINING).toBe(100);
   expect(LINK_AD_COOLDOWN_MS).toBe(10_000);
 });
 it('records a link ad view until the cap, with a cooldown after each view',()=>{
   expect(canRecordLinkAd(0,null,20_000)).toEqual({ok:true});
   expect(canRecordLinkAd(99,10_000,20_000)).toEqual({ok:true});
   expect(canRecordLinkAd(99,10_001,20_000)).toEqual({ok:false,reason:'cooldown'});
   expect(canRecordLinkAd(99,10_000,19_999)).toEqual({ok:false,reason:'cooldown'});
   expect(canRecordLinkAd(99,null,20_000)).toEqual({ok:true});
   expect(canRecordLinkAd(100,null,20_000)).toEqual({ok:false,reason:'capped'});
   expect(canRecordLinkAd(101,10_000,20_000)).toEqual({ok:false,reason:'capped'});
 });
});
