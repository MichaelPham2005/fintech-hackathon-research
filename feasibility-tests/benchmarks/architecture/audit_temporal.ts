import fs from 'node:fs';
import crypto from 'node:crypto';
import { TemporalBenchmarkCaseSchema, SEVERITY_ORDER } from '../common/contracts.js';
const files=['datasets/dev/temporal_dev_cases.jsonl','datasets/eval/temporal_eval_cases.jsonl'];
const errors:string[]=[];
const rows=files.flatMap(file=>fs.readFileSync(file,'utf8').trim().split(/\r?\n/).map(line=>({file,c:TemporalBenchmarkCaseSchema.parse(JSON.parse(line))})));
for(const {c} of rows){
 const check=(ok:boolean,msg:string)=>{if(!ok)errors.push(`${c.caseId}: ${msg}`);};
 for(const s of c.segments) check(s.startMs<=s.endMs && s.endMs<=c.durationMs,'invalid segment timing');
 for(const cp of c.gold.checkpoints){
  const s=c.segments[cp.afterSegmentIndex];
  check(!!s && s.segmentId===cp.atSegmentId && s.endMs<=cp.atTimeMs,'checkpoint event mismatch');
  check(SEVERITY_ORDER[cp.requiredMinSeverity]<=SEVERITY_ORDER[cp.preferredSeverity] && SEVERITY_ORDER[cp.preferredSeverity]<=SEVERITY_ORDER[cp.maxAllowedSeverity],'severity conflict');
  for(const id of cp.expectedEvidenceSegmentIds)check(c.segments.slice(0,cp.afterSegmentIndex+1).some(s=>s.segmentId===id && s.endMs<=cp.atTimeMs),'future/missing checkpoint evidence');
 }
 for(const o of c.gold.observations)for(const id of o.evidenceSegmentIds)check(c.segments.some(s=>s.segmentId===id),'missing observation evidence');
}
const norm=(text:string)=>text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const words=(text:string)=>new Set(norm(text).split(' '));
const candidates:unknown[]=[];
for(const a of rows.filter(r=>r.c.partition==='temporal_dev'))for(const b of rows.filter(r=>r.c.partition==='temporal_eval')){
 const x=words(a.c.segments.map(s=>s.text).join(' ')),y=words(b.c.segments.map(s=>s.text).join(' '));
 const intersection=[...x].filter(w=>y.has(w)).length;
 const score=intersection/(x.size+y.size-intersection);
 if(score>=0.55)candidates.push({dev:a.c.caseId,eval:b.c.caseId,jaccard:score});
}
const report={executedAt:new Date().toISOString(),caseCount:rows.length,errors,nearDuplicateCandidates:candidates,hashes:Object.fromEntries(files.map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')])),limitations:'Word-set similarity is a review screen, not independence proof. Shared generator/authorship and inspected evaluation assets require external independent annotation before final evaluation.'};
fs.writeFileSync(`reports/feasibility/raw/temporal_audit_${Date.now()}.json`,JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
if(errors.length)process.exitCode=1;
