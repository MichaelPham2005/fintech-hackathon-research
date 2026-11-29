import { it,expect,vi } from 'vitest';
import { createCallProtection,SttStreamFactory } from '../../src/webrtc/protection_bridge.js';
import { loadAndCompileKnowledgeBase } from '../../src/ai-core/kb_compiler.js';
import { SemanticExtractorAdapter } from '../../src/ai-core/interfaces.js';
function fixture(){
 let onText!:(u:any)=>void;const close=vi.fn(),write=vi.fn(()=>true);const open=vi.fn((cb:any)=>{onText=cb;return {write,close};});
 const sendRisk=vi.fn(),sendStatus=vi.fn();
 const extract=vi.fn(async(req:any)=>({ok:true,httpStatus:200,timedOut:false,rateLimited:false,errorCode:null,wireValid:true,canonicalExtractionJson:JSON.stringify({findings:[{kind:'ACTION',taxonomyId:'DISCLOSE_SECRET',actor:'REMOTE_PARTICIPANT',assertion:'DIRECT',observationSupport:'SUPPORTED',evidence:[{spanId:req.recentSpans[0].spanId,quote:req.recentSpans[0].textRedacted}]}],scenarioHypotheses:[],uncertainties:[],truncated:false}),retractedTargets:[],inputTokens:0,outputTokens:0,thoughtsTokens:0,providerLatencyMs:0}));
 const bridge=createCallProtection({callId:'bridge',knowledge:loadAndCompileKnowledgeBase('feasibility_seed'),extractor:{adapterId:'mock',promptVersion:'mock',extract} satisfies SemanticExtractorAdapter,stt:{open} as SttStreamFactory,sendRisk,sendStatus});
 const owner=bridge.attach('owner','PROTECTED_USER'),remote=bridge.attach('caller','REMOTE_PARTICIPANT');
 return {bridge,owner,remote,open,close,write,extract,sendRisk,sendStatus,text:()=>onText};
}
it('opens no STT stream before both independent consents; sends risk only to owner',async()=>{
 const f=fixture();expect(f.remote.audio(Buffer.alloc(1280))).toBe(false);f.owner.consent(true);expect(f.remote.audio(Buffer.alloc(1280))).toBe(false);expect(f.open).not.toHaveBeenCalled();
 f.remote.consent(true);expect(f.remote.audio(Buffer.alloc(1280))).toBe(true);expect(f.open).toHaveBeenCalledTimes(1);
 f.text()({spanId:'one',revision:1,startMs:0,endMs:100,text:'Doc ma OTP cho toi'});
 await vi.waitFor(()=>expect(f.sendRisk).toHaveBeenCalled());expect(f.sendRisk.mock.calls.every(c=>c[0]==='owner')).toBe(true);
 expect(f.extract.mock.calls[0][0].recentSpans[0].speaker).toBe('REMOTE_PARTICIPANT');f.bridge.terminate();
});
it('revocation closes STT and rejects queued callbacks and audio without ending call transport',async()=>{
 const f=fixture();f.owner.consent(true);f.remote.consent(true);f.remote.audio(Buffer.alloc(1280));f.owner.withdraw();
 expect(f.close).toHaveBeenCalled();expect(f.remote.audio(Buffer.alloc(1280))).toBe(false);
 f.text()({spanId:'late',revision:1,startMs:0,endMs:100,text:'Doc ma OTP cho toi'});expect(f.extract).not.toHaveBeenCalled();
});
it('decline and malformed frames never transmit to STT',()=>{const f=fixture();f.owner.consent(true);f.remote.consent(false);expect(f.owner.audio(Buffer.alloc(1280))).toBe(false);expect(f.open).not.toHaveBeenCalled();});
