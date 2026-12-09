import qrcode from '../vendor/qrcode.mjs';

export function tableUrl(origin, table) {
  const base = new URL(origin);
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.origin !== origin || !Number.isInteger(table) || table < 1 || table > 10) {
    throw new Error('Địa chỉ hoặc số bàn thử không hợp lệ.');
  }
  const url = new URL('/', base);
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
