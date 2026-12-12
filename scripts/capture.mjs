// Run once against the team's local production server. No automatic retries.
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
const base='http://127.0.0.1:3000/api/';
const estimate=await fetch(base+'estimate',{redirect:'error'});
const {liveEnabled,maxCredits}=await estimate.json();
if(!liveEnabled||!process.argv.includes('--live')||maxCredits>112){
 console.log('No paid requests sent. Check local settings and explicitly pass --live.');
 process.exitCode=1;
}else{
 const cookie=estimate.headers.get('set-cookie')?.split(';')[0];
 if(!cookie)throw Error('Missing local session');
 const res=await fetch(base+'cases',{method:'POST',redirect:'error',headers:{cookie,'Content-Type':'application/json','Idempotency-Key':randomUUID()},body:JSON.stringify({
 mode:'live',
 storeUrl:'https://www.lahorecentre.com/products/tcl-55-4k-qled-tv-55p7l',
 competitorUrl:'https://urbanelectronics.pk/product/tcl-55p6l-price-in-pakistan/'
 })});
 if(!res.ok)throw Error('Case rejected '+res.status);
 const events=(await res.text()).trim().split(/\r?\n\r?\n/).map(line=>JSON.parse(line.slice(6)));
 const last=events.at(-1);
 if(last?.type!=='result'||last.mode!=='live')throw Error('No complete live result. No replay saved.');
 const path='.local/'+last.caseId+'.json';
 await mkdir('.local',{recursive:true});
 await writeFile(path,JSON.stringify({capturedAt:last.result.finishedAt,events},null,2),{flag:'wx',mode:0o600});
 console.log('Private capture',path,last.result.usage);
}
