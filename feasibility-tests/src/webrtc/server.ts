import dotenv from 'dotenv';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomUUID } from 'node:crypto';
import { AccessToken } from 'livekit-server-sdk';
import { WebSocketServer, WebSocket } from 'ws';
import { createCallProtection,ParticipantProtectionHandle } from './protection_bridge.js';
import { googleSttFactory } from './google_stt.js';
import { startLivekitProtectionWorker } from './livekit_worker.js';
import { loadAndCompileKnowledgeBase, GeminiCompactExtractorAdapter } from '../ai-core/index.js';

dotenv.config({override:true});
const here=path.dirname(fileURLToPath(import.meta.url));
type Role='PROTECTED_USER'|'REMOTE_PARTICIPANT';
export async function startCallDemo(port=3410){
 const required=['LIVEKIT_URL','LIVEKIT_API_KEY','LIVEKIT_API_SECRET','GEMINI_API_KEY','GOOGLE_CLOUD_PROJECT'] as const;
 for(const name of required)if(!process.env[name]||process.env[name]!.startsWith('your_'))throw new Error(`Missing ${name}`);
 const knowledge=loadAndCompileKnowledgeBase('feasibility_seed');
 const tokens=new Map<string,{role:Role;identity:string;room:DemoRoom;socket?:WebSocket;handle:ParticipantProtectionHandle;joined:boolean}>();
 const rooms=new Set<DemoRoom>();
 type DemoRoom={name:string;active:boolean;started:boolean;worker?:Awaited<ReturnType<typeof startLivekitProtectionWorker>>;bridge:ReturnType<typeof createCallProtection>;timer:NodeJS.Timeout;ownerToken:string;remoteToken:string};
 const send=(identity:string,message:unknown)=>{for(const p of tokens.values())if(p.identity===identity&&p.socket?.readyState===WebSocket.OPEN){if(p.socket.bufferedAmount>65536){p.socket.close();return;}p.socket.send(JSON.stringify(message));}};
 const remove=(room:DemoRoom)=>{room.active=false;room.bridge.terminate();void room.worker?.stop();clearTimeout(room.timer);for(const [token,p]of tokens)if(p.room===room){p.socket?.close();tokens.delete(token);}rooms.delete(room);};
 const makeRoom=()=>{
  const room={} as DemoRoom;room.name='callshield_demo_'+randomUUID();room.active=false;room.started=false;room.ownerToken=randomBytes(32).toString('hex');room.remoteToken=randomBytes(32).toString('hex');
  room.bridge=createCallProtection({callId:room.name,knowledge,extractor:new GeminiCompactExtractorAdapter({apiKey:process.env.GEMINI_API_KEY!}),stt:googleSttFactory(process.env.GOOGLE_CLOUD_PROJECT!),
   sendRisk:(id,event)=>send(id,{type:'RISK',event}),
   sendStatus:(id,status)=>{
    room.active=status==='ACTIVE'||status==='LIMITED';send(id,{type:'STATUS',status});
    if(!room.active){void room.worker?.stop();return;}
    if(room.started)return;room.started=true;
    const participants=new Map([...tokens.values()].filter(p=>p.room===room).map(p=>[p.identity,p.handle]));
    void startLivekitProtectionWorker({url:process.env.LIVEKIT_URL!,apiKey:process.env.LIVEKIT_API_KEY!,apiSecret:process.env.LIVEKIT_API_SECRET!,roomName:room.name,participants,authorized:()=>room.active,onFailure:()=>room.bridge.unavailable()}).then(worker=>{room.worker=worker;if(!room.active)void worker.stop();}).catch(()=>room.bridge.unavailable());
   }});
  for(const [token,role]of [[room.ownerToken,'PROTECTED_USER'],[room.remoteToken,'REMOTE_PARTICIPANT']] as const){const identity=role.toLowerCase()+'_'+randomUUID();tokens.set(token,{role,identity,room,handle:room.bridge.attach(identity,role),joined:false});}
  room.timer=setTimeout(()=>remove(room),30*60*1000);room.timer.unref();rooms.add(room);return room;
 };
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');
  const json=(status:number,data:unknown)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
  if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host??'')){json(403,{error:'Host rejected'});return;}
  if(req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`){json(403,{error:'Origin rejected'});return;}
  try{
   const url=new URL(req.url??'/',`http://${req.headers.host}`);
   if(req.method==='GET'&&['/','/app.js','/livekit.js'].includes(url.pathname)){
    const file=url.pathname==='/'?path.join(here,'demo.html'):url.pathname==='/app.js'?path.join(here,'demo.js'):path.resolve('node_modules/livekit-client/dist/livekit-client.umd.js');
    res.writeHead(200,{'Content-Type':url.pathname==='/'?'text/html; charset=utf-8':'application/javascript; charset=utf-8'});fs.createReadStream(file).pipe(res);return;
   }
   if(req.method==='POST'&&url.pathname==='/create'){if(rooms.size>=8){json(429,{error:'Room capacity'});return;}json(200,{token:makeRoom().ownerToken});return;}
   const p=tokens.get((req.headers.authorization??'').replace(/^Bearer /,''));if(!p){json(401,{error:'Unauthorized'});return;}
   if(req.method==='GET'&&url.pathname==='/session'){json(200,{role:p.role,...(p.role==='PROTECTED_USER'?{inviteToken:p.room.remoteToken}:{})});return;}
   if(req.method==='POST'&&url.pathname==='/join'){
    const token=new AccessToken(process.env.LIVEKIT_API_KEY!,process.env.LIVEKIT_API_SECRET!,{identity:p.identity,ttl:'30m'});token.addGrant({roomJoin:true,room:p.room.name,canPublish:true,canSubscribe:true,canPublishData:false});p.joined=true;json(200,{url:process.env.LIVEKIT_URL,token:await token.toJwt()});return;
   }json(404,{error:'Not found'});
  }catch{json(500,{error:'Request failed'});}
 });
 const wss=new WebSocketServer({noServer:true,maxPayload:4096});
 server.on('upgrade',(req,socket,head)=>{if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host??'')){socket.destroy();return;}if(req.headers.origin!==`http://${req.headers.host}`){socket.destroy();return;}wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws));});
 wss.on('connection',ws=>{
  let peer:ReturnType<typeof tokens.get>;const timeout=setTimeout(()=>ws.close(),5000);timeout.unref();
  ws.on('message',raw=>{try{const msg=JSON.parse(raw.toString());if(!peer){if(msg.type!=='AUTH'||typeof msg.token!=='string'){ws.close();return;}peer=tokens.get(msg.token);if(!peer||peer.socket){peer=undefined;ws.close();return;}clearTimeout(timeout);peer.socket=ws;ws.send(JSON.stringify({type:'STATUS',status:'AWAITING_CONSENT'}));return;}
   if(!peer.joined)throw Error('Join first');if(msg.type==='GRANT')peer.handle.consent(true);else if(msg.type==='DECLINE')peer.handle.consent(false);else if(msg.type==='WITHDRAW')peer.handle.withdraw();else throw Error('Unknown message');
  }catch{ws.send(JSON.stringify({type:'ERROR',message:'Action rejected. Protection may require a new call.'}));}});
  ws.on('error',()=>{if(peer)peer.handle.disconnect();ws.close();});
  ws.on('close',()=>{clearTimeout(timeout);if(peer){peer.handle.disconnect();peer.socket=undefined;}});
 });
 server.on('clientError',(_error,socket)=>socket.destroy());
 wss.on('error',()=>{});
 await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
 return {server,close:async()=>{for(const room of [...rooms])remove(room);for(const ws of wss.clients)ws.close();wss.close();await new Promise<void>(resolve=>server.close(()=>resolve()));}};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])startCallDemo(Number(process.env.CALLSHIELD_PORT??3410)).then(()=>console.log('CallShield controlled call: http://localhost:3410 (fictional role-play only)')).catch(()=>{console.error('Demo startup failed; check local configuration.');process.exitCode=1;});
