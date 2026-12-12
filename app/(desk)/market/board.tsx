"use client";
import { useMemo, useState } from "react";
import { compare, report, stockLabel, action, type Listing, type Pair } from "@/shared/market";
import { pkr,pkt } from "@/components/format";
import { Logo } from "@/components/logo";
import s from "./board.module.css";

function External(){
  return <svg aria-hidden="true" style={{display:"inline",verticalAlign:"middle"}} width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 13 13 3M4 3h9v9"/></svg>;
}
const when=(o:Listing)=>o.at.length===10?"12 Dec 2026":pkt(o.at);
const label=(p:Pair)=>p.gap>0?"Retailer lower":p.gap<0?"Our price lower":"Equal prices";
const key=(p:Pair)=>p.rival.model+"@"+p.rival.site;

function Detail({pair,local}:{pair:Pair;local:boolean}){
  const [copied,setCopied]=useState("");
  const {home,rival,gap}=pair;
  const sources=[home,rival];
  const brief=["TCL "+home.model+" · "+(local?"Imported report":"Saved research"),
    ...sources.map(o=>[o.site,pkr(o.price),stockLabel(o),when(o),o.url].join(" · ")),
    label(pair)+" · "+pkr(Math.abs(gap))+" difference",action(pair),"No adjustment approved."].join("\n");
  return <aside className={s.detail} aria-label="Selected comparison">
    <div className={s.line}><span className={s.kicker}>TCL / {home.model}</span><span>Saved prices</span></div>
    <div className={s.amount}>{pkr(Math.abs(gap))}</div>
    <p>{label(pair)} · {Math.abs(100*gap/home.price).toFixed(1)}% of our price</p>
    {sources.map(o=><div className={s.source} key={o.site}>
      <div className={s.line}><a href={o.url} target="_blank" rel="noreferrer">{o.site} <External/></a><b>{pkr(o.price)}</b></div>
      <div className={s.track}><div style={{width:100*o.price/Math.max(home.price,rival.price)+"%",background:o===home?"#ffbf49":"#90d3b9"}}/></div>
      <div className={s.line}><span>{stockLabel(o)}</span><span>{when(o)}</span></div>
    </div>)}
    <h2>What to do next</h2>
    <p>{action(pair)} No adjustment approved.</p>
    <button className={s.copy} onClick={async()=>{try{await navigator.clipboard.writeText(brief);setCopied("Copied to clipboard")}catch{setCopied("Select the text below")}}}>Copy for manager</button>
    <span role="status">{copied}</span>
    {copied.startsWith("Select")&&<textarea readOnly value={brief} onFocus={e=>e.target.select()}/>}
    {!local&&<a className={s.note} target="_blank" rel="noreferrer" href={home.model==="85C8L"?
      "https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7656689527":
      "https://github.com/kadee99/pipore-ninjas/pull/"+(home.model==="98C7K"?9:8)}>View original research <External/></a>}
  </aside>;
}

