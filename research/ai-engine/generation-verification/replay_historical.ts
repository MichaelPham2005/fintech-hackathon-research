import fs from 'node:fs';
import {validateClauseCandidate} from './clause_candidate.js';
import {latestPrefix,type Case} from '../scripts/run_experiment.js';
import {validateExtractionOutput} from '../../../feasibility-tests/src/ai-core/validator.js';
const root=new URL('../',import.meta.url);
const baseline=JSON.parse(fs.readFileSync(new URL('results/baseline_1796017204233.json',root),'utf8'));
const cases:Case[]=fs.readFileSync(new URL('data/research_dev.jsonl',root),'utf8').trim().split(/\r?\n/).map(line=>JSON.parse(line));
const rows=[];
for(const record of baseline.records){
 if(!record.canonical)continue;
 const c=cases.find(c=>c.caseId===record.caseId)!;
 const spans=latestPrefix(c,record.checkpointIndex);
 const params={rawJsonText:JSON.stringify(record.canonical),authorizedSpans:spans,callId:'historical-recorded-replay',observedAtMs:Math.max(...spans.map(s=>s.endMs)),stateVersion:1,consentEpoch:1,sourcePath:'FAST_LLM' as const};
 const original=validateExtractionOutput(params),candidate=validateClauseCandidate(params);
 rows.push({caseId:record.caseId,checkpointIndex:record.checkpointIndex,original,candidate});
}
const out=new URL('historical_clause_replay.json',import.meta.url);
fs.writeFileSync(out,JSON.stringify({note:'Offline exact recorded canonical response replay using actual prefix transcript, no new API request. Finding IDs regenerated; comparison concerns source-grounded assertion handling only. Narrow callback-shape candidate, not a general semantic validator.',source:'research/ai-engine/results/baseline_1796017204233.json',rows},null,2));
console.log(JSON.stringify({records:rows.length,adaptations:rows.reduce((n,r)=>n+r.candidate.adaptations.length,0),output:out.pathname}));
