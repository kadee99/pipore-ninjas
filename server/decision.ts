import {CaseResult,type Offer,type Evidence,type RecoveryPath,type PolicyCheck} from '../shared/contract';
export const policy='https://www.lahorecentre.com/pages/price-matching-policy';
export function decide(caseId:string,offers:Offer[],evidence:Evidence[],mode:'live'|'replay',warnings:string[]=[],startedAt=new Date().toISOString()):CaseResult {
 const [a,b]=offers, left=a.modelNormalized.value,right=b.modelNormalized.value;
 const identity=!left||!right?'unknown':left===right?'same':'different';
 const paths:RecoveryPath[]=[];
 const price=(p:Offer)=>['sale','cash'].includes(p.priceKind.value||'')?p.pricePkr.value:null;
 function path(store:Offer,other:Offer|undefined,kind:RecoveryPath['kind']){
   const checks:PolicyCheck[]=[];
   const check=(id:string,label:string,status:PolicyCheck['status'],ids:string[]=[])=>{
     const clause=evidence.find(e=>e.field==='policy.'+id);
     checks.push({id,label,status,clauseExcerpt:clause?.excerpt||'',evidenceIds:[...ids,...(clause?[clause.id]:[])]});
   };
   const s=price(store),c=other?price(other):null;
   check('identical_model','Confirm model code',other?'pass':'unknown',[...store.modelRaw.evidenceIds,...(other?.modelRaw.evidenceIds||[])]);
   check('variant','Check exact size, color and features','unknown');
   check('price','Verify a lower cash price',s===null||c===null?'unknown':c<s?'pass':'fail',[...store.pricePkr.evidenceIds,...(other?.pricePkr.evidenceIds||[])]);
   const stock=other?.stock.value;
   check('stock','Confirm immediate availability',stock==='in_stock'?'pass':stock==='out_of_stock'||stock==='limited'?'fail':'unknown',other?.stock.evidenceIds);
   check('authorization','Verify seller with manufacturer',other?.authorization.value==='authorized'?'pass':'unknown',other?.authorization.evidenceIds);
   check('exclusions','Check exclusions and stacking',other?.exclusions.value?.length?'fail':'unknown',other?.exclusions.evidenceIds);
   const failed=checks.some(c=>c.status==='fail');
   const open=checks.filter(c=>c.status!=='pass');
   paths.push({id:kind,kind,storeOfferId:store.id,competitorOfferId:other?.id??null,gapPkr:s!==null&&c!==null?Math.abs(s-c):null,adjustmentPkr:null,decision:failed?'ineligible':'needs_review',policyChecks:checks,unresolved:open.map(c=>c.label),reasonCodes:open.map(c=>c.id)});
 }
 if(left){
   const matched=offers.filter(o=>o.role==='competitor'&&o.modelNormalized.value===left);
   const best=matched.filter(o=>o.stock.value!=='out_of_stock'&&o.stock.value!=='limited'&&!o.exclusions.value?.length&&price(o)!==null).sort((x,y)=>price(x)!-price(y)!)[0];
   path(a,identity==='same'?b:best||matched[0],'keep_model');
 }
 const alt=offers.find(o=>o.role==='store'&&o.modelNormalized.value===right);
 if(identity==='different'&&alt)path(alt,b,'near_budget');
 return CaseResult.parse({caseId,mode,provenance:mode==='replay'?'illustrative':null,resultVersion:1,identity,offers,evidence,paths,warnings,
   crossModelGapPkr:identity==='different'&&price(a)!==null&&price(b)!==null?Math.abs(price(a)!-price(b)!):null,
   modelDiff:left&&right?{store:left,competitor:right,diffIndexes:left.length===right.length?[...left].flatMap((c,i)=>right[i]!==c?[i]:[]):[]}:undefined,
   usage:{creditsEstimated:0,creditsReported:mode==='replay'?0:null,calls:0,elapsedMs:0},startedAt,finishedAt:new Date().toISOString()});
}
