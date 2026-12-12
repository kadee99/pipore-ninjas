import { z } from "zod";
import { productUrl } from "./contract";

const store = "lahorecentre.com";
const observation = z.object({
  model: z.string().regex(/^\d{2,3}[A-Z]\d[A-Z0-9]{1,10}$/),
  price: z.number().int().min(10000).max(5000000).nullable(),
  stock: z.enum(["in_stock","out_of_stock","limited","call_to_confirm"]).nullable(),
  site: z.string().max(80), at: z.iso.datetime(),
  url: z.string().max(800)
}).refine(o => !!o.url && !o.url.includes("?") &&
  productUrl(o.url,o.site===store)===o.url &&
  new URL(o.url).hostname.replace(/^www\./,"")===o.site);
export type Listing = z.infer<typeof observation>;
export type Entry = Listing & {price:number};
export type Pair = {home:Entry; rival:Entry; gap:number};
export const report = z.object({offers:z.array(observation).min(1).max(5000)});
export const stockLabel = (o: Listing) => ({
  in_stock:"In stock", out_of_stock:"Out of stock", limited:"Limited stock",
  call_to_confirm:"Call to confirm", unknown:"Stock unknown"
})[o.stock??"unknown"];

export function compare(offers: Listing[]) {
  // Only the latest reading of each URL counts. Never trust file-supplied matches or gaps.
  const latest=new Map<string, Listing>();
  for(const o of offers){
    const old=latest.get(o.url);
    if(!old || Date.parse(o.at)>=Date.parse(old.at))latest.set(o.url,o);
  }
  const groups=new Map<string,Entry[]>();
  for(const o of latest.values()){
    if(o.price===null)continue;
    const k=o.model+"@"+o.site;
    const list=groups.get(k)??[];
    list.push({...o,price:o.price});
    groups.set(k,list);
  }
  const resolved=new Map<string,Entry>();
  let conflicts=0;
  for(const [key,list] of groups){
    if(new Set(list.map(o=>o.price)).size>1){conflicts++;continue;}
    const item=list.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))[0];
    resolved.set(key,new Set(list.map(o=>o.stock)).size>1?{...item,stock:null}:item);
  }
  const pairs:Pair[]=[];
  for(const rival of resolved.values()){
    const home=resolved.get(rival.model+"@"+store);
    if(home && rival.site!==store)pairs.push({home,rival,gap:home.price-rival.price});
  }
  pairs.sort((a,b)=>b.gap-a.gap||a.rival.site.localeCompare(b.rival.site));
  return {pairs,conflicts,all:[...latest.values()]};
}
export function action({gap,rival,home}:Pair){
  if(home.stock==="out_of_stock")return "Check replenishment or offer another TV. The store listing showed sold out.";
  if(gap===0)return "The listed prices match. Confirm availability and delivery before quoting.";
  if(gap<0)return "Our listed price was lower. Confirm the terms and show the shopper both sources.";
  if(rival.stock!=="in_stock")return "Confirm the competing offer is available before asking for a price review.";
  return "Ask a manager to verify the variant, dealer authorization and promotion terms. Confirm stock at both stores.";
}
