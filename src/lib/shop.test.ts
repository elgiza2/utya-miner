import { describe, expect, it } from 'vitest';
import { LUCK_PRODUCTS, SHOP_PRODUCTS, boxAttempts, isBoostProduct, isCustomProduct, isLuckProduct, luckProductBox, luckProductBoxCount, productTicketCount, shopDelivery } from './shop';
import { initialMiningState, nextSessionReward } from './mining';
import { matchTonPayment } from './ton-payment';
describe('approved TON store rules',()=>{
  it('charges 0.2 TON per box',()=>expect(SHOP_PRODUCTS.find(p=>p.id==='box')?.ton).toBe(0.2));
  it('charges 0.1 TON per five tickets',()=>expect(SHOP_PRODUCTS.find(p=>p.id==='tickets')?.ton).toBe(0.1));
  it('charges 0.5 TON for a 24-hour boost',()=>expect(SHOP_PRODUCTS.find(p=>p.id==='boost')?.ton).toBe(0.5));
  it('charges 0.05 TON for a 2-ticket duo and 0.35 TON for a 20-ticket vault',()=>{
    expect(SHOP_PRODUCTS.find(p=>p.id==='tickets-2')?.ton).toBe(0.05);
    expect(SHOP_PRODUCTS.find(p=>p.id==='tickets-20')?.ton).toBe(0.35);
    // The vault is the cheapest per ticket; the duo is the dearest.
    expect(0.35 / 20).toBeLessThan(0.1 / 5);
    expect(0.1 / 5).toBeLessThan(0.05 / 2);
  });
  it('charges 0.3 TON for a 12-hour boost and 0.9 TON for a 48-hour boost',()=>{
    expect(SHOP_PRODUCTS.find(p=>p.id==='boost-12h')?.ton).toBe(0.3);
    expect(SHOP_PRODUCTS.find(p=>p.id==='boost-48h')?.ton).toBe(0.9);
    // 48h is cheaper than two 24h boosts.
    expect(0.9).toBeLessThan(2 * 0.5);
  });
  it('charges 0.45 TON for the starter bundle (worth 0.58 TON separately)',()=>{
    expect(SHOP_PRODUCTS.find(p=>p.id==='starter')?.ton).toBe(0.45);
    // 10 tickets (0.2 at pack rate) + 12h boost (0.3) + Silver open (0.08).
    expect(0.2 + 0.3 + 0.08).toBeCloseTo(0.58);
    expect(0.45).toBeLessThan(0.58);
  });
  it('routes 12h/48h boosts and the starter bundle through the custom delivery path, never the frozen RPC',()=>{
    expect(isCustomProduct('boost-12h')).toBe(true);
    expect(isCustomProduct('boost-48h')).toBe(true);
    expect(isCustomProduct('starter')).toBe(true);
    expect(isCustomProduct('boost')).toBe(false);
    expect(isCustomProduct('tickets')).toBe(false);
    expect(shopDelivery('boost-12h')).toBe('custom');
    expect(shopDelivery('starter')).toBe('custom');
    expect(shopDelivery('box')).toBe('frozen');
    expect(shopDelivery('boost')).toBe('frozen');
  });
  it('treats every boost-granting product as a boost product for the active-boost guard',()=>{
    expect(isBoostProduct('boost')).toBe(true);
    expect(isBoostProduct('boost-12h')).toBe(true);
    expect(isBoostProduct('boost-48h')).toBe(true);
    expect(isBoostProduct('starter')).toBe(true);
    expect(isBoostProduct('tickets')).toBe(false);
    expect(isBoostProduct('gold-bundle')).toBe(false);
  });
  it('grants the right ticket counts for pure ticket products',()=>{
    expect(productTicketCount('tickets-2')).toBe(2);
    expect(productTicketCount('tickets')).toBe(5);
    expect(productTicketCount('tickets-20')).toBe(20);
    expect(productTicketCount('box')).toBe(0);
    expect(productTicketCount('boost')).toBe(0);
  });
  it('prices every luck box with TON on the same ladder as the box tiers, plus the Gold bundle',()=>{
    expect(LUCK_PRODUCTS.find(p=>p.id==='wooden-box')?.ton).toBe(0.02);
    expect(LUCK_PRODUCTS.find(p=>p.id==='bronze-box')?.ton).toBe(0.04);
    expect(LUCK_PRODUCTS.find(p=>p.id==='silver-box')?.ton).toBe(0.08);
    expect(LUCK_PRODUCTS.find(p=>p.id==='gold-box')?.ton).toBe(0.15);
    expect(LUCK_PRODUCTS.find(p=>p.id==='diamond-box')?.ton).toBe(0.2);
    expect(LUCK_PRODUCTS.find(p=>p.id==='mythic-box')?.ton).toBe(0.5);
    expect(LUCK_PRODUCTS.find(p=>p.id==='gold-bundle')?.ton).toBe(0.4);
    // The bundle is cheaper than three single Gold opens.
    expect(0.4).toBeLessThan(3 * 0.15);
    expect(LUCK_PRODUCTS.find(p=>p.id==='spin')?.ton).toBe(0.1);
    expect(isLuckProduct('gold-bundle')).toBe(true);
    expect(isLuckProduct('wooden-box')).toBe(true);
    expect(isLuckProduct('tickets')).toBe(false);
    expect(luckProductBox('wooden-box')).toBe('wooden');
    expect(luckProductBox('gold-bundle')).toBe('gold');
    expect(luckProductBox('diamond-box')).toBe('diamond');
    expect(luckProductBox('spin')).toBeNull();
    expect(luckProductBoxCount('gold-bundle')).toBe(3);
    expect(luckProductBoxCount('gold-box')).toBe(1);
  });
  it('delivers 5/10/20 tickets with 70/25/5 probability intervals',()=>{
    expect([0,.6999,.7,.9499,.95,.9999].map(boxAttempts)).toEqual([5,5,10,10,20,20]);
  });
  it('doubles the base mining rate only during the paid 24 hours',()=>{
    const state={...initialMiningState(0),boostUntil:86400000};
    expect(nextSessionReward(state,86399999)).toBe(1);
    expect(nextSessionReward(state,86400000)).toBe(.5);
  });
  it('does not increase the existing daily cap with a paid boost',()=>expect(nextSessionReward({...initialMiningState(0),minedToday:2.4,boostUntil:86400000},1)).toBeCloseTo(.1));
});
const event=(amount=200000000,comment='utya-shop:order',status='ok',inProgress=false)=>({events:[{event_id:'hash',timestamp:100,in_progress:inProgress,actions:[{type:'TonTransfer',status,TonTransfer:{recipient:{address:'0:receiver'},amount,comment}}]}]});
describe('confirmed TON payment matching',()=>{
  it('accepts the correct confirmed recipient, amount, comment and time',()=>expect(matchTonPayment(event(),'0:receiver',200000000,'utya-shop:order',99)).toBe('hash'));
  it('rejects underpayments',()=>expect(matchTonPayment(event(100000000),'0:receiver',200000000,'utya-shop:order',99)).toBeNull());
  it('rejects another order comment',()=>expect(matchTonPayment(event(200000000,'other'),'0:receiver',200000000,'utya-shop:order',99)).toBeNull());
  it('rejects a different recipient',()=>expect(matchTonPayment(event(),'0:other',200000000,'utya-shop:order',99)).toBeNull());
  it('rejects unconfirmed transfers',()=>expect(matchTonPayment(event(200000000,'utya-shop:order','ok',true),'0:receiver',200000000,'utya-shop:order',99)).toBeNull());
  it('rejects failed transfers',()=>expect(matchTonPayment(event(200000000,'utya-shop:order','failed'),'0:receiver',200000000,'utya-shop:order',99)).toBeNull());
  it('rejects old transfers',()=>expect(matchTonPayment(event(),'0:receiver',200000000,'utya-shop:order',101)).toBeNull());
});