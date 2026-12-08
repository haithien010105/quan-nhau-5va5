import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

// This test is for the local Wrangler preview and a disposable local database only.
const base = 'http://127.0.0.1:4182';
const server = spawn('npm', ['start','--','--port','4182','--var','ADMIN_USER_IDS:local-test-owner'], {stdio:'ignore', detached:true});
const request = (path, opts = {}) => fetch(base + path, opts);
try {
  let ready = false;
  for (let i = 0; i < 80; i++) {
    try { await request('/api/menu'); ready = true; break; }
    catch { await new Promise(resolve => setTimeout(resolve,250)); }
  }
  assert.ok(ready, 'Local server did not start');
  for (const path of ['/','/index.html','/thuc-don.html','/khong-gian.html','/lien-he.html','/admin/index.html','/assets/app.js']) {
    const res = await request(path);
    console.log(path, res.status);
    assert.equal(res.status, 200);
  }
  let res = await request('/api/menu'); assert.equal(res.status,200);
  let body = await res.json(); assert.equal(body.items.length,49);
  assert.ok(body.items.every(x => x.priceStatus === 'sample'));
  res = await request('/api/admin/dishes'); assert.equal(res.status,401);
  const headers = {'oai-authenticated-user-id':'local-test-owner','content-type':'application/json',origin:base};
  res = await request('/api/admin/dishes',{method:'POST',headers,body:JSON.stringify({name:'Món kiểm thử',price:70000,category:'khác',visible:true})});
  assert.equal(res.status,201); let created = (await res.json()).item;
  res = await request('/api/menu'); body = await res.json(); assert.ok(body.items.some(x => x.id === created.id));
  res = await request('/api/admin/dishes/'+created.id,{method:'PATCH',headers,body:JSON.stringify({revision:created.revision,visible:false,price:50000})});
  assert.equal(res.status,200); let updated = (await res.json()).item; assert.equal(updated.visible,false); assert.equal(updated.priceStatus,'sample');
  res = await request('/api/menu'); body = await res.json(); assert.ok(!body.items.some(x => x.id === created.id));
  res = await request('/api/admin/dishes/'+created.id,{method:'PATCH',headers,body:JSON.stringify({revision:created.revision,visible:true})}); assert.equal(res.status,409);
  res = await request('/api/admin/dishes/'+created.id,{method:'PATCH',headers,body:JSON.stringify({revision:updated.revision,visible:true})}); assert.equal(res.status,200);
  res = await request('/api/menu'); body = await res.json(); assert.ok(body.items.some(x => x.id === created.id));
  updated = (await (await request('/api/admin/dishes',{headers})).json()).items.find(x => x.id === created.id);
  res = await request('/api/admin/dishes/'+created.id,{method:'PATCH',headers,body:JSON.stringify({revision:updated.revision,visible:false})}); assert.equal(res.status,200);
  res = await request('/api/admin/dishes',{headers:{'oai-authenticated-user-id':'untrusted-user'}}); assert.equal(res.status,403);
  console.log('Đã kiểm tra 49 món, thêm, sửa, ẩn/hiện, xung đột phiên bản và quyền (giả lập).');
} finally {
  try { process.kill(-server.pid, 'SIGTERM'); } catch {}
}
