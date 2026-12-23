// Mocked API contract test. No real account tokens, Google calls or uploads.
import assert from "node:assert/strict";
import {connectDrive,connected,disconnectDrive,listSnapshots,uploadSnapshot,fetchSnapshot,deleteSnapshot} from "../storage/drive-sync.js";
let scope,client;
globalThis.google={accounts:{oauth2:{initTokenClient(config){scope=config.scope;client=config.client_id;return {requestAccessToken(){config.callback({access_token:"mock-token",expires_in:3600})}}}}}};
await connectDrive("example.apps.googleusercontent.com");
assert.equal(scope,"https://www.googleapis.com/auth/drive.appdata");assert.equal(client,"example.apps.googleusercontent.com");assert(connected());
const calls=[];let uploaded;
globalThis.fetch=async(url,options)=>{
    url=String(url);calls.push({url,options});
    assert.equal(options.headers.Authorization,"Bearer mock-token");
    if(url.includes("uploadType=resumable")&&options.method==="POST"){
        const m=JSON.parse(options.body);assert.deepEqual(m.parents,["appDataFolder"]);
        assert(m.name.startsWith("StudyOS-snapshot-"));
        return new Response(null,{status:200,headers:{Location:"https://www.googleapis.com/upload/session-mock"}});
    }
    if(url.endsWith("session-mock")){assert.equal(options.method,"PUT");uploaded=await options.body.text();return Response.json({id:"snapshot1"});}
    if(url.includes("alt=media"))return new Response(uploaded);
    if(options.method==="DELETE")return new Response(null,{status:204});
    assert(url.includes("spaces=appDataFolder"));return Response.json({files:[{id:"snapshot1",name:"StudyOS-snapshot-test",size:"4",createdTime:"2026-12-22T00:00:00Z"}]});
};
assert.equal((await uploadSnapshot(new Blob(["test"]))).id,"snapshot1");
assert.equal((await listSnapshots())[0].id,"snapshot1");assert.equal(await (await fetchSnapshot("snapshot1")).text(),"test");
await deleteSnapshot("snapshot1");disconnectDrive();assert(!connected());
await assert.rejects(()=>listSnapshots(),/Connect/);
console.log("PASS: scoped OAuth mock, immutable upload session, list, download, delete, disconnect");
