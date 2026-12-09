import { tableQr } from './qr-utils.mjs';
import { TABLE_COUNT } from './table-config.mjs';
const sheet = document.querySelector('#qr-sheet');
const error = document.querySelector('#error');
try {
  for (let table = 1; table <= TABLE_COUNT; table++) {
    const { url, code } = tableQr(location.origin, table);
    const card = document.createElement('article'); card.className = 'qr-card';
    const name = document.createElement('p'); name.className = 'qr-brand'; name.textContent = 'QUÁN NHẬU 5&5';
    const heading = document.createElement('h2'); heading.textContent = `Bàn ${table}`;
    const note = document.createElement('p'); note.textContent = 'Quét mã để chọn món';
    const svg = new DOMParser().parseFromString(code.createSvgTag(4, 16), 'image/svg+xml').documentElement;
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `Mã thử mở thực đơn bàn ${table}`);
    const warning = document.createElement('p'); warning.className = 'qr-warning'; warning.textContent = 'BẢN THỬ · CHỈ DÙNG TRÊN MÁY NÀY';
    const link = document.createElement('a'); link.href = url; link.textContent = 'Mở bàn thử'; link.className = 'screen-only';
    card.append(name, heading, document.importNode(svg, true), note, warning, link); sheet.append(card);
  }
} catch (e) { error.textContent = 'Không tạo được mã thử. Vui lòng tải lại trang.'; document.querySelector('#print').disabled = true; }

document.querySelector('#print').addEventListener('click', () => window.print());
