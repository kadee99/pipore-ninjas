import {test,expect} from "@playwright/test";
test.use({baseURL:process.env.E2E_BASE_URL??"http://127.0.0.1:3000",launchOptions:process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}});
for(const width of [390,1440])test("market research stays local at "+width,async({page})=>{
 await page.setViewportSize({width,height:900});
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.goto("/");
 await page.getByRole("link",{name:/Market intelligence/i}).first().click();
 await expect(page.getByText("Rs 111,500").first()).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 await page.getByRole("button",{name:/98C7K/}).click();
 await expect(page.locator("aside")).toContainText("Stock unknown");
 const requests:string[]=[];
 page.on("request",r=>requests.push(r.url()));
 const file=(name:string,offers:unknown[])=>({name,mimeType:"application/json",buffer:Buffer.from(JSON.stringify({offers}))});
 const a={at:"2026-12-12T10:00:00Z",stock:"in_stock",price:50000,model:"43T6D",site:"lahorecentre.com",url:"https://www.lahorecentre.com/products/tcl-43t6d"};
 const b={...a,price:45000,site:"shophive.com",url:"https://shophive.com/tcl-43t6d"};
 const input=page.getByLabel("Open reports");
 await input.setInputFiles([file("a.json",[a]),file("b.json",[a,b])]);
 await expect(page.locator("aside")).toContainText("Rs 5,000");
 await page.getByRole("searchbox").fill("zzz");
 await expect(page.getByText(/No matching comparisons/)).toBeVisible();
 await page.getByRole("button",{name:"Clear filters"}).click();
 await input.setInputFiles(file("bad.json",[{...a,url:"https://invalid.example/x"}]));
 await expect(page.locator("main [role=alert]")).toBeVisible();
 await expect(page.locator("aside")).toContainText("Rs 5,000");
 await page.getByRole("button",{name:"Clear reports"}).click();
 await expect(page.locator("aside")).toContainText("Rs 111,500");
 expect(requests).toEqual([]);
});

/* Synthetic long list for layout checks only: invented prices on real supported domains, imported
   through the offline two-file path, never shipped as data. */
