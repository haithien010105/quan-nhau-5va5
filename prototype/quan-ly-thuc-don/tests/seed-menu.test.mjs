import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { parseSeedMenuSource, seedInitialMenu } from '../src/seed-menu.mjs';

const schema = await readFile(new URL('../migrations/0001_create_dishes.sql', import.meta.url), 'utf8');
const markerSchema = await readFile(new URL('../migrations/0002_create_seed_marker.sql', import.meta.url), 'utf8');
const priceSchema = await readFile(new URL('../migrations/0003_add_price_status.sql', import.meta.url), 'utf8');
const source = await readFile(new URL('../fixtures/menu.js', import.meta.url), 'utf8');
const documented = await readFile(new URL('../fixtures/menu.md', import.meta.url), 'utf8');

// SQLite adapter models D1 batch transaction semantics for a local test only.
function fixture(t) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(schema);
  sqlite.exec(markerSchema);
  sqlite.exec(priceSchema);
  t.after(() => sqlite.close());
  const db = {
    prepare(sql) {
      return { sql, values: [], bind(...values) { this.values = values; return this; } };
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map(({ sql, values }) => {
          const stmt = sqlite.prepare(sql);
          return /^\s*SELECT\b/i.test(sql)
            ? { success: true, results: stmt.all(...values), meta: { changes: 0 } }
            : { success: true, results: [], meta: { changes: Number(stmt.run(...values).changes) } };
        });
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    }
  };
  return { sqlite, db };
}

test('source is exactly 49 confirmed rows with matching documented names and sample prices', () => {
  const items = parseSeedMenuSource(source);
  const rows = [...documented.matchAll(/^\|\s*(\d+)\s*\|\s*([^|]+?)\s*\|\s*([\d.]+)\s*\|/gm)]
    .map(([, id, name, price]) => ({ id: Number(id), name: name.trim(), price: Number(price.replaceAll('.', '')) }));
  assert.equal(items.length, 49);
  assert.equal(rows.length, 49);
  assert.deepEqual(items.map(({ id, name, price }) => ({ id, name, price })), rows);
  assert.equal(items.filter(item => item.price === 130000).length, 3);
  assert.equal(items.find(item => item.name === 'Gà nướng').note, 'Cần liên hệ trước');
});

test('seed exactly once; rerun does not overwrite an edit, reveal hidden food, or restore deleted food', async t => {
  const { sqlite, db } = fixture(t);
  assert.deepEqual(await seedInitialMenu(db, source), { status: 'initialized', inserted: 49 });
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM dishes').get().n, 49);
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM dishes WHERE price_status = 'sample'").get().n, 49);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM menu_seed_markers').get().n, 1);
  sqlite.prepare("UPDATE dishes SET price = ?, visible = 0, revision = 2, price_status = 'actual' WHERE id = ?").run(88000, 'legacy-001');
  sqlite.prepare('DELETE FROM dishes WHERE id = ?').run('legacy-002');
  assert.deepEqual(await seedInitialMenu(db, source), { status: 'already_initialized', inserted: 0 });
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM dishes').get().n, 48);
  assert.deepEqual({ ...sqlite.prepare('SELECT price, visible, revision, price_status FROM dishes WHERE id = ?').get('legacy-001') }, { price: 88000, visible: 0, revision: 2, price_status: 'actual' });
  assert.equal(sqlite.prepare('SELECT * FROM dishes WHERE id = ?').get('legacy-002'), undefined);
});

test('a retained initialization marker prevents seed even after all dishes are deleted', async t => {
  const { sqlite, db } = fixture(t);
  await seedInitialMenu(db, source);
  sqlite.exec('DELETE FROM dishes');
  assert.deepEqual(await seedInitialMenu(db, source), { status: 'already_initialized', inserted: 0 });
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM dishes').get().n, 0);
});

test('a marker for any earlier seed blocks initialization on an empty database', async t => {
  const { sqlite, db } = fixture(t);
  sqlite.prepare('INSERT INTO menu_seed_markers VALUES (?, ?, ?, ?)').run('earlier-seed', 'earlier-run', 49, '2026');
  assert.deepEqual(await seedInitialMenu(db, source), { status: 'already_initialized', inserted: 0 });
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM dishes').get().n, 0);
});

test('existing data with no seed marker fails closed without writing marker or data', async t => {
  const { sqlite, db } = fixture(t);
  sqlite.prepare('INSERT INTO dishes (id, name, price, category, note, visible, revision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run('existing', 'Món của quán', 90000, 'khác', '', 0, 1, '2026', '2026');
  assert.deepEqual(await seedInitialMenu(db, source), { status: 'not_empty', inserted: 0 });
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM dishes').get().n, 1);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM menu_seed_markers').get().n, 0);
  assert.equal(sqlite.prepare('SELECT visible FROM dishes WHERE id = ?').get('existing').visible, 0);
});

test('an insert failure rolls back both marker and all inserted dishes', async t => {
  const { sqlite, db } = fixture(t);
  sqlite.exec("CREATE TRIGGER fail_seed BEFORE INSERT ON dishes WHEN NEW.id = 'legacy-010' BEGIN SELECT RAISE(ABORT, 'test error'); END");
  await assert.rejects(seedInitialMenu(db, source));
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM dishes').get().n, 0);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM menu_seed_markers').get().n, 0);
  sqlite.exec('DROP TRIGGER fail_seed');
  assert.deepEqual(await seedInitialMenu(db, source), { status: 'initialized', inserted: 49 });
});

test('invalid or executable source is rejected before any data is written', async t => {
  const { sqlite, db } = fixture(t);
  const items = parseSeedMenuSource(source);
  const wrapped = value => 'window.MENU_ITEMS = ' + JSON.stringify(value) + ';';
  for (const bad of [
    'window.MENU_ITEMS = []; globalThis.executed = true;',
    wrapped(items.slice(0, 48)),
    wrapped(items.map((item, i) => i === 1 ? { ...item, id: 1 } : item)),
    wrapped(items.map((item, i) => i === 0 ? { ...item, name: 'Món đã thay đổi' } : item)),
    wrapped(items.map((item, i) => i === 0 ? { ...item, price: 1 } : item)),
    wrapped(items.map((item, i) => i === 0 ? { ...item, extra: true } : item))
  ]) await assert.rejects(seedInitialMenu(db, bad));
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM dishes').get().n, 0);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM menu_seed_markers').get().n, 0);
  assert.equal(globalThis.executed, undefined);
});

test('two local attempts are serialized by the batch and initialize once', async t => {
  const { sqlite, db } = fixture(t);
  const results = await Promise.all([seedInitialMenu(db, source), seedInitialMenu(db, source)]);
  assert.deepEqual(results.map(result => result.status).sort(), ['already_initialized', 'initialized']);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM dishes').get().n, 49);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM menu_seed_markers').get().n, 1);
});
