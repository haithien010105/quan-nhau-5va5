import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
const base='http://127.0.0.1:4184';
const p=spawn('npm',['start','--','--port','4184'],{stdio:'ignore',detached:true});
try{
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(base+'/api/menu')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,200))}assert.ok(ready);
 const response=await fetch(base+'/api/setup-staging',{method:'POST',headers:{origin:base,'content-type':'application/json','oai-authenticated-user-id':'fake-owner-for-local-test'},body:'{}',signal:AbortSignal.timeout(7000)});
 assert.equal(response.status,404);
 const authorized=await fetch(base+'/api/staff/tables',{headers:{'oai-authenticated-user-id':'fake-owner-for-local-test'},signal:AbortSignal.timeout(7000)});assert.equal(authorized.status,200);
 const outsider=await fetch(base+'/api/staff/tables',{headers:{'oai-authenticated-user-id':'other'},signal:AbortSignal.timeout(7000)});assert.equal(outsider.status,403);
 console.log('Khi tắt bootstrap: thiết lập bị từ chối; quyền nhân viên đã gắn vẫn dùng được trong bản thử cục bộ.');
}finally{try{process.kill(-p.pid,'SIGTERM')}catch{}}
