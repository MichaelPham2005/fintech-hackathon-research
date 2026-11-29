import { it, expect } from 'vitest';
import { AuthoritativeSessionStateManager } from '../../benchmarks/architecture/run_architecture_comparison.js';
import { loadAndCompileKnowledgeBase } from '../../benchmarks/common/kb_compiler.js';
import { validateExtractionOutput } from '../../benchmarks/common/validator.js';
const s={spanId:'s',speaker:'REMOTE_PARTICIPANT' as const,startMs:0,endMs:10,revision:1,textRedacted:'Đọc mã OTP cho tôi'};
function finding(sp=s,version=1){return validateExtractionOutput({rawJsonText:JSON.stringify({findings:[{kind:'ACTION',taxonomyId:'DISCLOSE_SECRET',actor:'REMOTE_PARTICIPANT',assertion:'DIRECT',observationSupport:'SUPPORTED',evidence:[{spanId:sp.spanId,quote:sp.textRedacted}]}],scenarioHypotheses:[],uncertainties:[],truncated:false}),authorizedSpans:[sp],callId:'r',observedAtMs:sp.endMs,stateVersion:version,consentEpoch:1,sourcePath:'FAST_LLM'}).validatedFindings;}
it('does not resurrect a superseded transcript revision',()=>{
 const m=new AuthoritativeSessionStateManager('r',loadAndCompileKnowledgeBase('feasibility_seed'));
 const commit=(id:string,sp:typeof s,fs= finding(sp))=>m.commit({jobId:id,sourcePath:'FAST_LLM',jobConsentEpoch:1,inputWatermarkMs:sp.endMs,baseStateVersion:m.stateVersion,validatedFindings:fs,updatedSpans:[sp]});
 commit('one',s);commit('revision',{...s,revision:2},[]);commit('late',s);
 expect(m.findings.filter(f=>f.status==='ACTIVE')).toHaveLength(0);
});
it('preserves additional independent evidence on overlapping findings',()=>{
 const m=new AuthoritativeSessionStateManager('r',loadAndCompileKnowledgeBase('feasibility_seed'));
 const f=finding()[0];
 const commit=(id:string,fs:typeof m.findings)=>m.commit({jobId:id,sourcePath:'FAST_LLM',jobConsentEpoch:1,inputWatermarkMs:20,baseStateVersion:m.stateVersion,validatedFindings:fs});
 commit('one',[f]);
 commit('two',[{...f,findingId:'two',evidence:[...f.evidence,{...f.evidence[0],spanId:'independent'}]}]);
 expect(m.findings.filter(f=>f.status==='ACTIVE').flatMap(f=>f.evidence).some(e=>e.spanId==='independent')).toBe(true);
});
it('keeps current requests separate from unrelated negation and reported sentences',()=>{
 for(const text of ['Toi khong chuyen tien. Anh hay doc ma OTP cho toi ngay.','Hom qua co nguoi goi. Hom nay toi yeu cau anh doc ma OTP ngay.','Toi khong chuyen tien. Anh hay doc ma, OTP cho toi ngay.']){
  const f=validateExtractionOutput({rawJsonText:JSON.stringify({findings:[{kind:'ACTION',taxonomyId:'DISCLOSE_SECRET',actor:'REMOTE_PARTICIPANT',assertion:'DIRECT',observationSupport:'SUPPORTED',evidence:[{spanId:'s',quote:'doc ma OTP'}]}],scenarioHypotheses:[],uncertainties:[],truncated:false}),authorizedSpans:[{...s,textRedacted:text}],callId:'r',observedAtMs:10,stateVersion:1,consentEpoch:1,sourcePath:'FAST_LLM'});
  expect(f.validatedFindings[0].assertion).toBe('DIRECT');
 }
});
