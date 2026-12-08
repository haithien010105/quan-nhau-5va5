// Explicit one-time initialization helper. Do not expose this function as a public endpoint.
const SEED_KEY = 'quan-nhau-5va5-original-menu-2026-12-v1';
// Exact bytes of the reviewed assets/menu.js snapshot; a changed menu requires a new seed plan.
const EXPECTED_SHA256 = 'f9fc0028ad7bedf47bbb7c8f7122829c90afa39c3f0b4beda30fc0b79356abd5';
const GROUPS = new Set(['bò', 'gà', 'cá_hải_sản', 'ốc_ếch', 'rau', 'khác']);
const CHICKEN_130K = new Set(['Gà lá giang', 'Gà hấp hành', 'Gà nướng']);
const KEYS = new Set(['id', 'name', 'price', 'category', 'note']);

// Parse the checked-in data without running JavaScript from a file.
export function parseSeedMenuSource(source) {
  if (typeof source !== 'string' || source.length > 200000) throw new Error('Nguồn thực đơn không hợp lệ.');
  const match = source.match(/^\s*window\.MENU_ITEMS\s*=\s*(\[[\s\S]*\])\s*;\s*$/);
  if (!match) throw new Error('Nguồn thực đơn không có định dạng được hỗ trợ.');
  let items;
  try { items = JSON.parse(match[1]); }
  catch { throw new Error('Dữ liệu thực đơn không phải JSON hợp lệ.'); }
  if (!Array.isArray(items) || items.length !== 49) throw new Error('Dữ liệu gốc phải có đúng 49 món.');
  const ids = new Set();
  const names = new Set();
  const chickensFound = new Set();
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).some(key => !KEYS.has(key))) {
      throw new Error('Món có cấu trúc không hợp lệ.');
    }
    if (!Number.isSafeInteger(item.id) || item.id < 1 || item.id > 49 || ids.has(item.id)) throw new Error('Mã món không hợp lệ hoặc bị lặp.');
    ids.add(item.id);
    if (typeof item.name !== 'string' || !item.name.trim() || item.name !== item.name.trim()
      || item.name.length > 100 || /[\u0000-\u001f\u007f]/.test(item.name)) throw new Error('Tên món không hợp lệ.');
    const normalizedName = item.name.normalize('NFC');
    if (names.has(normalizedName.toLocaleLowerCase('vi'))) throw new Error('Tên món bị lặp.');
    names.add(normalizedName.toLocaleLowerCase('vi'));
    if (!GROUPS.has(item.category)) throw new Error('Nhóm món không hợp lệ.');
    if (typeof item.note !== 'string' || item.note.length > 200 || /[\u0000-\u001f\u007f]/.test(item.note)) throw new Error('Ghi chú không hợp lệ.');
    const chicken = CHICKEN_130K.has(normalizedName);
    if (!Number.isSafeInteger(item.price) || item.price !== (chicken ? 130000 : 60000)) throw new Error('Giá mẫu không đúng phương án ban đầu.');
    if (chicken) chickensFound.add(normalizedName);
    if (normalizedName === 'Gà nướng' && item.note !== 'Cần liên hệ trước') throw new Error('Thiếu ghi chú gà nướng.');
  }
  if (chickensFound.size !== CHICKEN_130K.size) throw new Error('Thiếu món gà theo dữ liệu gốc.');
  return items.map(item => ({ ...item, name: item.name.normalize('NFC'), note: item.note.normalize('NFC') }))
    .sort((a, b) => a.id - b.id);
}

// marker + 49 writes + verification are a single D1 batch/transaction.
// Existing data without a marker is never overwritten; an existing marker always wins.
export async function seedInitialMenu(db, source) {
  const items = parseSeedMenuSource(source);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  if (hash !== EXPECTED_SHA256) throw new Error('Nguồn thực đơn khác bản đã xác nhận; cần đối chiếu trước khi nhập.');
  if (!db || typeof db.prepare !== 'function' || typeof db.batch !== 'function') throw new Error('Cần database D1 hỗ trợ batch nguyên tử.');
  const token = crypto.randomUUID();
  const now = new Date().toISOString();
  const marker = db.prepare(
    'INSERT INTO menu_seed_markers (seed_key, run_token, item_count, created_at) SELECT ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM dishes) AND NOT EXISTS (SELECT 1 FROM menu_seed_markers) ON CONFLICT(seed_key) DO NOTHING'
  ).bind(SEED_KEY, token, 49, now);
  const inserts = items.map(item => db.prepare(
    "INSERT INTO dishes (id, name, price, category, note, visible, revision, created_at, updated_at, price_status) SELECT ?, ?, ?, ?, ?, 1, 1, ?, ?, 'sample' WHERE EXISTS (SELECT 1 FROM menu_seed_markers WHERE seed_key = ? AND run_token = ?)"
  ).bind(`legacy-${String(item.id).padStart(3, '0')}`, item.name, item.price, item.category, item.note, now, now, SEED_KEY, token));
  const check = db.prepare(
    'SELECT EXISTS(SELECT 1 FROM menu_seed_markers) AS initialized, (SELECT COUNT(*) FROM dishes) AS dish_count'
  );
  const results = await db.batch([marker, ...inserts, check]);
  if (results.length !== 51 || results.some(result => result.success === false)) throw new Error('Không xác định được kết quả khởi tạo thực đơn.');
  const insertedMarker = Number(results[0].meta?.changes);
  const row = results[50]?.results?.[0];
  if (!row || !Number.isInteger(insertedMarker)) throw new Error('Không xác định được kết quả khởi tạo thực đơn.');
  if (insertedMarker === 1) {
    const insertedCount = results.slice(1, 50).reduce((sum, result) => sum + Number(result.meta?.changes), 0);
    if (insertedCount !== 49 || Number(row.dish_count) !== 49) throw new Error('Số món khởi tạo không khớp; cần kiểm tra dữ liệu.');
    return { status: 'initialized', inserted: 49 };
  }
  if (insertedMarker !== 0) throw new Error('Không xác định được kết quả khởi tạo thực đơn.');
  return Number(row.initialized) === 1
    ? { status: 'already_initialized', inserted: 0 }
    : { status: 'not_empty', inserted: 0 };
}
