// Only for a newly created disposable local database. Never use on hosted data.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { parseSeedMenuSource } from '../lib/seed-menu.mjs';
const source=await readFile('public/assets/menu.js','utf8');
if(createHash('sha256').update(source).digest('hex')!=='f9fc0028ad7bedf47bbb7c8f7122829c90afa39c3f0b4beda30fc0b79356abd5')throw Error('Nguồn menu không khớp');
const q=v=>"'"+String(v).replaceAll("'","''")+"'",now=new Date().toISOString();
const rows=parseSeedMenuSource(source).map(i=>`INSERT INTO dishes(id,name,price,category,note,visible,revision,created_at,updated_at,price_status) VALUES(${q('legacy-'+String(i.id).padStart(3,'0'))},${q(i.name)},${i.price},${q(i.category)},${q(i.note)},1,1,${q(now)},${q(now)},'sample');`);
rows.push(`INSERT INTO menu_seed_markers(seed_key,run_token,item_count,created_at) VALUES('quan-nhau-5va5-original-menu-2026-12-v1','local-only',49,${q(now)});`);
await writeFile('/tmp/5va5-orders-seed.sql',rows.join('\n'));
console.log('Đã chuẩn bị 49 món cho CSDL thử cục bộ.');
