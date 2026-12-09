import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import api from '../src/orders-api.mjs';
const root=new URL('./fixtures/',import.meta.url);
const schemas=await Promise.all(['0001_create_dishes.sql','0003_add_price_status.sql'].map(n=>readFile(new URL(n,root),'utf8')));
const ordersSchema=await readFile(new URL('../migrations/0001_orders_prototype.sql',import.meta.url),'utf8');
const SITE='https://5va5.example.test',OWNER='owner-scoped-id',headers={'oai-authenticated-user-id':OWNER};
function fixture(t){
 const sql=new DatabaseSync(':memory:');for(const schema of [...schemas,ordersSchema])sql.exec(schema);t.after(()=>sql.close());
 const insert=sql.prepare("INSERT INTO dishes (id,name,price,price_status,category,note,visible,revision,created_at,updated_at) VALUES (?,?,?,?,'khác','',?,1,'2026','2026')");
 insert.run('dish-1','Lá sách luộc',60000,'sample',1);insert.run('dish-2','Gà hấp hành',130000,'actual',1);insert.run('hidden','Món tạm nghỉ',70000,'sample',0);
 const db={failAt:-1,beforeBatch:null,prepare(text){const p={text,values:[],bind(...values){this.values=values;return this;},async first(){return sql.prepare(text).get(...this.values)??null;},async all(){return {results:sql.prepare(text).all(...this.values)}},async run(){return {success:true,meta:{changes:Number(sql.prepare(text).run(...this.values).changes)}}}};return p;},async batch(stmts){if(this.beforeBatch){this.beforeBatch();this.beforeBatch=null;}sql.exec('BEGIN');try{const result=[];for(let i=0;i<stmts.length;i++){if(this.failAt===i)throw Error('injected write failure');result.push({success:true,meta:{changes:Number(sql.prepare(stmts[i].text).run(...stmts[i].values).changes)}});}sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const env={DB:db,ADMIN_USER_IDS:OWNER};
 const call=async(path,{method='GET',body,extraHeaders={},envOverride={}}={})=>{const h={...extraHeaders};if(body!==undefined){h.origin=SITE;h['content-type']='application/json';Object.assign(h,extraHeaders)}const req=new Request(SITE+path,{method,headers:h,...(body!==undefined?{body:typeof body==='string'?body:JSON.stringify(body)}:{})});const res=await api.fetch(req,{...env,...envOverride});return {status:res.status,body:await res.json(),headers:res.headers};};
 return {sql,db,call};
}
const item=(id='dish-1',expectedPrice=60000,expectedPriceStatus='sample')=>({id,qty:2,note:'Ít cay',expectedPrice,expectedPriceStatus});
const payload=(table=1,items=[item()])=>({table,requestId:crypto.randomUUID(),items});
const post=(call,b,extraHeaders)=>call('/api/orders',{method:'POST',body:b,extraHeaders});

test('public menu snapshots, staff authorization, shared orders and safe closure',async t=>{
 const {call,sql}=fixture(t);assert.equal((await call('/api/staff/tables')).status,401);assert.equal((await call('/api/staff/tables',{extraHeaders:{'oai-authenticated-user-id':'other'}})).status,403);assert.equal((await call('/api/staff/tables',{extraHeaders:headers,envOverride:{ADMIN_USER_IDS:''}})).status,503);
 const a=await post(call,payload(20,[item(),item('dish-2',130000,'actual')]));assert.equal(a.status,201);assert.equal(a.body.duplicate,false);
 let tables=(await call('/api/staff/tables',{extraHeaders:headers})).body.tables;assert.equal(tables.length,20);let table=tables[19];assert.equal(table.orders.length,1);assert.equal(table.total,0);assert.deepEqual(table.orders[0].items.map(i=>i.price),[60000,130000]);
 assert.equal((await call('/api/staff/tables/20/close',{method:'POST',extraHeaders:{...headers,origin:SITE}})).status,409);
 sql.prepare("UPDATE dishes SET price=70000,name='Đã đổi' WHERE id='dish-1'").run();
 assert.equal((await call(`/api/staff/orders/${a.body.id}/confirm`,{method:'POST',extraHeaders:{...headers,origin:SITE}})).status,200);
 table=(await call('/api/staff/tables',{extraHeaders:headers})).body.tables[19];assert.equal(table.total,380000);assert.equal(table.orders[0].items[0].name,'Lá sách luộc');assert.equal(table.orders[0].items[0].price,60000);
 assert.equal((await call(`/api/staff/orders/${a.body.id}/confirm`,{method:'POST',extraHeaders:{...headers,origin:SITE}})).status,409);
 const closed=await call('/api/staff/tables/20/close',{method:'POST',extraHeaders:{...headers,origin:SITE}});assert.equal(closed.status,200);assert.match(closed.body.message,/Chưa xác nhận thanh toán/);
 assert.equal((await call('/api/staff/tables',{extraHeaders:headers})).body.tables[19].visit,null);
 const next=await post(call,payload(20,[item('dish-1',70000)]));assert.equal(next.status,201);assert.equal((await call('/api/staff/tables',{extraHeaders:headers})).body.tables[19].orders.length,1);
});

test('rejects stale/hidden menu state atomically, including a change just before D1 batch',async t=>{
 const {call,sql,db}=fixture(t);
 for(const x of [[item('hidden',70000)],[item('dish-1',50000)],[item('dish-2',130000,'sample')],[item('missing')]])assert.equal((await post(call,payload(3,x))).status,409);
 assert.equal(sql.prepare('SELECT count(*) n FROM dining_visits').get().n,0);
 db.beforeBatch=()=>sql.prepare("UPDATE dishes SET price=65000 WHERE id='dish-1'").run();
 assert.equal((await post(call,payload(3))).status,409);
 assert.equal(sql.prepare('SELECT count(*) n FROM dining_visits').get().n,0);assert.equal(sql.prepare('SELECT count(*) n FROM customer_orders').get().n,0);
});

test('idempotency under retries and concurrent requests',async t=>{
 const {call,sql}=fixture(t);const p=payload(1);const both=await Promise.all([post(call,p),post(call,p)]);assert.deepEqual(both.map(x=>x.status),[201,201]);assert.equal(both[0].body.id,both[1].body.id);assert.equal(both.filter(x=>x.body.duplicate).length,1);
 assert.equal((await post(call,{...p,items:[{...p.items[0],qty:3}]})).status,409);
 assert.equal(sql.prepare('SELECT count(*) n FROM customer_orders').get().n,1);assert.equal(sql.prepare('SELECT count(*) n FROM order_lines').get().n,1);
});

test('batch failure rolls back every write and never returns success',async t=>{
 const {call,sql,db}=fixture(t);db.failAt=2;assert.equal((await post(call,payload())).status,500);assert.equal(sql.prepare('SELECT count(*) n FROM customer_orders').get().n,0);assert.equal(sql.prepare('SELECT count(*) n FROM dining_visits').get().n,0);
});

test('invalid requests, authorization and origin checks do not mutate data',async t=>{
 const {call,sql}=fixture(t);const p=payload();for(const bad of [{...p,table:21},{...p,table:'1'},{...p,items:[item(),item()]},{...p,items:[{...item(),qty:0}]},{...p,items:[{...item(),price:1}]},{...p,requestId:'bad'}])assert.equal((await post(call,bad)).status,400);
 assert.equal((await post(call,p,{origin:'https://elsewhere.test'})).status,403);
 assert.equal((await call('/api/staff/tables/1/close',{method:'POST',extraHeaders:{...headers,origin:'https://evil.test'}})).status,403);
 assert.equal((await call('/api/staff/tables',{extraHeaders:headers,envOverride:{DB:null}})).status,503);
 assert.equal(sql.prepare('SELECT count(*) n FROM customer_orders').get().n,0);
});
