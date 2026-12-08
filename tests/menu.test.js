const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('thuc-don.html');
const contactHtml = read('lien-he.html');
const menuSource = read('assets/menu.js');
const appSource = read('assets/app.js');
const documentedRows = [...read('docs/menu.md').matchAll(/^\|\s*(\d+)\s*\|\s*([^|]+?)\s*\|\s*([\d.]+)\s*\|/gm)]
  .map(([, id, name, price]) => ({ id: Number(id), name: name.trim(), price: Number(price.replaceAll('.', '')) }));

// Mô phỏng đúng các thao tác DOM mà app.js sử dụng; không thay thế thử trên trình duyệt thật.
class Element {
  constructor(tag = 'div') {
    this.tagName = tag;
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.dataset = {};
    this.value = '';
    this.hidden = false;
    this.textContent = '';
    this.className = '';
    this.classList = { toggle: (name, active) => {
      const classes = new Set(this.className.split(/\s+/).filter(Boolean));
      active ? classes.add(name) : classes.delete(name);
      this.className = [...classes].join(' ');
    } };
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  addEventListener(type, callback) { this.listeners[type] = callback; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  dispatch(type) { assert.ok(this.listeners[type], `Thiếu sự kiện ${type}`); this.listeners[type](); }
}
function setup() {
  const nodes = Object.fromEntries(['menu-grid', 'search', 'menu-count', 'empty', 'show-more']
    .map(id => [id, new Element()]));
  const filters = [...html.matchAll(/<button class="filter[^"]*" data-category="([^"]+)"/g)]
    .map(([, category]) => { const button = new Element('button'); button.dataset.category = category; return button; });
  assert.ok(filters.length > 1, 'Không tìm thấy nhóm lọc trong HTML');
  const document = {
    querySelector: selector => nodes[selector.slice(1)],
    querySelectorAll: selector => selector === '.filter' ? filters : [],
    createElement: tag => new Element(tag)
  };
  const context = vm.createContext({ window: {}, document, Intl });
  vm.runInContext(menuSource, context, { filename: 'assets/menu.js' });
  vm.runInContext(appSource, context, { filename: 'assets/app.js' });
  return {
    nodes, filters, items: context.window.MENU_ITEMS,
    search(value) { nodes.search.value = value; nodes.search.dispatch('input'); },
    filter(category) { const button = filters.find(item => item.dataset.category === category); assert.ok(button); button.dispatch('click'); },
    names() { return nodes['menu-grid'].children.map(card => card.children[1].textContent); }
  };
}

test('thực đơn khớp tên, mã và giá với tài liệu đã xác nhận', () => {
  const { items } = setup();
  assert.equal(items.length, 49);
  assert.equal(documentedRows.length, 49);
  assert.equal(new Set(items.map(item => item.id)).size, items.length);
  const actual = Array.from(items, ({ id, name, price }) => ({ id, name, price }));
  assert.deepEqual(actual, documentedRows);
  assert.equal(items.find(item => item.name === 'Gà nướng').note, 'Cần liên hệ trước');
});

test('lần đầu có 12 món và nút xem thêm cho biết còn 37 món', () => {
  const s = setup();
  assert.equal(s.names().length, 12);
  assert.equal(s.nodes['menu-count'].textContent, 'Hiển thị 12 / 49 món');
  assert.equal(s.nodes['show-more'].textContent, 'Xem thêm món (37)');
  assert.equal(s.nodes['show-more'].hidden, false);
});

test('tìm không dấu và không phân biệt chữ hoa, chữ thường', () => {
  const s = setup();
  s.search('CA DUOI');
  assert.deepEqual(s.names(), ['Cá đuối nướng']);
  assert.equal(s.nodes['menu-count'].textContent, 'Hiển thị 1 / 1 món');
  assert.equal(s.nodes['show-more'].hidden, true);
});

test('không tìm thấy món và xóa từ khóa để khôi phục danh sách', () => {
  const s = setup();
  s.search('mon-khong-ton-tai');
  assert.equal(s.names().length, 0);
  assert.equal(s.nodes.empty.hidden, false);
  assert.equal(s.nodes['show-more'].hidden, true);
  s.search('');
  assert.equal(s.nodes.empty.hidden, true);
  assert.equal(s.names().length, 12);
});

test('lọc nhóm gà và kết hợp tìm kiếm', () => {
  const s = setup();
  s.filter('gà');
  assert.equal(s.nodes['menu-count'].textContent, 'Hiển thị 7 / 7 món');
  assert.ok(s.names().includes('Gà nướng'));
  assert.equal(s.filters.find(f => f.dataset.category === 'gà').attributes['aria-pressed'], 'true');
  s.search('nuong');
  assert.deepEqual(s.names(), ['Gà nướng']);
  assert.equal(s.nodes['menu-grid'].children[0].children[2].children[0].textContent, 'Cần liên hệ trước');
  assert.equal(s.nodes['menu-grid'].children[0].children[2].children[1].textContent, '130.000đ');
});

test('xem thêm cho đến khi hết và tìm kiếm đặt lại giới hạn', () => {
  const s = setup();
  for (const total of [24, 36, 48, 49]) {
    s.nodes['show-more'].dispatch('click');
    assert.equal(s.names().length, total);
  }
  assert.equal(s.nodes['show-more'].hidden, true);
  s.search('');
  assert.equal(s.names().length, 12);
  assert.equal(s.nodes['show-more'].hidden, false);
});

test('nội dung liên hệ và nhãn giá mẫu trong trang không bị mất', () => {
  assert.ok(contactHtml.includes('tel:0935465305'));
  assert.ok(contactHtml.includes('https://maps.app.goo.gl/TdGAEoASBkfr721y9'));
  assert.ok(contactHtml.includes('datetime="12:00"') && contactHtml.includes('datetime="00:00"'));
  assert.ok(html.includes('Giá hiển thị mang tính tham khảo'));
});

test('năm trang đều có điều hướng và liên kết nội bộ hợp lệ', () => {
  const pages = ['index.html', 'gioi-thieu.html', 'thuc-don.html', 'khong-gian.html', 'lien-he.html'];
  const navTargets = ['index.html', 'index.html#cau-chuyen', 'thuc-don.html', 'khong-gian.html', 'lien-he.html'];
  assert.ok(read('index.html').includes('id="cau-chuyen"'), 'Trang chủ thiếu phần giới thiệu');
  for (const page of pages) {
    const source = read(page);
    for (const target of navTargets) {
      assert.ok(source.includes(`href="${target}"`), `${page}: thiếu điều hướng tới ${target}`);
    }
    for (const [, href] of source.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
      if (/^(?:https?:|tel:)/.test(href)) continue;
      const [file, fragment] = href.split('#');
      const target = file || page;
      assert.ok(pages.includes(target), `${page}: trang không tồn tại: ${href}`);
      if (fragment) {
        const targetHtml = read(target);
        assert.ok(targetHtml.includes(`id="${fragment}"`), `${page}: mục không tồn tại: ${href}`);
      }
    }
  }
});
