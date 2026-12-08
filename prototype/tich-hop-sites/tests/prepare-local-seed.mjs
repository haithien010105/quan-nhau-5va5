// Writes a fixture SQL file ONLY for a new, disposable local preview database.
// Never run this SQL against a hosted or previously used database.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { parseSeedMenuSource } from '../lib/seed-menu.mjs';
const source = await readFile('public/assets/menu.js','utf8');
if (createHash('sha256').update(source).digest('hex') !== 'f9fc0028ad7bedf47bbb7c8f7122829c90afa39c3f0b4beda30fc0b79356abd5') throw Error('Sai nguồn thực đơn');
const items = parseSeedMenuSource(source);
const q = value => "'" + String(value).replaceAll("'", "''") + "'";
const now = new Date().toISOString();
const lines = items.map(item => `INSERT INTO dishes (id,name,price,category,note,visible,revision,created_at,updated_at,price_status) VALUES (${q('legacy-'+String(item.id).padStart(3,'0'))},${q(item.name)},${item.price},${q(item.category)},${q(item.note)},1,1,${q(now)},${q(now)},'sample');`);
lines.push(`INSERT INTO menu_seed_markers (seed_key,run_token,item_count,created_at) VALUES ('quan-nhau-5va5-original-menu-2026-12-v1','local-test-only',49,${q(now)});`);
await writeFile('/tmp/5va5-local-test-seed.sql', lines.join('\n'));
console.log(`Đã chuẩn bị ${items.length} món cho cơ sở dữ liệu thử cục bộ.`);
