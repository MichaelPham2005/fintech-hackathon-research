import { it,expect,vi } from 'vitest';
const fake=vi.hoisted(()=>({callbacks:new Map<string,Function>(),connect:vi.fn(async(..._args:unknown[])=>{}),disconnect:vi.fn(async(..._args:unknown[])=>{})}));
vi.mock('@livekit/rtc-node',()=>({
 Room:class{remoteParticipants=new Map();on(name:string,cb:Function){fake.callbacks.set(name,cb);}connect=fake.connect;disconnect=fake.disconnect;},
 RoomEvent:{TrackPublished:'published',TrackSubscribed:'subscribed',ParticipantDisconnected:'left',TrackUnsubscribed:'unsubscribed',Disconnected:'disconnected'},
 AudioStream:class{},TrackKind:{KIND_AUDIO:1},TrackSource:{SOURCE_MICROPHONE:2},
}));
import { startLivekitProtectionWorker } from '../../src/webrtc/livekit_worker.js';
it('never connects an AI worker before consent and invalidates on media participant departure',async()=>{
 let active=false;const disconnected=vi.fn(()=>{active=false;});const failure=vi.fn();
 const participant={consent:vi.fn(),audio:vi.fn(()=>true),withdraw:vi.fn(),disconnect:disconnected};
 const params={url:'wss://test.invalid',apiKey:'fixture',apiSecret:'fixture-secret',roomName:'test',participants:new Map([['caller',participant]]),authorized:()=>active,onFailure:failure};
 fake.connect.mockClear();const before=await startLivekitProtectionWorker(params);expect(fake.connect).not.toHaveBeenCalled();await before.stop();
 active=true;const worker=await startLivekitProtectionWorker(params);expect(fake.connect.mock.calls[0]?.[2]).toEqual({autoSubscribe:false,dynacast:false});
 fake.callbacks.get('left')!({identity:'caller'});expect(disconnected).toHaveBeenCalled();expect(active).toBe(false);await worker.stop();
});