function synthetic(){
 const models=["32S51K","40S59K","43T6D","43P79L","50T6D","50P79L","55P6L","55P7L","55T6D","55C6K","55P8L","65P7L","65C6K","65P79L","65C8L","65P8L","75P7L","75T6D","75C6K","75P8L","75C8L","85P7L","85C6K","85C7L","85C8L","98C6K","98C7L","98C8L"];
 const url:Record<string,(m:string)=>string>={"shandaarbuy.pk":m=>"https://shandaarbuy.pk/products/tcl-"+m+"-tv","ledmart.pk":m=>"https://ledmart.pk/product/tcl-"+m,"shophive.com":m=>"https://www.shophive.com/tcl-"+m+"-tv/"};
 const offers:unknown[]=[];
 models.forEach((m,i)=>{
  const base=100000+i*37000, lc=m.toLowerCase();
  offers.push({model:m,site:"lahorecentre.com",url:"https://www.lahorecentre.com/products/tcl-"+lc+"-tv",price:base,stock:null,at:"2026-12-12T16:00:00.000Z"});
  Object.keys(url).forEach((site,j)=>offers.push({model:m,site,url:url[site](lc),price:base-((i+j)%5-1)*1500,stock:j===1?null:"in_stock",at:"2026-12-12T17:00:00.000Z"}));
 });
 return {name:"synthetic.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({offers}))};
}
const inView=async(page:import("@playwright/test").Page,sel:string)=>{
 for(const l of await page.locator(sel).all())await expect(l).toBeInViewport({ratio:1});
};

for(const [name,vp,dsf] of [["1366 × 768",{width:1366,height:768},1],["125% zoom",{width:1093,height:614},1.25]] as const)
test("the selected offer and its next step fit one laptop screen at "+name,async({browser})=>{
 const page=await browser.newPage({viewport:vp,deviceScaleFactor:dsf});
 await page.goto("/market");
 await page.getByLabel("Open reports").setInputFiles(synthetic());
 await expect(page.getByText(/of 84 comparisons/)).toBeVisible();
 const row=page.getByRole("button",{name:/^75T6D at Shophive/});
 await row.click();
 const aside=page.locator("aside");
 await expect(aside.getByRole("heading",{level:2})).toContainText("75T6D");
 await inView(page,"aside h2, aside [class*=gapNum], aside [class*=tagPrice], aside [class*=tagFoot] [data-stock], aside [class*=next] p, aside button:has-text('Copy for manager')");
 await expect(aside.getByText("No adjustment approved")).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(vp.width);
 await page.close();
});

test("keyboard moves through rows and the panel follows",async({page})=>{
 await page.setViewportSize({width:1366,height:768});
 await page.goto("/market");
 await page.getByLabel("Open reports").setInputFiles(synthetic());
 const first=page.getByRole("button",{pressed:true}).filter({hasText:/^\d{2}[A-Z]\d/});
 await first.focus();
 // Rows are offers, so the panel follows the offer: same TV and another seller, or the next TV.
 const offer=page.locator("aside [data-role=theirs]");
 const before=(await page.locator("aside h2").textContent())!+(await offer.textContent());
 await page.keyboard.press("ArrowDown");
 await expect.poll(async()=>(await page.locator("aside h2").textContent())!+(await offer.textContent())).not.toBe(before);
 await expect(page.locator(":focus")).toHaveAttribute("aria-pressed","true");
 await page.keyboard.press("End");
 await expect(page.locator(":focus")).toBeInViewport();
});

test("phone: the detail sheet returns to the same row and scroll position",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto("/market");
 await page.getByLabel("Open reports").setInputFiles(synthetic());
 const row=page.getByRole("button",{name:/^85C7L at LED Mart/});
 await row.scrollIntoViewIfNeeded();
 // Let the row finish its entrance; Playwright otherwise re-scrolls between click retries.
 await row.evaluate(el=>Promise.all((el.closest("tr")??el).getAnimations({subtree:true}).map(a=>a.finished)));
 const y=await page.evaluate(()=>scrollY);
 expect(y).toBeGreaterThan(300);
 await row.click();
 const back=page.getByRole("button",{name:"Back to list"});
 await expect(back).toBeVisible();
 await expect(back).toBeFocused();
 await expect(page.locator("aside h2")).toContainText("85C7L");
 await back.click();
 await expect(back).toBeHidden();
 await expect(row).toBeFocused();
 expect(Math.abs(await page.evaluate(()=>scrollY)-y)).toBeLessThan(4);
 await row.click();
 await page.keyboard.press("Escape");
 await expect(row).toBeFocused();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("98C7K keeps the recording and the later follow-up apart",async({page})=>{
 await page.setViewportSize({width:1366,height:768});
 await page.goto("/market");
 await page.getByRole("button",{name:/^98C7K at LED Mart/}).click();
 const aside=page.locator("aside");
 await expect(aside.locator("[data-role=theirs]")).toContainText("Stock unknown");
 await expect(aside).toContainText("Later observation · 13 Dec, 02:17 PKT");
 await expect(aside).toContainText("The recording above still shows stock unknown.");
 // The exception changes the next step, stated as conditional on a fresh read.
 await expect(aside).toContainText("If it holds: this offer cannot be matched.");
 // Our listing read out of stock, so only their stock is still open.
 await expect(aside).toContainText("Not checked yet: their stock, exact variant");
 await expect(aside).toContainText("No adjustment approved");
 await expect(aside.getByRole("button",{name:"Copy for manager"})).toBeInViewport({ratio:1});
});

test("offers are grouped under their TV, with seller-level rows and counts",async({page})=>{
 await page.setViewportSize({width:1366,height:768});
 await page.goto("/market");
 await page.getByLabel("Open reports").setInputFiles(synthetic());
 const group=page.locator("tbody").filter({has:page.getByRole("rowheader",{name:/^85C8L/})});
 await expect(group.getByRole("rowheader")).toContainText("3 offers");
 await expect(group.getByRole("button",{name:/^85C8L at /})).toHaveCount(3);
 await group.getByRole("button",{name:/^85C8L at Shophive/}).click();
 await expect(page.locator("aside h2")).toContainText("85C8L");
 await expect(page.locator("aside [data-role=theirs]")).toContainText("Shophive");
 await page.getByRole("searchbox").fill("85C8L");
 await expect(page.getByText(/^3 of 84 comparisons$/)).toBeVisible();
});

test("the six-digit price gap stays together on laptops and small phones",async({page})=>{
 await page.emulateMedia({reducedMotion:"reduce"});
 for(const width of [1366,1093,390,320]){
  await page.setViewportSize({width,height:768});
  await page.goto("/market");
  const offer=page.getByRole("button",{name:/85C8L at ShandaarBuy/});
  await expect(offer).toBeVisible();
  await page.evaluate(()=>document.fonts.ready);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  if(width<960) await offer.click();
  const amount=page.locator("aside [class*=gapNum]");
  await expect(amount).toHaveText("Rs 111,500");
  await expect(amount).toBeVisible();
  expect(await amount.evaluate(el=>el.getBoundingClientRect().height<=parseFloat(getComputedStyle(el).lineHeight)+1)).toBe(true);
 }
});
