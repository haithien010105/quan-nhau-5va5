import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
const base='http://127.0.0.1:4192';
const p=spawn('npm',['start','--','--port','4192','--var','STAGING_SEED_ENABLED:true'],{stdio:'ignore',detached:true});
try{
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(base+'/api/menu')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,200))}assert.ok(ready);
 const r=await fetch(base+'/api/seed-staging-service',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(10000)});
 assert.equal(r.status,404);console.log('Endpoint nhập tạm đã được gỡ.');
}finally{try{process.kill(-p.pid,'SIGTERM')}catch{}}
