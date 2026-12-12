// node --test scripts/ahmad-coverage.test.mjs. Fetch is stubbed; every run uses an isolated directory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { evidence, plan } from './ahmad-coverage.mjs';

const script = resolve(import.meta.dirname, 'ahmad-coverage.mjs');
const stub = `
import {appendFileSync,writeFileSync,readFileSync} from 'node:fs';
global.fetch=async (u,opts)=>{
  if(!u.startsWith('https://api.olostep.com/'))throw Error('outside');
  let credits=+readFileSync('balance','utf8');
  if(u.endsWith('/user/credits/info'))return Response.json({credits,allow_usage:credits>0});
  const b=JSON.parse(opts.body);
  appendFileSync('calls',JSON.stringify(b)+'\\n');
  if(process.env.BAD==='502')return new Response(null,{status:502});
  const cost=u.endsWith('maps')?1:u.endsWith('searches')?15:1;
  writeFileSync('balance',String(credits-(process.env.BAD==='extra'?cost+1:cost)));
  if(u.endsWith('maps'))return Response.json({urls:['https://fineservicesstore.com/product/tcl-55p7l-qled-tv',
    'https://fineservicesstore.com/product/tcl-tac-18t3-inverter-ac','https://example.org/tcl-55p7l']});
  const url=b.url_to_scrape;
  const md=process.env.BAD==='stock'?'# TCL 55P7L TV\\nRs. 158,000\\n## Related products\\nIn Stock':url.includes('fineservices')?'# TCL 55P7L QLED TV\\nRs. 158,000\\nIn Stock'
    :url.includes('ledmart')?'# TCL 85C6K Mini QLED\\nRs. 600,000\\nCurrently Out of Stock\\nCall 0300 1234567'
    :url.includes('shophive')?'# TCL 75P79K QLED TV\\nAvailability: Out of stock'
    :'# TCL 55P7L TV\\nRs.161,500\\nSold Out';
  return Response.json({credits_consumed:cost,result:{markdown_content:md}});
};`;
const report = {
  offers: [
    { url: 'https://www.lahorecentre.com/products/tcl-55-4k-qled-tv-55p7l', site: 'lahorecentre.com', model: '55P7L', price: 161500, stock: null },
    { url: 'https://ledmart.pk/product/tcl-85c6k', site: 'ledmart.pk', model: '85C6K', price: null, stock: 'in_stock' },
    { url: 'https://www.shophive.com/tcl-75p79k-75-4k-smart-qled-tv/', site: 'shophive.com', model: '75P79K', price: null, stock: 'out_of_stock' },
  ],
  matches: [{ model: '55P7L', store: { url: 'https://www.lahorecentre.com/products/tcl-55-4k-qled-tv-55p7l', price: 161500, stock: null }, retailer: {}, storeMinusRetailerPkr: 4500 }],
};

// The key and live flag come only from the isolated .env.local; '' means unset.
const clean = env => Object.fromEntries(Object.entries(env).filter(([k, v]) => v !== '' && !['OLOSTEP_API_KEY', 'MATCHKARO_LIVE', 'VERCEL'].includes(k)));

