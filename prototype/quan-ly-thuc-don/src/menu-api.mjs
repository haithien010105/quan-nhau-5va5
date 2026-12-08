// Server-side API prototype: the hosting platform must inject trusted identity headers.
const CATEGORIES = new Set(['bò', 'gà', 'cá_hải_sản', 'ốc_ếch', 'rau', 'khác']);
const MUTABLE = new Set(['name', 'price', 'priceStatus', 'category', 'note', 'visible']);
const MAX_BODY_BYTES = 16 * 1024;

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function json(value, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(value), { status, headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...extraHeaders
  } });
}

function authorize(request, env) {
  // Never accept a client-provided credential or an email as proof of ownership.
  // This header is trusted only behind Sites dispatch, which injects user identity.
  const userId = request.headers.get('oai-authenticated-user-id');
  if (!userId) throw new HttpError(401, 'Cần đăng nhập để quản lý thực đơn.');
  const admins = String(env.ADMIN_USER_IDS || '').split(',').map(v => v.trim()).filter(Boolean);
  if (!admins.length) throw new HttpError(503, 'Chưa cấu hình quyền quản trị.');
  if (!admins.includes(userId)) throw new HttpError(403, 'Tài khoản không có quyền quản lý.');
}

function checkOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin) {
    throw new HttpError(403, 'Nguồn yêu cầu không hợp lệ.');
  }
}

async function readJson(request) {
  const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw new HttpError(415, 'Cần gửi dữ liệu JSON.');
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) throw new HttpError(413, 'Dữ liệu quá lớn.');
  if (!request.body) throw new HttpError(400, 'Thiếu dữ liệu.');
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let text = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new HttpError(413, 'Dữ liệu quá lớn.');
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const value = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'JSON không hợp lệ.');
  }
}

function cleanText(value, field, max, required = false) {
  if (typeof value !== 'string') throw new HttpError(400, `${field} phải là chuỗi.`);
  const text = value.normalize('NFC').trim();
  if ((required && !text) || text.length > max || /[\u0000-\u001f\u007f]/.test(text)) {
    throw new HttpError(400, `${field} không hợp lệ.`);
  }
  return text;
}

function validate(input, { create }) {
  const allowed = new Set(create ? MUTABLE : [...MUTABLE, 'revision']);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new HttpError(400, 'Có trường dữ liệu không được hỗ trợ.');
  if (create && (!Object.hasOwn(input, 'name') || !Object.hasOwn(input, 'price') || !Object.hasOwn(input, 'category'))) {
    throw new HttpError(400, 'Cần tên món, giá và nhóm món.');
  }
  if (!create && (!Number.isSafeInteger(input.revision) || input.revision < 1)) {
    throw new HttpError(400, 'Cần phiên bản hợp lệ để cập nhật.');
  }
  const result = {};
  if (Object.hasOwn(input, 'name')) result.name = cleanText(input.name, 'Tên món', 100, true);
  if (Object.hasOwn(input, 'price')) {
    if (!Number.isSafeInteger(input.price) || input.price < 0 || input.price > 1000000000) throw new HttpError(400, 'Giá phải là số nguyên từ 0 đến 1.000.000.000 đồng.');
    result.price = input.price;
    // A changed amount cannot silently inherit an earlier confirmation.
    if (!Object.hasOwn(input, 'priceStatus')) result.price_status = 'sample';
  }
  if (Object.hasOwn(input, 'priceStatus')) {
    if (input.priceStatus !== 'sample' && input.priceStatus !== 'actual') throw new HttpError(400, 'Trạng thái giá không hợp lệ.');
    result.price_status = input.priceStatus;
  }
  if (Object.hasOwn(input, 'category')) {
    if (typeof input.category !== 'string' || !CATEGORIES.has(input.category)) throw new HttpError(400, 'Nhóm món không hợp lệ.');
    result.category = input.category;
  }
  if (Object.hasOwn(input, 'note')) result.note = cleanText(input.note, 'Ghi chú', 200);
  if (Object.hasOwn(input, 'visible')) {
    if (typeof input.visible !== 'boolean') throw new HttpError(400, 'Trạng thái hiển thị không hợp lệ.');
    result.visible = input.visible ? 1 : 0;
  }
  if (!create && !Object.keys(result).length) throw new HttpError(400, 'Không có thay đổi để lưu.');
  return result;
}

