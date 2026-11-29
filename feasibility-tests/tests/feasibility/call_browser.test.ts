import { it,expect,vi } from 'vitest';
import vm from 'node:vm';
import fs from 'node:fs';
it('withdrawal immediately clears evidence and ignores queued risk/status messages',async()=>{
 const elements=new Map<string,any>();const get=(id:string)=>{if(!elements.has(id))elements.set(id,{hidden:false,textContent:'',disabled:false});return elements.get(id);};
 let socket:any;
 class FakeSocket{static OPEN=1;readyState=1;send=vi.fn();onmessage:any;constructor(){socket=this;}}
 const vibrate=vi.fn();const context=vm.createContext({document:{getElementById:get},location:{hash:'',pathname:'/',origin:'http://localhost'},history:{replaceState(){}},window:{addEventListener(){}},navigator:{vibrate},WebSocket:FakeSocket,fetch:async()=>({ok:true,json:async()=>({role:'PROTECTED_USER'})})});
 vm.runInContext(fs.readFileSync('src/webrtc/demo.js','utf8'),context);await vm.runInContext('token="fixture";initialize()',context);
 socket.onmessage({data:JSON.stringify({type:'STATUS',status:'ACTIVE'})});get('risk').textContent='private evidence';get('risk').hidden=false;
 get('withdraw').onclick();expect(get('risk').hidden).toBe(true);expect(get('risk').textContent).toBe('');
 socket.onmessage({data:JSON.stringify({type:'STATUS',status:'ACTIVE'})});socket.onmessage({data:JSON.stringify({type:'RISK',event:{decision:{decisionId:'late',riskLevel:'CRITICAL'}}})});
 expect(get('risk').hidden).toBe(true);expect(get('risk').textContent).toBe('');expect(vibrate).toHaveBeenCalledWith(0);
});
