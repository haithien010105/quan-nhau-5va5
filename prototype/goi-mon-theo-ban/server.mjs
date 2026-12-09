import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { TABLE_COUNT, isTableNumber } from './public/table-config.mjs';

// A local-only demonstration. Do not expose it to the Internet or process real payments.
const root = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(root, 'menu.js'), 'utf8');
const menu = JSON.parse(source.match(/^\s*window\.MENU_ITEMS\s*=\s*(\[[\s\S]*\])\s*;\s*$/)[1]);
const byId = new Map(menu.map(m => [m.id, m]));
const key = process.env.STAFF_KEY;
if (!key || key.length < 12) throw new Error('STAFF_KEY cần ít nhất 12 ký tự, chỉ dùng cho bản thử cục bộ.');
const db = new DatabaseSync(process.env.DEMO_DB || join(root, 'demo.sqlite'));
db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS visits (id TEXT PRIMARY KEY, table_no INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('open','closed')), started_at TEXT NOT NULL, closed_at TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS open_visit_per_table ON visits(table_no) WHERE status='open';
CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, request_id TEXT UNIQUE NOT NULL, payload TEXT NOT NULL, visit_id TEXT NOT NULL REFERENCES visits(id), status TEXT NOT NULL CHECK(status IN ('pending','confirmed','cancelled')), created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS order_items (id INTEGER PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), dish_id INTEGER NOT NULL, name TEXT NOT NULL, price INTEGER NOT NULL, qty INTEGER NOT NULL, note TEXT NOT NULL);`);
const sql = (query,...args) => db.prepare(query).all(...args);
const run = (query,...args) => db.prepare(query).run(...args);
const one = (query,...args) => db.prepare(query).get(...args);
const statusError = (status,message) => Object.assign(new Error(message),{status});
const tableNo = value => { const n=Number(value); if (!isTableNumber(n)) throw statusError(400,`Số bàn phải từ 1 đến ${TABLE_COUNT}.`); return n; };
const send = (res,status,data) => { res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data)); };
function auth(req) { const actual=Buffer.from((req.headers.authorization||'').replace(/^Bearer /,''));const expected=Buffer.from(key); if(actual.length!==expected.length || !timingSafeEqual(actual,expected)) throw statusError(401,'Mã nhân viên không đúng.'); }
function checkOrigin(req){const origin=req.headers.origin; if(!origin || origin!==`http://${req.headers.host}`) throw statusError(403,'Nguồn yêu cầu không hợp lệ.');}
async function body(req){if((req.headers['content-type']||'').split(';')[0]!=='application/json')throw statusError(415,'Cần dữ liệu JSON.');let b='';for await(const x of req){b+=x;if(Buffer.byteLength(b)>16384)throw statusError(413,'Dữ liệu quá lớn.');}try{return JSON.parse(b)}catch{throw statusError(400,'Dữ liệu không hợp lệ.')}}
function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec('COMMIT');return v}catch(e){db.exec('ROLLBACK');throw e}}
function visitDetails(n) {const visit=one("SELECT id,table_no,status,started_at FROM visits WHERE table_no=? AND status='open'",n);if(!visit)return {table:n,visit:null,orders:[],total:0};const orders=sql('SELECT id,status,created_at FROM orders WHERE visit_id=? ORDER BY created_at,id',visit.id).map(o=>({...o,items:sql('SELECT dish_id,name,price,qty,note FROM order_items WHERE order_id=? ORDER BY id',o.id)}));const total=orders.filter(o=>o.status==='confirmed').flatMap(o=>o.items).reduce((sum,x)=>sum+x.price*x.qty,0);return {table:n,visit,orders,total};}
const files={'/':'customer.html','/nhan-don':'staff.html','/qr-ban':'qr.html','/style.css':'style.css','/qr.css':'qr.css','/qr-page.mjs':'qr-page.mjs','/qr-utils.mjs':'qr-utils.mjs','/table-config.mjs':'table-config.mjs','/customer.js':'customer.js','/staff.js':'staff.js'};
export async function handle(req,res){try{
 const url=new URL(req.url,'http://127.0.0.1');const path=url.pathname;
 if(req.method==='GET' && path==='/vendor/qrcode.mjs') {res.writeHead(200,{'content-type':'text/javascript; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});return res.end(readFileSync(join(root,'vendor','qrcode.mjs')));}
 if(req.method==='GET' && files[path]) {const name=files[path];res.writeHead(200,{'content-type':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});return res.end(readFileSync(join(root,'public',name)));}
 if(req.method==='GET' && path==='/api/menu') return send(res,200,{items:menu,priceStatus:'sample'});
 if(req.method==='POST' && path==='/api/orders') {checkOrigin(req);const data=await body(req);const n=tableNo(data.table);if(typeof data.requestId!=='string'||!/^[-a-f0-9]{36}$/.test(data.requestId))throw statusError(400,'Mã yêu cầu không hợp lệ.');if(!Array.isArray(data.items)||!data.items.length||data.items.length>30)throw statusError(400,'Vui lòng chọn từ 1 đến 30 món.');const unique=new Set();const items=data.items.map(x=>{const dish=byId.get(x.id);if(!dish||unique.has(x.id)||!Number.isInteger(x.qty)||x.qty<1||x.qty>20||typeof x.note!=='string'||x.note.length>100||/[\u0000-\u001f\u007f]/.test(x.note))throw statusError(400,'Món, số lượng hoặc ghi chú không hợp lệ.');unique.add(x.id);return {id:dish.id,name:dish.name,price:dish.price,qty:x.qty,note:x.note.trim()};});const payload=JSON.stringify({table:n,items});const result=transaction(()=>{const existing=one('SELECT id,payload FROM orders WHERE request_id=?',data.requestId);if(existing){if(existing.payload!==payload)throw statusError(409,'Yêu cầu đã được sử dụng cho đơn khác.');return {id:existing.id,duplicate:true};}let visit=one("SELECT id FROM visits WHERE table_no=? AND status='open'",n);if(!visit){visit={id:randomUUID()};run("INSERT INTO visits (id,table_no,status,started_at) VALUES (?,?,'open',?)",visit.id,n,new Date().toISOString());}const id=randomUUID();run("INSERT INTO orders (id,request_id,payload,visit_id,status,created_at) VALUES (?,?,?,?,'pending',?)",id,data.requestId,payload,visit.id,new Date().toISOString());for(const x of items)run('INSERT INTO order_items (order_id,dish_id,name,price,qty,note) VALUES (?,?,?,?,?,?)',id,x.id,x.name,x.price,x.qty,x.note);return {id,duplicate:false};});return send(res,200,result);}
 if(path.startsWith('/api/staff/')) {auth(req);if(req.method!=='GET')checkOrigin(req);
  if(req.method==='GET' && path==='/api/staff/tables')return send(res,200,{tables:Array.from({length:TABLE_COUNT},(_,i)=>visitDetails(i+1))});
  const change=path.match(/^\/api\/staff\/orders\/([\w-]+)\/(confirm|cancel)$/);if(req.method==='POST'&&change){const action=change[2]==='confirm'?'confirmed':'cancelled';const r=run("UPDATE orders SET status=? WHERE id=? AND status='pending' AND EXISTS (SELECT 1 FROM visits WHERE id=orders.visit_id AND status='open')",action,change[1]);if(r.changes!==1)throw statusError(409,'Đơn không còn chờ xử lý.');return send(res,200,{status:action});}
  const close=path.match(/^\/api\/staff\/tables\/(\d+)\/close$/);if(req.method==='POST'&&close){const n=tableNo(close[1]);const result=transaction(()=>{const details=visitDetails(n);if(!details.visit)throw statusError(404,'Bàn chưa có lượt ăn.');if(details.orders.some(o=>o.status==='pending'))throw statusError(409,'Còn đơn chưa xử lý.');if(!details.orders.some(o=>o.status==='confirmed'))throw statusError(409,'Chưa có món được xác nhận.');run("UPDATE visits SET status='closed',closed_at=? WHERE id=? AND status='open'",new Date().toISOString(),details.visit.id);return details;});return send(res,200,{message:'Đã kết thúc lượt thử; không xác nhận thanh toán.',bill:result});}
 }
 return send(res,404,{error:'Không tìm thấy.'});
 }catch(e){return send(res,e.status||500,{error:e.status?e.message:'Không thể xử lý yêu cầu.'});}}
const server=createServer(handle);server.listen(Number(process.env.PORT||4188),'127.0.0.1',()=>console.log('Bản thử cục bộ: http://127.0.0.1:'+(process.env.PORT||4188)));