function record(row, admin = false) {
  const value = { id: row.id, name: row.name, price: row.price, priceStatus: row.price_status, category: row.category, note: row.note };
  if (admin) Object.assign(value, { visible: Boolean(row.visible), revision: row.revision, updatedAt: row.updated_at });
  return value;
}

async function find(db, id) {
  return db.prepare('SELECT id, name, price, price_status, category, note, visible, revision, created_at, updated_at FROM dishes WHERE id = ?')
    .bind(id).first();
}

async function handle(request, env) {
  const url = new URL(request.url);
  const db = env.DB;
  if (!db || typeof db.prepare !== 'function') throw new HttpError(503, 'Chưa kết nối dữ liệu thực đơn.');
  if (url.pathname === '/api/menu') {
    if (request.method !== 'GET') return json({ error: 'Phương thức không được hỗ trợ.' }, 405, { allow: 'GET' });
    const result = await db.prepare('SELECT id, name, price, price_status, category, note FROM dishes WHERE visible = 1 ORDER BY created_at, id').all();
    return json({ items: result.results.map(row => record(row)) });
  }
  if (url.pathname === '/api/admin/dishes') {
    authorize(request, env);
    if (request.method === 'GET') {
      const result = await db.prepare('SELECT id, name, price, price_status, category, note, visible, revision, created_at, updated_at FROM dishes ORDER BY created_at, id').all();
      return json({ items: result.results.map(row => record(row, true)) });
    }
    if (request.method !== 'POST') return json({ error: 'Phương thức không được hỗ trợ.' }, 405, { allow: 'GET, POST' });
    checkOrigin(request);
    const data = validate(await readJson(request), { create: true });
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await db.prepare('INSERT INTO dishes (id, name, price, category, note, visible, revision, created_at, updated_at, price_status) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)')
      .bind(id, data.name, data.price, data.category, data.note ?? '', data.visible ?? 1, now, now, data.price_status ?? 'sample').run();
    return json({ item: record(await find(db, id), true) }, 201);
  }
  const match = url.pathname.match(/^\/api\/admin\/dishes\/([a-zA-Z0-9_-]{1,64})$/);
  if (match) {
    authorize(request, env);
    if (request.method !== 'PATCH') return json({ error: 'Phương thức không được hỗ trợ.' }, 405, { allow: 'PATCH' });
    checkOrigin(request);
    const input = await readJson(request);
    const values = validate(input, { create: false });
    const fields = Object.keys(values); // Every key is produced by validate, including price_status.
    const setSql = fields.map(field => `${field} = ?`).join(', ');
    const now = new Date().toISOString();
    const result = await db.prepare(`UPDATE dishes SET ${setSql}, revision = revision + 1, updated_at = ? WHERE id = ? AND revision = ?`)
      .bind(...fields.map(field => values[field]), now, match[1], input.revision).run();
    if (result.meta.changes !== 1) {
      if (!await find(db, match[1])) throw new HttpError(404, 'Không tìm thấy món.');
      throw new HttpError(409, 'Món đã thay đổi; vui lòng tải lại trước khi lưu.');
    }
    return json({ item: record(await find(db, match[1]), true) });
  }
  return json({ error: 'Không tìm thấy đường dẫn.' }, 404);
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch (error) {
      if (error instanceof HttpError) return json({ error: error.message }, error.status);
      // Do not expose SQL or platform details to a client.
      return json({ error: 'Không thể xử lý yêu cầu.' }, 500);
    }
  }
};
