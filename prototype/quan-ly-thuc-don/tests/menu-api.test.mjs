import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import worker from '../src/menu-api.mjs';

const schema = await readFile(new URL('../migrations/0001_create_dishes.sql', import.meta.url), 'utf8');
const priceSchema = await readFile(new URL('../migrations/0003_add_price_status.sql', import.meta.url), 'utf8');
const SITE = 'https://quan.example.test';
const OWNER = 'site-scoped-owner-test-id';
const ADMIN = { 'oai-authenticated-user-id': OWNER };

function fixture(t) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(schema);
  sqlite.exec(priceSchema);
  t.after(() => sqlite.close());
  const db = {
    prepare(sql) {
      let values = [];
      return {
        bind(...input) { values = input; return this; },
        async first() { return sqlite.prepare(sql).get(...values) ?? null; },
        async all() { return { results: sqlite.prepare(sql).all(...values) }; },
        async run() { return { meta: { changes: Number(sqlite.prepare(sql).run(...values).changes) } }; }
      };
    }
  };
  const env = { DB: db, ADMIN_USER_IDS: OWNER };
  const call = async (url, { method = 'GET', body, headers = {}, envOverride = {} } = {}) => {
    const request = new Request(SITE + url, { method, headers: {
      ...(body !== undefined ? { origin: SITE, 'content-type': 'application/json' } : {}), ...headers
    }, ...(body !== undefined ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}) });
    const response = await worker.fetch(request, { ...env, ...envOverride });
    return { status: response.status, headers: response.headers, body: await response.json() };
  };
  return { call, sqlite };
}

const chicken = { name: 'Gà nướng', price: 130000, category: 'gà', note: 'Cần liên hệ trước', visible: true };

test('public menu shows visible items only; admin sees hidden items', async t => {
  const { call } = fixture(t);
  assert.equal((await call('/api/menu')).body.items.length, 0);
  const a = await call('/api/admin/dishes', { method: 'POST', headers: ADMIN, body: chicken });
  const b = await call('/api/admin/dishes', { method: 'POST', headers: ADMIN, body: { ...chicken, name: 'Gà tạm nghỉ', visible: false } });
  assert.equal(a.status, 201);
  assert.equal(b.status, 201);
  const publicView = await call('/api/menu');
  assert.deepEqual(publicView.body.items.map(x => x.name), ['Gà nướng']);
  assert.equal(publicView.body.items[0].price, 130000);
  assert.equal(publicView.headers.get('cache-control'), 'no-store');
  const adminView = await call('/api/admin/dishes', { headers: ADMIN });
  assert.equal(adminView.body.items.length, 2);
  assert.equal(adminView.body.items.find(x => x.name === 'Gà tạm nghỉ').visible, false);
});

test('admin endpoints fail closed for missing, unauthorized, or unconfigured identity', async t => {
  const { call } = fixture(t);
  assert.equal((await call('/api/admin/dishes')).status, 401);
  assert.equal((await call('/api/admin/dishes', { headers: { 'oai-authenticated-user-id': 'intruder' } })).status, 403);
  assert.equal((await call('/api/admin/dishes', { headers: ADMIN, envOverride: { ADMIN_USER_IDS: '' } })).status, 503);
  assert.equal((await call('/api/admin/dishes', { method: 'POST', body: chicken })).status, 401);
  assert.equal((await call('/api/menu')).body.items.length, 0);
});

test('create validates input, normalizes text, and persists data', async t => {
  const { call } = fixture(t);
  const created = await call('/api/admin/dishes', { method: 'POST', headers: ADMIN, body: { ...chicken, name: '  Ga\u0300 nướng  ' } });
  assert.equal(created.status, 201);
  assert.equal(created.body.item.name, 'Gà nướng');
  assert.equal(created.body.item.revision, 1);
  const fetched = await call('/api/admin/dishes', { headers: ADMIN });
  assert.equal(fetched.body.items[0].id, created.body.item.id);
  for (const bad of [
    { ...chicken, name: '   ' }, { ...chicken, name: 'x'.repeat(101) },
    { ...chicken, price: -1 }, { ...chicken, price: 1.5 }, { ...chicken, price: '60000' },
    { ...chicken, category: 'không có' }, { ...chicken, visible: 1 },
    { ...chicken, priceStatus: 'unconfirmed' }, { ...chicken, priceStatus: true },
    { ...chicken, note: 'x'.repeat(201) }, { ...chicken, unknown: 'x' },
    { price: 60000, category: 'gà' }
  ]) assert.equal((await call('/api/admin/dishes', { method: 'POST', headers: ADMIN, body: bad })).status, 400);
  assert.equal((await call('/api/admin/dishes', { headers: ADMIN })).body.items.length, 1);
});

test('same-origin and JSON are required for every mutation', async t => {
  const { call } = fixture(t);
  assert.equal((await call('/api/admin/dishes', { method: 'POST', body: chicken, headers: { ...ADMIN, origin: 'https://attacker.test' } })).status, 403);
  assert.equal((await call('/api/admin/dishes', { method: 'POST', body: chicken, headers: { ...ADMIN, origin: '' } })).status, 403);
  assert.equal((await call('/api/admin/dishes', { method: 'POST', body: chicken, headers: { ...ADMIN, 'content-type': 'text/plain' } })).status, 415);
  assert.equal((await call('/api/admin/dishes', { method: 'POST', body: '{', headers: ADMIN })).status, 400);
  assert.equal((await call('/api/admin/dishes', { method: 'POST', body: JSON.stringify({ name: 'x'.repeat(17000) }), headers: ADMIN })).status, 413);
  assert.equal((await call('/api/admin/dishes', { method: 'POST', body: '[]', headers: ADMIN })).status, 400);
  assert.equal((await call('/api/menu')).body.items.length, 0);
});

