import {z} from 'zod';
export const VERSION=1;
export const retailers=['urbanelectronics.pk','shandaarbuy.pk','gulfelectronics.pk','ledmart.pk','rafielectronics.com.pk','shophive.com','futureelectronics.pk','fineservicesstore.com','lahoreelectronics.pk'];
export function productUrl(value:string,store=false){
  try{
    const u=new URL(value),host=u.hostname.replace(/^www\./,'');
    const valid=store?host==='lahorecentre.com'&&u.pathname.startsWith('/products/'):retailers.includes(host);
    if(!valid||u.protocol!=='https:'||u.port||u.username||u.password||!/^\/[a-zA-Z0-9_/-]{5,260}$/.test(u.pathname))return '';
    const id=u.searchParams.get('variant');
    return u.origin+u.pathname+(id&&/^\d{1,20}$/.test(id)?'?variant='+id:'');
  }catch{return ''}
}
export const CaseInput=z.discriminatedUnion('mode',[
  z.strictObject({mode:z.literal('live'),storeUrl:z.string().refine(v=>!!productUrl(v,true)),competitorUrl:z.string().refine(v=>!!productUrl(v))}),
  z.strictObject({mode:z.literal('replay'),replayId:z.string().min(1)})
]);
export type CaseInput=z.infer<typeof CaseInput>;
export type Mode=CaseInput['mode'];
const int=z.int().nonnegative(),str=z.string(),strings=z.array(str),time=z.iso.datetime();
const meta={caseId:str,mode:z.enum(['live','replay']),provenance:z.enum(['illustrative','recorded']).nullable()};
export const Fact=<T extends z.ZodType>(v:T)=>z.discriminatedUnion('status',[
 z.object({value:v,status:z.literal('verified'),evidenceIds:strings.min(1)}),
 z.object({value:z.null(),status:z.enum(['unknown','conflict']),evidenceIds:strings})
]);
export type Fact<T>={value:T,status:'verified',evidenceIds:string[]}|{value:null,status:'unknown'|'conflict',evidenceIds:string[]};
export type FieldStatus=Fact<string>['status'];
export const Offer=z.object({
 id:str,role:z.enum(['store','competitor']),sourceUrl:z.url(),seller:str,domain:str,
 title:Fact(str),modelRaw:Fact(str),modelNormalized:Fact(str),brand:Fact(str),color:Fact(str),features:Fact(strings),sizeInches:Fact(int),
 pricePkr:Fact(int),priceKind:Fact(z.enum(['cash','installment','sale','unclear'])),
 stock:Fact(z.enum(['in_stock','out_of_stock','limited','call_to_confirm'])),
 authorization:Fact(z.enum(['authorized','claimed_only','not_authorized'])),exclusions:Fact(strings),checkedAt:time.nullable()
});
export type Offer=z.infer<typeof Offer>;
const tool=z.enum(['scrape','structured_scrape','search','map','answers','policy','fixture']);
export type Tool=z.infer<typeof tool>;
export const Evidence=z.object({id:str,offerId:str.optional(),field:str,excerpt:str.max(200),sourceUrl:z.url(),capturedAt:time.nullable(),tool,callId:str});
export type Evidence=z.infer<typeof Evidence>;
export const PolicyCheck=z.object({id:str,label:str,status:z.enum(['pass','fail','unknown']),clauseExcerpt:str,evidenceIds:strings,belowFloor:z.boolean().optional()});
export type PolicyCheck=z.infer<typeof PolicyCheck>;
export const RecoveryPath=z.object({id:str,kind:z.enum(['keep_model','near_budget']),storeOfferId:str,competitorOfferId:str.nullable(),gapPkr:int.nullable(),adjustmentPkr:int.nullable(),decision:z.enum(['ineligible','needs_review','candidate']),policyChecks:z.array(PolicyCheck),unresolved:strings,reasonCodes:strings});
export type RecoveryPath=z.infer<typeof RecoveryPath>;
export const CaseResult=z.object({...meta,resultVersion:z.int().positive(),identity:z.enum(['same','different','unknown']),crossModelGapPkr:int.nullable(),modelDiff:z.object({store:str,competitor:str,diffIndexes:z.array(int)}).optional(),
 offers:z.array(Offer),evidence:z.array(Evidence),paths:z.array(RecoveryPath),review:z.object({pathId:str,action:z.enum(['approve','hold']),at:time,resultVersion:int}).optional(),warnings:strings,
 usage:z.object({creditsEstimated:int,creditsReported:int.nullable(),calls:int,elapsedMs:int}),startedAt:time,finishedAt:time.optional()
});
export type CaseResult=z.infer<typeof CaseResult>;
const stage=z.enum(['read','compare','discover','verify','review']);
export type Stage=z.infer<typeof stage>;
export const SafeError=z.object({code:z.enum(['timeout','quota_exhausted','unsupported_domain','blocked_source','invalid_url','rate_limited','upstream_error','stale_result','duplicate_request','live_disabled','not_found','ineligible','invalid_request']),message:str,stage:stage.optional(),retryable:z.boolean(),partial:CaseResult.optional()});
export type SafeError=z.infer<typeof SafeError>;
const head={...meta,seq:int};
export const ProgressEvent=z.discriminatedUnion('type',[
 z.object({...head,type:z.literal('accepted'),estimate:z.object({maxCredits:int})}),
 z.object({...head,type:z.literal('stage'),stage,state:z.enum(['started','done','failed']),elapsedMs:int}),
 z.object({...head,type:z.literal('tool'),callId:str,tool,domain:str,state:z.enum(['started','ok','failed','skipped']),elapsedMs:int,creditsEstimated:int,creditsReported:int.optional(),summary:str}),
 z.object({...head,type:z.literal('result'),result:CaseResult}),
 z.object({...head,type:z.literal('error'),error:SafeError})
]);
export type ProgressEvent=z.infer<typeof ProgressEvent>;
export type CaseStatus=Pick<CaseResult,'caseId'|'mode'|'provenance'> & ({status:'running'}|{status:'complete',result:CaseResult}|{status:'failed',error:SafeError});
