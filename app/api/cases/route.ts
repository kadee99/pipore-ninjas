import {CaseInput,ProgressEvent} from '../../../shared/contract';
import {example,demoId} from '../../../server/example';
import {z} from 'zod';
export async function POST(req:Request){
 const key=req.headers.get('Idempotency-Key');
 const input=CaseInput.safeParse(await req.json().catch(()=>null));
 if(!input.success||!z.uuid().safeParse(key).success)return Response.json({code:'invalid_request',retryable:false,message:'Provide a UUID key and valid input.'},{status:400});
 if(input.data.mode==='live'||input.data.replayId!==demoId)return Response.json({code:'live_disabled',message:'Choose the TCL example.',retryable:false},{status:403});
 const result=example('demo-'+key);
 const events=[{type:'accepted',estimate:{maxCredits:0}},{type:'result',result}];
 return new Response(events.map((event,seq)=>'data: '+JSON.stringify(ProgressEvent.parse({...event,seq,caseId:result.caseId,mode:'replay',provenance:'illustrative'}))+'\n\n').join(''),{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','X-Accel-Buffering':'no'}});
}
