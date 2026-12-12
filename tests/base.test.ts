import {expect,test} from 'vitest';
import {CaseInput,ProgressEvent} from '../shared/contract';
import {example,urls} from '../server/example';
import {POST} from '../app/api/cases/route';
test('separate headline, two same-model gaps and no approved adjustments',()=>{
 const c=example('x');
 expect(c.crossModelGapPkr).toBe(37000);
 expect(c.modelDiff?.diffIndexes).toEqual([3]);
 expect(c.paths.map(p=>[p.gapPkr,p.adjustmentPkr])).toEqual([[4500,null],[3000,null]]);
 expect(c.usage.calls).toBe(0);
});
test('reject unrelated domain',()=>expect(CaseInput.safeParse({mode:'live',storeUrl:urls[0],competitorUrl:'https://example.org/product'}).success).toBe(false));
test('actual replay route, no fake trace',async()=>{
 const r=await POST(new Request('http://localhost/api/cases',{method:'POST',headers:{'Idempotency-Key':crypto.randomUUID()},body:JSON.stringify({mode:'replay',replayId:'tcl-55'})}));
 const records=(await r.text()).trim().split('\n\n').map(s=>ProgressEvent.parse(JSON.parse(s.slice(6))));
 expect(records.map(e=>e.type)).toEqual(['accepted','result']);
 expect(records.every(e=>e.provenance==='illustrative')).toBe(true);
});
