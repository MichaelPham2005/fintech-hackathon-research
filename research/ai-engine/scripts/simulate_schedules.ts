import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const cases=fs.readFileSync(path.join(root,'data/research_dev.jsonl'),'utf8').trim().split(/\r?\n/).map(l=>JSON.parse(l));
const rows=cases.flatMap(c=>c.checkpoints.map((cp:any)=>{const readyMs=Math.max(...c.segments.slice(0,cp.afterIndex+1).map((s:any)=>s.endMs));return {caseId:c.caseId,afterIndex:cp.afterIndex,referencePrefixReadyMs:readyMs,wait3s:Math.ceil(readyMs/3000)*3000-readyMs,wait5s:Math.ceil(readyMs/5000)*5000-readyMs,wait8s:Math.ceil(readyMs/8000)*8000-readyMs,eventDrivenWait:0};}));
fs.writeFileSync(path.join(root,'results/schedule_availability.json'),JSON.stringify({mode:'deterministic simulation',assumptions:'Span-end readiness only; no word-alignment/STT arrival times. Fixed batching waits next3/5/8s boundary. Event-driven trigger delay0 excludes STT/model/queue. Not semantic or real-time performance proof.',rows},null,2));console.log({prefixes:rows.length});
