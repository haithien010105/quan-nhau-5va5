// Prototype for a Sites Worker + D1. Never deploy without verified dispatch identity,
// owner authorization, abuse protection, and an explicit production rollout plan.
const TABLE_COUNT = 20;
const BODY_LIMIT = 16384;
class HttpError extends Error { constructor(status,message){super(message);this.status=status;} }
const fail = (status,message) => { throw new HttpError(status,message); };
const json = (data,status=200) => Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
function origin(req){if(req.headers.get('origin')!==new URL(req.url).origin) fail(403,'Nguồn yêu cầu không hợp lệ.');}
function staff(req,env){
  // Trust this header ONLY after Sites dispatch removes user-supplied copies and injects its own.
  const id=req.headers.get('oai-authenticated-user-id');
  if(!id)fail(401,'Vui lòng đăng nhập.');
  const allowed=String(env.ADMIN_USER_IDS||'').split(',').map(s=>s.trim()).filter(Boolean);
  if(!allowed.length)fail(503,'Chưa cấu hình quyền nhân viên.');
  if(!allowed.includes(id))fail(403,'Tài khoản không có quyền nhận đơn.');
}
async function readBody(req){
  if((req.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json')fail(415,'Cần dữ liệu JSON.');
  if(Number(req.headers.get('content-length'))>BODY_LIMIT)fail(413,'Dữ liệu quá lớn.');
  if(!req.body)fail(400,'Thiếu dữ liệu.');
  let count=0,text='';const decoder=new TextDecoder('utf-8',{fatal:true});const reader=req.body.getReader();
  try{while(true){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>BODY_LIMIT){await reader.cancel();fail(413,'Dữ liệu quá lớn.');}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();const v=JSON.parse(text);if(!v||typeof v!=='object'||Array.isArray(v))throw Error();return v;}catch(e){if(e instanceof HttpError)throw e;fail(400,'Dữ liệu không hợp lệ.');}
}
function validOrder(data){
  if(Object.keys(data).some(k=>!['table','requestId','items'].includes(k)))fail(400,'Dữ liệu đơn không hợp lệ.');
  if(!Number.isInteger(data.table)||data.table<1||data.table>TABLE_COUNT)fail(400,'Số bàn không hợp lệ.');
  if(typeof data.requestId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(data.requestId))fail(400,'Mã yêu cầu không hợp lệ.');
  if(!Array.isArray(data.items)||data.items.length<1||data.items.length>30)fail(400,'Vui lòng chọn từ 1 đến 30 món.');
  const seen=new Set();
  const items=data.items.map(x=>{
    if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!['id','qty','note','expectedPrice','expectedPriceStatus'].includes(k)))fail(400,'Dữ liệu món không hợp lệ.');
    if(typeof x.id!=='string'||!/^[-a-zA-Z0-9_]{1,64}$/.test(x.id)||seen.has(x.id)||!Number.isInteger(x.qty)||x.qty<1||x.qty>20||typeof x.note!=='string'||x.note.length>100||/[\u0000-\u001f\u007f]/.test(x.note)||!Number.isSafeInteger(x.expectedPrice)||x.expectedPrice<0||x.expectedPrice>1000000000||!['sample','actual'].includes(x.expectedPriceStatus)) fail(400,'Món, giá, số lượng hoặc ghi chú không hợp lệ.');
    seen.add(x.id);return {id:x.id,qty:x.qty,note:x.note.normalize('NFC').trim(),expectedPrice:x.expectedPrice,expectedPriceStatus:x.expectedPriceStatus};
  });
  return {table:data.table,requestId:data.requestId.toLowerCase(),items};
}
async function submit(db,data){
  const canonical=JSON.stringify({table:data.table,items:data.items});
  const previous=await db.prepare('SELECT id, request_payload FROM customer_orders WHERE request_id = ?').bind(data.requestId).first();
  if(previous){if(previous.request_payload!==canonical)fail(409,'Mã yêu cầu đã dùng cho một đơn khác.');return {id:previous.id,duplicate:true};}
  const now=new Date().toISOString(),visitId=crypto.randomUUID(),orderId=crypto.randomUUID();
  const itemsJson=JSON.stringify(data.items);
  // All three kinds of writes run in ONE D1 batch transaction. Compare menu state inside
  // that transaction, so price/visibility edits cannot race between validation and insertion.
  const validMenu=`(SELECT count(*) FROM json_each(?) AS j JOIN dishes AS d ON d.id=json_extract(j.value,'$.id') WHERE d.visible=1 AND d.price=json_extract(j.value,'$.expectedPrice') AND d.price_status=json_extract(j.value,'$.expectedPriceStatus')) = ?`;
  const createVisit=db.prepare(`INSERT INTO dining_visits (id,table_no,status,started_at) SELECT ?,?,'open',? WHERE NOT EXISTS (SELECT 1 FROM customer_orders WHERE request_id=?) AND NOT EXISTS (SELECT 1 FROM dining_visits WHERE table_no=? AND status='open') AND ${validMenu} ON CONFLICT DO NOTHING`).bind(visitId,data.table,now,data.requestId,data.table,itemsJson,data.items.length);
  const createOrder=db.prepare(`INSERT INTO customer_orders (id,request_id,request_payload,visit_id,status,created_at) SELECT ?,?,?,v.id,'pending',? FROM dining_visits v WHERE v.table_no=? AND v.status='open' AND ${validMenu} ON CONFLICT(request_id) DO NOTHING`).bind(orderId,data.requestId,canonical,now,data.table,itemsJson,data.items.length);
  const lines=data.items.map(x=>db.prepare(`INSERT INTO order_lines (order_id,dish_id,name,price,price_status,qty,note) SELECT ?,d.id,d.name,d.price,d.price_status,?,? FROM dishes d WHERE d.id=? AND EXISTS (SELECT 1 FROM customer_orders WHERE id=?)`).bind(orderId,x.qty,x.note,x.id,orderId));
  const results=await db.batch([createVisit,createOrder,...lines]);
  if(results.some(r=>r.success===false))throw Error('D1 batch failed');
  if(Number(results[1]?.meta?.changes)===1){
    if(lines.some((_,i)=>Number(results[i+2]?.meta?.changes)!==1))throw Error('Unexpected incomplete order');
    return {id:orderId,duplicate:false};
  }
  const existing=await db.prepare('SELECT id,request_payload FROM customer_orders WHERE request_id=?').bind(data.requestId).first();
  if(existing){if(existing.request_payload!==canonical)fail(409,'Mã yêu cầu đã dùng cho một đơn khác.');return {id:existing.id,duplicate:true};}
  fail(409,'Thực đơn hoặc giá đã thay đổi. Vui lòng tải lại thực đơn trước khi gửi.');
}
async function listTables(db){
 const result=await db.prepare(`SELECT v.id AS visit_id,v.table_no,v.started_at,o.id AS order_id,o.status AS order_status,o.created_at,l.dish_id,l.name,l.price,l.price_status,l.qty,l.note FROM dining_visits v LEFT JOIN customer_orders o ON o.visit_id=v.id LEFT JOIN order_lines l ON l.order_id=o.id WHERE v.status='open' ORDER BY v.table_no,o.created_at,o.id,l.id`).all();
 const tables=Array.from({length:TABLE_COUNT},(_,i)=>({table:i+1,visit:null,orders:[],total:0}));
 const byOrder=new Map();
 for(const r of result.results){const t=tables[r.table_no-1];if(!t)continue;t.visit ||= {id:r.visit_id,table_no:r.table_no,status:'open',started_at:r.started_at};if(!r.order_id)continue;let o=byOrder.get(r.order_id);if(!o){o={id:r.order_id,status:r.order_status,created_at:r.created_at,items:[]};byOrder.set(r.order_id,o);t.orders.push(o);}if(r.dish_id){const x={dish_id:r.dish_id,name:r.name,price:r.price,priceStatus:r.price_status,qty:r.qty,note:r.note};o.items.push(x);if(o.status==='confirmed')t.total+=x.price*x.qty;}}
 return tables;
}
async function route(req,env){
 const path=new URL(req.url).pathname;const db=env.DB;if(!db||typeof db.prepare!=='function'||typeof db.batch!=='function')fail(503,'Chưa kết nối dữ liệu.');
 if(path==='/api/orders'){
  if(req.method!=='POST')return json({error:'Phương thức không hỗ trợ.'},405);
  origin(req);return json(await submit(db,validOrder(await readBody(req))),201);
 }
 if(path.startsWith('/api/staff/')){
  staff(req,env);
  if(path==='/api/staff/tables'&&req.method==='GET')return json({tables:await listTables(db)});
  if(req.method!=='POST')return json({error:'Không tìm thấy.'},404);
  origin(req);
  const action=path.match(/^\/api\/staff\/orders\/([a-fA-F0-9-]{36})\/(confirm|cancel)$/);
  if(action){const state=action[2]==='confirm'?'confirmed':'cancelled';const r=await db.prepare("UPDATE customer_orders SET status=? WHERE id=? AND status='pending' AND EXISTS (SELECT 1 FROM dining_visits v WHERE v.id=customer_orders.visit_id AND v.status='open')").bind(state,action[1]).run();if(Number(r.meta.changes)!==1)fail(409,'Đơn không còn chờ xử lý.');return json({status:state});}
  const close=path.match(/^\/api\/staff\/tables\/(\d+)\/close$/);
  if(close){const n=Number(close[1]);if(!Number.isInteger(n)||n<1||n>TABLE_COUNT)fail(400,'Số bàn không hợp lệ.');
   const r=await db.prepare("UPDATE dining_visits SET status='closed',closed_at=? WHERE table_no=? AND status='open' AND EXISTS (SELECT 1 FROM customer_orders o WHERE o.visit_id=dining_visits.id AND o.status='confirmed') AND NOT EXISTS (SELECT 1 FROM customer_orders o WHERE o.visit_id=dining_visits.id AND o.status='pending')").bind(new Date().toISOString(),n).run();if(Number(r.meta.changes)!==1)fail(409,'Bàn không có món đã nhận hoặc còn đơn chờ.');return json({message:'Đã kết thúc lượt ăn. Chưa xác nhận thanh toán.'});}
 }
 return json({error:'Không tìm thấy.'},404);
}
export default {async fetch(req,env){try{return await route(req,env);}catch(e){if(e instanceof HttpError)return json({error:e.message},e.status);return json({error:'Không thể xử lý yêu cầu.'},500);}}};
