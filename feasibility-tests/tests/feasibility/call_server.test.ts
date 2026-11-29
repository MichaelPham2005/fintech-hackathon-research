import { it,expect } from 'vitest';
import { startCallDemo } from '../../src/webrtc/server.js';
it('binds invite capabilities to fixed roles and rejects unauthorized/origin requests',async()=>{
 const demo=await startCallDemo(0);try{
 const address=demo.server.address();if(!address||typeof address==='string')throw Error('Address');const base='http://127.0.0.1:'+address.port;
 const created=await fetch(base+'/create',{method:'POST'}).then(r=>r.json()) as {token:string};
 expect((await fetch(base+'/session')).status).toBe(401);
 const owner=await fetch(base+'/session',{headers:{Authorization:'Bearer '+created.token}}).then(r=>r.json()) as {role:string;inviteToken:string};expect(owner.role).toBe('PROTECTED_USER');
 const remote=await fetch(base+'/session',{headers:{Authorization:'Bearer '+owner.inviteToken}}).then(r=>r.json()) as {role:string;inviteToken?:string};expect(remote.role).toBe('REMOTE_PARTICIPANT');expect(remote.inviteToken).toBeUndefined();
 expect((await fetch(base+'/create',{method:'POST',headers:{Origin:'https://untrusted.example'}})).status).toBe(403);
 }finally{await demo.close();}
});
import { WebSocket } from 'ws';
import { once } from 'node:events';
it('survives oversized unauthenticated websocket frames',async()=>{
 const demo=await startCallDemo(0);try{
 const address=demo.server.address();if(!address||typeof address==='string')throw Error('Address');const base='http://127.0.0.1:'+address.port;
 const ws=new WebSocket(base.replace('http:','ws:'),{origin:base});ws.on('error',()=>{});await once(ws,'open');const closed=new Promise<void>(resolve=>ws.once('close',()=>resolve()));ws.send('x'.repeat(4097));await closed;
 expect((await fetch(base)).status).toBe(200);
 }finally{await demo.close();}
});
