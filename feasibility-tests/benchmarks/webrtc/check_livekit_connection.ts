import dotenv from 'dotenv';
import { AccessToken,RoomServiceClient } from 'livekit-server-sdk';
import { Room } from '@livekit/rtc-node';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
dotenv.config({override:true});
const name='callshield_connection_test_'+randomUUID(),room=new Room();
const token=new AccessToken(process.env.LIVEKIT_API_KEY!,process.env.LIVEKIT_API_SECRET!,{identity:'synthetic_connection_probe',ttl:'2m'});
token.addGrant({roomJoin:true,room:name,canPublish:false,canPublishData:false,canSubscribe:false});
let connected=false,removed=false;
try{await room.connect(process.env.LIVEKIT_URL!,await token.toJwt(),{autoSubscribe:false,dynacast:false});connected=true;}catch{}
finally{await room.disconnect();try{const service=new RoomServiceClient(process.env.LIVEKIT_URL!.replace(/^wss:/,'https:'),process.env.LIVEKIT_API_KEY!,process.env.LIVEKIT_API_SECRET!);await service.deleteRoom(name);removed=true;}catch{}}
const report={executedAt:new Date().toISOString(),nativeConnectionPassed:connected,testRoomRemoved:removed,audioPublished:false,audioSubscribed:false,sttRequests:0,geminiRequests:0,physicalAudioValidated:false};
fs.writeFileSync(`reports/feasibility/raw/livekit_connection_${Date.now()}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));process.exit(connected?0:1);
