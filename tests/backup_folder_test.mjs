import assert from "node:assert/strict";
import {backupName,backupInfo,listFolderBackups,saveFolderBackup,ensureFolderPermission} from "../storage/backup-folder.js";
import {encodeSnapshot,decodeSnapshot} from "../storage/backup.js";
const a=backupName("My_laptop",new Date("2026-12-23T09:30:15.123Z"),"12345678");
const b=backupName("Tablet",new Date("2026-12-23T10:30:15.123Z"),"12345678");
assert.equal(backupInfo(a).device,"My-laptop");
assert.equal(backupInfo(a).date.toISOString(),"2026-12-23T09:30:15.123Z");
assert.equal(backupInfo(backupName("Tablet",new Date(),"12345678",true)),null);
assert.equal(backupInfo("private.txt"),null);
const files=new Map();
let fail=false;
const folder={
  async queryPermission(){return "prompt";},async requestPermission(){return "granted";},
  async *entries(){yield* files.entries();},
  async getFileHandle(name,opts={}){
    if(!files.has(name)&&!opts.create)throw new DOMException("Missing","NotFoundError");
    if(!files.has(name))files.set(name,{kind:"file",async createWritable(){return {async write(blob){if(fail)throw new Error("Disk full");files.get(name).blob=blob;},async close(){},async abort(){}};}});
    return files.get(name);
  },
  async removeEntry(name){files.delete(name);}
};
const blob=encodeSnapshot({records:[],files:[]},{device:"Tablet"});
assert.equal((await decodeSnapshot(blob)).device,"Tablet");
await ensureFolderPermission(folder);
await saveFolderBackup(folder,blob,a);await saveFolderBackup(folder,blob,b);
assert.deepEqual((await listFolderBackups(folder)).map(v=>v.name),[b,a]);
await assert.rejects(()=>saveFolderBackup(folder,blob,a),/already exists/);
fail=true;
const c=backupName("Tablet",new Date(),"12345678");
await assert.rejects(()=>saveFolderBackup(folder,blob,c),/Disk full/);
assert.equal(files.size,2);
assert.equal(files.get(a).blob,blob);
console.log("PASS: timestamp, device label, recovery exclusion, newest-first history, collision protection and failed-write cleanup");
