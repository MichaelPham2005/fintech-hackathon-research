let token=location.hash.slice(1),socket,room,audioCtx,active=false,role,lastDecision,locallyRevoked=false,cue;
history.replaceState(null,'',location.pathname);const $=id=>document.getElementById(id);
function silence(){active=false;locallyRevoked=true;try{cue?.stop();}catch{}cue=null;navigator.vibrate?.(0);$('risk').hidden=true;$('risk').textContent='';lastDecision=null;}
function error(message){$('error').textContent=message;}
async function request(path,method='GET'){const response=await fetch(path,{method,headers:{Authorization:'Bearer '+token}});if(!response.ok)throw Error('Server request failed ('+response.status+')');return response.json();}
async function initialize(){
 const info=await request('/session');role=info.role;$('identity').textContent=role;$('create').hidden=true;$('join').disabled=false;
 if(info.inviteToken){$('inviteBox').hidden=false;$('invite').value=location.origin+'/#'+info.inviteToken;}
 socket=new WebSocket(location.origin.replace(/^http/,'ws'));
 socket.onopen=()=>socket.send(JSON.stringify({type:'AUTH',token}));
 socket.onmessage=event=>{const message=JSON.parse(event.data);if(message.type==='STATUS'){
  active=!locallyRevoked&&['ACTIVE','LIMITED'].includes(message.status);$('status').textContent='Protection: '+(locallyRevoked?'Stopped locally':message.status);
  if(!active){$('risk').hidden=true;$('risk').textContent='';lastDecision=null;}
 }if(message.type==='RISK'&&role==='PROTECTED_USER'&&active){const d=message.event.decision;if(d.decisionId===lastDecision)return;lastDecision=d.decisionId;
 $('risk').hidden=false;$('risk').textContent=d.riskLevel+': '+d.reasonVi+'\n'+d.uncertainty.join('\n')+'\n'+d.evidenceRefs.map(e=>e.quote).join('\n');
 if(['WARNING','CRITICAL'].includes(d.riskLevel)){
  if(audioCtx?.state==='running'){const o=audioCtx.createOscillator(),g=audioCtx.createGain();cue=o;o.frequency.value=d.riskLevel==='CRITICAL'?880:660;g.gain.value=.15;o.connect(g).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+.35);}
  navigator.vibrate?.(d.riskLevel==='CRITICAL'?[200,100,200]:100);
 }}if(message.type==='ERROR')error(message.message);};
 socket.onclose=()=>{silence();$('status').textContent='Protection connection lost';$('risk').hidden=true;$('risk').textContent='';};
}
$('create').onclick=async()=>{try{const result=await request('/create','POST');token=result.token;await initialize();}catch(e){error(e.message);}};
$('join').onclick=async()=>{try{audioCtx=new AudioContext();await audioCtx.resume();const credentials=await request('/join','POST');
 room=new LivekitClient.Room();room.on(LivekitClient.RoomEvent.TrackSubscribed,(track)=>{if(track.kind==='audio')$('audio').appendChild(track.attach());});
 await room.connect(credentials.url,credentials.token);await room.localParticipant.setMicrophoneEnabled(true);
 $('join').disabled=true;for(const id of ['allow','decline','withdraw','end'])$(id).disabled=false;
}catch(e){error(e.message);}};
for(const [id,type] of [['allow','GRANT'],['decline','DECLINE'],['withdraw','WITHDRAW']])$(id).onclick=()=>{if(type!=='GRANT'){silence();$('status').textContent='Protection stopped locally';}if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type}));};
$('end').onclick=async()=>{silence();socket?.close();await room?.disconnect();$('audio').textContent='';for(const id of ['allow','decline','withdraw','end'])$(id).disabled=true;};
window.addEventListener('pagehide',()=>{silence();socket?.close();void room?.disconnect();});
if(token)initialize().catch(e=>error(e.message));
