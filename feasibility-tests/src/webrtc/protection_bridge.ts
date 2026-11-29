import { createAiSession, RiskEvent, ProtectionStatus } from '../ai-core/session.js';
import { CompiledKnowledgeBase } from '../ai-core/kb_compiler.js';
import { SemanticExtractorAdapter } from '../ai-core/interfaces.js';
export interface SttUpdate { spanId:string; revision:number; startMs:number; endMs:number; text:string }
export interface ParticipantSttStream { write(frame:Buffer):boolean; close():void }
export interface SttStreamFactory {
 open(onTranscript:(update:SttUpdate)=>void,onError:()=>void):ParticipantSttStream;
}
export interface ParticipantProtectionHandle {
 consent(granted:boolean):void;
 audio(frame:Buffer):boolean;
 withdraw():void;
 disconnect():void;
}
/** Host-only bridge. Authenticate identity/role before attachment; never accept client role claims. */
export function createCallProtection(params:{callId:string;knowledge:CompiledKnowledgeBase;extractor:SemanticExtractorAdapter;stt:SttStreamFactory;
 sendStatus:(identity:string,status:ProtectionStatus)=>void;sendRisk:(identity:string,event:RiskEvent)=>void}) {
 const ai=createAiSession({callId:params.callId,knowledge:params.knowledge,extractor:params.extractor});
 const peers=new Map<string,{role:'PROTECTED_USER'|'REMOTE_PARTICIPANT';granted:boolean;stream?:ParticipantSttStream;valid:boolean}>();
 let invalidated=false;
 const active=()=>!invalidated&&peers.size===2&&[...peers.values()].every(p=>p.valid&&p.granted);
 const stopStreams=()=>{for(const p of peers.values()){p.stream?.close();p.stream=undefined;}};
 const stop=(unavailable=false)=>{if(invalidated)return;invalidated=true;stopStreams();if(unavailable)ai.control.markUnavailable();else ai.control.withdrawConsent();};
 ai.protectedUser.subscribeRisk(event=>{if(!active())return;const owner=[...peers].find(([,p])=>p.role==='PROTECTED_USER');if(owner)params.sendRisk(owner[0],event);});
 ai.protectedUser.subscribeStatus(status=>{for(const [id,p]of peers){if(!p.valid)continue;try{params.sendStatus(id,status);}catch{/* Network failure cannot bypass authorization. */}}});
 return {
  attach(identity:string,role:'PROTECTED_USER'|'REMOTE_PARTICIPANT'):ParticipantProtectionHandle {
   if(invalidated||peers.size>=2||peers.has(identity)||[...peers.values()].some(p=>p.role===role))throw new Error('Invalid participant binding');
   const peer={role,granted:false,valid:true,stream:undefined as ParticipantSttStream|undefined};peers.set(identity,peer);
   return {
    consent(granted){if(!peer.valid||invalidated)throw new Error('Protection invalidated');if(!granted){stop();return;}if(!peer.granted){peer.granted=true;ai.control.grantConsent(role);}},
    audio(frame){
     if(!active()||frame.byteLength!==1280)return false;
     if(!peer.stream){try{peer.stream=params.stt.open(update=>{
      if(!active()||!peer.valid)return;
      void ai.control.ingestTranscript({spanId:identity+':'+update.spanId,revision:update.revision,startMs:update.startMs,endMs:update.endMs,speaker:role,textRedacted:update.text}).catch(()=>{/* Core emits limited status; never log private text. */});
     },()=>stop(true));}catch{stop(true);return false;}}
     if(!active()){peer.stream?.close();peer.stream=undefined;return false;}
     // No buffering behind a slow STT stream: degrade and cancel rather than queue audio.
     if(!peer.stream.write(frame)){stop(true);return false;}return true;
    },
    withdraw(){if(peer.valid)stop();},disconnect(){peer.valid=false;stop();},
   };
  },
  unavailable(){stop(true);},
  terminate(){if(invalidated){ai.control.terminate();return;}invalidated=true;stopStreams();ai.control.terminate();for(const p of peers.values())p.valid=false;peers.clear();},
 };
}