test('edit, hide and restore persist, and stale revisions cannot overwrite newer values', async t => {
  const { call } = fixture(t);
  const created = await call('/api/admin/dishes', { method: 'POST', body: chicken, headers: ADMIN });
  const id = created.body.item.id;
  const updated = await call(`/api/admin/dishes/${id}`, { method: 'PATCH', body: { revision: 1, price: 150000, visible: false }, headers: ADMIN });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.item.revision, 2);
  assert.equal(updated.body.item.price, 150000);
  assert.equal((await call('/api/menu')).body.items.length, 0);
  assert.equal((await call(`/api/admin/dishes/${id}`, { method: 'PATCH', body: { revision: 1, price: 60000 }, headers: ADMIN })).status, 409);
  const restored = await call(`/api/admin/dishes/${id}`, { method: 'PATCH', body: { revision: 2, visible: true }, headers: ADMIN });
  assert.equal(restored.body.item.revision, 3);
  assert.equal((await call('/api/menu')).body.items[0].price, 150000);
  assert.equal((await call(`/api/admin/dishes/${id}`, { method: 'PATCH', body: { revision: 3 }, headers: ADMIN })).status, 400);
  assert.equal((await call('/api/admin/dishes/does-not-exist', { method: 'PATCH', body: { revision: 1, visible: false }, headers: ADMIN })).status, 404);
});

test('SQL-like text is stored as data and unauthorized writes change nothing', async t => {
  const { call } = fixture(t);
  const name = "Món'); DROP TABLE dishes;--";
  const r = await call('/api/admin/dishes', { method: 'POST', body: { ...chicken, name }, headers: ADMIN });
  assert.equal(r.status, 201);
  assert.equal((await call('/api/menu')).body.items[0].name, name);
  const id = r.body.item.id;
  assert.equal((await call(`/api/admin/dishes/${id}`, { method: 'PATCH', body: { revision: 1, visible: false }, headers: { 'oai-authenticated-user-id': 'intruder' } })).status, 403);
  assert.equal((await call('/api/menu')).body.items.length, 1);
});

test('unsupported methods, invalid paths and unavailable database produce controlled responses', async t => {
  const { call } = fixture(t);
  const invalid = await call('/api/menu', { method: 'DELETE' });
  assert.equal(invalid.status, 405);
  assert.equal(invalid.headers.get('allow'), 'GET');
  assert.equal((await call('/api/admin/dishes', { method: 'DELETE', headers: ADMIN })).status, 405);
  assert.equal((await call('/api/admin/dishes/!bad', { headers: ADMIN })).status, 404);
  assert.equal((await call('/api/menu', { envOverride: { DB: null } })).status, 503);
});

test('schema migration conservatively marks pre-existing prices as sample', t => {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  sqlite.exec(schema);
  sqlite.prepare('INSERT INTO dishes (id, name, price, category, note, visible, revision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run('old-1', 'Món cũ', 60000, 'khác', '', 1, 1, '2026', '2026');
  sqlite.exec(priceSchema);
  assert.equal(sqlite.prepare('SELECT price_status FROM dishes WHERE id = ?').get('old-1').price_status, 'sample');
  assert.throws(() => sqlite.prepare('UPDATE dishes SET price_status = ? WHERE id = ?').run('unknown', 'old-1'));
});

test('price status is editable and exposed to admin and public; changing price alone resets to sample', async t => {
  const { call } = fixture(t);
  const created = await call('/api/admin/dishes', { method: 'POST', headers: ADMIN, body: chicken });
  assert.equal(created.body.item.priceStatus, 'sample');
  const id = created.body.item.id;
  const confirmed = await call(`/api/admin/dishes/${id}`, { method: 'PATCH', headers: ADMIN, body: { revision: 1, priceStatus: 'actual' } });
  assert.equal(confirmed.status, 200);
  assert.equal(confirmed.body.item.priceStatus, 'actual');
  assert.equal((await call('/api/menu')).body.items[0].priceStatus, 'actual');
  assert.equal((await call('/api/admin/dishes', { headers: ADMIN })).body.items[0].priceStatus, 'actual');

  const changed = await call(`/api/admin/dishes/${id}`, { method: 'PATCH', headers: ADMIN, body: { revision: 2, price: 150000 } });
  assert.equal(changed.body.item.priceStatus, 'sample');
  assert.equal((await call('/api/menu')).body.items[0].priceStatus, 'sample');

  const explicit = await call(`/api/admin/dishes/${id}`, { method: 'PATCH', headers: ADMIN, body: { revision: 3, price: 155000, priceStatus: 'actual' } });
  assert.equal(explicit.body.item.priceStatus, 'actual');
  const hidden = await call(`/api/admin/dishes/${id}`, { method: 'PATCH', headers: ADMIN, body: { revision: 4, visible: false } });
  assert.equal(hidden.body.item.priceStatus, 'actual');
  assert.equal((await call('/api/menu')).body.items.length, 0);
  assert.equal((await call(`/api/admin/dishes/${id}`, { method: 'PATCH', headers: ADMIN, body: { revision: 5, priceStatus: 'bad' } })).status, 400);
});
