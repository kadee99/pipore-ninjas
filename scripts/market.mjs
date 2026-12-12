// Node 24. Run from repository root. No arguments = no requests.
// See docs/market.md. This is a separate local research budget, never a web route.
import { registerHooks } from 'node:module';
import { mkdirSync, readFileSync, existsSync, writeFileSync, unlinkSync, appendFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { productUrl, retailers } from '../shared/contract.ts';

const hooks = registerHooks({ resolve(spec, ctx, next) {
  return next(['./example','./decision','../shared/contract'].includes(spec) ? spec+'.ts' : spec, ctx);
}});
const {product,schema,parseObject} = await import('../server/extract.ts');
hooks.deregister();
const [who,mode,limit,...rest] = process.argv.slice(2);
const store = 'lahorecentre.com';
const sites = retailers.filter((_,i)=>i%2===(who==='karem'?0:1));
const root = '.local/market';
const log = root+'/requests.jsonl';
const lock = root+'/running.lock';
const report = root+'/'+who+'.json';
const digest = value => createHash('sha256').update(value).digest('hex');
const domain = u => new URL(u).hostname.replace(/^www\./,'');
const labels = ['karem','ahmad'];
const ceiling = who==='karem'?5472:5500;
const safe = msg => { throw new Error(msg); };
const tasks = new Map();
let token, initial, left, cap, spent=0, calls=0, misses=0;

function save() {
  const offers=[...tasks.values()].map(t=>t.data?.offer).filter(Boolean);
  const prices=offers.filter(o=>o.price && o.site===store);
  const matches=[];
  for(const o of offers) {
    if(!o.price || !sites.includes(o.site)) continue;
    const refs=prices.filter(p=>p.model===o.model);
    if(new Set(refs.map(p=>p.price)).size!==1) continue;
    matches.push({model:o.model,store:refs[0],retailer:o,storeMinusRetailerPkr:refs[0].price-o.price});
  }
  matches.sort((a,b)=>b.storeMinusRetailerPkr-a.storeMinusRetailerPkr);
  const summary={owner:who,observations:offers.length,comparisons:matches.length,
    lower:matches.filter(m=>m.storeMinusRetailerPkr>0).length,requestsThisSession:calls,
    observedDebitThisSession:spent,remainingAtLastCheck:left};
  writeFileSync(report,JSON.stringify({summary,notice:'Observations only. Check stock, variant, seller and policy. No approvals.',
    matches,offers,manualReview:[...tasks.values()].filter(t=>t.data?.review).map(t=>t.data.review)},null,2),{mode:0o600});
  return summary;
}
async function api(path,body) {
  const response=await fetch('https://api.olostep.com/'+path,{
    method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(125000),
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:body?JSON.stringify(body):undefined
  });
  if(!response.ok) safe('Provider HTTP '+response.status+'. Review usage before continuing.');
  const d=await response.json();
  if(!d||d.error||d.success===false) safe('Provider returned an error. Check usage.');
  return d;
}
async function balance() {
  const d=await api('user/credits/info');
  const valid=Number.isSafeInteger(d.credits) && d.credits>=0;
  // Olostep uses SUB_BASE when there is no active subscription.
  // A plan marker alone cannot establish refill settings or credit origin.
  const base=d.active_subscription==null || d.active_subscription?.id==='SUB_BASE';
  const allowed=d.allow_usage===true;
  if(mode==='--balance'){
    console.log('Available credits:',valid?d.credits:'unknown');
    console.log('Usage permission:',allowed?'allowed':d.allow_usage===false?'denied':'unknown');
    console.log('Plan check:',base?'base or no subscription':'non-base or unrecognized');
    console.log('Research requests sent: 0. Verify free credits and auto-refill separately.');
  }
  if(!valid)safe('Cannot confirm a nonnegative integer balance. Stop.');
  if(!base)safe('Cannot confirm base plan. Research blocked.');
  if(!allowed && d.credits!==0)safe('Cannot confirm usage permission. Research blocked.');
  if(mode==='--balance' && d.credits===0)console.log('No available credits. Stop.');
  return d.credits;
}
function journal(row) {
  appendFileSync(log,JSON.stringify(row)+'\n',{mode:0o600,flush:true});
  tasks.set(row.id,row);
}
async function run(kind,body,cost,extract) {
  const id=digest(JSON.stringify([kind,body]));
  if(tasks.has(id))return tasks.get(id).data;
  if(Math.min(cap-spent,left)<cost)return;
  if(calls && await balance()!==left)safe('Balance changed outside this job. Check dashboard.');
  journal({id,kind,time:new Date().toISOString(),pending:true});
  calls++;
  const response=await api('v1/'+kind,body);
  const data=extract(response);
  const billed=response.credits_consumed??response.result?.credits_consumed;
  let after=await balance();
  for(let i=0;i<3 && after===left;i++){ await sleep(1500); after=await balance(); }
  const delta=left-after;
  journal({id,kind,time:new Date().toISOString(),cost,delta,billed,data});
  left=after;spent+=delta;
  const summary=save();
  console.log(kind,delta,'debited,',left,'remaining,',summary.comparisons,'comparisons');
  if(delta<=0||delta>cost||(billed!=null && billed!==delta))
    safe('Usage and estimate did not reconcile. Check dashboard before resuming.');
  if(kind==='searches') {
    misses=data.links.length?0:misses+1;
    if(misses>=5)safe('Five empty searches in a row. Review coverage first.');
  }
  return data;
}
function links(raw,site) {
  if(!Array.isArray(raw))safe('Unexpected discovery format. Review usage.');
  return [...new Set(raw.map(x=>productUrl(typeof x==='string'?x:x?.url,site===store))
    .filter(u=>u && domain(u)===site && !u.includes('?')))];
}
async function search(site,term){
  const data=await run('searches',{query:'site:'+site+(site===store?'/products':'')+' TCL '+term+' TV price Pakistan'},15,
    d=>({links:links(d.result?.links,site)}));
  return data?.links||[];
}
async function read(url,plain=false){
  const body=plain?{url_to_scrape:url,formats:['markdown']}:
    {url_to_scrape:url,formats:['markdown','json'],llm_extract:{schema}};
  return run('scrapes',body,plain?1:10,d=>{
    const r=d.result||{}, at=new Date().toISOString();
    const final=r.metadata?.final_url??r.final_url;
    const md=String(r.markdown_content||'');
    const site=domain(url);
    if(final && productUrl(String(final),site===store)!==url)return {review:{url,at,reason:'redirect'}};
    if(plain)return {review:{url,at,hasTvHeading:/^# .*TCL.*(TV|LED)/im.test(md),reason:'heading audit only'}};
    try{
      const p=product(url,md,parseObject(r.json_content),'market',site===store?'store':'competitor','listing').p;
      return {offer:{url,site,at,model:p.modelNormalized.value,price:p.pricePkr.value,stock:p.stock.value}};
    }catch{return {review:{url,at,reason:'unverified'}};}
  });
}
async function market(){
  const catalogue=new Set();
  const candidates=new Set();
  const mapped=await run('maps',{url:'https://www.lahorecentre.com',include_urls:['/products/**'],search_query:'TCL',top_n:100},1,
    d=>({links:links(d.urls,store)}));
  function include(urls){for(const u of urls)if(!/(?:^|[-_/])(?:tac|ac|air-conditioner|inverter|ton|\d+(?:-\d+)?-?ton)(?:[-_/]|$)/i.test(u)&&/tcl/i.test(u)&&/(tv|led|television|\d{2}-?[a-z]\d)/i.test(u))catalogue.add(u);}
  include(mapped?.links||[]);
  if(!catalogue.size)include(await search(store,'4K'));
  const seen=new Set();
  async function scan(){
    for(const url of catalogue){
      candidates.add(url);
      const ref=(await read(url))?.offer;
      if(!seen.size && candidates.size>=4 && !ref?.price)safe('No usable store prices. Inspect local report.');
      if(!ref?.price||seen.has(ref.model))continue;
      seen.add(ref.model);
      for(const site of sites){
        const found=(await search(site,'"'+ref.model+'"')).filter(u=>u.toUpperCase().replace(/[^A-Z0-9]/g,'').includes(ref.model));
        for(const u of found)candidates.add(u);
        for(const u of found.slice(0,2)){
          const offer=(await read(u))?.offer;
          if(offer?.model===ref.model && offer.price)break;
        }
      }
    }
  }
  await scan();
  if(!seen.size && mode==='--pilot')safe('No usable store prices. Inspect local report.');
  for(const size of [43,50,55,65,75,85,98,40,32]){
    if(Math.min(cap-spent,left)<25)break;
    include(await search(store,size+' inch'));
    await scan();
  }
  if(mode==='--live' && left<15){
    // Audit only previously unread leads. Never repeat a paid read just to exhaust a balance.
    for(const url of candidates){
      if(!left||spent>=cap)break;
      if([...tasks.values()].some(t=>t.data?.offer?.url===url||t.data?.review?.url===url))continue;
      await read(url,true);
    }
  }
}
async function main(){
  if(!labels.includes(who)||!['--balance','--pilot','--live','--skip-pending'].includes(mode)||rest.length||
    (['--live','--skip-pending'].includes(mode)?!/^[1-9]\d{0,3}$/.test(limit||''):limit!==undefined))
    return console.log('Offline. Use node scripts/market.mjs karem|ahmad --balance, --pilot or --live LIMIT. Recovery only: --skip-pending VERIFIED_BALANCE. Read docs/market.md first.');
  if(existsSync('.env.local'))process.loadEnvFile('.env.local');
  token=process.env.OLOSTEP_API_KEY;
  if(!token||process.env.VERCEL)safe('Local key required.');
  if(mode==='--balance')return balance();
  if(process.env.MATCHKARO_LIVE!=='1'||process.env.MARKET_FREE_ONLY!=='1')
    safe('Confirm free credits only and auto-refill OFF. See docs/market.md.');
  const recovery=mode==='--skip-pending';
  if(recovery && (!existsSync(log)||!existsSync(root+'/owner')))safe('Recovery needs the original checkout.');
  mkdirSync(root,{recursive:true,mode:0o700});
  writeFileSync(lock,who,{flag:'wx',mode:0o600});
  try{
    const original=existsSync(log)?readFileSync(log,'utf8'):'';
    if(original && !original.endsWith('\n'))safe('Recovery blocked by truncated journal.');
    for(const row of original.trim().split('\n').filter(Boolean)){
      const t=JSON.parse(row);tasks.set(t.id,t);
    }
    const owner=root+'/owner';
    if(!existsSync(owner))writeFileSync(owner,who,{flag:'wx'});
    if(readFileSync(owner,'utf8')!==who)safe('Use one owner per checkout.');
    const pending=[...tasks.values()].filter(t=>t.pending);
    if(recovery){
      const item=pending[0];
      if(pending.length!==1||item.pending!==true||!/^([a-f0-9]{64})$/.test(item.id)||
        !['searches','maps','scrapes'].includes(item.kind)||
        JSON.stringify(item)!==original.trim().split('\n').at(-1).trim())
        safe('Recovery requires exactly one final pending request.');
      const current=await balance();
      if(current!==Number(limit)||current>ceiling)safe('Recovery balance mismatch. Review account history.');
      // Never invent a zero charge. Preserve the request and suppress re-dispatch by ID.
      writeFileSync(root+'/before-skip-'+item.id+'.jsonl',original,{flag:'wx',mode:0o600,flush:true});
      journal({id:item.id,kind:item.kind,time:new Date().toISOString(),skipped:true,delta:null,
        reason:'operator reviewed usage, skipped without retry'});
      console.log('Skipped one pending',item.kind,'request. Original backed up. No research requests sent.');
      return;
    }
    if(pending.length)safe('Interrupted request. Review the ledger and dashboard before any more work.');
    if(mode==='--pilot' && tasks.size)safe('Pilot already started. Inspect the private report.');
    left=initial=await balance();
    if(initial>ceiling)safe('Balance exceeds the expected promotional allocation.');
    cap=mode==='--pilot'?Math.min(70,left):Number(limit);
    if(cap>initial)safe('Requested limit exceeds current balance. Check --balance.');
    if(mode==='--live' && ![...tasks.values()].some(t=>t.data?.offer?.site===store && t.data.offer.price))
      safe('Run a pilot and check the price evidence first.');
    await market();
    console.log(save());
  }finally{unlinkSync(lock);}
}
main().catch(e=>{
  console.error(/^(Recovery |Provider |Cannot |Balance |Usage |Five |Unexpected discovery|No usable|Local key|Confirm free|Use one|Interrupted request|Requested limit|Run a pilot|Pilot already)/.test(e.message)?e.message:'Stopped. Check connectivity, local lock and usage. No automatic retry.');
  process.exitCode=1;
});
