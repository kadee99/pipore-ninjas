import { recordedReplays } from "@/server/replays";
import type { Listing } from "@/shared/market";
import Board from "./board";

export const metadata={title:"Market Intelligence · MatchKaro"};
export default function Market(){
  const offers:Listing[]=[];
  for(const replay of recordedReplays()){
    const end=replay.events.at(-1);
    if(end?.type!=="result")continue;
    for(const o of end.result.offers){
      if(!o.modelNormalized.value)continue;
      offers.push({model:o.modelNormalized.value,site:o.domain,url:o.sourceUrl,
        stock:o.stock.value,price:o.pricePkr.value,at:o.checkedAt??replay.capturedAt});
    }
  }
  // Day precision only for the public field report. No synthetic time.
  offers.push(
    {model:"85C8L",site:"lahorecentre.com",url:"https://www.lahorecentre.com/products/tcl-85-sqd-mini-4k-led-tv-85c8l",stock:null,price:1249000,at:"2026-12-12"},
    {model:"85C8L",site:"shandaarbuy.pk",url:"https://shandaarbuy.pk/products/tcl-85-c8l-qd-mini-led-google-tv",stock:"in_stock",price:1137500,at:"2026-12-12"}
  );
  return <Board samples={offers}/>;
}
