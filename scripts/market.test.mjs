// node --test scripts/market.test.mjs. Subprocesses have stubbed fetch and isolated working directories.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const stub=`
import {appendFileSync,writeFileSync,readFileSync} from 'node:fs';
let credits=+readFileSync('balance','utf8');
global.fetch=async (u,opts)=>{
  if(!u.startsWith('https://api.olostep.com/'))throw Error();
  if(u.endsWith('/user/credits/info'))return Response.json({credits,allow_usage:true,...JSON.parse(process.env.CHECK_STUB||'{}')});
  const b=JSON.parse(opts.body);
  if(process.env.BAD==='502'){
    appendFileSync('calls',JSON.stringify(b)+'\\n');
    return new Response(null,{status:502});
  }
  const cost=u.endsWith('maps')?1:u.endsWith('searches')?15:b.llm_extract?10:1;
  const debit=process.env.BAD==='extra'?cost+1:cost;
  credits-=debit;
  writeFileSync('balance',String(credits));
  appendFileSync('calls',JSON.stringify(b)+'\\n');
  if(process.env.BAD==='network')throw Error('secret');
  const site=b.query?.split(' ')[0].slice(5);
  const price=b.url_to_scrape?.includes('lahorecentre')?'161500':'157000';
  return Response.json({credits_consumed:cost,urls:['https://www.lahorecentre.com/products/tcl-tac-18t3-pro','https://www.lahorecentre.com/products/tcl-2-ton-inverter-ac-24t5','https://www.lahorecentre.com/products/tcl-55p7l-tv'],
    result:{links:site?[{url:'https://'+site+'/products/tcl-55p7l-tv'},{url:'https://example.org/tcl-55p7l'}]:[],
      markdown_content:'# TCL 55P7L TV\\nRs '+price+'\\nIn Stock',
      json_content:{price,model:'55P7L'}}});
};`;
function setup(t,who='karem'){
  const cwd=mkdtempSync(join(tmpdir(),'market-'));
  t.after(()=>rmSync(cwd,{recursive:true,force:true}));
  const path=n=>join(cwd,n);
  writeFileSync(path('stub.mjs'),stub);
  writeFileSync(path('balance'),who==='karem'?'136':'111');
  writeFileSync(path('calls'),'');
  const run=(args,extra={})=>spawnSync(process.execPath,['--import',pathToFileURL(path('stub.mjs')).href,
    resolve('scripts/market.mjs'),who,...args],{cwd,encoding:'utf8',env:{...process.env,VERCEL:'',MATCHKARO_LIVE:'1',MARKET_FREE_ONLY:'1',OLOSTEP_API_KEY:'test',...extra}});
  return {run,read:n=>readFileSync(path(n),'utf8')};
}
for(const owner of ['karem','ahmad'])test(owner+' pilot, resume, exact-model report and no repeat',t=>{
  const {run,read}=setup(t,owner);
  assert.equal(run(['--balance']).status,0);
  assert.equal(run(['--live','136']).status,1);
  assert.equal(read('calls'),'');
  const pilot=run(['--pilot']);
  assert.equal(pilot.status,0,pilot.stderr);
  const remaining=owner==='karem'?75:50;
  assert.equal(read('balance'),String(remaining));
  const before=read('calls');
  assert.equal(run(['--pilot']).status,1);
  assert.equal(read('calls'),before);
  assert.equal(run(['--live',String(remaining+1)]).status,1);
  const job=run(['--live',String(remaining)]);
  assert.equal(job.status,0,job.stderr);
  const log=read('calls').trim().split('\n');
  assert.equal(new Set(log).size,log.length);
  assert.ok(read('calls').startsWith(before));
  assert.ok(!read('calls').includes('example.org'));
  const rpt=JSON.parse(read('.local/market/'+owner+'.json'));
  assert.equal(rpt.matches[0].storeMinusRetailerPkr,4500);
  assert.equal(rpt.matches[0].retailer.site,owner==='karem'?'urbanelectronics.pk':'shandaarbuy.pk');

  assert.equal(read('balance'),'0');
});
test('interruption preserves the lock on the paid request',t=>{
  const {run,read}=setup(t);
  assert.equal(run(['--pilot'],{BAD:'network'}).status,1);
  assert.equal(run(['--pilot']).status,1);
  assert.equal(read('balance'),'135');
});
test('requires free-only acknowledgement and stops after unexpected debit',t=>{
  const {run,read}=setup(t);
  assert.equal(run(['--pilot'],{MARKET_FREE_ONLY:''}).status,1);
  assert.equal(read('balance'),'136');
  assert.equal(run(['--pilot'],{BAD:'extra'}).status,1);
  assert.equal(read('balance'),'134');
});

test('documented SUB_BASE fallback permits a balance read and opted-in pilot',t=>{
  const {run,read}=setup(t);
  const opts={CHECK_STUB:JSON.stringify({active_subscription:{id:'SUB_BASE'}})};
  const result=run(['--balance'],opts);
  assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/Available credits: 136/);
  assert.equal(read('calls'),'');
  assert.equal(run(['--pilot'],opts).status,0);
  assert.equal(read('balance'),'75');
});
for(const [name,fields,reason] of [
  ['paid',{active_subscription:{id:'SUB_PRO'}},'base plan'],
  ['unknown plan',{active_subscription:{}},'base plan'],
  ['denied',{allow_usage:false},'usage permission'],
  ['malformed',{credits:'136'},'integer balance']
])test(name+' response blocks paid dispatch without exposing provider data',t=>{
  const {run,read}=setup(t);
  for(const flag of ['--balance','--pilot']){
    const result=run([flag],{CHECK_STUB:JSON.stringify({...fields,private_field:'secret-value'})});
    assert.equal(result.status,1);
    assert.match(result.stderr,new RegExp(reason));
    assert.doesNotMatch(result.stdout+result.stderr,/secret-value|SUB_PRO/);
    assert.equal(read('calls'),'');
  }
});
test('502 recovery appends one skip, preserves evidence, checks balance and never resends',t=>{
  const {run,read}=setup(t,'ahmad');
  assert.equal(run(['--pilot']).status,0);
  assert.equal(run(['--live','50'],{BAD:'502'}).status,1);
  const log='.local/market/requests.jsonl';
  const before=read(log), calls=read('calls');
  const id=JSON.parse(before.trim().split('\n').at(-1)).id;
  assert.equal(run(['--skip-pending','49']).status,1);
  assert.equal(read(log),before);
  const skip=run(['--skip-pending','50']);
  assert.equal(skip.status,0,skip.stderr);
  assert.equal(read('.local/market/before-skip-'+id+'.jsonl'),before);
  assert.equal(read('calls'),calls);
  assert.equal(run(['--skip-pending','50']).status,1);
  assert.equal(run(['--live','50']).status,0);
  const all=read('calls').trim().split('\n');
  assert.equal(new Set(all).size,all.length);
  assert.ok(read(log).startsWith(before));
  assert.doesNotMatch(read('calls'),/tac-18t3|inverter-ac/);
});
