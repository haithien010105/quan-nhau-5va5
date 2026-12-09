import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { tableQr, tableUrl } from '../public/qr-utils.mjs';

test('mã QR gắn đúng đường dẫn và số bàn', () => {
  assert.equal(tableUrl('http://127.0.0.1:4188', 1), 'http://127.0.0.1:4188/?ban=1');
  assert.equal(tableUrl('https://example.test', 10), 'https://example.test/?ban=10');
  for (const n of [0, 11, -1, 1.5]) assert.throws(() => tableUrl('https://example.test', n));
  for (const origin of ['javascript:alert(1)', 'https://u:p@example.test', 'https://example.test/path']) assert.throws(() => tableUrl(origin, 1));
  const { code } = tableQr('https://example.test', 1);
  assert.ok(code.getModuleCount() >= 21);
  assert.match(code.createSvgTag(4,16), /<svg/);
});

test('giải mã độc lập tất cả QR bàn bằng zbar nếu khả dụng', t => {
  const origin = 'http://127.0.0.1:4188';
  const matrices = Array.from({ length: 10 }, (_, i) => {
    const { code } = tableQr(origin, i + 1), n = code.getModuleCount();
    return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => code.isDark(y, x)));
  });
  const result = spawnSync('python3', ['tests/zbar-decode.py'], { input: JSON.stringify(matrices), encoding: 'utf8' });
  if (result.status === 77 || result.error?.code === 'ENOENT') return t.skip('Thiếu thư viện zbar hoặc Python; cần kiểm tra quét riêng.');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), Array.from({length:10}, (_, i) => tableUrl(origin, i+1)));
});
