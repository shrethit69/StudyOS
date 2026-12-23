// ===== SYNC 01. LOCAL NETWORK PAIRING — START =====
// WebRTC encrypts the channel. No signaling, STUN, TURN or cloud server is used.
export const MAX_TRANSFER=256*1024*1024;
const CHUNK=32*1024;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function parsePairingCode(code,type){
  if(typeof code!=="string"||code.length>64000)throw new Error("Invalid connection code.");
  let data;try{data=JSON.parse(code);}catch{throw new Error("Paste the complete connection code.");}
  if(data?.version!==1||data.type!==type||typeof data.sdp!=="string"||!data.sdp.startsWith("v=0"))throw new Error("Wrong connection code. Check whether it is an invitation or response.");
  return {type:data.type,sdp:data.sdp};
}
async function localCode(pc,description){
  await pc.setLocalDescription(description);
  const deadline=Date.now()+15000;
  while(pc.iceGatheringState!=="complete"){
    if(pc.signalingState==="closed")throw new Error("Connection closed.");
    if(Date.now()>deadline)throw new Error("Network discovery timed out. Try again.");
    await sleep(100);
  }
  return JSON.stringify({version:1,type:pc.localDescription.type,sdp:pc.localDescription.sdp});
}
export class PeerSync {
  constructor({status=()=>{},receive=()=>{},progress=()=>{},connected=()=>{},error=()=>{}}={}){
    if(!globalThis.RTCPeerConnection)throw new Error("This browser does not support direct connections.");
    this.pc=new RTCPeerConnection({iceServers:[]});
    this.status=status;this.receive=receive;this.progress=progress;this.onConnected=connected;this.error=error;
    this.pc.ondatachannel=e=>this.attach(e.channel);
    this.pc.onconnectionstatechange=()=>{
      const state=this.pc.connectionState;
      if(["failed","closed"].includes(state)){this.close();if(state==="failed")this.error(new Error("Could not connect. Check that both devices share the same Wi-Fi."));}
      else if(state==="disconnected")this.status("Connection interrupted. Wait briefly or disconnect and pair again.");
    };
  }
  async invite(){this.attach(this.pc.createDataChannel("studyos-v1"));return localCode(this.pc,await this.pc.createOffer());}
  async accept(code){await this.pc.setRemoteDescription(parsePairingCode(code,"offer"));return localCode(this.pc,await this.pc.createAnswer());}
  async finish(code){await this.pc.setRemoteDescription(parsePairingCode(code,"answer"));}
  get ready(){return this.channel?.readyState==="open";}
  attach(channel){
    if(this.channel||channel.label!=="studyos-v1"){channel.close();return;}
    this.channel=channel;channel.binaryType="arraybuffer";
    channel.onopen=()=>{this.status("Connected. Send a workspace from either device.");this.onConnected(true);};
    channel.onclose=()=>{this.incoming=null;this.status("Disconnected.");this.onConnected(false);};
    channel.onerror=()=>this.error(new Error("Connection error. Disconnect and pair again."));
    channel.onmessage=e=>{try{this.handle(e.data);}catch(err){this.incoming=null;this.error(err);this.close();}};
  }
  close(){
    this.incoming=null;
    if(this.channel){this.channel.onclose=null;this.channel.onmessage=null;this.channel.close();}
    this.pc.onconnectionstatechange=null;this.pc.close();this.onConnected(false);
  }
  // ===== SYNC 02. BOUNDED BINARY TRANSFER — START =====
  // Records and files travel together in the validated portable backup format.
  async send(blob){
    if(!this.ready||this.sending)throw new Error("Connect a device first.");
    if(!(blob instanceof Blob)||blob.size<12||blob.size>MAX_TRANSFER)throw new Error("Direct transfers are limited to 256 MB. Use a portable backup for larger libraries.");
    this.sending=true;
    try{
      this.channel.send(JSON.stringify({type:"start",size:blob.size}));
      for(let offset=0;offset<blob.size;offset+=CHUNK){
        const deadline=Date.now()+30000;
        while(this.channel.bufferedAmount>1024*1024){
          if(!this.ready||Date.now()>deadline)throw new Error("Transfer interrupted.");
          await sleep(25);
        }
        if(!this.ready)throw new Error("Transfer interrupted.");
        this.channel.send(await blob.slice(offset,offset+CHUNK).arrayBuffer());
        this.progress("Sending",Math.min(blob.size,offset+CHUNK),blob.size);
      }
      this.channel.send(JSON.stringify({type:"end"}));
      this.status("Sent. Review and accept the workspace on the receiving device.");
    }catch(err){this.close();throw err;}finally{this.sending=false;}
  }
  handle(data){
    if(typeof data==="string"){
      if(data.length>256)throw new Error("Invalid transfer message.");
      const msg=JSON.parse(data);
      if(msg.type==="start"){
        if(this.incoming||this.pending||!Number.isSafeInteger(msg.size)||msg.size<12||msg.size>MAX_TRANSFER)throw new Error("Invalid transfer size or an earlier transfer is still awaiting review.");
        this.incoming={size:msg.size,received:0,chunks:[]};this.status("Receiving workspace…");
      }else if(msg.type==="end"){
        const t=this.incoming;
        if(!t||t.received!==t.size)throw new Error("Incomplete transfer.");
        this.incoming=null;this.pending=true;
        this.receive(new Blob(t.chunks,{type:"application/octet-stream"}));
      }else throw new Error("Unknown transfer message.");
    }else{
      const t=this.incoming;
      if(!t||!(data instanceof ArrayBuffer)||data.byteLength===0||data.byteLength>CHUNK||t.received+data.byteLength>t.size)throw new Error("Invalid transfer chunk.");
      t.chunks.push(data);t.received+=data.byteLength;this.progress("Receiving",t.received,t.size);
    }
  }
  reviewed(){this.pending=false;}
}
// ===== SYNC 02. BOUNDED BINARY TRANSFER — END =====
