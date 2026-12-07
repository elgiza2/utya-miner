import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { beginAd } from '@/lib/ads.functions';
import { readMining } from '@/lib/lumi-economy.functions';
import { AD_SDK,type AdPlacement } from '@/lib/ads';
import { getWebApp } from '@/lib/telegram';
export function useAds(placement:AdPlacement) {
  const [busy,setBusy]=useState(false),[pending,setPending]=useState(false);
  const start=useServerFn(beginAd),read=useServerFn(readMining),client=useQueryClient();
  const showAd=async()=>{
    if(busy)return;const initData=getWebApp()?.initData ?? '';
    const sdk=(window as unknown as Record<string,((options:{ymid:string;requestVar:string})=>Promise<unknown>)|undefined>)[AD_SDK];
    if(!sdk)throw new Error('Ads are unavailable right now. Try again.');
    if(!initData)throw new Error('Open Utya from Telegram to watch rewarded ads.');
    setBusy(true);setPending(false);
    try {const view=await start({data:{initData,placement}});const previous=client.getQueryData<{adsWatched:number}>(['lumi-mining'])?.adsWatched ?? 0;await sdk({ymid:view.id,requestVar:placement});
      // The SDK completion alone cannot authorize a financial entitlement.
      for(let attempt=0;attempt<6;attempt++){const state=await read({data:{initData}});client.setQueryData(['lumi-mining'],state);if(state.adsWatched>previous){toast.success('Ad confirmed.');return;}await new Promise(resolve=>setTimeout(resolve,1500));}
      setPending(true);toast.info('Ad completed. Waiting for Monetag confirmation.');
    }finally{setBusy(false);}
  };
  return {busy,pending,showAd};
}