function setup(t, balance = 172) {
  const cwd = mkdtempSync(join(tmpdir(), 'coverage-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const p = n => join(cwd, n);
  mkdirSync(p('.local/market'), { recursive: true });
  writeFileSync(p('.local/market/ahmad.json'), JSON.stringify(report));
  writeFileSync(p('.local/market/owner'), 'ahmad');
  writeFileSync(p('.local/market/requests.jsonl'), '');
  writeFileSync(p('.env.local'), 'OLOSTEP_API_KEY=test\nMATCHKARO_LIVE=1\n');
  writeFileSync(p('stub.mjs'), stub);
  writeFileSync(p('balance'), String(balance));
  writeFileSync(p('calls'), '');
  const run = (args, env = {}) => spawnSync(process.execPath, ['--import', pathToFileURL(p('stub.mjs')).href, script, ...args],
    { cwd, encoding: 'utf8', env: clean({ ...process.env, MARKET_FREE_ONLY: '1', ...env }) });
  const calls = () => readFileSync(p('calls'), 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l));
  const ledger = () => readFileSync(p('.local/market/coverage.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
  return { cwd, p, run, calls, ledger };
}

test('evidence finds explicit stock text and strips contact numbers', () => {
  const e = evidence('# TCL 85C6K\nRs. 600,000\nCurrently Out of Stock\nCall 0300 1234567 now');
  assert.equal(e.stock, 'out_of_stock');
  assert.equal(e.stockExcerpt, 'Currently Out of Stock');
  assert.deepEqual(e.pricesSeen, [600000]);
  assert.match(evidence('Available on Request. Call +92 300 1234567').stockExcerpt, /\[number\]/);
  assert.equal(evidence('Available on Request').stock, 'on_request');
});

test('plan lists only incomplete evidence, once each', () => {
  const w = plan(report);
  assert.deepEqual(w.reads.map(r => r.why), ['ledmart price', 'shophive price', 'store stock']);
  assert.equal(w.fss, true);
  assert.equal(w.priced.get('55P7L'), 161500);
});

test('offline plan sends nothing and needs no key', t => {
  const s = setup(t);
  const r = s.run([]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Offline plan\. No requests sent\./);
  assert.match(r.stdout, /Reads: 3/);
  assert.deepEqual(s.calls(), []);
});

test('paid mode needs the free-credit confirmation', t => {
  const s = setup(t);
  const r = s.run(['--live', '172'], { MARKET_FREE_ONLY: '' });
  assert.match(r.stderr, /Confirm free credits only/);
  assert.deepEqual(s.calls(), []);
});

test('live run maps FSS, skips air conditioners, reads each page once and reconciles every debit', t => {
  const s = setup(t);
  const r = s.run(['--live', '172']);
  assert.equal(r.status, 0, r.stderr);
  const calls = s.calls();
  assert.equal(calls.length, 5); // map + FSS 55P7L + LED Mart + Shophive + store stock
  assert.ok(!calls.some(c => /tac-18t3|example\.org/.test(c.url_to_scrape || '')));
  assert.ok(calls.filter(c => c.url_to_scrape).every(c => c.formats.join() === 'markdown' && !c.llm_extract));
  assert.equal(+readFileSync(s.p('balance'), 'utf8'), 172 - 5);
  const out = JSON.parse(readFileSync(s.p('.local/market/ahmad-coverage.json'), 'utf8'));
  assert.deepEqual(out.comparisons.map(c => [c.model, c.storeMinusRetailerPkr]), [['55P7L', 3500]]);
  const led = out.reads.find(x => x.site === 'ledmart.pk');
  assert.equal(led.price, 600000);
  assert.equal(led.stock, 'out_of_stock');
  assert.doesNotMatch(JSON.stringify(out), /0300|1234567/);
  assert.equal(s.ledger().filter(x => x.pending).length, 5);
  assert.equal(s.ledger().filter(x => !x.pending).length, 5);
  // A second run sends nothing new.
  const again = s.run(['--live', String(172 - 5)]);
  assert.equal(again.status, 0, again.stderr);
  assert.equal(s.calls().length, 5);
});

test('stops when a debit exceeds its estimate', t => {
  const s = setup(t);
  const r = s.run(['--live', '172'], { BAD: 'extra' });
  assert.match(r.stderr, /did not reconcile/);
  assert.equal(s.calls().length, 1);
});

test('a provider error leaves one pending row and blocks a silent retry', t => {
  const s = setup(t);
  const r = s.run(['--live', '172'], { BAD: '502' });
  assert.match(r.stderr, /Provider HTTP 502/);
  assert.equal(s.calls().length, 1);
  const again = s.run(['--live', '172']);
  assert.match(again.stderr, /Interrupted request/);
  assert.equal(s.calls().length, 1);
  assert.equal(existsSync(s.p('.local/market/coverage.lock')), false);
});

test('respects the allowance and never asks for more than the balance', t => {
  const s = setup(t);
  assert.match(s.run(['--live', '500']).stderr, /exceeds current balance/);
  const r = s.run(['--live', '2']);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(s.calls().length, 2);
});

test('skips a read the scanner already sent in identical form', t => {
  const s = setup(t);
  const body = { url_to_scrape: 'https://ledmart.pk/product/tcl-85c6k', formats: ['markdown'] };
  const { createHash } = globalThis.process.getBuiltinModule('node:crypto');
  const id = createHash('sha256').update(JSON.stringify(['scrapes', body])).digest('hex');
  writeFileSync(s.p('.local/market/requests.jsonl'), JSON.stringify({ id, kind: 'scrapes', delta: 1 }) + '\n');
  const r = s.run([]);
  assert.match(r.stdout, /Reads: 2/);
});

test('refuses while the scanner runs or on another owner checkout', t => {
  const s = setup(t);
  writeFileSync(s.p('.local/market/running.lock'), 'ahmad');
  assert.match(s.run(['--live', '172']).stderr, /Scanner still running/);
  rmSync(s.p('.local/market/running.lock'));
  writeFileSync(s.p('.local/market/owner'), 'karem');
  assert.match(s.run(['--live', '172']).stderr, /original ahmad scanner checkout/);
  assert.deepEqual(s.calls(), []);
});

test('related items never establish primary stock', t=>{
  const s=setup(t);
  const r=s.run(['--live','3'],{BAD:'stock'});
  assert.equal(r.status,0,r.stderr);
  const out=JSON.parse(readFileSync(s.p('.local/market/ahmad-coverage.json'),'utf8'));
  assert.equal(out.summary.explicitStock,0);
  assert.equal(out.reads[0].stock,null);
});
test('skip identical plain reads discovered after the map', t=>{
  const s=setup(t);
  const body={url_to_scrape:'https://fineservicesstore.com/product/tcl-55p7l-qled-tv',formats:['markdown']};
  const id=process.getBuiltinModule('node:crypto').createHash('sha256').update(JSON.stringify(['scrapes',body])).digest('hex');
  writeFileSync(s.p('.local/market/requests.jsonl'),JSON.stringify({id})+'\n');
  assert.equal(s.run(['--live','172']).status,0);
  assert.ok(!s.calls().some(c=>c.url_to_scrape===body.url_to_scrape));
});
test('final debit reconciles at zero even when usage becomes disabled',t=>{
  const s=setup(t,2);
  const r=s.run(['--live','2']);
  assert.equal(r.status,0,r.stderr);
  assert.equal(s.ledger().at(-1).delta,1);
});
test('a higher account balance does not increase the agreed allowance',t=>{
  const s=setup(t,500);
  assert.equal(s.run(['--live','173']).status,1);
  assert.deepEqual(s.calls(),[]);
});
