// Node 24. Run from repository root. Owner: Ahmad only. See docs/market.md and issue #1.
// Follow-up coverage for Ahmad's four retailers after `market.mjs ahmad --live` finished.
// No arguments = offline plan from the private report: no requests, no key needed.
// Paid mode is opt-in: node scripts/ahmad-coverage.mjs --live VERIFIED_BALANCE
//
// Work, in priority order, each a one-credit plain page read unless stated:
//   1. Fine Services Store: one catalogue map (1). If it finds no TCL TV page, one generic
//      search (15). Then read pages whose model Lahore Centre has a price for (max 2 per model).
//   2. LED Mart pages from the report with no price or no stock.
//   3. Shophive pages from the report with no price.
//   4. Lahore Centre pages in a comparison whose stock is unknown.
// A plain read is a different request from the structured read already made, so nothing is
// repeated. Identical requests already in either ledger are skipped. No retries. No loop to zero.
import { registerHooks } from 'node:module';
import { mkdirSync, readFileSync, existsSync, writeFileSync, unlinkSync, appendFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { productUrl } from '../shared/contract.ts';

const hooks = registerHooks({ resolve(spec, ctx, next) {
  return next(['./example','./decision','../shared/contract'].includes(spec) ? spec+'.ts' : spec, ctx);
}});
const { product } = await import('../server/extract.ts');
hooks.deregister();

const [mode, limit, ...rest] = process.argv.slice(2);
const root = '.local/market';
const source = root+'/ahmad.json';
const marketLog = root+'/requests.jsonl';
const log = root+'/coverage.jsonl';
const lock = root+'/coverage.lock';
const out = root+'/ahmad-coverage.json';
const store = 'lahorecentre.com', fss = 'fineservicesstore.com';
const ceiling = 172; // Agreed maximum for this follow-up only.
const digest = v => createHash('sha256').update(v).digest('hex');
const domain = u => new URL(u).hostname.replace(/^www\./,'');
const norm = s => String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const safe = msg => { throw new Error(msg); };
const tasks = new Map();
const scanned = new Set();
let token, left, cap, spent = 0, calls = 0;

const plainBody = url => ({ url_to_scrape: url, formats: ['markdown'] });
const id = (kind, body) => digest(JSON.stringify([kind, body]));

/** Build the deterministic work list from the private report. Exported for tests. */
export function plan(report) {
  const offers = report.offers || [], matches = report.matches || [];
  const priced = new Map();
  for (const o of offers) if (o.site === store && o.price) priced.set(o.model, o.price);
  const reads = [], seen = new Set();
  const add = (url, why) => {
    const expected = why.startsWith('ledmart') ? 'ledmart.pk' : why.startsWith('shophive') ? 'shophive.com' : store;
    const u = productUrl(url, expected === store);
    if (u && domain(u) === expected && !u.includes('?') && !seen.has(u)) { seen.add(u); reads.push({ url: u, why }); } };
  for (const o of offers) if (o.site === 'ledmart.pk' && (o.price == null || o.stock == null)) add(o.url, o.price == null ? 'ledmart price' : 'ledmart stock');
  for (const o of offers) if (o.site === 'shophive.com' && o.price == null) add(o.url, 'shophive price');
  for (const m of matches) if (m.store.stock == null) add(m.store.url, 'store stock');
  const fssDone = offers.some(o => o.site === fss);
  return { priced, reads, fss: !fssDone,
    maxCost: (fssDone ? 0 : 1 + 15 + 2 * priced.size) + reads.length,
    counts: reads.reduce((a, r) => (a[r.why] = (a[r.why] || 0) + 1, a), {}) };
}

/** Short, contact-free text for the stock line and every price seen. Exported for tests. */
export function evidence(md) {
  const clean = s => s.replace(/\+?\d[\d\s-]{8,}\d/g, '[number]').replace(/\S+@\S+/g, '[email]').replace(/\s+/g, ' ').trim().slice(0, 140);
  const lines = String(md).split(/^## |^Related products|^You may also like/im)[0].split('\n');
  const stockLine = lines.find(l => /\b(in stock|out of stock|sold out|available on request|pre-?order|back ?order)\b/i.test(l));
  const stock = !stockLine ? null : /out of stock|sold out/i.test(stockLine) ? 'out_of_stock'
    : /available on request|pre-?order|back ?order/i.test(stockLine) ? 'on_request' : 'in_stock';
  const prices = [...new Set([...String(md).matchAll(/(?:Rs\.?|PKR|₨)\s*([0-9][0-9,]{3,10})(?:\.00)?/gi)].map(m => +m[1].replaceAll(',', '')))]
    .filter(n => n >= 10000 && n <= 5000000).slice(0, 6);
  return { stock, stockExcerpt: stockLine ? clean(stockLine) : null, pricesSeen: prices };
}

function save() {
  const reads = [...tasks.values()].map(t => t.data).filter(d => d && d.url);
  const report = existsSync(source) ? JSON.parse(readFileSync(source, 'utf8')) : { offers: [] };
  const priced = plan(report).priced;
  const comparisons = reads.filter(r => r.site === fss && r.price && priced.has(r.model))
    .map(r => ({ model: r.model, retailer: r, storePricePkr: priced.get(r.model), storeMinusRetailerPkr: priced.get(r.model) - r.price }));
  const summary = { owner: 'ahmad', reads: reads.length, fssPages: reads.filter(r => r.site === fss).length,
    fssComparisons: comparisons.length, pricesRecovered: reads.filter(r => r.site !== store && r.price).length,
    explicitStock: reads.filter(r => r.stock).length, requestsThisSession: calls, observedDebitThisSession: spent, remainingAtLastCheck: left };
  writeFileSync(out, JSON.stringify({ summary, notice: 'Observations only. One-credit text reads parsed with the desk rules. No approvals.', comparisons, reads }, null, 2), { mode: 0o600 });
  return summary;
}

async function api(path, body) {
  const response = await fetch('https://api.olostep.com/'+path, {
    method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(125000),
    headers: { Authorization: 'Bearer '+token, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined });
  if (!response.ok) safe('Provider HTTP '+response.status+'. Review usage before continuing.');
  const d = await response.json();
  if (!d || d.error || d.success === false) safe('Provider returned an error. Check usage.');
  return d;
}
async function balance() {
  const d = await api('user/credits/info');
  if (!Number.isSafeInteger(d.credits) || d.credits < 0) safe('Cannot confirm a nonnegative integer balance. Stop.');
  if (d.allow_usage !== true && d.credits !== 0) safe('Cannot confirm usage permission. Stop.');
  if (!(d.active_subscription == null || d.active_subscription?.id === 'SUB_BASE')) safe('Cannot confirm base plan. Stop.');
  return d.credits;
}
function journal(row) { appendFileSync(log, JSON.stringify(row)+'\n', { mode: 0o600, flush: true }); tasks.set(row.id, row); }

async function run(kind, body, cost, extract) {
  const key = id(kind, body);
  if (tasks.has(key)) return tasks.get(key).data;
  if (scanned.has(key)) return null;
  if (Math.min(cap - spent, left) < cost) return null;
  if (await balance() !== left) safe('Balance changed outside this job. Check dashboard.');
  journal({ id: key, kind, time: new Date().toISOString(), pending: true });
  calls++;
  const response = await api('v1/'+kind, body);
  const data = extract(response);
  const billed = response.credits_consumed ?? response.result?.credits_consumed;
  let after = await balance();
  for (let i = 0; i < 3 && after === left; i++) { await sleep(1500); after = await balance(); }
  const delta = left - after;
  journal({ id: key, kind, time: new Date().toISOString(), cost, delta, billed, data });
  left = after; spent += delta;
  const s = save();
  console.log(kind, delta, 'debited,', left, 'remaining,', s.reads, 'reads');
  if (delta <= 0 || delta > cost || (billed != null && billed !== delta)) safe('Usage and estimate did not reconcile. Check dashboard before resuming.');
  return data;
}

async function read(url, why) {
  return run('scrapes', plainBody(url), 1, d => {
    const r = d.result || {}, md = String(r.markdown_content || ''), at = new Date().toISOString(), site = domain(url);
    const final = r.metadata?.final_url ?? r.final_url;
    if (final && productUrl(String(final), site === store) !== url) return { url, site, at, why, reason: 'redirect' };
    const e = evidence(md);
    try {
      const p = product(url, md, {}, 'cov', site === store ? 'store' : 'competitor', 'cov').p;
      return { url, site, at, why, model: p.modelNormalized.value, price: p.pricePkr.value, priceStatus: p.pricePkr.status,
        stock: p.stock.value, stockExcerpt: p.stock.value === e.stock ? e.stockExcerpt : null, pricesSeen: e.pricesSeen };
    } catch (err) { return { url, site, at, why, reason: 'unverified product', stock: null, pricesSeen: e.pricesSeen }; }
  });
}

async function coverage(work) {
  if (work.fss) {
    const tv = u => /tcl/i.test(u) && !/(^|[-/])(ac|tac)[-/]|ton|inverter-ac|washing|fridge|refrigerator/i.test(u);
    const keep = raw => [...new Set((Array.isArray(raw) ? raw : []).map(x => productUrl(typeof x === 'string' ? x : x?.url))
      .filter(u => u && domain(u) === fss && !u.includes('?') && tv(u)))];
    let found = (await run('maps', { url: 'https://'+fss, search_query: 'TCL', top_n: 100 }, 1, d => ({ links: keep(d.urls) })))?.links || [];
    if (!found.length) found = (await run('searches', { query: 'site:'+fss+' TCL LED TV price Pakistan' }, 15, d => ({ links: keep(d.result?.links) })))?.links || [];
    const per = new Map();
    for (const u of found) {
      const model = [...work.priced.keys()].find(m => norm(u).includes(m));
      if (!model || (per.get(model) || 0) >= 2) continue;
      per.set(model, (per.get(model) || 0) + 1);
      await read(u, 'fss page');
    }
  }
  for (const r of work.reads) await read(r.url, r.why);
}

async function main() {
  if (!(mode === undefined || (mode === '--live' && /^[1-9]\d{0,3}$/.test(limit || ''))) || rest.length)
    return console.log('Use: node scripts/ahmad-coverage.mjs (offline plan) or --live VERIFIED_BALANCE.');
  if (!existsSync(source)) safe('Private report missing. Run on the original scanner checkout.');
  const work = plan(JSON.parse(readFileSync(source, 'utf8')));
  // Never send a request the scanner already sent in identical form.

  if (!existsSync(marketLog)) safe('Private report ledger missing. Stop.');
  for (const row of readFileSync(marketLog, 'utf8').trim().split('\n').filter(Boolean)) scanned.add(JSON.parse(row).id);
  work.reads = work.reads.filter(r => !scanned.has(id('scrapes', plainBody(r.url))));
  work.counts = work.reads.reduce((a,r) => (a[r.why]=(a[r.why]||0)+1,a),{});
  work.maxCost = Math.min(ceiling, work.reads.length + (work.fss ? 16 + 2 * work.priced.size : 0));
  if (mode === undefined) {
    console.log('Offline plan. No requests sent.');
    console.log('Fine Services Store discovery:', work.fss ? 'map 1, fallback search 15, up to 2 reads per priced store model' : 'already covered');
    console.log('Reads:', work.reads.length, JSON.stringify(work.counts));
    console.log('Maximum cost:', work.maxCost, 'credits (one per read; FSS reads only for pages found).');
    return;
  }
  if (existsSync('.env.local')) process.loadEnvFile('.env.local');
  token = process.env.OLOSTEP_API_KEY;
  if (!token || process.env.VERCEL) safe('Local key required.');
  if (process.env.MATCHKARO_LIVE !== '1' || process.env.MARKET_FREE_ONLY !== '1') safe('Confirm free credits only and auto-refill OFF. See docs/market.md.');
  if (!existsSync(root+'/owner') || readFileSync(root+'/owner', 'utf8') !== 'ahmad') safe('Use the original ahmad scanner checkout.');
  if (existsSync(root+'/running.lock')) safe('Scanner still running. Wait for it to finish.');
  writeFileSync(lock, 'ahmad', { flag: 'wx', mode: 0o600 });
  try {
    if (existsSync(log)) for (const row of readFileSync(log, 'utf8').trim().split('\n').filter(Boolean)) { const t = JSON.parse(row); tasks.set(t.id, t); }
    if ([...tasks.values()].some(t => t.pending)) safe('Interrupted request. Review the ledger and dashboard before any more work.');
    left = await balance();

    cap = Number(limit);
    if (cap > left) safe('Requested limit exceeds current balance. Check --balance.');
    if (cap > ceiling) safe('Requested limit exceeds the agreed follow-up maximum.');
    await coverage(work);
    console.log(save());
  } finally { unlinkSync(lock); }
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename)
  main().catch(e => {
    console.error(/^(Provider |Cannot |Balance |Usage |Local key|Confirm free|Use the|Scanner still|Interrupted request|Requested limit|Private report)/.test(e.message) ? e.message : 'Stopped. Check connectivity, local lock and usage. No automatic retry.');
    process.exitCode = 1;
  });
