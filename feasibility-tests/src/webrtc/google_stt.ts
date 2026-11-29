import { performance } from 'node:perf_hooks';
import { v2 } from '@google-cloud/speech';
import { ParticipantSttStream, SttStreamFactory } from './protection_bridge.js';
/** Separate factory stream for each authenticated participant. Caller owns consent gating. */
export function googleSttFactory(projectId:string,callStartedAtMonoMs=performance.now()):SttStreamFactory {
 if(!projectId)throw new Error('GOOGLE_CLOUD_PROJECT missing');
 return {open(onTranscript,onError):ParticipantSttStream {
  const client=new v2.SpeechClient({apiEndpoint:'speech.googleapis.com'}),stream=client._streamingRecognize();
  const openedAtMs=performance.now()-callStartedAtMonoMs;
  let closed=false,index=0,revision=0,startMs=openedAtMs;
  const close=()=>{if(closed)return;closed=true;stream.destroy();void client.close().catch(()=>{});};
  stream.on('error',()=>{if(!closed){close();onError();}});
  stream.on('end',()=>{if(!closed){close();onError();}});
  stream.on('data',(response:{results?:{alternatives?:{transcript?:string}[];isFinal?:boolean;stability?:number;resultEndOffset?:{seconds?:unknown;nanos?:number}}[]})=>{
   if(closed)return;
   for(const result of response.results??[]){const text=result.alternatives?.[0]?.transcript;if(!text)continue;
    const endMs=openedAtMs+Number(result.resultEndOffset?.seconds??0)*1000+Number(result.resultEndOffset?.nanos??0)/1e6;
    // Only stable interim/final clauses become usable evidence. Revisions retain one span ID.
    if(result.isFinal||(result.stability??0)>=0.85)onTranscript({spanId:'stt_'+index,revision:++revision,startMs,endMs,text});
    if(result.isFinal){index++;revision=0;startMs=endMs;}
   }
  });
  stream.write({recognizer:`projects/${projectId}/locations/global/recognizers/_`,streamingConfig:{config:{explicitDecodingConfig:{encoding:'LINEAR16',sampleRateHertz:16000,audioChannelCount:1},languageCodes:['vi-VN'],model:'long',features:{enableAutomaticPunctuation:true}},streamingFeatures:{interimResults:true}}});
  return {write(frame){return !closed&&frame.byteLength===1280&&stream.write({audio:frame});},close};
 }};
}
