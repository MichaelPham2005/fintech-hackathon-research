import { Room,RoomEvent,AudioStream,TrackKind,TrackSource } from '@livekit/rtc-node';
import { AccessToken } from 'livekit-server-sdk';
import type { ParticipantProtectionHandle } from './protection_bridge.js';
/** Subscribe-only side participant, never a source of warning audio. */
export async function startLivekitProtectionWorker(params:{url:string;apiKey:string;apiSecret:string;roomName:string;
 participants:Map<string,ParticipantProtectionHandle>;authorized:()=>boolean;onFailure:()=>void}) {
 const room=new Room();let stopped=false;const readers=new Set<ReadableStreamDefaultReader<any>>();
 const stop=async()=>{if(stopped)return;stopped=true;for(const reader of readers)void reader.cancel().catch(()=>{});readers.clear();await room.disconnect();};
 const current=()=>!stopped&&params.authorized();
 room.on(RoomEvent.TrackPublished,(pub,participant)=>{if(current()&&params.participants.has(participant.identity)&&pub.kind===TrackKind.KIND_AUDIO&&pub.source===TrackSource.SOURCE_MICROPHONE)pub.setSubscribed(true);});
 room.on(RoomEvent.TrackSubscribed,(track,pub,participant)=>{
  const handle=params.participants.get(participant.identity);if(!current()||!handle||track.kind!==TrackKind.KIND_AUDIO||pub.source!==TrackSource.SOURCE_MICROPHONE){pub.setSubscribed(false);return;}
  const reader=new AudioStream(track,{sampleRate:16000,numChannels:1,frameSizeMs:40}).getReader();readers.add(reader);
  void(async()=>{try{while(current()){const next=await reader.read();if(!current()||next.done)break;const samples=next.value.data;
   const frame=Buffer.from(samples.buffer,samples.byteOffset,samples.byteLength);
   if(frame.length!==1280||!handle.audio(frame)){params.onFailure();break;}
  }}catch{if(current())params.onFailure();}finally{readers.delete(reader);await reader.cancel().catch(()=>{});}})();
 });
 room.on(RoomEvent.ParticipantDisconnected,participant=>{if(current())params.participants.get(participant.identity)?.disconnect();});
 room.on(RoomEvent.TrackUnsubscribed,(_track,_publication,participant)=>{if(current()&&params.participants.has(participant.identity))params.onFailure();});
 room.on(RoomEvent.Disconnected,()=>{if(current())params.onFailure();});
 const token=new AccessToken(params.apiKey,params.apiSecret,{identity:'callshield_ai_'+crypto.randomUUID(),ttl:'5m'});
 token.addGrant({roomJoin:true,room:params.roomName,canPublish:false,canPublishData:false,canSubscribe:true});
 if(!current())return {stop};
 try{await room.connect(params.url,await token.toJwt(),{autoSubscribe:false,dynacast:false});
  if(!current()){await stop();return {stop};}
  for(const participant of room.remoteParticipants.values())if(params.participants.has(participant.identity))for(const pub of participant.trackPublications.values())if(pub.kind===TrackKind.KIND_AUDIO&&pub.source===TrackSource.SOURCE_MICROPHONE)pub.setSubscribed(true);
 }catch{await stop();params.onFailure();}
 return {stop};
}