export default function Board({samples}:{samples:Listing[]}) {
  const [files,setFiles]=useState<Listing[]|null>(null);
  const [q,query]=useState(""),[filter,select]=useState("All"),[id,pick]=useState("");
  const [error,message]=useState(""),[busy,wait]=useState(false);
  const {pairs,conflicts,all}=useMemo(()=>compare(files??samples),[files,samples]);
  const shown=pairs.filter(p=>(p.home.model+" "+p.rival.site).toLowerCase().includes(q.trim().toLowerCase())&&
    (filter==="All"||filter===label(p)||(filter==="In stock"&&p.rival.stock==="in_stock")));
  const active=shown.find(p=>key(p)===id)??shown[0];
  const lower=pairs.filter(p=>p.gap>0);
  function reset(){query("");select("All");pick("");}
  async function open(list:File[]){
    if(!list.length)return;
    wait(true);message("");
    try{
      if(list.length>2||list.some(f=>f.size>8_000_000))throw Error();
      const data=(await Promise.all(list.map(async f=>report.parse(JSON.parse(await f.text())).offers))).flat();
      setFiles(data);reset();
    }catch{message("Choose one or two original market JSON reports under 8 MB each. The previous view is unchanged.");}
    finally{wait(false);}
  }
  return <main className={s.page}>
    <header className={s.line}>
      <a href="/" className="wordmark"><Logo className="mark"/>MatchKaro</a>
      <a href="/">← Sales desk</a>
    </header>
    <div className={s.line}>
      <div><p className={s.kicker}>LAHORE CENTRE / TCL TELEVISIONS</p>
        <h1>Market intelligence</h1></div>
      <div className={s.tools}>
        {files&&<button disabled={busy} onClick={()=>{setFiles(null);message("");reset()}}>Clear reports</button>}
        <label className={s.load}>Open reports ↑<input className="sr-only" aria-label="Open reports" type="file" accept=".json" multiple disabled={busy}
          onChange={e=>{const list=Array.from(e.target.files??[]);e.target.value="";void open(list)}}/></label>
      </div>
    </div>
    <p className={s.sub}>{files?"Local reports · cleared on refresh":"Selected Olostep research · 12 Dec 2026"} · Historical prices · No live check</p>
    <p className={s.sub}>Open one or two scanner JSON files together. They stay in this tab.</p>
    {error&&<p role="alert">{error}</p>}
    {conflicts>0&&<p role="status">{conflicts} seller and model combinations excluded due to conflicting prices.</p>}
    <div className={s.stats}>
      {[[all.length,"Listings"],[pairs.length,"Comparisons"],[lower.length,"Retailer lower"],[lower.filter(p=>p.rival.stock==="in_stock").length,"Lower & in stock"]].map(([n,title])=>
        <div key={title}><b>{n}</b><span>{title}</span></div>)}
    </div>
    <div className={s.grid}>
      <div className={s.results}>
        <div className={s.search}>
          <input type="search" placeholder="Search model or retailer" aria-label="Search model or retailer" value={q} onChange={e=>query(e.target.value)}/>
          <select aria-label="Filter comparisons" value={filter} onChange={e=>select(e.target.value)}>
            {["All","Retailer lower","In stock","Equal prices","Our price lower"].map(v=><option key={v} value={v}>{v==="All"?"All comparisons":v==="In stock"?"Retailer in stock":v}</option>)}
          </select>
        </div>
        <div className={s.caption}><span aria-live="polite">{shown.length} of {pairs.length} comparisons</span><span>Price difference</span></div>
        <div className={s.rows}>
          {shown.map(p=><button key={key(p)} className={s.row} aria-pressed={p===active}
            onClick={()=>{pick(key(p));if(window.innerWidth<900)document.getElementById("selection")?.scrollIntoView({block:"start"})}}>
            <span><b>{p.home.model}</b><small>{p.rival.site}</small></span>
            <span><b>{pkr(Math.abs(p.gap))}</b><small>{label(p)}</small></span>
          </button>)}
          {!shown.length&&<p className={s.empty}>{pairs.length?"No matching comparisons.":"No exact pairs with consistent prices."} <button onClick={reset}>Clear filters</button></p>}
        </div>
      </div>
      <div id="selection">{active&&<Detail key={key(active)+active.rival.at+active.home.at} pair={active} local={!!files}/>}</div>
    </div>
    <details><summary>Browse all {all.length} source listings</summary>
      {all.filter(o=>(o.model+" "+o.site).toLowerCase().includes(q.trim().toLowerCase())).map(o=>
        <div key={o.url} className={s.item}><a href={o.url} target="_blank" rel="noreferrer">{o.model} · {o.site} <External/></a><span>{o.price?pkr(o.price):"Price unknown"} · {stockLabel(o)} · {when(o)}</span></div>)}
    </details>
  </main>;
}
