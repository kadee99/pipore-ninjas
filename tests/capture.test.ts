import { expect, test } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync,writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { example } from "../server/example";

test("capture CLI defaults to preflight, refuses malformed inputs and prevents duplicate charges", () => {
  const cwd=mkdtempSync(join(tmpdir(),"mk-capture-"));
  try {
    const id=crypto.randomUUID();
    const result={...example(id),mode:"live",provenance:null};
    const meta={caseId:id,mode:"live",provenance:null};
    const events=[{...meta,type:"accepted",seq:0,estimate:{maxCredits:112}},{...meta,type:"result",seq:1,result}];
    // No sockets or credentials. This stream only exists in the test directory.
    writeFileSync(join(cwd,"mock.mjs"),`
      import {appendFileSync} from "node:fs";
      global.fetch=async(url,init)=>{
        appendFileSync("requests", (init.method??"GET")+" "+url+"\\n");
        if(url.endsWith("estimate"))return Response.json({liveEnabled:true,maxCredits:112,remainingEstimated:150},{headers:{"set-cookie":"mk=private-test"}});
        return new Response(${JSON.stringify(events.map(e=>"data: "+JSON.stringify(e)+"\n\n").join(""))});
      };
    `);
    const run=(...args:string[])=>spawnSync(process.execPath,["--import","./mock.mjs",resolve("scripts/capture.mjs"),...args],{cwd,encoding:"utf8"});
    const requests=()=>readFileSync(join(cwd,"requests"),"utf8");
    expect(run().status).toBe(0);
    expect(run("--live","--typo").status).toBe(1);
    expect(run("--live","https://bad.invalid/store","https://bad.invalid/item").status).toBe(1);
    expect(requests()).toBe("GET http://127.0.0.1:3000/api/estimate\n");
    const ok=run("--live");
    expect(ok.status,ok.stderr).toBe(0);
    expect(ok.stdout).not.toContain("private-test");
    expect(JSON.parse(readFileSync(join(cwd,".local",id+".json"),"utf8")).events).toHaveLength(2);
    expect(run("--live").status).toBe(1);
    expect(requests().match(/POST/g)).toHaveLength(1);
    expect(run("--live","--control").status).toBe(1); // same synthetic ID cannot overwrite the first file
    expect(requests().match(/POST/g)).toHaveLength(2);
  } finally { rmSync(cwd,{recursive:true,force:true}); }
});
