import type {Evidence,Offer,Fact} from '../shared/contract';
import {decide} from './decision';
export const demoId='tcl-55';
export const urls=[
 'https://www.lahorecentre.com/products/tcl-55-4k-qled-tv-55p7l',
 'https://urbanelectronics.pk/product/tcl-55p6l-price-in-pakistan/',
 'https://www.lahorecentre.com/products/tcl-55p6l-uhd-4k-55-google-led-tv',
 'https://shandaarbuy.pk/products/tcl-55-p7l-4k-qled-google-tv'
];
export const unknown={status:'unknown' as const,value:null,evidenceIds:[]};
export function example(caseId:string){
 const evidence:Evidence[]=[];
 const offers=urls.map((sourceUrl,i):Offer=>{
   const id='o'+i,model=['55P7L','55P6L','55P6L','55P7L'][i],price=[161500,124500,127500,157000][i];
   function fact<T>(field:string,value:T,excerpt:string):Fact<T>{
     evidence.push({id:id+field,field,offerId:id,excerpt,sourceUrl,capturedAt:null,tool:'fixture',callId:id});
     return {status:'verified',value,evidenceIds:[id+field]};
   }
   const title=['TCL 55" 4K QLED TV 55P7L','TCL 55P6L 55-Inch 4K UHD Google TV','TCL 55P6L UHD 4K 55″ Google LED TV','TCL 55" P7L 4K QLED Google TV'][i];
   const excerpt=i===3?'SKU: 55P7L':title;
   const cash='Rs.'+price.toLocaleString('en-US');
   return {id,role:i%2?'competitor':'store',sourceUrl,domain:new URL(sourceUrl).hostname,seller:['Lahore Centre','Urban Electronics','Lahore Centre','ShandaarBuy'][i],
    title:fact('title',title,title),brand:fact('brand','TCL',title),modelRaw:fact('modelRaw',model,excerpt),modelNormalized:fact('modelNormalized',model,excerpt),color:unknown,features:unknown,sizeInches:fact('sizeInches',55,title),
    pricePkr:fact('pricePkr',price,cash),priceKind:fact('priceKind','cash' as const,cash),
    stock:i===3?fact('stock','in_stock' as const,'Availability: In Stock'):i===1?fact('stock','call_to_confirm' as const,'confirm today’s price and stock'):unknown,
    authorization:i%2?fact('authorization','claimed_only' as const,i===1?'Authorized TCL Center':'ShandaarBuy (authorised dealer)'):unknown,exclusions:unknown,checkedAt:null};
 });
 return decide(caseId,offers,evidence,'replay',['Illustrative data from manual observations. Confirm price, eligibility and store stock.']);
}
