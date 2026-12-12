import { test,expect } from "vitest";
import { compare,report,action,type Listing } from "../shared/market";
import { product } from "../server/extract";
import { urls } from "../server/example";
const a:Listing={at:"2026-12-12T10:00:00Z",model:"55P7L",price:161500,site:"lahorecentre.com",stock:null,url:urls[0]};
const b:Listing={...a,price:157000,site:"shandaarbuy.pk",url:urls[3]};
test("merges owners, ignores claimed gaps, rejects conflicting and mismatched variants",()=>{
 const {offers}=report.parse({offers:[a,a,b,{...b,url:b.url+"s",model:"55P7LS"}],matches:[{gap:99}]});
 expect(compare(offers).pairs.map(p=>p.gap)).toEqual([4500]);
 expect(compare([a,b,{...a,url:a.url+"-second",price:200000}])).toMatchObject({pairs:[],conflicts:1});
 expect(compare([a,b,{...a,at:"2026-12-13T01:00:00Z",price:null}]).pairs).toHaveLength(0);
});
test("blocks untrusted or swapped links and unsafe prices",()=>{
 for(const change of [{price:-1},{url:"javascript:alert(1)"},{url:urls[0]+"?token=secret"},{url:urls[3]},{url:""}])
 expect(report.safeParse({offers:[{...a,...change}]}).success).toBe(false);
});
test("directions and ties are distinct and stock needs confirmation",()=>{
 const answer=(price:number)=>action(compare([a,{...b,price}]).pairs[0]);
 expect(answer(161500)).toContain("match");
 expect(answer(162000)).toContain("Our listed price was lower");
 expect(answer(157000)).toContain("Confirm the competing");
});
test("currently out of stock is evidence, conflicting signals remain open",()=>{
 const stock=(line:string)=>product(urls[0],"# TCL 55P7L TV\nRs 123000\n"+line,{},"test","competitor","1").p.stock;
 expect(stock("Currently Out of Stock")).toMatchObject({value:"out_of_stock"});
 expect(stock("In stock\nCurrently Out of Stock").status).toBe("conflict");
});
