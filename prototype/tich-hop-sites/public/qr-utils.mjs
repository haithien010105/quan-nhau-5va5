import qrcode from '../vendor/qrcode.mjs';
import { isTableNumber } from './table-config.mjs';

export function tableUrl(origin, table) {
  const base = new URL(origin);
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.origin !== origin || !isTableNumber(table)) {
    throw new Error('Địa chỉ hoặc số bàn thử không hợp lệ.');
  }
  const url = new URL('/goi-mon/', base);
  url.searchParams.set('ban', String(table));
  return url.href;
}

export function tableQr(origin, table) {
  const url = tableUrl(origin, table);
  const code = qrcode(0, 'M');
  code.addData(url, 'Byte');
  code.make();
  return { url, code };
}
